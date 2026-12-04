import { useEffect, useRef, useState } from 'react';
import { ageDay, ALL_NEEDS, mostUrgent, needStatus, stageOf } from '../sim/engine';
import { petScreen } from '../three/common';
import type { ActionKind, NeedKey, Species } from '../sim/types';
import { useGame } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { t } from '../i18n';
import { Logo, Paw } from './Logo';
import { Settings } from './Settings';
import { DebugPanel } from './DebugPanel';
import { Vet } from './Vet';
import { Shop } from './Shop';
import { Groom } from './Groom';
import { Album } from './Album';
import { Agenda, Celebration } from './Agenda';
import { agendaFor, isTaskDone } from '../sim/progress';
import { FULL_THRESHOLD } from '../sim/config';

const NEED_ICON: Record<NeedKey, string> = { food: '🥣', water: '💧', rest: '😴', fun: '🎾', hygiene: '🫧', health: '❤️' };
type BarAction = Exclude<ActionKind, 'pet' | 'tidy' | 'walk'>;
const ACTION_ICON: Record<Species, Record<BarAction, string>> = {
  dog: { feed: '🥣', water: '💧', clean: '🛁', play: '🎾', sleep: '🌙' },
  cat: { feed: '🥣', water: '💧', clean: '✨', play: '🧶', sleep: '🌙' },
  parrot: { feed: '🌻', water: '💧', clean: '💦', play: '🔔', sleep: '🌙' },
  fish: { feed: '🥣', water: '💧', clean: '🧽', play: '⭕', sleep: '🌙' },
};
const ACTIONS: BarAction[] = ['feed', 'water', 'clean', 'play', 'sleep'];

function Needs() {
  const needs = useGame((s) => s.save.activePet!.needs);
  const species = useGame((s) => s.save.activePet!.species);
  return (
    <aside className="needs card" aria-label={t('hud.needs')}>
      {ALL_NEEDS.map((k) => {
        const v = Math.round(needs[k]);
        const st = needStatus(v);
        return (
          <div key={k} className={`need ${st}`}>
            <span className="need-icon" aria-hidden>{NEED_ICON[k]}</span>
            <div className="need-body">
              <div className="need-label"><span>{t(`need.${k}`, undefined, species)}</span><em>{t(`status.${st}`)}</em></div>
              <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={t(`need.${k}`, undefined, species)}>
                <i style={{ width: `${v}%` }} />
              </div>
            </div>
          </div>
        );
      })}
    </aside>
  );
}

/** El pez piensa en gambitas y en que le limpien la pecera. */
const FISH_THOUGHT: Partial<Record<NeedKey, string>> = { food: '🦐', hygiene: '🧽' };
const THOUGHT: Record<NeedKey, string> = { food: '🍖', water: '💧', rest: '😴', fun: '🎾', hygiene: '🤢', health: '🤒' };

