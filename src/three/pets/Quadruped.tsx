// MODELO PROVISIONAL (procedural) de perro y gato, con proporciones "chibi":
// cabeza grande, ojos enormes con brillo, patas cortas y cuerpo redondeado.
// Sustituible por un GLB profesional: basta con que el componente respete `PetModelProps`
// y lea `anim.current.action` para elegir el clip de animación.

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { QuadLook } from '../../sim/catalog';
import { blink, damp, Mat, NameTag, shade, type PetModelProps } from '../common';

const PI = Math.PI;

/** Silueta de oreja de murciélago (triángulo de punta redonda), con relieve suave. */
const BAT = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(-0.15, 0);
  sh.lineTo(-0.07, 0.25);
  sh.quadraticCurveTo(0, 0.37, 0.07, 0.25);
  sh.lineTo(0.15, 0);
  sh.quadraticCurveTo(0, -0.05, -0.15, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -0.02);
  return g;
})();

function Ear({ type, side, c, inner }: { type: string; side: 1 | -1; c: string; inner: string }) {
  switch (type) {
    case 'floppy':
    case 'long': {
      // Orejas caídas grandes, separadas de la cabeza y en un tono más oscuro para que se distingan bien.
      const len = type === 'long' ? 1.9 : 1.45;
      return (
        <group position={[0.33 * side, 0.21, -0.01]} rotation={[0.1, 0, -0.55 * side]}>
          <mesh position={[0.04 * side, -0.15 * len, 0.02]} scale={[0.55, len, 1.15]} castShadow><sphereGeometry args={[0.15, 18, 14]} /><Mat c={c} /></mesh>
          <mesh position={[0.075 * side, -0.16 * len, 0.03]} scale={[0.3, len * 0.8, 0.9]}><sphereGeometry args={[0.13, 12, 10]} /><Mat c={inner} /></mesh>
        </group>
      );
    }
    case 'bat': {
      // Orejas de murciélago del bulldog francés: base ancha, punta redondeada, tiesas y abiertas hacia delante.
      return (
        <group position={[0.17 * side, 0.27, 0.0]} rotation={[0.06, -0.35 * side, -0.3 * side]}>
          <mesh geometry={BAT} castShadow><Mat c={c} /></mesh>
          <mesh geometry={BAT} position={[0, 0.035, 0.03]} scale={[0.62, 0.72, 0.6]}><Mat c="#F2B3AE" /></mesh>
        </group>
      );
    }
    case 'round':
      return (
        <group position={[0.22 * side, 0.27, 0]}>
          <mesh scale={[1, 1, 0.55]} castShadow><sphereGeometry args={[0.11, 14, 10]} /><Mat c={c} /></mesh>
          <mesh position={[0, -0.005, 0.035]} scale={[0.6, 0.6, 0.4]}><sphereGeometry args={[0.11, 10, 8]} /><Mat c={inner} /></mesh>
        </group>
      );
    default: { // pointy, big, tuft
      const big = type === 'big';
      const r = big ? 0.17 : 0.145, h = big ? 0.36 : 0.3;
      return (
        <group position={[(big ? 0.22 : 0.2) * side, 0.32, 0]} rotation={[-0.1, 0, (big ? -0.45 : -0.25) * side]}>
          <mesh castShadow scale={[1, 1, 0.6]}><coneGeometry args={[r, h, 14]} /><Mat c={c} /></mesh>
          <mesh position={[0, -0.02, 0.04]} scale={[0.62, 0.72, 0.4]}><coneGeometry args={[r, h, 10]} /><Mat c={inner} /></mesh>
          {type === 'tuft' && <mesh position={[0, h / 2 + 0.03, 0]}><coneGeometry args={[0.024, 0.1, 6]} /><Mat c={shade(c, 0.5)} /></mesh>}
        </group>
      );
    }
  }
}

