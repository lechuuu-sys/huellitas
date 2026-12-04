import { describe, expect, it } from 'vitest';
import { DAY, ECONOMY, HOUR, SIM } from '../src/sim/config';
import {
  advance, advanceActive, ALL_NEEDS, ageDay, applyAction, cycleComplete, cleanMess, relievedOutside, afterPark, growthScale, fastForwardSleep, spend, stageOf, vetCheck,
} from '../src/sim/engine';
import { adopt, createNewSave, exportSave, importSave, sanitizeSave } from '../src/sim/save';
import type { SaveGame, Species } from '../src/sim/types';
import { getBreed } from '../src/sim/catalog';
import { ACHIEVEMENTS, agendaFor, evaluate, weekSummary } from '../src/sim/progress';
import { buy, equip, equippedValue, ITEMS, ownedToys, TREATS_PER_DAY, useConsumable } from '../src/sim/shop';

// Reloj simulado: lunes 5 de enero de 2026, 10:00 hora local.
const T0 = new Date(2026, 0, 5, 10, 0, 0).getTime();
const at = (h: number) => T0 + h * HOUR;

function newGame(species: Species = 'dog', t = T0): SaveGame {
  const s = createNewSave(t);
  adopt(s, { species, breed: '', sex: 'f', colorIdx: 0, name: 'Luna', tagColor: '#D98E6A', personality: 'curious' }, t);
  return sanitizeSave(s, t);
}
const inRange = (s: SaveGame) => ALL_NEEDS.every((k) => s.activePet!.needs[k] >= 0 && s.activePet!.needs[k] <= 100);

describe('necesidades', () => {
  it('bajan con el tiempo y nunca salen de 0-100', () => {
    for (const sp of ['dog', 'cat', 'parrot', 'fish'] as Species[]) {
      const s = newGame(sp);
      const before = { ...s.activePet!.needs };
      advance(s, at(4));
      expect(s.activePet!.needs.food).toBeLessThan(before.food);
      expect(s.activePet!.needs.water).toBeLessThan(before.water);
      advanceActive(s, at(24 * 40));
      expect(inRange(s)).toBe(true);
    }
  });

  it('las acciones nunca superan 100 y sobrealimentar no da beneficio ni recompensa', () => {
    const s = newGame();
    s.activePet!.needs.food = 80;
    expect(applyAction(s, 'feed', T0).ok).toBe(true);
    expect(s.activePet!.needs.food).toBe(100);
    const credits = s.credits;
    const again = applyAction(s, 'feed', T0);
    expect(again).toEqual({ ok: false, reason: 'full' });
    expect(s.credits).toBe(credits);
  });

  it('una necesidad baja puntual no daña la salud de inmediato', () => {
    const s = newGame();
    Object.assign(s.activePet!.needs, { food: 5, water: 5 });
    advance(s, at(3));
    expect(s.activePet!.needs.health).toBe(100);
  });

  it('la salud baja gradualmente tras un período prolongado, pero nunca de su mínimo', () => {
    const s = newGame();
    Object.assign(s.activePet!.needs, { food: 0, water: 0, fun: 0 });
    advanceActive(s, at(40)); // supera las 36 h de margen
    expect(s.activePet!.needs.health).toBeLessThan(100);
    expect(s.activePet!.needs.health).toBeGreaterThan(80);
    advanceActive(s, at(24 * 30));
    expect(s.activePet!.needs.health).toBeGreaterThanOrEqual(SIM.healthFloor);
  });

  it('el descanso se recupera solo durante el horario nocturno', () => {
    const s = newGame('dog', new Date(2026, 0, 5, 21, 0).getTime());
    s.activePet!.needs.rest = 30;
    advance(s, new Date(2026, 0, 6, 5, 0).getTime());
    expect(s.activePet!.needs.rest).toBeGreaterThan(95);
  });

  it('ritmo relajado: una sola visita al día basta para mantenerla bien', () => {
    const s = newGame();
    for (const a of ['feed', 'water', 'play'] as const) applyAction(s, a, T0); // primera sesión, al adoptar
    for (let day = 0; day < 30; day++) {
      const t = new Date(2026, 0, 6 + day, 18, 0).getTime(); // una visita por la tarde
      advance(s, t); // la app estuvo cerrada el resto del día
      const before = { ...s.activePet!.needs };
      expect(Math.min(before.food, before.water, before.fun, before.hygiene)).toBeGreaterThan(25);
      for (const a of ['feed', 'water', 'play', 'play', 'clean'] as const) applyAction(s, a, t);
      const n = s.activePet!.needs;
      expect(n.food).toBeGreaterThan(before.food); // los niveles suben durante la visita
      expect(n.fun).toBeGreaterThan(before.fun);
      expect(Math.min(n.food, n.water, n.fun)).toBeGreaterThan(70);
      expect(n.health).toBeGreaterThan(90);
    }
  });

  it('dos días sin visita no dañan la salud', () => {
    const s = newGame();
    advance(s, at(30));
    advance(s, at(54));
    expect(s.activePet!.needs.health).toBe(100);
  });
});

