# Estado del proyecto

Leyenda: ✅ implementado · 🟡 implementado en versión simplificada · ⬜ pendiente

## Fase 1 — Núcleo funcional

| Elemento | Estado | Notas |
|---|---|---|
| Arquitectura (motor separado del 3D) | ✅ | |
| Pantalla de bienvenida con las 4 especies animadas | ✅ | Reaccionan al toque; mensaje educativo por especie |
| Adopción en pasos: especie, variedad, sexo, color, nombre, identificación, hogar | ✅ | |
| Tutorial interactivo | 🟡 | 3 pasos (caricia, comida, barras) |
| Mascota 3D con comportamiento autónomo | ✅ | Modelos procedurales **provisionales** |
| Vivienda con salón, habitación y cuarto de baño (perro, gato y loro) | ✅ | Selector de estancias arriba; la mascota cruza las puertas (salón ↔ habitación ↔ baño). El baño tiene bañera (se llena de agua al bañarse), lavabo con espejo, toallero y alfombrilla; el baño por gestos ocurre ahí. El salón tiene además la puerta de la calle, que lleva al paseo |
| (anterior) Vivienda con salón y habitación | ✅ | Cambio de requisito respecto a la estancia única inicial. Botón 🚪 o tocar la puerta; la mascota cruza por la puerta. Dormir la lleva a la habitación y comer, jugar o asearse, al salón. Muebles nuevos con los que interactúa: sofá, cama grande, armario, mesilla con lámpara y segunda ventana. El pez sigue en una estancia con su acuario |
| Relaciones en el parque | ✅ | Cada pareja de animales se presenta una sola vez: quedan como amigos (luego juegan a perseguirse) o como rivales (una pelea en la nube y ya no se buscan más). Los animales no se atraviesan entre sí |
| Vuelta del parque | ✅ | Siempre al salón; llega rascándose con la pata trasera, se sacude, piensa 🤢 y desprende ondas de mal olor con un par de moscas mientras la higiene esté por debajo de 25 |
| Paseo por la calle y parque (perro y gato) | ✅ | Cámara más alejada, coches aparcados y edificios al fondo. En el parque los perros se presentan oliéndose el culete y piensan 🤝/💛, se persiguen, a veces se pelean dentro de una nube que se toca para separarlos, y van a los árboles a hacer pis. La mascota del jugador, tras su árbol, conoce a otro perro y luego juega sola: salta, sube, corre en círculos, se rasca con la pata trasera, se estira. El gato se lame las patas, se acicala y se estira. Al volver: higiene muy baja, hambre y sed |
| (anterior) Paseo | Cambio de requisito respecto a «sin exteriores». Calle con correa, botón para soltarla al llegar, parque con rampa, valla de salto, puente, tocones y banco de madera, otros perros si la mascota es perro, y botón para volver a casa. El perro corre a su árbol, lo huele y hace pis; el gato pasea a disgusto |
| Identificación con el nombre en 3D | ✅ | Hueso (perro), pez (gato), pipa en la pared (loro), pegatina en el acuario (pez) |
| Interfaz principal (barra superior, necesidades, acciones) | ✅ | |
| Seis necesidades con estados, iconos y texto | ✅ | En el pez: calidad del agua y limpieza del acuario |
| Simulación por marcas temporales, noche, vacaciones, límites de ausencia | ✅ | |
| Persistencia, recuperación, validación, migraciones, exportar/importar | ✅ | |
| Una sola mascota activa | ✅ | |

## Fase 2 — Interacción

