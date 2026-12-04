// Agenda diaria, resumen semanal y logros. Todo en positivo: sin notas ni comparaciones.

import { useState } from 'react';
import { ACHIEVEMENTS, agendaFor, isTaskDone, weekSummary } from '../sim/progress';
import { useGame } from '../store/gameStore';
import { t } from '../i18n';

const WEEKDAY = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export function Agenda({ onClose }: { onClose: () => void }) {
  const save = useGame((s) => s.save);
  const pet = save.activePet!;
  const [tab, setTab] = useState<'today' | 'week' | 'badges'>('today');
  const tasks = agendaFor(save);
  const done = save.rewards.done;
  const left = tasks.filter((x) => !isTaskDone(x, done)).length;
  const week = weekSummary(save, Date.now());
  const name = (id: string) => t(`task.${id}`, undefined, pet.species).toLowerCase();
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card agenda" role="dialog" aria-modal="true" aria-label={t('agenda.title')}>
        <header><h2>📋 {t('agenda.title')}</h2><button className="round" aria-label={t('settings.close')} onClick={onClose}>✕</button></header>
        <nav className="tabs">
          {(['today', 'week', 'badges'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {k === 'today' ? '☀️' : k === 'week' ? '📅' : '🏅'} {t(`agenda.${k}`)}
            </button>
          ))}
        </nav>
        <div className="modal-body">
          {tab === 'today' && (
            <>
              <p className="muted">{t('agenda.intro', { name: pet.name })}</p>
              <ul className="tasks">
                {tasks.map((x) => {
                  const ok = isTaskDone(x, done);
                  return (
                    <li key={x.id} className={ok ? 'done' : ''}>
                      <span className="task-icon" aria-hidden>{x.icon}</span>
                      <span className="task-name">{t(`task.${x.id}`, undefined, pet.species)}</span>
                      <span className="check" aria-label={ok ? '✓' : ''}>{ok ? '✓' : ''}</span>
                    </li>
                  );
                })}
              </ul>
              <p className={`note ${left ? '' : 'party'}`}>{left ? `💪 ${t('agenda.left', { n: left })}` : `🎉 ${t('agenda.allDone')}`}</p>
              <p className="muted">⭐ {t('agenda.days', { n: save.agendaDays })}</p>
            </>
          )}
          {tab === 'week' && (
            <>
              <div className="week" role="table">
                <div className="week-row head" role="row">
                  <span />
                  {week.days.map((d) => <span key={d.day} role="columnheader" className={d.visited ? 'v' : ''}>{WEEKDAY[new Date(d.day + 'T12:00').getDay()]}</span>)}
                </div>
                {tasks.map((x) => (
                  <div key={x.id} className="week-row" role="row">
                    <span role="rowheader" title={t(`task.${x.id}`, undefined, pet.species)}>{x.icon}</span>
                    {week.days.map((d) => <span key={d.day} role="cell" className={d.tasks.find((q) => q.id === x.id)?.done ? 'on' : ''}>{d.tasks.find((q) => q.id === x.id)?.done ? '✓' : ''}</span>)}
                  </div>
                ))}
              </div>
              {week.visited ? (
                <>
                  <p className="note">🗓️ {t('week.visited', { name: pet.name, n: week.visited })}</p>
                  {week.best && <p>🌟 {t('week.best', { task: name(week.best) })}</p>}
                  <p>{week.remind.length ? `💡 ${t('week.remind', { tasks: week.remind.map(name).join(' y ') })}` : `🎉 ${t('week.perfect')}`}</p>
                </>
              ) : <p className="muted">{t('week.none')}</p>}
            </>
          )}
          {tab === 'badges' && (
            <>
              <p className="muted">{t('ach.count', { n: save.achievements.filter((id) => ACHIEVEMENTS.some((a) => a.id === id)).length, max: ACHIEVEMENTS.length })}</p>
              <div className="badges">
                {ACHIEVEMENTS.map((a) => {
                  const got = save.achievements.includes(a.id);
                  const v = Math.min(a.goal, a.value(save));
                  return (
                    <div key={a.id} className={`badge-card ${got ? 'got' : ''}`}>
                      <span className="badge-icon" aria-hidden>{a.icon}</span>
                      <strong>{t(`ach.${a.id}`)}</strong>
                      <small>{t(`ach.${a.id}.d`)}</small>
                      {got ? <em>✓</em> : a.goal > 1 ? (
                        <div className="bar" role="progressbar" aria-valuenow={v} aria-valuemax={a.goal} aria-label={t('ach.progress', { n: v, max: a.goal })}><i style={{ width: `${(v / a.goal) * 100}%` }} /></div>
                      ) : <em className="muted">{t('ach.locked')}</em>}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Tarjeta de celebración: logro conseguido o agenda completa. */
export function Celebration() {
  const c = useGame((s) => s.celebration);
  if (!c) return null;
  return (
    <div className={`celebration card ${c.kind}`} key={c.id} role="status">
      <div className="confetti" aria-hidden>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 5) * 0.12}s`, background: ['#D98E6A', '#9CAF88', '#7FB8DA', '#F2C76B', '#E79AB0'][i % 5] }} />)}</div>
      <span className="cel-icon" aria-hidden>{c.icon}</span>
      <div>
        <small>{c.kind === 'achievement' ? t('ach.unlocked') : ''}</small>
        <strong>{t(c.title)}</strong>
        {c.sub && <span className="cel-sub">{c.sub.startsWith('+') ? `${c.sub} 🐾` : t(c.sub)}</span>}
      </div>
    </div>
  );
}
