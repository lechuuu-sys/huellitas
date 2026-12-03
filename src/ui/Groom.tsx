// Baño por gestos (perro y gato): se arrastra el jabón, luego la manguera y por último el secador
// sobre la mascota. La escena refleja el progreso (espuma, agua, aire) a través de `groomFx`.

import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { t } from '../i18n';
import { groomFx, petScreen } from '../three/common';

type Tool = 'soap' | 'hose' | 'dryer';
const TOOLS: { id: Tool; icon: string }[] = [{ id: 'soap', icon: '🧼' }, { id: 'hose', icon: '🚿' }, { id: 'dryer', icon: '💨' }];
/** Píxeles de frotado necesarios para completar cada paso. */
const RUB = 1500;

export function Groom({ onClose }: { onClose: () => void }) {
  const name = useGame((s) => s.save.activePet!.name);
  const species = useGame((s) => s.save.activePet!.species);
  const [stage, setStage] = useState(0);
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState<Tool | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [wrong, setWrong] = useState(false);
  const st = useRef({ stage: 0, progress: 0, held: null as Tool | null, x: 0, y: 0, lastSound: 0, done: false });

  useEffect(() => {
    Object.assign(groomFx, { active: true, foam: 0, wet: 0, tool: null, rubbing: false });
    return () => { Object.assign(groomFx, { active: false, foam: 0, wet: 0, tool: null, rubbing: false }); };
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const s = st.current;
      if (!s.held || s.done) return;
      const d = Math.hypot(e.clientX - s.x, e.clientY - s.y);
      s.x = e.clientX; s.y = e.clientY;
      setPos({ x: s.x, y: s.y });
      const over = Math.hypot(s.x - petScreen.x, s.y - petScreen.y) < petScreen.r + 30;
      const right = s.held === TOOLS[s.stage].id;
      groomFx.rubbing = over && right;
      setWrong(over && !right);
      if (!over || !right) return;
      s.progress = Math.min(1, s.progress + d / RUB);
      if (s.stage === 0) groomFx.foam = s.progress;
      else if (s.stage === 1) { groomFx.foam = 1 - s.progress; groomFx.wet = 1; }
      else groomFx.wet = 1 - s.progress;
      const now = performance.now();
      if (now - s.lastSound > 380) { s.lastSound = now; sfx.play(s.stage === 0 ? 'clean' : s.stage === 1 ? 'water' : 'tap'); }
      setProgress(s.progress);
      if (s.progress >= 1) {
        sfx.play('ok');
        if (s.stage < 2) { s.stage++; s.progress = 0; setStage(s.stage); setProgress(0); groomFx.rubbing = false; }
        else { s.done = true; groomFx.rubbing = false; useGame.getState().finishGroom(); setStage(3); setTimeout(onClose, 1300); }
      }
    };
    const up = () => { st.current.held = null; groomFx.tool = null; groomFx.rubbing = false; setHeld(null); setWrong(false); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [onClose]);

  const grab = (tool: Tool) => (e: React.PointerEvent) => {
    e.preventDefault();
    sfx.unlock(); sfx.play('tap');
    Object.assign(st.current, { held: tool, x: e.clientX, y: e.clientY });
    groomFx.tool = tool;
    setHeld(tool); setPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <div className="groom">
      <div className="groom-top card" role="status">
        <strong>🛁 {t('groom.title')}</strong>
        <p>{stage < 3 ? t(`groom.step.${stage}`, { name }) : `✨ ${t('groom.done')}`}</p>
        {wrong && stage < 3 && <p className="groom-wrong">{t('groom.wrong', { tool: t(`groom.${TOOLS[stage].id}`).toLowerCase() })}</p>}
        <div className="steps">
          {TOOLS.map((tool, i) => (
            <div key={tool.id} className={`step ${i < stage ? 'done' : i === stage ? 'now' : ''}`}>
              <span aria-hidden>{i < stage ? '✓' : tool.icon}</span>
              <div className="bar"><i style={{ width: `${i < stage ? 100 : i === stage ? progress * 100 : 0}%` }} /></div>
            </div>
          ))}
        </div>
        <small className="muted">{t(`groom.note.${species}`)}</small>
      </div>
      <div className="groom-tray card">
        {TOOLS.map((tool, i) => (
          <button key={tool.id} className={`tool ${i === stage ? 'now' : ''} ${held === tool.id ? 'held' : ''}`} onPointerDown={grab(tool.id)} aria-label={t(`groom.${tool.id}`)}>
            <span className="tool-icon" aria-hidden>{tool.icon}</span>
            <span>{t(`groom.${tool.id}`)}</span>
          </button>
        ))}
        <button className="btn small" onClick={onClose}>{t('groom.exit')}</button>
      </div>
      {held && <span className="tool-cursor" style={{ left: pos.x, top: pos.y }} aria-hidden>{TOOLS.find((x) => x.id === held)!.icon}</span>}
    </div>
  );
}
