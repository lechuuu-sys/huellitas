# Arquitectura de Huellitas

## Pila

React 19 · TypeScript · Vite 8 · Three.js + React Three Fiber + Drei · Zustand · IndexedDB · Web Audio API · vite-plugin-pwa (Workbox).

No se han evaluado alternativas más allá de esta pila: para un diorama pequeño con modelos ligeros, R3F da margen de sobra y mantiene la UI en React.

## Capas

```
src/
  sim/        Motor de simulación. TypeScript puro: sin React, sin Three, sin Date.now().
    types.ts      Modelo de datos (esquema v1)
    config.ts     Tablas centrales: deterioro, límites de ausencia, economía, valores por defecto
    catalog.ts    Especies, variedades, colores, personalidades
    engine.ts     advance(), acciones, recompensas, crecimiento, veterinario
    progress.ts   Agenda diaria, resumen semanal y logros
    shop.ts       Catálogo de productos, comprar, equipar, consumibles
    save.ts       Partida nueva, adopción, validación, migraciones, exportar/importar
  store/      Estado de la app
    gameStore.ts  Zustand: une motor + guardado + eventos para la escena
    persistence.ts IndexedDB → localStorage → memoria
  three/      Renderizado 3D (solo lee el estado)
    layout.ts     Puntos de interés de cada estancia (cama, comedero, juguetes, cámara…)
    Scene.tsx     Canvas, cámara limitada, luces, ciclo día-noche, perfiles gráficos
    Room.tsx      Estancia y mobiliario por especie
    PetActor.tsx  "Cerebro": máquina de estados, movimiento, interacción táctil
    pets/         Modelos procedurales (Quadruped, Bird, Fish) + PetModel (selector)
    Stage.tsx     Escenas de bienvenida y vista previa de adopción
    Walk.tsx      Paseo: calle y parque (escena temporal, solo perros y gatos)
  ui/         Interfaz HTML/CSS: adopción, HUD, ajustes, veterinario, panel de pruebas
  audio/      Efectos sintetizados
  i18n/       Textos (es) y función t()
tests/        Pruebas del motor con reloj simulado (Vitest)
```

**Regla principal:** la simulación está separada del renderizado. El motor recibe siempre el instante actual como parámetro; la escena puede descargarse, cambiar de calidad o no existir (tests) y el estado sigue siendo coherente.

## Simulación temporal

- Cada guardado lleva `lastSimAt`. Al abrir o volver a primer plano se llama a `advance(save, ahora)`, que integra el intervalo en pasos de 10 minutos. No hay nada que dependa de que JavaScript siga vivo con Safari cerrado; el temporizador de 5 s de `App.tsx` solo refresca la pantalla.
- **Ritmo relajado:** una visita al día basta; las tasas dejan las necesidades en torno a 50-65 tras 24 h y una sesión las devuelve por encima de 70.
- **Noche** (por defecto 21:00–8:00, configurable): el deterioro baja al 15 % y el descanso se recupera solo.
- **Salud:** solo cae si dos o más necesidades están por debajo de 25 (o comida/agua por debajo de 10) durante 36 horas seguidas, y nunca por debajo de 15. Se recupera sola cuando la media de cuidados supera 55.
- **Ausencia** (salto > 8 h entre guardados): las necesidades no bajan de 20; la salud pierde como máximo 20 puntos y no baja de 40; se simulan como máximo 72 h; la mascota no crece más de 48 h; tras más de 24 h hay 2 h de gracia sin deterioro.
- **Caca y pis:** dos medidores por mascota que se llenan con el tiempo despierta, se adelantan al comer y beber y se reinician con un margen aleatorio. Máximo 4 en la estancia y 2 por ausencia. Parámetros en `WASTE` (`config.ts`).
- **Vacaciones:** detiene deterioro y reloj de crecimiento.
- **Crecimiento:** `activeMs` (tiempo activo) → día de vida → etapa (bebé 1–7, infante 8–14, adulto 15+). El tamaño y las proporciones cambian de forma continua (`growthScale`, `youthOf`).

Todas las cifras están en `sim/config.ts`.

## Decisiones adoptadas (menores, documentadas)