| Elemento | Estado | Notas |
|---|---|---|
| Animaciones por estado (andar, volar, nadar, comer, dormir, etc.) | 🟡 | Procedurales |
| Personalidad (6 tipos) y carácter por variedad | 🟡 | Los cachorros corren más y paran menos; al crecer se vuelven pausados. Cada raza tiene energía y «voz» propias (el chihuahua corre, juega y ladra mucho; el persa es tranquilo y callado). Dicen que no con la cabeza cuando rechazan algo |
| Caricias deslizando el dedo; toque para llamar su atención | ✅ | |
| Mascota dirigible: tocar el suelo o un objeto la envía allí | ✅ | Ventana (se asoma), planta (olfatea), pelota (juega, tres carreras), cama, cuadro, lámpara, cuencos; gato: rascador y arenero; loro: perchas, rama, gimnasio y bañera; pez: nada al punto tocado del acuario |
| Cámara que sigue suavemente a la mascota | ✅ | |
| Caca y pis aleatorios, limpiables con un toque | ✅ | Perro: en el suelo; gato: siempre en su arenero; loro: excrementos bajo su percha; pez: residuos en el fondo (también se retiran con «Limpiar»). Sin recoger restan higiene; recogerlos la sube y da recompensa (3 al día) |
| Lámpara que se enciende y apaga, cortinas que se abren y cierran | ✅ | Cambian la iluminación de la estancia |
| Movimiento y paseo autónomo | 🟡 | Acelera, frena y gira en curva; recorre toda la estancia encadenando puntos y visita por su cuenta ventana, planta, juguetes y cama. Sigue sin esquivar muebles |
| Pensamientos con emoji | ✅ | Nube sobre la cabeza con la necesidad más baja: hambre, sed, sueño, ganas de jugar, mal olor o malestar |
| Lenguaje corporal | 🟡 | Cola rapidísima cuando está emocionado; orejas atentas o pegadas hacia atrás y cola baja cuando algo no le gusta o se encuentra mal |
| Ritmo de sesión | ✅ | Con la app abierta las barras bajan en minutos (comida de 100 a 0 en unos 11 min) para rellenarlas un par de veces por sesión de 15 min; con la app cerrada sigue el ritmo lento de una visita al día. Cada sesión empieza de día y con la mascota despierta |
| Cuenco de comida | ✅ | Empieza vacío; «Comida» lo llena, la mascota va a comer y queda vacío. Si tiene hambre y el cuenco sigue vacío, lo coge con la boca y te lo enseña pensando 🍖 |
| Iniciativas de la mascota en casa | ✅ | Coge su plato con la boca y te lo enseña pensando 🍖 cuando tiene hambre; rasca la puerta de la calle pensando 🦮 cuando quiere pasear (perro); muerde el sofá o la mesilla (sobre todo de cachorro); se esconde en el armario y se asoma; se sube a la cama |
| Adelantar el sueño | ✅ | Botón visible mientras duerme: despierta con el descanso lleno; no acelera el crecimiento |
| Varias partidas («Mis mascotas») | ✅ | Hasta 8 partidas independientes, una mascota activa en cada una; botón 🏠 para volver al inicio y adoptar desde cero |
| Alimentación | 🟡 | Comida básica con botón o tocando el cuenco. Premios y menús comprados aparecen en un tercer plato y la mascota va a comérselos. Falta: abrir envases, arrastrar, limpiar recipientes, favoritos |
| Aseo | 🟡 | Perro y gato: baño por gestos arrastrando jabón, manguera y secador sobre la mascota, con espuma, agua y aire visibles. Loro (pulverización) y pez (limpieza) siguen con botón. Faltan toalla y cepillo |
| Juego | 🟡 | Juguetes comprados que se quedan en la estancia: palo (lo recoge, lo pasea y lo trae), cuerda, peluche, ratón, varita con pluma y escalera. Perro/gato persiguen la pelota; loro va a su zona de juegos; pez cruza el arco. Faltan minijuegos y entrenamiento |
| Descanso y día-noche | 🟡 | Luz, cielo y lámpara cambian con la hora; duerme en su cama. Falta apagar luces manualmente y sonido ambiente |
| Sonidos | 🟡 | Sintetizados. Falta música y ambiente |

## Fase 3 — Contenido y economía

