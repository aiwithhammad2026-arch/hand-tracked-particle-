import React, { useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import ParticleField from "./ParticleField.jsx";

function StudioLighting() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.75;

    return () => {
      scene.environment = null;
      environment.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return (
    <>
      <hemisphereLight args={["#dce4ff", "#16172c", 1.15]} />
      <directionalLight position={[-3, 5, 5]} color="#e5edff" intensity={2.2} />
      <directionalLight position={[4, -2, 1]} color="#d5aa62" intensity={0.9} />
      <pointLight position={[0, 0, 3]} color="#8ba8ff" intensity={12} distance={9} />
      <pointLight position={[-3, 1, 0]} color="#9dffbe" intensity={4} distance={6} />
    </>
  );
}

function Starfield() {
  const geometry = useMemo(() => {
    const positions = new Float32Array(540 * 3);
    for (let i = 0; i < 540; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 36;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 2] = -8 - Math.random() * 10;
    }
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return result;
  }, []);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        color="#9aa6ff"
        size={0.035}
        transparent
        opacity={0.5}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

export default function Scene({ handRef, gesture, reducedMotion }) {
  return (
    <Canvas
      className="particle-canvas"
      dpr={[1, 2]}
      camera={{ position: [0, 0, 7], fov: 50, near: 0.1, far: 100 }}
      gl={{ alpha: true, antialias: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <StudioLighting />
      <Starfield />
      <ParticleField handRef={handRef} gesture={gesture} reducedMotion={reducedMotion} />
      <EffectComposer multisampling={0}>
        <Bloom
          intensity={reducedMotion ? 0.35 : 0.55}
          luminanceThreshold={0.65}
          radius={0.45}
          luminanceSmoothing={0.22}
          mipmapBlur
        />
      </EffectComposer>
    </Canvas>
  );
}