describe('ausencias', () => {
  it('una ausencia de una semana no hunde las necesidades ni la salud', () => {
    const s = newGame();
    advance(s, at(24 * 7));
    const n = s.activePet!.needs;
    for (const k of ['food', 'water', 'fun', 'hygiene'] as const) expect(n[k]).toBeGreaterThanOrEqual(SIM.absenceNeedFloor);
    expect(n.health).toBeGreaterThanOrEqual(100 - SIM.absenceHealthMaxLoss);
    expect(n.health).toBeGreaterThanOrEqual(SIM.absenceHealthFloor);
  });

  it('tras una ausencia larga hay período de gracia sin deterioro', () => {
    const s = newGame();
    const back = at(24 * 3);
    advance(s, back);
    expect(s.activePet!.graceUntil).toBe(back + SIM.graceMs);
    const food = s.activePet!.needs.food;
    advance(s, back + HOUR);
    expect(s.activePet!.needs.food).toBe(food);
  });

  it('la mascota no crece más de 2 días mientras nadie la ve', () => {
    const s = newGame();
    advance(s, at(24 * 20));
    expect(s.activePet!.activeMs).toBe(SIM.absenceMaxGrowthMs);
  });

  it('una ausencia de meses nunca deja la salud por debajo del mínimo', () => {
    const s = newGame();
    for (let i = 1; i <= 12; i++) advance(s, at(24 * 30 * i));
    expect(s.activePet!.needs.health).toBeGreaterThanOrEqual(SIM.absenceHealthFloor);
    expect(inRange(s)).toBe(true);
  });

  it('el reloj hacia atrás no rompe la partida', () => {
    const s = newGame();
    const before = JSON.stringify(s.activePet!.needs);
    advance(s, T0 - 5 * DAY);
    expect(JSON.stringify(s.activePet!.needs)).toBe(before);
    expect(s.lastSimAt).toBe(T0 - 5 * DAY);
  });
});

describe('modo vacaciones', () => {
  it('detiene el deterioro y el reloj de crecimiento', () => {
    const s = newGame();
    advanceActive(s, at(24 * 2));
    s.settings.vacation = true;
    const needs = JSON.stringify(s.activePet!.needs);
    const age = s.activePet!.activeMs;
    advance(s, at(24 * 16));
    expect(JSON.stringify(s.activePet!.needs)).toBe(needs);
    expect(s.activePet!.activeMs).toBe(age);
    s.settings.vacation = false;
    advanceActive(s, at(24 * 17));
    expect(s.activePet!.activeMs).toBe(age + DAY);
  });
});

describe('crecimiento (7, 14 y 28 días)', () => {
  it('pasa por bebé, infante y adulto en los días correctos', () => {
    const s = newGame();
    expect(stageOf(s.activePet!)).toBe('baby');
    advanceActive(s, at(24 * 6.5));
    expect(ageDay(s.activePet!)).toBe(7);
    expect(stageOf(s.activePet!)).toBe('baby');
    advanceActive(s, at(24 * 7));
    expect(ageDay(s.activePet!)).toBe(8);
    expect(stageOf(s.activePet!)).toBe('child');
    advanceActive(s, at(24 * 13.5));
    expect(stageOf(s.activePet!)).toBe('child');
    advanceActive(s, at(24 * 14));
    expect(ageDay(s.activePet!)).toBe(15);
    expect(stageOf(s.activePet!)).toBe('adult');
  });

  it('el tamaño crece de forma visible y se estabiliza en la edad adulta', () => {
    const s = newGame();
    const a = growthScale(s.activePet!);
    advanceActive(s, at(24 * 7));
    const b = growthScale(s.activePet!);
    advanceActive(s, at(24 * 14));
    const c = growthScale(s.activePet!);
    advanceActive(s, at(24 * 60));
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(growthScale(s.activePet!)).toBe(c);
    expect(c).toBe(1);
  });

  it('vida infinita: permanece adulta; vida finita: el ciclo se completa tras el día 28', () => {
    const s = newGame();
    advanceActive(s, at(24 * 27.5));
    expect(ageDay(s.activePet!)).toBe(28);
    s.settings.lifeMode = 'finite';
    expect(cycleComplete(s)).toBe(false);
    advanceActive(s, at(24 * 28));
    expect(cycleComplete(s)).toBe(true);
    expect(s.activePet).not.toBeNull(); // nunca se retira a la mascota automáticamente
    s.settings.lifeMode = 'infinite';
    expect(cycleComplete(s)).toBe(false);
    expect(stageOf(s.activePet!)).toBe('adult');
  });
});

