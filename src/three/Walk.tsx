// Paseo (solo perros y gatos): una calle que termina en un parque para mascotas.
// Escena propia y temporal: al terminar se vuelve a la vivienda con todo como estaba.
// Decorado procedural provisional, como el resto del juego.

import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { BREEDS, getBreed, getLook } from '../sim/catalog';
import { growthScale, youthOf } from '../sim/engine';
import { useGame } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { t } from '../i18n';
import { damp, Mat, newAnim, shade, type AnimAction } from './common';
import { daylight, FitFov } from './Scene';
import { PetModel } from './pets/PetModel';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const STREET_END = 25.5;
const PARK = { x0: 27, x1: 45, z0: -6, z1: 5 };
const TREE = V(31, 0, -4);

interface Step { to: THREE.Vector3; run?: boolean; arc?: number; then?: [AnimAction, number]; cb?: () => void }
interface Mover { pos: THREE.Vector3; heading: number; spd: number; queue: Step[]; from: THREE.Vector3; act: AnimAction; actT: number; idleT: number; after: (() => void) | null }
const newMover = (p: THREE.Vector3): Mover => ({ pos: p.clone(), heading: Math.PI / 2, spd: 0, queue: [], from: p.clone(), act: 'idle', actT: 0, idleT: 1.5, after: null });

