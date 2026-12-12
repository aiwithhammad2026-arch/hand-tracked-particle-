import { useCallback, useEffect, useRef, useState } from "react";
import { classifyGesture, createGestureDebouncer } from "./gesture.js";

const HANDS_VERSION = "0.4.1675469240";
const HANDS_CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${HANDS_VERSION}`;

export function useHandTracker() {
  const videoRef = useRef(null);
  const handRef = useRef({ x: 0, y: 0, gesture: "open" });
  const [gesture, setGesture] = useState("open");
  const [status, setStatus] = useState("camera-starting");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraAttempt, setCameraAttempt] = useState(0);

  const startCamera = useCallback(() => setCameraAttempt((attempt) => attempt + 1), []);

  useEffect(() => {
    let disposed = false;
    let stream;
    let hands;
    let animationFrame = 0;
    let sending = false;
    const debounce = createGestureDebouncer(4);
    const video = videoRef.current;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("camera-unavailable");
        return;
      }

      try {
        setStatus("camera-starting");
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: "user",
          },
        });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        video.srcObject = stream;
        await video.play();
        const { Hands } = await import("@mediapipe/hands");
        hands = new Hands({
          locateFile: (file) => `${HANDS_CDN}/${file}`,
        });
        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.6,
          minTrackingConfidence: 0.5,
        });
        hands.onResults((results) => {
          if (disposed) return;
          const landmarks = results.multiHandLandmarks?.[0];
          if (!landmarks) {
            setStatus("show-hand");
            return;
          }

          const palm = landmarks[9];
          handRef.current.x = (0.5 - palm.x) * 2;
          handRef.current.y = (0.5 - palm.y) * 2;
          const nextGesture = debounce(classifyGesture(landmarks));
          if (nextGesture) {
            handRef.current.gesture = nextGesture;
            setGesture((previous) => previous === nextGesture ? previous : nextGesture);
          }
          setStatus("tracking");
        });

        setCameraActive(true);
        const detect = async () => {
          if (disposed) return;
          if (video.readyState >= 2 && !sending) {
            sending = true;
            try {
              await hands.send({ image: video });
            } catch (error) {
              if (!disposed) {
                console.error("MediaPipe hand detection failed.", error);
                setStatus("tracking-error");
              }
            } finally {
              sending = false;
            }
          }
          animationFrame = requestAnimationFrame(detect);
        };
        detect();
      } catch (error) {
        if (!disposed) {
          console.warn("Camera or hand tracking could not start.", error);
          stream?.getTracks().forEach((track) => track.stop());
          if (video) video.srcObject = null;
          setCameraActive(false);
          setStatus("camera-unavailable");
        }
      }
    }

    start();
    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      if (hands) void hands.close();
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
    };
  }, [cameraAttempt]);

  const setPointerPosition = useCallback((x, y) => {
    handRef.current.x = x;
    handRef.current.y = y;
  }, []);

  return {
    videoRef,
    handRef,
    gesture,
    status,
    cameraActive,
    startCamera,
    setPointerPosition,
  };
}