describe('economía', () => {
  it('empieza con 200 Huellitas y no permite gastar más de las disponibles', () => {
    const s = newGame();
    expect(s.credits).toBe(200);
    expect(spend(s, 201)).toBe(false);
    expect(spend(s, -5)).toBe(false);
    expect(spend(s, NaN)).toBe(false);
    expect(s.credits).toBe(200);
    expect(spend(s, 200)).toBe(true);
    expect(s.credits).toBe(0);
    expect(spend(s, 1)).toBe(false);
  });

  it('las recompensas tienen límite por acción y tope diario', () => {
    const s = newGame();
    for (let i = 0; i < 60; i++) {
      Object.assign(s.activePet!.needs, { food: 10, water: 10, fun: 10, hygiene: 10, rest: 90 });
      for (const a of ['feed', 'water', 'play', 'clean', 'pet'] as const) applyAction(s, a, T0 + i * 1000);
    }
    expect(s.credits - 200).toBeLessThanOrEqual(ECONOMY.dailyCap);
    expect(s.rewards.counts.feed).toBe(ECONOMY.rewardLimit.feed);
    const credits = s.credits;
    Object.assign(s.activePet!.needs, { food: 10 });
    applyAction(s, 'feed', T0 + DAY); // al día siguiente vuelve a haber recompensa
    expect(s.credits).toBeGreaterThan(credits);
  });
});

describe('persistencia y validación', () => {
  it('exportar e importar conserva la partida', () => {
    const s = newGame('cat');
    advanceActive(s, at(30));
    const copy = importSave(exportSave(s), at(30));
    expect(copy).toEqual(s);
  });

  it('una partida importada nunca tiene más de una mascota activa', () => {
    const s = newGame();
    const other = { ...s.activePet!, id: 'otra', name: 'Coco' };
    const tampered: any = { ...s, activePet: [s.activePet, other] };
    const clean = sanitizeSave(tampered, T0);
    expect(clean.activePet!.name).toBe('Luna');
    expect(clean.archive.map((p) => p.id)).toContain('otra');
  });

  it('no se puede adoptar otra mascota mientras exista una activa', () => {
    const s = newGame();
    const ok = adopt(s, { species: 'cat', breed: 'persa', sex: 'm', colorIdx: 0, name: 'Dos', tagColor: '#9CAF88' }, T0);
    expect(ok).toBe(false);
    expect(s.activePet!.name).toBe('Luna');
  });

  it('corrige valores manipulados o corruptos', () => {
    const s: any = newGame();
    s.activePet.needs.food = 9999;
    s.activePet.needs.health = -40;
    s.credits = -500;
    s.lastSimAt = T0 + 99 * DAY;
    s.activePet.name = '<b>Nombre larguísimo de prueba</b>';
    const clean = sanitizeSave(s, T0);
    expect(clean.activePet!.needs.food).toBe(100);
    expect(clean.activePet!.needs.health).toBe(0);
    expect(clean.credits).toBe(0);
    expect(clean.lastSimAt).toBe(T0);
    expect(clean.activePet!.name.length).toBeLessThanOrEqual(14);
    expect(clean.activePet!.name).not.toContain('<');
  });

  it('rechaza archivos ajenos y versiones futuras; migra la versión 0', () => {
    expect(() => importSave('hola', T0)).toThrow();
    expect(() => importSave('{"app":"otra"}', T0)).toThrow();
    expect(() => sanitizeSave({ version: 99 }, T0)).toThrow();
    const v0 = { pet: newGame().activePet, coins: 77 };
    const m = sanitizeSave(v0, T0);
    expect(m.version).toBe(1);
    expect(m.credits).toBe(77);
    expect(m.activePet!.name).toBe('Luna');
  });
});

