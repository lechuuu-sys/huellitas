// Tienda, inventario y objetos equipables. Funciones puras sobre SaveGame.
// Todos los precios salen de la tabla central ECONOMY.prices.

import { DEFAULT_ROOM, ECONOMY, FULL_THRESHOLD, WASTE } from './config';
import { advance, clamp, dayKey, spend } from './engine';
import { TAG_COLORS } from './catalog';
import type { SaveGame, Species } from './types';

export type Slot = 'wall' | 'floor' | 'rug' | 'bed' | 'bowl' | 'toy' | 'collar' | 'aqua' | 'rest';
export type Category = 'food' | 'treats' | 'toys' | 'hygiene' | 'collars' | 'beds' | 'bowls' | 'deco' | 'bird' | 'aquarium';
export const CATEGORIES: Category[] = ['food', 'treats', 'toys', 'hygiene', 'collars', 'beds', 'bowls', 'deco', 'bird', 'aquarium'];

export interface Item {
  id: string;
  name: string;
  desc: string;
  category: Category;
  price: number;
  species: Species[];
  /** Equipable: ocupa una ranura y se ve en la estancia. Consumible: se gasta al usarlo. */
  slot?: Slot;
  consumable?: 'treat' | 'flavor' | 'care';
  /** Juguete que se queda en la estancia y con el que la mascota interactúa. */
  play?: 'stick' | 'rope' | 'plush' | 'mouse' | 'wand' | 'ladder';
  /** Color (#rrggbb), nombre de adorno, o 'default' para el aspecto original. */
  value: string;
  icon: string;
}

const ALL: Species[] = ['dog', 'cat', 'parrot', 'fish'];
const P = ECONOMY.prices;
const items: Item[] = [];
const add = (i: Item) => items.push(i);
const colors = (slot: Slot, category: Category, price: number, species: Species[], icon: string, base: string, desc: string, list: [string, string][]) => {
  add({ id: `${slot}-0`, name: `${base} original`, desc: 'El de siempre.', category, price: 0, species, slot, value: 'default', icon });
  list.forEach(([name, value], i) => add({ id: `${slot}-${i + 1}`, name: `${base} ${name}`, desc, category, price, species, slot, value, icon }));
};

// ── Consumibles ──
add({ id: 'treat', name: 'Premio especial', desc: 'Un capricho de vez en cuando. No sustituye a su comida.', category: 'treats', price: P.treat, species: ALL, consumable: 'treat', value: 'star', icon: '⭐' });
add({ id: 'treat-cookie', name: 'Galletas crujientes', desc: 'Galletas para mascotas, sin azúcar. De vez en cuando.', category: 'treats', price: P.treat, species: ['dog', 'cat'], consumable: 'treat', value: 'cookie', icon: '🍪' });
add({ id: 'treat-bone', name: 'Hueso para morder', desc: 'Hueso especial de tienda: entretiene y limpia los dientes.', category: 'treats', price: P.treat, species: ['dog'], consumable: 'treat', value: 'bone', icon: '🦴' });
add({ id: 'treat-fish', name: 'Bocaditos de pescado', desc: 'El premio favorito de casi todos los gatos.', category: 'treats', price: P.treat, species: ['cat'], consumable: 'treat', value: 'fish', icon: '🐟' });
add({ id: 'treat-bar', name: 'Barrita de semillas', desc: 'Semillas variadas pegadas con miel. Solo de premio.', category: 'treats', price: P.treat, species: ['parrot'], consumable: 'treat', value: 'bar', icon: '🌾' });
add({ id: 'treat-fruit', name: 'Trocito de fruta', desc: 'Fruta fresca lavada. A las aves les encanta.', category: 'treats', price: P.treat, species: ['parrot'], consumable: 'treat', value: 'fruit', icon: '🍎' });
add({ id: 'treat-flakes', name: 'Escamas de colores', desc: 'Un extra sabroso. Muy poca cantidad: lo que sobra ensucia el agua.', category: 'treats', price: P.treat, species: ['fish'], consumable: 'treat', value: 'flakes', icon: '✨' });
add({ id: 'flavor', name: 'Menú de otro sabor', desc: 'Una comida completa con un sabor nuevo. ¡Le encanta variar!', category: 'food', price: P.flavorFood, species: ALL, consumable: 'flavor', value: 'stew', icon: '🍲' });
add({ id: 'food-basic', name: 'Alimento básico', desc: 'Siempre disponible con el botón «Comida».', category: 'food', price: P.basicFood, species: ALL, value: '', icon: '🥣' });
add({ id: 'shampoo', name: 'Champú de avena', desc: 'Champú suave solo para perros. Deja el pelo brillante.', category: 'hygiene', price: 15, species: ['dog'], consumable: 'care', value: '', icon: '🧴' });
add({ id: 'brush', name: 'Sesión de cepillado', desc: 'Un cepillado extra para quitar el pelo suelto.', category: 'hygiene', price: 15, species: ['cat'], consumable: 'care', value: '', icon: '🪥' });
add({ id: 'mist', name: 'Lluvia fina', desc: 'Pulverización de agua templada. Nunca jabón en las aves.', category: 'hygiene', price: 15, species: ['parrot'], consumable: 'care', value: '', icon: '💦' });
add({ id: 'waterkit', name: 'Acondicionador de agua', desc: 'Ayuda a mantener el agua del acuario en buen estado.', category: 'hygiene', price: 15, species: ['fish'], consumable: 'care', value: '', icon: '🧪' });

