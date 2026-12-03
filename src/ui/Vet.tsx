// Consulta veterinaria básica (versión simplificada de la fase 1).
// PENDIENTE (fase 3): escena 3D temporal con exploración interactiva y cartilla completa.

import { useEffect, useState } from 'react';
import { VET, type VetResult } from '../sim/engine';
import { useGame } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { t } from '../i18n';

export function Vet({ onClose }: { onClose: () => void }) {
  const pet = useGame((s) => s.save.activePet!);
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  const [checks, setChecks] = useState(0);
  const [result, setResult] = useState<VetResult | null>(null);

  useEffect(() => {
    if (phase !== 1) return;
    if (checks >= 3) { setResult(useGame.getState().vet()); sfx.play('ok'); setPhase(2); return; }
    const id = setTimeout(() => { sfx.play('tap'); setChecks((c) => c + 1); }, 900);
    return () => clearTimeout(id);
  }, [phase, checks]);

  return (
    <div className="modal-back">
      <div className="modal card vet" role="dialog" aria-modal="true" aria-label={t('vet.title')}>
        <header><h2>🩺 {t('vet.title')}</h2></header>
        <div className="modal-body">
          {phase === 0 && (
            <>
              <p>{t('vet.exam', { name: pet.name })}</p>
              <p className="muted">💚 {t('vet.free')}</p>
              <div className="row end">
                <button className="btn" onClick={onClose}>{t('settings.cancel')}</button>
                <button className="btn primary" onClick={() => { sfx.play('tap'); setPhase(1); }}>{t('vet.start')}</button>
              </div>
            </>
          )}
          {phase >= 1 && (
            <ul className="checks">
              {[['❤️', 1], ['👀', 2], ['⚖️', 3]].map(([icon, i]) => (
                <li key={i} className={checks >= (i as number) ? 'done' : ''}>
                  <span aria-hidden>{icon}</span> {t(`vet.check.${i}`, undefined, pet.species)} <b>{checks >= (i as number) ? '✓' : '…'}</b>
                </li>
              ))}
            </ul>
          )}
          {phase === 2 && result && (
            <>
              <p className="note">{result.treated ? '💉 ' : '🌟 '}{t(result.treated ? 'vet.treated' : 'vet.healthy', { name: pet.name })}</p>
              {result.advice.length > 0 && (
                <>
                  <h3>{t('vet.advice')}</h3>
                  <ul className="advice">{result.advice.map((k) => <li key={k}>{t(`vet.advice.${k}`, undefined, pet.species)}</li>)}</ul>
                </>
              )}
              <p className="muted">📅 {t('vet.next', { n: VET.nextCheckDays })}</p>
              <p className="muted">{t('vet.real')}</p>
              <div className="row end"><button className="btn primary" onClick={onClose}>🏡 {t('vet.home')}</button></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
