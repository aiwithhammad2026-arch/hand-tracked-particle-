const FINGER_TIPS = [8, 12, 16, 20];
const FINGER_PIPS = [6, 10, 14, 18];

function distance3D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

export function classifyGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) return "follow";

  const wrist = landmarks[0];
  const extended = FINGER_TIPS.map((tip, index) => (
    distance3D(landmarks[tip], wrist) >
    distance3D(landmarks[FINGER_PIPS[index]], wrist) * 1.12
  ));
  const count = extended.filter(Boolean).length;

  if (count === 4) return "open";
  if (count === 0) return "fist";
  if (extended[0] && extended[3] && !extended[1] && !extended[2]) return "rock";
  return "follow";
}

export function createGestureDebouncer(requiredFrames = 4) {
  let candidate = null;
  let frames = 0;
  let current = null;

  return (nextGesture) => {
    if (nextGesture === candidate) {
      frames += 1;
    } else {
      candidate = nextGesture;
      frames = 1;
    }

    if (frames >= requiredFrames) current = candidate;
    return current;
  };
}
