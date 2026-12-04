// Estancia única tipo diorama, adaptada a la especie. Decorado procedural provisional:
// cada mueble es un componente aislado para poder sustituirlo por un GLB.

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Species } from '../sim/types';
import { useGame } from '../store/gameStore';
import { groomFx, Mat, NameTag, roomFx, shade } from './common';
import { equippedValue } from '../sim/shop';
import { LAYOUT, TANK, TUB, type V3 } from './layout';

const WOOD = '#B98A5E';
const WOOD_D = '#8C6642';

/** Textura de tarima generada en canvas: lamas con tonos distintos, juntas y veta. Sin imágenes externas. */
function useWoodTexture(base: string) {
  return useMemo(() => {
    const S = 1024, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d')!;
    const c0 = new THREE.Color(base);
    const rows = 9, h = S / rows;
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let r = 0; r < rows; r++) {
      let x = -rand() * 300;
      while (x < S) {
        const w = 260 + rand() * 260;
        const tone = c0.clone().offsetHSL((rand() - 0.5) * 0.015, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.09);
        g.fillStyle = '#' + tone.getHexString();
        g.fillRect(x, r * h, w, h);
        // veta
        g.strokeStyle = 'rgba(70,45,20,0.10)'; g.lineWidth = 1.5;
        for (let i = 0; i < 7; i++) {
          const y = r * h + 8 + rand() * (h - 16);
          g.beginPath(); g.moveTo(x, y);
          g.bezierCurveTo(x + w * 0.3, y + (rand() - 0.5) * 12, x + w * 0.7, y + (rand() - 0.5) * 12, x + w, y + (rand() - 0.5) * 6);
          g.stroke();
        }
        if (rand() < 0.3) { // nudo
          const kx = x + 30 + rand() * (w - 60), ky = r * h + h * (0.3 + rand() * 0.4);
          g.strokeStyle = 'rgba(70,45,20,0.22)';
          for (let k = 1; k <= 3; k++) { g.beginPath(); g.ellipse(kx, ky, 5 * k, 2.5 * k, 0, 0, Math.PI * 2); g.stroke(); }
        }
        g.fillStyle = 'rgba(60,38,18,0.38)'; g.fillRect(x + w - 2, r * h, 3, h); // junta entre lamas
        x += w;
      }
      g.fillStyle = 'rgba(60,38,18,0.42)'; g.fillRect(0, r * h, S, 3);
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, r * h + 3, S, 2);
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.rotation = Math.PI / 2; t.center.set(0.5, 0.5);
    return t;
  }, [base]);
}

/** Azulejos generados en canvas para el cuarto de baño (suelo y paredes). */
function useTileTexture(base: string, line: string, n: number, rep: [number, number]) {
  return useMemo(() => {
    const S = 512, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d')!;
    const c0 = new THREE.Color(base);
    const step = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = '#' + c0.clone().offsetHSL(0, 0, ((i * 7 + j * 3) % 5 - 2) * 0.008).getHexString();
      g.fillRect(i * step, j * step, step, step);
    }
    g.strokeStyle = line; g.lineWidth = 4;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, S); g.stroke(); g.beginPath(); g.moveTo(0, i * step); g.lineTo(S, i * step); g.stroke(); }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8;
    return t;
  }, [base, line, n, rep[0], rep[1]]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Shell({ wall, floor, rug, showRug, onFloor, rugAt = [0, 0.02, 0.5], bath = false }: { wall: string; floor: string; rug: string; showRug: boolean; onFloor?: (p: THREE.Vector3) => void; rugAt?: V3; bath?: boolean }) {
  const woodTex = useWoodTexture(floor);
  const floorTiles = useTileTexture('#E7EEF2', '#C3CED6', 4, [4, 4]);
  const wallTiles = useTileTexture('#FAFBFA', '#DCE3E6', 6, [6, 3.5]);
  const wood = bath ? floorTiles : woodTex;
  if (bath) wall = '#FBFCFB';
  return (
    <group>
      <mesh position={[0, -0.2, 0]} receiveShadow onClick={(e) => { if (onFloor && e.delta <= 8 && e.point.y > -0.05) { e.stopPropagation(); onFloor(e.point); } }}><boxGeometry args={[8.3, 0.4, 8.3]} /><Mat c={shade(floor, -0.25)} /></mesh>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={(e) => { if (onFloor && e.delta <= 8) { e.stopPropagation(); onFloor(e.point); } }}>
        <planeGeometry args={[8.04, 8.04]} /><meshStandardMaterial map={wood} roughness={0.7} />
      </mesh>
      <mesh position={[0, 2.1, -4.13]} receiveShadow><boxGeometry args={[8.3, 4.6, 0.26]} />{bath ? <meshStandardMaterial map={wallTiles} roughness={0.35} /> : <Mat c={wall} rough={0.95} />}</mesh>
      <mesh position={[-4.13, 2.1, 0]} receiveShadow><boxGeometry args={[0.26, 4.6, 8.3]} />{bath ? <meshStandardMaterial map={wallTiles} color="#F1F4F3" roughness={0.35} /> : <Mat c={shade(wall, -0.06)} rough={0.95} />}</mesh>
      <mesh position={[0, 0.16, -3.97]}><boxGeometry args={[8, 0.32, 0.08]} /><Mat c="#FBF5E6" /></mesh>
      <mesh position={[-3.97, 0.16, 0]}><boxGeometry args={[0.08, 0.32, 8]} /><Mat c="#FBF5E6" /></mesh>
      {/* zócalo decorativo a media altura */}
      <mesh position={[0, 1.15, -3.985]}><boxGeometry args={[8, 0.07, 0.04]} /><Mat c={shade(wall, -0.16)} /></mesh>
      <mesh position={[-3.985, 1.15, 0]}><boxGeometry args={[0.04, 0.07, 8]} /><Mat c={shade(wall, -0.2)} /></mesh>
      {showRug && (
        <group position={rugAt} onClick={(e) => { if (onFloor && e.delta <= 8) { e.stopPropagation(); onFloor(e.point); } }}>
          <mesh receiveShadow><cylinderGeometry args={[1.9, 1.9, 0.04, 40]} /><Mat c={rug} rough={1} /></mesh>
          <mesh position={[0, 0.006, 0]}><cylinderGeometry args={[1.45, 1.45, 0.04, 40]} /><Mat c={shade(rug, 0.3)} rough={1} /></mesh>
          <mesh position={[0, 0.012, 0]}><cylinderGeometry args={[0.9, 0.9, 0.04, 32]} /><Mat c={rug} rough={1} /></mesh>
        </group>
      )}
    </group>
  );
}

