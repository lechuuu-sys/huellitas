// MODELO PROVISIONAL (procedural) de pez, con proporciones tiernas: cuerpo rechoncho,
// ojos enormes con brillo, mofletes y sonrisa. Sustituible por GLB (ver Quadruped.tsx).

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { FishLook } from '../../sim/catalog';
import { knockPulse, Mat, shade, type PetModelProps } from '../common';

/** Franja que abraza el cuerpo (pez payaso): trozo de esfera entre dos ángulos medidos desde el morro. */
function bandGeo(from: number, to: number) {
  return new THREE.SphereGeometry(1, 32, 6, 0, Math.PI * 2, from, to - from).rotateX(Math.PI / 2);
}

/** Aleta redondeada en forma de abanico, con un borde más oscuro opcional. */
function Fin({ c, edge, scale, position, rotation, opacity = 0.9 }: { c: string; edge?: string; scale: [number, number, number]; position?: [number, number, number]; rotation?: [number, number, number]; opacity?: number }) {
  return (
    <group position={position} rotation={rotation}>
      {edge && <mesh scale={[scale[0] * 0.8, scale[1] * 1.12, scale[2] * 1.12]}><sphereGeometry args={[0.16, 14, 10]} /><Mat c={edge} rough={0.5} /></mesh>}
      <mesh scale={scale} position={[edge ? 0.004 : 0, 0, 0]}><sphereGeometry args={[0.16, 14, 10]} /><meshStandardMaterial color={c} roughness={0.45} transparent={!edge} opacity={edge ? 1 : opacity} /></mesh>
    </group>
  );
}

