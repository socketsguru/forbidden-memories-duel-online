---
title: Arquitectura
description: Las piezas del juego en Cloudflare y cómo se conectan.
---

Todo corre en Cloudflare, en un solo Worker. No hay servidores que mantener ni otro ambiente que producción.

```mermaid Cómo se conectan las piezas
flowchart LR
  N[Navegador] -->|páginas, imágenes y música| A[Static Assets]
  N -->|crear sala, visita| W[Worker]
  N <-->|WebSocket del duelo| S[DuelRoom]
  N <-->|WebSocket de espera| M[Matchmaker]
  W --> S
  M -->|empareja y abre sala| S
  W --> D[(D1: métricas)]
  S --> D
  W -->|cartas escaneadas| Y[YGOPRODeck]
```

| Pieza | Qué hace | Dónde |
|---|---|---|
| Worker | Atiende las direcciones y abre salas | `worker/src/index.ts` |
| `DuelRoom` | Una sala por duelo: guarda la partida, manda el reloj y juega por la máquina | `worker/src/durable/duel-room.ts` |
| `Matchmaker` | Una sola fila de espera para el rival en línea | `worker/src/durable/matchmaker.ts` |
| Reglas | Funciones que cambian la partida; no saben nada de red | `worker/src/engine/rules.ts` |
| Pantalla | Svelte 5 compilado con Vite | `web/src/` |
| Compartido | Cartas, mazos, uniones, tiempos y tipos | `shared/` |
| Métricas | Base D1 `yugi-metrics` | `migrations/` |

Las salas son [Durable Objects](https://developers.cloudflare.com/durable-objects/): objetos con memoria propia que atienden de uno en uno. Así dos jugadas nunca chocan.

## Direcciones

| Dirección | Para qué |
|---|---|
| `POST /api/rooms` | Crear una sala, contra la máquina o para un amigo |
| `POST /api/rooms/DUEL-XXXX/join` | Entrar a la sala de un amigo |
| `/ws/room/DUEL-XXXX` | El duelo |
| `/ws/matchmaking` | La fila de espera |
| `POST /api/visit` | Contar una visita |
| `/art/small/…` y `/art/large/…` | Cartas escaneadas, guardadas 30 días en Cloudflare |
| `/admin` | Panel de métricas |
| `/api/health` | Saber si responde |

## La vida de una sala

- Cada jugador recibe un **token** al entrar. Es su única identificación, no hay cuentas.
- La partida se guarda completa en cada jugada, así que sobrevive a una publicación o a un reinicio.
- Una alarma decide lo siguiente: que juegue la máquina, que se acabe el turno o que se borre la sala.
- Una sala terminada se borra a la hora; una sin uso, a las 24 horas.

## Seguridad

- **El servidor manda.** La pantalla pide una jugada y el servidor la valida. Si la rechaza, la partida queda intacta.
- **Cada quien recibe solo lo que puede ver.** Las cartas ocultas del rival viajan sin su número, así que no se pueden espiar.
- **`/admin` está protegido dos veces:** por Cloudflare Access y por el Worker, que revisa la firma del pase.