/** Nube de pensamiento sobre la cabeza de la mascota: muestra con un emoji la necesidad que tiene más baja. */
function Thought({ hidden }: { hidden: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const need = useGame((s) => { const p = s.save.activePet!; return p.sleeping ? null : mostUrgent(p); });
  const fish = useGame((s) => s.save.activePet!.species === 'fish');
  const own = useGame((s) => s.thought); // lo que piensa por iniciativa propia (🦮 junto a la puerta, 🍖 con el plato)
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (el.current) el.current.style.transform = `translate(${petScreen.x + petScreen.r * 0.55}px, ${petScreen.y - petScreen.r * 1.75}px)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  if ((!need && !own) || hidden) return null;
  return <div ref={el} className={`thought ${own ? 'own' : ''}`} role="status" aria-label={need ? t(`need.${need}`) : ''}><span>{own ?? (fish && need ? FISH_THOUGHT[need] ?? THOUGHT[need] : THOUGHT[need!])}</span></div>;
}

function Hearts() {
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  useEffect(() => {
    let id = 0;
    const on = (e: Event) => {
      const { x, y } = (e as CustomEvent).detail;
      const h = { id: ++id, x, y };
      setHearts((l) => [...l.slice(-6), h]);
      setTimeout(() => setHearts((l) => l.filter((q) => q.id !== h.id)), 1100);
    };
    window.addEventListener('huellitas:heart', on);
    return () => window.removeEventListener('huellitas:heart', on);
  }, []);
  return <>{hearts.map((h) => <span key={h.id} className="heart" style={{ left: h.x, top: h.y }} aria-hidden>💛</span>)}</>;
}

function Tutorial() {
  const name = useGame((s) => s.save.activePet!.name);
  const species = useGame((s) => s.save.activePet!.species);
  const event = useGame((s) => s.event);
  const finish = useGame((s) => s.finishTutorial);
  const [step, setStep] = useState(1);
  useEffect(() => {
    if (!event) return;
    if (step === 1 && (event.kind === 'pet' || event.kind === 'attention' || event.kind === 'goto')) { sfx.play('ok'); setStep(2); }
    else if (step === 2 && event.kind === 'feed') { sfx.play('ok'); setStep(3); }
  }, [event]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`tutorial card step${step}`} role="status">
      <span className="tutorial-icon" aria-hidden>{step === 1 ? '👆' : step === 2 ? '🥣' : '📊'}</span>
      <p>{t(`tutorial.${step}`, { name }, step === 1 ? species : undefined)}</p>
      {step === 3
        ? <button className="btn primary" onClick={finish}>{t('tutorial.done')}</button>
        : <button className="btn small" onClick={finish}>{t('tutorial.skip')}</button>}
    </div>
  );
}

export function Hud() {
  const pet = useGame((s) => s.save.activePet!);
  const credits = useGame((s) => s.save.credits);
  const vacation = useGame((s) => s.save.settings.vacation);
  const done = useGame((s) => s.save.rewards.done);
  const tutorialDone = useGame((s) => s.save.tutorialDone);
  const bubble = useGame((s) => s.bubble);
  const toast = useGame((s) => s.toast);
  const act = useGame((s) => s.act);
  const goHome = useGame((s) => s.goHome);
  const skipSleep = useGame((s) => s.skipSleep);
  const [skipping, setSkipping] = useState(false);
  const [settings, setSettings] = useState(false);
  const [vet, setVet] = useState(false);
  const [shop, setShop] = useState(false);
  const [groom, setGroom] = useState(false);
  const [album, setAlbum] = useState(false);
  const [agenda, setAgenda] = useState(false);
  const pending = useGame((s) => agendaFor(s.save).filter((x) => !isTaskDone(x, s.save.rewards.done)).length);
  const [flash, setFlash] = useState(0);
  const takePhoto = useGame((s) => s.takePhoto);
  const roomId = useGame((s) => s.save.room.current);
  const command = useGame((s) => s.command);
  const startWalk = useGame((s) => s.startWalk);
  const walker = pet.species === 'dog' || pet.species === 'cat';
  const groomReq = useGame((s) => s.groomReq);
  const say = useGame((s) => s.say);
  /** Perro y gato se bañan por gestos; loro y pez mantienen su limpieza directa. */
  useEffect(() => { // botón «Aseo» o toque en la bañera
    if (!groomReq) return;
    const p = useGame.getState().save.activePet!;
    if (p.sleeping) say('💤', 'bubble.asleep', 2500);
    else if (p.needs.hygiene >= FULL_THRESHOLD) act('clean'); // ya está limpio: dice que no
    else { sfx.play('tap'); setShop(false); setGroom(true); }
  }, [groomReq]); // eslint-disable-line react-hooks/exhaustive-deps
  const onAction = (a: BarAction) => {
    sfx.unlock();
    if (a === 'clean') useGame.getState().requestClean();
    else act(a);
  };
  const stage = stageOf(pet);

  return (
    <div className="hud">
      <header className="top">
        <div className="pill id">
          <Logo size={44} />
          <div>
            <strong>{pet.name} <span className="sex" aria-label={t(`sex.${pet.sex}`)}>{pet.sex === 'f' ? '♀' : '♂'}</span></strong>
            <small>{t('hud.day', { n: ageDay(pet) })} · {t(`stage.${stage}`)}</small>
          </div>
        </div>
        {pet.species !== 'fish' && (
          <nav className="rooms pill" aria-label={t('room.title')}>
            {(['living', 'bedroom', 'bathroom'] as const).map((r) => (
              <button key={r} className={r === roomId ? 'on' : ''} aria-current={r === roomId} onClick={() => { sfx.play('tap'); command('room', { target: r }); }}>
                <span aria-hidden>{r === 'living' ? '🛋️' : r === 'bedroom' ? '🛏️' : '🛁'}</span><strong>{t(`room.${r}`)}</strong>
              </button>
            ))}
          </nav>
        )}
        <div className="spacer" />
        <div className="pill credits" aria-label={`${credits} ${t('hud.credits')}`}><Paw /><strong>{credits}</strong></div>
        <button className="round badge-btn" aria-label={t('agenda.title')} onClick={() => { sfx.play('tap'); setAgenda(true); }}>
          📋{pending > 0 && <i className="count">{pending}</i>}
        </button>
        <button className="round" aria-label={t('album.photo')} onClick={() => { sfx.unlock(); if (takePhoto()) setFlash(Date.now()); }}>📷</button>
        <button className="round" aria-label={t('album.title')} onClick={() => { sfx.play('tap'); setAlbum(true); }}>📖</button>
        <button className="round" aria-label={t('slots.back')} onClick={() => { sfx.play('tap'); goHome(); }}>🏠</button>
        <button className="round" aria-label={t('hud.settings')} onClick={() => { sfx.play('tap'); setSettings(true); }}>⚙️</button>
      </header>

      <Needs />

      <div className="center-msgs" aria-live="polite">
        {vacation && <div className="banner">🏖️ {t('hud.vacation')}</div>}
        {pet.sleeping && (
          <div className="sleep-card card">
            <span>{skipping ? `🌙 ${t('sleep.skipping')}` : `💤 ${t('sleep.info', { name: pet.name })}`}</span>
            <button className="btn primary" disabled={skipping} onClick={() => { sfx.unlock(); sfx.play('sleep'); setSkipping(true); setTimeout(() => { skipSleep(); setSkipping(false); }, 1800); }}>
              ⏩ {t('sleep.skip')}
            </button>
          </div>
        )}
        {skipping && <div className="night-veil" aria-hidden />}
        {bubble && (
          <div className="bubble" key={bubble.id}>
            <span aria-hidden>{bubble.icon}</span> {t(bubble.key, undefined, pet.species)}
          </div>
        )}
      </div>

      <nav className="actions" style={groom ? { visibility: 'hidden' } : undefined}>
        {ACTIONS.map((a) => {
          const label = a === 'sleep' && pet.sleeping ? t('action.wake') : t(`action.${a}`, undefined, pet.species);
          const icon = a === 'sleep' && pet.sleeping ? '☀️' : ACTION_ICON[pet.species][a];
          return (
            <button key={a} className={`action ${a}`} onClick={() => onAction(a)}>
              <span className="action-icon" aria-hidden>{icon}</span>
              <span>{label}</span>
              {done[a] ? <i className="tick" aria-label="✓">✓</i> : null}
            </button>
          );
        })}
        {walker && (
          <button className="action walk" onClick={() => { sfx.unlock(); setShop(false); startWalk(); }}>
            <span className="action-icon" aria-hidden>🦮</span>
            <span>{t('action.walk')}</span>
            {done.walk ? <i className="tick" aria-label="✓">✓</i> : null}
          </button>
        )}
        <button className="action vet" onClick={() => { sfx.unlock(); sfx.play('tap'); setVet(true); }}>
          <span className="action-icon" aria-hidden>🩺</span>
          <span>{t('action.vet')}</span>
        </button>
        <button className="action shop" onClick={() => { sfx.unlock(); sfx.play('tap'); setShop(!shop); }}>
          <span className="action-icon" aria-hidden>🛍️</span>
          <span>{t('action.shop')}</span>
        </button>
      </nav>

      {toast && <div className="toast" key={toast.id}>{toast.icon === '🐾' ? <Paw size={18} /> : <span aria-hidden>{toast.icon}</span>} {t(toast.text)}</div>}
      <Thought hidden={groom || shop || album || settings || vet || agenda} />
      <Hearts />
      {!tutorialDone && <Tutorial />}
      {settings && <Settings onClose={() => setSettings(false)} />}
      {vet && <Vet onClose={() => setVet(false)} />}
      {shop && <Shop onClose={() => setShop(false)} />}
      {groom && <Groom onClose={() => setGroom(false)} />}
      {album && <Album onClose={() => setAlbum(false)} />}
      {agenda && <Agenda onClose={() => setAgenda(false)} />}
      <Celebration />
      {flash > 0 && <div className="flash" key={flash} aria-hidden />}
      {__DEBUG__ && <DebugPanel />}
    </div>
  );
}
