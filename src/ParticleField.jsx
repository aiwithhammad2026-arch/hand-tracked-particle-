import React, { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const COUNT = 1500;
const TRAIL_LENGTH = 70;
const CELL_SIZE = 0.2;
const AIR_DRAG = 0.52;
const GRAVITY = -0.32;
const AXIS = new THREE.Vector3(0, 0, 1);
const GOLD = new THREE.Color("#ffd23a");
const GREEN = new THREE.Color("#4dff7c");

function makeParticleData() {
  const data = {
    positions: new Float32Array(COUNT * 3),
    velocities: new Float32Array(COUNT * 3),
    directions: new Float32Array(COUNT * 3),
    angles: new Float32Array(COUNT),
    radii: new Float32Array(COUNT),
    depths: new Float32Array(COUNT),
    noise: new Float32Array(COUNT * 3),
    fibonacci: new Float32Array(COUNT * 3),
    swordX: new Float32Array(COUNT),
    swordZ: new Float32Array(COUNT),
    swordSpeed: new Float32Array(COUNT),
    particleMass: new Float32Array(COUNT),
    particleRadius: new Float32Array(COUNT),
    particleScale: new Float32Array(COUNT),
    phase: new Float32Array(COUNT),
    trail: Array.from({ length: TRAIL_LENGTH }, () => ({ x: 0, y: 0 })),
    cells: new Map(),
    cellCoords: new Int16Array(COUNT * 3),
    collisionForces: new Float32Array(COUNT * 3),
  };

  for (let i = 0; i < COUNT; i += 1) {
    const i3 = i * 3;
    data.angles[i] = Math.random() * Math.PI * 2;
    data.radii[i] = 1.1 + Math.random() * 0.6;
    data.depths[i] = (Math.random() - 0.5) * 0.7;
    data.particleMass[i] = 0.7 + Math.random() * 0.8;
    data.particleRadius[i] = 0.035 + Math.random() * 0.018;
    data.particleScale[i] = 0.78 + Math.random() * 0.5;

    const y = 1 - ((i + 0.5) / COUNT) * 2;
    const radius = Math.sqrt(1 - y * y);
    const angle = i * 2.399963;
    data.fibonacci[i3] = Math.cos(angle) * radius;
    data.fibonacci[i3 + 1] = y;
    data.fibonacci[i3 + 2] = Math.sin(angle) * radius;
    data.noise[i3] = Math.random() - 0.5;
    data.noise[i3 + 1] = Math.random() - 0.5;
    data.noise[i3 + 2] = Math.random() - 0.5;
    data.swordX[i] = (Math.random() - 0.5) * 8;
    data.swordZ[i] = (Math.random() - 0.5) * 4;
    data.swordSpeed[i] = 1.6 + Math.random() * 2.2;
    data.phase[i] = Math.random() * 12;
    data.directions[i3 + 2] = 1;
    data.positions[i3] = (Math.random() - 0.5) * 2;
    data.positions[i3 + 1] = (Math.random() - 0.5) * 2;
  }
  return data;
}

function cellKey(x, y, z) {
  return ((x + 128) * 65536) + ((y + 128) * 256) + z + 128;
}

function buildSpatialIndex(data) {
  const { cells, cellCoords, positions } = data;
  for (const bucket of cells.values()) bucket.length = 0;
  for (let i = 0; i < COUNT; i += 1) {
    const i3 = i * 3;
    const cx = Math.floor(positions[i3] / CELL_SIZE);
    const cy = Math.floor(positions[i3 + 1] / CELL_SIZE);
    const cz = Math.floor(positions[i3 + 2] / CELL_SIZE);
    const key = cellKey(cx, cy, cz);
    cellCoords[i3] = cx;
    cellCoords[i3 + 1] = cy;
    cellCoords[i3 + 2] = cz;
    let bucket = cells.get(key);
    if (!bucket) {
      bucket = [];
      cells.set(key, bucket);
    }
    bucket.push(i);
  }
}

function calculateCollisionForces(data) {
  const { positions, particleRadius, cells, cellCoords, collisionForces } = data;
  collisionForces.fill(0);

  for (let index = 0; index < COUNT; index += 1) {
    const i3 = index * 3;
    const x = positions[i3];
    const y = positions[i3 + 1];
    const z = positions[i3 + 2];
    const cx = cellCoords[i3];
    const cy = cellCoords[i3 + 1];
    const cz = cellCoords[i3 + 2];
    const radius = particleRadius[index];

    for (let ox = -1; ox <= 1; ox += 1) {
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let oz = -1; oz <= 1; oz += 1) {
          const bucket = cells.get(cellKey(cx + ox, cy + oy, cz + oz));
          if (!bucket) continue;

          for (let k = 0; k < bucket.length; k += 1) {
            const other = bucket[k];
            if (other <= index) continue;
            const j3 = other * 3;
            const dx = x - positions[j3];
            const dy = y - positions[j3 + 1];
            const dz = z - positions[j3 + 2];
            const distanceSq = dx * dx + dy * dy + dz * dz;
            const minDistance = radius + particleRadius[other];
            if (distanceSq <= 1e-8 || distanceSq >= minDistance * minDistance) continue;

            const distance = Math.sqrt(distanceSq);
            const impulse = (minDistance - distance) * 20 / distance;
            const fx = dx * impulse;
            const fy = dy * impulse;
            const fz = dz * impulse;
            collisionForces[i3] += fx;
            collisionForces[i3 + 1] += fy;
            collisionForces[i3 + 2] += fz;
            collisionForces[j3] -= fx;
            collisionForces[j3 + 1] -= fy;
            collisionForces[j3 + 2] -= fz;
          }
        }
      }
    }
  }
}

