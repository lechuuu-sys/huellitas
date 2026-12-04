// Escenas ligeras para la bienvenida (cuatro especies) y la vista previa de adopción.

import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BREEDS, getLook } from '../sim/catalog';
import type { Species } from '../sim/types';
import { sfx } from '../audio/sfx';
import { Mat, newAnim } from './common';
import { FitFov } from './Scene';
import { PetModel } from './pets/PetModel';

const ORDER: Species[] = ['dog', 'cat', 'parrot', 'fish'];
const PED: Record<Species, string> = { dog: '#9CAF88', cat: '#D98E6A', parrot: '#F2C76B', fish: '#A9D3EA' };

function ShowPet({ species, breed, colorIdx, x = 0, selected = false, spin = false, name, tagColor, onPick }: {
  species: Species; breed: string; colorIdx: number; x?: number; selected?: boolean; spin?: boolean; name?: string; tagColor?: string; onPick?: () => void;
}) {
  const anim = useRef(newAnim());
  const g = useRef<THREE.Group>(null!);
  const happy = useRef(0);
  const look = getLook(species, breed, colorIdx);
  const fish = species === 'fish';
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    happy.current = Math.max(0, happy.current - dt);
    anim.current.action = happy.current > 0 ? 'happy' : selected ? 'attention' : 'idle';
    g.current.rotation.y = spin ? 0.5 + Math.sin(t * 0.5) * 0.7 : (fish ? 1.2 : 0.25) + Math.sin(t * 0.6 + x) * 0.15;
    if (fish) g.current.position.y = 1.05 + Math.sin(t * 1.3) * 0.06;
  });
  const s = (look as any).size * (fish ? 1.1 : 1) * (spin ? 1.25 : 1);
  return (
    <group position={[x, 0, 0]} onPointerDown={(e) => { e.stopPropagation(); sfx.unlock(); sfx.play('voice', species, { stage: 'baby' }); happy.current = 1.3; onPick?.(); }}>
      <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.95, 1.05, 0.24, 36]} /><Mat c={PED[species]} /></mesh>
      <mesh position={[0, 0.005, 0]}><cylinderGeometry args={[0.8, 0.8, 0.01, 36]} /><Mat c={selected ? '#FFFFFF' : '#FBF5E6'} /></mesh>
      <group ref={g} position={[0, fish ? 1.05 : 0, 0]} scale={s}>
        <PetModel species={species} look={look} anim={anim} youth={0.8} name={name} tagColor={tagColor} />
      </group>
      {fish && <mesh position={[0, 0.95, 0]}><boxGeometry args={[1.5, 1.6, 1.0]} /><meshStandardMaterial color="#BFE6F7" transparent opacity={0.2} roughness={0.05} depthWrite={false} /></mesh>}
      <mesh position={[0, 0.9, 0]}><boxGeometry args={[1.9, 2.2, 1.6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#FFF7E8', '#D9C6A8', 1.0]} />
      <directionalLight position={[3, 6, 5]} intensity={1.4} color="#FFF3DC" />
    </>
  );
}

export function WelcomeStage({ selected, onSelect }: { selected: Species | null; onSelect: (s: Species) => void }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 26, position: [0, 2.4, 12], near: 0.1, far: 50 }} gl={{ alpha: true }} onCreated={({ camera }) => camera.lookAt(0, 0.75, 0)}>
      <FitFov base={26} refAspect={2.25} />
      <Lights />
        {ORDER.map((sp, i) => (
          <ShowPet key={sp} species={sp} breed={BREEDS[sp][0].id} colorIdx={0} x={(i - 1.5) * 2.35} selected={selected === sp} onPick={() => onSelect(sp)} />
        ))}
    </Canvas>
  );
}

export function PreviewStage({ species, breed, colorIdx, name, tagColor }: { species: Species; breed: string; colorIdx: number; name?: string; tagColor?: string }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 28, position: [0, 2.0, 7.2], near: 0.1, far: 50 }} gl={{ alpha: true }} onCreated={({ camera }) => camera.lookAt(0, 0.75, 0)}>
      <Lights />
      <ShowPet key={species + breed + colorIdx} species={species} breed={breed} colorIdx={colorIdx} spin name={name} tagColor={tagColor} />
    </Canvas>
  );
}
