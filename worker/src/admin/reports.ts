/** Questions the panel answers. Every query covers the same window. */
export const REPORT_DAYS = 30;
const RECENT = `started_at > unixepoch('now', '-${REPORT_DAYS} days') * 1000`;
const DAY = `date(started_at / 1000, 'unixepoch')`;

export interface ReportRows {
  visitsByDay: { day: string; people: number; came_back: number; mobile: number }[];
  duelsByDay: { day: string; duels: number }[];
  totals: { people: number; players: number; duels: number; finished: number; quit: number; turns: number | null; minutes: number | null; online: number }[];
  decks: { deck: string; duels: number; wins: number | null }[];
  rivals: { deck: string; duels: number; wins: number | null }[];
  loyalty: { duels: string; people: number }[];
}

export const REPORTS: Record<keyof ReportRows, string> = {
  visitsByDay: `
    SELECT v.day, COUNT(*) AS people, SUM(v.day > f.first_day) AS came_back, SUM(v.mobile) AS mobile
    FROM visits v JOIN (SELECT visitor, MIN(day) AS first_day FROM visits GROUP BY visitor) f USING (visitor)
    WHERE v.day > date('now', '-${REPORT_DAYS} days') GROUP BY v.day ORDER BY v.day`,
  duelsByDay: `SELECT ${DAY} AS day, COUNT(*) AS duels FROM duels WHERE ${RECENT} GROUP BY day ORDER BY day`,
  totals: `
    SELECT (SELECT COUNT(DISTINCT visitor) FROM visits WHERE day > date('now', '-${REPORT_DAYS} days')) AS people,
      (SELECT COUNT(DISTINCT visitor0) FROM duels WHERE ${RECENT}) AS players,
      COUNT(*) AS duels, COUNT(reason) AS finished, COALESCE(SUM(reason IN ('surrender', 'disconnect')), 0) AS quit,
      ROUND(AVG(turns), 1) AS turns, ROUND(AVG(seconds) / 60.0, 1) AS minutes, COALESCE(SUM(mode = 'pvp'), 0) AS online
    FROM duels WHERE ${RECENT}`,
  decks: `
    SELECT deck, COUNT(*) AS duels, ROUND(100.0 * SUM(won) / NULLIF(COUNT(won), 0)) AS wins FROM (
      SELECT deck0 AS deck, winner = 0 AS won, started_at FROM duels WHERE visitor0 IS NOT NULL
      UNION ALL SELECT deck1, winner = 1, started_at FROM duels WHERE visitor1 IS NOT NULL)
    WHERE ${RECENT} GROUP BY deck ORDER BY duels DESC, deck`,
  rivals: `
    SELECT deck1 AS deck, COUNT(*) AS duels, ROUND(100.0 * SUM(winner = 1) / NULLIF(COUNT(winner), 0)) AS wins
    FROM duels WHERE mode = 'ai' AND ${RECENT} GROUP BY deck1 ORDER BY duels DESC, deck1`,
  loyalty: `
    SELECT CASE WHEN n = 1 THEN '1' WHEN n <= 3 THEN '2-3' WHEN n <= 9 THEN '4-9' ELSE '10+' END AS duels, COUNT(*) AS people
    FROM (SELECT COUNT(*) AS n FROM duels WHERE visitor0 IS NOT NULL AND ${RECENT} GROUP BY visitor0) GROUP BY 1 ORDER BY MIN(n)`,
};