// ── Juguetes que se quedan en la estancia ──
add({ id: 'toy-stick', name: 'Palo para jugar', desc: 'Lo recoge, lo pasea por toda la estancia y te lo trae.', category: 'toys', price: P.basicToy, species: ['dog'], play: 'stick', value: '', icon: '🪵' });
add({ id: 'toy-rope', name: 'Cuerda con nudos', desc: 'Para morder y tirar con todas sus fuerzas.', category: 'toys', price: P.basicToy, species: ['dog'], play: 'rope', value: '', icon: '🪢' });
add({ id: 'toy-plush', name: 'Peluche', desc: 'Un amigo blandito para achuchar.', category: 'toys', price: P.basicToy, species: ['dog', 'cat'], play: 'plush', value: '', icon: '🧸' });
add({ id: 'toy-mouse', name: 'Ratón de juguete', desc: 'Para acechar y saltarle encima.', category: 'toys', price: P.basicToy, species: ['cat'], play: 'mouse', value: '', icon: '🐭' });
add({ id: 'toy-wand', name: 'Varita con pluma', desc: 'Se pone de pie para atrapar la pluma.', category: 'toys', price: P.basicToy, species: ['cat'], play: 'wand', value: '', icon: '🪶' });
add({ id: 'toy-ladder', name: 'Escalera de madera', desc: 'Para trepar peldaño a peldaño.', category: 'toys', price: P.basicToy, species: ['parrot'], play: 'ladder', value: '', icon: '🪜' });

// ── Equipables ──
colors('toy', 'toys', P.basicToy, ALL, '🎾', 'Juguete', 'Un juguete de otro color para sus ratos de juego.', [['azul', '#5FA8E0'], ['verde', '#7CC36A'], ['amarillo', '#F4D03F'], ['morado', '#9B7BD4']]);
TAG_COLORS.forEach((c, i) => add({ id: `collar-f${i}`, name: `Identificación básica ${i + 1}`, desc: 'Uno de los colores de adopción.', category: 'collars', price: 0, species: ALL, slot: 'collar', value: c, icon: '🏷️' }));
([['roja', '#D4433B'], ['azul marino', '#3B5BA9'], ['turquesa', '#2FB3A8'], ['dorada', '#D9A93F'], ['negra', '#4A423E']] as [string, string][]).forEach(([name, value], i) =>
  add({ id: `collar-${i + 1}`, name: `Identificación ${name}`, desc: 'Su nombre, en un color especial.', category: 'collars', price: P.customCollar, species: ALL, slot: 'collar', value, icon: '🏷️' }));
