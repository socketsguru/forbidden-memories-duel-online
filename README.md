# Forbidden Memories Online

Duelos 1 contra 1 al estilo del Forbidden Memories de PS1, contra la máquina o en línea: <https://yugi.durazno.org>

## Carpetas

| Carpeta | Qué hay |
| --- | --- |
| `web/` | La pantalla del juego (Svelte 5 + Vite). `web/brand/` es la portada que se ve al compartir el enlace |
| `web/media/` | **Todas las imágenes, música y sonidos**, y cómo reemplazarlos: [web/media/README.md](web/media/README.md) |
| `worker/` | El servidor (Cloudflare Workers): reglas, salas, rivales de la máquina y panel de métricas |
| `shared/` | Lo que usan los dos: cartas, mazos, combinaciones y tiempos |
| `data/` | Datos originales de las cartas; `npm run compile-data` los convierte en `shared/generated/` |
| `migrations/` | Tablas de las métricas |
| `music/` | Los temas y cómo cambiarlos: [music/README.md](music/README.md) |
| `research/` | De dónde salen las fusiones y reglas |
| `scripts/` | Herramientas que se corren a mano |

## Comandos

```sh
npm run dev          # el juego completo en local
npm test             # pruebas de las reglas
npm run typecheck
npm run deploy       # compila y publica
npm run stats        # panel de métricas
npm run measure      # equilibrio de los mazos y fuerza de cada rival
npm run deploy:docs  # publica la documentación (privada, no está en este repositorio)
npm run build:brand  # portada e iconos
npm run build:music  # música
```
