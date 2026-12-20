// Turns commits into numbers. No Git, no HTML.
// Dates are read from the text of the author date, so every commit keeps the
// author's own local hour and day whatever machine builds the report.

const TOP_FILES = 15;

export async function computeStats(commits) {
  const totals = { commits: 0, added: 0, deleted: 0 };
  const months = new Map();
  const weekdays = new Array(7).fill(0); // 0 = Sunday
  const hours = new Array(24).fill(0);
  const days = new Set();
  const authors = new Map();
  const files = new Map();
  const renamedTo = new Map(); // commits arrive newest first
  let first = null;
  let last = null;

  for await (const commit of commits) {
    const day = commit.date.slice(0, 10);
    totals.commits += 1;
    days.add(day);
    if (!first || day < first) first = day;
    if (!last || day > last) last = day;
    increment(months, day.slice(0, 7));
    increment(authors, commit.author);
    weekdays[new Date(`${day}T00:00:00Z`).getUTCDay()] += 1;
    hours[Number(commit.date.slice(11, 13))] += 1;

    for (const file of commit.files) {
      const name = renamedTo.get(file.path) ?? file.path;
      if (file.oldPath) renamedTo.set(file.oldPath, name);
      increment(files, name);
      totals.added += file.added ?? 0;
      totals.deleted += file.deleted ?? 0;
    }
  }

  return {
    totals: { ...totals, files: files.size, authors: authors.size, activeDays: days.size },
    first,
    last,
    months: fillMonths(months, first, last),
    weekdays,
    hours,
    authors: ranked(authors),
    topFiles: ranked(files).slice(0, TOP_FILES),
  };
}

function increment(map, key) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function ranked(map) {
  return [...map]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// Quiet months are part of the story, so they appear as zero.
function fillMonths(months, first, last) {
  if (!first) return [];
  const result = [];
  let year = Number(first.slice(0, 4));
  let month = Number(first.slice(5, 7));
  for (;;) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    result.push({ name: key, count: months.get(key) ?? 0 });
    if (key >= last.slice(0, 7)) return result;
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
}
