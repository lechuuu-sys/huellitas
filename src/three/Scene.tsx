import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import type { Species } from '../sim/types';
import { useGame } from '../store/gameStore';
import { LAYOUT } from './layout';
import { daylight, petFocus, petScreen, photo } from './common';
import { PetActor } from './PetActor';
import { Room } from './Room';

export { daylight, timeOverride } from './common';

/** Ajusta el campo de visión para que la estancia quepa también en vertical. */
export function FitFov({ base = 30, refAspect = 1.45 }: { base?: number; refAspect?: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const ref = refAspect;
    const h = Math.tan(THREE.MathUtils.degToRad(base / 2)) * ref;
    cam.fov = aspect >= ref ? base : Math.min(68, THREE.MathUtils.radToDeg(2 * Math.atan(h / aspect)));
    cam.updateProjectionMatrix();
  }, [camera, size, base, refAspect]);
  return null;
}

/** Registra la función de captura: dibuja un fotograma y lo reduce a una imagen ligera para el álbum. */
function PhotoBooth() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    photo.take = () => {
      try {
        gl.render(scene, camera);
        const src = gl.domElement;
        // Encuadre 4:3 centrado en la mascota: ella es la protagonista de la foto.
        const k = src.width / (src.clientWidth || src.width);
        const ch = Math.min(src.height, src.height * 0.62), cw = Math.min(src.width, (ch * 4) / 3);
        const sx = Math.min(src.width - cw, Math.max(0, petScreen.x * k - cw / 2));
        const sy = Math.min(src.height - ch, Math.max(0, petScreen.y * k - ch * 0.55));
        const w = 560, h = 420;
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const g = cv.getContext('2d')!;
        g.fillStyle = document.body.dataset.time === 'night' ? '#3A4670' : '#EAF1E0';
        g.fillRect(0, 0, w, h);
        g.drawImage(src, sx, sy, cw, ch, 0, 0, w, h);
        return cv.toDataURL('image/jpeg', 0.78);
      } catch { return null; }
    };
    return () => { photo.take = null; };
  }, [gl, scene, camera]);
  return null;
}

function Rig({ species }: { species: Species }) {
  const petting = useGame((s) => s.petting);
  const { pos, target } = LAYOUT[species].camera;
  const dist = useMemo(() => new THREE.Vector3(...pos).distanceTo(new THREE.Vector3(...target)), [pos, target]);
  const controls = useRef<any>(null);
  const want = useMemo(() => new THREE.Vector3(), []);
  // La mascota es el centro: el punto de mira se desplaza suavemente hacia ella.
  useFrame((_, dt) => {
    if (!controls.current) return;
    const f = species === 'fish' ? 0.3 : 0.4;
    want.set(target[0] + (petFocus.x - target[0]) * f, target[1] + Math.max(0, petFocus.y - 0.3) * 0.35, target[2] + (petFocus.z - target[2]) * f);
    controls.current.target.lerp(want, 1 - Math.exp(-1.6 * dt));
  });
  return (
    <>
      <FitFov base={32} />
      <OrbitControls
        ref={controls} makeDefault enabled={!petting} enablePan={false}
        minDistance={dist * 0.5} maxDistance={dist * 1.12}
        minPolarAngle={0.72} maxPolarAngle={1.4} minAzimuthAngle={0.1} maxAzimuthAngle={1.4}
        rotateSpeed={0.5} zoomSpeed={0.6} enableDamping dampingFactor={0.12}
      />
    </>
  );
}

const SKY_DAY = new THREE.Color('#A9D3EA'), SKY_DUSK = new THREE.Color('#F2A772'), SKY_NIGHT = new THREE.Color('#1F2A4A');
const SUN_DAY = new THREE.Color('#FFF3DC'), SUN_DUSK = new THREE.Color('#FFB27A');

function World({ species, shadowSize }: { species: Species; shadowSize: number }) {
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const lamp = useRef<THREE.PointLight>(null);
  const sky = useRef<THREE.MeshBasicMaterial>(null);
  const tmp = useMemo(() => new THREE.Color(), []);
  const last = useRef('');
  useFrame((_, dt) => {
    const day = daylight();
    const gs = useGame.getState().save;
    const sleeping = gs.activePet?.sleeping ?? false;
    const curtain = gs.room.curtainClosed ? 0.5 : 1; // con la cortina echada entra menos luz
    const k = 1 - Math.exp(-2 * dt);
    hemi.current.intensity += ((0.28 + 0.62 * day * (0.6 + 0.4 * curtain)) * (sleeping ? 0.75 : 1) - hemi.current.intensity) * k;
    sun.current.intensity += ((0.12 + 1.5 * day) * curtain - sun.current.intensity) * k;
    const dusk = Math.sin(day * Math.PI); // máximo en amanecer/atardecer
    sun.current.color.copy(tmp.copy(SUN_DAY).lerp(SUN_DUSK, dusk * 0.8));
    if (lamp.current) lamp.current.intensity += ((gs.room.lampOn ? (1 - day * 0.75) * (sleeping ? 2.2 : 9) : 0) - lamp.current.intensity) * (1 - Math.exp(-8 * dt));
    if (sky.current) sky.current.color.copy(tmp.copy(SKY_NIGHT).lerp(SKY_DAY, day).lerp(SKY_DUSK, dusk * 0.45));
    const mode = day < 0.35 ? 'night' : 'day';
    if (mode !== last.current) { last.current = mode; document.body.dataset.time = mode; }
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#FFF7E8', '#CDB89A', 0.9]} />
      <directionalLight
        ref={sun} position={[5, 9, 6.5]} intensity={1.5} castShadow
        shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-0.0004} shadow-normalBias={0.04}
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-far={30}
      />
      <Room species={species} sky={sky} lamp={lamp} />
      <PetActor />
    </>
  );
}

/**
 * Activa o desactiva las sombras sin volver a montar la escena: así, si el dispositivo va justo y
 * la calidad baja sola, la mascota no pierde lo que estaba haciendo.
 */
function ShadowSwitch({ on }: { on: boolean }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    if (gl.shadowMap.enabled === on) return;
    gl.shadowMap.enabled = on;
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.needsUpdate = true; }); });
  }, [on, gl, scene]);
  return null;
}

export function GameScene() {
  const species = useGame((s) => s.save.activePet!.species);
  const petId = useGame((s) => s.save.activePet!.id);
  const quality = useGame((s) => s.save.settings.quality);
  const [autoLow, setAutoLow] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const f = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  const profile = quality === 'auto' ? (autoLow ? 'low' : 'medium') : quality;
  const cam = LAYOUT[species].camera;
  return (
    <Canvas
      key={petId}
      shadows="soft"
      dpr={profile === 'low' ? 1 : profile === 'medium' ? [1, 1.5] : [1, 2]}
      frameloop={hidden ? 'never' : 'always'}
      camera={{ fov: 32, position: cam.pos, near: 0.1, far: 60 }}
      gl={{ antialias: profile !== 'low', alpha: true, powerPreference: 'high-performance' }}
    >
      {quality === 'auto' && <PerformanceMonitor onDecline={() => setAutoLow(true)} flipflops={2} />}
      <ShadowSwitch on={profile !== 'low'} />
      <Rig species={species} />
      <PhotoBooth />
      <World species={species} shadowSize={profile === 'high' ? 2048 : 1024} />
    </Canvas>
  );
}