export function Fish({ look: lk, anim, youth }: PetModelProps) {
  const look = lk as FishLook;
  const root = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const tail = useRef<THREE.Group>(null!);
  const finL = useRef<THREE.Group>(null!);
  const finR = useRef<THREE.Group>(null!);
  const mouth = useRef<THREE.Mesh>(null!);
  // Cuerpo rechoncho: más redondo que alargado.
  const rx = 0.56, ry = 0.82 * look.tall, rz = 0.92 * look.long;
  const R = 0.3;
  const angel = look.tall > 1.3;
  const clown = !!look.bands;
  const edge = clown ? '#1F1F24' : undefined;
  const bands = useMemo(() => (clown ? [[0.5, 0.82], [1.42, 1.78], [2.42, 2.62]].map(([a, b]) => ({ black: bandGeo(a - 0.07, b + 0.07), white: bandGeo(a, b) })) : []), [clown]);

  useFrame((state) => {
    const a = anim.current;
    const t = state.clock.elapsedTime;
    const k = a.reduced ? 0.4 : 1;
    const sleeping = a.action === 'sleep';
    const happy = a.action === 'happy';
    const beat = sleeping ? 1.6 : 5 + a.speed * 8 + (happy ? 10 : 0);
    const amp = (sleeping ? 0.18 : 0.45 + (happy ? 0.25 : 0)) * k * (1 - 0.5 * a.weak);
    tail.current.rotation.y = Math.sin(t * beat) * amp;
    root.current.rotation.y = a.action === 'no' ? Math.sin(t * 10) * 0.5 : Math.sin(t * beat - 0.8) * amp * 0.2;
    root.current.rotation.z = a.action === 'attention' ? Math.sin(t * 2) * 0.18 : happy ? Math.sin(t * 9) * 0.25 * k : 0;
    root.current.rotation.x = a.action === 'eat' ? -0.45 + Math.sin(t * 12) * 0.08 : a.action === 'sniff' ? 0.45 : 0;
    // Golpecitos contra el cristal: el morro avanza de golpe y el cuerpo se aplasta un poco al chocar.
    if (a.action === 'knock') {
      const { push } = knockPulse(t);
      root.current.position.z = push * 0.16 * k;
      body.current.scale.set(1 + push * 0.06, 1 + push * 0.06, 1 - push * 0.1);
    } else {
      root.current.position.z *= 0.85;
      body.current.scale.set(1, 1, 1);
    }
    // La boquita se abre y se cierra (más deprisa al comer).
    mouth.current.scale.y = 0.6 + (Math.sin(t * (a.action === 'eat' ? 14 : 3)) * 0.5 + 0.5) * 0.7;
    const f = 0.5 + Math.sin(t * (sleeping ? 2 : happy ? 14 : 7)) * 0.35;
    finL.current.rotation.y = 0.5 + f;
    finR.current.rotation.y = -0.5 - f;
  });

  const eyeS = 1.3 + youth * 0.3;
  const finC = look.fin;
  return (
    <group ref={root}>
      <group ref={body}>
        <mesh scale={[rx, ry, rz]} castShadow><sphereGeometry args={[R, 28, 20]} /><Mat c={look.base} rough={0.4} /></mesh>
        <mesh position={[0, -R * ry * 0.25, 0.03]} scale={[rx * 0.96, ry * 0.76, rz * 0.88]}><sphereGeometry args={[R, 20, 14]} /><Mat c={look.belly} rough={0.4} /></mesh>
        {bands.map((g, i) => (
          <group key={i} scale={[R * rx, R * ry, R * rz]}>
            <mesh geometry={g.black} scale={1.025}><meshStandardMaterial color="#1F1F24" roughness={0.45} side={THREE.DoubleSide} /></mesh>
            <mesh geometry={g.white} scale={1.035}><meshStandardMaterial color={look.bands} roughness={0.35} side={THREE.DoubleSide} /></mesh>
          </group>
        ))}
        {look.stripes && (angel
          ? [-0.12, 0.02, 0.15].map((z) => {
              const f = Math.sqrt(1 - (z / (R * rz)) ** 2);
              return <mesh key={z} position={[0, 0, z]} scale={[R * rx * f * 1.03, R * ry * f * 1.03, 0.4]}><torusGeometry args={[1, 0.1, 6, 24]} /><Mat c={look.stripes!} rough={0.5} /></mesh>;
            })
          : <mesh position={[0, R * ry * 0.32, -0.04]} scale={[rx * 0.9, ry * 0.72, rz * 0.66]}><sphereGeometry args={[R, 16, 12]} /><Mat c={look.stripes} rough={0.45} /></mesh>
        )}
        {/* mofletes, ojos enormes y sonrisa */}
        {[1, -1].map((s) => (
          <group key={s} position={[R * rx * 0.66 * s, 0.06, R * rz * 0.62]} rotation={[0, 0.72 * s, 0]} scale={eyeS}>
            <mesh scale={[1, 1.08, 0.55]}><sphereGeometry args={[0.078, 16, 12]} /><Mat c="#FFFFFF" rough={0.3} /></mesh>
            <mesh position={[0, -0.004, 0.026]} scale={[1, 1.1, 0.5]}><sphereGeometry args={[0.06, 14, 10]} /><Mat c="#1E1715" rough={0.15} /></mesh>
            <mesh position={[0.022, 0.026, 0.055]}><sphereGeometry args={[0.021, 8, 6]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
            <mesh position={[-0.02, -0.022, 0.055]}><sphereGeometry args={[0.01, 6, 6]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
          </group>
        ))}
        {[1, -1].map((s) => (
          <mesh key={s} position={[R * rx * 0.78 * s, -0.06, R * rz * 0.55]} scale={[0.4, 0.62, 1]}><sphereGeometry args={[0.05, 10, 8]} /><meshStandardMaterial color="#F7909A" transparent opacity={0.8} roughness={1} /></mesh>
        ))}
        <mesh ref={mouth} position={[0, -0.055, R * rz * 0.975]} scale={[1.2, 1, 0.6]}><sphereGeometry args={[0.026, 10, 8]} /><Mat c={shade(look.base, -0.55)} /></mesh>
      </group>
      {/* cola en abanico */}
      <group ref={tail} position={[0, 0, -R * rz * 0.88]}>
        {[1, -1].map((s) => (
          <Fin key={s} c={finC} edge={edge} position={[0, 0.07 * s * look.tailSize, -0.13 * look.tailSize]} rotation={[0.6 * s, 0, 0]} scale={[0.08, 0.5 * look.tailSize, 0.95 * look.tailSize]} />
        ))}
        {look.veil && <Fin c={shade(finC, 0.15)} position={[0, -0.02, -0.18 * look.tailSize]} scale={[0.06, 0.85 * look.tailSize, 1.05 * look.tailSize]} opacity={0.8} />}
      </group>
      {/* aleta dorsal (el pez payaso la tiene partida en dos lóbulos) y ventral */}
      {clown
        ? [0.06, -0.1].map((z, i) => <Fin key={z} c={finC} edge={edge} position={[0, R * ry * 0.93, z]} rotation={[-0.25, 0, 0]} scale={[0.06, i ? 0.55 : 0.45, 0.55]} />)
        : <Fin c={finC} edge={edge} position={[0, R * ry * (angel ? 1.15 : 0.95), -0.03]} rotation={[angel ? -0.5 : -0.2, 0, 0]} scale={[0.06, angel ? 1.5 : look.veil ? 0.75 : 0.5, angel ? 0.5 : 0.9]} />}
      {(angel || look.veil || clown) && (
        <Fin c={finC} edge={edge} position={[0, -R * ry * (angel ? 1.15 : 0.88), -0.04]} rotation={[angel ? 0.5 : 0.25, 0, 0]} scale={[0.06, angel ? 1.5 : 0.5, angel ? 0.45 : 0.6]} opacity={0.85} />
      )}
      {/* aletas pectorales: como bracitos que reman */}
      <group ref={finL} position={[R * rx * 0.88, -0.05, 0.06]}><Fin c={finC} edge={edge} position={[0, 0, -0.05]} scale={[0.07, 0.42, 0.62]} /></group>
      <group ref={finR} position={[-R * rx * 0.88, -0.05, 0.06]}><Fin c={finC} edge={edge} position={[0, 0, -0.05]} scale={[0.07, 0.42, 0.62]} /></group>
    </group>
  );
}