describe('veterinario', () => {
  it('la asistencia básica es gratuita, cura el malestar y deja registro', () => {
    const s = newGame();
    s.credits = 0;
    s.activePet!.needs.health = 20;
    const r = vetCheck(s, T0)!;
    expect(r.treated).toBe(true);
    expect(s.activePet!.needs.health).toBeGreaterThanOrEqual(85);
    expect(s.credits).toBe(0);
    expect(s.vetLog).toHaveLength(1);
    expect(s.vetLog[0].kind).toBe('treatment');
  });

  it('una mascota sana no recibe tratamiento', () => {
    const s = newGame();
    const r = vetCheck(s, T0)!;
    expect(r.treated).toBe(false);
    expect(s.activePet!.needs.health).toBe(100);
    expect(s.vetLog[0].kind).toBe('checkup');
  });
});

describe('adelantar el sueño', () => {
  it('despierta con el descanso lleno, sin hacerla crecer y sin hundir otras necesidades', () => {
    const s = newGame();
    s.activePet!.needs.rest = 20;
    expect(fastForwardSleep(s, T0)).toBe(0); // despierta: no hace nada
    applyAction(s, 'sleep', T0);
    const before = { ...s.activePet!.needs };
    const age = s.activePet!.activeMs;
    const hours = fastForwardSleep(s, T0);
    expect(hours).toBeGreaterThan(3);
    expect(s.activePet!.needs.rest).toBe(100);
    expect(s.activePet!.sleeping).toBe(false);
    expect(s.activePet!.activeMs).toBe(age);
    expect(s.activePet!.needs.food).toBeLessThan(before.food);
    expect(s.activePet!.needs.food).toBeGreaterThan(before.food - 10);
    expect(s.lastSimAt).toBe(T0);
  });
});

describe('caca y pis', () => {
  it('aparecen con el tiempo en las cuatro especies, sin pasar del máximo', () => {
    for (const sp of ['dog', 'cat', 'parrot', 'fish'] as Species[]) {
      const s = newGame(sp);
      advanceActive(s, at(24 * 5));
      expect(s.messes.length).toBe(4);
      expect(s.messes.some((m) => m.type === 'poop')).toBe(true);
      if (sp === 'parrot' || sp === 'fish') expect(s.messes.every((m) => m.type === 'poop')).toBe(true);
    }
  });

  it('en un día normal hay unas pocas, no una avalancha', () => {
    const s = newGame();
    let total = 0;
    for (let h = 1; h <= 24 * 10; h++) {
      advance(s, at(h));
      total += s.messes.length;
      s.messes = [];
    }
    expect(total / 10).toBeGreaterThan(1.5);
    expect(total / 10).toBeLessThan(9);
  });

  it('una ausencia larga deja como mucho dos', () => {
    const s = newGame();
    advance(s, at(24 * 9));
    expect(s.messes.length).toBe(2);
  });

  it('limpiar las retira, sube la higiene y premia con límite diario', () => {
    const s = newGame();
    advanceActive(s, at(24 * 5));
    s.activePet!.needs.hygiene = 50;
    const t = at(24 * 5);
    const credits = s.credits;
    for (const m of [...s.messes]) cleanMess(s, m.id, t);
    expect(s.messes).toHaveLength(0);
    expect(s.activePet!.needs.hygiene).toBe(74);
    expect(s.credits - credits).toBe(9); // 3 premiadas de 4
    expect(cleanMess(s, 'no-existe', t)).toBeNull();
  });

  it('comer adelanta el momento', () => {
    const s = newGame();
    const before = s.activePet!.poopMeter;
    applyAction(s, 'feed', T0);
    expect(s.activePet!.poopMeter).toBeGreaterThan(before);
  });
});