| Elemento | Estado | Notas |
|---|---|---|
| Cuatro especies y 24 variedades con colores | 🟡 | Diferencias visuales paramétricas; comportamientos propios solo como energía y texto |
| Créditos, recompensas con límites diarios, tabla de precios | ✅ | |
| Veterinario | 🟡 | Revisión básica gratuita con tratamiento y registro. Falta escena 3D, cartilla completa, vacunas |
| Tienda con categorías, inventario («Mis cosas») y objetos equipables | ✅ | Solo ofrece productos de la especie activa. Lo equipado se ve en la estancia: paredes, suelo, alfombra, cama, comederos, juguete, identificación, adornos de acuario y jaula de descanso. Consumibles: premios (tope de 3 al día), menú de otro sabor y cuidado de higiene por especie |
| Editor de decoración | 🟡 | Colores y objetos se cambian desde la tienda con vista en directo. Falta colocar y rotar objetos arrastrando sobre puntos de anclaje |

## Fase 4 — Crecimiento y legado

| Elemento | Estado | Notas |
|---|---|---|
| Etapas bebé / infante / adulto con cambio físico | ✅ | Tamaño y proporción de cabeza. Faltan animaciones propias por etapa |
| Álbum de recuerdos | ✅ | Botón 📷 para fotografiar la escena 3D (encuadre centrado en la mascota, hasta 24 fotos por partida) y botón 📖 con tres pestañas: fotos, momentos importantes y «Mis recuerdos» para generaciones anteriores (vacío hasta que exista el ciclo de vida) |
| Vida finita de 28 días | 🟡 | Motor y pruebas listos; falta el ajuste en la interfaz |
| Pareja, cría, despedida, nueva generación, árbol genealógico | ⬜ | |
| Agenda diaria | ✅ | Botón 📋 con contador de tareas pendientes. Tareas según especie y etapa (paseo para el perro, mimos para los bebés). Cada tarea hecha se celebra con un aviso; la agenda completa, con una tarjeta y confeti |
| Resumen semanal | ✅ | Cuadrícula de los últimos 7 días por tarea, días visitados, lo que mejor se le da y qué recordar la próxima semana. Sin notas ni comparaciones |
| Logros | ✅ | 10 insignias con barra de progreso; cada una regala 20 Huellitas. «Mi primera familia» queda bloqueada hasta que exista el ciclo de vida |

## Fase 5 — Optimización y publicación

| Elemento | Estado | Notas |
|---|---|---|
| PWA instalable y offline | ✅ | Verificado en Chromium emulado, no en iPad |
| Perfiles gráficos y pausa de render | ✅ | |
| Accesibilidad | 🟡 | Botones grandes, texto + icono + trama en las barras, movimiento reducido, texto grande. Falta revisión de contraste y lector de pantalla |
| PIN familiar | ⬜ | |
| Pruebas en iPad físico | ⬜ | |

## Limitaciones conocidas

- Los modelos son provisionales. Rediseñados con proporciones «chibi» (cabeza grande, ojos con doble brillo, mejillas, sonrisa), pero siguen siendo procedurales.
- La mascota no esquiva muebles al caminar; el pez puede atravesar plantas.
- Los iconos de la interfaz son emoji del sistema (varían entre dispositivos).
- El suelo es ahora una tarima generada por código (lamas, juntas y veta), sin imágenes externas.
- El paquete JavaScript pesa 1,25 MB (348 kB comprimido); falta la carga diferida.
- En vertical el diorama se ve pequeño.

## v0.13 — Sonido y razas nuevas
- Música de fondo suave y alegre generada en el momento (do mayor, C–G–Am–F), con interruptor propio en Ajustes.
- Voces por especie: ladrido, maullido, silbido del loro y burbujas del pez. Suenan cuando la mascota te dice algo o piensa en algo.
- Tono según la edad: cachorro más agudo, infante intermedio, adulto normal. Razas pequeñas (chihuahua, salchicha): siempre el mismo «yip» agudo. Bulldog: voz grave y ronca.
- Razas nuevas: bulldog, salchicha y pez payaso (con anémona en el acuario).

