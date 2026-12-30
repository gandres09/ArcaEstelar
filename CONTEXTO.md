# Contexto para seguir trabajando en Arca Estelar

Resumen de todo lo hecho hasta ahora, para que un chat nuevo de Claude pueda seguir sin perder nada.
Si sos Claude: leé este archivo entero antes de empezar.

## Cómo trabajar con el dueño

- Respondé en **español rioplatense** (voseo), corto y claro. El dueño vive en **Uruguay**.
- Nunca pongas el nombre del modelo en commits ni en el código.
- Los commits terminan con la línea `Co-Authored-By:` que indique la sesión.
- Antes de decir que algo anda, probalo (Playwright con Chromium en `/opt/pw-browsers/chromium`; el juego se sirve con `python3 -m http.server 8765` desde la carpeta del repo).

## Dónde está todo

| Qué | Dónde |
|---|---|
| Juego (código) | repo `gandres09/ArcaEstelar` (antes se llamaba `pruebas`), rama `main` |
| Juego en línea | https://gandres09.github.io/ArcaEstelar/ |
| Sitio con guías | repo `gandres09/gandres09.github.io` → https://gandres09.github.io |
| Generador del sitio | `tools/sitio/generar.py` + `tools/sitio/extraer-datos.mjs` |
| App de Android (en pausa) | carpetas `app/` y `tienda/`; la compilación solo corre a mano desde Actions |
| Kit para itch.io | `itchio/` (ZIP, portada, `COMO-SUBIR.md`) |
| Servidor dedicado (laptop) | `server/arca-server.mjs` + `server/LEEME.md` |
| Artefacto de Claude (copia jugable) | https://claude.ai/artifact/Vevtqm8Pb2ibX62fS1jYKJ |

## El juego

Juego de fábricas, automatización y supervivencia en JavaScript puro (scripts clásicos que comparten variables globales, sin bundler).
Archivos principales en `js/`: `data.js` (ítems, edificios, recetas, tecnologías), `sim.js`, `render.js`, `ui.js`, `input.js`,
`player.js`, `rpg.js` (combate, criaturas, jefes), `pet.js` (mascotas), `guardarropa.js` (estilos, velocidad, regalo),
`habilidades.js` (árbol de habilidades), `final.js` (la gente en órbita y los finales), `jefes.js` (peleas con jefes), `recuerdos.js` (escenas de la capitana), `desafios.js` (desafíos con medallas), `voces.js` (las siete piedras que cantan), `misiones.js` (capítulos, misiones y premios), `edificios.js`, `suelo.js`, `iconos.js` (dibujos), `ambiente.js` (luces, nubes, chispas, cables prolijos), `planeta.js` (sol, viento, agua, animales), `audio.js` (mezcla y efectos), `musica.js` (la música), `entorno.js` (cómo suena cada lugar); todo el sonido se hace por código,
`online.js` + `p2p.js` + `server.js` (multijugador), `factions.js` (bases aliadas/enemigas), `surfaces.js` (planetas), `moon.js`, `vulcan.js`, `markers.js`, `weather.js`.

Tiene: 3 etapas con dos finales, Luna y Vulcano, personaje con nivel y equipo, 7 especies de mascota, multijugador por código de sala
(PeerJS) o servidor dedicado, guardarropa, 10 capítulos de misiones y un regalo gratis cada 8 minutos.

**Regla:** no mencionar Factorio ni otros juegos en ningún texto (se sacaron todas las menciones a pedido del dueño).

