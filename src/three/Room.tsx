// Estancia única tipo diorama, adaptada a la especie. Decorado procedural provisional:
// cada mueble es un componente aislado para poder sustituirlo por un GLB.

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Species } from '../sim/types';
import { useGame } from '../store/gameStore';
import { Mat, NameTag, shade } from './common';
import { equippedValue } from '../sim/shop';
import { LAYOUT, TANK, type V3 } from './layout';

const WOOD = '#B98A5E';
const WOOD_D = '#8C6642';

function Shell({ wall, floor, rug, showRug, onFloor }: { wall: string; floor: string; rug: string; showRug: boolean; onFloor?: (p: THREE.Vector3) => void }) {
  return (
    <group>
      <mesh position={[0, -0.2, 0]} receiveShadow onClick={(e) => { if (onFloor && e.delta <= 8 && e.point.y > -0.05) { e.stopPropagation(); onFloor(e.point); } }}><boxGeometry args={[8.3, 0.4, 8.3]} /><Mat c={floor} /></mesh>
      {[-3, -2, -1, 0, 1, 2, 3].map((x) => (
        <mesh key={x} position={[x + 0.5, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.025, 8]} /><meshBasicMaterial color={shade(floor, -0.18)} /></mesh>
      ))}
      <mesh position={[0, 2.1, -4.13]} receiveShadow><boxGeometry args={[8.3, 4.6, 0.26]} /><Mat c={wall} rough={0.95} /></mesh>
      <mesh position={[-4.13, 2.1, 0]} receiveShadow><boxGeometry args={[0.26, 4.6, 8.3]} /><Mat c={shade(wall, -0.06)} rough={0.95} /></mesh>
      <mesh position={[0, 0.16, -3.97]}><boxGeometry args={[8, 0.32, 0.08]} /><Mat c="#FBF5E6" /></mesh>
      <mesh position={[-3.97, 0.16, 0]}><boxGeometry args={[0.08, 0.32, 8]} /><Mat c="#FBF5E6" /></mesh>
      {/* zócalo decorativo a media altura */}
      <mesh position={[0, 1.15, -3.985]}><boxGeometry args={[8, 0.07, 0.04]} /><Mat c={shade(wall, -0.16)} /></mesh>
      <mesh position={[-3.985, 1.15, 0]}><boxGeometry args={[0.04, 0.07, 8]} /><Mat c={shade(wall, -0.2)} /></mesh>
      {showRug && (
        <group position={[0, 0.02, 0.5]} onClick={(e) => { if (onFloor && e.delta <= 8) { e.stopPropagation(); onFloor(e.point); } }}>
          <mesh receiveShadow><cylinderGeometry args={[1.9, 1.9, 0.04, 40]} /><Mat c={rug} rough={1} /></mesh>
          <mesh position={[0, 0.006, 0]}><cylinderGeometry args={[1.45, 1.45, 0.04, 40]} /><Mat c={shade(rug, 0.3)} rough={1} /></mesh>
          <mesh position={[0, 0.012, 0]}><cylinderGeometry args={[0.9, 0.9, 0.04, 32]} /><Mat c={rug} rough={1} /></mesh>
        </group>
      )}
    </group>
  );
}

function Window({ position, rotation, sky }: { position: V3; rotation?: V3; sky: React.RefObject<THREE.MeshBasicMaterial | null> }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh><boxGeometry args={[2.3, 1.9, 0.1]} /><Mat c="#FBF5E6" /></mesh>
      <mesh position={[0, 0, 0.055]}><planeGeometry args={[2.0, 1.6]} /><meshBasicMaterial ref={sky} color="#A9D3EA" /></mesh>
      <mesh position={[0, 0, 0.07]}><boxGeometry args={[0.07, 1.6, 0.04]} /><Mat c="#FBF5E6" /></mesh>
      <mesh position={[0, 0, 0.07]}><boxGeometry args={[2.0, 0.07, 0.04]} /><Mat c="#FBF5E6" /></mesh>
      <mesh position={[0, -1.02, 0.16]}><boxGeometry args={[2.5, 0.1, 0.36]} /><Mat c="#FBF5E6" /></mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[1.22 * s, 0.05, 0.12]} scale={[1, 1, 0.5]}><capsuleGeometry args={[0.2, 1.7, 6, 12]} /><Mat c="#D98E6A" rough={1} /></mesh>
      ))}
      <mesh position={[0, 1.05, 0.14]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.035, 0.035, 2.9, 8]} /><Mat c={WOOD_D} /></mesh>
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