describe('tienda e inventario', () => {
  it('no permite gastar más créditos de los disponibles', () => {
    const s = newGame();
    s.credits = 99;
    expect(buy(s, 'wall-1')).toEqual({ ok: false, reason: 'credits' });
    expect(s.credits).toBe(99);
    expect(s.inventory).toHaveLength(0);
  });

  it('no permite compras incompatibles con la especie', () => {
    const dog = newGame('dog');
    expect(buy(dog, 'aqua-1')).toEqual({ ok: false, reason: 'incompatible' });
    expect(buy(dog, 'rest-1')).toEqual({ ok: false, reason: 'incompatible' });
    expect(buy(dog, 'brush')).toEqual({ ok: false, reason: 'incompatible' });
    const fish = newGame('fish');
    expect(buy(fish, 'bed-1')).toEqual({ ok: false, reason: 'incompatible' });
    expect(dog.credits + fish.credits).toBe(400);
  });

  it('comprar descuenta el precio una sola vez y equipar cambia la estancia', () => {
    const s = newGame();
    expect(buy(s, 'wall-1').ok).toBe(true);
    expect(s.credits).toBe(100);
    expect(buy(s, 'wall-1')).toEqual({ ok: false, reason: 'owned' });
    expect(s.credits).toBe(100);
    const original = s.room.wall;
    expect(equip(s, 'wall-1').ok).toBe(true);
    expect(s.room.wall).toBe('#CFE3EE');
    expect(equip(s, 'wall-0').ok).toBe(true); // volver al original es gratis
    expect(s.room.wall).toBe(original);
  });

  it('no se puede equipar lo que no se ha comprado', () => {
    const s = newGame();
    expect(equip(s, 'bed-2')).toEqual({ ok: false, reason: 'not-owned' });
    expect(equippedValue(s, 'bed')).toBeUndefined();
    buy(s, 'bed-2'); equip(s, 'bed-2');
    expect(equippedValue(s, 'bed')).toBe('#9CAF88');
  });

  it('la identificación equipada cambia el color de su placa', () => {
    const s = newGame();
    buy(s, 'collar-4'); equip(s, 'collar-4');
    expect(s.activePet!.tagColor).toBe('#D9A93F');
  });

  it('los premios se gastan al usarlos y tienen tope diario', () => {
    const s = newGame();
    for (let i = 0; i < 5; i++) buy(s, 'treat');
    expect(s.consumables.treat).toBe(5);
    for (let i = 0; i < TREATS_PER_DAY; i++) expect(useConsumable(s, 'treat', T0).ok).toBe(true);
    expect(useConsumable(s, 'treat', T0)).toEqual({ ok: false, reason: 'enough' });
    expect(s.consumables.treat).toBe(5 - TREATS_PER_DAY);
    expect(useConsumable(s, 'treat', T0 + DAY).ok).toBe(true);
    expect(useConsumable(s, 'flavor', T0)).toEqual({ ok: false, reason: 'none-left' });
  });

  it('una partida importada no conserva objetos inventados ni incompatibles', () => {
    const s: any = newGame('dog');
    s.inventory = ['wall-1', 'wall-1', 'inventado', 'aqua-1'];
    s.equipped = { wall: 'wall-2', aqua: 'aqua-1', bed: 'bed-0' };
    s.consumables = { treat: 3.7, falso: 9, flavor: -2 };
    const clean = sanitizeSave(s, T0);
    expect(clean.inventory).toEqual(['wall-1']);
    expect(clean.equipped).toEqual({ bed: 'bed-0' }); // wall-2 no comprado; aqua incompatible
    expect(clean.consumables).toEqual({ treat: 3 });
  });

  it('los juguetes comprados se quedan en la estancia y los premios por especie funcionan', () => {
    const s = newGame('dog');
    expect(buy(s, 'toy-stick').ok).toBe(true);
    expect(buy(s, 'toy-stick')).toEqual({ ok: false, reason: 'owned' });
    expect(buy(s, 'toy-mouse')).toEqual({ ok: false, reason: 'incompatible' });
    expect(ownedToys(s).map((i) => i.id)).toEqual(['toy-stick']);
    buy(s, 'treat-bone');
    expect(useConsumable(s, 'treat-bone', T0).ok).toBe(true);
    expect(buy(s, 'treat-fish')).toEqual({ ok: false, reason: 'incompatible' });
    expect(sanitizeSave(s, T0).inventory).toEqual(['toy-stick']);
  });

  it('todos los precios son enteros no negativos y los alimentos básicos son gratis', () => {
    for (const i of ITEMS) expect(Number.isInteger(i.price) && i.price >= 0).toBe(true);
    expect(ITEMS.find((i) => i.id === 'food-basic')!.price).toBe(0);
  });
});

