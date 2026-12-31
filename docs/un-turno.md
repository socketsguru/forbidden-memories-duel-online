---
title: Un turno por dentro
description: Qué pasa desde que tocas una carta hasta que termina la animación.
---

```mermaid Recorrido de una jugada
sequenceDiagram
  participant P as Pantalla
  participant S as DuelRoom
  participant R as Reglas
  P->>S: atacar con la zona 2
  S->>R: attack(copia de la partida)
  R-->>S: partida nueva y lista de pasos
  S->>S: guarda y programa la alarma
  S-->>P: vista del jugador y sus pasos
  P->>P: Director anima cada paso
```

## Los pasos

Las reglas no solo cambian la partida: anotan **cada cosa que pasó** y cómo quedó todo en ese momento. A cada anotación el código la llama *beat*.

Un ataque, por ejemplo, produce: se voltea la carta, ataca, chocan, se destruye y bajan los puntos. La pantalla los reproduce en ese orden, y por eso nunca muestra el resultado antes que la animación.

| Archivo | Papel |
|---|---|
| `shared/types.ts` | `DuelEvent`: la lista de todos los pasos posibles |
| `worker/src/engine/rules.ts` | `emit` los anota |
| `web/src/lib/director.svelte.ts` | `Director` los anima, uno por uno |
| `shared/pacing.ts` | Cuánto dura cada uno, aproximadamente |

El paso `pick` dice qué cartas salieron de la mano y en qué orden, por su lugar y nunca por su nombre. Con él la pantalla muestra al rival eligiendo; en la mano propia no se anima, porque ya la viste.

## El reloj espera a la animación

El servidor suma la duración de los pasos y empieza a contar los 60 segundos cuando la pantalla ya terminó de mostrarlos. Por eso, **si cambias la duración de una animación en `Director`, cámbiala también en `shared/pacing.ts`**. Si no, el turno empieza a contar antes o después de lo debido.

El servidor espera además 1.5 segundos extra, para que una jugada de último momento sí cuente.

## Agregar un paso nuevo

1. Agrégalo a `DuelEvent` en `shared/types.ts`.
2. Llama a `emit` donde ocurre, en `rules.ts`.
3. Ponle duración en `shared/pacing.ts`. TypeScript no compila hasta que lo hagas.
4. Anímalo en `Director`.
