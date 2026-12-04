// Paseo (solo perros y gatos): una calle que termina en un parque para mascotas.
// Escena propia y temporal: al terminar se vuelve a la vivienda con todo como estaba.
// Decorado procedural provisional, como el resto del juego.

import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BREEDS, getBreed, getLook } from '../sim/catalog';
import { growthScale, youthOf } from '../sim/engine';
import { useGame } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { t } from '../i18n';
import { Mat, newAnim, shade, type Anim, type AnimAction } from './common';
import { daylight, FitFov } from './Scene';
import { PetModel } from './pets/PetModel';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const STREET_END = 25.5;
const PARK = { x0: 27, x1: 45, z0: -6, z1: 5 };
const TREE = V(31, 0, -4);
/** Árboles del parque a los que los perros van a oler y hacer pis. */
const TREES = [TREE, V(44, 0, -5.4), V(33, 0, 4.6), V(44.4, 0, 4.2)];
const PARK_CENTER = V(36, 0, -0.5);

interface Step { to: THREE.Vector3; run?: boolean; arc?: number; then?: [AnimAction, number]; cb?: () => void; face?: number; sniff?: boolean }
interface Mover {
  pos: THREE.Vector3; heading: number; spd: number; queue: Step[]; from: THREE.Vector3; act: AnimAction; actT: number; idleT: number;
  after: (() => void) | null; face: number | null;
  /** Ocupado en una escena social (presentarse, perseguirse, pelearse): no decide por su cuenta. */
  busy: boolean;
  /** Persigue a otro: su destino se actualiza cada fotograma. */
  follow: Mover | null;
  hidden: boolean;
}
const newMover = (p: THREE.Vector3): Mover => ({ pos: p.clone(), heading: Math.PI / 2, spd: 0, queue: [], from: p.clone(), act: 'idle', actT: 0, idleT: 1.5, after: null, face: null, busy: false, follow: null, hidden: false });

/** Avanza un cuerpo por su cola de pasos: acelera, gira en curva, sube rampas y salta obstáculos. Devuelve la acción visible. */
function stepMover(m: Mover, dt: number, speedMult: number): { action: AnimAction; speed: number } {
  if (m.actT > 0) {
    if (m.face !== null) { const dh = ((m.face - m.heading + Math.PI * 3) % TAU) - Math.PI; m.heading += dh * (1 - Math.exp(-8 * dt)); }
    m.actT -= dt;
    if (m.actT <= 0) { const f = m.after; m.after = null; f?.(); }
    return { action: m.act, speed: 0 };
  }
  const s = m.queue[0];
  if (!s) return { action: 'idle', speed: 0 };
  const dx = s.to.x - m.pos.x, dz = s.to.z - m.pos.z, d = Math.hypot(dx, dz);
  const total = Math.max(0.001, Math.hypot(s.to.x - m.from.x, s.to.z - m.from.z));
  const want = Math.atan2(dx, dz);
  const diff = Math.abs(((want - m.heading + Math.PI * 3) % TAU) - Math.PI);
  const desired = (s.run ? 3.3 : 1.35) * speedMult * (m.follow ? 0.92 : 1) * Math.min(1, 0.35 + d * 0.9) * (diff > 1.1 ? 0.25 : diff > 0.45 ? 0.65 : 1);
  m.spd += (desired - m.spd) * (1 - Math.exp(-(desired > m.spd ? 3.5 : 8) * dt));
  if (d < 0.12) {
    m.pos.copy(s.to); m.spd *= 0.5;
    m.queue.shift(); m.from.copy(m.pos);
    m.face = s.face ?? null;
    if (s.then) { m.act = s.then[0]; m.actT = s.then[1]; m.after = s.cb ?? null; } else s.cb?.();
    return { action: 'walk', speed: 0.1 };
  }
  const dh = ((want - m.heading + Math.PI * 3) % TAU) - Math.PI;
  m.heading += dh * (1 - Math.exp(-(diff > 1.1 ? 8 : 6) * dt));
  const len = Math.min(d, m.spd * dt);
  if (d < 0.6 || s.arc || s.to.y !== m.from.y) { m.pos.x += (dx / d) * len; m.pos.z += (dz / d) * len; }
  else { m.pos.x += Math.sin(m.heading) * len; m.pos.z += Math.cos(m.heading) * len; }
  const u = 1 - Math.min(1, d / total);
  m.pos.y = m.from.y + (s.to.y - m.from.y) * u + (s.arc ? Math.sin(Math.PI * u) * s.arc : 0);
  return { action: 'walk', speed: Math.max(0.1, m.spd) };
}

// ───────────── Decorado ─────────────

function Tree({ p, s = 1 }: { p: [number, number, number]; s?: number }) {
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.28, 0.4, 2.2, 10]} /><Mat c="#8C6642" rough={1} /></mesh>
      {[[0, 3.1, 0, 1.5], [0.9, 2.6, 0.3, 1.0], [-0.8, 2.7, -0.2, 1.05], [0.1, 3.9, 0.1, 0.95]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow><sphereGeometry args={[r, 14, 12]} /><Mat c={i % 2 ? '#86B86F' : '#74A85E'} rough={1} /></mesh>
      ))}
    </group>
  );
}

