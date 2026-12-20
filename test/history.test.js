import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { openRepository, readCommits } from '../src/git.js';
import { parseLog } from '../src/parse.js';
import { computeStats } from '../src/stats.js';
import { createRepo } from '../test-support/repo.js';

describe('parseLog', () => {
  it('reads renames, binary files and empty commits, whatever the chunk borders', async () => {
    const text = '\x01h1\x1f2026-01-02T10:00:00Z\x1fT\0\n0\t0\t\0old.txt\0new.txt\0'
      + '\x01h2\x1f2026-01-01T10:00:00Z\x1fT\0'
      + '\x01h3\x1f2026-01-01T09:00:00Z\x1fT\0\n-\t-\tb.bin\0' + '5\t0\tملف.txt\0';
    const commits = await Array.fromAsync(parseLog([...text]));
    assert.deepEqual(commits.map((c) => c.files), [
      [{ added: 0, deleted: 0, oldPath: 'old.txt', path: 'new.txt' }],
      [],
      [{ added: null, deleted: null, path: 'b.bin' }, { added: 5, deleted: 0, path: 'ملف.txt' }],
    ]);
  });
});

describe('a real repository', () => {
  const repo = createRepo();
  let stats;

  before(async () => {
    repo.write('old.txt', 'a\nb\nc\nd\ne\n');
    repo.write('ملف.txt', 'x\n');
    repo.write('b.bin', Buffer.from([0, 1, 2]));
    repo.commit('2025-11-10T23:30:00+05:00'); // a Monday, at the author's 23:00
    repo.git(['mv', 'old.txt', 'new.txt']);
    repo.commit('2026-01-05T09:00:00+00:00', 'Omar');
    repo.write('new.txt', 'a\nb\nc\nd\ne\nf\n');
    repo.commit('2026-01-05T11:00:00+00:00');
    repo.commit('2026-01-06T11:00:00+00:00'); // empty
    stats = await computeStats(readCommits(repo.dir));
  });
  after(() => repo.remove());

  it('counts totals', () => {
    assert.deepEqual(stats.totals, { commits: 4, added: 7, deleted: 0, files: 3, authors: 2, activeDays: 3 });
  });

  it("keeps the author's own hour and weekday", () => {
    assert.equal(stats.hours[23], 1);
    assert.equal(stats.weekdays[1], 3);
    assert.equal(stats.first, '2025-11-10');
  });

  it('shows quiet months as zero', () => {
    assert.deepEqual(stats.months, [
      { name: '2025-11', count: 1 }, { name: '2025-12', count: 0 }, { name: '2026-01', count: 3 },
    ]);
  });

  it('follows a renamed file', () => {
    assert.deepEqual(stats.topFiles[0], { name: 'new.txt', count: 3 });
    assert.ok(!stats.topFiles.some((f) => f.name === 'old.txt'));
  });

  it('filters by author date', async () => {
    const recent = await computeStats(readCommits(repo.dir, { since: '2026-01-06' }));
    assert.equal(recent.totals.commits, 1);
  });

  it('counts a commit written after the day it was committed', async () => {
    const skewed = createRepo();
    try {
      skewed.commit('2026-03-20T10:00:00+00:00', 'Sara', '2026-03-01T10:00:00+00:00');
      const found = await computeStats(readCommits(skewed.dir, { since: '2026-03-10' }));
      assert.equal(found.totals.commits, 1);
    } finally {
      skewed.remove();
    }
  });

  it('does not count merge commits', async () => {
    repo.git(['checkout', '-q', '-b', 'side', 'HEAD~1']);
    repo.write('side.txt', 's\n');
    repo.commit('2026-01-07T11:00:00+00:00');
    repo.git(['checkout', '-q', 'main']);
    repo.git(['merge', '-q', '--no-ff', '-m', 'merge', 'side'], {
      GIT_AUTHOR_NAME: 'Sara', GIT_AUTHOR_EMAIL: 's@example.test',
      GIT_COMMITTER_NAME: 'Sara', GIT_COMMITTER_EMAIL: 's@example.test',
    });
    const merged = await computeStats(readCommits(repo.dir));
    assert.equal(merged.totals.commits, 5);
  });
});

describe('openRepository', () => {
  it('rejects a folder that is not a repository, and an empty one', async () => {
    const repo = createRepo();
    try {
      await assert.rejects(openRepository(repo.root), { code: 'not-a-repo' });
      await assert.rejects(openRepository(repo.dir), { code: 'no-commits' });
    } finally {
      repo.remove();
    }
  });
});
