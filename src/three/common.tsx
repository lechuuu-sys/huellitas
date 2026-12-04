import * as THREE from 'three';
import { useEffect, useMemo } from 'react';
import type { Species } from '../sim/types';

/** Acciones que saben representar los modelos. El cerebro (PetActor) decide cuál toca. */
export type AnimAction =
  | 'idle' | 'walk' | 'fly' | 'eat' | 'drink' | 'sleep' | 'wash' | 'happy' | 'attention' | 'sit' | 'sniff' | 'groom' | 'peek' | 'no' | 'pee'
  | 'hide' | 'chew' | 'paw' | 'scratch' | 'lick' | 'bow' | 'knock';

/** Golpecitos del pez contra el cristal: tres toques seguidos y una pausa (ciclo de 1,8 s).
 *  Devuelve cuánto avanza el morro (0…1) y el número de toque en curso, para sincronizar el sonido. */
export function knockPulse(t: number): { push: number; hit: number } {
  const c = t % 1.8;
  const hit = Math.floor(c / 0.32);
  if (hit > 2) return { push: 0, hit: -1 };
  const u = (c % 0.32) / 0.32;
  return { push: u < 0.35 ? Math.sin((u / 0.35) * Math.PI * 0.5) : Math.max(0, 1 - (u - 0.35) / 0.5), hit: Math.floor(t / 1.8) * 3 + hit };
}

/** Estado de animación compartido entre el cerebro y el modelo (mutable, sin re-render). */
export interface Anim {
  action: AnimAction;
  speed: number;     // velocidad de desplazamiento actual (u/s)
  petted: number;    // 1 → recién acariciada; decae a 0
  weak: number;      // 0..1 malestar (salud baja): movimientos más lentos
  reduced: boolean;  // modo de movimiento reducido
  grumpy: boolean;   // a disgusto (p. ej. un gato de paseo): orejas atrás, ojos entornados, cola baja
}
/** Posición actual de la mascota: la cámara la sigue suavemente para que sea siempre el centro. */
export const petFocus = new THREE.Vector3();

/** Posición de la mascota en pantalla (px), para las herramientas de baño que se arrastran sobre ella. */
export const petScreen = { x: 0, y: 0, r: 80 };
/** Estado visual del baño por gestos (lo escribe la interfaz, lo lee la escena). */
export const groomFx = { active: false, foam: 0, wet: 0, tool: null as null | 'soap' | 'hose' | 'dryer', rubbing: false };

/** Captura de la escena para el álbum (la registra la escena, la usa la interfaz). */
export const photo: { take: null | (() => string | null) } = { take: null };

/** Estado visual de la casa que controla la mascota: plato en la boca, armario entreabierto. */
export const roomFx = { bowlCarried: false, wardrobe: 0 };
if (__DEBUG__) (window as any).__roomFx = roomFx;

// ───────────── Hora visual ─────────────
// Cada vez que se abre la app empieza de día en casa (mediodía) y el reloj visual avanza con el
// tiempo real de la sesión. El horario nocturno de la simulación solo cuenta con la app cerrada.
const sessionStart = Date.now();
/** Permite al panel de pruebas forzar la hora visual (null = reloj de sesión). */
export const timeOverride: { hour: number | null } = { hour: null };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 1 = pleno día, 0 = noche cerrada. */
export function daylight(): number {
  const h = timeOverride.hour ?? (12 + (Date.now() - sessionStart) / 3_600_000) % 24;
  return smooth(6, 8.5, h) * (1 - smooth(18.5, 21, h));
}

export const newAnim = (): Anim => ({ action: 'idle', speed: 0, petted: 0, weak: 0, reduced: false, grumpy: false });

export interface PetModelProps {
  look: any;
  anim: React.RefObject<Anim>;
  /** 1 = cría, 0 = adulta. Las crías tienen la cabeza proporcionalmente mayor. */
  youth: number;
  name?: string;
  tagColor?: string;
}

/** Material suave tipo "juguete". */
export function Mat({ c, rough = 0.82, ...rest }: { c: string; rough?: number } & Record<string, any>) {
  return <meshStandardMaterial color={c} roughness={rough} metalness={0} {...rest} />;
}

