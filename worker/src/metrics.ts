import type { GameState } from '../../shared/types';

const VISITOR_ID = /^[0-9a-f-]{36}$/;

/** The owner's browser sends no id, and whatever has no id is never counted. */
export function cleanVisitor(raw: unknown): string | null {
  return typeof raw === 'string' && VISITOR_ID.test(raw) ? raw : null;
}

export type Visitors = [string | null, string | null];

/** Metrics must never break a duel: a failed write is only logged. */
async function write(statement: D1PreparedStatement): Promise<void> {
  try {
    await statement.run();
  } catch (err) {
    console.error('Metrics write failed', err);
  }
}

export function recordVisit(db: D1Database, visitor: string, mobile: boolean): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  return write(db.prepare('INSERT OR IGNORE INTO visits (day, visitor, mobile) VALUES (?, ?, ?)').bind(day, visitor, mobile ? 1 : 0));
}

export function recordDuelStart(db: D1Database, duelId: string, state: GameState, visitors: Visitors): Promise<void> {
  const [deck0, deck1] = state.players.map((player) => player.deckId);
  return write(
    db
      .prepare('INSERT OR IGNORE INTO duels (id, started_at, mode, deck0, deck1, visitor0, visitor1) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(duelId, Date.now(), state.mode, deck0, deck1, ...visitors)
  );
}

export function recordDuelEnd(db: D1Database, duelId: string, state: GameState): Promise<void> {
  return write(
    db
      .prepare('UPDATE duels SET winner = ?, reason = ?, turns = ?, seconds = (? - started_at) / 1000 WHERE id = ?')
      .bind(state.winnerSeat, state.winReason, state.turnNumber, Date.now(), duelId)
  );
}