function House({ x, c, roof }: { x: number; c: string; roof: string }) {
  return (
    <group position={[x, 0, -8.2]}>
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow><boxGeometry args={[3.6, 3, 3]} /><Mat c={c} rough={1} /></mesh>
      <mesh position={[0, 3.75, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[3.0, 1.6, 4]} /><Mat c={roof} rough={1} /></mesh>
      <mesh position={[-0.9, 0.95, 1.51]}><boxGeometry args={[0.8, 1.9, 0.06]} /><Mat c="#8C6642" /></mesh>
      {[[0.75, 1.9], [0.75, 0.8]].map(([wx, wy], i) => i === 0 && (
        <group key={i} position={[wx, wy, 1.51]}>
          <mesh><boxGeometry args={[1.1, 1.0, 0.06]} /><Mat c="#FBF5E6" /></mesh>
          <mesh position={[0, 0, 0.035]}><planeGeometry args={[0.9, 0.8]} /><meshBasicMaterial color="#BFE0F0" /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.25, 2.0]} castShadow><boxGeometry args={[3.6, 0.5, 0.12]} /><Mat c="#FBF5E6" /></mesh>
    </group>
  );
}

/** Coche de juguete: carrocería redondeada, cabina en cúpula, ruedas gorditas y faros con brillo. */
function Car({ x, z, c, flip = false }: { x: number; z: number; c: string; flip?: boolean }) {
  return (
    <group position={[x, 0, z]} rotation={[0, flip ? Math.PI : 0, 0]}>
      {/* carrocería: una cápsula tumbada */}
      <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1.7]} castShadow><capsuleGeometry args={[0.45, 2.1, 8, 20]} /><Mat c={c} rough={0.3} /></mesh>
      {/* cabina: cristal y techo redondos */}
      <mesh position={[-0.2, 1.0, 0]} scale={[1.25, 0.62, 0.92]} castShadow><sphereGeometry args={[0.72, 24, 16]} /><meshStandardMaterial color="#BFE6FA" roughness={0.08} /></mesh>
      <mesh position={[-0.25, 1.16, 0]} scale={[1.08, 0.58, 0.86]} castShadow><sphereGeometry args={[0.72, 24, 16]} /><Mat c={shade(c, 0.12)} rough={0.3} /></mesh>
      {/* ruedas gorditas */}
      {[[1.0, 0.74], [-1.05, 0.74], [1.0, -0.74], [-1.05, -0.74]].map(([wx, wz]) => (
        <group key={`${wx}${wz}`} position={[wx, 0.34, wz]}>
          <mesh castShadow><torusGeometry args={[0.2, 0.14, 12, 24]} /><Mat c="#4A4652" rough={0.7} /></mesh>
          <mesh scale={[1, 1, 0.45]}><sphereGeometry args={[0.16, 14, 10]} /><Mat c="#F4F1EA" rough={0.3} /></mesh>
        </group>
      ))}
      {/* faros como ojitos, mofletes y una sonrisa en el parachoques */}
      {[0.42, -0.42].map((wz) => (
        <group key={wz} position={[1.47, 0.72, wz]}>
          <mesh scale={[0.5, 1, 1]}><sphereGeometry args={[0.15, 14, 10]} /><meshStandardMaterial color="#FFF8DC" emissive="#FFF1B8" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.07, 0.04, 0.03]}><sphereGeometry args={[0.035, 8, 6]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
        </group>
      ))}
      {[0.62, -0.62].map((wz) => <mesh key={wz} position={[1.38, 0.56, wz]} scale={[0.3, 0.6, 1]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#FF9FB0" transparent opacity={0.8} /></mesh>)}
      <mesh position={[1.53, 0.48, 0]} rotation={[0, Math.PI / 2, Math.PI]}><torusGeometry args={[0.16, 0.025, 6, 16, Math.PI]} /><Mat c={shade(c, -0.45)} /></mesh>
    </group>
  );
}

/** Maceta con flores (el perro se para a olerlas). */
function Flowers({ x, z, colors }: { x: number; z: number; colors: string[] }) {
  return (
    <group position={[x, 0, z]} scale={1.45}>
      <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.32, 0.24, 0.4, 16]} /><Mat c="#D98E6A" /></mesh>
      <mesh position={[0, 0.41, 0]}><cylinderGeometry args={[0.3, 0.3, 0.04, 16]} /><Mat c="#7A5A3E" rough={1} /></mesh>
      {colors.map((c, i) => {
        const a = (i / colors.length) * Math.PI * 2, r = i === 0 ? 0 : 0.17;
        const px = Math.cos(a) * r, pz = Math.sin(a) * r, h = 0.62 + (i % 2) * 0.1;
        return (
          <group key={i} position={[px, 0, pz]}>
            <mesh position={[0, (0.42 + h) / 2, 0]}><cylinderGeometry args={[0.015, 0.015, h - 0.42, 5]} /><Mat c="#6FA86A" /></mesh>
            {Array.from({ length: 5 }, (_, k) => <mesh key={k} position={[Math.cos(k * 1.257) * 0.06, h, Math.sin(k * 1.257) * 0.06]} scale={[1, 0.5, 1]}><sphereGeometry args={[0.05, 8, 6]} /><Mat c={c} /></mesh>)}
            <mesh position={[0, h + 0.02, 0]}><sphereGeometry args={[0.035, 8, 6]} /><Mat c="#F7D25C" /></mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Boca de riego rechoncha y bolardos de colores: los postes preferidos para olfatear. */
function Hydrant({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} scale={1.3}>
      <mesh position={[0, 0.3, 0]} castShadow><capsuleGeometry args={[0.17, 0.32, 6, 14]} /><Mat c="#E8574F" rough={0.4} /></mesh>
      <mesh position={[0, 0.62, 0]} scale={[1, 0.7, 1]}><sphereGeometry args={[0.17, 14, 10]} /><Mat c="#F2C76B" rough={0.4} /></mesh>
      {[1, -1].map((s) => <mesh key={s} position={[0, 0.36, s * 0.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.08, 10]} /><Mat c="#F2C76B" /></mesh>)}
    </group>
  );
}
function Bollard({ x, z, c }: { x: number; z: number; c: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.35, 0]} castShadow><capsuleGeometry args={[0.12, 0.45, 6, 12]} /><Mat c="#F4F1EA" rough={0.5} /></mesh>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.125, 0.125, 0.1, 14]} /><Mat c={c} /></mesh>
    </group>
  );
}

/** Rincones de la acera que el perro va oliendo de camino al parque. */
const SNIFFS: { x: number; z: number; post: boolean }[] = [
  { x: 3.2, z: 1.05, post: false }, { x: 5.6, z: -1.05, post: true }, { x: 7, z: -1.15, post: true },
  { x: 10.2, z: 1.05, post: false }, { x: 12.6, z: -1.05, post: true }, { x: 15.6, z: 1.05, post: false },
  { x: 17, z: -1.15, post: true }, { x: 19.4, z: -1.05, post: true }, { x: 22.3, z: 1.05, post: false },
];

function Block({ x, h, c }: { x: number; h: number; c: string }) {
  return (
    <group position={[x, 0, -15]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[4.2, h, 4]} /><Mat c={c} rough={1} /></mesh>
      {Array.from({ length: Math.floor(h / 1.6) }, (_, r) => [-1.2, 0, 1.2].map((wx) => (
        <mesh key={`${r}${wx}`} position={[wx, 1.2 + r * 1.6, 2.01]}><planeGeometry args={[0.7, 0.8]} /><meshBasicMaterial color="#CFE6F2" /></mesh>
      )))}
      <mesh position={[0, h + 0.1, 0]}><boxGeometry args={[4.4, 0.2, 4.2]} /><Mat c={shade(c, -0.15)} /></mesh>
    </group>
  );
}

function Street({ onGround }: { onGround: (e: ThreeEvent<MouseEvent>) => void }) {
  const houses = [['#F3D9C4', '#C8704D'], ['#D5E8F3', '#6E8FAE'], ['#F5ECC3', '#B9896A'], ['#DCEBD3', '#7FA36C'], ['#F1D5D8', '#B96A6A']];
  return (
    <group>
      <mesh position={[23, -0.06, -3]} receiveShadow><boxGeometry args={[80, 0.1, 40]} /><Mat c="#9CC47E" rough={1} /></mesh>
      <mesh position={[12.5, 0.02, 0]} receiveShadow onClick={onGround}><boxGeometry args={[27, 0.08, 2.6]} /><Mat c="#E3DCCB" rough={1} /></mesh>
      {Array.from({ length: 18 }, (_, i) => <mesh key={i} position={[i * 1.5 - 0.5, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.04, 2.6]} /><meshBasicMaterial color="#C9C0AB" /></mesh>)}
      <mesh position={[12.5, 0.0, -3.4]} receiveShadow><boxGeometry args={[27, 0.06, 3.8]} /><Mat c="#8D9199" rough={1} /></mesh>
      <mesh position={[12.5, 0.05, -1.45]}><boxGeometry args={[27, 0.1, 0.1]} /><Mat c="#C9C0AB" /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[i * 3 + 0.5, 0.04, -3.4]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.4, 0.14]} /><meshBasicMaterial color="#F4F1E6" /></mesh>)}
      <mesh position={[12.5, 0.02, -6.3]} receiveShadow><boxGeometry args={[27, 0.08, 1.4]} /><Mat c="#E3DCCB" rough={1} /></mesh>
      {houses.map(([c, r], i) => <House key={i} x={2 + i * 5} c={c} roof={r} />)}
      {[['#E8D5C0', 9], ['#C9D9E3', 12], ['#EAD8B8', 7.5], ['#D9C8DE', 10.5], ['#CFE0C8', 8.5], ['#E9C9B8', 11], ['#D5D8DE', 9.5]].map(([c, h], i) => <Block key={i} x={-1 + i * 5.2} h={h as number} c={c as string} />)}
      <Car x={4} z={-4.3} c="#FF8FA3" />
      <Car x={11.5} z={-4.3} c="#7FC8F8" />
      <Car x={19} z={-4.3} c="#FFD166" flip />
      <Car x={8} z={-2.5} c="#9BE39B" flip />
      <Car x={15.5} z={-2.5} c="#C3A6FF" />
      {[4.5, 9.5, 14.5, 19.5].map((x) => <Tree key={x} p={[x, 0, -6.4]} s={0.62} />)}
      {SNIFFS.filter((p) => !p.post).map((p, i) => <Flowers key={i} x={p.x} z={p.z + 0.2} colors={[['#FF8FA3', '#FFD166', '#C3A6FF', '#FFFFFF', '#FF8FA3'], ['#7FC8F8', '#FFB3C7', '#FFD166', '#FF8FA3'], ['#C3A6FF', '#FFFFFF', '#FF9F68', '#FFD166', '#7FC8F8']][i % 3]} />)}
      <Hydrant x={5.6} z={-1.15} />
      {[[12.6, '#7FC8F8'], [19.4, '#FF8FA3']].map(([x, c]) => <Bollard key={x as number} x={x as number} z={-1.15} c={c as string} />)}
      {/* flores en los jardines de las casas */}
      {[0.6, 5.6, 10.6, 15.6, 20.6].map((x, i) => [0, 0.5, 1, 1.5].map((dx) => (
        <group key={`${x}${dx}`} position={[x + dx, 0, -6.05]}>
          <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.012, 0.012, 0.28, 4]} /><Mat c="#6FA86A" /></mesh>
          <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.075, 8, 6]} /><Mat c={['#FF8FA3', '#FFD166', '#C3A6FF', '#7FC8F8', '#FF9F68'][(i + dx * 2) % 5]} /></mesh>
        </group>
      )))}
      {[7, 17].map((x) => (
        <group key={x} position={[x, 0, -1.2]}>
          <mesh position={[0, 1.6, 0]} castShadow><cylinderGeometry args={[0.06, 0.09, 3.2, 12]} /><Mat c="#6E8FAE" /></mesh>
          <mesh position={[0, 0.12, 0]}><sphereGeometry args={[0.16, 12, 8]} /><Mat c="#6E8FAE" /></mesh>
          <mesh position={[0, 3.25, 0]}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#FFF3C4" emissive="#F7C873" emissiveIntensity={0.6} /></mesh>
        </group>
      ))}
    </group>
  );
}