### Últimos cambios
- **Quién está en cada lugar** (`quien.js`; pedido de Andy: tocaba una choza y no sabía quién dormía ahí): `whoHtml(e)` suma al panel de cada edificio la gente que duerme, trabaja, descansa o se junta ahí. Cada fila abre la ficha, *Volver* regresa al edificio (`vidaFrom`) y la ficha tiene *Ver su choza* (`showHut`). Solo lee la partida, no guarda nada. Un edificio nuevo para la gente suma su caso ahí; quien tenga una tarea en un edificio aparece solo (`folkAtWork`). Ningún panel queda vacío: si no hay nada que mostrar, sale su descripción.
- **Gente que se levantaba y se acostaba sin parar** (arreglado, `folkLife` en `gente.js`): de noche, al llegar al 97 % de descanso se levantaban y al instante volvían a tener sueño. Ahora quien ya está en la cama sigue hasta que termina su noche. Todo lo que cambia de estado según un número necesita un margen distinto para entrar y para salir.
- **Árbol de habilidades vacío** (arreglado): `planeta.js` tenía otra función `drawTree` (la de los árboles del bosque) y, como todos los scripts comparten variables globales, tapaba a la del árbol de habilidades, que ahora es `drawSkills`. Antes de sumar una función global, buscar que el nombre no exista en otro archivo de `js/`.
- **Listas desplegables de los paneles** (`updateInspector`): el panel se redibuja a cada rato mientras la máquina trabaja; las listas abiertas (`<details>`) se conservan y se abren al levantar el dedo, no con el clic del navegador.
- **A otro nivel, tanda 5: ganas de volver** (`desafios.js`, `voces.js`):
  - Seis desafíos (`DESAFIOS`), desde el título. Siempre el mismo mapa y equipo; se juegan en un cuarto lugar de guardado (`DESA_SLOT`) y no tocan las tres partidas (`backSlot` es a la que se vuelve). `S.desafio` apaga misiones, guía, voz de la Nave, sorpresas, aldea, logros, bichos sueltos y en línea. Las marcas quedan en el dispositivo (`arca-desafios`); los puntos dan trajes y una nave (`des:<n>` en el guardarropa). Los tiempos de medalla salen de simulaciones y de cuentas: ajustarlos con marcas de gente real.
  - Siete piedras que cantan (`VOCES`, `S.voces`), desde el capítulo 2 y también en partidas viejas. Se ubican de a una (`vozPlace`), no se marcan en el mapa y cada una despierta distinto. Se escuchan a menos de 30 casillas y el arco muestra el rumbo a quien juega en silencio. Las siete juntas dan una escena, el hallazgo `voces` y un traje. En una sala las despierta quien la abrió.
- **A otro nivel, tanda 4: momentos memorables** (`jefes.js`, `recuerdos.js`):
  - `JEFES` (tres fases con su lista de ataques y pausas) y `ATAQUES` (cuánto dura el aviso, forma, daño, mareo). Un ataque nuevo es una entrada en `ATAQUES`; un jefe nuevo, una en `JEFES` y otra en `CREATURES` con `boss: true`. El ataque en curso va en `c.bt` y viaja en la foto: solo lo empieza quien abrió la sala, y `JEFE.hits` evita que pegue dos veces. Balance: quedarse quieto duele como antes; esquivando, entre 2 y 10 veces menos.
  - Entrada con nombre (`c.wake`), barra de vida (`#jefe`), caída en cámara lenta (`jefeCae`, `slowFor`) y trofeos al lado de la Nave (`S.trofeos`).
  - Grabaciones de la capitana Inés Quiroga: `RECUERDOS` dice cuándo sale cada una (`S.recu`), una por vez, en un momento tranquilo y con cuatro minutos de separación. En una sala no salen solas. Se vuelven a ver desde Misiones.
- **A otro nivel, tanda 3: música y ambiente** (`musica.js`, `entorno.js`):
  - Hay un tema propio (`TEMA`, melodías A y B en grados de escala). Cada ánimo de `MOODS` lo toca con su escala, acordes, velocidad e instrumentos (`INST`) siguiendo un `plan` de momentos. Un ánimo nuevo es una entrada en `MOODS` y su caso en `musicMood()`. Los festejos (`chapter`, `win`, `mission`) usan el comienzo del mismo tema.
  - Suena por capas (`CAPAS`, `setLayer`). `scanDanger` mira dos veces por segundo si hay bichos cerca, pelea o jefe (`MUS.danger`, `MUS.boss`, `MUS.bossK`); las máquinas andando arman el ritmo (`MUS.factory`). Al terminar una pelea suena `alivio`, y al vencer a un jefe, `triunfo`. `MUS.trailer` fuerza un ánimo para probar.
  - `entorno.js` mira alrededor una vez por segundo (`LUGAR`: agua, bosque, lava, humo, fuego, gente) y de ahí salen las capas y los sonidos sueltos (`cadaTanto`). Tiene su propio volumen en Opciones (`settings.amb`).
