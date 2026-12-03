// Álbum de recuerdos: fotos de la escena 3D, momentos importantes y generaciones anteriores.

import { useState } from 'react';
import { MAX_PHOTOS } from '../sim/types';
import { useGame } from '../store/gameStore';
import { t } from '../i18n';

const ICON: Record<string, string> = {
  adoption: '🏡', 'first-feed': '🥣', 'first-water': '💧', 'first-clean': '🛁', 'first-play': '🎾', 'first-vet': '🩺',
  'first-photo': '📷', 'stage-child': '🌱', 'stage-adult': '🌳',
};
const date = (at: number) => new Date(at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

export function Album({ onClose }: { onClose: () => void }) {
  const photos = useGame((s) => s.save.photos);
  const memories = useGame((s) => s.save.memories);
  const archive = useGame((s) => s.save.archive);
  const species = useGame((s) => s.save.activePet!.species);
  const remove = useGame((s) => s.deletePhoto);
  const [tab, setTab] = useState<'photos' | 'moments' | 'family'>('photos');
  const [open, setOpen] = useState<string | null>(null);
  const big = photos.find((p) => p.id === open);
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card album" role="dialog" aria-modal="true" aria-label={t('album.title')}>
        <header><h2>📖 {t('album.title')}</h2><button className="round" aria-label={t('settings.close')} onClick={onClose}>✕</button></header>
        <nav className="tabs">
          {(['photos', 'moments', 'family'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setOpen(null); }}>
              {k === 'photos' ? '📷' : k === 'moments' ? '⭐' : '🌳'} {t(`album.${k}`)}
            </button>
          ))}
        </nav>
        <div className="modal-body">
          {tab === 'photos' && (big ? (
            <figure className="photo-big">
              <img src={big.data} alt={t('album.day', { name: big.petName, n: big.day })} />
              <figcaption>{t('album.day', { name: big.petName, n: big.day })} · {date(big.at)}</figcaption>
              <div className="row end">
                <button className="btn small danger" onClick={() => { remove(big.id); setOpen(null); }}>🗑️ {t('album.delete')}</button>
                <button className="btn small" onClick={() => setOpen(null)}>← {t('album.photos')}</button>
              </div>
            </figure>
          ) : (
            <>
              <p className="muted">{photos.length ? t('album.count', { n: photos.length, max: MAX_PHOTOS }) : t('album.nophotos')}</p>
              <div className="photo-grid">
                {[...photos].reverse().map((p) => (
                  <button key={p.id} className="photo" onClick={() => setOpen(p.id)} aria-label={t('album.day', { name: p.petName, n: p.day })}>
                    <img src={p.data} alt="" /><span>{t('hud.day', { n: p.day })}</span>
                  </button>
                ))}
              </div>
            </>
          ))}
          {tab === 'moments' && (
            <ol className="timeline">
              {[...memories].reverse().map((m) => (
                <li key={m.id}>
                  <span className="tl-icon" aria-hidden>{ICON[m.type] ?? '⭐'}</span>
                  <div><strong>{t(`mem.${m.type}`, undefined, species)}</strong><small>{m.petName} · {date(m.at)}</small></div>
                </li>
              ))}
            </ol>
          )}
          {tab === 'family' && (archive.length === 0
            ? <p className="muted">🌳 {t('album.nofamily')}</p>
            : <ol className="timeline">{archive.map((p) => <li key={p.id}><span className="tl-icon" aria-hidden>🐾</span><div><strong>{p.name}</strong><small>{t(`species.${p.species}`)} · {date(p.adoptedAt)}</small></div></li>)}</ol>)}
        </div>
      </div>
    </div>
  );
}
