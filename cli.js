#!/usr/bin/env node
// Arguments and wiring only.
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { openRepository, readCommits, UserError } from './src/git.js';
import { ERRORS } from './src/messages.js';
import { renderHtml } from './src/render.js';
import { computeStats } from './src/stats.js';

const HELP = `git-activity-report [repository] [options]

  repository        project folder (default: current folder)
  -o, --out FILE    output file (default: git-report.html)
  --since DATE      only commits written on or after YYYY-MM-DD
  --lang en|ar      report language (default: en)
  --hide-names      replace contributor names with numbers
  -h, --help        show this help
`;

let lang = 'en';

try {
  await main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof UserError)) throw error;
  console.error(ERRORS[lang][error.code](error.detail));
  process.exitCode = 1;
}

async function main(argv) {
  const { values, positionals } = readArgs(argv);
  if (values.help) return console.log(HELP);

  if (!(values.lang === 'ar' || values.lang === 'en')) throw new UserError('bad-lang', values.lang);
  lang = values.lang;
  if (positionals.length > 1) throw new UserError('bad-args', positionals.slice(1).join(' '));
  if (values.since !== undefined && !isDay(values.since)) throw new UserError('bad-since', values.since);

  const repo = await openRepository(resolve(positionals[0] ?? '.'));
  const stats = await computeStats(readCommits(repo.path, { since: values.since }));
  if (stats.totals.commits === 0) {
    throw values.since ? new UserError('no-commits-since', values.since) : new UserError('no-commits', repo.path);
  }

  const out = resolve(values.out);
  const html = renderHtml(stats, { repoName: repo.name, lang, hideNames: values['hide-names'] });
  await writeFile(out, html).catch((error) => { throw new UserError('write-failed', error.message); });
  console.log(out);
}

function readArgs(argv) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        out: { type: 'string', short: 'o', default: 'git-report.html' },
        since: { type: 'string' },
        lang: { type: 'string', default: 'en' },
        'hide-names': { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
  } catch (error) {
    throw new UserError('bad-args', error.message);
  }
}

function isDay(text) {
  const time = Date.parse(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(time)
    && new Date(time).toISOString().startsWith(text);
}