- **A otro nivel, tanda 1** (`planeta.js`, `sensaciones.js`; Andy aceptó un plan de cinco tandas: vista, sensaciones, música, momentos memorables y ganas de volver. Las prueba de a una):
  - `planeta.js`: todo lo que se mueve en el mapa y no cambia la partida. Sombras que giran con la hora (`SUN`, `castShadow`), árboles con viento que ya **no** van pintados en el suelo (`drawTrees`; los que tapan al personaje se dibujan después, `drawTreesFront`), pasto alto que se abre al pasar, olas (`traceSea` guarda el contorno del agua en `chunk._sea`), animales (`critters`), gotas, focos de la caída y tierra que se apaga con la polución (`drawSmog`) y florece al limpiarla (`bloomLevel`).
  - `sensaciones.js`: lo pesado cae al construirlo (`popScale`), las máquinas saltan al terminar algo (`workDone`), la Nave cuenta lo que le llega (`hubGot`), el pico baja justo cuando sale el mineral (`mineBeat`), pasos según el suelo (`stepFx`) y golpes con freno, empujón y pedazos (`strikeFx`, `knock`, `gibs`). El freno (`hitStop`) no corre en una sala y se apaga con el temblor, desde Opciones.
  - Rendimiento: `richOn()` son los adornos nuevos. Si el juego baja de 40 cuadros se apagan **antes** de bajar la nitidez (`adaptQuality`). Lo nuevo que sea caro tiene que preguntar por `richOn()`.
- **Capítulos 3 a 5 más ágiles** (`misiones.js`; pedido de Andy: "que no se hagan largos"): las siete investigaciones de los capítulos 4 y 5 piden menos ciencia (de 41 a 27 minutos con 3 laboratorios y una ensambladora por ciencia), y bajaron las cantidades de `mil`, `verdes`, `plastico` y `azul`.
  - El capítulo 5 tiene dos misiones más en el medio (`chips`, `motores`). `S.misV` las da por hechas, sin avisos, a quien ya lo había pasado.
  - Cada misión de esos capítulos tiene `how`: se muestra una vez con Continuar (`missionCard` en `guia.js`) y queda en Misiones.
  - `missionTech()` elige la investigación que pide la misión; `nextTech` la sugiere primero e Investigación la pone arriba. `labsDry()` avisa qué ciencia les falta a los laboratorios.
  - `markOre()` marca en el mapa el petróleo y el cuarzo más cercanos. Generación de mapa 9: una veta chica de cuarzo a unas 70 casillas (antes, la más cercana quedaba a más de 230). Las partidas viejas conservan su mapa.
- **El final** (`final.js`; pedido de Andy: "que den ganas de llegar"): capítulo 9 nuevo, "Trescientas doce luces". Con el aire limpio se construye la **Plaza de aterrizaje** (`pista`) y la gente en órbita baja en 6 tandas de 52 (`TANDAS`, `S.desp`): cada una pide cosas de la fábrica, deja una ventaja para siempre y se queda a vivir en la plaza. El Arca pasó a ser el capítulo 10 y no sale hasta que estén los 312 despiertos.
  - Al despegar se elige entre dos finales (`FINALES`: `ida` y `quedar`; vistos en `S.finals`). Se vuelve al Dique para ver el otro, y desde Misiones se ven de nuevo.
  - Las escenas (`SCENES`, `SCENE_ART`) usan la pantalla de la caída (`INTRO.scene`); cada frase espera Continuar. También hay una al llegar a la órbita. En una sala el mundo sigue mientras tanto.
  - Premios por capítulo: quien tenía 9 pasa a 10 una sola vez (`arca-capitulos-v`), así nadie pierde el traje dorado. Una partida vieja terminada tiene el capítulo 9 para jugar.