describe('álbum', () => {
  it('solo conserva fotos JPEG incrustadas, con un máximo', () => {
    const s: any = newGame();
    const ok = 'data:image/jpeg;base64,AAAA';
    s.photos = [
      { id: 'a', at: T0, data: ok, petId: 'x', petName: 'Luna', day: 1 },
      { id: 'b', at: T0, data: 'https://ejemplo.com/foto.jpg', petId: 'x', petName: 'Luna', day: 1 },
      { id: 'c', at: T0, data: 'data:text/html;base64,AAAA', petId: 'x', petName: 'Luna', day: 1 },
      ...Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, at: T0, data: ok, petId: 'x', petName: '<b>Luna</b>', day: 2 })),
    ];
    const clean = sanitizeSave(s, T0);
    expect(clean.photos).toHaveLength(24);
    expect(clean.photos.every((p) => p.data === ok && !p.petName.includes('<'))).toBe(true);
  });

  it('registra los momentos importantes', () => {
    const s = newGame();
    expect(s.memories.map((m) => m.type)).toEqual(['adoption']);
  });
});

describe('paseo', () => {
  it('solo perros y gatos salen a pasear; sube la diversión y cansa', () => {
    const dog = newGame('dog');
    const before = { ...dog.activePet!.needs };
    const r = applyAction(dog, 'walk', T0);
    expect(r.ok).toBe(true);
    expect(dog.activePet!.needs.fun).toBeGreaterThan(before.fun);
    expect(dog.activePet!.needs.rest).toBeLessThan(before.rest);
    expect(applyAction(newGame('cat'), 'walk', T0).ok).toBe(true);
    expect(applyAction(newGame('parrot'), 'walk', T0).ok).toBe(false);
    expect(applyAction(newGame('fish'), 'walk', T0).ok).toBe(false);
  });

  it('el perro hace caca y pis en casa más a menudo que el gato, y menos si ha salido al parque', () => {
    const count = (sp: Species) => { const s = newGame(sp); let n = 0; for (let h = 1; h <= 240; h++) { advance(s, at(h)); n += s.messes.length; s.messes = []; } return n; };
    expect(count('dog')).toBeGreaterThan(count('cat') * 1.3);
    const s = newGame('dog');
    s.activePet!.peeMeter = 0.95;
    relievedOutside(s);
    advance(s, at(1));
    expect(s.messes).toHaveLength(0);
  });
});

describe('agenda, resumen semanal y logros', () => {
  it('la agenda se adapta a la especie y a la etapa', () => {
    const ids = (sp: Species, day = 1) => { const s = newGame(sp); s.activePet!.activeMs = (day - 1) * DAY; return agendaFor(s).map((t) => t.id); };
    expect(ids('dog')).toEqual(['feed', 'water', 'play', 'clean', 'walk', 'pet', 'sleep']);
    expect(ids('dog', 20)).not.toContain('pet');
    expect(ids('cat', 20)).toEqual(['feed', 'water', 'play', 'clean', 'sleep']);
    expect(ids('fish', 20)).not.toContain('walk');
  });

  it('celebra cada tarea una vez y la agenda completa cuenta un día', () => {
    const s = newGame('cat');
    s.activePet!.activeMs = 20 * DAY;
    Object.assign(s.activePet!.needs, { food: 10, water: 10, fun: 10, hygiene: 10 });
    applyAction(s, 'feed', T0);
    expect(evaluate(s, T0).tasks.map((t) => t.id)).toEqual(['feed']);
    expect(evaluate(s, T0).tasks).toHaveLength(0);
    for (const a of ['water', 'play', 'clean', 'sleep'] as const) applyAction(s, a, T0);
    const p = evaluate(s, T0);
    expect(p.agendaComplete).toBe(true);
    expect(s.agendaDays).toBe(1);
    expect(evaluate(s, T0).agendaComplete).toBe(false);
  });

  it('los logros se desbloquean una vez y regalan Huellitas', () => {
    const s = newGame();
    s.stats.vet = 1;
    const credits = s.credits;
    const p = evaluate(s, T0);
    expect(p.unlocked.map((a) => a.id)).toEqual(['little-vet']);
    expect(s.credits).toBe(credits + 20);
    expect(evaluate(s, T0).unlocked).toHaveLength(0);
    expect(ACHIEVEMENTS.find((a) => a.id === 'first-family')!.value(s)).toBe(0);
  });

  it('el resumen semanal recoge los días anteriores y sugiere en positivo', () => {
    const s = newGame('cat');
    s.activePet!.activeMs = 20 * DAY;
    for (let d = 0; d < 4; d++) {
      const t = T0 + d * DAY;
      Object.assign(s.activePet!.needs, { food: 10, water: 10 });
      applyAction(s, 'feed', t); applyAction(s, 'water', t);
      evaluate(s, t);
    }
    const w = weekSummary(s, T0 + 3 * DAY);
    expect(w.visited).toBe(4);
    expect(w.days.filter((d) => d.tasks.find((x) => x.id === 'feed')!.done)).toHaveLength(4);
    expect(['feed', 'water']).toContain(w.best);
    expect(w.remind).toContain('play');
    expect(s.history.length).toBe(3);
  });

  it('una partida importada limpia estadísticas e historial', () => {
    const s: any = newGame();
    s.stats = { pet: 5.7, malo: 'x', feed: -3 };
    s.history = [{ day: '2026-01-01', done: { feed: 2, play: 'x' } }, { day: 'mal', done: {} }];
    s.agendaDays = -4;
    const c = sanitizeSave(s, T0);
    expect(c.stats).toEqual({ pet: 5 });
    expect(c.history).toEqual([{ day: '2026-01-01', done: { feed: 2 } }]);
    expect(c.agendaDays).toBe(0);
  });
});