/** Avanza un cuerpo por su cola de pasos: acelera, gira en curva, sube rampas y salta obstáculos. Devuelve la acción visible. */
function stepMover(m: Mover, dt: number, speedMult: number): { action: AnimAction; speed: number } {
  if (m.actT > 0) {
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
  const desired = (s.run ? 3.3 : 1.35) * speedMult * Math.min(1, 0.35 + d * 0.9) * (diff > 1.1 ? 0.25 : diff > 0.45 ? 0.65 : 1);
  m.spd += (desired - m.spd) * (1 - Math.exp(-(desired > m.spd ? 3.5 : 8) * dt));
  if (d < 0.12) {
    m.pos.copy(s.to); m.spd *= 0.5;
    m.queue.shift(); m.from.copy(m.pos);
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
    <group position={[x, 0, -5.6]}>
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

function Street({ onGround }: { onGround: (e: ThreeEvent<MouseEvent>) => void }) {
  const houses = [['#F3D9C4', '#C8704D'], ['#D5E8F3', '#6E8FAE'], ['#F5ECC3', '#B9896A'], ['#DCEBD3', '#7FA36C'], ['#F1D5D8', '#B96A6A']];
  return (
    <group>
      <mesh position={[23, -0.06, 0]} receiveShadow><boxGeometry args={[60, 0.1, 30]} /><Mat c="#9CC47E" rough={1} /></mesh>
      <mesh position={[12.5, 0.02, 0]} receiveShadow onClick={onGround}><boxGeometry args={[27, 0.08, 2.6]} /><Mat c="#E3DCCB" rough={1} /></mesh>
      {Array.from({ length: 18 }, (_, i) => <mesh key={i} position={[i * 1.5 - 0.5, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.04, 2.6]} /><meshBasicMaterial color="#C9C0AB" /></mesh>)}
      <mesh position={[12.5, 0.0, 3.6]} receiveShadow><boxGeometry args={[27, 0.06, 4.2]} /><Mat c="#8D9199" rough={1} /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[i * 3 + 0.5, 0.04, 3.6]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.4, 0.14]} /><meshBasicMaterial color="#F4F1E6" /></mesh>)}
      {houses.map(([c, r], i) => <House key={i} x={2 + i * 5} c={c} roof={r} />)}
      {[4.5, 9.5, 14.5, 19.5].map((x) => <Tree key={x} p={[x, 0, -2.4]} s={0.62} />)}
      {[7, 17].map((x) => (
        <group key={x} position={[x, 0, 1.55]}>
          <mesh position={[0, 1.6, 0]} castShadow><cylinderGeometry args={[0.05, 0.07, 3.2, 8]} /><Mat c="#4E5257" /></mesh>
          <mesh position={[0, 3.25, 0]}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#FFF3C4" emissive="#F7C873" emissiveIntensity={0.6} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Park({ onGround, onItem, peed }: { onGround: (e: ThreeEvent<MouseEvent>) => void; onItem: (id: string) => (e: ThreeEvent<MouseEvent>) => void; peed: boolean }) {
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
      {peed && <mesh position={[TREE.x + 0.75, 0.06, TREE.z + 0.55]}><cylinderGeometry args={[0.4, 0.42, 0.012, 18]} /><meshStandardMaterial color="#E9D56A" roughness={0.15} transparent opacity={0.8} /></mesh>}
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

/** Otros perros del parque: pasean, se sientan y mueven la cola. */
function ParkDog({ breed, start, register }: { breed: string; start: THREE.Vector3; register: (m: Mover) => void }) {
  const g = useRef<THREE.Group>(null!);
  const anim = useRef(newAnim());
  const m = useRef(newMover(start));
  const look = useMemo(() => getLook('dog', breed, Math.floor(Math.random() * getBreed('dog', breed).colors.length)), [breed]);
  useMemo(() => register(m.current), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.1);
    const b = m.current;
    const r = stepMover(b, dt, 0.8);
    if (!b.queue.length && b.actT <= 0) {
      b.idleT -= dt;
      if (b.idleT <= 0) {
        b.idleT = rnd(1.5, 5);
        if (Math.random() < 0.6) b.queue.push({ to: V(rnd(PARK.x0 + 1, PARK.x1 - 1), 0, rnd(PARK.z0 + 0.5, PARK.z1 - 0.5)), run: Math.random() < 0.3 });
        else { b.act = Math.random() < 0.5 ? 'sit' : 'sniff'; b.actT = rnd(2, 4); }
      }
    }
    anim.current.action = r.action; anim.current.speed = r.speed;
    g.current.position.copy(b.pos); g.current.rotation.y = b.heading;
  });
  return <group ref={g} scale={(look as any).size * 1.45}><PetModel species="dog" look={look} anim={anim} youth={0} /></group>;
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
  const dogs = useRef<Mover[]>([]);
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const [peed, setPeed] = useState(false);
  const friends = useMemo(() => (cat ? [] : ['beagle', 'caniche', 'pastor'].map((b, i) => ({ b: BREEDS.dog.find((x) => x.id === b && x.id !== pet.breed)?.id ?? 'mestizo', p: V(34 + i * 4, 0, i % 2 ? 3 : -1.5) }))), [cat, pet.breed]);

  const say = (icon: string, key: string) => api.current.say(icon, key);
  const b = m.current;
  const routes: Record<string, () => Step[]> = {
    ramp: () => [{ to: V(35.3, 0, -3), run: true }, { to: V(37, 1.12, -3), run: true }, { to: V(38.7, 0, -3), run: true, then: ['happy', 1.2] }],
    hurdle: () => [{ to: V(34.4, 0, 2.2), run: true }, { to: V(37.6, 0, 2.2), run: true, arc: 1.0, then: ['happy', 1.2] }],
    bridge: () => [{ to: V(38.7, 0, 0.6), run: true }, { to: V(39.8, 0.68, 0.6) }, { to: V(42.2, 0.68, 0.6), run: true }, { to: V(43.3, 0, 0.6), then: ['happy', 1.2] }],
    stumps: () => [{ to: V(39.1, 0, -4.3), run: true }, { to: V(40, 0.35, -4.6), arc: 0.4, run: true }, { to: V(41.1, 0.55, -4.9), arc: 0.4, run: true }, { to: V(42.2, 0.35, -4.5), arc: 0.4, run: true }, { to: V(43.1, 0, -4.2), arc: 0.35, run: true, then: ['happy', 1.2] }],
    bench: () => [{ to: V(30, 0, 3.0), run: true }, { to: V(30, 0.56, 3.75), arc: 0.4, then: ['sit', 3.5] }, { to: V(30, 0, 2.9), arc: 0.3 }],
    tree: () => [{ to: V(TREE.x + 0.95, 0, TREE.z + 0.75), run: !cat, then: ['sniff', 2.4], cb: () => say('🌳', 'walk.tree') }],
  };
  // Órdenes que llegan desde la interfaz y desde los clics.
  api.current.goto = (p) => {
    if (api.current.phase === 'park') b.queue = [{ to: V(THREE.MathUtils.clamp(p.x, PARK.x0, PARK.x1), 0, THREE.MathUtils.clamp(p.z, PARK.z0, PARK.z1)), run: !cat }];
    else b.queue = [{ to: V(THREE.MathUtils.clamp(p.x, 0.5, Math.min(STREET_END, b.pos.x + 8)), 0, THREE.MathUtils.clamp(p.z, -0.9, 0.9)) }];
    b.actT = 0; b.after = null;
    sfx.play('tap');
  };
  api.current.item = (id) => { if (api.current.phase !== 'park') return; b.queue = routes[id]?.() ?? []; b.actT = 0; b.after = null; sfx.play('play', pet.species); };
  api.current.unleash = () => {
    api.current.setPhase('park');
    sfx.play('ok');
    if (cat) { b.queue = [{ to: V(28.5, 0, 0.3), then: ['sit', 3], cb: () => say('😾', 'walk.grumpy') }]; return; }
    // El perro, nada más soltarlo: corre a su árbol, lo huele y hace pis.
    b.queue = [
      { to: V(TREE.x + 0.95, 0, TREE.z + 0.75), run: true, then: ['sniff', 2.2], cb: () => { b.heading = -0.9; b.act = 'pee'; b.actT = 2.6; b.after = () => { setPeed(true); api.current.relieved = true; say('🌳', 'walk.tree'); b.act = 'happy'; b.actT = 1.4; }; } },
    ];
  };

  useFrame((state, raw) => {
    const dt = Math.min(raw, 0.1);
    const phase = api.current.phase;
    const a = anim.current;
    a.grumpy = cat;
    const r = stepMover(b, dt, speedMult);
    a.action = r.action; a.speed = r.speed;
    if (phase === 'street' && b.pos.x >= STREET_END - 0.6) api.current.setPhase('gate');
    // Paseo libre por el parque cuando nadie le manda nada.
    if (phase === 'park' && !b.queue.length && b.actT <= 0) {
      b.idleT -= dt;
      if (b.idleT <= 0) {
        b.idleT = rnd(1, 3) * (cat ? 2.2 : 1);
        const q = Math.random();
        if (cat) { if (q < 0.55) { b.act = 'sit'; b.actT = rnd(3, 6); } else b.queue = [{ to: V(rnd(27.5, 33), 0, rnd(-3, 3)) }]; }
        else if (q < 0.3) b.queue = [{ to: V(rnd(PARK.x0 + 1, PARK.x1 - 1), 0, rnd(PARK.z0 + 0.5, PARK.z1 - 0.5)), run: true }];
        else if (q < 0.55) { const ks = Object.keys(routes); b.queue = routes[ks[Math.floor(Math.random() * ks.length)]](); }
        else if (q < 0.8 && dogs.current.length) {
          const d = dogs.current[Math.floor(Math.random() * dogs.current.length)];
          b.queue = [{ to: d.pos.clone().add(V(0.9, 0, 0.6)).setY(0), run: true, then: ['sniff', 1.8], cb: () => { say('🐶', 'walk.friend'); sfx.play('voice', 'dog'); b.act = 'happy'; b.actT = 1.5; } }];
          d.queue = []; d.act = 'happy'; d.actT = 4;
        } else { b.act = 'sit'; b.actT = rnd(2, 4); }
      }
    }
    g.current.position.copy(b.pos);
    g.current.rotation.y = b.heading;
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

    // Cámara que acompaña.
    focus.current.lerp(V(b.pos.x, 0.7, b.pos.z * 0.6), 1 - Math.exp(-3 * dt));
    const off = phase === 'park' ? V(3.5, 9, 12.5) : V(2.5, 6.2, 9.5);
    state.camera.position.lerp(focus.current.clone().add(off), 1 - Math.exp(-2.5 * dt));
    state.camera.lookAt(focus.current);
    const day = daylight();
    hemi.current.intensity = 0.35 + 0.65 * day;
    sun.current.intensity = 0.15 + 1.5 * day;
    sun.current.position.set(b.pos.x + 6, 11, 8); sun.current.target.position.set(b.pos.x, 0, 0); sun.current.target.updateMatrixWorld();
    document.body.dataset.time = day < 0.35 ? 'night' : 'day';
  });

  const onGround = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); api.current.goto(e.point); };
  const onItem = (id: string) => (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); api.current.item(id); };
  return (
    <>
      <FitFov base={34} />
      <hemisphereLight ref={hemi} args={['#FFF7E8', '#B9D49A', 1]} />
      <directionalLight ref={sun} position={[6, 11, 8]} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.04}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-far={40} />
      <Street onGround={onGround} />
      <Park onGround={onGround} onItem={onItem} peed={peed} />
      {friends.map((f, i) => <ParkDog key={i} breed={f.b} start={f.p} register={(mv) => { dogs.current.push(mv); }} />)}
      <group ref={g} scale={scale}>
        <PetModel species={pet.species} look={look} anim={anim} youth={youth} name={pet.name} tagColor={pet.tagColor} />
      </group>
      <mesh ref={leash}><cylinderGeometry args={[0.018, 0.018, 1, 6]} /><Mat c={shade(pet.tagColor, -0.2)} rough={0.6} /></mesh>
      <mesh ref={handle} rotation={[0.4, 0, 0.3]}><torusGeometry args={[0.16, 0.04, 8, 16]} /><Mat c={pet.tagColor} rough={0.5} /></mesh>
    </>
  );
}

interface WalkApi {
  phase: 'street' | 'gate' | 'park';
  relieved: boolean;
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
      phase: 'street', relieved: false,
      setPhase: (p) => { if (api.current.phase === p) return; api.current.phase = p; setPhaseState(p); },
      say: (icon, key) => { const id = Date.now(); setMsg({ icon, key, id }); setTimeout(() => setMsg((x) => (x?.id === id ? null : x)), 3500); },
      goto: () => {}, item: () => {}, unleash: () => {},
    };
  }
  if (__DEBUG__) (window as any).__walk = api.current; // para las pruebas automatizadas
  return (
    <div className="screen game walk">
      <div className="scene">
        <Canvas shadows="soft" dpr={[1, 1.5]} camera={{ fov: 34, position: [3.5, 6.2, 9.5], near: 0.1, far: 90 }} gl={{ alpha: true, powerPreference: 'high-performance' }}>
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
          <button className="btn big" onClick={() => { sfx.play('tap'); endWalk(api.current.relieved); }}>🏡 {t('walk.home')}</button>
        </div>
      </div>
    </div>
  );
}
