---
title: Publicar
description: Cómo publicar el juego y esta documentación, y cómo regresar a una versión anterior.
---

## El juego

```sh
npm test          # reglas, mazos, textos e imágenes
npm run deploy    # compila, revisa los tipos y publica
```

En unos segundos está en <https://yugi.durazno.org>. Los duelos abiertos no se pierden: la pantalla se reconecta y la partida sigue. Quien ya tenía la página abierta ve la versión nueva al recargar.

## Regresar a la versión anterior

```sh
npx wrangler rollback
```

Regresa el juego, no los datos. Las métricas quedan igual.

## Probar en tu Mac

```sh
npm install
npx wrangler d1 migrations apply yugi-metrics --local   # solo la primera vez
npm run dev
```

Abre <http://localhost:8787>. Es el juego completo, con salas y métricas propias, sin tocar producción.

## Esta documentación

Las páginas son archivos de texto en `docs/`, y `docs-site/` las convierte en sitio con [Starlight](https://starlight.astro.build). Cloudflare Pages está conectado al repositorio de GitHub: **cada push a `master` la publica sola** en uno o dos minutos.

- **El menú** se ordena en `docs/docs.json`.
- **Para verla antes:** `cd docs-site && npm install && npm run dev`.

:::caution[Al crear proyectos de Pages]
No corras `wrangler pages project create` dentro de esta carpeta. Wrangler toma la configuración del juego y publica una copia con el nombre nuevo, que además se queda con el dominio. Hazlo desde una carpeta vacía.
:::

## La cuenta

| Cosa | Nombre en Cloudflare |
|---|---|
| Worker del juego | `forbidden-memories-duel-online` |
| Base de métricas (D1) | `yugi-metrics` |
| Documentación (Pages) | `docs-yugi` |
| Acceso al panel de métricas (Access) | `yugi` |

El dominio y las conexiones están en `wrangler.jsonc`. No hay contraseñas ni llaves en el proyecto.