describe('ritmo de sesión', () => {
  it('con la app abierta las barras bajan en minutos; cerrada, despacio', () => {
    const s = newGame();
    s.activePet!.activeMs = 20 * DAY;
    Object.assign(s.activePet!.needs, { food: 100, water: 100, fun: 100 });
    for (let i = 1; i <= 120; i++) advance(s, T0 + i * 5000); // 10 minutos, refrescando cada 5 s
    const n = s.activePet!.needs;
    expect(n.food).toBeLessThan(15);
    expect(n.water).toBeLessThan(10);
    expect(n.fun).toBeLessThan(15);
    expect(n.health).toBe(100);
    const t = T0 + 600_000;
    Object.assign(n, { food: 100 });
    advance(s, t + 2 * HOUR); // dos horas cerrada
    expect(n.food).toBeGreaterThan(90);
  });

  it('con la app abierta no hay noche: no se duerme ni se frena el ritmo', () => {
    const night = new Date(2026, 0, 5, 23, 0).getTime();
    const s = newGame('dog', night);
    s.activePet!.needs.food = 100;
    for (let i = 1; i <= 60; i++) advance(s, night + i * 5000);
    expect(s.activePet!.needs.food).toBeLessThan(60);
  });

  it('volver del parque deja la higiene muy baja, con hambre y sed', () => {
    const s = newGame();
    Object.assign(s.activePet!.needs, { food: 90, water: 90, hygiene: 90 });
    afterPark(s);
    expect(s.activePet!.needs).toMatchObject({ hygiene: 12, food: 30, water: 25 });
  });
});

describe('razas nuevas', () => {
  it('bulldog, salchicha y pez payaso se pueden adoptar y guardar', () => {
    for (const [sp, br] of [['dog', 'bulldog'], ['dog', 'salchicha'], ['fish', 'payaso']] as const) {
      const s = createNewSave(T0);
      adopt(s, { species: sp, breed: br, sex: 'm', colorIdx: 1, name: 'Nuevo', tagColor: '#D98E6A' }, T0);
      const c = sanitizeSave(JSON.parse(JSON.stringify(s)), T0);
      expect(c.activePet!.breed).toBe(br);
      expect(c.activePet!.colorIdx).toBe(1);
    }
  });
});

describe('voces', () => {
  it('las razas pequeñas ladran siempre igual y el bulldog con voz ronca', () => {
    expect(getBreed('dog', 'chihuahua').voice).toBe('small');
    expect(getBreed('dog', 'salchicha').voice).toBe('small');
    expect(getBreed('dog', 'bulldog').voice).toBe('gruff');
    expect(getBreed('dog', 'golden').voice).toBeUndefined();
  });
});