export const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  return '#' + (k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new THREE.Color('#ffffff'), k)).getHexString();
};

export const damp = THREE.MathUtils.damp;

/** Parpadeo: devuelve la escala vertical del ojo para el tiempo t. */
export function blink(t: number, seed = 0): number {
  const p = (t + seed) % 3.7;
  return p < 0.13 ? 0.1 : 1;
}

// ───────────── Identificación con el nombre (textura generada en canvas, sin fuentes externas) ─────────────

export type TagShape = 'bone' | 'fish' | 'seed' | 'sticker';
export const TAG_SHAPE: Record<Species, TagShape> = { dog: 'bone', cat: 'fish', parrot: 'seed', fish: 'sticker' };
const FONT = '"Arial Rounded MT Bold","Varela Round","Nunito","Baloo 2",ui-rounded,system-ui,sans-serif';

export function drawTag(name: string, shape: TagShape, color: string): HTMLCanvasElement {
  const W = 512, H = 256;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const dark = shade(color, -0.35);
  g.fillStyle = color; g.strokeStyle = dark; g.lineWidth = 10; g.lineJoin = 'round';
  let maxW = 300;
  const path = new Path2D();
  if (shape === 'bone') {
    for (const [x, y] of [[92, 84], [92, 172], [420, 84], [420, 172]]) { path.moveTo(x + 52, y); path.arc(x, y, 52, 0, Math.PI * 2); }
    path.rect(92, 78, 328, 100);
    maxW = 300;
  } else if (shape === 'fish') {
    path.ellipse(220, 128, 190, 96, 0, 0, Math.PI * 2);
    path.moveTo(380, 128); path.lineTo(496, 44); path.lineTo(470, 128); path.lineTo(496, 212); path.closePath();
    maxW = 280;
  } else if (shape === 'seed') {
    path.moveTo(30, 128);
    path.bezierCurveTo(120, 10, 380, 10, 490, 128);
    path.bezierCurveTo(380, 246, 120, 246, 30, 128);
    maxW = 300;
  } else {
    path.roundRect(16, 36, 480, 184, 60);
    maxW = 320;
  }
  g.fill(path); g.stroke(path);
  if (shape === 'bone' || shape === 'fish') { g.fillStyle = color; g.fill(path); } // tapa trazos interiores
  if (shape === 'fish') { g.fillStyle = dark; g.beginPath(); g.arc(70, 104, 12, 0, Math.PI * 2); g.fill(); }
  if (shape === 'seed') {
    g.strokeStyle = shade(color, 0.35); g.lineWidth = 6;
    for (const dy of [-50, 50]) { g.beginPath(); g.moveTo(70, 128 + dy * 0.5); g.quadraticCurveTo(256, 128 + dy * 1.7, 442, 128 + dy * 0.5); g.stroke(); }
  }
  if (shape === 'sticker') {
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.setLineDash([2, 18]); g.lineCap = 'round';
    const inner = new Path2D(); inner.roundRect(36, 56, 440, 144, 44); g.stroke(inner); g.setLineDash([]);
  }
  // Texto: se reduce el cuerpo hasta que el nombre cabe.
  const lum = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).l;
  g.fillStyle = lum > 0.62 ? '#4A3B32' : '#FFFFFF';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 104;
  do { g.font = `bold ${size}px ${FONT}`; size -= 4; } while (g.measureText(name).width > maxW && size > 26);
  g.fillText(name, shape === 'fish' ? 226 : 256, 134);
  return cv;
}

export function useTagTexture(name: string, shape: TagShape, color: string) {
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(drawTag(name || '…', shape, color));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [name, shape, color]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Placa plana con la identificación (hueso, pez, pipa o pegatina). */
export function NameTag({ name, shape, color, width = 0.36, ...rest }: { name: string; shape: TagShape; color: string; width?: number } & Record<string, any>) {
  const tex = useTagTexture(name, shape, color);
  return (
    <mesh {...rest}>
      <planeGeometry args={[width, width / 2]} />
      <meshStandardMaterial map={tex} transparent alphaTest={0.4} side={THREE.DoubleSide} roughness={0.6} />
    </mesh>
  );
}
