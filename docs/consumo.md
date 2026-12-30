---
title: Consumo y costos
description: Cuánto da gratis Cloudflare, dónde se ve lo usado y qué pasa si se acaba.
---

El juego corre en el plan gratis de Cloudflare. **No cobra al pasarse:** el servicio se detiene hasta el día siguiente.

## Se renueva cada día

A diferencia de AWS, la cuota no es mensual. Empieza de cero **todos los días a las 00:00 UTC**, que son las 6 de la tarde en la Ciudad de México. Por eso no hay proyección de fin de mes: cada día se cuenta aparte.

| Servicio | Para qué se usa | Gratis al día |
|---|---|---|
| Workers | Crear salas y abrir la página de un duelo | 100 000 peticiones |
| Durable Objects | Los duelos: peticiones | 100 000 |
| Durable Objects | Los duelos: tiempo encendidos | 13 000 GB-s |
| Durable Objects | Los duelos: filas escritas | 100 000 |
| Durable Objects | Los duelos: filas leídas | 5 millones |
| D1 | Las métricas: filas escritas | 100 000 |
| D1 | Las métricas: filas leídas | 5 millones |
| Static Assets y Pages | Páginas, imágenes, música y esta documentación | Sin límite |

Los límites son de toda la cuenta, no de cada proyecto.

## Cuántos duelos caben

Lo primero que se acabaría son las **filas escritas** de Durable Objects, porque la partida se guarda en cada jugada. Un duelo contra la máquina hace unas 45 jugadas y gasta unas 135 filas, así que caben **alrededor de 700 duelos al día**. Es una estimación, no una medición.

Si algún día no alcanza, el plan de paga de Workers cuesta 5 dólares al mes e incluye 50 millones de filas escritas.

## Dónde se ve

En [dash.cloudflare.com](https://dash.cloudflare.com):

| Qué | Dónde |
|---|---|
| Peticiones de hoy contra el límite | **Compute → Workers & Pages**, recuadro *Usage* |
| Duelos: peticiones, tiempo y filas | **Compute → Durable Objects**, recuadro *Usage* |
| Métricas: filas leídas y escritas | **Storage & databases → D1 → yugi-metrics** |

*Billing → Billable usage* sale vacío porque solo muestra lo que se cobra.

Los límites oficiales están en las páginas de precios de [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) y [D1](https://developers.cloudflare.com/d1/platform/pricing/).