function Tail({ type, c, tip }: { type: string; c: string; tip: string }) {
  switch (type) {
    case 'fluffy':
      return <mesh position={[0, 0.16, -0.14]} rotation={[-0.8, 0, 0]} scale={[0.8, 0.8, 2.3]} castShadow><sphereGeometry args={[0.12, 12, 10]} /><Mat c={c} /></mesh>;
    case 'curl':
      return <mesh position={[0, 0.17, -0.03]} rotation={[0, PI / 2, -0.5]} castShadow><torusGeometry args={[0.13, 0.065, 10, 18, PI * 1.45]} /><Mat c={c} /></mesh>;
    case 'pom':
      return (
        <group rotation={[-0.6, 0, 0]}>
          <mesh position={[0, 0.1, 0]}><capsuleGeometry args={[0.03, 0.16, 4, 8]} /><Mat c={c} /></mesh>
          <mesh position={[0, 0.26, 0]} castShadow><sphereGeometry args={[0.11, 12, 10]} /><Mat c={tip} /></mesh>
        </group>
      );
    case 'cat':
    case 'catfluffy': {
      const r = type === 'cat' ? 0.046 : 0.09;
      return (
        <group rotation={[-0.5, 0, 0]}>
          <mesh position={[0, 0.18, 0]} castShadow><capsuleGeometry args={[r, 0.3, 4, 10]} /><Mat c={c} /></mesh>
          <group position={[0, 0.36, 0]} rotation={[0.9, 0, 0]}>
            <mesh position={[0, 0.12, 0]} castShadow><capsuleGeometry args={[r * 0.95, 0.2, 4, 10]} /><Mat c={tip} /></mesh>
          </group>
        </group>
      );
    }
    case 'stub':
      return <mesh position={[0, 0.06, -0.02]} scale={[1, 0.8, 1]} castShadow><sphereGeometry args={[0.07, 10, 8]} /><Mat c={c} /></mesh>;
    default: { // long, thin
      const r = type === 'thin' ? 0.032 : 0.055;
      return (
        <group rotation={[-0.85, 0, 0]}>
          <mesh position={[0, 0.17, 0]} castShadow><capsuleGeometry args={[r, 0.28, 4, 8]} /><Mat c={c} /></mesh>
          <mesh position={[0, 0.34, 0]}><sphereGeometry args={[r * 1.15, 8, 8]} /><Mat c={tip} /></mesh>
        </group>
      );
    }
  }
}

