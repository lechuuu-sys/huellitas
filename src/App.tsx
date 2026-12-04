import { useEffect } from 'react';
import { flushSave, useGame } from './store/gameStore';
import { music, sfx } from './audio/sfx';
import { getBreed } from './sim/catalog';
import { stageOf } from './sim/engine';
import { t } from './i18n';
import { GameScene } from './three/Scene';
import { Adoption } from './ui/Adoption';
import { Hud } from './ui/Hud';
import { Logo } from './ui/Logo';
import { Slots } from './ui/Slots';
import { WalkScreen } from './three/Walk';

export function App() {
  const ready = useGame((s) => s.ready);
  const hasPet = useGame((s) => !!s.save.activePet);
  const slotId = useGame((s) => s.slotId);
  const walking = useGame((s) => s.walking);
  const textScale = useGame((s) => s.save.settings.textScale);
  const reduced = useGame((s) => s.save.settings.reducedMotion);
  const sfxOn = useGame((s) => s.save.settings.sfx);
  const musicOn = useGame((s) => s.save.settings.music);
  // Voz de la mascota: más aguda de cachorro; las razas pequeñas, siempre igual; el bulldog, grave y ronco.
  const voiceKey = useGame((s) => { const p = s.save.activePet; return p ? `${p.species}|${p.breed}|${stageOf(p)}` : ''; });

  useEffect(() => {
    void useGame.getState().init();
    // La simulación NO depende de este temporizador: solo refresca la pantalla.
    // El estado real se recalcula siempre a partir de la marca temporal guardada.
    const id = setInterval(() => !document.hidden && useGame.getState().tick(), 5000);
    const onVis = () => { if (document.hidden) flushSave(); else { useGame.getState().tick(); sfx.unlock(); } };
    const unlock = () => sfx.unlock();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flushSave);
    // iOS solo acepta arrancar el audio en ciertos gestos (touchend, click…); pointerdown no vale.
    const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
    GESTURES.forEach((g) => window.addEventListener(g, unlock, { capture: true, passive: true }));
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flushSave);
      GESTURES.forEach((g) => window.removeEventListener(g, unlock, { capture: true }));
    };
  }, []);

  useEffect(() => { document.documentElement.style.fontSize = `${16 * textScale}px`; }, [textScale]);
  useEffect(() => { document.body.classList.toggle('reduced', reduced); }, [reduced]);
  useEffect(() => { sfx.enabled = sfxOn; }, [sfxOn]);
  useEffect(() => { music.setEnabled(musicOn); }, [musicOn]);
  useEffect(() => {
    if (!voiceKey) return;
    const [species, breedId, stage] = voiceKey.split('|') as [any, string, string];
    const kind = getBreed(species, breedId).voice ?? 'normal';
    const age = stage === 'baby' ? 1.45 : stage === 'child' ? 1.2 : 1;
    sfx.setVoice({ species, kind, breed: breedId, stage: stage as any, pitch: age * (kind === 'gruff' ? 0.78 : 1) });
  }, [voiceKey]);

  if (!ready) return <div className="screen loading"><Logo /><p>{t('app.loading')}</p></div>;
  if (!slotId) return <Slots />;
  if (!hasPet) return <Adoption />;
  if (walking) return <WalkScreen key={slotId} />;
  return (
    <div className="screen game" key={slotId}>
      <div className="scene"><GameScene /></div>
      <Hud />
    </div>
  );
}