function Lamp({ position, light }: { position: V3; light: React.RefObject<THREE.PointLight | null> }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.28, 0.3, 0.08, 16]} /><Mat c={WOOD_D} /></mesh>
      <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.03, 0.03, 1.9, 8]} /><Mat c={WOOD_D} /></mesh>
      <mesh position={[0, 2.05, 0]} castShadow><cylinderGeometry args={[0.24, 0.42, 0.5, 18, 1, true]} /><meshStandardMaterial color="#FBE8B8" emissive="#F7C873" emissiveIntensity={0.35} side={THREE.DoubleSide} roughness={0.9} /></mesh>
      <pointLight ref={light} position={[0, 1.9, 0]} color="#FFC982" intensity={0} distance={11} decay={1.6} />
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

// ───────────── Decorados por especie ─────────────

function CatProps({ tap }: { tap: (t: string) => any }) {
  return (
    <>
      {/* árbol rascador */}
      <group position={[-3.0, 0, 1.1]} {...tap('scratcher')}>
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

function ParrotProps({ name, tagColor, tap, bowl, toy, rest }: { name: string; tagColor: string; tap: (t: string) => any; bowl?: string; toy?: string; rest?: string }) {
  const cage = rest ?? '#C9B27C';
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

function Aquarium({ name, tagColor, toy, deco }: { name: string; tagColor: string; toy?: string; deco?: string }) {
  const quality = useGame((s) => Math.round(Math.min(s.save.activePet!.needs.water, s.save.activePet!.needs.hygiene) / 10) / 10);
  const [w, h, d] = TANK.size;
  const [cx, cy, cz] = TANK.center;
  const bubbles = useRef<(THREE.Mesh | null)[]>([]);
  const plants = useRef<(THREE.Group | null)[]>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    bubbles.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.35 + i * 0.17) % 1;
      m.position.set(cx + w / 2 - 0.22 + Math.sin(t * 2 + i) * 0.03, cy - h / 2 + 0.2 + u * (h - 0.3), cz - d / 2 + 0.2);
      m.scale.setScalar(0.02 + u * 0.025);
    });
    plants.current.forEach((p, i) => { if (p) p.rotation.z = Math.sin(t * 0.9 + i) * 0.09; });
  });
  const water = useMemo(() => new THREE.Color('#8FD3F0').lerp(new THREE.Color('#A8B86A'), 1 - quality), [quality]);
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
      <mesh position={[cx, cy - 0.05, cz]} renderOrder={1}><boxGeometry args={[w - 0.05, h - 0.14, d - 0.05]} /><meshStandardMaterial color={water} transparent opacity={0.22 + (1 - quality) * 0.2} roughness={0.1} depthWrite={false} /></mesh>
      <mesh position={[cx, cy, cz]} renderOrder={2}><boxGeometry args={[w, h, d]} /><meshStandardMaterial color="#DFF3FB" transparent opacity={0.13} roughness={0.05} depthWrite={false} /></mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => <mesh key={`${sx}${sz}`} position={[cx + (sx * w) / 2, cy, cz + (sz * d) / 2]}><boxGeometry args={[0.05, h, 0.05]} /><Mat c="#7B8188" /></mesh>)}
      <mesh position={[cx, cy - h / 2 - 0.01, cz]}><boxGeometry args={[w + 0.06, 0.07, d + 0.06]} /><Mat c="#7B8188" /></mesh>
      {/* tapa con iluminación */}
      <mesh position={[cx, cy + h / 2 + 0.05, cz]} castShadow><boxGeometry args={[w + 0.06, 0.12, d + 0.06]} /><Mat c="#7B8188" /></mesh>
      <mesh position={[cx, cy + h / 2 - 0.015, cz]}><boxGeometry args={[w - 0.4, 0.02, 0.2]} /><meshStandardMaterial color="#FFFFFF" emissive="#DFF6FF" emissiveIntensity={1.2} /></mesh>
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
  const food = useGame((s) => Math.round(s.save.activePet!.needs.food / 20) / 5);
  const water = useGame((s) => Math.round(s.save.activePet!.needs.water / 20) / 5);
  const bed = useGame((s) => equippedValue(s.save, 'bed'));
  const bowl = useGame((s) => equippedValue(s.save, 'bowl'));
  const toy = useGame((s) => equippedValue(s.save, 'toy'));
  const rest = useGame((s) => equippedValue(s.save, 'rest'));
  const aqua = useGame((s) => equippedValue(s.save, 'aqua'));
  const L = LAYOUT[species];
  const ground = L.mode === 'ground';
  const command = useGame((s) => s.command);
  /** Hace pulsable un objeto: la mascota irá hasta él y reaccionará. */
  const tap = (target: string) => ({
    onClick: (e: any) => { if (e.delta > 8) return; e.stopPropagation(); if (L.targets[target]?.effect) useGame.getState().act(L.targets[target].effect!); else command('interact', { target }); },
  });
  const onFloor = species === 'fish' ? undefined : (p: THREE.Vector3) => command('goto', { point: [p.x, 0, p.z] });
  return (
    <group>
      <Shell wall={room.wall} floor={room.floor} rug={room.rug} showRug={species !== 'fish'} onFloor={onFloor} />
      {species === 'fish'
        ? <Window position={[-3.98, 2.6, 1.0]} rotation={[0, Math.PI / 2, 0]} sky={sky} />
        : <group {...tap('window')}><Window position={[species === 'parrot' ? 1.9 : -0.6, 2.55, -3.98]} sky={sky} /></group>}
      <group {...tap('picture')}><Picture position={species === 'fish' ? [2.9, 3.2, -3.98] : [-3.98, 2.7, species === 'cat' ? -1.6 : 0.2]} rotation={species === 'fish' ? undefined : [0, Math.PI / 2, 0]} /></group>
      <group {...tap('lamp')}><Lamp position={species === 'fish' ? [-3.2, 0, -3.2] : [-3.35, 0, 3.1]} light={lamp} /></group>
      <group {...tap('plant')}><Plant position={species === 'fish' ? [3.2, 0, -3.1] : [-3.4, 0, -0.9]} s={1.3} /></group>
      {species === 'fish' && <Plant position={[-3.2, 0, 2.6]} s={0.9} />}
      {ground && (
        <>
          <group {...tap('bed')}><Bed position={L.bed} color={bed ?? (species === 'cat' ? '#E79AB0' : '#7FB8DA')} r={species === 'cat' ? 0.95 : 1.1} /></group>
          <mesh position={[(L.food[0] + L.water[0]) / 2, 0.012, L.food[2]]} receiveShadow><boxGeometry args={[1.9, 0.024, 0.95]} /><Mat c="#F2C76B" rough={1} /></mesh>
          <group {...tap('food')}><Bowl position={L.food} color={bowl ?? '#D98E6A'} content="#9B6B43" fill={food} /></group>
          <group {...tap('water')}><Bowl position={L.water} color={bowl ? shade(bowl, 0.25) : '#7FB8DA'} content="#7FC4EC" fill={water} /></group>
        </>
      )}
      {species === 'cat' && <CatProps tap={tap} />}
      {species === 'parrot' && <ParrotProps name={name} tagColor={tagColor} tap={tap} bowl={bowl} toy={toy} rest={rest} />}
      {species === 'fish' && <Aquarium name={name} tagColor={tagColor} toy={toy} deco={aqua} />}
    </group>
  );
}