colors('bed', 'beds', P.specialBed, ['dog', 'cat'], '🛏️', 'Cama', 'Una cama mullida de otro color.', [['rosa', '#E79AB0'], ['verde', '#9CAF88'], ['amarilla', '#F2C76B'], ['lila', '#B79AD9']]);
colors('bowl', 'bowls', P.decoBowl, ['dog', 'cat', 'parrot'], '🥣', 'Comedero', 'Comedero y bebedero decorados.', [['verde', '#8FBF7A'], ['amarillo', '#F2C76B'], ['rosa', '#E79AB0']]);
colors('wall', 'deco', P.roomDeco, ALL, '🎨', 'Pared', 'Pinta las paredes de la estancia.', [['azul cielo', '#CFE3EE'], ['rosa', '#F1D5D8'], ['menta', '#D3E8D6'], ['lila', '#DDD3EC'], ['melocotón', '#F5DCC3']]);
colors('floor', 'deco', P.roomDeco, ALL, '🪵', 'Suelo', 'Cambia la madera del suelo.', [['roble claro', '#E0C49A'], ['nogal', '#A9805A'], ['gris', '#B9B4AA']]);
colors('rug', 'deco', P.roomDeco, ['dog', 'cat', 'parrot'], '🧶', 'Alfombra', 'Una alfombra nueva para la estancia.', [['azul', '#7FB8DA'], ['rosa', '#E79AB0'], ['amarilla', '#F2C76B'], ['lila', '#B79AD9']]);
add({ id: 'aqua-0', name: 'Acuario original', desc: 'Sin adornos extra.', category: 'aquarium', price: 0, species: ['fish'], slot: 'aqua', value: 'default', icon: '🐟' });
add({ id: 'aqua-1', name: 'Castillo sumergido', desc: 'Un refugio donde esconderse. Deja libre el espacio para nadar.', category: 'aquarium', price: P.aquariumUpgrade, species: ['fish'], slot: 'aqua', value: 'castle', icon: '🏰' });
add({ id: 'aqua-2', name: 'Jardín de coral', desc: 'Corales decorativos de colores para el fondo.', category: 'aquarium', price: P.aquariumUpgrade, species: ['fish'], slot: 'aqua', value: 'coral', icon: '🪸' });
add({ id: 'rest-0', name: 'Jaula de descanso original', desc: 'Su rincón para dormir.', category: 'bird', price: 0, species: ['parrot'], slot: 'rest', value: 'default', icon: '🪺' });
add({ id: 'rest-1', name: 'Descanso dorado', desc: 'Jaula dorada con base acolchada para dormir mejor.', category: 'bird', price: P.birdRestUpgrade, species: ['parrot'], slot: 'rest', value: '#E2B93B', icon: '🪺' });
add({ id: 'rest-2', name: 'Descanso menta', desc: 'Jaula verde menta con base acolchada.', category: 'bird', price: P.birdRestUpgrade, species: ['parrot'], slot: 'rest', value: '#7FCFB0', icon: '🪺' });

export const ITEMS: readonly Item[] = items;
export const getItem = (id: string) => ITEMS.find((i) => i.id === id);
export const TREATS_PER_DAY = 3;

export const compatible = (item: Item, species: Species) => item.species.includes(species);
export const owns = (save: SaveGame, item: Item) => item.price === 0 || save.inventory.includes(item.id);
export const countOf = (save: SaveGame, id: string) => save.consumables[id] ?? 0;
export const isEquipped = (save: SaveGame, item: Item) => !!item.slot && save.equipped[item.slot] === item.id;

/** Valor del objeto equipado en una ranura (color o adorno), o undefined si es el original. */
export function equippedValue(save: SaveGame, slot: Slot): string | undefined {
  const it = getItem(save.equipped[slot] ?? '');
  return it && it.value !== 'default' ? it.value : undefined;
}

export type ShopResult = { ok: true } | { ok: false; reason: 'unknown' | 'no-pet' | 'incompatible' | 'owned' | 'credits' | 'not-owned' | 'none-left' | 'asleep' | 'full' | 'enough' };