interface ParkMess { id: number; pos: THREE.Vector3; kind: 'pee' | 'poo' }

function Park({ onGround, onItem, messes, onMess }: { onGround: (e: ThreeEvent<MouseEvent>) => void; onItem: (id: string) => (e: ThreeEvent<MouseEvent>) => void; messes: ParkMess[]; onMess: (id: number) => void }) {
  const W = '#B98A5E', WD = '#8C6642';
  const posts = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = 26; x <= 46; x += 1.25) { out.push([x, -7]); out.push([x, 6]); }
    for (let z = -7; z <= 6; z += 1.3) { out.push([46, z]); if (Math.abs(z) > 1.6) out.push([26, z]); }
    return out;
  }, []);
  return (
    <group>
      <mesh position={[36, 0.02, -0.5]} receiveShadow onClick={onGround}><boxGeometry args={[20, 0.06, 13]} /><Mat c="#A9D08A" rough={1} /></mesh>
      <mesh position={[29, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={onGround}><planeGeometry args={[6, 2.2]} /><Mat c="#E8DCC0" rough={1} /></mesh>
      {posts.map(([x, z], i) => <mesh key={i} position={[x, 0.45, z]} castShadow><boxGeometry args={[0.14, 0.9, 0.14]} /><Mat c="#FBF5E6" /></mesh>)}
      {[[36, -7, 20, 0.1], [36, 6, 20, 0.1]].map(([x, z, w], i) => <mesh key={i} position={[x, 0.62, z]}><boxGeometry args={[w, 0.1, 0.06]} /><Mat c="#FBF5E6" /></mesh>)}
      <mesh position={[46, 0.62, -0.5]}><boxGeometry args={[0.06, 0.1, 13]} /><Mat c="#FBF5E6" /></mesh>
      {/* arco de entrada */}
      {[-1.5, 1.5].map((z) => <mesh key={z} position={[26, 1.2, z]} castShadow><boxGeometry args={[0.22, 2.4, 0.22]} /><Mat c={WD} /></mesh>)}
      <mesh position={[26, 2.5, 0]} castShadow><boxGeometry args={[0.26, 0.5, 3.6]} /><Mat c={W} /></mesh>
      <mesh position={[25.86, 2.5, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[1.15, 1, 0.1]}><sphereGeometry args={[0.16, 10, 8]} /><Mat c="#FBF5E6" /></mesh>
      {/* árboles */}
      <group onClick={onItem('tree')}><Tree p={[TREE.x, 0, TREE.z]} s={1.1} /></group>
      <Tree p={[44, 0, -5.4]} s={0.9} /><Tree p={[33, 0, 4.6]} s={0.8} /><Tree p={[44.4, 0, 4.2]} s={0.95} />
      {/* pis y cacas: al tocarlos se recogen y desaparecen */}
      {messes.map((m) => (
        <group key={m.id} position={[m.pos.x, 0.06, m.pos.z]} onClick={(e) => { if (e.delta > 8) return; e.stopPropagation(); onMess(m.id); }}>
          <mesh visible={false}><cylinderGeometry args={[0.6, 0.6, 0.5, 10]} /></mesh>
          {m.kind === 'pee'
            ? <mesh><cylinderGeometry args={[0.38, 0.4, 0.012, 18]} /><meshStandardMaterial color="#E9D56A" roughness={0.15} transparent opacity={0.8} /></mesh>
            : [[0, 0.07, 0.17], [0, 0.17, 0.12], [0, 0.25, 0.07]].map(([x, y, r], i) => <mesh key={i} position={[x, y, 0]} scale={[1, 0.75, 1]} castShadow><sphereGeometry args={[r, 12, 10]} /><Mat c="#7A5232" rough={0.6} /></mesh>)}
        </group>
      ))}
      {/* rampa en A */}
      <group onClick={onItem('ramp')} position={[37, 0, -3]}>
        {[-1, 1].map((s) => (
          <group key={s} position={[0.8 * s, 0.55, 0]} rotation={[0, 0, -0.6 * s]}>
            <mesh castShadow receiveShadow><boxGeometry args={[1.95, 0.09, 1.0]} /><Mat c={W} /></mesh>
            {[-0.6, -0.2, 0.2, 0.6].map((x) => <mesh key={x} position={[x, 0.06, 0]}><boxGeometry args={[0.06, 0.04, 1.0]} /><Mat c={WD} /></mesh>)}
          </group>
        ))}
        <mesh position={[0, 0.55, 0]}><boxGeometry args={[0.1, 1.1, 1.0]} /><Mat c={WD} /></mesh>
      </group>
      {/* valla de salto */}
      <group onClick={onItem('hurdle')} position={[36, 0, 2.2]}>
        {[-0.75, 0.75].map((z) => <mesh key={z} position={[0, 0.45, z]} castShadow><boxGeometry args={[0.12, 0.9, 0.12]} /><Mat c={WD} /></mesh>)}
        <mesh position={[0, 0.55, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.05, 0.05, 1.5, 8]} /><Mat c="#E2604A" /></mesh>
        <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.04, 0.04, 1.5, 8]} /><Mat c="#FBF5E6" /></mesh>
        <mesh position={[0, 0.4, 0]}><boxGeometry args={[0.6, 0.9, 1.7]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </group>
      {/* puente de madera */}
      <group onClick={onItem('bridge')} position={[41, 0, 0.6]}>
        <mesh position={[0, 0.62, 0]} castShadow receiveShadow><boxGeometry args={[2.5, 0.1, 1.0]} /><Mat c={W} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[1.68 * s, 0.31, 0]} rotation={[0, 0, -0.62 * s]} castShadow><boxGeometry args={[1.1, 0.09, 1.0]} /><Mat c={W} /></mesh>)}
        {[-0.5, 0.5].map((z) => [-1.2, 0, 1.2].map((x) => <mesh key={`${x}${z}`} position={[x, 0.95, z]}><boxGeometry args={[0.08, 0.6, 0.08]} /><Mat c={WD} /></mesh>))}
        {[-0.5, 0.5].map((z) => <mesh key={z} position={[0, 1.25, z]}><boxGeometry args={[2.5, 0.07, 0.07]} /><Mat c={WD} /></mesh>)}
        {[-1.15, 1.15].map((x) => <mesh key={x} position={[x, 0.3, 0]}><boxGeometry args={[0.12, 0.6, 0.9]} /><Mat c={WD} /></mesh>)}
      </group>
      {/* tocones para saltar */}
      <group onClick={onItem('stumps')}>
        {[[40, 0.35, -4.6], [41.1, 0.55, -4.9], [42.2, 0.35, -4.5]].map(([x, h, z]) => (
          <group key={x} position={[x, 0, z]}>
            <mesh position={[0, h / 2, 0]} castShadow><cylinderGeometry args={[0.4, 0.44, h, 14]} /><Mat c={WD} rough={1} /></mesh>
            <mesh position={[0, h + 0.005, 0]}><cylinderGeometry args={[0.36, 0.36, 0.01, 14]} /><Mat c="#E0C49A" /></mesh>
          </group>
        ))}
      </group>
      {/* banco */}
      <group onClick={onItem('bench')} position={[30, 0, 3.8]}>
        <mesh position={[0, 0.5, 0]} castShadow><boxGeometry args={[1.8, 0.1, 0.6]} /><Mat c={W} /></mesh>
        <mesh position={[0, 0.95, 0.28]} castShadow><boxGeometry args={[1.8, 0.5, 0.08]} /><Mat c={W} /></mesh>
        {[-0.75, 0.75].map((x) => <mesh key={x} position={[x, 0.25, 0]}><boxGeometry args={[0.1, 0.5, 0.55]} /><Mat c="#4E5257" /></mesh>)}
      </group>
      {/* flores */}
      {[[28.5, -5.5], [34, -6], [45, 0], [38, 5.2], [29, 5.3]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          {[0, 1, 2].map((k) => <mesh key={k} position={[k * 0.25 - 0.25, 0.16, (k % 2) * 0.2]}><sphereGeometry args={[0.1, 8, 6]} /><Mat c={['#F08A9B', '#F2C76B', '#B79AD9'][(i + k) % 3]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

// ───────────── Animales del parque ─────────────

interface Npc { id: number; m: Mover; anim: Anim; look: any; scale: number; r: number; lastPee: number; voice: { pitch: number; kind: 'normal' | 'small' | 'gruff' } }
/** Cuerpo que participa en encuentros y choques: la mascota del jugador (id −1) o un perro del parque. */
interface Body { id: number; m: Mover; r: number }

/** Perro del parque: solo dibuja; el director de escena decide qué hace. */
function ParkDog({ npc, thought }: { npc: Npc; thought?: string }) {
  const g = useRef<THREE.Group>(null!);
  useFrame(() => { g.current.position.copy(npc.m.pos); g.current.rotation.y = npc.m.heading; g.current.visible = !npc.m.hidden; });
  return (
    <group ref={g} scale={npc.scale}>
      <PetModel species="dog" look={npc.look} anim={{ current: npc.anim }} youth={0} />
      {thought && <Html position={[0, 1.35, 0]} center zIndexRange={[5, 0]}><div className="thought-3d">{thought}</div></Html>}
    </group>
  );
}

/** Nube de pelea, al estilo de los dibujos animados. Tocarla separa a los perros. */
function FightCloud({ at, onSplit }: { at: THREE.Vector3; onSplit: () => void }) {
  const g = useRef<THREE.Group>(null!);
  const puffs = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ a: (i / 11) * TAU, r: rnd(0.35, 0.75), y: rnd(0.2, 1.1), s: rnd(0.35, 0.6), o: Math.random() * TAU })), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    g.current.position.set(at.x + Math.sin(t * 17) * 0.08, 0, at.z + Math.cos(t * 13) * 0.08);
    g.current.rotation.y = t * 2.5;
    refs.current.forEach((m, i) => { if (m) m.scale.setScalar(puffs[i].s * (1 + Math.sin(t * 11 + puffs[i].o) * 0.18)); });
  });
  return (
    <group ref={g} onClick={(e) => { e.stopPropagation(); onSplit(); }}>
      {puffs.map((p, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }} position={[Math.cos(p.a) * p.r, p.y, Math.sin(p.a) * p.r]} castShadow>
          <sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={i % 3 ? '#EDEAE4' : '#D6D0C6'} roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 0.7, 0]}><sphereGeometry args={[1.3, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Html position={[0, 1.9, 0]} center zIndexRange={[5, 0]}><button className="fight-label" onClick={onSplit}>💥 ¡Tócala para separarlos!</button></Html>
    </group>
  );
}

function World({ api }: { api: React.MutableRefObject<WalkApi> }) {
  const pet = useGame((s) => s.save.activePet!);
  const cat = pet.species === 'cat';
  const look = useMemo(() => getLook(pet.species, pet.breed, pet.colorIdx), [pet.species, pet.breed, pet.colorIdx]);
  const youth = youthOf(pet);
  const scale = (look as any).size * growthScale(pet) * 1.55;
  const speedMult = (cat ? 0.62 : 1) * getBreed(pet.species, pet.breed).energy * (1 + 0.4 * youth);
  const g = useRef<THREE.Group>(null!);
  const leash = useRef<THREE.Mesh>(null!);
  const handle = useRef<THREE.Mesh>(null!);
  const anim = useRef(newAnim());
  const m = useRef(newMover(V(1, 0, 0)));
  const focus = useRef(V(1, 0.6, 0));
  const hand = useRef(V(0, 2.4, 2));
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const [messes, setMesses] = useState<ParkMess[]>([]);
  const sniffed = useRef(new Set<number>());
  const messId = useRef(0);
  const addMess = (pos: THREE.Vector3, kind: ParkMess['kind']) => setMesses((p) => [...p.slice(-10), { id: ++messId.current, pos, kind }]);
  const pickUp = (id: number) => { setMesses((p) => p.filter((x) => x.id !== id)); sfx.play('clean'); say('✨', 'walk.cleaned'); };
  const [thoughts, setThoughts] = useState<Record<number, string>>({});
  const [fight, setFight] = useState<{ at: THREE.Vector3 } | null>(null);
  const fightRef = useRef<{ a: Body; b: Body; t: number } | null>(null);
  /** Relación entre cada pareja: se conocen UNA sola vez y quedan como amigos o como rivales. */
  const rel = useRef(new Map<string, 'meeting' | 'friend' | 'enemy'>());
  const relKey = (x: number, y: number) => (x < y ? `${x}:${y}` : `${y}:${x}`);
  const director = useRef({ next: 6, met: false, pooed: false });
  const ME = -1;

  // Otros perros (solo si la mascota es un perro: a los gatos no se les mezcla con perros).
  const npcs = useMemo<Npc[]>(() => {
    if (cat) return [];
    const pool = BREEDS.dog.filter((x) => x.id !== pet.breed).map((x) => x.id);
    return [0, 1, 2, 3].map((i) => {
      const breed = pool[(i * 3 + 1) % pool.length];
      const lk = getLook('dog', breed, Math.floor(Math.random() * getBreed('dog', breed).colors.length));
      const sc = (lk as any).size * 1.45;
      const kind = getBreed('dog', breed).voice ?? 'normal';
      return { id: i, m: newMover(V(32 + i * 3.6, 0, i % 2 ? 2.8 : -2)), anim: newAnim(), look: lk, scale: sc, r: 0.3 * sc, lastPee: -99, voice: { kind, pitch: kind === 'gruff' ? 0.78 : rnd(0.85, 1.2) } };
    });
  }, [cat, pet.breed]);

  const say = (icon: string, key: string) => api.current.say(icon, key);
  const think = (id: number, emoji: string, ms = 3200) => {
    setThoughts((x) => ({ ...x, [id]: emoji }));
    setTimeout(() => setThoughts((x) => { if (x[id] !== emoji) return x; const y = { ...x }; delete y[id]; return y; }), ms);
  };
  const b = m.current;
  const me: Body = { id: ME, m: b, r: 0.3 * scale };
  const inPark = (p: THREE.Vector3) => V(THREE.MathUtils.clamp(p.x, PARK.x0 + 0.8, PARK.x1 - 0.8), 0, THREE.MathUtils.clamp(p.z, PARK.z0 + 0.6, PARK.z1 - 0.6));
  const randomPark = () => V(rnd(PARK.x0 + 1, PARK.x1 - 1), 0, rnd(PARK.z0 + 0.6, PARK.z1 - 0.6));

  /**
   * Primer encuentro (y único) entre dos animales: se huelen el culete de lado y al revés.
   * Si se caen bien quedan como amigos; si no, hay una pelea… y ya no se vuelven a presentar.
   */
  const meet = (A: Body, B: Body, done?: (friends: boolean) => void) => {
    const key = relKey(A.id, B.id);
    if (rel.current.has(key)) return;
    rel.current.set(key, 'meeting');
    const P = inPark(A.m.pos.clone().add(B.m.pos).multiplyScalar(0.5));
    const gap = (A.r + B.r) / 2 + 0.02;
    A.m.busy = B.m.busy = true; A.m.follow = B.m.follow = null;
    let left = 2;
    const end = () => {
      if (--left > 0) return;
      left = -99; // ya terminado (por llegada de ambos o por tiempo)
      const odds = __DEBUG__ && typeof (window as any).__meetOdds === 'number' ? (window as any).__meetOdds : A.id === ME || B.id === ME ? 0.8 : 0.72;
      const friends = Math.random() < odds;
      rel.current.set(key, friends ? 'friend' : 'enemy');
      A.m.face = B.m.face = null;
      if (friends) {
        A.m.busy = B.m.busy = false;
        think(A.id, '🤝'); think(B.id, '💛');
        A.m.act = B.m.act = 'happy'; A.m.actT = B.m.actT = 1.6;
      } else brawl(A, B);
      done?.(friends);
    };
    A.m.actT = B.m.actT = 0;
    A.m.queue = [{ to: V(P.x, 0, P.z - gap), run: true, then: ['sniff', 3.2], face: Math.PI / 2, cb: end }];
    B.m.queue = [{ to: V(P.x, 0, P.z + gap), run: true, then: ['sniff', 3.2], face: -Math.PI / 2, cb: end }];
    setTimeout(() => { think(A.id, '👃', 2500); think(B.id, '👃', 2500); }, 1500);
    setTimeout(() => { if (left > 0) { left = 1; end(); } }, 9000); // si algo los interrumpe, no se quedan esperando
  };
  /** Dos amigos juegan a perseguirse por el parque unos segundos. */
  const chase = (A: Mover, B: Mover) => {
    A.busy = B.busy = true; A.actT = B.actT = 0;
    B.queue = [{ to: randomPark(), run: true }, { to: randomPark(), run: true }, { to: randomPark(), run: true }];
    A.follow = B; A.queue = [{ to: B.pos.clone(), run: true }];
    bark(A); setTimeout(() => bark(B), 900);
    setTimeout(() => {
      A.follow = null; A.queue = []; B.queue = [];
      A.busy = B.busy = false;
      A.act = 'bow'; A.actT = 1.4; B.act = 'happy'; B.actT = 1.4;
    }, rnd(4500, 7000));
  };
  /** No se han caído bien: se enzarzan en una nube de humo hasta que alguien los separa. */
  const brawl = (A: Body, B: Body) => {
    A.m.busy = B.m.busy = true; A.m.queue = []; B.m.queue = []; A.m.actT = B.m.actT = 0;
    A.m.hidden = B.m.hidden = true;
    fightRef.current = { a: A, b: B, t: 9 };
    setFight({ at: A.m.pos.clone().add(B.m.pos).multiplyScalar(0.5) });
    sfx.play('voice', 'dog', { pitch: 0.85, kind: 'gruff' }); setTimeout(() => sfx.play('voice', 'dog', { pitch: 1.15, kind: 'normal' }), 800);
  };
  /** Ladra (o maúlla, si es el gato): cada perro del parque con su propia voz. */
  const bark = (M: Mover) => {
    if (M === b) { sfx.play('voice', pet.species); return; }
    const n = npcs.find((x) => x.m === M);
    if (n) sfx.play('voice', 'dog', n.voice);
  };
  /** Se agacha un momento en la hierba y deja una caca (que se puede recoger tocándola). */
  const pooAt = (M: Mover) => {
    M.queue = [{ to: randomPark(), then: ['sniff', 1.4], cb: () => {
      M.act = 'bow'; M.actT = 1.6;
      M.after = () => { addMess(M.pos.clone().add(V(-Math.sin(M.heading) * 0.45, 0, -Math.cos(M.heading) * 0.45)), 'poo'); M.act = 'happy'; M.actT = 0.8; };
    } }];
  };
  const split = () => {
    const f = fightRef.current;
    if (!f) return;
    fightRef.current = null;
    setFight(null);
    f.a.m.hidden = f.b.m.hidden = false;
    f.a.m.busy = f.b.m.busy = false;
    const away = (x: Body, dir: number) => { x.m.queue = [{ to: inPark(x.m.pos.clone().add(V(dir * 3.5, 0, rnd(-2, 2)))), run: true, then: ['no', 1.4] }]; };
    away(f.a, -1); away(f.b, 1);
    think(f.a.id, '😤'); think(f.b.id, '😤');
    sfx.play('ok');
    say('🤗', 'walk.split');
  };
  /** Olfatea un árbol y hace pis (los perros de pie levantan la pata). */
  const peeAt = (M: Mover, tree: THREE.Vector3, after?: () => void) => {
    const spot = V(tree.x + 0.95, 0, tree.z + 0.75);
    M.queue = [{ to: spot, run: true, then: ['sniff', 2], cb: () => {
      M.heading = -0.9; M.act = 'pee'; M.actT = 2.4;
      M.after = () => { addMess(spot.clone().add(V(-0.3, 0, -0.2)), 'pee'); M.act = 'happy'; M.actT = 1; after?.(); };
    } }];
  };

  const routes: Record<string, () => Step[]> = {
    ramp: () => [{ to: V(35.3, 0, -3), run: true }, { to: V(37, 1.12, -3), run: true }, { to: V(38.7, 0, -3), run: true, then: ['happy', 1.2] }],
    hurdle: () => [{ to: V(34.4, 0, 2.2), run: true }, { to: V(37.6, 0, 2.2), run: true, arc: 1.0, then: ['happy', 1.2] }],
    bridge: () => [{ to: V(38.7, 0, 0.6), run: true }, { to: V(39.8, 0.68, 0.6) }, { to: V(42.2, 0.68, 0.6), run: true }, { to: V(43.3, 0, 0.6), then: ['happy', 1.2] }],
    stumps: () => [{ to: V(39.1, 0, -4.3), run: true }, { to: V(40, 0.35, -4.6), arc: 0.4, run: true }, { to: V(41.1, 0.55, -4.9), arc: 0.4, run: true }, { to: V(42.2, 0.35, -4.5), arc: 0.4, run: true }, { to: V(43.1, 0, -4.2), arc: 0.35, run: true, then: ['happy', 1.2] }],
    bench: () => [{ to: V(30, 0, 3.0), run: true }, { to: V(30, 0.56, 3.75), arc: 0.4, then: [cat ? 'lick' : 'sit', 3.5] }, { to: V(30, 0, 2.9), arc: 0.3 }],
    tree: () => [{ to: V(TREE.x + 0.95, 0, TREE.z + 0.75), run: !cat, then: ['sniff', 2.4], cb: () => say('🌳', 'walk.tree') }],
    circles: () => { // corre en círculos
      const c = inPark(b.pos.clone());
      return Array.from({ length: 11 }, (_, i) => ({ to: inPark(V(c.x + Math.cos(i * 0.75) * 1.4, 0, c.z + Math.sin(i * 0.75) * 1.4)), run: true }));
    },
  };
  // Órdenes que llegan desde la interfaz y desde los clics.
  api.current.goto = (p) => {
    if (b.hidden) return; // en plena pelea: primero hay que separarlos
    b.busy = false; b.follow = null;
    if (api.current.phase === 'park') b.queue = [{ to: inPark(p), run: !cat }];
    else {
      // Por la acera: si está oliendo algo, termina de olerlo y luego sigue hacia donde le has indicado.
      const target: Step = { to: V(THREE.MathUtils.clamp(p.x, 0.5, Math.min(STREET_END, b.pos.x + 8)), 0, THREE.MathUtils.clamp(p.z, -0.9, 0.9)) };
      const detour = b.queue[0]?.sniff ? [b.queue[0]] : [];
      b.queue = [...detour, target];
      if (b.actT > 0 && (b.act === 'sniff' || b.act === 'pee' || b.act === 'happy')) { sfx.play('tap'); return; }
    }
    b.actT = 0; b.after = null;
    sfx.play('tap');
  };
  api.current.item = (id) => { if (api.current.phase !== 'park' || b.hidden) return; b.busy = false; b.follow = null; b.queue = routes[id]?.() ?? []; b.actT = 0; b.after = null; sfx.play('play', pet.species); };
  if (__DEBUG__) (window as any).__rel = rel.current;
  const camera = useThree((x) => x.camera), size = useThree((x) => x.size);
  if (__DEBUG__) (window as any).__messScreen = () => messes.map((mm) => { const v = mm.pos.clone().setY(0.1).project(camera); return { id: mm.id, kind: mm.kind, x: (v.x + 1) / 2 * size.width, y: (1 - v.y) / 2 * size.height }; });
  if (__DEBUG__) (window as any).__bodies = () => [me, ...npcs].map((x) => [x.m.pos.x, x.m.pos.y, x.m.pos.z, x.r, x.m.hidden]);
  api.current.unleash = () => {
    api.current.setPhase('park');
    api.current.reachedPark = true;
    sfx.play('ok');
    if (cat) { b.queue = [{ to: V(28.5, 0, 0.3), then: ['sit', 3], cb: () => say('😾', 'walk.grumpy') }]; return; }
    // El perro, nada más soltarlo: corre a su árbol, lo huele, hace pis… y va a conocer a otro perro.
    b.busy = true;
    peeAt(b, TREE, () => {
      api.current.relieved = true;
      say('🌳', 'walk.tree');
      const other = npcs.filter((n) => !n.m.busy && !n.m.hidden).sort((x, y) => x.m.pos.distanceTo(b.pos) - y.m.pos.distanceTo(b.pos))[0];
      setTimeout(() => {
        if (other) meet(me, other, (ok) => { if (ok) say('🐶', 'walk.friend'); });
        else b.busy = false;
        director.current.met = true;
      }, 1100);
    });
  };

  useFrame((state, raw) => {
    const dt = Math.min(raw, 0.1);
    const phase = api.current.phase;
    const a = anim.current;
    a.grumpy = cat;
    if (b.follow && b.queue.length) b.queue[0].to.copy(b.follow.pos).setY(0);
    const r = stepMover(b, dt, speedMult);
    a.action = r.action; a.speed = r.speed;
    if (phase === 'park' && !b.hidden && Math.random() < dt * (cat ? 0.015 : r.speed > 2 ? 0.3 : r.action === 'happy' || r.action === 'bow' ? 0.45 : 0.03)) bark(b);
    if (phase === 'street' && b.pos.x >= STREET_END - 0.6) api.current.setPhase('gate');
    // De camino al parque se para a oler las flores y los postes que le pillan cerca (los perros a veces marcan).
    if (phase === 'street' && b.queue.length && b.actT <= 0 && !b.busy) {
      const goal = b.queue[0].to;
      const spot = SNIFFS.find((p, i) => !sniffed.current.has(i) && p.x > b.pos.x + 0.3 && p.x < b.pos.x + 1.8 && p.x <= goal.x + 0.6 && (!cat || !p.post));
      if (spot) sniffed.current.add(SNIFFS.indexOf(spot)); // cada rincón se decide una sola vez
      if (spot && Math.random() < (cat ? 0.4 : 0.75)) {
        const at = V(spot.x - 0.5, 0, THREE.MathUtils.clamp(spot.z * 0.75, -0.9, 0.9));
        const face = Math.atan2(spot.x - at.x, spot.z - at.z);
        const mark = !cat && spot.post && Math.random() < 0.45;
        b.queue.unshift({ to: at, face, sniff: true, then: ['sniff', rnd(1.2, 1.8)], cb: () => {
          if (spot.post && !cat) bark(b);
          if (mark) { b.act = 'pee'; b.actT = 1.8; b.heading = face + Math.PI / 2; api.current.relieved = true; }
          else if (!spot.post) { b.act = 'happy'; b.actT = 0.6; }
        } });
      }
    }

    // ── Los perros del parque ──
    for (const n of npcs) {
      const M = n.m;
      if (M.hidden) continue;
      if (M.follow && M.queue.length) M.queue[0].to.copy(M.follow.pos).setY(0);
      const rr = stepMover(M, dt, 0.85);
      n.anim.action = rr.action; n.anim.speed = rr.speed;
      // Ladran cuando les apetece, y sobre todo al correr y jugar.
      if (!M.hidden && Math.random() < dt * (rr.speed > 2 ? 0.35 : M.act === 'happy' || M.act === 'bow' ? 0.5 : 0.03)) bark(M);
      if (M.busy || M.queue.length || M.actT > 0) continue;
      M.idleT -= dt;
      if (M.idleT > 0) continue;
      M.idleT = rnd(1.5, 4.5);
      const q = Math.random();
      const now = state.clock.elapsedTime;
      if (q < 0.18 && now - n.lastPee > 25) { n.lastPee = now; peeAt(M, TREES[Math.floor(Math.random() * TREES.length)]); }
      else if (q < 0.24 && now - n.lastPee > 18) { n.lastPee = now; pooAt(M); }
      else if (q < 0.34) { M.act = 'happy'; M.actT = 1.2; bark(M); }
      else if (q < 0.6) M.queue = [{ to: randomPark(), run: Math.random() < 0.35 }];
      else { M.act = (['sit', 'sniff', 'scratch', 'bow'] as const)[Math.floor(Math.random() * 4)]; M.actT = rnd(1.8, 3.5); }
    }

    // ── Choques: cada animal ocupa su sitio y empuja suavemente al que se le acerca demasiado ──
    if (phase === 'park') {
      const bodies: Body[] = [me, ...npcs].filter((x) => !x.m.hidden);
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const p = bodies[i].m.pos, q = bodies[j].m.pos;
        if (Math.abs(p.y - q.y) > 0.35) continue; // uno sobre el puente o la rampa
        const dx = q.x - p.x, dz = q.z - p.z, dist = Math.hypot(dx, dz), min = bodies[i].r + bodies[j].r;
        if (dist >= min) continue;
        const nx = dist > 1e-4 ? dx / dist : 1, nz = dist > 1e-4 ? dz / dist : 0, push = (min - dist) / 2;
        p.x -= nx * push; p.z -= nz * push; q.x += nx * push; q.z += nz * push;
      }
    }

    // ── Director de escena: presentaciones, persecuciones y alguna pelea entre los perros ──
    const d = director.current;
    if (phase === 'park' && npcs.length) {
      d.next -= dt;
      if (d.next <= 0) {
        d.next = rnd(4, 7);
        const free = npcs.filter((n) => !n.m.busy && !n.m.hidden && !n.m.queue.length);
        const pairs: [Npc, Npc][] = [];
        for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) pairs.push([free[i], free[j]]);
        const unknown = pairs.filter(([x, y]) => !rel.current.has(relKey(x.id, y.id)));
        const friends = pairs.filter(([x, y]) => rel.current.get(relKey(x.id, y.id)) === 'friend');
        // Primero se presentan los que aún no se conocen (una sola vez); los amigos juegan; los rivales se ignoran.
        if (unknown.length && !fightRef.current) { const [x, y] = unknown[Math.floor(Math.random() * unknown.length)]; meet(x, y); }
        else if (friends.length && Math.random() < 0.6) { const [x, y] = friends[Math.floor(Math.random() * friends.length)]; if (Math.random() < 0.5) chase(x.m, y.m); else chase(y.m, x.m); }
      }
    }
    if (fightRef.current) { fightRef.current.t -= dt; if (fightRef.current.t <= 0) split(); }

    // ── La mascota del jugador en el parque, cuando no le mandas nada ──
    if (phase === 'park' && !b.busy && !b.queue.length && b.actT <= 0 && (cat || d.met)) {
      b.idleT -= dt;
      if (b.idleT <= 0) {
        b.idleT = rnd(0.8, 2.5) * (cat ? 2 : 1);
        const q = Math.random();
        if (cat) {
          if (q < 0.25) { b.act = 'lick'; b.actT = rnd(3, 5); }
          else if (q < 0.45) { b.act = 'groom'; b.actT = rnd(3, 5); }
          else if (q < 0.6) { b.act = 'bow'; b.actT = 2; } // se estira
          else if (q < 0.72) b.queue = routes.bench();
          else if (q < 0.82) b.queue = routes.stumps().slice(0, 3);
          else if (q < 0.92) { b.act = 'sit'; b.actT = rnd(3, 6); }
          else b.queue = [{ to: V(rnd(27.5, 33), 0, rnd(-3, 3)) }];
        } else {
          const strangers = npcs.filter((n) => !n.m.busy && !n.m.hidden && !rel.current.has(relKey(ME, n.id)));
          const anyFree = npcs.filter((n) => !n.m.busy && !n.m.hidden && rel.current.get(relKey(ME, n.id)) === 'friend');
          if (q < 0.3 && strangers.length && !fightRef.current) meet(me, strangers[0], (ok) => { if (ok) say('🐶', 'walk.friend'); });
          else if (q < 0.36) { const ks = ['ramp', 'hurdle', 'bridge', 'stumps']; b.queue = routes[ks[Math.floor(Math.random() * ks.length)]](); }
          else if (q < 0.48) b.queue = routes.circles();
          else if (q < 0.6 && anyFree.length) { const o = anyFree[Math.floor(Math.random() * anyFree.length)]; if (Math.random() < 0.5) chase(b, o.m); else chase(o.m, b); }
          else if (q < 0.65 && !director.current.pooed) { director.current.pooed = true; pooAt(b); }
          else if (q < 0.7) { b.act = 'scratch'; b.actT = 2.2; }
          else if (q < 0.78) { b.act = 'bow'; b.actT = 1.4; }
          else if (q < 0.86) b.queue = routes.bench();
          else b.queue = [{ to: randomPark(), run: true }];
        }
      }
    }

    g.current.position.copy(b.pos);
    g.current.rotation.y = b.heading;
    g.current.visible = !b.hidden;
    if (__DEBUG__) (window as any).__walkPet = [b.pos.x, b.pos.y, b.pos.z, a.action];

    // Correa: de su collar a la mano que la sujeta (fuera de cuadro, arriba a la izquierda).
    const leashed = phase !== 'park';
    leash.current.visible = handle.current.visible = leashed;
    if (leashed) {
      hand.current.lerp(V(b.pos.x - 1.7, 2.7, b.pos.z + 2.1), 1 - Math.exp(-4 * dt));
      const neck = V(b.pos.x + Math.sin(b.heading) * 0.2 * scale, b.pos.y + 0.62 * scale, b.pos.z + Math.cos(b.heading) * 0.2 * scale);
      const dir = hand.current.clone().sub(neck);
      const len = dir.length();
      leash.current.position.copy(neck).addScaledVector(dir, 0.5);
      leash.current.scale.set(1, len, 1);
      leash.current.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
      handle.current.position.copy(hand.current);
    }

    // Cámara alejada: en la calle se ve la ciudad; en el parque, casi todo el recinto.
    const park = phase === 'park';
    const want = park ? b.pos.clone().lerp(PARK_CENTER, 0.5) : V(b.pos.x + 2.5, 0, 0);
    focus.current.lerp(V(want.x, 0.7, want.z * 0.6), 1 - Math.exp(-2.5 * dt));
    const off = park ? V(5, 15.5, 21) : V(3.5, 10, 15.5);
    state.camera.position.lerp(focus.current.clone().add(off), 1 - Math.exp(-2 * dt));
    state.camera.lookAt(focus.current);
    const day = daylight();
    hemi.current.intensity = 0.35 + 0.65 * day;
    sun.current.intensity = 0.15 + 1.5 * day;
    sun.current.position.set(focus.current.x + 6, 14, 10); sun.current.target.position.set(focus.current.x, 0, 0); sun.current.target.updateMatrixWorld();
    document.body.dataset.time = day < 0.35 ? 'night' : 'day';
  });

  const onGround = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); api.current.goto(e.point); };
  const onItem = (id: string) => (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); api.current.item(id); };
  return (
    <>
      <FitFov base={34} />
      <hemisphereLight ref={hemi} args={['#FFF7E8', '#B9D49A', 1]} />
      <directionalLight ref={sun} position={[6, 14, 10]} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.04}
        shadow-camera-left={-22} shadow-camera-right={22} shadow-camera-top={18} shadow-camera-bottom={-18} shadow-camera-far={60} />
      <Street onGround={onGround} />
      <Park onGround={onGround} onItem={onItem} messes={messes} onMess={pickUp} />
      {npcs.map((n) => <ParkDog key={n.id} npc={n} thought={thoughts[n.id]} />)}
      {fight && <FightCloud at={fight.at} onSplit={split} />}
      <group ref={g} scale={scale}>
        <PetModel species={pet.species} look={look} anim={anim} youth={youth} name={pet.name} tagColor={pet.tagColor} />
        {thoughts[ME] && <Html position={[0, 1.35, 0]} center zIndexRange={[5, 0]}><div className="thought-3d">{thoughts[ME]}</div></Html>}
      </group>
      <mesh ref={leash}><cylinderGeometry args={[0.018, 0.018, 1, 6]} /><Mat c={shade(pet.tagColor, -0.2)} rough={0.6} /></mesh>
      <mesh ref={handle} rotation={[0.4, 0, 0.3]}><torusGeometry args={[0.16, 0.04, 8, 16]} /><Mat c={pet.tagColor} rough={0.5} /></mesh>
    </>
  );
}

