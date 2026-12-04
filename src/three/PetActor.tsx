// Cerebro de la mascota: máquina de estados con prioridades (órdenes del jugador > sueño >
// necesidades > comportamiento autónomo aleatorio con límites de frecuencia).
// Solo lee el estado de la simulación; nunca lo modifica (salvo a través de acciones del store).

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { getBreed, getLook, PERSONALITY_MODS } from '../sim/catalog';
import { growthScale, isNight, youthOf } from '../sim/engine';
import { useGame, type SceneEvent } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { damp, daylight, groomFx, knockPulse, newAnim, petFocus, petScreen, roomFx, type AnimAction } from './common';
import { LAYOUT, TANK, type Layout, type V3 } from './layout';
import type { RoomId } from '../sim/types';
import { PetModel } from './pets/PetModel';
import { equippedValue, ownedToys } from '../sim/shop';

const v = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

interface Then { action: AnimAction; dur: number; faceCam?: boolean; face?: number; say?: [string, string] }
interface Brain {
  pos: THREE.Vector3; heading: number; pitch: number;
  state: 'idle' | 'move' | 'act'; action: AnimAction; timer: number;
  target: THREE.Vector3; from: THREE.Vector3; u: number; dist: number; run: boolean; then: Then | null;
  face: number | null; faceCam: boolean; vel: THREE.Vector3; lastVocal: number; lastApproach: number; kicks: number; mess: string | null; age: number; spd: number; script: (() => void)[]; carry: string | null; groom: boolean;
  bowl: boolean; lastBowl: number; lastDoor: number; lastChew: number; lastRoom: number; bowlUntil: number; frenzyUntil: number; lastKnock: number; knockHit: number;
}

type Fx = 'foam' | 'drops' | 'sparkle' | 'air';
/** Partículas alrededor de la mascota. `level` devuelve cuántas se ven (0..1) y `stick` las deja pegadas al cuerpo. */
function Particles({ mode, level, stick = false }: { mode: Fx; level: () => number; stick?: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const N = 16;
  const seeds = useMemo(() => Array.from({ length: N }, (_, i) => ({ a: (i / N) * TAU * 2.4 + Math.random(), r: rnd(0.25, 0.55), o: Math.random(), s: rnd(0.06, 0.12), h: rnd(0.2, 1.0) })), []);
  useFrame((state) => {
    const lv = level();
    const t = state.clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.visible = i < Math.round(lv * N);
      if (!m.visible) return;
      const sd = seeds[i];
      if (stick) { // espuma pegada al pelo
        m.position.set(Math.cos(sd.a) * (0.3 + sd.r * 0.25), sd.h, Math.sin(sd.a) * (0.3 + sd.r * 0.25) + 0.1);
        m.scale.setScalar(sd.s * (1.25 + Math.sin(t * 3 + i) * 0.12));
        return;
      }
      const u = (sd.o + t * (mode === 'drops' ? 1.1 : mode === 'air' ? 1.4 : 0.45)) % 1;
      const y = mode === 'drops' ? 1.5 - u * 1.3 : mode === 'air' ? sd.h : 0.25 + u * 0.95;
      const rr = mode === 'air' ? sd.r + u * 0.5 : sd.r;
      m.position.set(Math.cos(sd.a + t * (mode === 'sparkle' ? 1.5 : 0.2)) * rr, y, Math.sin(sd.a + t * (mode === 'sparkle' ? 1.5 : 0.2)) * rr);
      m.scale.setScalar(sd.s * (mode === 'sparkle' ? 0.6 + Math.abs(Math.sin(t * 6 + i)) : mode === 'drops' ? 0.5 : mode === 'air' ? 0.35 * (1 - u) : 1 - u * 0.4));
    });
  });
  const color = mode === 'foam' ? '#FFFFFF' : mode === 'drops' ? '#8FCBEA' : mode === 'air' ? '#FFFFFF' : '#FFE08A';
  return (
    <group>
      {seeds.map((_, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }} visible={false}>
          {mode === 'sparkle' ? <octahedronGeometry args={[1, 0]} /> : <sphereGeometry args={[1, 8, 6]} />}
          <meshStandardMaterial color={color} emissive={mode === 'sparkle' ? '#FFD35A' : '#000000'} emissiveIntensity={mode === 'sparkle' ? 0.8 : 0} transparent opacity={mode === 'foam' ? 0.92 : mode === 'air' ? 0.5 : 0.8} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

// ───────────── Juguetes comprados: viven en la estancia y la mascota juega con ellos ─────────────
function ToyModel({ play }: { play: string }) {
  const M = (c: string) => <meshStandardMaterial color={c} roughness={0.8} />;
  switch (play) {
    case 'stick': return (
      <group rotation={[0, 0.4, Math.PI / 2]}>
        <mesh castShadow><cylinderGeometry args={[0.055, 0.065, 1.0, 8]} />{M('#8C6642')}</mesh>
        <mesh position={[0.06, 0.2, 0]} rotation={[0, 0, -0.9]}><cylinderGeometry args={[0.03, 0.035, 0.22, 6]} />{M('#7A5636')}</mesh>
      </group>
    );
    case 'rope': return (
      <group rotation={[0, -0.5, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow><capsuleGeometry args={[0.05, 0.6, 4, 8]} />{M('#F4EBD8')}</mesh>
        {[-0.36, 0.36].map((x, i) => <mesh key={x} position={[x, 0, 0]} castShadow><sphereGeometry args={[0.1, 10, 8]} />{M(i ? '#5FA8E0' : '#E2604A')}</mesh>)}
      </group>
    );
    case 'plush': return (
      <group>
        <mesh position={[0, 0.2, 0]} castShadow><sphereGeometry args={[0.2, 14, 12]} />{M('#D9A77A')}</mesh>
        <mesh position={[0, 0.48, 0.02]} castShadow><sphereGeometry args={[0.17, 14, 12]} />{M('#D9A77A')}</mesh>
        {[-0.12, 0.12].map((x) => <mesh key={x} position={[x, 0.62, 0]}><sphereGeometry args={[0.06, 8, 8]} />{M('#B98557')}</mesh>)}
        <mesh position={[0, 0.45, 0.15]}><sphereGeometry args={[0.07, 8, 8]} />{M('#F3DFC0')}</mesh>
        {[-0.06, 0.06].map((x) => <mesh key={x} position={[x, 0.52, 0.15]}><sphereGeometry args={[0.02, 6, 6]} />{M('#2B2321')}</mesh>)}
        {[-0.2, 0.2].map((x) => <mesh key={x} position={[x, 0.22, 0.06]}><sphereGeometry args={[0.08, 8, 8]} />{M('#C99562')}</mesh>)}
      </group>
    );
    case 'mouse': return (
      <group>
        <mesh scale={[0.8, 0.7, 1.3]} castShadow><sphereGeometry args={[0.12, 12, 10]} />{M('#A9A9B2')}</mesh>
        {[-0.07, 0.07].map((x) => <mesh key={x} position={[x, 0.08, 0.08]} scale={[1, 1, 0.3]}><sphereGeometry args={[0.05, 8, 8]} />{M('#F2B8B0')}</mesh>)}
        <mesh position={[0, 0, -0.24]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.01, 0.012, 0.25, 5]} />{M('#F2B8B0')}</mesh>
      </group>
    );
    case 'wand': return (
      <group>
        <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.16, 0.18, 0.06, 14]} />{M('#B98A5E')}</mesh>
        <mesh position={[0, 0.75, 0]} rotation={[0, 0, 0.12]}><cylinderGeometry args={[0.015, 0.02, 1.45, 6]} />{M('#8C6642')}</mesh>
        <mesh position={[-0.12, 1.5, 0]} rotation={[0, 0, 0.5]} scale={[0.35, 1, 0.12]} castShadow><sphereGeometry args={[0.2, 10, 8]} />{M('#E79AB0')}</mesh>
        <mesh position={[-0.02, 1.52, 0.02]} rotation={[0, 0, -0.3]} scale={[0.3, 0.9, 0.12]}><sphereGeometry args={[0.18, 10, 8]} />{M('#7FB8DA')}</mesh>
      </group>
    );
    default: return ( // escalera
      <group rotation={[0.3, 0.5, 0]}>
        {[-0.2, 0.2].map((x) => <mesh key={x} position={[x, 0.6, 0]} castShadow><cylinderGeometry args={[0.03, 0.03, 1.25, 6]} />{M('#B98A5E')}</mesh>)}
        {[0.15, 0.45, 0.75, 1.05].map((y, i) => <mesh key={y} position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.42, 6]} />{M(['#E2604A', '#F2C76B', '#7CC36A', '#5FA8E0'][i])}</mesh>)}
      </group>
    );
  }
}