/** Compra un producto. Nunca permite saldo negativo, compras incompatibles ni duplicar equipables. */
export function buy(save: SaveGame, id: string): ShopResult {
  const item = getItem(id);
  const pet = save.activePet;
  if (!item) return { ok: false, reason: 'unknown' };
  if (!pet) return { ok: false, reason: 'no-pet' };
  if (!compatible(item, pet.species)) return { ok: false, reason: 'incompatible' };
  if (!item.consumable && owns(save, item)) return { ok: false, reason: 'owned' };
  if (!item.consumable && !item.slot && !item.play) return { ok: false, reason: 'owned' }; // gratuitos informativos (alimento básico)
  if (!spend(save, item.price)) return { ok: false, reason: 'credits' };
  if (item.consumable) save.consumables[id] = countOf(save, id) + 1;
  else save.inventory.push(id);
  return { ok: true };
}

/** Equipa un objeto del inventario y aplica su efecto visible. */
export function equip(save: SaveGame, id: string): ShopResult {
  const item = getItem(id);
  const pet = save.activePet;
  if (!item || !item.slot) return { ok: false, reason: 'unknown' };
  if (!pet) return { ok: false, reason: 'no-pet' };
  if (!compatible(item, pet.species)) return { ok: false, reason: 'incompatible' };
  if (!owns(save, item)) return { ok: false, reason: 'not-owned' };
  save.equipped[item.slot] = id;
  if (item.slot === 'wall' || item.slot === 'floor' || item.slot === 'rug') {
    save.room[item.slot] = item.value === 'default' ? DEFAULT_ROOM[pet.species][item.slot] : item.value;
  }
  if (item.slot === 'collar') pet.tagColor = item.value;
  return { ok: true };
}

/** Usa un consumible del inventario. Los premios tienen tope diario: no sustituyen a la comida. */
export function useConsumable(save: SaveGame, id: string, now: number): ShopResult {
  const item = getItem(id);
  const pet = save.activePet;
  if (!item?.consumable) return { ok: false, reason: 'unknown' };
  if (!pet) return { ok: false, reason: 'no-pet' };
  if (!compatible(item, pet.species)) return { ok: false, reason: 'incompatible' };
  if (countOf(save, id) < 1) return { ok: false, reason: 'none-left' };
  advance(save, now);
  if (pet.sleeping) return { ok: false, reason: 'asleep' };
  const n = pet.needs;
  if (item.consumable === 'treat') {
    const key = dayKey(now);
    if (save.treats.day !== key) save.treats = { day: key, count: 0 };
    if (save.treats.count >= TREATS_PER_DAY) return { ok: false, reason: 'enough' };
    save.treats.count++;
    n.fun = clamp(n.fun + 10);
    n.food = clamp(n.food + 4);
  } else if (item.consumable === 'flavor') {
    if (n.food >= FULL_THRESHOLD) return { ok: false, reason: 'full' };
    n.food = clamp(n.food + 45);
    n.fun = clamp(n.fun + 8);
    pet.poopMeter += WASTE.afterFeed;
  } else {
    if (n.hygiene >= FULL_THRESHOLD) return { ok: false, reason: 'full' };
    n.hygiene = clamp(n.hygiene + 25);
    if (pet.species === 'fish') n.water = clamp(n.water + 15);
  }
  save.consumables[id] = countOf(save, id) - 1;
  return { ok: true };
}

/** Limpia inventario y equipo de una partida leída o importada. */
export function sanitizeShop(save: SaveGame) {
  const sp = save.activePet?.species;
  save.inventory = [...new Set(save.inventory)].filter((id) => { const i = getItem(id); return !!i && (!!i.slot || !!i.play) && i.price > 0 && (!sp || compatible(i, sp)); });
  const eq: Record<string, string> = {};
  for (const [slot, id] of Object.entries(save.equipped)) {
    const i = getItem(id);
    if (i && i.slot === slot && sp && compatible(i, sp) && owns(save, i)) eq[slot] = id;
  }
  save.equipped = eq;
  const cons: Record<string, number> = {};
  for (const [id, c] of Object.entries(save.consumables ?? {})) {
    const i = getItem(id);
    if (i?.consumable && typeof c === 'number' && c > 0) cons[id] = Math.min(99, Math.floor(c));
  }
  save.consumables = cons;
}

/** Juguetes comprados que están en la estancia. */
export const ownedToys = (save: SaveGame) => ITEMS.filter((i) => i.play && save.inventory.includes(i.id));