interface WalkApi {
  phase: 'street' | 'gate' | 'park';
  relieved: boolean;
  reachedPark: boolean;
  setPhase(p: 'street' | 'gate' | 'park'): void;
  say(icon: string, key: string): void;
  goto(p: THREE.Vector3): void;
  item(id: string): void;
  unleash(): void;
}

/** Pantalla completa de paseo: escena 3D + interfaz propia. */
export function WalkScreen() {
  const pet = useGame((s) => s.save.activePet!);
  const endWalk = useGame((s) => s.endWalk);
  const [phase, setPhaseState] = useState<'street' | 'gate' | 'park'>('street');
  const [msg, setMsg] = useState<{ icon: string; key: string; id: number } | null>(null);
  const api = useRef<WalkApi>(null!);
  if (!api.current) {
    api.current = {
      phase: 'street', relieved: false, reachedPark: false,
      setPhase: (p) => { if (api.current.phase === p) return; api.current.phase = p; setPhaseState(p); },
      say: (icon, key) => { const id = Date.now(); setMsg({ icon, key, id }); setTimeout(() => setMsg((x) => (x?.id === id ? null : x)), 3500); },
      goto: () => {}, item: () => {}, unleash: () => {},
    };
  }
  if (__DEBUG__) (window as any).__walk = api.current; // para las pruebas automatizadas
  return (
    <div className="screen game walk">
      <div className="scene">
        <Canvas shadows="soft" dpr={[1, 1.5]} camera={{ fov: 34, position: [4.5, 10, 15.5], near: 0.1, far: 140 }} gl={{ alpha: true, powerPreference: 'high-performance' }}>
          <World api={api} />
        </Canvas>
      </div>
      <div className="hud walk-hud">
        <div className="walk-top card" role="status">
          <strong>{pet.species === 'cat' ? '🐈' : '🦮'} {t('walk.title')}</strong>
          <p>{phase === 'street' ? t('walk.street', { name: pet.name }) : phase === 'gate' ? t('walk.gate') : t('walk.park')}</p>
          <small className="muted">{t(`walk.${pet.species}`, { name: pet.name })}</small>
        </div>
        {msg && <div className="bubble walk-bubble" key={msg.id}><span aria-hidden>{msg.icon}</span> {t(msg.key)}</div>}
        <div className="walk-actions">
          {phase === 'gate' && <button className="btn primary big" onClick={() => api.current.unleash()}>🔓 {t('walk.unleash')}</button>}
          <button className="btn big" onClick={() => { sfx.play('tap'); endWalk(api.current.relieved, api.current.reachedPark); }}>🏡 {t('walk.home')}</button>
        </div>
      </div>
    </div>
  );
}
