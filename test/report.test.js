import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { renderHtml } from '../src/render.js';
import { computeStats } from '../src/stats.js';
import { createRepo } from '../test-support/repo.js';

const CLI = fileURLToPath(new URL('../cli.js', import.meta.url));
const HOSTILE = '<script>alert(1)</script>';

async function hostileStats() {
  return computeStats([{
    date: '2026-01-05T09:00:00+00:00',
    author: `Sara ${HOSTILE}`,
    files: [{ path: `a/${HOSTILE}.js`, added: 1, deleted: 0 }],
  }]);
}

describe('renderHtml', () => {
  it('never lets repository text become markup', async () => {
    const html = renderHtml(await hostileStats(), { repoName: HOSTILE });
    assert.ok(!html.includes('<script'));
    assert.ok(html.includes('&lt;script&gt;'));
  });

  it('shows file paths left to right, and names in their own direction', async () => {
    const html = renderHtml(await hostileStats(), { repoName: 'demo' });
    assert.ok(html.includes('<bdi dir="ltr">a/'));
    assert.ok(html.includes('<bdi>Sara'));
  });

  it('is in English unless another language is asked for', async () => {
    const stats = await hostileStats();
    assert.ok(renderHtml(stats, { repoName: 'demo' }).includes('<html lang="en" dir="ltr">'));
    assert.ok(renderHtml(stats, { repoName: 'demo', lang: 'ar' }).includes('<html lang="ar" dir="rtl">'));
  });

  it('hides contributor names on request', async () => {
    const html = renderHtml(await hostileStats(), { repoName: 'demo', lang: 'en', hideNames: true });
    assert.ok(!html.includes('Sara'));
    assert.ok(html.includes('Contributor 1'));
  });
});

describe('command line', () => {
  it('writes a report, and explains mistakes without a stack trace', () => {
    const repo = createRepo();
    try {
      repo.write('a.txt', 'a\n');
      repo.commit('2026-01-05T09:00:00+00:00');
      const out = join(repo.root, 'r.html');
      execFileSync(process.execPath, [CLI, repo.dir, '--out', out, '--lang', 'en']);
      assert.ok(readFileSync(out, 'utf8').includes('Project activity report'));

      const cases = [[repo.root], ['--since', '2026-13-40', repo.dir], ['--since', '2027-01-01', repo.dir],
        ['--lang', 'fr'], ['--nope'], [repo.dir, '--out', join(repo.root, 'missing', 'r.html')]];
      for (const args of cases) {
        const result = spawnSync(process.execPath, [CLI, ...args], { cwd: repo.root, encoding: 'utf8' });
        assert.equal(result.status, 1, args.join(' '));
        assert.ok(result.stderr.length > 0 && !result.stderr.includes('    at '), result.stderr);
      }
    } finally {
      repo.remove();
    }
  });
});
