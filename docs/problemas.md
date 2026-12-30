---
title: Problemas comunes
description: Qué revisar cuando algo no funciona.
---

## Sigo viendo la versión anterior

Recarga la página. Si sigue igual, comprueba que se publicó: `npx wrangler deployments list` muestra la fecha de cada versión.

## `/admin` dice *Not found*

El pase de Access no llegó o no corresponde. Revisa `ACCESS_AUD` en `wrangler.jsonc`, como explica `worker/src/admin/README.md`.

## Una carta sale sin imagen

Las imágenes llegan de YGOPRODeck. Abre `https://yugi.durazno.org/art/small/<número>.jpg`, con el número que tiene en `data/card-art.csv`. Si no aparece, pon la imagen en `web/media/cards/` con el número de la carta.

## Un duelo se quedó trabado

```sh
npx wrangler tail
```

Muestra en vivo lo que pasa en el servidor. Busca `Action rejected`: la pantalla nunca debería ofrecer una jugada prohibida, así que cada rechazo señala un error.

## El reloj empieza antes o después de la animación

La duración en `shared/pacing.ts` ya no coincide con la de `Director`. Está explicado en [Un turno por dentro](/un-turno/).

## El terreno se ve plano

Ese navegador no tiene WebGL2, o está apagado. El juego funciona igual, con la textura sin relieve.

## Error 1027, o el duelo no abre a nadie

Se acabó lo gratis de ese día. Vuelve solo a las 00:00 UTC. Está explicado en [Consumo y costos](/consumo/).
