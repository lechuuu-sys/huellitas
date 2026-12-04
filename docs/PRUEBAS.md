# Informe de pruebas — Fase 1

Fecha: 3 de diciembre de 2026.

## Alcance real

- **Pruebas automatizadas del motor** (Vitest, reloj simulado): 52 de 52 superadas. `npm test`.
- **Pruebas funcionales en navegador emulado**: Chromium sin interfaz (Playwright) con WebGL por software, a 1180×820 (iPad apaisado), 820×1180 (vertical) y 844×390 (móvil apaisado).
- **No se ha probado en un iPad físico ni en Safari.** Quedan sin verificar en dispositivo real: instalación desde Safari, rendimiento (FPS), audio en iOS, gestos multitáctiles (pellizco para acercar) y persistencia tras cerrar la app instalada.

## Motor (reloj simulado)

| Área | Comprobación | Resultado |
|---|---|---|
| Necesidades | Bajan con el tiempo; nunca salen de 0–100 en las 4 especies tras 40 días | ✅ |
| Necesidades | Las acciones no superan 100; sobrealimentar no da beneficio ni recompensa | ✅ |
| Salud | Una necesidad baja puntual no la reduce | ✅ |
| Salud | Baja gradualmente tras 36 h de descuido y nunca por debajo del mínimo | ✅ |
| Descanso | Se recupera solo en horario nocturno | ✅ |
| Equilibrio | Una sola visita diaria durante 30 días: nada baja de 25 antes de la visita, los niveles suben en ella y la salud se mantiene > 90 | ✅ |
| Equilibrio | Dos días sin visita no dañan la salud | ✅ |
| Ausencia | Una semana cerrada: necesidades ≥ 20, salud ≥ 80 | ✅ |
| Ausencia | Período de gracia de 2 h tras ausencia > 24 h | ✅ |
| Ausencia | Crecimiento limitado a 2 días | ✅ |
| Ausencia | 12 meses de ausencias: salud ≥ 40 | ✅ |
| Reloj | Cambio de hora hacia atrás no altera la partida | ✅ |
| Vacaciones | Detiene deterioro y crecimiento; al desactivar, continúa | ✅ |
| Crecimiento | Bebé hasta el día 7, infante 8–14, adulto desde el 15 | ✅ |
| Crecimiento | El tamaño aumenta y se estabiliza en adulto | ✅ |
| Ciclo | Vida finita: ciclo completo tras el día 28, sin retirar a la mascota; vida infinita: permanece adulta | ✅ |
| Economía | 200 créditos iniciales; no se puede gastar más de lo disponible (ni negativos ni NaN) | ✅ |
| Economía | Límite por acción y tope diario de recompensas; se renuevan al día siguiente | ✅ |
| Persistencia | Exportar → importar conserva la partida exacta | ✅ |
| Persistencia | Partida manipulada con dos mascotas activas → una activa, la otra al archivo | ✅ |
| Persistencia | No se puede adoptar con una mascota activa | ✅ |
| Persistencia | Valores corruptos se corrigen; archivos ajenos y versiones futuras se rechazan; migración v0 → v1 | ✅ |
| Tienda | Sin saldo no se compra; productos de otra especie rechazados; no se duplica un equipable; no se equipa lo no comprado; equipar cambia la estancia y la identificación; premios con tope diario; partidas importadas pierden objetos inventados o incompatibles | ✅ |
| Veterinario | Gratuito, cura el malestar, deja registro; no trata a una mascota sana | ✅ |

La transición entre generaciones **no está probada porque aún no está implementada** (fase 4).

## Navegador emulado