- **Fábrica, árbol y aldea se necesitan** (`aldea.js`; pedido de Andy):
  - Oficio `operar`: la gente atiende máquinas y las acelera (`operMult`, `operBonus`). Desde la ficha de una máquina se pide que la atiendan primero.
  - `KITS`: herramientas, ropa y radio que salen de la fábrica y se le dan a cada persona.
  - Pedidos (`WANTS`, `newOrder`, `deliverOrder`): la aldea pide cosas de la fábrica y crece en 5 pasos (`TOWN`, a los 1, 4, 8, 13 y 20 envíos). Cada paso se dibuja en el mapa, trae una ventaja y da 2 estrellas. El máximo de gente pasa de 12 a 16.
- **Una sorpresa por capítulo del medio** (`sorpresas.js`): `SURPRISES` (puerta en el 2, tormenta en el 3, cavador en el 4, cápsula en el 5, meteoritos en el 6), una sola vez por partida (`S.surp`). Lo que se gana es para siempre (`PERKS`, en `S.perks`, "Hallazgos" en Misiones). Una nueva es una entrada con `ch`, `start` y `opts` o `step`.
- **Revisión general** (errores, rendimiento y balance): `noiseGrid` en `world.js` da lo mismo que `vnoise` para casillas enteras y arma el planeta mucho más rápido (si se toca, comprobar que el mapa de una semilla no cambie: las partidas guardadas dependen de eso). `walkPath` mira cada casilla una sola vez. Los jefes se acercan hasta donde llega una espada. Como mucho una pelea entre lugareños por día. Al caer dos veces, las mochilas se juntan.
- **Guardado más liviano**: `encodeOre` compara de a dos casillas y la contaminación se pega aparte. En una partida grande arma el guardado en la mitad de tiempo.
- **Comida y agua** (`vida.js`): se elige al empezar la partida (`S.hunger`: 0 sin hambre, 1 suave, 2 dura). Las partidas de antes y las salas en línea quedan sin hambre. Plantas silvestres que salen de la semilla (`bushAt`, vuelven a dar a los 8 minutos, `S.picked`), agua en la orilla, y platos con ventaja (`FOODS`, `BUFFS`, uno a la vez). La **Fogata** es un horno que solo acepta recetas de `SMELT` con `cook: true`; la **Huerta** y la **Cocina** son máquinas con recetas `farm` y `cook` (investigación `huerta`). Lo marcado `character: true` no existe en el modo Clásico.
- **Lugareños** (Andy los quiere muy profundos: una colonia donde cada persona tiene su vida). Aldea a pie de la Nave (también en partidas de antes), se contratan con comida, necesitan cama (**Choza**) y comen de la Nave. Máximo 12, o 16 cuando crece la aldea. No existen en el modo Clásico. En línea decide y calcula ánimo, salud e historias quien abrió la sala.
  - `personas.js`: quién es cada uno. `JOBS` (10 oficios con prioridad `v.prio` 0 a 3 y habilidad `v.skill`), `TRAITS`, `PASTS`, `MEM` (recuerdos que pesan en el ánimo por un rato), `thoughts(v)` (todos los motivos del ánimo), salud (`ILLS`), relaciones (`S.folk.rel`, `pairs`) y crisis (`CRISIS`). `fillPerson` arma a alguien a partir de su id y también convierte a los de la primera versión.
  - `quien.js`: quién está en cada edificio.
  - `gente.js`: qué hacen. `folkLife` (necesidades, dormir, tardecita juntos, peligro, trabajo), `WORK` (una función por oficio que devuelve la tarea) y el dibujo.
  - `historias.js`: `STORIES` (una historia nueva es una entrada con `ok`, `make`, `text` y `opts`, o `run` si no pide decisión), el diario (`folkLog`), los viajes y el panel. La próxima sale cada 4 a 8 minutos.
  - Los textos no usan género para la gente: no se sabe el de cada nombre.
  - En dura pueden morir (queda una lápida); en las otras, vuelven a la aldea.
