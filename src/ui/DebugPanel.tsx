// Panel de pruebas. Solo se incluye cuando __DEBUG__ es true (desarrollo y demo);
// en la compilación de producción el bundler elimina este código.

import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { timeOverride } from '../three/Scene';

export function DebugPanel() {
  const [open, setOpen] = useState(false);
  const d = useGame((s) => s.debug);
  const pet = useGame((s) => s.save.activePet);
  const B = ({ c, a, children }: { c: string; a?: number; children: React.ReactNode }) => <button onClick={() => d(c, a)}>{children}</button>;
  return (
    <div className={`debug ${open ? 'open' : ''}`}>
      <button className="debug-toggle" onClick={() => setOpen(!open)} aria-label="Panel de pruebas">🛠</button>
      {open && (
        <div className="debug-body">
          <strong>Panel de pruebas</strong>
          <small>Tiempo activo (app abierta)</small>
          <div><B c="advance" a={1}>+1 h</B><B c="advance" a={24}>+1 día</B><B c="advance" a={168}>+1 semana</B></div>
          <small>Cierre prolongado (con límites)</small>
          <div><B c="absence" a={12}>12 h</B><B c="absence" a={72}>3 días</B><B c="absence" a={720}>30 días</B></div>
          <small>Etapa</small>
          <div><B c="day" a={1}>Día 1</B><B c="day" a={8}>Día 8</B><B c="day" a={15}>Día 15</B><B c="day" a={28}>Día 28</B></div>
          <small>Necesidades / salud</small>
          <div><B c="needs" a={100}>100</B><B c="needs" a={45}>45</B><B c="needs" a={10}>10</B><B c="health" a={25}>Malestar</B><B c="health" a={100}>Sana</B></div>
          <small>Otros</small>
          <div>
            <B c="mess">Caca / pis</B><B c="credits" a={100}>+100 🐾</B><B c="tutorial">Tutorial</B>
            <button onClick={() => { timeOverride.hour = timeOverride.hour === null ? 22 : timeOverride.hour === 22 ? 19.5 : timeOverride.hour === 19.5 ? 12 : null; setOpen(true); }}>Luz: noche/atardecer/día/real</button>
          </div>
          {pet && <small>activeMs={Math.round(pet.activeMs / 3600000)} h · lowSince={pet.lowSince ? 'sí' : 'no'} · gracia={pet.graceUntil > Date.now() ? 'sí' : 'no'}</small>}
        </div>
      )}
    </div>
  );
}
