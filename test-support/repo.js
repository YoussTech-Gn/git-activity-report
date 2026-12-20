// Builds throwaway repositories that ignore the machine's Git settings.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function createRepo() {
  const root = mkdtempSync(join(tmpdir(), 'gar-'));
  const config = join(root, '.gitconfig-empty');
  const dir = join(root, 'repo');
  writeFileSync(config, '');
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: config };
  const git = (args, extraEnv = {}) => execFileSync('git', args, {
    cwd: dir, env: { ...env, ...extraEnv }, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
  });
  execFileSync('git', ['init', '-q', '-b', 'main', dir], { env });
  git(['config', 'core.autocrlf', 'false']);
  git(['config', 'commit.gpgsign', 'false']);

  return {
    dir,
    root,
    git,
    write: (path, content) => writeFileSync(join(dir, path), content),
    commit(date, author = 'Sara', committerDate = date) {
      git(['add', '-A']);
      git(['commit', '-q', '--allow-empty', '-m', 'change'], {
        GIT_AUTHOR_NAME: author, GIT_AUTHOR_EMAIL: `${author}@example.test`, GIT_AUTHOR_DATE: date,
        GIT_COMMITTER_NAME: author, GIT_COMMITTER_EMAIL: `${author}@example.test`, GIT_COMMITTER_DATE: committerDate,
      });
    },
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
}