export default function ParticleField({ handRef, gesture, reducedMotion }) {
  const blades = useRef();
  const guards = useRef();
  const { camera, size } = useThree();
  const data = useMemo(makeParticleData, []);
  const scratch = useMemo(() => ({
    object: new THREE.Object3D(),
    direction: new THREE.Vector3(),
    force: [0, 0, 0],
    handVelocity: { x: 0, y: 0 },
    smoothedHand: { x: 0, y: 0 },
    targetHand: { x: 0, y: 0 },
    speed: 0,
    time: 0,
    swordMix: 0,
    lastGesture: gesture,
    colorsInitialized: false,
  }), []);

  const aspect = size.width / Math.max(size.height, 1);
  const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
  const viewWidth = viewHeight * aspect;
  const bladeGeometry = useMemo(() => {
    const geometry = new THREE.ConeGeometry(0.018, 0.42, 6, 3);
    geometry.rotateX(Math.PI / 2);
    return geometry;
  }, []);

  useFrame((_, rawDelta) => {
    if (!blades.current || !guards.current) return;
    if (!scratch.colorsInitialized) {
      const variation = new THREE.Color();
      for (let i = 0; i < COUNT; i += 1) {
        const t = Math.random();
        variation.copy(GREEN).lerp(GOLD, t < 0.58 ? 0 : (t - 0.58) * 2.38);
        variation.multiplyScalar(0.82 + Math.random() * 0.34);
        blades.current.setColorAt(i, variation);
        guards.current.setColorAt(i, variation);
      }
      scratch.colorsInitialized = true;
      if (blades.current.instanceColor) blades.current.instanceColor.needsUpdate = true;
      if (guards.current.instanceColor) guards.current.instanceColor.needsUpdate = true;
    }

    const dt = Math.min(rawDelta, 1 / 30);
    const motionScale = reducedMotion ? 0.15 : 1;
    const now = scratch.time += dt * motionScale;
    const targetHand = handRef.current;
    scratch.targetHand.x = targetHand.x;
    scratch.targetHand.y = targetHand.y;
    const ease = 1 - Math.exp(-9 * dt);
    const previousX = scratch.smoothedHand.x;
    const previousY = scratch.smoothedHand.y;
    scratch.smoothedHand.x += (scratch.targetHand.x - scratch.smoothedHand.x) * ease;
    scratch.smoothedHand.y += (scratch.targetHand.y - scratch.smoothedHand.y) * ease;
    scratch.handVelocity.x = (scratch.smoothedHand.x - previousX) / Math.max(dt, 0.001);
    scratch.handVelocity.y = (scratch.smoothedHand.y - previousY) / Math.max(dt, 0.001);
    const handSpeed = Math.hypot(scratch.handVelocity.x, scratch.handVelocity.y);
    scratch.speed += (handSpeed - scratch.speed) * (1 - Math.exp(-6 * dt));

    for (let i = TRAIL_LENGTH - 1; i > 0; i -= 1) {
      data.trail[i].x = data.trail[i - 1].x;
      data.trail[i].y = data.trail[i - 1].y;
    }
    data.trail[0].x = scratch.smoothedHand.x;
    data.trail[0].y = scratch.smoothedHand.y;

    if (gesture !== scratch.lastGesture) {
      scratch.lastGesture = gesture;
      const kick = gesture === "open" ? 2.4 : gesture === "fist" ? 1.2 : 1.8;
      for (let i = 0; i < COUNT; i += 1) {
        const i3 = i * 3;
        data.velocities[i3] += data.noise[i3] * kick * 2;
        data.velocities[i3 + 1] += data.noise[i3 + 1] * kick * 2;
        data.velocities[i3 + 2] += data.noise[i3 + 2] * kick;
      }
    }

    const centerX = scratch.smoothedHand.x * viewWidth * 0.44;
    const centerY = scratch.smoothedHand.y * viewHeight * 0.4 + 0.25;
    const isSword = gesture === "rock";
    scratch.swordMix += ((isSword ? 1 : 0) - scratch.swordMix) * (1 - Math.exp(-5 * dt));
    const stiffness = gesture === "fist" ? 15 : gesture === "follow" ? 11 : 9;
    const rotation = reducedMotion ? 0.08 : 1;
    const halfHeight = viewHeight * 0.5;
    const handWorldX = centerX;
    const handWorldY = centerY;
    buildSpatialIndex(data);
    if (!isSword) calculateCollisionForces(data);

    for (let i = 0; i < COUNT; i += 1) {
      const i3 = i * 3;
      const x = data.positions[i3];
      const y = data.positions[i3 + 1];
      const z = data.positions[i3 + 2];
      let tx = x;
      let ty = y;
      let tz = z;
      let dx;
      let dy;
      let dz;

      if (gesture === "open") {
        const angle = data.angles[i] + now * 0.18 * rotation;
        const radius = data.radii[i] * (1 + (reducedMotion ? 0 : 0.035 * Math.sin(now * 1.7 + data.phase[i])));
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        tx = centerX + c * radius;
        ty = centerY + s * radius;
        tz = data.depths[i];
        dx = c;
        dy = s;
        dz = data.noise[i3 + 2] * 0.15;
      } else if (gesture === "fist") {
        const angle = now * 0.48 * rotation;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const ux = data.fibonacci[i3] * c - data.fibonacci[i3 + 2] * s;
        const uy = data.fibonacci[i3 + 1];
        const uz = data.fibonacci[i3] * s + data.fibonacci[i3 + 2] * c;
        tx = centerX + ux * 1.25;
        ty = centerY + uy * 1.25;
        tz = uz * 1.25;
        let t1x = uz;
        let t1z = -ux;
        const tangentLength = Math.hypot(t1x, t1z) || 1;
        t1x /= tangentLength;
        t1z /= tangentLength;
        const t2x = uy * t1z;
        const t2y = uz * t1x - ux * t1z;
        const t2z = -uy * t1x;
        const twist = 0.9 + 0.6 * Math.sin(uy * 4 + now * 0.5 * rotation);
        dx = Math.cos(twist) * t1x + Math.sin(twist) * t2x;
        dy = Math.cos(twist) * t2y;
        dz = Math.cos(twist) * t1z + Math.sin(twist) * t2z;
      } else if (isSword) {
        if (y < -halfHeight - 1.2) {
          data.positions[i3] = scratch.smoothedHand.x * viewWidth * 0.25 + data.swordX[i];
          data.positions[i3 + 1] = halfHeight + 1.2 + Math.random() * 2.5;
          data.positions[i3 + 2] = data.swordZ[i];
          data.velocities[i3] = scratch.handVelocity.x * viewWidth * 0.05 + data.noise[i3] * 0.35;
          data.velocities[i3 + 1] = -data.swordSpeed[i];
          data.velocities[i3 + 2] = data.noise[i3 + 2] * 0.2;
        }
        dx = data.noise[i3] * 0.025;
        dy = -1;
        dz = data.noise[i3 + 2] * 0.025;
      } else {
        const trailIndex = Math.floor((i / COUNT) * (TRAIL_LENGTH - 1));
        const point = data.trail[trailIndex];
        const ahead = data.trail[Math.min(TRAIL_LENGTH - 1, trailIndex + 3)];
        const spread = 0.18 + Math.min(0.8, scratch.speed * 0.24);
        tx = point.x * viewWidth * 0.48 + data.noise[i3] * spread;
        ty = point.y * viewHeight * 0.42 + data.noise[i3 + 1] * spread * 0.8;
        tz = data.noise[i3 + 2] * spread * 1.2;
        dx = (point.x - ahead.x) * viewWidth;
        dy = (point.y - ahead.y) * viewHeight;
        dz = 0;
        if (Math.hypot(dx, dy) < 1e-4) {
          dx = 1;
          dy = Math.sin(i) * 0.1;
        }
      }

      scratch.force[0] = 0;
      scratch.force[1] = GRAVITY * data.particleMass[i];
      scratch.force[2] = 0;
      scratch.force[0] += data.collisionForces[i3];
      scratch.force[1] += data.collisionForces[i3 + 1];
      scratch.force[2] += data.collisionForces[i3 + 2];

      if (!isSword) {
        const springStrength = gesture === "fist" ? stiffness * 1.45 : stiffness;
        scratch.force[0] += (tx - x) * springStrength - data.velocities[i3] * 3.8;
        scratch.force[1] += (ty - y) * springStrength - data.velocities[i3 + 1] * 3.8;
        scratch.force[2] += (tz - z) * springStrength - data.velocities[i3 + 2] * 3.8;

        const handDx = x - handWorldX;
        const handDy = y - handWorldY;
        const handDz = z;
        const handDistance = Math.hypot(handDx, handDy, handDz);
        if (handDistance > 1e-4 && handDistance < 2.2) {
          const proximity = 1 - handDistance / 2.2;
          const normalizedX = handDx / handDistance;
          const normalizedY = handDy / handDistance;
          const normalizedZ = handDz / handDistance;
          const repulsion = Math.max(0, 0.55 - handDistance) * 22;
          const attraction = proximity * 0.65;
          scratch.force[0] += normalizedX * (repulsion - attraction);
          scratch.force[1] += normalizedY * (repulsion - attraction);
          scratch.force[2] += normalizedZ * (repulsion - attraction);
          scratch.force[0] += scratch.handVelocity.x * viewWidth * proximity * 0.12;
          scratch.force[1] += scratch.handVelocity.y * viewHeight * proximity * 0.12;
        }

        const turbulence = reducedMotion ? 0.025 : 0.11;
        scratch.force[0] += Math.sin(now * 1.2 + y * 1.7 + data.phase[i]) * turbulence;
        scratch.force[1] += Math.cos(now * 0.9 + z * 2.1 + data.phase[i]) * turbulence * 0.65;
        scratch.force[2] += Math.sin(now * 1.1 + x * 1.4 + data.phase[i]) * turbulence;
      } else {
        scratch.force[0] += (scratch.smoothedHand.x * viewWidth * 0.25 + data.swordX[i] - x) * 0.12;
        scratch.force[1] += scratch.handVelocity.y * -viewHeight * 0.015;
        scratch.force[0] += Math.sin(now + data.phase[i]) * 0.12;
      }

      const inverseMass = 1 / data.particleMass[i];
      const drag = Math.exp(-(isSword ? 0.12 : AIR_DRAG) * dt);
      data.velocities[i3] = (data.velocities[i3] + scratch.force[0] * inverseMass * dt) * drag;
      data.velocities[i3 + 1] = (data.velocities[i3 + 1] + scratch.force[1] * inverseMass * dt) * drag;
      data.velocities[i3 + 2] = (data.velocities[i3 + 2] + scratch.force[2] * inverseMass * dt) * drag;

      const speedSq = data.velocities[i3] ** 2 + data.velocities[i3 + 1] ** 2 + data.velocities[i3 + 2] ** 2;
      if (speedSq > 196) {
        const speedScale = 14 / Math.sqrt(speedSq);
        data.velocities[i3] *= speedScale;
        data.velocities[i3 + 1] *= speedScale;
        data.velocities[i3 + 2] *= speedScale;
      }
      data.positions[i3] += data.velocities[i3] * dt;
      data.positions[i3 + 1] += data.velocities[i3 + 1] * dt;
      data.positions[i3 + 2] += data.velocities[i3 + 2] * dt;

      const directionLength = Math.hypot(dx, dy, dz) || 1;
      const blend = Math.min(1, dt * 8);
      data.directions[i3] += (dx / directionLength - data.directions[i3]) * blend;
      data.directions[i3 + 1] += (dy / directionLength - data.directions[i3 + 1]) * blend;
      data.directions[i3 + 2] += (dz / directionLength - data.directions[i3 + 2]) * blend;
      scratch.direction.set(data.directions[i3], data.directions[i3 + 1], data.directions[i3 + 2]).normalize();
      const visible = isSword && i % 3 !== 0 ? 0 : 1;
      const baseScale = data.particleScale[i];
      const scale = baseScale * (1 + 1.8 * scratch.swordMix);
      const object = scratch.object;
      object.position.set(data.positions[i3], data.positions[i3 + 1], data.positions[i3 + 2]);
      object.quaternion.setFromUnitVectors(AXIS, scratch.direction);
      object.scale.set(visible * scale, visible * scale, visible * scale * (1 + Math.min(0.6, scratch.speed * 0.02)));
      object.updateMatrix();
      blades.current.setMatrixAt(i, object.matrix);

      object.position.addScaledVector(scratch.direction, 0.035 * scale);
      object.scale.set(visible * scratch.swordMix * baseScale, visible * scratch.swordMix * baseScale, visible * scratch.swordMix * baseScale);
      object.updateMatrix();
      guards.current.setMatrixAt(i, object.matrix);
    }

    blades.current.instanceMatrix.needsUpdate = true;
    guards.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={blades} args={[undefined, undefined, COUNT]} frustumCulled={false} castShadow>
        <primitive object={bladeGeometry} attach="geometry" />
        <meshPhysicalMaterial
          color="white"
          metalness={0.78}
          roughness={0.28}
          clearcoat={0.38}
          clearcoatRoughness={0.24}
          vertexColors={false}
          envMapIntensity={1.15}
        />
      </instancedMesh>
      <instancedMesh ref={guards} args={[undefined, undefined, COUNT]} frustumCulled={false} castShadow>
        <boxGeometry args={[0.2, 0.035, 0.045]} />
        <meshPhysicalMaterial
          color="#d8c99a"
          metalness={0.86}
          roughness={0.24}
          clearcoat={0.3}
          envMapIntensity={1.2}
        />
      </instancedMesh>
    </>
  );
}