function Window({ position, rotation, sky, closed, onCurtain, onGlass }: { position: V3; rotation?: V3; sky: React.RefObject<THREE.MeshBasicMaterial | null>; closed: boolean; onCurtain: (e: any) => void; onGlass?: (e: any) => void }) {
  const L = useRef<THREE.Mesh>(null!);
  const R = useRef<THREE.Mesh>(null!);
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-6 * dt);
    for (const [m, s] of [[L.current, -1], [R.current, 1]] as const) {
      m.scale.x += ((closed ? 3.15 : 1) - m.scale.x) * k;      // la tela se extiende hasta el centro
      m.position.x += ((closed ? 0.6 : 1.22) * s - m.position.x) * k;
    }
  });
  return (
    <group position={position} rotation={rotation}>
      <group onClick={onGlass}>
        <mesh><boxGeometry args={[2.3, 1.9, 0.1]} /><Mat c="#FBF5E6" /></mesh>
        <mesh position={[0, 0, 0.055]}><planeGeometry args={[2.0, 1.6]} /><meshBasicMaterial ref={sky} color="#A9D3EA" /></mesh>
        <mesh position={[0, 0, 0.07]}><boxGeometry args={[0.07, 1.6, 0.04]} /><Mat c="#FBF5E6" /></mesh>
        <mesh position={[0, 0, 0.07]}><boxGeometry args={[2.0, 0.07, 0.04]} /><Mat c="#FBF5E6" /></mesh>
        <mesh position={[0, -1.02, 0.16]}><boxGeometry args={[2.5, 0.1, 0.36]} /><Mat c="#FBF5E6" /></mesh>
      </group>
      <group onClick={onCurtain}>
        <mesh ref={L} position={[-1.22, 0.05, 0.13]} scale={[1, 1, 0.5]} castShadow><capsuleGeometry args={[0.2, 1.7, 6, 12]} /><Mat c="#D98E6A" rough={1} /></mesh>
        <mesh ref={R} position={[1.22, 0.05, 0.13]} scale={[1, 1, 0.5]} castShadow><capsuleGeometry args={[0.2, 1.7, 6, 12]} /><Mat c="#D98E6A" rough={1} /></mesh>
        <mesh position={[0, 1.05, 0.14]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.035, 0.035, 2.9, 8]} /><Mat c={WOOD_D} /></mesh>
      </group>
    </group>
  );
}

function Plant({ position, s = 1 }: { position: V3; s?: number }) {
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.22, 0]} castShadow><cylinderGeometry args={[0.26, 0.19, 0.44, 14]} /><Mat c="#D98E6A" /></mesh>
      {[[0, 0.75, 0, 0.36], [0.2, 0.6, 0.08, 0.26], [-0.2, 0.62, -0.05, 0.27], [0.03, 0.98, -0.04, 0.24]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow><sphereGeometry args={[r, 12, 10]} /><Mat c={i % 2 ? '#8FB07A' : '#7FA36C'} rough={1} /></mesh>
      ))}
    </group>
  );
}

function Lamp({ position, light, on }: { position: V3; light: React.RefObject<THREE.PointLight | null>; on: boolean }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.28, 0.3, 0.08, 16]} /><Mat c={WOOD_D} /></mesh>
      <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.03, 0.03, 1.9, 8]} /><Mat c={WOOD_D} /></mesh>
      <mesh position={[0, 2.05, 0]} castShadow><cylinderGeometry args={[0.24, 0.42, 0.5, 18, 1, true]} /><meshStandardMaterial color={on ? '#FBE8B8' : '#CFC3A6'} emissive="#F7C873" emissiveIntensity={on ? 0.9 : 0} side={THREE.DoubleSide} roughness={0.9} /></mesh>
      {on && <mesh position={[0, 1.95, 0]}><sphereGeometry args={[0.1, 10, 8]} /><meshBasicMaterial color="#FFF3C4" /></mesh>}
      <pointLight ref={light} position={[0, 1.9, 0]} color="#FFC982" intensity={0} distance={11} decay={1.6} />
      {/* zona táctil generosa */}
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.5, 0.5, 2.4, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}

/** Plato extra con el premio o el menú servido. La mascota va hasta él y se lo come. */
/** Cuenco que la mascota puede coger con la boca: mientras lo lleva, no está en su sitio. */
function Carryable({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  useFrame(() => { g.current.visible = !roomFx.bowlCarried; });
  return <group ref={g}>{children}</group>;
}

function Plate({ position, served }: { position: V3; served: string | null }) {
  const M = (c: string, r = 0.8) => <meshStandardMaterial color={c} roughness={r} />;
  return (
    <group position={position} scale={1.3}>
      <mesh position={[0, 0.02, 0]} receiveShadow castShadow><cylinderGeometry args={[0.34, 0.26, 0.04, 24]} />{M('#FBF5E6', 0.4)}</mesh>
      <mesh position={[0, 0.042, 0]}><cylinderGeometry args={[0.24, 0.24, 0.006, 24]} />{M('#EFE6D2', 0.4)}</mesh>
      <group position={[0, 0.05, 0]}>
        {served === 'cookie' && [[-0.08, 0, 0.02], [0.09, 0.03, -0.03], [0, 0.05, 0.08]].map(([x, y, z], i) => (
          <group key={i} position={[x, y + 0.02, z]} rotation={[0.2 * i, i, 0]}>
            <mesh castShadow><cylinderGeometry args={[0.1, 0.1, 0.03, 14]} />{M('#D9A662')}</mesh>
            {[[0.04, 0.03], [-0.04, -0.02], [0, -0.05]].map(([a, b]) => <mesh key={a} position={[a, 0.017, b]}><sphereGeometry args={[0.015, 6, 6]} />{M('#5B3B25')}</mesh>)}
          </group>
        ))}
        {served === 'bone' && (
          <group position={[0, 0.05, 0]} rotation={[0, 0.5, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.035, 0.035, 0.3, 8]} />{M('#F3EBD8')}</mesh>
            {[[-0.16, 0.035], [-0.16, -0.035], [0.16, 0.035], [0.16, -0.035]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, 0, z]} castShadow><sphereGeometry args={[0.055, 10, 8]} />{M('#F3EBD8')}</mesh>)}
          </group>
        )}
        {served === 'fish' && [-0.07, 0.08].map((x, i) => (
          <group key={x} position={[x, 0.03, i * 0.08 - 0.04]} rotation={[0, 0.6 + i, 0]}>
            <mesh scale={[1.6, 0.6, 0.8]} castShadow><sphereGeometry args={[0.06, 10, 8]} />{M('#9DB6C9', 0.4)}</mesh>
            <mesh position={[-0.11, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.4]}><coneGeometry args={[0.045, 0.07, 6]} />{M('#7F9BB0', 0.4)}</mesh>
          </group>
        ))}
        {served === 'bar' && (
          <group position={[0, 0.04, 0]} rotation={[0, 0.4, 0]}>
            <mesh castShadow><boxGeometry args={[0.34, 0.07, 0.12]} />{M('#D9B36A')}</mesh>
            {[-0.12, -0.04, 0.04, 0.12].map((x, i) => <mesh key={x} position={[x, 0.04, (i % 2) * 0.04 - 0.02]}><sphereGeometry args={[0.022, 6, 6]} />{M(i % 2 ? '#5B3B25' : '#F2E3B0')}</mesh>)}
          </group>
        )}
        {served === 'fruit' && (
          <group position={[0, 0.09, 0]}>
            <mesh castShadow><sphereGeometry args={[0.1, 14, 12]} />{M('#D94B3F', 0.4)}</mesh>
            <mesh position={[0.02, 0.11, 0]} rotation={[0, 0, -0.5]} scale={[1, 0.3, 0.6]}><sphereGeometry args={[0.05, 8, 6]} />{M('#6FA85A')}</mesh>
          </group>
        )}
        {served === 'star' && <mesh position={[0, 0.09, 0]} rotation={[0.4, 0.5, 0]} castShadow><octahedronGeometry args={[0.1, 0]} /><meshStandardMaterial color="#F4C542" roughness={0.4} emissive="#F4C542" emissiveIntensity={0.25} /></mesh>}
        {served === 'stew' && (
          <group>
            <mesh position={[0, 0.03, 0]} scale={[1, 0.45, 1]} castShadow><sphereGeometry args={[0.2, 16, 10]} />{M('#B86B3A')}</mesh>
            {[[0.08, 0.05], [-0.07, 0.02], [0, -0.09], [-0.03, 0.1]].map(([x, z], i) => <mesh key={i} position={[x, 0.1, z]}><sphereGeometry args={[0.03, 8, 6]} />{M(i % 2 ? '#7CB45F' : '#F0A04B')}</mesh>)}
          </group>
        )}
      </group>
    </group>
  );
}

