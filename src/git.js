// The only module that runs Git.
import { spawn } from 'node:child_process';
import { basename } from 'node:path';
import { LOG_FORMAT, parseLog } from './parse.js';

export class UserError extends Error {
  constructor(code, detail = '') {
    super(`${code} ${detail}`.trim());
    this.code = code;
    this.detail = detail;
  }
}

// Overrides user settings that would change the output.
const GIT_BASE = ['-c', 'log.showSignature=false'];

function start(repo, args) {
  const child = spawn('git', ['-C', repo, ...GIT_BASE, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.setEncoding('utf8'); // keeps multibyte characters whole across chunks
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', (text) => { stderr += text; });
  const exit = new Promise((resolve, reject) => {
    child.on('error', (error) => reject(error.code === 'ENOENT' ? new UserError('no-git') : error));
    child.on('close', (code) => resolve({ code, stderr }));
  });
  exit.catch(() => {}); // awaited later; avoids an unhandled rejection meanwhile
  return { child, exit };
}

async function run(repo, args) {
  const { child, exit } = start(repo, args);
  let stdout = '';
  child.stdout.on('data', (text) => { stdout += text; });
  const result = await exit;
  return { ...result, stdout: stdout.trim() };
}

export async function openRepository(repo) {
  const top = await run(repo, ['rev-parse', '--show-toplevel']);
  if (top.code !== 0) {
    if (top.stderr.includes('dubious ownership')) throw new UserError('unsafe-repo', repo);
    throw new UserError('not-a-repo', repo);
  }
  const head = await run(repo, ['rev-parse', '--verify', '-q', 'HEAD']);
  if (head.code !== 0) throw new UserError('no-commits', repo);
  return { path: repo, name: basename(top.stdout) };
}

// Newest first. `since` is "YYYY-MM-DD" and filters by author date.
// Git's own --since is not used: it filters by committer date.
export async function* readCommits(repo, { since } = {}) {
  const args = [
    'log', '--no-merges', '-M', '--numstat', '-z', '--no-color', '--no-ext-diff',
    '--no-textconv', '--encoding=UTF-8', `--format=${LOG_FORMAT}`,
  ];
  const { child, exit } = start(repo, args);
  try {
    for await (const commit of parseLog(child.stdout)) {
      if (!since || commit.date.slice(0, 10) >= since) yield commit;
    }
    const { code, stderr } = await exit;
    if (code !== 0) throw new UserError('git-failed', stderr.trim());
  } finally {
    child.kill();
  }
}
