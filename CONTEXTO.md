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
| Sitio con guías (AdSense) | repo `gandres09/gandres09.github.io` → https://gandres09.github.io |
| Generador del sitio | `tools/sitio/generar.py` + `tools/sitio/extraer-datos.mjs` |
| App de Android | carpeta `app/` (Capacitor) — guía en `app/LEEME.md` |
| Compilación automática de la app | `.github/workflows/app-android.yml` (Actions → "App de Android" → Artifacts: APK y AAB) |
| Kit para Google Play | `tienda/FICHA.md` y `tienda/COMO-PUBLICAR.md` |
| Kit para itch.io | `itchio/` (ZIP, portada, `COMO-SUBIR.md`) |
| Servidor dedicado (laptop) | `server/arca-server.mjs` + `server/LEEME.md` |
| Artefacto de Claude (copia jugable) | https://claude.ai/artifact/Vevtqm8Pb2ibX62fS1jYKJ |

## El juego

Juego de fábricas, automatización y supervivencia en JavaScript puro (scripts clásicos que comparten variables globales, sin bundler).
Archivos principales en `js/`: `data.js` (ítems, edificios, recetas, tecnologías), `sim.js`, `render.js`, `ui.js`, `input.js`,
`player.js`, `rpg.js` (combate, criaturas, jefes), `pet.js` (mascotas), `tienda.js` (tienda, guardarropa, regalos, anuncios),
`online.js` + `p2p.js` + `server.js` (multijugador), `factions.js` (bases aliadas/enemigas), `surfaces.js` (planetas), `moon.js`, `vulcan.js`, `markers.js`, `weather.js`.

Tiene: 3 etapas con final, Luna y Vulcano, personaje con nivel y equipo, 7 especies de mascota, multijugador por código de sala
(PeerJS) o servidor dedicado, guardarropa, tienda y regalo con anuncio cada 8 minutos.

**Regla:** no mencionar Factorio ni otros juegos en ningún texto (se sacaron todas las menciones a pedido del dueño).

### Últimos cambios
- Modo Clásico: ahora se puede **fabricar a mano** (`player.js`: `craftQueue`, `updateCraft`); antes faltaban engranajes y no se podía avanzar.
- Celular: el panel del inventario empieza debajo de la barra de arriba (`--topbar-end`, la mide `main.js`).
- `tools/bot-core.js` fabrica engranajes a mano al principio (el bot se quedaba trabado).
- Botón ⚔️ Auto / 🎯 Manual para el ataque automático (`rpg.js`: `autoAttack`, `toggleAutoAttack`, `pickAtkTarget`).
- Marca 💀 en el mapa donde moriste (`markers.js`: `markDeath`).
- Botón para ocultar investigaciones ya hechas (`ui.js`: `hideDoneTechs`).
- Mascotas: perro y gato gratis, conejo (logro "A todo vapor"), zorro (llegar al espacio), Robo-perro, Dragoncito y Pingüino espacial (Pack de mascotas).

## Monetización

- Juego **gratis de punta a punta**. Compras opcionales (IDs de Play en `tienda/FICHA.md`):
  `fundador`, `sin_anuncios`, `velocidad`, `investigacion`, `vulcano`, `mascotas`, `estilos`.
- Hay un código de regalo que da el Pase Fundador (lo tiene el dueño; en el código solo está su hash, en `GIFT_CODES` de `js/tienda.js`).
- **AdSense**: cuenta `ca-pub-4866807668376242`. El sitio `gandres09.github.io` **ya fue aprobado**. `ads.txt` y `app-ads.txt` publicados.
- En la web el regalo usa H5 Games Ads (`window.ARCA_ADS = { client: 'ca-pub-…' }` en `index.html`); mientras no esté configurado muestra un anuncio de prueba de 5 s.
- En la app usa **AdMob** (IDs en `app/admob.json`; vacíos = anuncios de prueba de Google) y **Google Play Billing** (cordova-plugin-purchase).

## Pendientes (lo que falta hacer)

1. **AdSense – pagos**: el dueño tiene que completar el formulario fiscal **W-8BEN** (persona física, Uruguay), esperar el **PIN por correo** y cargar la cuenta bancaria (ideal caja de ahorro en dólares, con SWIFT). Se cobra al llegar a 100 USD.
2. **H5 Games Ads**: pedir el acceso en AdSense para `https://gandres09.github.io/ArcaEstelar/`. Cuando lo aprueben, agregar `window.ARCA_ADS = { client: 'ca-pub-4866807668376242' }` en el `<head>` de `index.html`.
3. **AdMob**: el dueño crea la app y un bloque "Recompensado" y pasa los dos ID → ponerlos en `app/admob.json` (`appId` con `~`, `rewardedId` con `/`) y subir.
4. **Llave de firma en GitHub**: secrets `ARCA_KEYSTORE_B64` y `ARCA_KEYSTORE_PASSWORD` en el repo ArcaEstelar (Settings → Secrets and variables → Actions). El dueño tiene los archivos (`arca-subida.jks` y los dos `.txt`). Claude no puede cargar secrets.
5. **Google Play**: cuenta de desarrollador (25 USD), prueba cerrada con **12 testers durante 14 días**, crear los 7 productos, subir el `.aab` que sale de Actions.
6. **Probar el APK en un Android real** (nunca se probó en un teléfono; solo en el navegador simulando).
7. **itch.io**: subir el ZIP siguiendo `itchio/COMO-SUBIR.md`.

## Cómo publicar cambios

1. Editar y probar.
2. Commit y `git push origin main` → GitHub Pages actualiza el juego y Actions arma la app sola.
3. Para el artefacto de Claude: armar la página desde `index.html` sin las líneas de meta/manifest/íconos y publicar los JS que cambiaron.
4. Rehacer `itchio/arca-estelar-web.zip` con los mismos archivos que ya trae (index, estilos, `js/`, íconos).
5. Si cambian tecnologías, edificios o mascotas, regenerar el sitio: extraer datos con `tools/sitio/extraer-datos.mjs` y correr `tools/sitio/generar.py <datos.json> <carpeta del repo gandres09.github.io>`.