function Picture({ position, rotation }: { position: V3; rotation?: V3 }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow><boxGeometry args={[1.0, 1.0, 0.06]} /><Mat c={WOOD} /></mesh>
      <mesh position={[0, 0, 0.035]}><planeGeometry args={[0.8, 0.8]} /><Mat c="#FBF5E6" /></mesh>
      <group position={[0, -0.04, 0.04]}>
        <mesh position={[0, -0.08, 0]} scale={[1.15, 1, 0.1]}><sphereGeometry args={[0.15, 14, 10]} /><Mat c="#9CAF88" /></mesh>
        {[[-0.19, 0.07], [-0.07, 0.19], [0.07, 0.19], [0.19, 0.07]].map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0]} scale={[0.8, 1, 0.1]}><sphereGeometry args={[0.065, 10, 8]} /><Mat c="#9CAF88" /></mesh>
        ))}
      </group>
    </group>
  );
}

function Bed({ position, color = '#7FB8DA', r = 0.85 }: { position: V3; color?: string; r?: number }) {
  return (
    <group position={[position[0], 0, position[2]]}>
      <mesh position={[0, 0.07, 0]} receiveShadow castShadow><cylinderGeometry args={[r, r * 1.03, 0.14, 28]} /><Mat c={shade(color, -0.12)} rough={1} /></mesh>
      <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[r * 0.88, 0.15, 12, 30]} /><Mat c={color} rough={1} /></mesh>
      <mesh position={[0, 0.11, 0]} scale={[1, 0.18, 1]} receiveShadow><sphereGeometry args={[r * 0.8, 20, 12]} /><Mat c="#FBF5E6" rough={1} /></mesh>
    </group>
  );
}

function Bowl({ position, color, content, fill }: { position: V3; color: string; content: string; fill: number }) {
  return (
    <group position={position} scale={1.3}>
      <mesh position={[0, 0.09, 0]} castShadow><cylinderGeometry args={[0.27, 0.33, 0.18, 22]} /><Mat c={color} rough={0.5} /></mesh>
      <mesh position={[0, 0.181, 0]}><cylinderGeometry args={[0.23, 0.23, 0.005, 22]} /><Mat c={shade(color, -0.3)} /></mesh>
      {fill > 0.05 && <mesh position={[0, 0.13 + 0.06 * fill, 0]} scale={[1, 0.2 + 0.25 * fill, 1]}><sphereGeometry args={[0.215, 16, 10]} /><Mat c={content} rough={content === '#7FC4EC' ? 0.1 : 0.9} /></mesh>}
    </group>
  );
}

// ───────────── Muebles de la vivienda ─────────────

function Sofa({ position }: { position: V3 }) {
  const c = '#8FA7B8';
  return (
    <group position={position} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow><boxGeometry args={[2.5, 0.5, 1.0]} /><Mat c={c} rough={1} /></mesh>
      <mesh position={[0, 0.85, -0.42]} castShadow><boxGeometry args={[2.5, 0.8, 0.26]} /><Mat c={shade(c, -0.08)} rough={1} /></mesh>
      {[-1.33, 1.33].map((x) => <mesh key={x} position={[x, 0.5, 0]} castShadow><boxGeometry args={[0.24, 0.9, 1.0]} /><Mat c={shade(c, -0.12)} rough={1} /></mesh>)}
      {[-0.62, 0.62].map((x) => <mesh key={x} position={[x, 0.6, 0.06]} scale={[1, 0.3, 1]} castShadow><sphereGeometry args={[0.58, 16, 10]} /><Mat c={shade(c, 0.12)} rough={1} /></mesh>)}
      <mesh position={[-0.85, 0.95, -0.2]} rotation={[0.3, 0.2, 0.2]} castShadow><boxGeometry args={[0.5, 0.5, 0.16]} /><Mat c="#D98E6A" rough={1} /></mesh>
      <mesh position={[0.9, 0.95, -0.2]} rotation={[0.3, -0.2, -0.15]} castShadow><boxGeometry args={[0.5, 0.5, 0.16]} /><Mat c="#F2C76B" rough={1} /></mesh>
    </group>
  );
}

function Door({ position, rotation }: { position: V3; rotation?: V3 }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 1.3, 0.02]}><boxGeometry args={[1.5, 2.7, 0.08]} /><Mat c="#FBF5E6" /></mesh>
      <mesh position={[0, 1.25, 0.07]}><boxGeometry args={[1.25, 2.5, 0.06]} /><Mat c={WOOD} /></mesh>
      {[0.65, 1.85].map((y) => <mesh key={y} position={[0, y, 0.105]}><boxGeometry args={[0.9, 0.9, 0.02]} /><Mat c={shade(WOOD, 0.12)} /></mesh>)}
      <mesh position={[0.45, 1.25, 0.14]}><sphereGeometry args={[0.07, 10, 8]} /><Mat c="#E9D9A6" rough={0.3} metalness={0.5} /></mesh>
      <mesh position={[0, 0.02, 0.6]} receiveShadow><boxGeometry args={[1.3, 0.03, 0.8]} /><Mat c="#9CAF88" rough={1} /></mesh>
    </group>
  );
}

function BigBed({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow><boxGeometry args={[3.0, 0.4, 2.7]} /><Mat c={WOOD_D} /></mesh>
      <mesh position={[0, 0.55, 0.05]} castShadow receiveShadow><boxGeometry args={[2.85, 0.34, 2.55]} /><Mat c="#FBF5E6" rough={1} /></mesh>
      <mesh position={[0, 0.74, 0.55]} castShadow><boxGeometry args={[2.9, 0.1, 1.6]} /><Mat c="#A9D3EA" rough={1} /></mesh>
      <mesh position={[0, 1.0, -1.38]} castShadow><boxGeometry args={[3.0, 1.9, 0.16]} /><Mat c={WOOD} /></mesh>
      {[-0.75, 0.75].map((x) => <mesh key={x} position={[x, 0.82, -0.85]} scale={[1, 0.35, 0.62]} castShadow><sphereGeometry args={[0.55, 16, 10]} /><Mat c="#FFFFFF" rough={1} /></mesh>)}
    </group>
  );
}

function Wardrobe({ position }: { position: V3 }) {
  const door = useRef<THREE.Group>(null!);
  useFrame((_, dt) => { door.current.rotation.y += (roomFx.wardrobe * 1.25 - door.current.rotation.y) * (1 - Math.exp(-6 * dt)); });
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow><boxGeometry args={[0.9, 3.0, 2.3]} /><Mat c={WOOD} /></mesh>
      <mesh position={[0.3, 1.5, 0.58]}><boxGeometry args={[0.32, 2.7, 1.0]} /><Mat c="#3A2E2B" /></mesh>
      <group position={[0.46, 1.5, -0.58]}>
        <mesh><boxGeometry args={[0.03, 2.75, 1.08]} /><Mat c={shade(WOOD, 0.14)} /></mesh>
        <mesh position={[0.03, 0, 0.42]}><sphereGeometry args={[0.05, 8, 8]} /><Mat c="#E9D9A6" rough={0.3} metalness={0.5} /></mesh>
      </group>
      {/* puerta delantera: bisagra en el borde exterior, se entreabre cuando la mascota se esconde */}
      <group ref={door} position={[0.46, 1.5, 1.12]}>
        <group position={[0, 0, -0.54]}>
          <mesh><boxGeometry args={[0.03, 2.75, 1.08]} /><Mat c={shade(WOOD, 0.14)} /></mesh>
          <mesh position={[0.03, 0, -0.42]}><sphereGeometry args={[0.05, 8, 8]} /><Mat c="#E9D9A6" rough={0.3} metalness={0.5} /></mesh>
        </group>
      </group>
    </group>
  );
}

