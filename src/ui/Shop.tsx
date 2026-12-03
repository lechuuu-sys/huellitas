// Tienda e inventario. Panel lateral: la estancia queda a la vista y cada compra se ve al momento.

import { useState } from 'react';
import { CATEGORIES, compatible, countOf, isEquipped, ITEMS, owns, type Category, type Item } from '../sim/shop';
import { useGame } from '../store/gameStore';
import { t } from '../i18n';
import { Paw } from './Logo';

const CAT_ICON: Record<Category, string> = { food: '🥣', treats: '🍪', toys: '🎾', hygiene: '🧴', collars: '🏷️', beds: '🛏️', bowls: '🍽️', deco: '🎨', bird: '🪺', aquarium: '🏰' };

function Product({ item }: { item: Item }) {
  const save = useGame((s) => s.save);
  const buy = useGame((s) => s.buy);
  const equip = useGame((s) => s.equip);
  const use = useGame((s) => s.useItem);
  const owned = owns(save, item);
  const n = countOf(save, item.id);
  const short = item.price - save.credits;
  const isColor = item.value.startsWith('#');
  return (
    <div className={`product ${isEquipped(save, item) ? 'on' : ''}`}>
      <div className={`product-preview ${isColor ? 'tinted' : ''}`} style={isColor ? { background: item.value } : undefined} aria-hidden><span>{item.icon}</span></div>
      <div className="product-body">
        <strong>{item.name}</strong>
        <small>{item.desc}</small>
        <span className="price">{item.price === 0 ? t('shop.free') : <><Paw size={15} /> {item.price}</>}{item.consumable && n > 0 ? ` · ${t('shop.have', { n })}` : ''}</span>
      </div>
      <div className="product-actions">
        {item.consumable ? (
          <>
            {n > 0 && <button className="btn small primary" onClick={() => use(item.id)}>{t('shop.give')}</button>}
            <button className="btn small" disabled={short > 0} onClick={() => buy(item.id)}>{short > 0 ? t('shop.short', { n: short }) : t('shop.buy')}</button>
          </>
        ) : item.play ? (
          owned ? <span className="badge">✓ {t('shop.inroom')}</span>
            : <button className="btn small" disabled={short > 0} onClick={() => buy(item.id)}>{short > 0 ? t('shop.short', { n: short }) : t('shop.buy')}</button>
        ) : !item.slot ? null : isEquipped(save, item) ? (
          <span className="badge">✓ {t('shop.equipped')}</span>
        ) : owned ? (
          <button className="btn small primary" onClick={() => equip(item.id)}>{t('shop.equip')}</button>
        ) : (
          <button className="btn small" disabled={short > 0} onClick={() => buy(item.id)}>{short > 0 ? t('shop.short', { n: short }) : t('shop.buy')}</button>
        )}
      </div>
    </div>
  );
}

export function Shop({ onClose }: { onClose: () => void }) {
  const species = useGame((s) => s.save.activePet!.species);
  const credits = useGame((s) => s.save.credits);
  const save = useGame((s) => s.save);
  const forPet = ITEMS.filter((i) => compatible(i, species)); // nunca se ofrecen productos de otra especie
  const cats = CATEGORIES.filter((c) => forPet.some((i) => i.category === c));
  const [tab, setTab] = useState<Category | 'mine' | 'all'>('all');
  const list = tab === 'mine'
    ? forPet.filter((i) => ((i.slot || i.play) && i.price > 0 && owns(save, i)) || (i.consumable && countOf(save, i.id) > 0))
    : tab === 'all' ? [] : forPet.filter((i) => i.category === tab);
  return (
    <aside className="sheet card" role="dialog" aria-label={t('shop.title')}>
      <header>
        <h2>🛍️ {t('shop.title')}</h2>
        <div className="pill credits small"><Paw size={16} /><strong>{credits}</strong></div>
        <button className="round" aria-label={t('settings.close')} onClick={onClose}>✕</button>
      </header>
      <p className="muted sheet-note">{t('shop.for', { species: t(`species.${species}`).toLowerCase() })}. {t('shop.live')}</p>
      <nav className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>📋 {t('shop.all')}</button>
        <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>🎒 {t('shop.mine')}</button>
        {cats.map((c) => (
          <button key={c} role="tab" aria-selected={tab === c} className={tab === c ? 'on' : ''} onClick={() => setTab(c)}>{CAT_ICON[c]} {t(`cat.${c}`)}</button>
        ))}
      </nav>
      <div className="products">
        {tab === 'all' && cats.map((c) => (
          <section key={c} className="shop-section">
            <h3>{CAT_ICON[c]} {t(`cat.${c}`)}</h3>
            {forPet.filter((i) => i.category === c).map((i) => <Product key={i.id} item={i} />)}
          </section>
        ))}
        {tab === 'mine' && list.length === 0 && <p className="muted">{t('shop.empty')}</p>}
        {list.map((i) => <Product key={i.id} item={i} />)}
      </div>
    </aside>
  );
}