- **Título, partidas y comienzo** (`titulo.js`): pantalla de título sobre el mundo en pausa, tres partidas (la 1 usa `SAVE_KEY` de siempre; las otras `-p2` y `-p3`; la nube guarda solo la 1), ventana Opciones y la caída de la nave al empezar (se puede saltar). Quien llega por `?sala=` o `?servidor=` entra directo; `?directo` saltea el título para pruebas.
- **Guía** (`guia.js`): `guideNow` marca en el mapa el próximo paso de los capítulos 1 y 2 (su `text` es también el "Siguiente paso" del panel y, con el panel cerrado, la plaquita `#paso`), `HUD_STEPS` hace aparecer los controles cuando hacen falta y `RADIO` son los mensajes de la Nave (cada uno una vez por partida, en `S.radio`). **Nada del tutorial se va solo** (lo pidió Andy: no llegaba a leerlo): los mensajes de la Nave, los carteles de capítulo y las dos primeras frases de la caída esperan el botón **Continuar**; un paso cambia cuando se detecta lo pedido, los que solo explican (`leer: true`) esperan el botón, y los que pasan solos (`espera: true`) quedan al menos lo que lleva leerlos (`steadyStep`, `readTime`). Los avisos (`toast`) también duran según su largo y hacen fila. La plaquita `#paso` no se esconde cuando habla la Nave ni cuando sale un cartel: el mensaje de la Nave se acomoda arriba (`--paso`), y al empezar primero saluda la Nave y después aparece el paso.
- **Cargar máquinas** (`cargar.js`): todas usan `slotsOf(e)` (ranuras que se tocan para sacar), una fila con lo tuyo para poner, "Recoger y cargar" y el mismo botón para las iguales de cerca. Una máquina nueva que se cargue a mano solo necesita su caso en `slotsOf`. A mano entra más que por cinta (`handLoad` en `sim.js`). Los botones actúan al levantar el dedo (`onTap`), así deslizar no carga nada. Al cargar solo, a un horno que ya recibe mineral por cinta o taladro nunca se le mezcla otra cosa (`slotBest`).
- **Sensaciones** (`sensaciones.js`): rebote al construir (`e._pop`), esquirlas, objetos que vuelan hasta el personaje con su contador, anillo al subir de nivel, bordes rojos con poca vida y restos del choque. El temblor se apaga desde Opciones.
- **Árbol de habilidades** (`habilidades.js`; menú, botón en Equipo o tecla K): 645 estrellas (`VEC` son las 5 de afuera, para la gente y las máquinas). Andy lo quiere enorme, con cada estrella dando poco, para que haya muchas formas de jugar.
  - Anillos: `SKY` (6 constelaciones del centro), camino `a`, `MID` (12), camino `b`, `FAR` (20). Para sumar una constelación alcanza con una línea en `MID` o `FAR` con una figura de `SHAPES`. No cambiar el orden: los ids guardados dependen de la posición.
  - 3 puntos por nivel y 4 por capítulo (`treePoints`), más 2 por cada paso de la aldea. Las partidas viejas reciben los que les tocan. Olvidar es gratis.
  - Lo aprendido va en `S.player.tree` (siempre se reemplaza la lista entera). Los efectos están en `FX` (texto y cuánto da una chica) y se leen con `treeFx(p)` o `myFx()`; uno nuevo también va en `FX_ICON`.
  - Balance medido a nivel 30: un personaje dedicado al daño pega entre 2 y 3 veces más; uno dedicado a aguantar resiste unas 5 veces más golpes y pega menos.
  - Efectos del propio personaje y de su gente (`folkFx()`: en línea valen las estrellas de quien abrió la sala). Nada que cambie las torretas, porque en línea cada compu simula lo mismo. La suerte con el botín solo cuenta para el anfitrión, que es quien lo reparte. El modo Clásico no tiene árbol.