/** Puerta de la calle: verde, con cristal y felpudo. La mascota la rasca cuando quiere salir. */
function FrontDoor({ position, rotation }: { position: V3; rotation?: V3 }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 1.3, 0.02]}><boxGeometry args={[1.6, 2.75, 0.08]} /><Mat c="#FBF5E6" /></mesh>
      <mesh position={[0, 1.25, 0.07]}><boxGeometry args={[1.3, 2.5, 0.07]} /><Mat c="#6F8F6A" /></mesh>
      <mesh position={[0, 1.85, 0.11]}><boxGeometry args={[0.8, 0.7, 0.02]} /><meshStandardMaterial color="#CFE8F3" roughness={0.1} /></mesh>
      <mesh position={[0, 0.7, 0.11]}><boxGeometry args={[0.9, 0.7, 0.02]} /><Mat c={shade('#6F8F6A', 0.12)} /></mesh>
      <mesh position={[0.48, 1.2, 0.15]}><sphereGeometry args={[0.075, 10, 8]} /><Mat c="#E9D9A6" rough={0.3} metalness={0.6} /></mesh>
      <mesh position={[0, 0.02, 0.62]} receiveShadow><boxGeometry args={[1.4, 0.035, 0.85]} /><Mat c="#C99562" rough={1} /></mesh>
      <mesh position={[0, 0.045, 0.62]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.9, 1]}><circleGeometry args={[0.22, 16]} /><Mat c="#8C6642" /></mesh>
      {/* perchero con la correa */}
      <mesh position={[1.15, 1.95, 0.08]}><boxGeometry args={[0.5, 0.08, 0.08]} /><Mat c={WOOD_D} /></mesh>
      <mesh position={[1.1, 1.65, 0.14]} rotation={[0, 0, 0.1]}><torusGeometry args={[0.18, 0.025, 6, 18]} /><Mat c="#D4433B" /></mesh>
    </group>
  );
}

/** El cuarto de baño: bañera, lavabo con espejo, toallero y alfombrilla. */
function Bathroom({ tap }: { tap: (t: string) => any }) {
  const water = useRef<THREE.Mesh>(null!);
  const [cx, , cz] = TUB.center;
  const W = 2.3, D = 1.15, H = 0.66, T = 0.12;
  useFrame((st, dt) => { // con el baño en marcha, la bañera se llena de agua
    const target = groomFx.active ? 1 : 0;
    const s = water.current.scale;
    s.y += (target - s.y) * (1 - Math.exp(-3 * dt));
    water.current.visible = s.y > 0.02;
    water.current.position.y = TUB.floor + 0.18 * s.y + Math.sin(st.clock.elapsedTime * 2) * 0.004;
  });
  const white = '#FFFFFF';
  return (
    <group>
      {/* bañera */}
      <group {...tap('tub')}>
        <group position={[cx, 0, cz]}>
          <mesh position={[0, TUB.floor / 2 + 0.06, 0]} castShadow receiveShadow><boxGeometry args={[W, TUB.floor - 0.06, D]} /><Mat c={white} rough={0.25} /></mesh>
          {[[0, (D - T) / 2, W, T], [0, -(D - T) / 2, W, T]].map(([x, z, w, d], i) => <mesh key={i} position={[x, 0.06 + H / 2, z]} castShadow><boxGeometry args={[w, H, d]} /><Mat c={white} rough={0.25} /></mesh>)}
          {[(W - T) / 2, -(W - T) / 2].map((x) => <mesh key={x} position={[x, 0.06 + H / 2, 0]} castShadow><boxGeometry args={[T, H, D]} /><Mat c={white} rough={0.25} /></mesh>)}
          <mesh position={[0, 0.06 + H, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[W / 2, D / 2, 1]}><torusGeometry args={[1, 0.07, 8, 32]} /><Mat c={white} rough={0.25} /></mesh>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => <mesh key={`${sx}${sz}`} position={[sx * (W / 2 - 0.15), 0.04, sz * (D / 2 - 0.12)]}><sphereGeometry args={[0.08, 10, 8]} /><Mat c="#E9C46A" rough={0.3} metalness={0.6} /></mesh>)}
          <mesh ref={water} position={[0, TUB.floor, 0]}><boxGeometry args={[W - 2 * T, 0.36, D - 2 * T]} /><meshStandardMaterial color="#9ED6F0" transparent opacity={0.55} roughness={0.05} depthWrite={false} /></mesh>
          {/* grifo y alcachofa de ducha */}
          <mesh position={[-W / 2 + 0.25, 1.05, -D / 2 + 0.02]}><cylinderGeometry args={[0.03, 0.03, 0.7, 8]} /><Mat c="#C9CED3" rough={0.2} metalness={0.8} /></mesh>
          <mesh position={[-W / 2 + 0.25, 0.85, -D / 2 + 0.14]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 0.26, 8]} /><Mat c="#C9CED3" rough={0.2} metalness={0.8} /></mesh>
          <mesh position={[-W / 2 + 0.25, 2.2, -D / 2 + 0.05]}><cylinderGeometry args={[0.025, 0.025, 2.3, 8]} /><Mat c="#C9CED3" rough={0.2} metalness={0.8} /></mesh>
          <mesh position={[-W / 2 + 0.25, 3.3, -D / 2 + 0.28]} rotation={[0.6, 0, 0]}><cylinderGeometry args={[0.18, 0.12, 0.08, 16]} /><Mat c="#C9CED3" rough={0.2} metalness={0.8} /></mesh>
          {/* patito de goma en el borde */}
          <group position={[W / 2 - 0.3, 0.06 + H + 0.08, D / 2 - 0.06]} rotation={[0, 0.6, 0]}>
            <mesh scale={[1.25, 0.85, 1]}><sphereGeometry args={[0.1, 12, 10]} /><Mat c="#F4D03F" rough={0.4} /></mesh>
            <mesh position={[0.08, 0.1, 0]}><sphereGeometry args={[0.065, 12, 10]} /><Mat c="#F4D03F" rough={0.4} /></mesh>
            <mesh position={[0.15, 0.09, 0]} scale={[1.2, 0.5, 0.9]}><sphereGeometry args={[0.03, 8, 6]} /><Mat c="#EE8A3C" /></mesh>
          </group>
        </group>
      </group>
      {/* alfombrilla */}
      <group {...tap('mat')}><mesh position={[cx, 0.02, cz + 1.25]} receiveShadow><boxGeometry args={[1.5, 0.03, 0.8]} /><Mat c="#9CC8DE" rough={1} /></mesh></group>
      {/* lavabo con espejo */}
      <group {...tap('sink')} position={[2.0, 0, -3.55]}>
        <mesh position={[0, 0.45, 0]} castShadow><cylinderGeometry args={[0.14, 0.2, 0.9, 14]} /><Mat c={white} rough={0.25} /></mesh>
        <mesh position={[0, 0.95, 0.05]} scale={[1.25, 0.45, 1]} castShadow><sphereGeometry args={[0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat c={white} rough={0.25} /></mesh>
        <mesh position={[0, 0.96, 0.05]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.25, 1, 1]}><circleGeometry args={[0.36, 20]} /><Mat c="#E4ECF0" rough={0.15} /></mesh>
        <mesh position={[0, 1.15, -0.3]} rotation={[0.5, 0, 0]}><cylinderGeometry args={[0.03, 0.03, 0.28, 8]} /><Mat c="#C9CED3" rough={0.2} metalness={0.8} /></mesh>
        <mesh position={[0, 2.15, -0.38]}><boxGeometry args={[1.05, 1.25, 0.05]} /><Mat c="#E9D9A6" rough={0.4} metalness={0.3} /></mesh>
        <mesh position={[0, 2.15, -0.35]}><planeGeometry args={[0.92, 1.12]} /><meshStandardMaterial color="#DCEFF7" roughness={0.02} metalness={0.4} /></mesh>
        <mesh position={[0.62, 1.35, -0.3]}><boxGeometry args={[0.36, 0.04, 0.2]} /><Mat c={WOOD} /></mesh>
        {[['#F08A9B', 0.54], ['#7FB8DA', 0.68]].map(([c, x]) => <mesh key={c as string} position={[x as number, 1.47, -0.3]}><cylinderGeometry args={[0.05, 0.05, 0.2, 10]} /><Mat c={c as string} rough={0.4} /></mesh>)}
      </group>
      {/* toallero con toalla en la pared izquierda */}
      <group position={[-3.92, 1.55, -0.6]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 1.0, 8]} /><Mat c="#C9CED3" rough={0.2} metalness={0.8} /></mesh>
        <mesh position={[0, -0.32, 0.04]} castShadow><boxGeometry args={[0.8, 0.66, 0.06]} /><Mat c="#D98E6A" rough={1} /></mesh>
        <mesh position={[0, -0.5, 0.075]}><boxGeometry args={[0.8, 0.06, 0.01]} /><Mat c="#FBF5E6" /></mesh>
      </group>
      {/* ventanuco alto */}
      <group position={[0.4, 3.15, -3.96]}>
        <mesh><boxGeometry args={[1.1, 0.75, 0.08]} /><Mat c={white} /></mesh>
        <mesh position={[0, 0, 0.045]}><planeGeometry args={[0.9, 0.55]} /><meshBasicMaterial color="#BFE3F3" /></mesh>
      </group>
      <Plant position={[0.55, 0, -3.45]} s={0.75} />
    </group>
  );
}

