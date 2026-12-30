---
title: Métricas
description: Qué se cuenta, dónde se ve y quién puede entrar.
---

- **Desde cualquier lugar:** <https://yugi.durazno.org/admin>, solo para quien administra el juego.
- **En tu Mac:** `npm run stats` abre el mismo panel con tu sesión de Wrangler.

## Qué se guarda

| Tabla | Contenido |
|---|---|
| `visits` | Un renglón por visitante y día, y si venía de un celular |
| `duels` | Mazos, modo, ganador, motivo, turnos y duración |

Un visitante es un número al azar que guarda su navegador. No se guardan nombres, correos ni direcciones IP. Un duelo sin ganador es uno que abandonaron.

## No contarte a ti

Abre <https://yugi.durazno.org/?yo> una vez en cada navegador que uses. Ese navegador deja de contar para siempre, aunque cambie tu IP.

## Quién puede entrar

Lo decide Cloudflare Access. Los pasos están en `worker/src/admin/README.md`.