| Decisión | Motivo |
|---|---|
| La mascota nunca fallece por descuido; la salud tiene suelo | Requisito: sin angustia ni castigo por no abrir la app |
| Una ausencia larga hace crecer como máximo 2 días | Que el niño no se pierda una etapa entera sin verla |
| `activePet` es un único campo, no una lista | La restricción de una sola mascota activa queda garantizada por la estructura; `sanitizeSave` envía cualquier mascota extra al archivo |
| Nombre limitado a 14 caracteres | Legibilidad en la placa; el texto se reduce automáticamente hasta caber |
| La personalidad se asigna al azar al adoptar | Solo modifica ritmos y preferencias, no la dificultad |
| Identificación dibujada en `<canvas>` | Evita depender de fuentes remotas (funciona offline) |
| Sonidos sintetizados | No hay recursos externos cuya licencia verificar |
| Iconos de interfaz con emoji del sistema | Provisional; sustituir por iconografía propia en la fase 5 |
| Caricias sin límite de efecto, con recompensa una vez al día | Acariciar es la interacción básica; no debe "agotarse" |
| En el pez no hay caricias: se toca el cristal y se acerca | Respeto a la especie |

## Control dirigido

`layout.ts` define por especie una tabla `targets` (objeto → dónde se coloca la mascota, qué acción hace o qué cuidado activa). `Room.tsx` hace pulsable cada mueble y el suelo; el store emite un evento `goto` o `interact` y `PetActor.tsx` lo ejecuta con prioridad sobre el comportamiento autónomo. Añadir un objeto interactivo = una línea en `targets` y envolver el mueble con `tap('id')`.

## Publicación y guardado

El repositorio incluye `.github/workflows/deploy.yml`: cada `push` a `main` ejecuta las pruebas, compila y publica en GitHub Pages. La partida **no se guarda en GitHub** sino en el propio dispositivo (IndexedDB, ligada a la URL). Mantener siempre la misma URL conserva la vida de la mascota entre actualizaciones; cambiar de dominio o de dispositivo requiere exportar e importar la copia.

## Modelo de datos

`SaveGame` (ver `sim/types.ts`): `version`, `activePet` (única), `archive` (generaciones anteriores), `credits`, `inventory`, `equipped`, `room` (colores y objetos colocados), `settings`, `lastSimAt`, `rewards` (límites diarios), `memories`, `vetLog`, `achievements`, `tutorialDone`.

- **Guardado automático** con retardo de 400 ms tras cada cambio, y guardado inmediato en `visibilitychange`/`pagehide`.
- **Partidas:** índice `slots` + `save:<id>` y `backup:<id>` por partida. Cada partida conserva la regla de una sola mascota activa; el tiempo de las partidas no abiertas se pone al día (con los límites de ausencia) al volver a ellas.
- **Recuperación:** se guardan `save` y `backup` (último estado válido cargado). Si `save` está corrupto se carga `backup`.
- **Migraciones:** tabla `MIGRATIONS` en `save.ts` (vN → vN+1).
- **Validación:** todo dato leído o importado pasa por `sanitizeSave` (rangos 0–100, créditos ≥ 0, fechas no futuras, una sola mascota activa).

## Modelos y recursos provisionales

No se ha utilizado **ningún recurso externo** (ni modelos, ni texturas, ni audio, ni fuentes). Todo es procedural:

| Provisional | Archivo | Cómo sustituirlo |
|---|---|---|
| Perro y gato | `three/pets/Quadruped.tsx` | Añadir `model: 'ruta.glb'` a la raza en `catalog.ts` y cargarlo en `PetModel.tsx` con `useGLTF`; mapear `anim.current.action` a los clips |
| Loro / aves | `three/pets/Bird.tsx` | Igual |
| Peces | `three/pets/Fish.tsx` | Igual |
| Mobiliario y estancia | `three/Room.tsx` | Cada mueble es un componente aislado; las posiciones salen de `layout.ts` |
| Efectos de sonido | `audio/sfx.ts` | Rellenar `SOUND_FILES` |
| Iconos PNG | `scripts/make_icons.py` | Reemplazar los PNG de `public/` |

El contrato entre cerebro y modelo es `Anim` (`three/common.tsx`): `action` (idle, walk, fly, eat, drink, sleep, wash, happy, attention, sit, sniff, groom), `speed`, `petted`, `weak`, `reduced`.

## Rendimiento

- Perfiles bajo / medio / alto (sombras, resolución, antialias) y modo automático que baja a "bajo" si los FPS caen (`PerformanceMonitor`).
- El renderizado se detiene cuando la app no está visible.
- Sin texturas de imagen; geometrías de pocos polígonos.
- Pendiente (fase 5): compartir materiales y geometrías entre mallas, instanciado de partículas, medición en iPad real.

## Idiomas

Todos los textos están en `i18n/es.ts`. Para añadir un idioma: copiar el archivo, registrarlo en `i18n/index.ts` y llamar a `setLang`.