function Nightstand({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow><boxGeometry args={[0.8, 0.7, 0.6]} /><Mat c={WOOD} /></mesh>
      <mesh position={[0, 0.42, 0.305]}><boxGeometry args={[0.66, 0.2, 0.02]} /><Mat c={shade(WOOD, 0.14)} /></mesh>
      <mesh position={[0, 0.42, 0.33]}><sphereGeometry args={[0.035, 8, 8]} /><Mat c="#E9D9A6" rough={0.3} metalness={0.5} /></mesh>
    </group>
  );
}

// ───────────── Decorados por especie ─────────────

function CatProps({ tap }: { tap: (t: string) => any }) {
  return (
    <>
      {/* árbol rascador */}
      <group position={[2.9, 0, 0.6]} {...tap('scratcher')}>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow><boxGeometry args={[1.2, 0.12, 1.2]} /><Mat c="#E8DCC6" rough={1} /></mesh>
        <mesh position={[0, 0.85, 0]} castShadow><cylinderGeometry args={[0.13, 0.13, 1.5, 14]} /><Mat c="#D9B98A" rough={1} /></mesh>
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[0, 0.25 + i * 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.135, 0.012, 5, 14]} /><Mat c="#B9976A" /></mesh>)}
        <mesh position={[0, 1.64, 0]} castShadow><cylinderGeometry args={[0.55, 0.55, 0.1, 22]} /><Mat c="#D98E6A" rough={1} /></mesh>
        <mesh position={[0.35, 1.3, 0.3]}><cylinderGeometry args={[0.005, 0.005, 0.5, 4]} /><Mat c="#8C6642" /></mesh>
        <mesh position={[0.35, 1.02, 0.3]} castShadow><sphereGeometry args={[0.08, 10, 8]} /><Mat c="#F2C76B" /></mesh>
      </group>
      {/* arenero */}
      <group position={[3.2, 0, 2.9]} {...tap('litter')}>
        <mesh position={[0, 0.12, 0]} castShadow><boxGeometry args={[1.0, 0.24, 0.75]} /><Mat c="#9FBBD0" rough={0.6} /></mesh>
        <mesh position={[0, 0.2, 0]}><boxGeometry args={[0.88, 0.1, 0.63]} /><Mat c="#E9DFC8" rough={1} /></mesh>
      </group>
    </>
  );
}

function ParrotCage({ tap, rest }: { tap: (t: string) => any; rest?: string }) {
  const cage = rest ?? '#C9B27C';
  const bar = (p: V3, len: number, r = 0.045) => <mesh position={p} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[r, r * 0.9, len, 8]} /><Mat c={WOOD} rough={1} /></mesh>;
  return (
    <>
      {/* jaula de descanso (abierta: el ave entra y sale libremente) */}
      <group position={[-2.6, 0, -2.6]} {...tap('bed')}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow><cylinderGeometry args={[0.75, 0.75, 1.0, 20]} /><Mat c="#E8DCC6" /></mesh>
        <mesh position={[0, 1.04, 0]}><cylinderGeometry args={[0.8, 0.8, 0.08, 24]} /><Mat c={WOOD_D} /></mesh>
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2 + 0.35;
          if (Math.abs(a - Math.PI * 0.25 - 0.35) < 0.45) return null; // puerta abierta hacia la estancia
          return <mesh key={i} position={[Math.cos(a) * 0.74, 1.78, Math.sin(a) * 0.74]}><cylinderGeometry args={[0.012, 0.012, 1.4, 5]} /><Mat c={cage} rough={0.4} metalness={0.4} /></mesh>;
        })}
        <mesh position={[0, 2.5, 0]}><sphereGeometry args={[0.76, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={cage} wireframe roughness={0.4} metalness={0.4} /></mesh>
        {rest && <mesh position={[0, 1.12, 0]} scale={[1, 0.25, 1]}><sphereGeometry args={[0.6, 18, 10]} /><Mat c={shade(rest, 0.45)} rough={1} /></mesh>}
        {bar([0, 1.68, 0], 1.3, 0.04)}
      </group>
    </>
  );
}

function ParrotProps({ name, tagColor, tap, bowl, toy }: { name: string; tagColor: string; tap: (t: string) => any; bowl?: string; toy?: string }) {
  const bar = (p: V3, len: number, r = 0.045) => <mesh position={p} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[r, r * 0.9, len, 8]} /><Mat c={WOOD} rough={1} /></mesh>;
  return (
    <>
      {/* percha principal con comedero y bebedero */}
      <group position={[0, 0, -0.6]} {...tap('perch')}>
        <mesh position={[0, 0.04, 0]} castShadow receiveShadow><cylinderGeometry args={[0.55, 0.6, 0.08, 22]} /><Mat c={WOOD_D} /></mesh>
        <mesh position={[0, 0.8, 0]} castShadow><cylinderGeometry args={[0.05, 0.06, 1.55, 10]} /><Mat c={WOOD_D} /></mesh>
        {bar([0, 1.56, 0], 1.7)}
        {[[0.82, bowl ?? '#D98E6A', '#E8C87A'], [-0.82, bowl ? shade(bowl, 0.25) : '#7FB8DA', '#7FC4EC']].map(([x, c, inside]) => (
          <group key={x as number} position={[x as number, 1.55, 0.12]} {...tap((x as number) > 0 ? 'food' : 'water')}>
            <mesh castShadow><cylinderGeometry args={[0.13, 0.1, 0.14, 14]} /><Mat c={c as string} rough={0.5} /></mesh>
            <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.11, 0.11, 0.03, 14]} /><Mat c={inside as string} rough={0.4} /></mesh>
          </group>
        ))}
      </group>
      {/* zona de juegos */}
      <group position={[2.25, 0, 0.8]} {...tap('gym')}>
        {[-0.55, 0.55].map((x) => <mesh key={x} position={[x, 0.62, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 1.24, 8]} /><Mat c={WOOD_D} /></mesh>)}
        {bar([0, 1.21, 0], 1.2)}
        <mesh position={[0, 0.03, 0]} receiveShadow><boxGeometry args={[1.4, 0.06, 0.6]} /><Mat c={WOOD} /></mesh>
        <mesh position={[0.2, 0.95, 0]}><cylinderGeometry args={[0.006, 0.006, 0.5, 4]} /><Mat c="#8C6642" /></mesh>
        <mesh position={[0.2, 0.68, 0]} castShadow><sphereGeometry args={[0.09, 12, 10]} /><Mat c={toy ?? '#F2C76B'} rough={0.3} metalness={0.3} /></mesh>
        {['#E2604A', '#7FB8DA', '#9CAF88'].map((c, i) => <mesh key={c} position={[-0.25, 0.9 - i * 0.12, 0]} castShadow><boxGeometry args={[0.11, 0.1, 0.11]} /><Mat c={c} /></mesh>)}
      </group>
      {/* bañera para el baño voluntario */}
      <group position={[0.3, 0, 1.5]} {...tap('bath')}>
        <mesh position={[0, 0.05, 0]} castShadow><cylinderGeometry args={[0.5, 0.42, 0.1, 22]} /><Mat c="#FBF5E6" rough={0.4} /></mesh>
        <mesh position={[0, 0.095, 0]}><cylinderGeometry args={[0.44, 0.44, 0.02, 22]} /><Mat c="#7FC4EC" rough={0.1} /></mesh>
      </group>
      {/* rama en la pared */}
      <group {...tap('branch')}>{bar([-3.5, 0.98, 0.9], 1.0, 0.04)}</group>
      <NameTag name={name} shape="seed" color={tagColor} width={1.3} position={[-1.0, 2.7, -3.98]} />
    </>
  );
}

