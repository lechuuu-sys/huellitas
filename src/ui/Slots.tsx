// Pantalla «Mis mascotas»: varias partidas independientes, cada una con una única mascota.

import { useState } from 'react';
import { MAX_SLOTS, useGame } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { t } from '../i18n';
import { Logo } from './Logo';

const ICON = { dog: '🐶', cat: '🐱', parrot: '🦜', fish: '🐟' } as const;

export function Slots() {
  const slots = useGame((s) => s.slots);
  const open = useGame((s) => s.openSlot);
  const create = useGame((s) => s.newSlot);
  const remove = useGame((s) => s.deleteSlot);
  const [asking, setAsking] = useState<string | null>(null);
  const full = slots.length >= MAX_SLOTS;
  return (
    <div className="screen slots">
      <header className="brand"><Logo /><h1>{t('slots.title')}</h1><p>{t('slots.sub')}</p></header>
      <div className="slot-list">
        {slots.length === 0 && <p className="muted">{t('slots.empty')}</p>}
        {slots.map((s) => (
          <div key={s.id} className="card slot">
            <span className="slot-icon" aria-hidden>{ICON[s.species]}</span>
            <div className="slot-body">
              <strong>{s.name} <span className="sex">{s.sex === 'f' ? '♀' : '♂'}</span></strong>
              <small>{t(`species.${s.species}`)} · {t('hud.day', { n: s.day })} · {t(`stage.${s.stage}`)}</small>
            </div>
            {asking === s.id ? (
              <div className="confirm">
                <p>{t('slots.delete.ask', { name: s.name })}</p>
                <div className="row">
                  <button className="btn small" onClick={() => setAsking(null)}>{t('settings.cancel')}</button>
                  <button className="btn small danger" onClick={() => { remove(s.id); setAsking(null); }}>{t('slots.delete')}</button>
                </div>
              </div>
            ) : (
              <>
                <button className="round" aria-label={`${t('slots.delete')}: ${s.name}`} onClick={() => setAsking(s.id)}>🗑️</button>
                <button className="btn primary" onClick={() => { sfx.unlock(); sfx.play('ok'); void open(s.id); }}>{t('slots.play')} →</button>
              </>
            )}
          </div>
        ))}
      </div>
      {full
        ? <p className="muted">{t('slots.full', { n: MAX_SLOTS })}</p>
        : <button className="btn big" onClick={() => { sfx.unlock(); sfx.play('tap'); create(); }}>➕ {t('slots.new')}</button>}
    </div>
  );
}