export function PetActor() {
  const species = useGame((s) => s.save.activePet!.species);
  const breedId = useGame((s) => s.save.activePet!.breed);
  const colorIdx = useGame((s) => s.save.activePet!.colorIdx);
  const name = useGame((s) => s.save.activePet!.name);
  const tagColor = useGame((s) => s.save.activePet!.tagColor);
  const personality = useGame((s) => s.save.activePet!.personality);
  const stageYouth = useGame((s) => Math.round(youthOf(s.save.activePet!) * 10) / 10);

  const toyColor = useGame((s) => equippedValue(s.save, 'toy'));
  const roomId = useGame((s) => (s.save.activePet!.species === 'fish' ? 'living' : s.save.room.current));
  const inventory = useGame((s) => s.save.inventory);
  const toys = useMemo(() => ownedToys(useGame.getState().save), [inventory]); // eslint-disable-line react-hooks/exhaustive-deps
  const toyRefs = useRef<Record<string, THREE.Group | null>>({});
  const toyGoal = useRef<Record<string, THREE.Vector3>>({});
  const bowlRef = useRef<THREE.Group>(null);
  const bowlColor = useGame((s) => equippedValue(s.save, 'bowl'));
  const L = LAYOUT[species];
  const look = useMemo(() => getLook(species, breedId, colorIdx), [species, breedId, colorIdx]);
  const breed = getBreed(species, breedId);
  const mods = PERSONALITY_MODS[personality];
  const camera = useThree((s) => s.camera);

  const group = useRef<THREE.Group>(null!);
  const ball = useRef<THREE.Mesh>(null);
  const anim = useRef(newAnim());
  const lastEvent = useRef(useGame.getState().event?.id ?? 0);
  const ballAnim = useRef({ from: v(L.toy), to: v(L.toy), u: 1 });
  const marker = useRef<THREE.Mesh>(null);
  const markerT = useRef(9);
  const brain = useRef<Brain>(null!);
  if (!brain.current) {
    const sleeping = useGame.getState().save.activePet!.sleeping;
    if (sleeping && L.exits && useGame.getState().save.room.current !== 'bedroom') useGame.getState().setRoom('bedroom');
    roomFx.bowlCarried = false; roomFx.wardrobe = 0;
    const start = sleeping ? v(L.bed) : v(L.center);
    // Recién llegada del parque: entra al salón rascándose sin parar, sucia y oliendo mal.
    const back = !sleeping && Date.now() - useGame.getState().backFromPark < 8000;
    brain.current = {
      pos: start, heading: 0.6, pitch: 0, state: sleeping || back ? 'act' : 'idle', action: sleeping ? 'sleep' : back ? 'scratch' : 'idle', timer: sleeping ? Infinity : back ? 3.5 : 1.2,
      target: start.clone(), from: start.clone(), u: 0, dist: 0, run: false, then: null, face: null, faceCam: false,
      vel: new THREE.Vector3(), lastVocal: 0, lastApproach: 0, kicks: 0, mess: null, age: 0, spd: 0, script: [], carry: null, groom: false,
      bowl: false, lastBowl: -60, lastDoor: -60, lastChew: -15, lastRoom: -10, bowlUntil: 0, frenzyUntil: 0, lastKnock: -12, knockHit: -1,
    };
    if (back) {
      const b0 = brain.current;
      b0.script = [
        () => { b0.state = 'act'; b0.action = 'wash'; b0.timer = 1.2; },     // se sacude
        () => { b0.state = 'act'; b0.action = 'scratch'; b0.timer = 3.2; }, // y vuelve a rascarse
      ];
      useGame.getState().setThought('🤢');
      setTimeout(() => { if (useGame.getState().thought === '🤢') useGame.getState().setThought(null); }, 9000);
      useGame.setState({ backFromPark: 0 });
    }
  }

  const drag = useRef({ active: false, x: 0, y: 0, dist: 0, lastPet: 0, lastDist: 0 });
  useEffect(() => {
    const up = () => {
      const d = drag.current;
      if (!d.active) return;
      d.active = false;
      useGame.getState().setPetting(false);
      if (d.dist < 14) useGame.getState().poke();
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, []);

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    sfx.unlock();
    drag.current = { active: true, x: e.clientX, y: e.clientY, dist: 0, lastPet: 0, lastDist: 0 };
    if (species !== 'fish') useGame.getState().setPetting(true);
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (!d.active || species === 'fish') return;
    d.dist += Math.hypot(e.clientX - d.x, e.clientY - d.y);
    d.x = e.clientX; d.y = e.clientY;
    const now = performance.now();
    if (d.dist - d.lastDist > 55 && now - d.lastPet > 650) {
      d.lastDist = d.dist; d.lastPet = now;
      const st = useGame.getState();
      if (st.save.activePet?.sleeping) return;
      st.act('pet');
      window.dispatchEvent(new CustomEvent('huellitas:heart', { detail: { x: e.clientX, y: e.clientY } }));
    }
  };

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const st = useGame.getState();
    const pet = st.save.activePet;
    if (!pet) return;
    const b = brain.current;
    const a = anim.current;
    const now = state.clock.elapsedTime;
    a.reduced = st.save.settings.reducedMotion;
    a.weak = pet.needs.health < 40 ? (40 - pet.needs.health) / 40 : 0;
    a.petted *= Math.exp(-1.3 * dt);
    // Los cachorros corren más y paran menos; al crecer se vuelven más pausados. La raza marca el carácter.
    const energy = breed.energy * mods.speed * (1 - 0.45 * a.weak) * (1 + 0.5 * stageYouth);
    const calm = (mods.idle / breed.energy) * (1 - 0.5 * stageYouth);
    const runny = Math.min(0.92, (0.32 + 0.55 * stageYouth) * breed.energy);

    const go = (target: THREE.Vector3, run: boolean, then: Then | null = null) => {
      b.state = 'move'; b.target.copy(target); b.from.copy(b.pos); b.u = 0; b.dist = b.pos.distanceTo(target);
      b.run = run; b.then = then; b.face = null; b.faceCam = false;
    };
    const act = (action: AnimAction, dur: number, opts: { faceCam?: boolean; face?: number } = {}) => {
      b.state = 'act'; b.action = action; b.timer = dur; b.face = opts.face ?? null; b.faceCam = !!opts.faceCam; b.then = null;
    };
    const idle = (dur: number) => { b.state = 'idle'; b.action = 'idle'; b.timer = dur; b.face = null; b.faceCam = false; };
    const randomSpot = () => {
      const cur = useGame.getState().save.room.current;
      if (L.mode === 'perch' && L.exits && cur !== 'living') { const ks = Object.values(L.targets).filter((t) => t.room === cur); return Math.random() < 0.6 ? v(ks[Math.floor(Math.random() * ks.length)].stand) : new THREE.Vector3(rnd(-2, 2.5), 0, rnd(0, 2.8)); }
      if (L.spots.length && (L.mode === 'perch' || Math.random() < 0.3)) return v(L.spots[Math.floor(Math.random() * L.spots.length)]);
      return new THREE.Vector3(rnd(L.bounds.min[0], L.bounds.max[0]), rnd(L.bounds.min[1], L.bounds.max[1]), rnd(L.bounds.min[2], L.bounds.max[2]));
    };
    const kick = () => { // la pelota sale rodando y la mascota corre tras ella
      const to = new THREE.Vector3(rnd(-2.4, 2.4), 0, rnd(-0.8, 2.8));
      ballAnim.current = { from: ball.current ? ball.current.position.clone() : v(L.toy), to, u: 0 };
      go(to.clone().add(new THREE.Vector3(0.3, 0, 0.3)), true, { action: 'happy', dur: b.kicks > 1 ? 0.7 : 1.8, faceCam: true });
      if (b.kicks > 1) sfx.play('play', species);
    };
    const mark = (p: THREE.Vector3) => { if (marker.current) { marker.current.position.set(p.x, L.mode === 'swim' ? p.y : p.y + 0.03, p.z); markerT.current = 0; } };
    /** Lleva a la mascota (y la vista) a la estancia donde está lo que va a usar: entra por la puerta. */
    const inRoom = (r: RoomId) => {
      if (!L.exits || st.save.room.current === r) return;
      const from = st.save.room.current;
      st.setRoom(r);
      b.pos.copy(v(entryOf(L, r, from))); b.spd = 0; b.script = []; b.kicks = 0;
      if (b.bowl) { b.bowl = false; roomFx.bowlCarried = false; st.setThought(null); }
      b.heading = Math.atan2(-b.pos.x, -b.pos.z); // entra mirando hacia el centro
    };
    /** Pez contento: nada muy rápido en todas direcciones por toda la pecera. */
    const frenzy = (secs = 5) => {
      b.frenzyUntil = now + secs; b.script = [];
      const n = Math.round(secs * 1.6);
      go(randomSpot(), true);
      for (let i = 0; i < n; i++) b.script.push(() => go(randomSpot(), true));
      b.script.push(() => act('happy', 1, { faceCam: true }));
    };
    const here: RoomId = L.exits ? st.save.room.current : 'living';
    /** Al terminar un paso: continúa el guion en curso (p. ej. pasear el palo) o queda libre. */
    const next = (dur: number) => { const f = b.script.shift(); if (f) f(); else idle(dur); };
    const toyPos = (id: string) => toyRefs.current[id]?.position.clone().setY(0) ?? v(L.center);
    const freeSpot = () => new THREE.Vector3(rnd(-2.6, 2.6), 0, rnd(-1.4, 2.9));
    const stand = (p: V3) => (L.mode === 'ground' ? new THREE.Vector3(p[0], 0, p[2] + 0.95) : v(p));

    // ── 1) Órdenes del jugador ──
    const ev: SceneEvent | null = st.event;
    /** Suelta el plato que estaba enseñando: vuelve a su sitio en el suelo. */
    const dropBowl = () => { if (!b.bowl) return; b.bowl = false; roomFx.bowlCarried = false; st.setThought(null); };
    // Nunca se queda con el plato en la boca: al comer, o si algo interrumpe la escena de pedir comida.
    if (b.bowl && (b.action === 'eat' || now > b.bowlUntil)) dropBowl();
    if (ev && ev.id !== lastEvent.current) {
      lastEvent.current = ev.id;
      if (ev.kind !== 'pet') dropBowl(); // cualquier orden (p. ej. darle de comer) le hace soltarlo
      switch (ev.kind) {
        case 'feed':
          inRoom('living'); b.kicks = 0; b.script = [];
          if (L.mode === 'swim') { // sube a por los copos y los va siguiendo mientras caen
            const f = v(L.food);
            go(f.clone().setY(f.y - 0.12), true, { action: 'eat', dur: 1.3, faceCam: true });
            b.script = [
              () => go(new THREE.Vector3(f.x + rnd(-0.3, 0.3), 1.72, f.z + rnd(-0.1, 0.15)), true, { action: 'eat', dur: 1.4, faceCam: true }),
              () => go(new THREE.Vector3(f.x + rnd(-0.35, 0.35), L.bounds.min[1] + 0.04, f.z + rnd(-0.1, 0.15)), false, { action: 'eat', dur: 2.2, faceCam: true }),
              () => act('happy', 1.2, { faceCam: true }),
            ];
          } else go(stand(L.food), true, { action: 'eat', dur: 3.2, face: Math.PI });
          break;
        case 'water':
          inRoom('living');
          if (L.mode === 'swim') frenzy(5); else go(stand(L.water), true, { action: 'drink', dur: 2.6, face: Math.PI });
          break;
        case 'clean': inRoom('bathroom'); go(v(L.wash), false, { action: 'wash', dur: 3.8, faceCam: true }); if (L.mode === 'swim') b.script = [() => frenzy(4)]; break;
        case 'play':
          inRoom('living');
          if (L.mode === 'ground') { b.kicks = 3; kick(); }
          else if (L.mode === 'swim') frenzy(6);
          else go(v(L.toy), true, { action: 'happy', dur: 2.4, faceCam: L.mode === 'perch' });
          break;
        case 'attention': go(v(L.front), true, { action: 'attention', dur: 3.6, faceCam: true }); st.say('👋', 'bubble.hello', 2500); break;
        case 'pet': a.petted = 1; break;
        case 'room': { // va hasta la puerta y pasa a la estancia vecina, cruzando las que haga falta
          const r = ev.target as RoomId;
          if (!L.exits || r === here) break;
          b.kicks = 0; b.script = [];
          const path = roomPath(here, r);
          go(v(exitOf(L, here, path[0])), true);
          path.forEach((room, i) => b.script.push(() => {
            inRoom(room);
            if (i < path.length - 1) go(v(exitOf(L, room, path[i + 1])), true);
            else go(v(L.center), false);
          }));
          break;
        }
        case 'no': if (!b.groom) { b.script = []; b.kicks = 0; act('no', 1.5, { faceCam: true }); } break;
        case 'goto': {
          b.kicks = 0; b.script = []; if (b.carry) { toyGoal.current[b.carry] = b.pos.clone().setY(0.06); b.carry = null; }
          const p = new THREE.Vector3(...ev.point!);
          if (L.mode === 'ground') p.set(THREE.MathUtils.clamp(p.x, -3.3, 3.3), 0, THREE.MathUtils.clamp(p.z, -2.9, 3.4));
          else if (L.mode === 'perch') p.set(THREE.MathUtils.clamp(p.x, -3.3, 3.3), 0, THREE.MathUtils.clamp(p.z, -3, 3.4));
          else { p.z = rnd(L.bounds.min[2], L.bounds.max[2]); p.clamp(v(L.bounds.min), v(L.bounds.max)); }
          go(p, false, L.mode === 'swim' ? { action: 'attention', dur: 2, face: 0 } : null);
          mark(p);
          break;
        }
        case 'interact': {
          const tg = L.targets[ev.target!];
          if (!tg) break;
          if (tg.effect === 'clean') { st.requestClean(); break; }
          inRoom(tg.room ?? 'living');
          b.kicks = 0; b.script = [];
          const p = v(tg.stand);
          go(p, true, { action: tg.action ?? 'sniff', dur: tg.dur ?? 3, face: tg.face, say: [tg.icon, `bubble.at.${ev.target}`] });
          mark(p);
          break;
        }
        case 'grow': case 'happy': if (L.mode === 'swim') frenzy(4); else if (!b.groom) act('happy', 1.8, { faceCam: true }); break;
        case 'serve': { // el producto aparece en su plato: va hasta allí y se lo come
          inRoom('living'); b.kicks = 0; b.script = [];
          const at = L.plate ? (L.mode === 'ground' ? stand(L.plate) : v(L.plate)) : v(L.food);
          go(at, true, { action: 'eat', dur: 3.4, face: Math.PI });
          break;
        }
        case 'toy': {
          inRoom('living');
          const id = ev.target!;
          const play = toys.find((x) => x.id === id)?.play;
          b.kicks = 0; b.script = []; b.carry = null;
          const p = toyPos(id);
          if (play === 'stick') {
            // lo recoge, lo pasea por la estancia y lo trae
            go(p, true, { action: 'sniff', dur: 0.7 });
            b.script = [
              () => { b.carry = id; sfx.play('play', species); go(freeSpot(), true); },
              () => go(freeSpot(), true),
              () => go(v(L.front), true),
              () => { toyGoal.current[id] = b.pos.clone().add(new THREE.Vector3(Math.sin(b.heading) * 0.9, 0.06, Math.cos(b.heading) * 0.9)); b.carry = null; act('happy', 1.8, { faceCam: true }); },
            ];
          } else if (play === 'mouse') {
            go(p.clone().add(new THREE.Vector3(0.5, 0, 0.5)), false, { action: 'sit', dur: 1.0 }); // acecha…
            b.script = [
              () => act('happy', 0.6),                                                           // …y salta
              () => { const to = freeSpot(); toyGoal.current[id] = to.clone().setY(0.08); go(to.clone().add(new THREE.Vector3(0.4, 0, 0.4)), true, { action: 'happy', dur: 1.5, faceCam: true }); },
            ];
          } else if (play === 'ladder') go(p.clone().setY(1.2), true, { action: 'happy', dur: 3, faceCam: true });
          else {
            const off = play === 'wand' ? new THREE.Vector3(0, 0, -0.75) : new THREE.Vector3(0.45, 0, 0.45);
            go(p.clone().add(off), true, { action: play === 'wand' ? 'peek' : play === 'rope' ? 'sniff' : 'sit', dur: play === 'wand' ? 4.5 : 3, face: play === 'wand' ? 0 : undefined, say: ['🎉', 'bubble.at.toy'] });
            if (play !== 'wand') b.script = [() => act('happy', 1.4, { faceCam: true })];
          }
          break;
        }
      }
    }

    // ── 1b) Caca y pis: va a su sitio, se agacha un momento y lo deja ──
    b.age += dt;
    const pending = st.save.messes.find((m) => !m.pos);
    if (pending && b.age < 1.5) st.placeMess(pending.id, messSpot(species, null)); // lo que ocurrió con la app cerrada ya está ahí
    else if (pending && species === 'cat' && here !== 'living') st.placeMess(pending.id, messSpot(species, null));
    else if (pending && !b.mess && !pet.sleeping && b.state === 'idle') {
      b.mess = pending.id;
      const spot = v(messSpot(species, b.pos));
      const dest = L.mode === 'ground' ? spot.clone().setY(0) : b.pos.clone();
      go(dest, false, { action: 'sit', dur: 2.2 });
    }
    if (b.mess && b.state === 'act' && b.action === 'sit' && b.timer < 0.5) {
      const p = messSpot(species, b.pos);
      // detrás de la mascota, no debajo
      if (L.mode === 'ground' && species !== 'cat') { p[0] = b.pos.x - Math.sin(b.heading) * 0.6; p[2] = b.pos.z - Math.cos(b.heading) * 0.6; }
      st.placeMess(b.mess, p);
      st.say('💩', 'bubble.mess', 4000);
      b.mess = null;
    }
    if (b.mess && b.state === 'idle') b.mess = null; // se interrumpió: lo reintenta después

    // ── 1c) Baño por gestos: se sienta en la zona de aseo hasta que termina ──
    if (groomFx.active && !b.groom) { inRoom('bathroom'); b.groom = true; b.script = []; b.kicks = 0; go(v(L.wash), true, { action: 'sit', dur: Infinity, faceCam: true }); }
    if (!groomFx.active && b.groom) { b.groom = false; act('wash', 1.2, { faceCam: true }); b.script = [() => act('happy', 1.4, { faceCam: true })]; }

    // ── 2) Sueño (sincronizado con la simulación: también cubre el despertar automático) ──
    const goingToBed = b.state === 'move' && b.then?.action === 'sleep';
    if (pet.sleeping && b.action !== 'sleep' && !goingToBed) { inRoom('bedroom'); go(v(L.bed), false, { action: 'sleep', dur: Infinity }); }
    if (!pet.sleeping && (b.action === 'sleep' || goingToBed)) act('happy', 1.2, { faceCam: true });

    // ── 3) Movimiento ──
    let speed = 0;
    if (b.state === 'move') {
      const to = b.target;
      if (L.mode === 'ground') {
        const dx = to.x - b.pos.x, dz = to.z - b.pos.z;
        const d = Math.hypot(dx, dz);
        // Arranca poco a poco, gira describiendo una curva, frena al girar y al llegar.
        const want = Math.atan2(dx, dz);
        const diff = Math.abs(((want - b.heading + Math.PI * 3) % TAU) - Math.PI);
        const top = (b.run ? 3.9 : 1.45) * energy;
        const desired = top * Math.min(1, 0.3 + d * 0.9) * (diff > 1.1 ? 0.2 : diff > 0.45 ? 0.6 : 1);
        b.spd += (desired - b.spd) * (1 - Math.exp(-(desired > b.spd ? 3 : 8) * dt));
        if (d < 0.1) { speed = 0; b.spd = 0; }
        else {
          turn(b, want, diff > 1.1 ? 7.5 : 5.5, dt);
          const stepLen = Math.min(d, b.spd * dt);
          if (d < 0.5) { b.pos.x += (dx / d) * stepLen; b.pos.z += (dz / d) * stepLen; }
          else { b.pos.x += Math.sin(b.heading) * stepLen; b.pos.z += Math.cos(b.heading) * stepLen; }
          b.pos.x = THREE.MathUtils.clamp(b.pos.x, -3.4, 3.4); b.pos.z = THREE.MathUtils.clamp(b.pos.z, -3.0, 3.5);
          b.pos.y = damp(b.pos.y, 0, 10, dt);
          speed = Math.max(0.08, b.spd);
        }
        a.action = 'walk';
      } else if (L.mode === 'perch') {
        speed = 3.2 * energy;
        b.u = Math.min(1, b.u + (dt * speed) / Math.max(0.6, b.dist));
        const e = b.u * b.u * (3 - 2 * b.u);
        b.pos.lerpVectors(b.from, to, e);
        b.pos.y += Math.sin(Math.PI * e) * Math.min(1.1, 0.25 + b.dist * 0.2);
        if (b.dist > 0.1) turn(b, Math.atan2(to.x - b.from.x, to.z - b.from.z), 8, dt);
        a.action = 'fly';
        if (b.u >= 1) speed = 0;
      } else {
        const d = b.pos.distanceTo(to);
        speed = (now < b.frenzyUntil ? 2.6 : b.run ? 1.25 : 0.42) * energy;
        if (d < 0.16) speed = 0;
        else {
          const des = to.clone().sub(b.pos).multiplyScalar(speed / d);
          b.vel.lerp(des, 1 - Math.exp(-3 * dt));
          b.pos.addScaledVector(b.vel, dt);
          if (b.vel.lengthSq() > 0.0004) turn(b, Math.atan2(b.vel.x, b.vel.z), 5, dt);
          b.pitch = damp(b.pitch, Math.atan2(b.vel.y, Math.hypot(b.vel.x, b.vel.z) + 0.001) * 0.7, 4, dt);
        }
        a.action = b.run ? 'happy' : 'idle';
      }
      if (speed === 0) { // llegada
        if (L.mode !== 'ground') b.pos.copy(to);
        else b.pos.y = to.y; // p. ej. se sube a su cama
        const th = b.then;
        if (th) { act(th.action, th.dur, th); if (th.say) st.say(th.say[0], th.say[1], 3500); } else next(rnd(0.6, 2.2) * calm);
      }
    } else if (b.state === 'act') {
      a.action = b.action;
      b.timer -= dt;
      if (b.timer <= 0) {
        if (b.action === 'eat' && st.served) st.clearServed(); // se ha terminado lo del plato
        else if (b.action === 'eat') st.emptyBowl(); // se ha comido todo: el cuenco queda vacío
        if (b.kicks > 1 && b.action === 'happy' && L.mode === 'ground') { b.kicks--; kick(); }
        else { b.kicks = 0; next(rnd(0.6, 2) * calm); }
      }
    } else {
      a.action = 'idle';
      b.timer -= dt;
      if (L.mode === 'swim') { b.vel.multiplyScalar(Math.exp(-1.5 * dt)); b.pos.addScaledVector(b.vel, dt); b.pitch = damp(b.pitch, 0, 3, dt); }
      // ── 4) Comportamiento autónomo ──
      if (b.timer <= 0) {
        const n = pet.needs;
        const r = Math.random();
        const night = daylight() < 0.35;
        if (L.mode === 'swim') {
          const low = (['food', 'water', 'hygiene', 'fun', 'rest', 'health'] as const).filter((k) => n[k] < 40).sort((x, y) => n[x] - n[y])[0];
          const mood = (n.food + n.water + n.hygiene + n.fun) / 4;
          if (low && now - b.lastKnock > 14 && !pet.sleeping) {
            // Se acerca al cristal mirándote y lo golpea con el morro para decirte lo que necesita.
            b.lastKnock = now;
            const emoji = { food: '🦐', water: '💧', hygiene: '🧽', fun: '🎈', rest: '💤', health: '🩺' }[low];
            go(v(L.front).setY(1.68).setZ(-0.9), true, { action: 'knock', dur: 5.4, faceCam: true });
            b.script = [() => { st.setThought(null); idle(1.5); }];
            setTimeout(() => { if (b.action === 'knock') st.setThought(emoji); }, 900);
          } else if (mood > 72 && r < 0.14) frenzy(rnd(3, 5));
          else if (n.food < 35 && r < 0.4) go(v(L.food), false, { action: 'sniff', dur: 1.5 });
          else if (r < 0.12 && now - b.lastApproach > 25) { b.lastApproach = now; go(v(L.front), false, { action: 'attention', dur: 2.5, face: 0 }); }
          else if (r < 0.25) go(v(L.bed), false, { action: 'sit', dur: rnd(2, 4) }); // se esconde entre las plantas
          else { go(randomSpot(), false); b.then = null; }
        } else if (st.bowlFull && n.food < 97 && here === 'living' && L.mode === 'ground') {
          // Hay comida en su cuenco: va a comérsela (y el cuenco queda vacío).
          go(stand(L.food), false, { action: 'eat', dur: 3.2, face: Math.PI });
        } else if (L.mode === 'ground' && n.food < 40 && !st.bowlFull && here === 'living' && now - b.lastBowl > 35 && r < 0.6) {
          // Tiene hambre y su cuenco sigue vacío: lo coge, te lo enseña y piensa en comida.
          b.lastBowl = now;
          go(stand(L.food), false, { action: 'sniff', dur: 0.7, face: Math.PI });
          b.script = [
            () => { b.bowl = true; b.bowlUntil = now + 16; roomFx.bowlCarried = true; go(v(L.front), false, { action: 'attention', dur: 5, faceCam: true }); st.setThought('🍖'); sfx.play('voice', species); },
            () => go(stand(L.food), false, { action: 'sit', dur: 0.4, face: Math.PI }),
            () => { b.bowl = false; roomFx.bowlCarried = false; st.setThought(null); idle(1); },
          ];
        } else if (species === 'dog' && here === 'living' && !st.save.rewards.done.walk && (n.fun < 55 || pet.peeMeter > 0.6) && now - b.lastDoor > 40 && r < 0.6) {
          // Quiere salir: rasca la puerta de la calle y piensa en el paseo.
          b.lastDoor = now;
          const tg = L.targets.frontdoor;
          go(v(tg.stand), true, { action: 'paw', dur: 4.5, face: tg.face });
          b.script = [() => { st.setThought(null); act('attention', 2, { faceCam: true }); }];
          setTimeout(() => { if (b.action === 'paw') { st.setThought('🦮'); sfx.play('voice', species); } }, 1800);
        } else if (species === 'dog' && now - b.lastChew > 30 && r < 0.12 + 0.25 * stageYouth) {
          // Morder los muebles (sobre todo de cachorro).
          b.lastChew = now;
          const tg = here === 'bedroom' ? L.targets.chew2 : here === 'living' ? L.targets.chew : null;
          if (tg) go(v(tg.stand), false, { action: 'chew', dur: tg.dur ?? 4, face: tg.face }); else idle(1);
        } else if ((n.food < 35 || n.water < 35) && r < 0.35) {
          if (here === 'living') go(stand(n.food < n.water ? L.food : L.water), false, { action: 'sit', dur: 3.5, faceCam: true }); else act('sit', 3);
        } else if ((n.rest < 30 || night) && r < 0.5) {
          if (here === 'bedroom' || !L.exits) go(v(L.bed), false, { action: 'sit', dur: rnd(5, 9) }); else go(v(L.targets.sofa?.stand ?? L.center), false, { action: 'sit', dur: rnd(5, 9) }); // se tumba en su sitio
        } else if (L.exits && !pet.sleeping && now - b.lastRoom > 20 && r < 0.2) {
          // Se va por su cuenta a otra estancia (la vista la acompaña) y explora algo de allí.
          b.lastRoom = now;
          const others = (['living', 'bedroom', 'bathroom'] as RoomId[]).filter((x) => x !== here);
          const dest = others[Math.floor(Math.random() * others.length)];
          const path = roomPath(here, dest);
          const fast = Math.random() < runny + 0.15;
          go(v(exitOf(L, here, path[0])), fast);
          b.script = path.map((room, i) => () => {
            inRoom(room);
            if (i < path.length - 1) { go(v(exitOf(L, room, path[i + 1])), fast); return; }
            const keys = Object.keys(L.targets).filter((k) => { const tg = L.targets[k]; return !tg.effect && !tg.manual && (tg.room ?? 'living') === room && (!tg.only || tg.only.includes(species)); });
            if (keys.length && Math.random() < 0.7) {
              const tg = L.targets[keys[Math.floor(Math.random() * keys.length)]];
              go(v(tg.stand), fast, { action: tg.action ?? 'sniff', dur: (tg.dur ?? 3) * rnd(0.6, 1), face: tg.face });
            } else go(randomSpot(), fast);
          });
        } else if (r < 0.34) {
          // paseo por toda la estancia, encadenando dos o tres puntos sin pararse
          go(randomSpot(), Math.random() < runny);
          const hops = Math.floor(rnd(0, 2.6));
          for (let i = 0; i < hops; i++) b.script.push(() => go(randomSpot(), Math.random() < runny));
        } else if (r < 0.56) {
          // visita por su cuenta un rincón: la ventana, la planta, un juguete…
          const own = here === 'living' ? toys.filter((x) => x.play !== 'stick') : [];
          const keys = Object.keys(L.targets).filter((k) => { const tg = L.targets[k]; return !tg.effect && !tg.manual && (tg.room ?? 'living') === here && (!tg.only || tg.only.includes(species)); });
          if (own.length && Math.random() < 0.35) {
            const ty = own[Math.floor(Math.random() * own.length)];
            go(toyPos(ty.id).add(new THREE.Vector3(0.45, 0, 0.45)), false, { action: 'sniff', dur: rnd(2, 3.5) });
          } else if (keys.length) {
            const tg = L.targets[keys[Math.floor(Math.random() * keys.length)]];
            go(v(tg.stand), false, { action: tg.action ?? 'sniff', dur: (tg.dur ?? 3) * rnd(0.6, 1), face: tg.face });
          } else go(randomSpot(), false);
        } else if (r < 0.66 && L.mode === 'ground' && n.rest > 30 && here === 'living') { b.kicks = 1; kick(); } // juega sola con la pelota
        else if (r < 0.76) act(species === 'cat' ? (['groom', 'lick', 'sit', 'bow'] as const)[Math.floor(Math.random() * 4)] : species === 'parrot' ? (Math.random() < 0.6 ? 'groom' : 'sit') : (['sit', 'scratch', 'bow'] as const)[Math.floor(Math.random() * 3)], rnd(2.5, 5));
        else if (r < 0.76 + 0.09 * mods.approach && now - b.lastApproach > 25) { b.lastApproach = now; go(v(L.front), false, { action: 'attention', dur: 3, faceCam: true }); }
        else if (r < 0.93 && now - b.lastVocal > 28 / (mods.vocal * (breed.vocal ?? 1))) { b.lastVocal = now; sfx.play('voice', species); act('happy', 0.9, { faceCam: true }); }
        else idle(rnd(1, 2.5) * calm);
      }
    }
    if (b.state === 'act' && b.action === 'knock') {
      const { hit } = knockPulse(now);
      if (hit >= 0 && hit !== b.knockHit) { b.knockHit = hit; setTimeout(() => sfx.play('knock'), 110); }
    }
    a.speed = speed;

    if (b.faceCam) turn(b, Math.atan2(camera.position.x - b.pos.x, camera.position.z - b.pos.z), 6, dt);
    else if (b.face !== null) turn(b, b.face, 8, dt);

    // Límites de seguridad del espacio de movimiento.
    if (L.mode === 'swim') b.pos.clamp(v(L.bounds.min), v(L.bounds.max));

    const g = group.current;
    g.position.copy(b.pos);
    petFocus.copy(b.pos);
    // Escondida en el armario: no se ve; la puerta queda entreabierta y se asoma al final.
    const hiding = b.state === 'act' && b.action === 'hide';
    g.visible = !hiding || b.timer < 0.9;
    roomFx.wardrobe = hiding ? (b.timer < 1.4 ? 0.7 : 0.18) : 0;
    if (hiding && b.timer < 0.9) a.action = 'peek';
    if (bowlRef.current) {
      bowlRef.current.visible = b.bowl;
      if (b.bowl) bowlRef.current.position.set(b.pos.x + Math.sin(b.heading) * 0.68 * g.scale.x, 0.42 * g.scale.x, b.pos.z + Math.cos(b.heading) * 0.68 * g.scale.x);
    }
    if (marker.current) {
      markerT.current += dt;
      const u = Math.min(1, markerT.current / 1.4);
      marker.current.visible = u < 1;
      marker.current.scale.setScalar(0.5 + u * 0.9);
      (marker.current.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u);
    }
    g.rotation.set(L.mode === 'swim' ? -b.pitch : 0, b.heading, 0, 'YXZ');
    const target = (look as any).size * growthScale(pet) * L.scale;
    g.scale.setScalar(damp(g.scale.x || target, target, 2, dt));

    { // posición en pantalla (para arrastrar herramientas sobre ella)
      const sp = b.pos.clone().setY(b.pos.y + 0.55 * g.scale.x).project(camera);
      const top = b.pos.clone().setY(b.pos.y + 1.15 * g.scale.x).project(camera);
      petScreen.x = (sp.x + 1) / 2 * state.size.width; petScreen.y = (1 - sp.y) / 2 * state.size.height;
      petScreen.r = Math.max(60, Math.abs(top.y - sp.y) * state.size.height * 0.75);
    }
    if (b.groom && groomFx.rubbing && b.state === 'act') a.action = groomFx.tool === 'dryer' ? 'wash' : 'sit';
    a.petted = Math.max(a.petted, b.groom && groomFx.rubbing ? 0.5 : 0);

    // Juguetes: el que lleva en la boca la acompaña; los demás se deslizan a su sitio.
    for (const ty of toys) {
      const m = toyRefs.current[ty.id];
      if (!m) continue;
      if (b.carry === ty.id) { m.position.set(b.pos.x + Math.sin(b.heading) * 0.62 * g.scale.x, 0.5 * g.scale.x, b.pos.z + Math.cos(b.heading) * 0.62 * g.scale.x); m.rotation.y = b.heading; }
      else { const goal = toyGoal.current[ty.id]; if (goal) m.position.lerp(goal, 1 - Math.exp(-7 * dt)); }
    }

    if (__DEBUG__) { // posición en pantalla, para las pruebas táctiles automatizadas
      const sp = b.pos.clone().setY(b.pos.y + 0.5 * g.scale.x).project(camera);
      (window as any).__project = (x: number, y: number, z: number) => { const q = new THREE.Vector3(x, y, z).project(camera); return [(q.x + 1) / 2 * state.size.width, (1 - q.y) / 2 * state.size.height]; };
      (window as any).__petScreen = [(sp.x + 1) / 2 * state.size.width, (1 - sp.y) / 2 * state.size.height, a.action];
    }

    // Pelota
    if (ball.current) {
      const ba = ballAnim.current;
      if (ba.u < 1) {
        ba.u = Math.min(1, ba.u + dt * 1.6);
        ball.current.position.lerpVectors(ba.from, ba.to, ba.u);
        ball.current.position.y = 0.2 + Math.abs(Math.sin(ba.u * Math.PI * 2.5)) * (1 - ba.u) * 1.2;
        ball.current.rotation.x += dt * 8;
      }
    }
  });

  return (
    <>
      <group ref={group} onPointerDown={onDown} onPointerMove={onMove}>
        <PetModel species={species} look={look} anim={anim} youth={stageYouth} name={name} tagColor={tagColor} />
        {species !== 'fish' && <Stink />}
        <Particles mode={species === 'dog' ? 'foam' : species === 'parrot' ? 'drops' : 'sparkle'} level={() => (anim.current.action === 'wash' && !groomFx.active ? 1 : 0)} />
        {L.mode === 'ground' && (
          <>
            <Particles mode="foam" stick level={() => (groomFx.active ? groomFx.foam : 0)} />
            <Particles mode="drops" level={() => (groomFx.active && groomFx.rubbing && groomFx.tool === 'hose' ? 1 : groomFx.active ? groomFx.wet * 0.25 : 0)} />
            <Particles mode="air" level={() => (groomFx.active && groomFx.rubbing && groomFx.tool === 'dryer' ? 1 : 0)} />
          </>
        )}
        {/* zona táctil generosa para dedos pequeños */}
        {species !== 'fish' && <mesh position={[0, 0.55, 0.1]}><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
      </group>
      <Messes species={species} room={roomId} />
      <group ref={bowlRef} visible={false} scale={1.15}>
        <mesh position={[0, 0.09, 0]} castShadow><cylinderGeometry args={[0.27, 0.33, 0.18, 22]} /><meshStandardMaterial color={bowlColor ?? '#D98E6A'} roughness={0.5} /></mesh>
        <mesh position={[0, 0.181, 0]}><cylinderGeometry args={[0.23, 0.23, 0.005, 22]} /><meshStandardMaterial color="#6B4A35" /></mesh>
      </group>
      {toys.map((ty) => {
        const p = L.toySpots[ty.play!] ?? L.center;
        return (
          <group key={ty.id} ref={(g) => { toyRefs.current[ty.id] = g; }} position={p} scale={1.25} visible={roomId === 'living'}
            onClick={(e) => { if (e.delta > 8 || roomId !== 'living') return; e.stopPropagation(); sfx.unlock(); useGame.getState().playWith(ty.id); }}>
            <ToyModel play={ty.play!} />
            <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.5, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
          </group>
        );
      })}
      <mesh ref={marker} visible={false} rotation={L.mode === 'swim' ? [0, 0, 0] : [-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.22, 0.32, 28]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {L.mode === 'ground' && (
        <mesh ref={ball} visible={roomId === 'living'} position={[L.toy[0], 0.2, L.toy[2]]} castShadow onClick={(e) => { if (roomId !== 'living') return; e.stopPropagation(); sfx.unlock(); useGame.getState().act('play'); }}>
          <sphereGeometry args={[0.2, 18, 14]} />
          <meshStandardMaterial color={toyColor ?? (species === 'cat' ? '#E79AB0' : '#E2604A')} roughness={0.6} />
        </mesh>
      )}
      {species === 'fish' && (
        <mesh position={TANK.center} onClick={(e) => { if (e.delta > 8 || e.intersections.some((i) => i.object.userData.mess)) return; e.stopPropagation(); sfx.unlock(); useGame.getState().command('goto', { point: [e.point.x, e.point.y, e.point.z] }); }}>
          <boxGeometry args={TANK.size} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}

/** Dónde queda cada caca/pis según la especie. `from` = posición actual de la mascota. */
function messSpot(species: string, from: THREE.Vector3 | null): V3 {
  if (species === 'cat') return [3.2 + rnd(-0.25, 0.25), 0.27, 2.9 + rnd(-0.15, 0.15)];            // siempre en su arenero
  if (species === 'fish') return [from ? from.x : rnd(-1.1, 1.1), TANK.center[1] - TANK.size[1] / 2 + 0.16, from ? from.z : rnd(-1.5, -0.95)]; // cae al fondo
  if (species === 'parrot') return [from ? from.x + rnd(-0.1, 0.1) : rnd(-1, 1), 0.02, from ? from.z + rnd(-0.1, 0.1) : rnd(-0.5, 1)]; // bajo su percha
  return [from ? from.x : rnd(-2.2, 2.2), 0.02, from ? from.z : rnd(-0.5, 2.6)];
}

function Messes({ species, room }: { species: string; room: string }) {
  const messes = useGame((s) => s.save.messes);
  const tidy = useGame((s) => s.tidy);
  const small = species === 'fish' ? 0.35 : species === 'parrot' ? 0.55 : species === 'cat' ? 0.7 : 1;
  return (
    <>
      {messes.filter((m) => m.pos && (m.room ?? 'living') === room).map((m) => (
        <group key={m.id} position={m.pos!} scale={small} onClick={(e) => { if (e.delta > 8) return; e.stopPropagation(); sfx.unlock(); tidy(m.id); }}>
          {m.type === 'pee' ? (
            <mesh receiveShadow userData={{ mess: true }} scale={[1, 1, 0.8]}><cylinderGeometry args={[0.36, 0.38, 0.015, 20]} /><meshStandardMaterial color={species === 'cat' ? '#C9B98A' : '#F0DC6E'} roughness={0.15} transparent opacity={0.85} /></mesh>
          ) : species === 'parrot' ? (
            <>
              <mesh userData={{ mess: true }}><cylinderGeometry args={[0.2, 0.22, 0.02, 14]} /><meshStandardMaterial color="#F4F1E6" roughness={0.6} /></mesh>
              <mesh position={[0.02, 0.02, 0]} userData={{ mess: true }}><sphereGeometry args={[0.07, 8, 6]} /><meshStandardMaterial color="#6B6A4A" roughness={0.8} /></mesh>
            </>
          ) : (
            [[0.17, 0.07], [0.125, 0.19], [0.08, 0.29]].map(([r, y], i) => (
              <mesh key={i} position={[0, y, 0]} scale={[1, 0.62, 1]} castShadow userData={{ mess: true }}><sphereGeometry args={[r, 12, 8]} /><meshStandardMaterial color="#7A5234" roughness={0.75} /></mesh>
            ))
          )}
          {/* zona táctil generosa */}
          <mesh position={[0, 0.15, 0]} userData={{ mess: true }}><sphereGeometry args={[0.5, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
      ))}
    </>
  );
}

// ───────────── Mal olor ─────────────
/** Con la higiene muy baja: ondas verdosas que suben del pelo y un par de moscas revoloteando. */
function Stink() {
  const g = useRef<THREE.Group>(null!);
  const puffs = useRef<(THREE.Mesh | null)[]>([]);
  const flies = useRef<(THREE.Mesh | null)[]>([]);
  const seeds = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU, o: Math.random(), r: rnd(0.2, 0.42) })), []);
  useFrame((st) => {
    const on = (useGame.getState().save.activePet?.needs.hygiene ?? 100) < 25;
    g.current.visible = on;
    if (!on) return;
    const t = st.clock.elapsedTime;
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const sd = seeds[i], u = (sd.o + t * 0.35) % 1;
      m.position.set(Math.cos(sd.a + u * 3) * (sd.r + u * 0.15), 0.6 + u * 1.1, Math.sin(sd.a + u * 3) * (sd.r + u * 0.15));
      m.scale.setScalar(0.05 + u * 0.09);
      (m.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - u);
    });
    flies.current.forEach((m, i) => {
      if (!m) return;
      const a = t * (3.2 + i) + i * 2;
      m.position.set(Math.cos(a) * 0.55, 1.1 + Math.sin(t * 7 + i) * 0.12, Math.sin(a * 1.3) * 0.5);
    });
  });
  return (
    <group ref={g} visible={false}>
      {seeds.map((_, i) => (
        <mesh key={i} ref={(m) => { puffs.current[i] = m; }}>
          <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#A6B35C" transparent opacity={0.5} roughness={1} depthWrite={false} />
        </mesh>
      ))}
      {[0, 1].map((i) => (
        <mesh key={i} ref={(m) => { flies.current[i] = m; }} scale={0.035}>
          <sphereGeometry args={[1, 6, 6]} /><meshStandardMaterial color="#2B2B2B" />
        </mesh>
      ))}
    </group>
  );
}

// ───────────── Estancias ─────────────
const ORDER: RoomId[] = ['living', 'bedroom', 'bathroom'];
/** Estancias que hay que cruzar para ir de una a otra (sin incluir la de partida). */
function roomPath(from: RoomId, to: RoomId): RoomId[] {
  const a = ORDER.indexOf(from), z = ORDER.indexOf(to), out: RoomId[] = [];
  for (let i = a; i !== z;) { i += Math.sign(z - a); out.push(ORDER[i]); }
  return out;
}
/** Puerta de `room` que lleva hacia `toward`. */
function exitOf(L: Layout, room: RoomId, toward: RoomId): V3 {
  const ex = L.exits! as Record<RoomId, Partial<Record<RoomId, V3>>>;
  const nb = roomPath(room, toward)[0];
  return ex[room][nb] ?? Object.values(ex[room])[0]!;
}
/** Por qué puerta entra en `room` viniendo de `from`. */
const entryOf = (L: Layout, room: RoomId, from: RoomId) => exitOf(L, room, from);

function turn(b: Brain, desired: number, rate: number, dt: number) {
  const d = ((desired - b.heading + Math.PI * 3) % TAU) - Math.PI;
  b.heading += d * (1 - Math.exp(-rate * dt));
}