function Aquarium({ name, tagColor, toy, deco, anemone }: { name: string; tagColor: string; toy?: string; deco?: string; anemone?: boolean }) {
  const tentacles = useRef<THREE.Group>(null);
  // Suciedad del agua (0 = limpia y transparente, 1 = muy sucia): depende de la calidad del agua y de la limpieza.
  const dirtTarget = useGame((s) => 1 - Math.min(s.save.activePet!.needs.water, s.save.activePet!.needs.hygiene) / 100);
  const feedId = useGame((s) => (s.event?.kind === 'feed' ? s.event.id : null));
  const dirt = useRef(dirtTarget);
  const waterMat = useRef<THREE.MeshStandardMaterial>(null!);
  const algae = useRef<THREE.MeshStandardMaterial>(null!);
  const specks = useRef<(THREE.Mesh | null)[]>([]);
  const flakes = useRef<(THREE.Mesh | null)[]>([]);
  const fed = useRef({ t0: -99, seeds: [] as { x: number; z: number; v: number; ph: number; c: number }[] });
  const surface = useRef<THREE.Mesh>(null!);
  const [w, h, d] = TANK.size;
  const [cx, cy, cz] = TANK.center;
  const bubbles = useRef<(THREE.Mesh | null)[]>([]);
  const plants = useRef<(THREE.Group | null)[]>([]);
  const CLEAN = useMemo(() => new THREE.Color('#CDEFFA'), []), DIRTY = useMemo(() => new THREE.Color('#7E8C45'), []);
  const lastFeed = useRef(feedId);
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    // Al darle de comer caen copos verdes desde la superficie, se mecen y se posan en el fondo.
    if (feedId !== null && feedId !== lastFeed.current) {
      fed.current = { t0: t, seeds: Array.from({ length: 18 }, () => ({ x: 0.35 + (Math.random() - 0.5) * 0.8, z: cz + (Math.random() - 0.5) * 0.6, v: 0.16 + Math.random() * 0.16, ph: Math.random() * 6, c: Math.random() })) };
    }
    lastFeed.current = feedId;
    const top = cy + h / 2 - 0.13, floor = cy - h / 2 + 0.16;
    flakes.current.forEach((m, i) => {
      if (!m) return;
      const sd = fed.current.seeds[i];
      const age = t - fed.current.t0;
      if (!sd || age > 14) { m.visible = false; return; }
      m.visible = true;
      const y = Math.max(floor, top - Math.max(0, age - i * 0.04) * sd.v);
      m.position.set(cx + sd.x + Math.sin(t * 1.7 + sd.ph) * 0.05 * (y > floor ? 1 : 0), y, sd.z);
      m.rotation.set(t * 1.3 + sd.ph, t * 0.9, 0);
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.opacity = age > 10 ? Math.max(0, 1 - (age - 10) / 4) : 1; // se los ha comido / se deshacen
    });
    // El agua cambia de color poco a poco: se enturbia al ensuciarse y vuelve a ser transparente al limpiarla.
    dirt.current += (dirtTarget - dirt.current) * Math.min(1, dt * 1.2);
    const dd = Math.max(0, (dirt.current - 0.25) / 0.75);
    if (waterMat.current) { waterMat.current.color.copy(CLEAN).lerp(DIRTY, dd); waterMat.current.opacity = 0.1 + dd * 0.5; }
    if (algae.current) algae.current.opacity = dd * 0.55;
    specks.current.forEach((m, i) => { if (!m) return; m.visible = dd > 0.15; m.position.set(cx + Math.sin(i * 7.1 + t * 0.15) * (w / 2 - 0.2), cy + Math.sin(i * 3.3 + t * 0.2) * (h / 2 - 0.2), cz + Math.cos(i * 5.7) * (d / 2 - 0.15)); });
    if (surface.current) surface.current.position.y = top + 0.05 + Math.sin(t * 1.4) * 0.006;
    bubbles.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.35 + i * 0.17) % 1;
      m.position.set(cx + w / 2 - 0.22 + Math.sin(t * 2 + i) * 0.03, cy - h / 2 + 0.2 + u * (h - 0.3), cz - d / 2 + 0.2);
      m.scale.setScalar(0.02 + u * 0.025);
    });
    plants.current.forEach((p, i) => { if (p) p.rotation.z = Math.sin(t * 0.9 + i) * 0.09; });
    tentacles.current?.children.forEach((c, i) => { c.rotation.z = Math.sin(t * 1.6 + i * 0.7) * 0.25; c.rotation.x = Math.cos(t * 1.3 + i) * 0.2; });
  });
  return (
    <group>
      {/* mueble */}
      <mesh position={[cx, TANK.standH / 2, cz]} castShadow receiveShadow><boxGeometry args={[w + 0.5, TANK.standH, d + 0.3]} /><Mat c={WOOD} /></mesh>
      <mesh position={[cx, TANK.standH - 0.02, cz]}><boxGeometry args={[w + 0.6, 0.06, d + 0.4]} /><Mat c={WOOD_D} /></mesh>
      {[-0.8, 0.8].map((x) => <mesh key={x} position={[cx + x, 0.45, cz + d / 2 + 0.155]}><boxGeometry args={[1.4, 0.6, 0.02]} /><Mat c={shade(WOOD, 0.12)} /></mesh>)}
      {/* interior */}
      <mesh position={[cx, cy - h / 2 + 0.07, cz]} receiveShadow><boxGeometry args={[w - 0.06, 0.14, d - 0.06]} /><Mat c="#EAD9B0" rough={1} /></mesh>
      {[[-1.1, 0.5], [-0.8, 0.75], [-1.25, 0.62], [1.15, 0.45], [0.35, 0.32]].map(([x, hh], i) => (
        <group key={i} ref={(g) => { plants.current[i] = g; }} position={[cx + x, cy - h / 2 + 0.12, cz - 0.25 + (i % 2) * 0.14]}>
          <mesh position={[0, hh / 2, 0]} scale={[1, 1, 0.5]}><capsuleGeometry args={[0.05, hh, 4, 8]} /><Mat c={i % 2 ? '#6FA86A' : '#8FC07A'} /></mesh>
          <mesh position={[0.07, hh * 0.35, 0]} rotation={[0, 0, -0.5]} scale={[1, 1, 0.5]}><capsuleGeometry args={[0.04, hh * 0.5, 4, 8]} /><Mat c="#7DB574" /></mesh>
        </group>
      ))}
      <mesh position={[cx - 0.35, cy - h / 2 + 0.24, cz - 0.2]} castShadow><dodecahedronGeometry args={[0.2, 0]} /><Mat c="#A7A39B" /></mesh>
      <mesh position={[cx - 0.6, cy - h / 2 + 0.2, cz + 0.05]}><dodecahedronGeometry args={[0.13, 0]} /><Mat c="#BDB8AE" /></mesh>
      {/* refugio / arco para nadar a través */}
      <mesh position={[cx + 0.85, cy - h / 2 + 0.14, cz - 0.1]} rotation={[0, 0.5, 0]}><torusGeometry args={[0.3, 0.07, 10, 20, Math.PI]} /><Mat c={toy ?? '#D98E6A'} /></mesh>
      {anemone && ( // anémona: el refugio del pez payaso
        <group position={[cx - 1.05, cy - h / 2 + 0.13, cz - 0.2]}>
          <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.16, 0.22, 0.12, 14]} /><Mat c="#C9577A" /></mesh>
          <group ref={tentacles} position={[0, 0.1, 0]}>
            {Array.from({ length: 16 }, (_, i) => {
              const a = (i / 16) * Math.PI * 2, r = 0.07 + (i % 3) * 0.04;
              return (
                <group key={i} position={[Math.cos(a) * r, 0, Math.sin(a) * r]}>
                  <mesh position={[0, 0.16, 0]}><capsuleGeometry args={[0.025, 0.28, 4, 6]} /><Mat c={i % 2 ? '#F2A0C0' : '#E77FA8'} /></mesh>
                  <mesh position={[0, 0.33, 0]}><sphereGeometry args={[0.035, 8, 6]} /><Mat c="#F9D3E3" /></mesh>
                </group>
              );
            })}
          </group>
        </group>
      )}
      {deco === 'castle' && (
        <group position={[cx + 0.15, cy - h / 2 + 0.13, cz - 0.3]} scale={0.8}>
          <mesh position={[0, 0.2, 0]}><boxGeometry args={[0.5, 0.4, 0.3]} /><Mat c="#C9B8A0" /></mesh>
          {[-0.28, 0.28].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.11, 0.12, 0.6, 12]} /><Mat c="#D9CBB5" /></mesh>
              <mesh position={[0, 0.72, 0]}><coneGeometry args={[0.15, 0.26, 12]} /><Mat c="#D98E6A" /></mesh>
            </group>
          ))}
          <mesh position={[0, 0.12, 0.151]}><circleGeometry args={[0.1, 12]} /><Mat c="#4E5257" /></mesh>
        </group>
      )}
      {deco === 'coral' && [[-0.1, '#F08A9B', 0.3], [0.12, '#F2C76B', 0.22], [0.3, '#B79AD9', 0.27], [-0.3, '#F5A05A', 0.2]].map(([x, c, hh]) => (
        <group key={x as number} position={[cx + (x as number), cy - h / 2 + 0.13, cz - 0.32]}>
          <mesh position={[0, (hh as number) / 2, 0]}><capsuleGeometry args={[0.045, hh as number, 4, 8]} /><Mat c={c as string} /></mesh>
          <mesh position={[0.07, (hh as number) * 0.7, 0]} rotation={[0, 0, -0.7]}><capsuleGeometry args={[0.035, (hh as number) * 0.5, 4, 8]} /><Mat c={c as string} /></mesh>
          <mesh position={[-0.06, (hh as number) * 0.5, 0]} rotation={[0, 0, 0.8]}><capsuleGeometry args={[0.03, (hh as number) * 0.4, 4, 8]} /><Mat c={c as string} /></mesh>
        </group>
      ))}
      {/* filtro */}
      <mesh position={[cx + w / 2 - 0.2, cy + 0.1, cz - d / 2 + 0.14]}><boxGeometry args={[0.22, h - 0.5, 0.16]} /><Mat c="#4E5257" rough={0.5} /></mesh>
      {Array.from({ length: 6 }, (_, i) => <mesh key={i} ref={(m) => { bubbles.current[i] = m; }}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#FFFFFF" transparent opacity={0.7} /></mesh>)}
      {/* agua y cristal */}
      <mesh position={[cx, cy - 0.07, cz]} renderOrder={1}><boxGeometry args={[w - 0.05, h - 0.18, d - 0.05]} /><meshStandardMaterial ref={waterMat} color="#CDEFFA" transparent opacity={0.1} roughness={0.1} depthWrite={false} /></mesh>
      {/* superficie del agua, a la vista porque la pecera va abierta */}
      <mesh ref={surface} position={[cx, cy + h / 2 - 0.08, cz]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}><planeGeometry args={[w - 0.06, d - 0.06]} /><meshStandardMaterial color="#E8F8FF" transparent opacity={0.28} roughness={0.05} metalness={0.2} depthWrite={false} /></mesh>
      {/* verdín en el cristal y motas flotando cuando el agua está sucia */}
      <mesh position={[cx, cy - 0.1, cz + d / 2 - 0.03]} renderOrder={2}><planeGeometry args={[w - 0.1, h - 0.3]} /><meshStandardMaterial ref={algae} color="#6E8A3A" transparent opacity={0} roughness={1} depthWrite={false} /></mesh>
      {Array.from({ length: 14 }, (_, i) => <mesh key={i} ref={(m) => { specks.current[i] = m; }} visible={false}><sphereGeometry args={[0.018, 5, 4]} /><Mat c="#6B5B3A" /></mesh>)}
      {/* copos de comida */}
      {Array.from({ length: 18 }, (_, i) => <mesh key={i} ref={(m) => { flakes.current[i] = m; }} visible={false}><boxGeometry args={[0.085, 0.018, 0.07]} /><meshStandardMaterial color={i % 3 ? '#5FC23A' : '#9BE05A'} emissive="#3C8A1E" emissiveIntensity={0.35} transparent roughness={0.8} /></mesh>)}
      {/* cristal: cuatro paredes, sin tapa */}
      {([[0, 0, d / 2, w, 0], [0, 0, -d / 2, w, 0], [-w / 2, 0, 0, d, Math.PI / 2], [w / 2, 0, 0, d, Math.PI / 2]] as const).map(([x, y, z, ww, ry], i) => (
        <mesh key={i} position={[cx + x, cy + y, cz + z]} rotation={[0, ry, 0]} renderOrder={2}><planeGeometry args={[ww, h]} /><meshStandardMaterial color="#DFF3FB" transparent opacity={0.13} roughness={0.05} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      ))}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => <mesh key={`${sx}${sz}`} position={[cx + (sx * w) / 2, cy, cz + (sz * d) / 2]}><boxGeometry args={[0.05, h, 0.05]} /><Mat c="#7B8188" /></mesh>)}
      <mesh position={[cx, cy - h / 2 - 0.01, cz]}><boxGeometry args={[w + 0.06, 0.07, d + 0.06]} /><Mat c="#7B8188" /></mesh>
      {/* pecera abierta: solo el marco superior, sin tapa */}
      {[[0, d / 2, w + 0.06, 0.05], [0, -d / 2, w + 0.06, 0.05]].map(([x, z, ww, dd], i) => <mesh key={i} position={[cx + x, cy + h / 2, cz + z]}><boxGeometry args={[ww, 0.05, dd]} /><Mat c="#7B8188" /></mesh>)}
      {[-1, 1].map((sx) => <mesh key={sx} position={[cx + (sx * w) / 2, cy + h / 2, cz]}><boxGeometry args={[0.05, 0.05, d + 0.06]} /><Mat c="#7B8188" /></mesh>)}
      <pointLight position={[cx, cy + 0.3, cz]} color="#CFEFFF" intensity={1.6} distance={3.5} decay={1.5} />
      {/* pegatina identificativa en el exterior del cristal */}
      <NameTag name={name} shape="sticker" color={tagColor} width={0.72} position={[cx - w / 2 + 0.5, cy - h / 2 + 0.3, cz + d / 2 + 0.012]} />
    </group>
  );
}

