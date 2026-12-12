import React from "react";

const MODES = [
  ["open", "Open hand", "1"],
  ["fist", "Fist", "2"],
  ["rock", "Rock sign", "3"],
  ["follow", "Follow", "4"],
];

const MODE_DETAILS = {
  open: ["OPEN", "Spread your fingers to open the particle ring."],
  fist: ["FIST", "Close your hand to draw the shards into a sphere."],
  rock: ["ROCK", "Raise index and pinky to rain glowing swords."],
  follow: ["FOLLOW", "Move your hand to stream particles along its path."],
};

const STATUS_TEXT = {
  "camera-starting": "Requesting camera access…",
  "show-hand": "Show your hand to the camera.",
  tracking: "Hand tracked · move to guide the swarm",
  "camera-unavailable": "Camera unavailable · use pointer and gesture controls",
  "tracking-error": "Tracking paused · pointer controls are still available",
};

export default function HUD({
  gesture,
  status,
  cameraActive,
  videoRef,
  onGesture,
  onStartCamera,
}) {
  const [title, hint] = MODE_DETAILS[gesture] ?? MODE_DETAILS.open;
  const fallback = !cameraActive;

  return (
    <>
      <header className="hud">
        <div className="brand">
          <div className="eyebrow">Real-time gesture study</div>
          <h1>Hand shards</h1>
          <p className="gesture-readout">
            Gesture <strong>{title}</strong>
            <span className="readout-divider">/</span>
            <span>{hint}</span>
          </p>
        </div>
        <div className={`camera-frame${cameraActive ? " is-active" : ""}`}>
          <video ref={videoRef} className="camera-preview" playsInline muted />
          {!cameraActive && (
            <div className="camera-placeholder" aria-hidden="true">
              <span className="camera-dot" />
              <span>CAMERA</span>
            </div>
          )}
          {cameraActive && <span className="live-indicator">LIVE</span>}
        </div>
      </header>

      <div className="show-hand" aria-live="polite">
        {!cameraActive && status === "camera-starting" ? (
          <><span className="loading-dot" /> Requesting camera access</>
        ) : status === "show-hand" || status === "camera-starting" ? (
          <><span className="loading-dot" /> Show your hand</>
        ) : null}
      </div>

      <footer className="controls">
        <div className="mode-buttons" role="group" aria-label="Particle gesture mode">
          {MODES.map(([mode, label, key]) => (
            <button
              className="mode-button"
              type="button"
              key={mode}
              aria-pressed={gesture === mode}
              onClick={() => onGesture(mode)}
            >
              <span>{label}</span><kbd>{key}</kbd>
            </button>
          ))}
          {fallback && (
            <button className="camera-button" type="button" onClick={onStartCamera}>
              Enable camera
            </button>
          )}
        </div>
        <div className="status-line" aria-live="polite">
          <span className={`status-mark${cameraActive ? " online" : ""}`} />
          {STATUS_TEXT[status] ?? STATUS_TEXT["camera-unavailable"]}
          <span className="status-separator">·</span>
          {fallback ? "Pointer steers the field" : "Camera preview is mirrored"}
        </div>
      </footer>
    </>
  );
}