- Cintas: lo que entra de costado se dibuja cruzando desde el borde (`_s` en `sim.js`). La lógica no cambió.
- **Segunda vuelta de gráficos e interfaz** (Andy la pidió "mucho menos IA"):
  - `edificios.js`: edificios con techo y frente (`BUILD_ART`, `block`), cintas que doblan, personaje y mascotas de costado.
  - `suelo.js`: pasto, orillas redondeadas, flores, barrancos y árboles (`drawGround`).
  - `iconos.js`: íconos propios. En los textos se escribe el emoji de siempre y se cambia solo por el dibujo (`EMOJI`, `ICONS`); en el mapa, `drawIcon`. Un emoji nuevo hay que agregarlo a `EMOJI`.
  - `style.css`: aspecto de equipo de a bordo. Chapa gris hueso, borde de tinta, naranja solo para lo elegido o urgente. Sin degradés, brillos, pastillas redondas ni emojis. De noche la chapa se oscurece (`body.noche`). Las lecturas usan `.placa`.
  - Panel lateral con solapas Misión, Mochila y Nave (`showSideTab`); menú ordenado por secciones; lo que se investiga se ve en el botón de arriba.
- **Relanzamiento**: capítulos con misiones y recompensas, música que cambia según lo que pasa, sonidos de ambiente, luz de noche con color, atardeceres, nubes, chispas y cables sin enredos.
- Se sacaron la tienda, las compras y los anuncios. Los estilos y mascotas se ganan completando capítulos. Quien tenía un pack lo conserva (`hadPack`).
- Vulcano y la velocidad x2/x3 (jugando solo) son para todos.
- Los adornos se apagan solos si el equipo no da (`lowEnd` en `ambiente.js`).
- Modo Clásico: ahora se puede **fabricar a mano** (`player.js`: `craftQueue`, `updateCraft`); antes faltaban engranajes y no se podía avanzar.
- Celular: el panel del inventario empieza debajo de la barra de arriba (`--topbar-end`, la mide `main.js`).
- `tools/bot-core.js` fabrica engranajes a mano al principio (el bot se quedaba trabado).
- Botón ⚔️ Auto / 🎯 Manual para el ataque automático (`rpg.js`: `autoAttack`, `toggleAutoAttack`, `pickAtkTarget`).
- Marca 💀 en el mapa donde moriste (`markers.js`: `markDeath`).
- Botón para ocultar investigaciones ya hechas (`ui.js`: `hideDoneTechs`).
- Mascotas: perro y gato gratis, conejo (logro "A todo vapor"), zorro (llegar al espacio), Robo-perro, Dragoncito y Pingüino espacial (premios de capítulos).

## Sin negocio

El dueño quiere **un juego para jugar**. Nada de publicidad, compras ni app en Google Play: no proponerlo.
Lo que se había hecho para eso quedó guardado en `app/`, `tienda/` y `tools/sitio/`, sin uso.

## Pendientes

1. Probar en un teléfono de verdad (hasta ahora solo en el navegador simulando).
2. Opcional: subir el ZIP a itch.io siguiendo `itchio/COMO-SUBIR.md`.

## Cómo publicar cambios

1. Editar y probar.
2. Commit y `git push origin main` → GitHub Pages actualiza el juego. Cambiar también el número `?v=` de `index.html`, para que los navegadores bajen la versión nueva.
3. Para el artefacto de Claude: armar la página desde `index.html` sin las líneas de meta/manifest/íconos y publicar los JS que cambiaron.
4. Rehacer `itchio/arca-estelar-web.zip` con los mismos archivos que ya trae (index, estilos, `js/`, íconos).
5. Si cambian tecnologías, edificios o mascotas, regenerar el sitio: extraer datos con `tools/sitio/extraer-datos.mjs` y correr `tools/sitio/generar.py <datos.json> <carpeta del repo gandres09.github.io>`.
