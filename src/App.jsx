import React, { useCallback, useEffect, useState } from "react";
import { useHandTracker } from "./HandTracker.jsx";
import HUD from "./HUD.jsx";
import Scene from "./Scene.jsx";

const KEY_GESTURES = {
  1: "open",
  2: "fist",
  3: "rock",
  4: "follow",
};

function Experience() {
  const {
    videoRef,
    handRef,
    gesture: trackedGesture,
    status,
    cameraActive,
    startCamera,
    setPointerPosition,
  } = useHandTracker();
  const [manualGesture, setManualGesture] = useState(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const gesture = manualGesture ?? trackedGesture;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      const selected = KEY_GESTURES[event.key];
      if (selected) setManualGesture(selected);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updatePointer = useCallback((event) => {
    if (cameraActive) return;
    setPointerPosition(
      (event.clientX / window.innerWidth - 0.5) * 2,
      -(event.clientY / window.innerHeight - 0.5) * 2,
    );
  }, [cameraActive, setPointerPosition]);

  const selectGesture = useCallback((selected) => {
    setManualGesture(selected);
  }, []);

  useEffect(() => {
    if (cameraActive) setManualGesture(null);
  }, [cameraActive]);

  return (
    <main className="experience" onPointerMove={updatePointer} onPointerDown={updatePointer}>
      <div className="background-glow" aria-hidden="true" />
      <Scene handRef={handRef} gesture={gesture} reducedMotion={reducedMotion} />
      <HUD
        gesture={gesture}
        status={status}
        cameraActive={cameraActive}
        videoRef={videoRef}
        onGesture={selectGesture}
        onStartCamera={startCamera}
      />
      <div className="corner-label">BUILT WITH AI · HAMMAD</div>
    </main>
  );
}

export default function App() {
  return <Experience />;
}