| Prueba | Resultado |
|---|---|
| Bienvenida: tocar una especie la selecciona y muestra su mensaje educativo | ✅ |
| Adopción completa con clics (variedad, sexo, color, nombre de 13 caracteres, identificación) | ✅ |
| El nombre largo se ajusta dentro del hueso; collar y placa visibles en la mascota | ✅ |
| Estancias de perro, gato, loro y pez se renderizan sin errores de consola | ✅ |
| Comida, agua, aseo y juego: la mascota se desplaza y reacciona; barras y créditos se actualizan | ✅ |
| Segundo intento de comida: mensaje «Ya he comido suficiente», sin recompensa | ✅ |
| Dormir: va a su cama; el estado persiste | ✅ |
| Caricia por arrastre sobre perro, gato y loro: sube la diversión, una recompensa al día | ✅ |
| Pez: tocar el acuario lo hace nadar hasta ese punto | ✅ |
| Orden «ventana»: perro y gato se alzan sobre las patas traseras; el loro vuela al alféizar | ✅ |
| Orden «planta»: va hasta ella y la olfatea | ✅ |
| Clic real en el suelo: la mascota camina hasta el punto | ✅ |
| Jugar: la pelota sale rodando tres veces y la persigue | ✅ |
| Adelantar el sueño: descanso 30 → 100 y se despierta | ✅ |
| Tienda con clics reales: comprar pared, cama, juguete e identificación (se ven al momento), dar un premio, «Mis cosas», recarga conserva compras; loro y pez ven solo sus categorías | ✅ |
| Lámpara y cortina: clic real las apaga y cierra | ✅ |
| Premio comprado: aparece en el plato, la mascota va y come, el plato queda vacío (4 especies) | ✅ |
| Juguetes: palo, cuerda y varita provocan su animación; sube la diversión | ✅ |
| Baño por gestos: arrastrar jabón, manguera y secador completa los tres pasos; higiene 48 → 98 | ✅ |
| Con las necesidades llenas, «Comida» provoca el gesto de «no» y su mensaje | ✅ |
| Álbum: tres fotos con clic real, se ven en la cuadrícula, se abre y se borra una, los momentos aparecen, persisten tras recargar | ✅ |
| Estancias: el botón cambia a la habitación; dormir desde el salón lleva a la habitación y comer desde la habitación, al salón (perro, gato y loro) | ✅ |
| Paseo completo con perro: calle, soltar la correa, corre al árbol, huele y hace pis, rampa (sube a 1,1), valla, volver a casa; diversión al máximo y medidor de pis reiniciado | ✅ |
| Paseo con gato: avanza despacio, se sienta al soltarlo, sin pis; el loro no tiene botón de paseo | ✅ |
| Pensamiento con emoji visible con necesidades bajas | ✅ |
| Agenda: contador de pendientes, aviso al cumplir una tarea, logro «Pequeño veterinario» con +20, agenda completa celebrada y contada; pestañas de semana y logros | ✅ |
| Ritmo de sesión: en 30 s reales la comida baja unos 4 puntos; la app abre de día | ✅ |
| Baño en el cuarto de baño: la mascota entra en la bañera; jabón, manguera y secador en menos gestos; higiene 30 → 80 | ✅ |
| Armario: se esconde y se asoma; morder la mesilla; coger el plato con 🍖; rascar la puerta con 🦮 | ✅ |
| Parque: coches sin tapar a la mascota, árbol y pis, presentación con otro perro, pelea en nube que se separa al tocarla, juegos; al volver higiene 12, comida 29, agua 24 | ✅ |
| Cuenco: vacío al empezar, lleno al servir, vacío tras comer; con hambre lo enseña vacío. La bajada automática de calidad ya no reinicia la escena | ✅ |
| Parque, 70 s: 8 parejas, cada una se presenta una sola vez (amigos o rivales); 4 peleas separadas con clic; separación mínima entre cuerpos = suma de radios (no se atraviesan) | ✅ |
| Vuelta del parque desde la habitación: entra al salón, rascándose, con 🤢 y efecto de mal olor | ✅ |
| Caca y pis: aparecen en las cuatro especies; clic real sobre ellas las retira (pez y perro); persisten tras recargar | ✅ |
| Varias partidas: crear una segunda mascota, volver al inicio, recargar, abrir la primera y borrar la segunda | ✅ |
| Recargar la página conserva nombre, créditos, necesidades y sueño | ✅ |
| Panel de pruebas: +15 días → etapa adulta y recuerdo registrado | ✅ |
| Cierre simulado de 30 días: necesidades 20, salud 65 (límites aplicados) | ✅ |
| Veterinario con salud 25 → 85 | ✅ |
| Importar partida con dos mascotas y créditos negativos → una activa, créditos 0 | ✅ |
| Diseño en vertical y en móvil apaisado | ✅ (el diorama queda pequeño en vertical) |
| Compilación de producción: sin panel de pruebas ni acceso al estado | ✅ |
| PWA: manifest válido, service worker activo, recarga **sin conexión** conserva la partida | ✅ (Chromium) |

## Observaciones

- No hay botones sin función: tienda, inventario, álbum y agenda no se muestran hasta que existan.
- Aviso de consola de Three.js (`THREE.Clock` obsoleto, lo emite React Three Fiber): sin efecto funcional.
- En la versión publicada como artefacto de Claude no hay service worker (el visor no lo permite) y la descarga directa de la copia está bloqueada: se usa el botón «Copiar».
