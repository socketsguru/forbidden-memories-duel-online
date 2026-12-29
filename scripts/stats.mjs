/** Prints how people use the game: `npm run stats`, or `npm run stats -- --local` for the development database. */
import { execFileSync } from 'node:child_process';

const DUEL_DAYS = 30;
const where = process.argv.includes('--local') ? '--local' : '--remote';
const since = `started_at > unixepoch('now', '-${DUEL_DAYS} days') * 1000`;

const REPORTS = {
  'Personas por día (últimos 14 días)': `
    SELECT v.day AS dia, COUNT(*) AS personas, SUM(v.mobile) AS en_celular,
      SUM(v.day > f.first_day) AS regresaron
    FROM visits v JOIN (SELECT visitor, MIN(day) AS first_day FROM visits GROUP BY visitor) f USING (visitor)
    GROUP BY v.day ORDER BY v.day DESC LIMIT 14`,
  [`Duelos por modo (${DUEL_DAYS} días)`]: `
    SELECT mode AS modo, COUNT(*) AS duelos, SUM(reason IS NULL) AS sin_terminar, SUM(reason IN ('surrender', 'disconnect')) AS abandonados,
      ROUND(AVG(turns), 1) AS turnos, ROUND(AVG(seconds) / 60.0, 1) AS minutos
    FROM duels WHERE ${since} GROUP BY mode`,
  [`Mazos elegidos (${DUEL_DAYS} días)`]: `
    SELECT deck AS mazo, COUNT(*) AS duelos, ROUND(100.0 * SUM(won) / NULLIF(COUNT(won), 0)) AS gana_pct FROM (
      SELECT deck0 AS deck, winner = 0 AS won, started_at FROM duels WHERE visitor0 IS NOT NULL
      UNION ALL SELECT deck1, winner = 1, started_at FROM duels WHERE visitor1 IS NOT NULL)
    WHERE ${since} GROUP BY deck ORDER BY duelos DESC`,
  [`Rivales de la máquina (${DUEL_DAYS} días)`]: `
    SELECT deck1 AS rival, COUNT(*) AS duelos, ROUND(100.0 * SUM(winner = 1) / NULLIF(COUNT(winner), 0)) AS te_gana_pct
    FROM duels WHERE mode = 'ai' AND ${since} GROUP BY deck1 ORDER BY duelos DESC`,
  [`Duelos por persona (${DUEL_DAYS} días)`]: `
    SELECT CASE WHEN n = 1 THEN '1' WHEN n <= 3 THEN '2-3' WHEN n <= 9 THEN '4-9' ELSE '10+' END AS duelos, COUNT(*) AS personas
    FROM (SELECT COUNT(*) AS n FROM duels WHERE visitor0 IS NOT NULL AND ${since} GROUP BY visitor0) GROUP BY 1 ORDER BY MIN(n)`,
};

const sql = Object.values(REPORTS).join(';');
const output = execFileSync('node_modules/.bin/wrangler', ['d1', 'execute', 'yugi-metrics', where, '--json', '--command', sql], { encoding: 'utf8' });
const results = JSON.parse(output.slice(output.indexOf('[')));
Object.keys(REPORTS).forEach((title, i) => {
  console.log(`\n${title}`);
  if (results[i].results.length > 0) console.table(results[i].results);
  else console.log('  Todavía sin datos');
});