## v0.14 — Sonido en iPad, paseos por la casa y rasgos adultos
- Sonido: el audio arranca con gestos que iOS acepta (touchend, click, pointerup, tecla) y no solo con pointerdown; búfer mudo de desbloqueo; `navigator.audioSession = 'playback'` para que suene con el interruptor de silencio; se reanuda al volver a la app. Volumen general subido y compresor en la salida.
- La mascota va por libre entre salón, habitación y baño (la vista la acompaña) y corre más dentro de casa.
- Bulldog francés: orejas de murciélago erguidas y abiertas hacia delante, hocico chato, cuatro capas (atigrado, leonado, crema, blanco y negro).
- Rasgos adultos para perros y gatos: cabeza proporcionalmente menor, hocico y patas más largos, ojos más pequeños, orejas algo mayores, sin coloretes; collar ajustado.
- Parque: pis y cacas (propias y de otros perros) que desaparecen al tocarlas; los perros ladran cuando quieren, sobre todo al correr y jugar, cada uno con su voz.

## v0.14.1
- Corregido: si le dabas de comer mientras te enseñaba el plato vacío, se quedaba con el plato pegado a la boca. Ahora lo suelta al comer, al recibir cualquier orden o pasados unos segundos.

## v0.15 — Peces
- Pecera abierta (sin tapa), con superficie del agua visible.
- Al dar de comer caen copos verdes desde la superficie; el pez sube a por ellos y los sigue hasta el fondo.
- El agua se enturbia (color verdoso, verdín en el cristal y motas) según la calidad del agua y la limpieza, y vuelve a ser transparente al cambiarla o limpiarla.
- Contento (jugar, agua nueva, tras limpiar o con las necesidades altas): nada muy rápido en todas direcciones.
- Si le falta algo, se acerca al cristal mirándote y lo golpea con el morro (tres toques con sonido) mientras piensa lo que necesita (🦐, 💧, 🧽, 🎈, 💤, 🩺).
- Rediseño tierno de todos los peces: cuerpo rechoncho, ojos enormes, mofletes y boquita que se mueve. Pez payaso con franjas blancas bordeadas de negro que abrazan el cuerpo, aletas con borde negro y dorsal en dos lóbulos.

## v0.16 — Voces grabadas
- Grabaciones aportadas por el usuario (ElevenLabs) en `src/assets/sounds/`, normalizadas a mono −16 LUFS. `src/audio/clips.ts` marca los tramos de cada vocalización; cada vez suena uno distinto.
- Perro: cachorro e infante → grabación de cachorro (infante algo más grave); adulto → perro adulto; razas pequeñas → siempre el mismo ladrido de cachorro; bulldog francés → adulto más grave. Perros del parque: adulto con su propio tono.
- Gato: cachorro/infante → gatito; adulto → gato adulto.
- Ave: cría/infante → pollito; guacamayo adulto → guacamaya; resto de aves adultas → pájaro cantor.
- Pez: burbujas sintetizadas. Si una grabación no carga, se usa la voz sintetizada.
- Los audios entran en la caché sin conexión de la PWA.

## v0.16.1
- Pantalla de elegir mascota: las voces son las grabadas y de cría. Las grabaciones se descargan al abrir la app y, si aún se están preparando, se espera a ellas en vez de usar la voz sintetizada. Corregido que el primer sonido tras abrir la app quedara bloqueado.

## v0.17 — Calle adorable
- Coches de juguete: carrocería en cápsula, cabina en cúpula, ruedas gorditas con tapacubos, faros con brillo, mofletes y sonrisa; colores pastel.
- Acera con macetas de flores, boca de riego, bolardos de colores y farolas redondeadas; flores en los jardines de las casas.
- De camino al parque el perro se para a oler flores y postes (a veces marca uno, y cuenta como que ya ha hecho sus necesidades fuera). Tocar la acera no le corta el olfateo: termina y sigue. El gato huele menos y nunca marca.
