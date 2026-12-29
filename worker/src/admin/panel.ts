import { STARTER_DECKS } from '../../../shared/decks';
import { es } from '../../../web/src/lib/i18n/es';
import { REPORT_DAYS, type ReportRows } from './reports';

const DAY_MS = 86_400_000;

const escape = (text: unknown) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((100 * part) / whole)} %` : '—');
const rivalOf = (deckId: string) => STARTER_DECKS.find((deck) => deck.id === deckId)?.rivalName ?? deckId;

function tile(label: string, value: string | number, note = ''): string {
  return `<div class="tile"><span>${escape(label)}</span><strong>${escape(value)}</strong><small>${escape(note)}</small></div>`;
}

/** One column per day, including the empty ones: a day without people is news too. */
function columns(title: string, today: Date, values: Map<string, { value: number; note: string }>): string {
  const days = Array.from({ length: REPORT_DAYS }, (_, i) =>
    new Date(today.getTime() - (REPORT_DAYS - 1 - i) * DAY_MS).toISOString().slice(0, 10)
  );
  const max = Math.max(1, ...[...values.values()].map(({ value }) => value));
  const bars = days
    .map((day) => {
      const { value, note } = values.get(day) ?? { value: 0, note: '' };
      const label = `${day.slice(8)}/${day.slice(5, 7)}: ${value}${note}`;
      return `<div class="col" tabindex="0" data-tip="${escape(label)}"><i style="height:${(100 * value) / max}%"></i></div>`;
    })
    .join('');
  const ends = [days[0], days[days.length - 1]].map((day) => `<span>${day.slice(8)}/${day.slice(5, 7)}</span>`).join('');
  return `<section><h2>${escape(title)}</h2><div class="plot"><b class="max">${max}</b><div class="cols">${bars}</div></div><div class="ends">${ends}</div></section>`;
}

interface Bar {
  name: string;
  value: number;
  note: string;
}

function bars(title: string, noteTitle: string, rows: Bar[]): string {
  const max = Math.max(1, ...rows.map(({ value }) => value));
  const body = rows
    .map(
      ({ name, value, note }) =>
        `<tr><th scope="row">${escape(name)}</th><td class="bar"><i style="width:${(100 * value) / max}%"></i></td><td>${value}</td><td class="note">${escape(note)}</td></tr>`
    )
    .join('');
  const table = `<table><thead><tr><th></th><th></th><th></th><th class="note">${escape(noteTitle)}</th></tr></thead><tbody>${body}</tbody></table>`;
  return `<section><h2>${escape(title)}</h2>${rows.length > 0 ? table : '<p>Todavía sin datos</p>'}</section>`;
}

const winRate = (wins: number | null) => (wins === null ? '—' : `${wins} %`);

/** The whole panel as one page without scripts: it is only ever read by the owner of the game. */
export function renderPanel(rows: ReportRows, today: Date): string {
  const totals = rows.totals[0];
  const visits = new Map(
    rows.visitsByDay.map(({ day, people, came_back, mobile }) => [
      day,
      { value: people, note: ` · ${came_back} regresaron · ${mobile} en celular` },
    ])
  );
  const duels = new Map(rows.duelsByDay.map(({ day, duels: value }) => [day, { value, note: '' }]));
  const unfinished = totals.duels - totals.finished;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Métricas · Forbidden Memories</title><style>
:root{color-scheme:light;--page:#f4f4f3;--surface:#fff;--text:#191919;--muted:#666;--line:#e4e4e2;--series:#257de0}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--page:#101010;--surface:#191919;--text:#efefef;--muted:#9c9c9c;--line:#2e2e2e;--series:#338ced}}
*{box-sizing:border-box}body{margin:0;padding:28px 20px 60px;background:var(--page);color:var(--text);font:15px/1.45 system-ui,sans-serif}
main{max-width:1040px;margin:auto;display:grid;gap:16px;grid-template-columns:repeat(2,minmax(0,1fr))}
header,.tiles{grid-column:1/-1}h1{margin:0;font-size:24px}header p{margin:2px 0 0;color:var(--muted)}
.tiles{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.tile,section{padding:16px 18px;border:1px solid var(--line);border-radius:12px;background:var(--surface)}
.tile{display:flex;flex-direction:column}.tile span,.tile small,section p{color:var(--muted)}.tile strong{font-size:30px;line-height:1.2}
h2{margin:0 0 14px;font-size:15px}.plot{position:relative;height:150px;border-bottom:1px solid var(--line)}
.max{position:absolute;left:0;top:-4px;font-size:12px;font-weight:400;color:var(--muted)}
.cols{display:flex;gap:2px;height:100%;padding:0 0 0 22px}.col{position:relative;flex:1;display:flex;align-items:flex-end;outline:0}
.col i{width:100%;border-radius:4px 4px 0 0;background:var(--series)}.col:hover i,.col:focus i{filter:brightness(1.2)}
.col:hover::after,.col:focus::after{content:attr(data-tip);position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);z-index:1;padding:5px 9px;border-radius:7px;background:var(--text);color:var(--surface);font-size:12px;white-space:nowrap}
.col:nth-last-child(-n+9)::after{left:auto!important;right:0;transform:none!important}.col:nth-child(-n+8)::after{left:0!important;transform:none!important}
.ends{display:flex;justify-content:space-between;padding:5px 0 0 22px;font-size:12px;color:var(--muted)}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th{padding:3px 10px 3px 0;font-weight:400;text-align:left;white-space:nowrap}
thead th{font-size:12px;color:var(--muted)}td{padding:3px 0 3px 10px;text-align:right}.bar{width:55%;padding:3px 0}.bar i{display:block;height:12px;min-width:2px;border-radius:0 4px 4px 0;background:var(--series)}
td.note{color:var(--muted)}th.note{padding:0;text-align:right}
@media (max-width:760px){main{grid-template-columns:minmax(0,1fr)}}
</style></head><body><main>
<header><h1>Forbidden Memories Online</h1><p>Últimos ${REPORT_DAYS} días · tus propios navegadores no cuentan · días en hora UTC</p></header>
<div class="tiles">
${tile('Personas', totals.people, 'que abrieron el juego')}
${tile('Jugaron', percent(totals.players, totals.people), `${totals.players} empezaron un duelo`)}
${tile('Duelos', totals.duels, `${totals.online} contra otra persona`)}
${tile('Terminados', percent(totals.finished, totals.duels), `${unfinished} sin terminar`)}
${tile('Rendiciones', totals.quit, 'se rindieron o se fueron')}
${tile('Duración', totals.minutes === null ? '—' : `${totals.minutes} min`, totals.turns === null ? '' : `${totals.turns} turnos en promedio`)}
</div>
${columns('Personas por día', today, visits)}
${columns('Duelos por día', today, duels)}
${bars('Mazos que eligen', 'ganan', rows.decks.map(({ deck, duels: value, wins }) => ({ name: es.decks[deck] ?? deck, value, note: winRate(wins) })))}
${bars('Rivales de la máquina', 'le ganan a la gente', rows.rivals.map(({ deck, duels: value, wins }) => ({ name: rivalOf(deck), value, note: winRate(wins) })))}
${bars('Duelos que juega cada persona', '', rows.loyalty.map(({ duels: name, people }) => ({ name: `${name} duelos`, value: people, note: 'personas' })))}
</main></body></html>`;
}
