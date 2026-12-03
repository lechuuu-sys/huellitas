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
import { damp, newAnim, petFocus, type AnimAction } from './common';
import { LAYOUT, TANK, type V3 } from './layout';
import { PetModel } from './pets/PetModel';
import { equippedValue } from '../sim/shop';

const v = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

interface Then { action: AnimAction; dur: number; faceCam?: boolean; face?: number; say?: [string, string] }
interface Brain {
  pos: THREE.Vector3; heading: number; pitch: number;
  state: 'idle' | 'move' | 'act'; action: AnimAction; timer: number;
  target: THREE.Vector3; from: THREE.Vector3; u: number; dist: number; run: boolean; then: Then | null;
  face: number | null; faceCam: boolean; vel: THREE.Vector3; lastVocal: number; lastApproach: number; kicks: number; mess: string | null; age: number;
}

function Particles({ anim, mode }: { anim: React.RefObject<ReturnType<typeof newAnim>>; mode: 'foam' | 'drops' | 'sparkle' }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const seeds = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * TAU + Math.random(), r: rnd(0.25, 0.55), o: Math.random(), s: rnd(0.05, 0.11) })), []);
  useFrame((state) => {
    const on = anim.current.action === 'wash';
    const t = state.clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.visible = on;
      if (!on) return;
      const sd = seeds[i];
      const u = (sd.o + t * (mode === 'drops' ? 0.9 : 0.45)) % 1;
      const y = mode === 'drops' ? 1.5 - u * 1.3 : 0.25 + u * 0.95;
      m.position.set(Math.cos(sd.a + t * (mode === 'sparkle' ? 1.5 : 0.2)) * sd.r, y, Math.sin(sd.a + t * (mode === 'sparkle' ? 1.5 : 0.2)) * sd.r);
      m.scale.setScalar(sd.s * (mode === 'sparkle' ? 0.6 + Math.abs(Math.sin(t * 6 + i)) : mode === 'drops' ? 0.5 : 1 - u * 0.4));
    });
  });
  const color = mode === 'foam' ? '#FFFFFF' : mode === 'drops' ? '#8FCBEA' : '#FFE08A';
  return (
    <group>
      {seeds.map((_, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }} visible={false}>
          {mode === 'sparkle' ? <octahedronGeometry args={[1, 0]} /> : <sphereGeometry args={[1, 8, 6]} />}
          <meshStandardMaterial color={color} emissive={mode === 'sparkle' ? '#FFD35A' : '#000000'} emissiveIntensity={mode === 'sparkle' ? 0.8 : 0} transparent opacity={mode === 'foam' ? 0.9 : 0.8} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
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
    const start = sleeping ? v(L.bed) : v(L.center);
    brain.current = {
      pos: start, heading: 0.6, pitch: 0, state: sleeping ? 'act' : 'idle', action: sleeping ? 'sleep' : 'idle', timer: sleeping ? Infinity : 1.2,
      target: start.clone(), from: start.clone(), u: 0, dist: 0, run: false, then: null, face: null, faceCam: false,
      vel: new THREE.Vector3(), lastVocal: 0, lastApproach: 0, kicks: 0, mess: null, age: 0,
    };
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
    const energy = breed.energy * mods.speed * (1 - 0.45 * a.weak) * (stageYouth > 0.6 ? 0.9 : 1);

    const go = (target: THREE.Vector3, run: boolean, then: Then | null = null) => {
      b.state = 'move'; b.target.copy(target); b.from.copy(b.pos); b.u = 0; b.dist = b.pos.distanceTo(target);
      b.run = run; b.then = then; b.face = null; b.faceCam = false;
    };
    const act = (action: AnimAction, dur: number, opts: { faceCam?: boolean; face?: number } = {}) => {
      b.state = 'act'; b.action = action; b.timer = dur; b.face = opts.face ?? null; b.faceCam = !!opts.faceCam; b.then = null;
    };
    const idle = (dur: number) => { b.state = 'idle'; b.action = 'idle'; b.timer = dur; b.face = null; b.faceCam = false; };
    const randomSpot = () => {
      if (L.spots.length && (L.mode === 'perch' || Math.random() < 0.3)) return v(L.spots[Math.floor(Math.random() * L.spots.length)]);
      return new THREE.Vector3(rnd(L.bounds.min[0], L.bounds.max[0]), rnd(L.bounds.min[1], L.bounds.max[1]), rnd(L.bounds.min[2], L.bounds.max[2]));
    };
    const kick = () => { // la pelota sale rodando y la mascota corre tras ella
      const to = new THREE.Vector3(rnd(-2.4, 2.4), 0, rnd(-0.8, 2.8));
      ballAnim.current = { from: ball.current ? ball.current.position.clone() : v(L.toy), to, u: 0 };
      go(to.clone().add(new THREE.Vector3(0.3, 0, 0.3)), true, { action: 'happy', dur: b.kicks > 1 ? 0.7 : 1.8, faceCam: true });
      sfx.play('play', species);
    };
    const mark = (p: THREE.Vector3) => { if (marker.current) { marker.current.position.set(p.x, L.mode === 'swim' ? p.y : p.y + 0.03, p.z); markerT.current = 0; } };
    const stand = (p: V3) => (L.mode === 'ground' ? new THREE.Vector3(p[0], 0, p[2] + 0.95) : v(p));

    // ── 1) Órdenes del jugador ──
    const ev: SceneEvent | null = st.event;
    if (ev && ev.id !== lastEvent.current) {
      lastEvent.current = ev.id;
      switch (ev.kind) {
        case 'feed': b.kicks = 0; go(stand(L.food), true, { action: 'eat', dur: 3.2, face: Math.PI }); break;
        case 'water':
          if (L.mode === 'swim') act('happy', 2.6); else go(stand(L.water), true, { action: 'drink', dur: 2.6, face: Math.PI });
          break;
        case 'clean': go(v(L.wash), false, { action: 'wash', dur: 3.8, faceCam: true }); break;
        case 'play':
          if (L.mode === 'ground') { b.kicks = 3; kick(); }
          else go(v(L.toy), true, { action: 'happy', dur: 2.4, faceCam: L.mode === 'perch' });
          break;
        case 'attention': go(v(L.front), true, { action: 'attention', dur: 3.6, faceCam: true }); st.say('👋', 'bubble.hello', 2500); break;
        case 'pet': a.petted = 1; break;
        case 'goto': {
          b.kicks = 0;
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
          b.kicks = 0;
          const p = v(tg.stand);
          go(p, true, { action: tg.action ?? 'sniff', dur: tg.dur ?? 3, face: tg.face, say: [tg.icon, `bubble.at.${ev.target}`] });
          mark(p);
          break;
        }
        case 'grow': case 'happy': act('happy', 1.8, { faceCam: true }); break;
      }
    }

    // ── 1b) Caca y pis: va a su sitio, se agacha un momento y lo deja ──
    b.age += dt;
    const pending = st.save.messes.find((m) => !m.pos);
    if (pending && b.age < 1.5) st.placeMess(pending.id, messSpot(species, null)); // lo que ocurrió con la app cerrada ya está ahí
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

    // ── 2) Sueño (sincronizado con la simulación: también cubre el despertar automático) ──
    const goingToBed = b.state === 'move' && b.then?.action === 'sleep';
    if (pet.sleeping && b.action !== 'sleep' && !goingToBed) go(v(L.bed), false, { action: 'sleep', dur: Infinity });
    if (!pet.sleeping && (b.action === 'sleep' || goingToBed)) act('happy', 1.2, { faceCam: true });

    // ── 3) Movimiento ──
    let speed = 0;
    if (b.state === 'move') {
      const to = b.target;
      if (L.mode === 'ground') {
        const dx = to.x - b.pos.x, dz = to.z - b.pos.z;
        const d = Math.hypot(dx, dz);
        speed = (b.run ? 2.7 : 1.1) * energy;
        if (d < 0.07) speed = 0;
        else {
          const stepLen = Math.min(d, speed * dt);
          b.pos.x += (dx / d) * stepLen; b.pos.z += (dz / d) * stepLen;
          b.pos.y = damp(b.pos.y, 0, 10, dt);
          turn(b, Math.atan2(dx, dz), 10, dt);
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
        speed = (b.run ? 1.25 : 0.42) * energy;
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
        if (th) { act(th.action, th.dur, th); if (th.say) st.say(th.say[0], th.say[1], 3500); } else idle(rnd(1.5, 4.5) * mods.idle);
      }
    } else if (b.state === 'act') {
      a.action = b.action;
      b.timer -= dt;
      if (b.timer <= 0) {
        if (b.kicks > 1 && b.action === 'happy' && L.mode === 'ground') { b.kicks--; kick(); }
        else { b.kicks = 0; idle(rnd(1, 3) * mods.idle); }
      }
    } else {
      a.action = 'idle';
      b.timer -= dt;
      if (L.mode === 'swim') { b.vel.multiplyScalar(Math.exp(-1.5 * dt)); b.pos.addScaledVector(b.vel, dt); b.pitch = damp(b.pitch, 0, 3, dt); }
      // ── 4) Comportamiento autónomo ──
      if (b.timer <= 0) {
        const n = pet.needs;
        const r = Math.random();
        const night = isNight(Date.now(), st.save.settings);
        if (L.mode === 'swim') {
          if (n.food < 35 && r < 0.4) go(v(L.food), false, { action: 'sniff', dur: 1.5 });
          else if (r < 0.12 && now - b.lastApproach > 25) { b.lastApproach = now; go(v(L.front), false, { action: 'attention', dur: 2.5, face: 0 }); }
          else if (r < 0.25) go(v(L.bed), false, { action: 'sit', dur: rnd(2, 4) }); // se esconde entre las plantas
          else { go(randomSpot(), false); b.then = null; }
        } else if ((n.food < 35 || n.water < 35) && r < 0.45) {
          go(stand(n.food < n.water ? L.food : L.water), false, { action: 'sit', dur: 3.5, faceCam: true });
        } else if ((n.rest < 30 || night) && r < 0.6) {
          act('sit', rnd(4, 8));
        } else if (r < 0.42) go(randomSpot(), Math.random() < 0.2 * breed.energy);
        else if (r < 0.57) act(species === 'cat' || species === 'parrot' ? (Math.random() < 0.6 ? 'groom' : 'sit') : 'sit', rnd(3, 6));
        else if (r < 0.7) go(L.mode === 'ground' ? (ball.current ? ball.current.position.clone().setY(0).add(new THREE.Vector3(0.3, 0, 0.3)) : v(L.toy)) : v(L.toy), false, { action: 'sniff', dur: 2.5 });
        else if (r < 0.7 + 0.1 * mods.approach && now - b.lastApproach > 30) { b.lastApproach = now; go(v(L.front), false, { action: 'attention', dur: 3, faceCam: true }); }
        else if (r < 0.92 && now - b.lastVocal > 28 / mods.vocal) { b.lastVocal = now; sfx.play('voice', species); act('happy', 0.9, { faceCam: true }); }
        else idle(rnd(2, 4) * mods.idle);
      }
    }
    a.speed = speed;

    if (b.faceCam) turn(b, Math.atan2(camera.position.x - b.pos.x, camera.position.z - b.pos.z), 6, dt);
    else if (b.face !== null) turn(b, b.face, 8, dt);

    // Límites de seguridad del espacio de movimiento.
    if (L.mode === 'swim') b.pos.clamp(v(L.bounds.min), v(L.bounds.max));

    const g = group.current;
    g.position.copy(b.pos);
    petFocus.copy(b.pos);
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
        <Particles anim={anim} mode={species === 'dog' ? 'foam' : species === 'parrot' ? 'drops' : 'sparkle'} />
        {/* zona táctil generosa para dedos pequeños */}
        {species !== 'fish' && <mesh position={[0, 0.55, 0.1]}><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
      </group>
      <Messes species={species} />
      <mesh ref={marker} visible={false} rotation={L.mode === 'swim' ? [0, 0, 0] : [-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.22, 0.32, 28]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {L.mode === 'ground' && (
        <mesh ref={ball} position={[L.toy[0], 0.2, L.toy[2]]} castShadow onClick={(e) => { e.stopPropagation(); sfx.unlock(); useGame.getState().act('play'); }}>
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

function Messes({ species }: { species: string }) {
  const messes = useGame((s) => s.save.messes);
  const tidy = useGame((s) => s.tidy);
  const small = species === 'fish' ? 0.35 : species === 'parrot' ? 0.55 : species === 'cat' ? 0.7 : 1;
  return (
    <>
      {messes.filter((m) => m.pos).map((m) => (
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

function turn(b: Brain, desired: number, rate: number, dt: number) {
  const d = ((desired - b.heading + Math.PI * 3) % TAU) - Math.PI;
  b.heading += d * (1 - Math.exp(-rate * dt));
}