export function Room({ species, sky, lamp }: { species: Species; sky: React.RefObject<THREE.MeshBasicMaterial | null>; lamp: React.RefObject<THREE.PointLight | null> }) {
  const room = useGame((s) => s.save.room);
  const name = useGame((s) => s.save.activePet!.name);
  const tagColor = useGame((s) => s.save.activePet!.tagColor);
  // El cuenco de comida solo está lleno cuando se la has servido y aún no se la ha comido.
  const food = useGame((s) => (s.bowlFull ? 1 : 0));
  const water = useGame((s) => Math.round(s.save.activePet!.needs.water / 20) / 5);
  const bed = useGame((s) => equippedValue(s.save, 'bed'));
  const bowl = useGame((s) => equippedValue(s.save, 'bowl'));
  const toy = useGame((s) => equippedValue(s.save, 'toy'));
  const rest = useGame((s) => equippedValue(s.save, 'rest'));
  const aqua = useGame((s) => equippedValue(s.save, 'aqua'));
  const served = useGame((s) => s.served);
  const breedId = useGame((s) => s.save.activePet!.breed);
  const toggle = useGame((s) => s.toggleRoom);
  const flip = (key: 'lampOn' | 'curtainClosed') => (e: any) => { if (e.delta > 8) return; e.stopPropagation(); toggle(key); };
  const L = LAYOUT[species];
  const ground = L.mode === 'ground';
  const command = useGame((s) => s.command);
  /** Hace pulsable un objeto: la mascota irá hasta él y reaccionará. */
  const tap = (target: string) => ({
    onClick: (e: any) => {
      if (e.delta > 8) return;
      e.stopPropagation();
      const tg = L.targets[target];
      const gs = useGame.getState();
      if (target === 'frontdoor' && (species === 'dog' || species === 'cat')) gs.startWalk(); // la puerta de la calle lleva al paseo
      else if (tg?.effect === 'clean') gs.requestClean();
      else if (tg?.effect) gs.act(tg.effect);
      else command('interact', { target });
    },
  });
  const onFloor = species === 'fish' ? undefined : (p: THREE.Vector3) => command('goto', { point: [p.x, 0, p.z] });
  const cur = species === 'fish' ? 'living' : room.current;
  const goRoom = (target: 'living' | 'bedroom' | 'bathroom') => (e: any) => { if (e.delta > 8) return; e.stopPropagation(); command('room', { target }); };
  const picture = (position: V3, rotation?: V3) => <Picture position={position} rotation={rotation} />;
  return (
    <group>
      <Shell wall={room.wall} floor={room.floor} rug={room.rug} showRug={species !== 'fish' && cur !== 'bathroom'} onFloor={onFloor} rugAt={cur === 'bedroom' ? [0.6, 0.02, 1.6] : undefined} bath={cur === 'bathroom'} />
      {species === 'fish' ? (
        <>
          <Window position={[-3.98, 2.6, 1.0]} rotation={[0, Math.PI / 2, 0]} sky={sky} closed={room.curtainClosed} onCurtain={flip('curtainClosed')} />
          {picture([2.9, 3.2, -3.98])}
          <group onClick={flip('lampOn')}><Lamp position={[-3.2, 0, -3.2]} light={lamp} on={room.lampOn} /></group>
          <Plant position={[3.2, 0, -3.1]} s={1.3} />
          <Plant position={[-3.2, 0, 2.6]} s={0.9} />
          <Aquarium name={name} tagColor={tagColor} toy={toy} deco={aqua} anemone={breedId === 'payaso'} />
        </>
      ) : cur === 'living' ? (
        <>
          <Window position={[species === 'parrot' ? 1.3 : -0.6, 2.55, -3.98]} sky={sky} closed={room.curtainClosed} onCurtain={flip('curtainClosed')} onGlass={tap('window').onClick} />
          {picture([-3.98, 3.0, -2.2], [0, Math.PI / 2, 0])}
          <group {...tap('sofa')}><Sofa position={[-3.3, 0, -2.2]} /></group>
          <group onClick={flip('lampOn')}><Lamp position={[-3.35, 0, 3.1]} light={lamp} on={room.lampOn} /></group>
          <group {...tap('plant')}><Plant position={[-3.4, 0, -0.3]} s={1.3} /></group>
          <group onClick={goRoom('bedroom')}><Door position={[3.3, 0, -3.98]} /></group>
          <group {...tap('frontdoor')}><FrontDoor position={[-3.98, 0, 1.5]} rotation={[0, Math.PI / 2, 0]} /></group>
          {ground && (
            <>
              <mesh position={[(L.plate![0] + L.water[0]) / 2, 0.012, L.food[2]]} receiveShadow><boxGeometry args={[3.1, 0.024, 1.0]} /><Mat c="#F2C76B" rough={1} /></mesh>
              <Carryable><group {...tap('food')}><Bowl position={L.food} color={bowl ?? '#D98E6A'} content="#9B6B43" fill={food} /></group></Carryable>
              <group {...tap('water')}><Bowl position={L.water} color={bowl ? shade(bowl, 0.25) : '#7FB8DA'} content="#7FC4EC" fill={water} /></group>
            </>
          )}
          {L.plate && <Plate position={L.plate} served={served} />}
          {species === 'cat' && <CatProps tap={tap} />}
          {species === 'parrot' && <ParrotProps name={name} tagColor={tagColor} tap={tap} bowl={bowl} toy={toy} />}
        </>
      ) : cur === 'bathroom' ? (
        <>
          <Bathroom tap={tap} />
          <group onClick={goRoom('bedroom')}><Door position={[-3.98, 0, 2.7]} rotation={[0, Math.PI / 2, 0]} /></group>
        </>
      ) : (
        <>
          <Window position={[-2.4, 2.55, -3.98]} sky={sky} closed={room.curtainClosed} onCurtain={flip('curtainClosed')} onGlass={tap('window2').onClick} />
          {picture([-3.98, 3.0, 1.3], [0, Math.PI / 2, 0])}
          <group {...tap('bigbed')}><BigBed position={[1.0, 0, -2.5]} /></group>
          <group {...tap('wardrobe')}><Wardrobe position={[-3.5, 0, -0.9]} /></group>
          <Nightstand position={[-1.25, 0, -3.55]} />
          <group onClick={flip('lampOn')} position={[-1.25, 0.7, -3.55]} scale={0.42}><Lamp position={[0, 0, 0]} light={lamp} on={room.lampOn} /></group>
          <group onClick={goRoom('living')}><Door position={[-3.98, 0, 2.7]} rotation={[0, Math.PI / 2, 0]} /></group>
          <group onClick={goRoom('bathroom')}><Door position={[3.3, 0, -3.98]} /></group>
          <Plant position={[3.4, 0, 2.9]} s={1.1} />
          {ground && <group {...tap('bed')}><Bed position={L.bed} color={bed ?? (species === 'cat' ? '#E79AB0' : '#7FB8DA')} r={species === 'cat' ? 0.95 : 1.1} /></group>}
          {species === 'parrot' && <ParrotCage tap={tap} rest={rest} />}
        </>
      )}
    </group>
  );
}
