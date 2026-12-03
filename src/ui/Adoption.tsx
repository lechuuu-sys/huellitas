import { useMemo, useState } from 'react';
import { BREEDS, PERSONALITIES, TAG_COLORS } from '../sim/catalog';
import { cleanName } from '../sim/save';
import type { Personality, Sex, Species } from '../sim/types';
import { useGame } from '../store/gameStore';
import { sfx } from '../audio/sfx';
import { t } from '../i18n';
import { drawTag, TAG_SHAPE } from '../three/common';
import { Logo } from './Logo';
import { PreviewStage, WelcomeStage } from '../three/Stage';

const SPECIES_ICON: Record<Species, string> = { dog: '🐶', cat: '🐱', parrot: '🦜', fish: '🐟' };

export function Adoption() {
  const adopt = useGame((s) => s.adopt);
  const hasSlots = useGame((s) => s.slots.length > 0);
  const goHome = useGame((s) => s.goHome);
  const [step, setStep] = useState(0);
  const [species, setSpecies] = useState<Species | null>(null);
  const [breed, setBreed] = useState('');
  const [sex, setSex] = useState<Sex | null>(null);
  const [colorIdx, setColorIdx] = useState(0);
  const [name, setName] = useState('');
  const [tagColor, setTagColor] = useState(TAG_COLORS[0]);
  const personality = useMemo<Personality>(() => PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)], [species]);

  const clean = cleanName(name);
  const tagUrl = useMemo(() => (species && step >= 5 ? drawTag(clean || '…', TAG_SHAPE[species], tagColor).toDataURL() : ''), [species, clean, tagColor, step]);
  const go = (n: number) => { sfx.play('tap'); setStep(n); };
  const pickSpecies = (s: Species) => { setSpecies(s); setBreed(BREEDS[s][0].id); setColorIdx(0); };

  if (step === 0 || !species) {
    return (
      <div className="screen welcome">
        {hasSlots && <button className="btn small back-home" onClick={goHome}>← {t('slots.back')}</button>}
        <header className="brand">
          <Logo />
          <h1>Huellitas</h1>
          <p>{t('app.tagline')}</p>
        </header>
        <div className="welcome-stage"><WelcomeStage selected={species} onSelect={pickSpecies} /></div>
        <div className="card welcome-card" aria-live="polite">
          {species ? (
            <>
              <h2>{SPECIES_ICON[species]} {t(`species.${species}`)}</h2>
              <p>{t(`species.${species}.info`)}</p>
              <button className="btn primary big" onClick={() => go(1)}>{t('welcome.choose')} →</button>
            </>
          ) : (
            <>
              <h2>{t('welcome.title')}</h2>
              <p>👆 {t('welcome.hint')}</p>
              <p className="muted">{t('welcome.one')}</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const breeds = BREEDS[species];
  const br = breeds.find((b) => b.id === breed) ?? breeds[0];
  const canNext = step === 2 ? sex !== null : step === 4 ? clean.length > 0 : true;
  const finish = () => {
    sfx.play('ok');
    adopt({ species, breed: br.id, sex: sex ?? 'f', colorIdx, name: clean, tagColor, personality });
  };

  return (
    <div className="screen adopt">
      <div className="adopt-preview">
        <PreviewStage species={species} breed={br.id} colorIdx={colorIdx} name={step >= 5 ? clean : undefined} tagColor={tagColor} />
        <div className="dots" aria-hidden>{[1, 2, 3, 4, 5, 6].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      </div>
      <div className="card adopt-panel">
        {step === 1 && (
          <>
            <h2>{t('adopt.breed')}</h2>
            <div className="grid">
              {breeds.map((b) => (
                <button key={b.id} className={`choice ${b.id === br.id ? 'on' : ''}`} onClick={() => { sfx.play('tap'); setBreed(b.id); setColorIdx(0); }}>
                  <strong>{b.name}</strong><small>{b.trait}</small>
                </button>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <h2>{t('adopt.sex')}</h2>
            <div className="row">
              {(['f', 'm'] as Sex[]).map((s) => (
                <button key={s} className={`choice wide ${sex === s ? 'on' : ''}`} onClick={() => { sfx.play('tap'); setSex(s); }}>
                  <span className="xl">{s === 'f' ? '♀' : '♂'}</span><strong>{t(`sex.${s}`)}</strong>
                </button>
              ))}
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <h2>{t('adopt.color')}</h2>
            <div className="grid">
              {br.colors.map((c, i) => (
                <button key={c.name} className={`choice ${i === colorIdx ? 'on' : ''}`} onClick={() => { sfx.play('tap'); setColorIdx(i); }}>
                  <span className="swatch" style={{ background: (c.look as any).mask ?? c.look.base, borderColor: (c.look as any).second ?? (c.look as any).belly }} />
                  <strong>{c.name}</strong>
                </button>
              ))}
            </div>
            <p className="muted">✨ {t('adopt.personality', { p: t(`personality.${personality}`).toLowerCase() })}</p>
          </>
        )}
        {step === 4 && (
          <>
            <h2>{t('adopt.name')}</h2>
            <input
              className="name-input" value={name} maxLength={14} autoFocus placeholder={t('adopt.name.ph')} aria-label={t('adopt.name')}
              onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && clean && go(5)}
              autoComplete="off" autoCorrect="off" spellCheck={false}
            />
          </>
        )}
        {step === 5 && (
          <>
            <h2>{t('adopt.tag')}</h2>
            <p>{t(`adopt.tag.${species}`)}</p>
            <img className="tag-preview" src={tagUrl} alt={clean} />
            <div className="row">
              {TAG_COLORS.map((c) => (
                <button key={c} className={`color ${c === tagColor ? 'on' : ''}`} style={{ background: c }} aria-label={c} onClick={() => { sfx.play('tap'); setTagColor(c); }}>
                  {c === tagColor ? '✓' : ''}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 6 && (
          <>
            <h2>🏡 {t('adopt.home')}</h2>
            <p>{t('adopt.home.text', { name: clean })}</p>
            <p className="muted">📅 {t('adopt.home.note')}</p>
          </>
        )}
        <div className="nav">
          <button className="btn" onClick={() => go(step - 1)}>← {t('adopt.back')}</button>
          {step < 6
            ? <button className="btn primary" disabled={!canNext} onClick={() => go(step + 1)}>{t('adopt.next')} →</button>
            : <button className="btn primary big" onClick={finish}>{t('adopt.confirm', { name: clean })}</button>}
        </div>
      </div>
    </div>
  );
}
