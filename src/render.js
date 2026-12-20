// Turns stats into one self-contained HTML page: no scripts, no network.
import { MESSAGES } from './messages.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

export function renderHtml(stats, { repoName, lang = 'ar', hideNames = false }) {
  const t = MESSAGES[lang];
  const number = new Intl.NumberFormat('en');
  const authors = hideNames
    ? stats.authors.map((author, i) => ({ ...author, name: t.contributor(i + 1) }))
    : stats.authors;

  const cards = ['commits', 'activeDays', 'files', 'authors', 'added', 'deleted']
    .map((key) => `<li><b>${number.format(stats.totals[key])}</b><span>${t[key]}</span></li>`)
    .join('');

  // File paths pass dir="ltr": automatic direction would reorder a path that starts in Arabic.
  const chart = (title, rows, dir) => {
    const label = dir ? `<bdi dir="${dir}">` : '<bdi>';
    const max = Math.max(1, ...rows.map((row) => row.count));
    const items = rows.map((row) => `<tr><th scope="row">${label}${escapeHtml(row.name)}</bdi></th>`
      + `<td class="track"><i style="width:${(row.count / max) * 100}%"></i></td>`
      + `<td class="count">${number.format(row.count)}</td></tr>`).join('');
    return `<section><h2>${title}</h2><table>${items}</table></section>`;
  };

  return `<!doctype html>
<html lang="${lang}" dir="${t.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${t.title}: ${escapeHtml(repoName)}</title>
<style>
:root { --bg: #fff; --fg: #1c2430; --muted: #5b6675; --line: #e3e7ee; --bar: #2f6fdd; }
@media (prefers-color-scheme: dark) { :root { --bg: #12161d; --fg: #e8ebf0; --muted: #9aa5b5; --line: #2a313d; --bar: #6ea0f5; } }
* { box-sizing: border-box; }
body { margin: 0 auto; max-width: 760px; padding: 24px 16px; background: var(--bg); color: var(--fg); font: 16px/1.6 system-ui, "Segoe UI", Tahoma, sans-serif; }
h1 { margin: 0; font-size: 1.6rem; overflow-wrap: anywhere; }
h2 { margin: 32px 0 8px; font-size: 1.1rem; }
p { margin: 4px 0; color: var(--muted); }
ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; padding: 0; list-style: none; }
li { border: 1px solid var(--line); border-radius: 8px; padding: 12px; }
li b { display: block; font-size: 1.5rem; }
li span { color: var(--muted); font-size: .85rem; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th, td { padding: 3px 0; font-size: .85rem; vertical-align: middle; }
th { width: 42%; padding-inline-end: 8px; text-align: start; font-weight: 400; overflow-wrap: anywhere; }
.track i { display: block; height: 10px; border-radius: 3px; background: var(--bar); }
.count { width: 56px; text-align: end; font-variant-numeric: tabular-nums; }
footer { margin-top: 32px; border-top: 1px solid var(--line); padding-top: 12px; font-size: .85rem; }
</style>
</head>
<body>
<header>
<h1>${t.title}: <bdi>${escapeHtml(repoName)}</bdi></h1>
<p>${t.period(`<bdi>${stats.first}</bdi>`, `<bdi>${stats.last}</bdi>`)}</p>
</header>
<ul>${cards}</ul>
${chart(t.byMonth, stats.months)}
${chart(t.topFiles, stats.topFiles, 'ltr')}
${chart(t.authors, authors)}
${chart(t.byWeekday, stats.weekdays.map((count, i) => ({ name: t.weekdays[i], count })))}
${chart(t.byHour, stats.hours.map((count, i) => ({ name: `${String(i).padStart(2, '0')}:00`, count })))}
<footer><p>${t.note}</p></footer>
</body>
</html>
`;
}
