// MODELO PROVISIONAL (procedural) de loro / ave de compañía. Sustituible por GLB (ver Quadruped.tsx).

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BirdLook } from '../../sim/catalog';
import { blink, damp, Mat, shade, type PetModelProps } from '../common';

export function Bird({ look: lk, anim, youth }: PetModelProps) {
  const look = lk as BirdLook;
  const root = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const wingL = useRef<THREE.Group>(null!);
  const wingR = useRef<THREE.Group>(null!);
  const tail = useRef<THREE.Group>(null!);
  const eyes = useRef<THREE.Group>(null!);
  const crest = useRef<THREE.Group>(null!);

  useFrame((state, dt) => {
    const a = anim.current;
    const t = state.clock.elapsedTime;
    const k = a.reduced ? 0.35 : 1;
    const act = a.action === 'lick' || a.action === 'scratch' ? 'groom' : a.action === 'paw' || a.action === 'bow' ? 'happy' : a.action === 'chew' ? 'eat' : a.action;
    let pitch = -0.12, headRx = 0, headRy = Math.sin(t * 0.7) * 0.25 * k, headRz = Math.sin(t * 0.9) * 0.08, flap = 0.08, bob = 0, puff = 1, crestUp = 0.2;
    let eyeOpen = blink(t, look.size * 3);

    if (act === 'fly') { pitch = 0.75; flap = 0.75 + Math.sin(t * 26) * 0.75; headRx = -0.55; headRy = 0; crestUp = 0; }
    if (act === 'eat' || act === 'drink' || act === 'sniff') { headRx = 0.7 + Math.max(0, Math.sin(t * 9)) * 0.35 * k; pitch = 0.25; headRy = 0; }
    if (act === 'sleep') { headRy = 2.3; headRx = 0.25; headRz = 0; puff = 1.07 + Math.sin(t * 1.5) * 0.015; eyeOpen = 0.08; crestUp = 0; }
    if (act === 'happy') { bob = Math.abs(Math.sin(t * 8)) * 0.1 * k; flap = 0.3 + Math.sin(t * 16) * 0.25; headRz = Math.sin(t * 8) * 0.2; crestUp = 1; }
    if (act === 'attention' || act === 'peek') { headRz = Math.sin(t * 1.7) * 0.42; headRy = 0; crestUp = 1; }
    if (act === 'wash') { flap = 0.35 + Math.sin(t * 20) * 0.3; puff = 1.08; headRz = Math.sin(t * 14) * 0.15; }
    if (act === 'groom') { headRy = 1.5; headRx = 0.5 + Math.sin(t * 8) * 0.1; flap = 0.3; }
    if (act === 'sit') { puff = 1.04; }
    if (act === 'no') { headRy = Math.sin(t * 10) * 0.6; headRz = 0; eyeOpen = Math.min(eyeOpen, 0.45); puff = 1.05; }
    if (a.petted > 0.05) { headRx += 0.3 * a.petted; eyeOpen = Math.min(eyeOpen, 1 - 0.85 * a.petted); crestUp = 1; puff = 1.05; }
    if (a.weak > 0.3) { puff = 1.06; headRx += 0.15; }

    root.current.rotation.x = damp(root.current.rotation.x, pitch, 8, dt);
    root.current.position.y = bob;
    root.current.scale.setScalar(damp(root.current.scale.x, puff, 6, dt));
    head.current.rotation.x = damp(head.current.rotation.x, headRx, 10, dt);
    head.current.rotation.y = damp(head.current.rotation.y, headRy, act === 'no' ? 30 : 6, dt);
    head.current.rotation.z = damp(head.current.rotation.z, headRz, 8, dt);
    wingL.current.rotation.z = damp(wingL.current.rotation.z, flap, act === 'fly' ? 60 : 14, dt);
    wingR.current.rotation.z = -wingL.current.rotation.z;
    tail.current.rotation.x = 0.55 + (act === 'fly' ? -0.5 : Math.sin(t * 1.3) * 0.05);
    eyes.current.scale.y = damp(eyes.current.scale.y, eyeOpen, 30, dt);
    if (crest.current) crest.current.rotation.x = damp(crest.current.rotation.x, -0.9 + crestUp * 0.75, 8, dt);
  });

  const hs = 1.22 + youth * 0.18;
  return (
    <group ref={root}>
      <mesh position={[0, 0.34, 0]} scale={[0.95, 1.08, 0.98]} castShadow><sphereGeometry args={[0.28, 22, 18]} /><Mat c={look.base} /></mesh>
      <mesh position={[0, 0.33, 0.075]} scale={[0.78, 1, 0.8]}><sphereGeometry args={[0.24, 18, 14]} /><Mat c={look.belly} /></mesh>
      {/* alas */}
      {[1, -1].map((s) => (
        <group key={s} ref={s === 1 ? wingL : wingR} position={[0.23 * s, 0.52, -0.02]}>
          <mesh position={[0.02 * s, -0.19, -0.04]} rotation={[0.25, 0, 0]} scale={[0.24, 1.05, 0.72]} castShadow><sphereGeometry args={[0.21, 14, 12]} /><Mat c={look.wing} /></mesh>
          <mesh position={[0.03 * s, -0.33, -0.09]} rotation={[0.45, 0, 0]} scale={[0.18, 0.75, 0.5]}><sphereGeometry args={[0.2, 10, 8]} /><Mat c={shade(look.wing, -0.2)} /></mesh>
        </group>
      ))}
      {/* cola */}
      <group ref={tail} position={[0, 0.2, -0.2]} rotation={[0.55, 0, 0]}>
        {[-0.045, 0, 0.045].map((x, i) => (
          <mesh key={x} position={[x, 0, -0.17 * look.tail]} scale={[0.5, 0.14, 1.9 * look.tail]} castShadow><sphereGeometry args={[0.1, 10, 8]} /><Mat c={i === 1 ? look.wing : shade(look.base, -0.12)} /></mesh>
        ))}
      </group>
      {/* patas */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[0.08 * s, 0.025, 0.03]} scale={[1, 0.5, 1.5]}><sphereGeometry args={[0.045, 8, 6]} /><Mat c="#8C8078" /></mesh>
      ))}
      {/* cabeza */}
      <group ref={head} position={[0, 0.76, 0.04]} scale={hs}>
        <mesh castShadow><sphereGeometry args={[0.215, 22, 18]} /><Mat c={look.base} /></mesh>
        {look.face && <mesh position={[0, 0, 0.075]} scale={[1.0, 0.92, 0.72]}><sphereGeometry args={[0.185, 16, 14]} /><Mat c={look.face} /></mesh>}
        {look.cheek && [1, -1].map((s) => (
          <mesh key={s} position={[0.165 * s, -0.045, 0.1]} scale={[0.5, 1, 1]}><sphereGeometry args={[0.05, 10, 8]} /><Mat c={look.cheek!} /></mesh>
        ))}
        {/* pico ganchudo */}
        <mesh position={[0, -0.03, 0.2]} scale={[0.85, 0.95, 1.2]}><sphereGeometry args={[0.075, 14, 12]} /><Mat c={look.beak} rough={0.4} /></mesh>
        <mesh position={[0, -0.095, 0.25]} rotation={[Math.PI + 0.35, 0, 0]} scale={[0.8, 1, 0.9]}><coneGeometry args={[0.05, 0.1, 10]} /><Mat c={look.beak} rough={0.4} /></mesh>
        <mesh position={[0, -0.105, 0.185]} scale={[0.8, 0.5, 1]}><sphereGeometry args={[0.045, 10, 8]} /><Mat c={shade(look.beak, -0.25)} rough={0.5} /></mesh>
        <group ref={eyes} position={[0, 0.035, 0]}>
          {[1, -1].map((s) => (
            <group key={s} position={[0.135 * s, 0, 0.15]} rotation={[0, 0.6 * s, 0]}>
              <mesh scale={[1, 1.12, 0.5]}><sphereGeometry args={[0.06, 14, 12]} /><Mat c="#241C1A" rough={0.2} /></mesh>
              <mesh position={[0.018, 0.024, 0.03]}><sphereGeometry args={[0.02, 8, 6]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
              <mesh position={[-0.018, -0.02, 0.031]}><sphereGeometry args={[0.009, 6, 6]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
            </group>
          ))}
        </group>
        {!look.cheek && [1, -1].map((s) => (
          <mesh key={s} position={[0.165 * s, -0.055, 0.11]} scale={[0.5, 0.7, 1]}><sphereGeometry args={[0.05, 10, 8]} /><meshStandardMaterial color="#F7A1A6" transparent opacity={0.7} roughness={1} /></mesh>
        ))}
        {look.crest && (
          <group ref={crest} position={[0, 0.17, -0.03]} rotation={[-0.9, 0, 0]}>
            {[0, 1, 2].map((i) => (
              <mesh key={i} position={[0, 0.1 + i * 0.03, -i * 0.045]} rotation={[-0.25 * i, 0, 0]} scale={[0.6, 1, 0.6]}><coneGeometry args={[0.035, 0.22 + i * 0.05, 6]} /><Mat c={look.crest!} /></mesh>
            ))}
          </group>
        )}
      </group>
    </group>
  );
}
