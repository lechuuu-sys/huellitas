import { useRef, useState } from 'react';
import type { Settings as S } from '../sim/types';
import { useGame } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { t } from '../i18n';

function Toggle({ label, help, value, onChange }: { label: string; help?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="setting">
      <span><strong>{label}</strong>{help && <small>{help}</small>}</span>
      <button role="switch" aria-checked={value} className={`switch ${value ? 'on' : ''}`} onClick={() => { sfx.play('tap'); onChange(!value); }}>
        <i /><b>{value ? t('on') : t('off')}</b>
      </button>
    </label>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="setting col">
      <strong>{label}</strong>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button key={v} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => { sfx.play('tap'); onChange(v); }}>{l}</button>
        ))}
      </div>
    </div>
  );
}

export function Settings({ onClose }: { onClose: () => void }) {
  const s = useGame((st) => st.save.settings);
  const name = useGame((st) => st.save.activePet?.name ?? '');
  const recovered = useGame((st) => st.recovered);
  const set = useGame((st) => st.setSettings);
  const [exported, setExported] = useState('');
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const doExport = () => {
    const text = useGame.getState().exportText();
    setExported(text);
    try { // descarga directa donde el navegador lo permite; si no, queda el texto para copiar
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = `huellitas-${name || 'partida'}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch { /* se usa el cuadro de texto */ }
  };
  const doImport = (text: string) => {
    try { useGame.getState().importText(text); setMsg(`✅ ${t('settings.imported')}`); setPasted(''); }
    catch (e) { setMsg(`⚠️ ${(e as Error).message}`); }
  };
  const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={t('settings.title')}>
        <header><h2>⚙️ {t('settings.title')}</h2><button className="round" aria-label={t('settings.close')} onClick={onClose}>✕</button></header>
        <div className="modal-body">
          {recovered && <p className="note">🛟 {t('settings.recovered')}</p>}
          <Toggle label={`🏖️ ${t('settings.vacation')}`} help={t('settings.vacation.help')} value={s.vacation} onChange={(v) => set({ vacation: v })} />
          <Segmented label={t('settings.intensity')} value={s.intensity} onChange={(v) => set({ intensity: v })}
            options={[['soft', t('intensity.soft')], ['normal', t('intensity.normal')], ['high', t('intensity.high')]]} />
          <div className="setting">
            <strong>🌙 {t('settings.night')}</strong>
            <span className="row">
              <label>{t('settings.night.from')} <select value={s.nightStart} onChange={(e) => set({ nightStart: +e.target.value })}>{hours(18, 23).map((h) => <option key={h} value={h}>{h}:00</option>)}</select></label>
              <label>{t('settings.night.to')} <select value={s.nightEnd} onChange={(e) => set({ nightEnd: +e.target.value })}>{hours(6, 10).map((h) => <option key={h} value={h}>{h}:00</option>)}</select></label>
            </span>
          </div>
          <Segmented label={t('settings.quality')} value={s.quality} onChange={(v) => set({ quality: v as S['quality'] })}
            options={[['auto', t('quality.auto')], ['low', t('quality.low')], ['medium', t('quality.medium')], ['high', t('quality.high')]]} />
          <Toggle label={`🎵 ${t('settings.music')}`} value={s.music} onChange={(v) => set({ music: v })} />
          <Toggle label={`🔊 ${t('settings.sfx')}`} value={s.sfx} onChange={(v) => set({ sfx: v })} />
          <Toggle label={t('settings.motion')} value={s.reducedMotion} onChange={(v) => set({ reducedMotion: v })} />
          <Toggle label={t('settings.text')} value={s.textScale > 1} onChange={(v) => set({ textScale: v ? 1.2 : 1 })} />

          <h3>💾 {t('settings.backup')}</h3>
          <p className="muted">{t('settings.backup.help')}</p>
          <div className="row">
            <button className="btn" onClick={doExport}>⬇️ {t('settings.export')}</button>
            <button className="btn" onClick={() => file.current?.click()}>📂 {t('settings.file')}</button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) doImport(await f.text()); e.target.value = ''; }} />
          </div>
          {exported && (
            <div className="io">
              <textarea readOnly value={exported} rows={3} onFocus={(e) => e.target.select()} aria-label={t('settings.export')} />
              <button className="btn small" onClick={async () => { try { await navigator.clipboard.writeText(exported); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* seleccionar a mano */ } }}>
                {copied ? t('settings.copied') : `📋 ${t('settings.copy')}`}
              </button>
            </div>
          )}
          <div className="io">
            <textarea value={pasted} rows={2} placeholder={t('settings.paste')} onChange={(e) => setPasted(e.target.value)} aria-label={t('settings.import')} />
            <button className="btn small" disabled={!pasted.trim()} onClick={() => doImport(pasted)}>{t('settings.load')}</button>
          </div>
          {msg && <p className="note" role="status">{msg}</p>}

          <h3>🧹 {t('settings.reset')}</h3>
          {confirmReset ? (
            <div className="confirm">
              <p>{t('settings.reset.ask', { name })}</p>
              <div className="row">
                <button className="btn" onClick={() => setConfirmReset(false)}>{t('settings.cancel')}</button>
                <button className="btn danger" onClick={() => { useGame.getState().reset(); onClose(); }}>{t('settings.reset.yes')}</button>
              </div>
            </div>
          ) : <button className="btn" onClick={() => setConfirmReset(true)}>{t('settings.reset')}…</button>}
        </div>
      </div>
    </div>
  );
}
