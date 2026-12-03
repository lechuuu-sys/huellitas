# Huellitas 🐾

**«Pequeñas huellas, grandes responsabilidades».** Videojuego educativo de mascotas virtuales (perro, gato, loro y pez) para niños a partir de 6 años. PWA instalable, pensada para iPad, sin servidores, sin publicidad, sin compras y sin recogida de datos.

> Estado: **Fase 1 (núcleo funcional) completa**, con parte de la Fase 2 en versión simplificada. Ver `docs/ESTADO.md`.

## Requisitos

- Node.js 20 o superior y npm.
- Python 3 + Pillow solo si se quieren regenerar los iconos (`npm run icons`).

## Ejecutar en local

```bash
npm install
npm run dev          # http://localhost:5173 — incluye el panel de pruebas (botón 🛠)
npm test             # pruebas del motor con reloj simulado
```

Para probar en el iPad contra el ordenador: `npm run dev -- --host` y abrir `http://IP-del-ordenador:5173` en Safari (misma wifi). La instalación como app y el modo offline requieren HTTPS (ver siguiente apartado).

## Compilar

| Comando | Resultado | Panel de pruebas | Service worker |
|---|---|---|---|
| `npm run build` | `dist/` — PWA de producción | No | Sí |
| `npm run build:demo` | `dist-demo/index.html` — un único archivo autocontenido | Sí | No |
| `npm run preview` | Sirve `dist/` en local para revisarla | — | — |

## Publicar en un alojamiento HTTPS

`dist/` es estático y usa rutas relativas (`base: './'`), así que funciona en cualquier subcarpeta.

- **GitHub Pages (recomendado):** subir este proyecto a un repositorio y, en *Settings → Pages → Source*, elegir **GitHub Actions**. El flujo `.github/workflows/deploy.yml` prueba, compila y publica en cada `push` a `main`. La URL `https://usuario.github.io/huellitas/` ya es HTTPS.
- **Netlify / Cloudflare Pages / Vercel:** comando de build `npm run build`, carpeta de salida `dist`.
- **Servidor propio:** copiar `dist/` tras un servidor con certificado. Servir `sw.js` y `manifest.webmanifest` sin caché larga.

## Instalar en el iPad

1. Abrir la URL HTTPS en **Safari** (no en otro navegador).
2. Pulsar **Compartir** → **Añadir a pantalla de inicio** → **Añadir**.
3. Abrir Huellitas desde el icono una vez con conexión para que se descarguen los recursos. A partir de ahí funciona sin conexión.

Importante: la partida vive en el almacenamiento de la app instalada. iOS puede borrarlo si la app no se usa durante semanas; en *Ajustes → Copia de seguridad* se puede exportar e importar la partida.

## Documentación

- `docs/ARQUITECTURA.md` — estructura, decisiones técnicas, modelo de datos y cómo sustituir los modelos provisionales.
- `docs/ESTADO.md` — funcionalidades implementadas, simplificadas y pendientes, por fase.
- `docs/PRUEBAS.md` — informe de pruebas y su alcance real.