export function Quadruped({ look: lk, anim, youth, name, tagColor, cat = false }: PetModelProps & { cat?: boolean }) {
  const look = lk as QuadLook;
  const root = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const tail = useRef<THREE.Group>(null!);
  const eyes = useRef<THREE.Group>(null!);
  const tongue = useRef<THREE.Mesh>(null!);
  const earL = useRef<THREE.Group>(null!);
  const earR = useRef<THREE.Group>(null!);
  const legs = [useRef<THREE.Group>(null!), useRef<THREE.Group>(null!), useRef<THREE.Group>(null!), useRef<THREE.Group>(null!)];
  const phase = useRef(0);

  /** 0 = cachorro, 1 = adulto: al madurar cambian las proporciones, no solo el tamaño. */
  const mat = 1 - youth;
  const L = 0.24 * look.legs * (1 + 0.32 * mat);
  const lng = look.long ?? 1, wd = look.wide ?? 1;
  /** Cuánto se alarga el cuerpo hacia delante y hacia atrás (salchicha). */
  const ext = 0.41 * (lng - 1);
  const bw = (cat ? 0.9 : 1.02) * wd;
  const limb = look.points ?? look.base;
  const earC = look.ears ?? shade(look.base, cat ? -0.3 : -0.62);
  const snoutC = look.points ?? look.second;
  const paw = look.points ? look.points : look.second;
  const headScale = 0.98 + 0.44 * youth;
  const snoutZ = 0.55 + look.snout * (0.5 + 0.45 * mat);
  const eyeK = 1 - 0.3 * mat;
  const earK = 1 + 0.2 * mat;
  const noseZ = 0.25 + 0.14 * snoutZ * 0.95;
  const eyeC = look.eye;
  const headY = L + 0.66;

  useFrame((state, dt) => {
    const a = anim.current;
    const t = state.clock.elapsedTime;
    const k = a.reduced ? 0.35 : 1;
    const act = a.action;
    const moving = a.speed > 0.05;
    phase.current += dt * (5 + a.speed * 5.5) * (moving ? 1 : 0);
    const ph = phase.current;
    const swing = moving ? Math.min(0.8, 0.4 + a.speed * 0.2) : 0;

    let bodyY = 0, bodyRx = 0, rootRx = 0, headRx = 0, headRy = Math.sin(t * 0.45) * 0.14 * k, headRz = Math.sin(t * 0.3) * 0.05, hY = 0;
    let special: null | 'scratch' | 'lick' | 'bow' | 'paw' = null;
    let rearFold = 0, splay = 0, peek = 0, wag = cat ? 0.25 : 0.5, wagSpeed = cat ? 1.6 : 5, jump = 0, shake = 0;
    let eyeOpen = blink(t, look.size);
    let ears = 0, tuck = 0, lift = 0; // lenguaje corporal: orejas (+1 atentas, −1 hacia atrás), cola entre las patas, pata levantada

    if (act === 'sit' || act === 'attention' || act === 'groom') { bodyRx = -0.42; rearFold = 1; }
    if (act === 'attention') { headRz = Math.sin(t * 1.6) * 0.34; wag = 0.9; wagSpeed = cat ? 4 : 17; headRy = 0; ears = 1; }
    if (act === 'groom') { headRx = 0.55; headRy = 0.7 + Math.sin(t * 6) * 0.08; }
    if (act === 'eat' || act === 'drink') { headRx = 0.7 + Math.sin(t * (act === 'eat' ? 11 : 7)) * 0.1 * k; hY = -0.12; bodyRx = 0.1; headRy = 0; wag = 0.6; }
    if (act === 'sniff') { headRx = 0.5; hY = -0.08; headRy = Math.sin(t * 5) * 0.28; wag = 0.7; wagSpeed = 8; }
    if (act === 'sleep') { bodyY = -L * 0.8; splay = 1; headRx = 0.3; hY = -0.14; headRz = 0.25; headRy = 0.3; wag = 0; eyeOpen = 0.08; }
    if (act === 'happy') { jump = Math.abs(Math.sin(t * 7.5)) * 0.2 * k; wag = 1.1; wagSpeed = cat ? 5 : 22; headRx = -0.15; ears = 1; } // emocionada: la cola va rapidísima
    if (act === 'wash') { shake = Math.sin(t * 22) * 0.05 * k; headRx = -0.1; eyeOpen = Math.min(eyeOpen, 0.45); }
    if (act === 'peek') { peek = 1; rootRx = -0.8; headRx = 0.5; headRy = Math.sin(t * 0.9) * 0.45; wag = 0.9; wagSpeed = cat ? 3 : 10; }
    if (act === 'no') { headRy = Math.sin(t * 10) * 0.55; headRz = 0; headRx = 0.08; eyeOpen = Math.min(eyeOpen, 0.45); wag = 0; ears = -1; tuck = 1; } // dice que no: orejas atrás y cola baja
    if (act === 'pee') { lift = 1; headRx = -0.1; wag = 0.2; }
    // Rascarse la oreja con la pata trasera, con cara de gusto.
    if (act === 'scratch') { special = 'scratch'; rearFold = 1; bodyRx = -0.35; headRz = 0.45; headRy = -0.35; headRx = 0.1; eyeOpen = Math.min(eyeOpen, 0.25); wag = 0.2; ears = 0.2; }
    // Lamerse la pata (muy de gato).
    if (act === 'lick') { special = 'lick'; rearFold = 1; bodyRx = -0.45; headRx = 0.62 + Math.sin(t * 9) * 0.08; headRy = 0.3; hY = -0.06; eyeOpen = Math.min(eyeOpen, 0.3); wag = cat ? 0.3 : 0.4; }
    // Estirarse / reverencia de juego: patas delanteras estiradas y el culete arriba.
    if (act === 'bow') { special = 'bow'; bodyRx = 0.38; bodyY = -0.06; headRx = -0.25; hY = -0.12; wag = 1; wagSpeed = cat ? 3 : 18; ears = 1; }
    // Rascar la puerta: de pie sobre las patas traseras y las delanteras arañando.
    if (act === 'paw') { special = 'paw'; peek = 1; rootRx = -0.85; headRx = 0.35; headRy = Math.sin(t * 1.3) * 0.25; wag = 1; wagSpeed = 16; ears = 0.8; }
    // Morder un mueble: cabeza abajo sacudiendo de lado a lado.
    if (act === 'chew') { headRx = 0.6; hY = -0.12; headRy = Math.sin(t * 14) * 0.35; headRz = Math.sin(t * 7) * 0.12; wag = 0.9; wagSpeed = 12; ears = -0.3; bodyRx = 0.08; }
    if (act === 'wash') ears = -0.6;
    if (act === 'peek' || act === 'sniff') ears = Math.max(ears, 0.6);
    if (a.grumpy) { ears = -1; tuck = 0.6; eyeOpen = Math.min(eyeOpen, 0.55); wag = cat ? 0.35 : 0.05; wagSpeed = cat ? 7 : 3; headRx += 0.12; }
    if (a.petted > 0.05) { headRz += Math.sin(t * 3) * 0.12 * a.petted; headRx += -0.12 * a.petted; wag = Math.max(wag, 0.9); wagSpeed = cat ? 3 : 18; ears = Math.max(ears, 0.4); eyeOpen = Math.min(eyeOpen, 1 - 0.8 * a.petted); }
    if (a.weak > 0.3) { headRx += 0.18 * a.weak; wag *= 1 - 0.7 * a.weak; ears = Math.min(ears, -0.7 * a.weak); tuck = Math.max(tuck, 0.5 * a.weak); }

    const sm = 9;
    root.current.position.y = damp(root.current.position.y, bodyY + jump + (moving ? Math.abs(Math.sin(ph)) * 0.04 : 0), sm, dt);
    root.current.rotation.z = shake;
    root.current.rotation.x = damp(root.current.rotation.x, rootRx, 7, dt);
    body.current.rotation.x = damp(body.current.rotation.x, bodyRx, sm, dt);
    body.current.scale.y = 1 + (act === 'sleep' ? Math.sin(t * 1.6) * 0.03 : Math.sin(t * 2.6) * 0.01);
    head.current.rotation.x = damp(head.current.rotation.x, headRx, sm, dt);
    head.current.rotation.y = damp(head.current.rotation.y, headRy, act === 'no' ? 30 : 6, dt);
    head.current.rotation.z = damp(head.current.rotation.z, headRz, 7, dt);
    head.current.position.y = damp(head.current.position.y, headY + hY, sm, dt);
    tail.current.rotation.y = Math.sin(t * wagSpeed) * wag * k;
    tail.current.rotation.x = damp(tail.current.rotation.x, act === 'sleep' ? 1.2 : tuck ? 1.3 * tuck : rearFold ? 0.6 : 0, 6, dt);
    // Orejas: atentas se yerguen y se adelantan; a disgusto o con miedo se pegan hacia atrás.
    const earRx = ears > 0 ? 0.16 * ears : 0.6 * ears, earRz = ears < 0 ? 0.32 * -ears : -0.06 * ears;
    earL.current.rotation.x = damp(earL.current.rotation.x, earRx + (moving ? Math.sin(ph * 2) * 0.05 : 0), 10, dt);
    earR.current.rotation.x = earL.current.rotation.x;
    earL.current.rotation.z = damp(earL.current.rotation.z, -earRz, 10, dt);
    earR.current.rotation.z = -earL.current.rotation.z;
    eyes.current.scale.y = damp(eyes.current.scale.y, eyeOpen, 30, dt);
    if (tongue.current) tongue.current.visible = !cat && (act === 'happy' || act === 'attention' || act === 'peek' || a.petted > 0.3);

    // Patas: 0 del-izq, 1 del-der, 2 tras-izq, 3 tras-der. Trote en diagonales.
    legs.forEach((leg, i) => {
      const front = i < 2;
      const diag = i === 0 || i === 3 ? 0 : PI;
      let rx = Math.sin(ph + diag) * swing;
      if (splay) rx = front ? -1.35 : 1.35;
      else if (special === 'paw') rx = front ? -1.0 + Math.sin(t * 13 + i * PI) * 0.45 : 0.8;
      else if (peek) rx = front ? -0.9 + Math.sin(t * (cat ? 9 : 2.5) + i * PI) * (cat ? 0.35 : 0.12) : 0.8;
      else if (special === 'scratch') rx = i === 3 ? -2.0 + Math.sin(t * 26) * 0.4 : !front ? -1.25 : 0.32;
      else if (special === 'lick') rx = i === 0 ? -1.55 + Math.sin(t * 9) * 0.1 : !front ? -1.25 : 0.32;
      else if (special === 'bow') rx = front ? -1.25 : 0.15;
      else if (rearFold && !front) rx = -1.25;
      else if (rearFold && front) rx = 0.32;
      leg.current.rotation.x = damp(leg.current.rotation.x, rx, moving ? 25 : 9, dt);
      leg.current.rotation.z = damp(leg.current.rotation.z, lift && i === 3 ? -1.0 : special === 'scratch' && i === 3 ? -0.5 : 0, 9, dt); // levanta la pata
    });
  });

  const legPos: [number, number][] = [[0.17 * bw, 0.2 + ext * 0.85], [-0.17 * bw, 0.2 + ext * 0.85], [0.17 * bw, -0.22 - ext * 0.85], [-0.17 * bw, -0.22 - ext * 0.85]];
  const Eye = ({ s }: { s: 1 | -1 }) => (
    <group position={[0.155 * s, 0.02 + 0.02 * mat, 0.262]} rotation={[0, 0.18 * s, 0]} scale={eyeK}>
      {eyeC ? (
        <>
          <mesh scale={[1, 1.12, 0.5]}><sphereGeometry args={[0.092, 18, 14]} /><Mat c={eyeC} rough={0.25} /></mesh>
          <mesh position={[0, 0, 0.022]} scale={[cat ? 0.55 : 0.82, 1.05, 0.4]}><sphereGeometry args={[0.07, 14, 12]} /><Mat c="#241C1A" rough={0.2} /></mesh>
        </>
      ) : (
        <mesh scale={[1, 1.14, 0.52]}><sphereGeometry args={[0.088, 18, 14]} /><Mat c="#241C1A" rough={0.2} /></mesh>
      )}
      {/* dos brillos: el secreto de una mirada tierna */}
      <mesh position={[0.03, 0.04, 0.045]}><sphereGeometry args={[0.03, 10, 8]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
      <mesh position={[-0.028, -0.032, 0.047]}><sphereGeometry args={[0.014, 8, 6]} /><meshBasicMaterial color="#FFFFFF" /></mesh>
    </group>
  );

  return (
    <group ref={root}>
      <group ref={body} position={[0, L + 0.27, -0.02]}>
        <mesh scale={[bw, 0.96, 1.2 * lng * (1 + 0.12 * mat)]} castShadow><sphereGeometry args={[0.34, 24, 18]} /><Mat c={look.base} /></mesh>
        <mesh position={[0, -0.07, 0.17 + ext]} scale={[bw * 0.86, 0.82, 0.9]}><sphereGeometry args={[0.28, 18, 14]} /><Mat c={look.second} /></mesh>
        {look.mask && <mesh position={[0, 0.075, -0.03]} scale={[bw * 0.97, 0.82, 1.14 * lng]}><sphereGeometry args={[0.345, 20, 14]} /><Mat c={look.mask} /></mesh>}
        {look.stripes && [-0.2, -0.05, 0.1].map((z0) => {
          const z = z0 * lng;
          const r = 0.342 * Math.sqrt(1 - (z / (0.41 * lng)) ** 2);
          return <mesh key={z} position={[0, 0.012, z]} scale={[bw, 0.96, 1]}><torusGeometry args={[r, 0.022, 6, 22, PI]} /><Mat c={look.stripes!} /></mesh>;
        })}
        {look.fluff && !cat && <mesh position={[0, 0.02, 0.14]} scale={[1.08, 1, 0.9]} castShadow><sphereGeometry args={[0.33, 16, 12]} /><Mat c={look.second} /></mesh>}
        <group ref={tail} position={[0, 0.1, -0.37 - ext]}><Tail type={look.tail} c={limb} tip={look.tail === 'long' && look.mask ? look.second : limb} /></group>
      </group>

      {legPos.map(([x, z], i) => (
        <group key={i} ref={legs[i]} position={[x, L + 0.08, z]}>
          <mesh position={[0, -L / 2, 0]} castShadow><capsuleGeometry args={[cat ? 0.078 : 0.095, Math.max(0.02, L - 0.1), 4, 10]} /><Mat c={limb} /></mesh>
          <mesh position={[0, -L - 0.025, 0.035]} scale={[1.05, 0.62, 1.3]} castShadow><sphereGeometry args={[cat ? 0.092 : 0.108, 12, 10]} /><Mat c={paw} /></mesh>
          {look.fluff && !cat && <mesh position={[0, -L + 0.08, 0]}><sphereGeometry args={[0.125, 10, 8]} /><Mat c={look.second} /></mesh>}
        </group>
      ))}

      <group ref={head} position={[0, headY, 0.3 + ext]} scale={[headScale * Math.sqrt(wd), headScale, headScale]}>
        <mesh scale={[1.08, 0.96, 0.98]} castShadow><sphereGeometry args={[0.33, 28, 22]} /><Mat c={look.base} /></mesh>
        {look.mask && <mesh position={[0, 0.09, -0.03]} scale={[1.09, 0.75, 0.97]}><sphereGeometry args={[0.33, 20, 14]} /><Mat c={look.mask} /></mesh>}
        {look.mask && <mesh position={[0, 0.04, 0.2]} scale={[0.4, 0.9, 0.6]}><sphereGeometry args={[0.3, 14, 12]} /><Mat c={look.base} /></mesh>}
        {look.fluff && cat && <mesh position={[0, -0.08, -0.02]} scale={[1.32, 0.95, 0.75]}><sphereGeometry args={[0.33, 18, 14]} /><Mat c={look.second} /></mesh>}
        {look.fluff && !cat && <mesh position={[0, 0.27, 0]} castShadow><sphereGeometry args={[0.2, 14, 12]} /><Mat c={look.second} /></mesh>}
        {/* hocico pequeño, nariz y sonrisa */}
        <mesh position={[0, look.jowls ? -0.13 : -0.105, 0.25]} scale={[cat ? 1.0 : look.jowls ? 1.38 : 1.15, look.jowls ? 0.85 : 0.78, snoutZ]}><sphereGeometry args={[0.14, 18, 14]} /><Mat c={snoutC} /></mesh>
        {look.jowls && [1, -1].map((s) => <mesh key={s} position={[0.1 * s, -0.17, 0.27]} scale={[0.75, 0.85, 0.7]}><sphereGeometry args={[0.085, 12, 10]} /><Mat c={snoutC} /></mesh>)}
        {look.jowls && <mesh position={[0, 0.16, 0.24]} rotation={[0.4, 0, 0]} scale={[1.6, 0.25, 0.4]}><torusGeometry args={[0.07, 0.012, 6, 14, Math.PI]} /><Mat c={shade(look.base, -0.25)} /></mesh>}
        <mesh position={[0, -0.065, noseZ]} scale={[1.3, 0.85, 0.8]}><sphereGeometry args={[cat ? 0.03 : 0.045, 12, 10]} /><Mat c={cat ? '#E98C99' : '#3A2E2B'} rough={0.3} /></mesh>
        {[1, -1].map((s) => (
          <mesh key={s} position={[0.032 * s, -0.118, noseZ - 0.012]} rotation={[0.25, 0, PI]}><torusGeometry args={[0.032, 0.008, 6, 12, PI]} /><Mat c="#3A2E2B" /></mesh>
        ))}
        <mesh ref={tongue} visible={false} position={[0, -0.17, noseZ - 0.05]} rotation={[0.5, 0, 0]} scale={[1, 0.35, 1.5]}><sphereGeometry args={[0.045, 10, 8]} /><Mat c="#F08A9B" /></mesh>
        {cat && [1, -1].map((s) => [0.07, -0.07].map((r) => (
          <mesh key={`${s}${r}`} position={[0.21 * s, -0.1, 0.25]} rotation={[0, 0, PI / 2 + r * s]}><cylinderGeometry args={[0.004, 0.004, 0.24, 4]} /><Mat c="#FFFFFF" /></mesh>
        )))}
        <group ref={eyes}><Eye s={1} /><Eye s={-1} /></group>
        {[1, -1].map((s) => (
          <mesh key={s} position={[0.235 * s, -0.09, 0.2]} scale={[1, 0.65, 0.4]}><sphereGeometry args={[0.07, 12, 8]} /><meshStandardMaterial color="#F7A1A6" transparent opacity={0.2 + 0.5 * youth} roughness={1} /></mesh>
        ))}
        <group ref={earL} scale={earK}><Ear type={look.ear === 'mixed' ? 'floppy' : look.ear} side={1} c={earC} inner={look.ear === 'floppy' || look.ear === 'long' || look.ear === 'mixed' ? shade(earC, -0.35) : '#F5B9B4'} /></group>
        <group ref={earR} scale={earK}><Ear type={look.ear === 'mixed' ? 'pointy' : look.ear} side={-1} c={earC} inner="#F5B9B4" /></group>
      </group>

      {/* collar e identificación */}
      {name !== undefined && (
        <group>
          {/* Collar ancho que rodea el cuello por fuera del pelo, con hebilla y la placa colgando de él */}
          <group position={[0, L + 0.375 - 0.02 * mat, 0.135 + ext - 0.03 * mat]} rotation={[Math.PI / 2 + 0.55, 0, 0]} scale={1 - 0.2 * mat}>
            <mesh scale={[bw * 1.02, 1, 1.7]} castShadow><torusGeometry args={[0.35, 0.045, 10, 32]} /><Mat c={tagColor!} rough={0.45} /></mesh>
            <mesh position={[0, 0.37, 0]} scale={[1, 0.6, 1.6]}><boxGeometry args={[0.11, 0.06, 0.07]} /><Mat c="#E9D9A6" rough={0.3} metalness={0.5} /></mesh>
          </group>
          <mesh position={[0, L + 0.14, (cat ? 0.47 : 0.5) + ext]}><torusGeometry args={[0.035, 0.01, 6, 12]} /><Mat c="#E9D9A6" rough={0.3} metalness={0.5} /></mesh>
          <NameTag name={name} shape={cat ? 'fish' : 'bone'} color={tagColor!} width={0.36} position={[0, L + 0.04, (cat ? 0.5 : 0.53) + ext]} rotation={[-0.15, 0, 0]} />
        </group>
      )}
    </group>
  );
}
