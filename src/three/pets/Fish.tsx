// MODELO PROVISIONAL (procedural) de pez. Sustituible por GLB (ver Quadruped.tsx).

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { FishLook } from '../../sim/catalog';
import { Mat, shade, type PetModelProps } from '../common';

export function Fish({ look: lk, anim, youth }: PetModelProps) {
  const look = lk as FishLook;
  const root = useRef<THREE.Group>(null!);
  const tail = useRef<THREE.Group>(null!);
  const finL = useRef<THREE.Mesh>(null!);
  const finR = useRef<THREE.Mesh>(null!);
  const rx = 0.5, ry = 0.76 * look.tall, rz = 1.02 * look.long; // semiejes relativos del cuerpo
  const R = 0.3;
  const angel = look.tall > 1.3;

  useFrame((state) => {
    const a = anim.current;
    const t = state.clock.elapsedTime;
    const k = a.reduced ? 0.4 : 1;
    const sleeping = a.action === 'sleep';
    const beat = sleeping ? 1.6 : 4 + a.speed * 7 + (a.action === 'happy' ? 6 : 0);
    const amp = (sleeping ? 0.18 : 0.42 + (a.action === 'happy' ? 0.2 : 0)) * k * (1 - 0.5 * a.weak);
    tail.current.rotation.y = Math.sin(t * beat) * amp;
    root.current.rotation.y = a.action === 'no' ? Math.sin(t * 10) * 0.5 : Math.sin(t * beat - 0.8) * amp * 0.18;
    root.current.rotation.z = a.action === 'attention' ? Math.sin(t * 2) * 0.18 : 0;
    root.current.rotation.x = a.action === 'eat' ? -0.5 : a.action === 'sniff' ? 0.45 : 0;
    const f = 0.5 + Math.sin(t * (sleeping ? 2 : 7)) * 0.35;
    finL.current.rotation.y = 0.5 + f;
    finR.current.rotation.y = -0.5 - f;
  });

  const eyeS = 1.05 + youth * 0.25;
  return (
    <group ref={root}>
      <mesh scale={[rx, ry, rz]} castShadow><sphereGeometry args={[R, 24, 18]} /><Mat c={look.base} rough={0.45} /></mesh>
      <mesh position={[0, -R * ry * 0.22, 0.02]} scale={[rx * 0.97, ry * 0.8, rz * 0.9]}><sphereGeometry args={[R, 18, 14]} /><Mat c={look.belly} rough={0.45} /></mesh>
      {look.bands && [0.17, 0.0, -0.17].map((z, i) => { // tres franjas blancas con el borde negro
        const k = R * rz, f = Math.sqrt(Math.max(0.05, 1 - (z / k) ** 2));
        return (
          <group key={i} position={[0, 0, z * (i === 2 ? 1.05 : 1)]}>
            <mesh scale={[R * rx * f * 1.04, R * ry * f * 1.04, 0.5]}><torusGeometry args={[1, i === 1 ? 0.16 : 0.12, 6, 28]} /><Mat c="#1F1F24" rough={0.5} /></mesh>
            <mesh scale={[R * rx * f * 1.06, R * ry * f * 1.06, 0.62]}><torusGeometry args={[1, i === 1 ? 0.11 : 0.08, 6, 28]} /><Mat c={look.bands!} rough={0.45} /></mesh>
          </group>
        );
      })}
      {look.stripes && (angel
        ? [-0.12, 0.02, 0.15].map((z) => {
            const f = Math.sqrt(1 - (z / (R * rz)) ** 2);
            return <mesh key={z} position={[0, 0, z]} scale={[R * rx * f * 1.03, R * ry * f * 1.03, 0.4]}><torusGeometry args={[1, 0.1, 6, 24]} /><Mat c={look.stripes!} rough={0.5} /></mesh>;
          })
        : <mesh position={[0, R * ry * 0.3, -0.03]} scale={[rx * 0.9, ry * 0.75, rz * 0.7]}><sphereGeometry args={[R, 16, 12]} /><Mat c={look.stripes} rough={0.45} /></mesh>
      )}
      {/* cola */}
      <group ref={tail} position={[0, 0, -R * rz * 0.85]}>
        {[1, -1].map((s) => (
          <mesh key={s} position={[0, 0.07 * s * look.tailSize, -0.15 * look.tailSize]} rotation={[0.55 * s, 0, 0]} scale={[0.07, 0.55, 1]}>
            <sphereGeometry args={[0.2 * look.tailSize, 12, 10]} /><meshStandardMaterial color={look.fin} roughness={0.5} transparent opacity={0.88} />
          </mesh>
        ))}
        {look.veil && <mesh position={[0, -0.02, -0.2 * look.tailSize]} scale={[0.06, 0.85, 1.05]}><sphereGeometry args={[0.2 * look.tailSize, 12, 10]} /><meshStandardMaterial color={shade(look.fin, 0.15)} roughness={0.5} transparent opacity={0.8} /></mesh>}
      </group>
      {/* aleta dorsal y ventral */}
      <mesh position={[0, R * ry * (angel ? 1.15 : 0.95), -0.03]} rotation={[angel ? -0.5 : -0.2, 0, 0]} scale={[0.06, angel ? 1.5 : look.veil ? 0.75 : 0.5, angel ? 0.5 : 0.9]}>
        <sphereGeometry args={[0.16, 10, 8]} /><meshStandardMaterial color={look.fin} roughness={0.5} transparent opacity={0.88} />
      </mesh>
      {(angel || look.veil) && (
        <mesh position={[0, -R * ry * (angel ? 1.15 : 0.9), -0.03]} rotation={[angel ? 0.5 : 0.2, 0, 0]} scale={[0.06, angel ? 1.5 : 0.7, angel ? 0.45 : 0.85]}>
          <sphereGeometry args={[0.16, 10, 8]} /><meshStandardMaterial color={look.fin} roughness={0.5} transparent opacity={0.88} />
        </mesh>
      )}
      {/* aletas pectorales */}
      <mesh ref={finL} position={[R * rx * 0.85, -0.04, 0.08]} scale={[0.06, 0.5, 0.9]}><sphereGeometry args={[0.1, 8, 6]} /><meshStandardMaterial color={look.fin} roughness={0.5} transparent opacity={0.85} /></mesh>
      <mesh ref={finR} position={[-R * rx * 0.85, -0.04, 0.08]} scale={[0.06, 0.5, 0.9]}><sphereGeometry args={[0.1, 8, 6]} /><meshStandardMaterial color={look.fin} roughness={0.5} transparent opacity={0.85} /></mesh>
      {/* ojos grandes, mejillas y sonrisa */}
      {[1, -1].map((s) => (
        <group key={s} position={[R * rx * 0.72 * s, 0.05, R * rz * 0.58]} rotation={[0, 0.85 * s, 0]} scale={eyeS}>
          <mesh scale={[1, 1.08, 0.5]}><sphereGeometry args={[0.078, 14, 12]} /><Mat c="#FFFFFF" rough={0.3} /></mesh>
          <mesh position={[0, 0, 0.024]} scale={[1, 1.08, 0.5]}><sphereGeometry args={[0.056, 12, 10]} /><Mat c="#241C1A" rough={0.2} /></mesh>
          <mesh position={[0.02, 0.024, 0.05]}><sphereGeometry args={[0.019, 8, 6]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
          <mesh position={[-0.018, -0.02, 0.05]}><sphereGeometry args={[0.009, 6, 6]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
        </group>
      ))}
      {[1, -1].map((s) => (
        <mesh key={s} position={[R * rx * 0.8 * s, -0.045, R * rz * 0.5]} scale={[0.4, 0.7, 1]}><sphereGeometry args={[0.045, 10, 8]} /><meshStandardMaterial color="#F7A1A6" transparent opacity={0.75} roughness={1} /></mesh>
      ))}
      <mesh position={[0, -0.05, R * rz * 0.955]} rotation={[0.2, 0, Math.PI]}><torusGeometry args={[0.035, 0.009, 6, 12, Math.PI]} /><Mat c={shade(look.base, -0.45)} /></mesh>
    </group>
  );
}
