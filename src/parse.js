// Pure parser for the NUL-separated output produced by the arguments in git.js.

export const LOG_FORMAT = '%x01%H%x1f%aI%x1f%aN';

const NUMSTAT = /^(\d+|-)\t(\d+|-)\t([\s\S]*)$/;

export async function* splitNul(chunks) {
  let rest = '';
  for await (const chunk of chunks) {
    const parts = (rest + chunk).split('\0');
    rest = parts.pop();
    yield* parts;
  }
  if (rest) yield rest;
}

export async function* parseLog(chunks) {
  let commit = null;
  let rename = null;

  for await (const raw of splitNul(chunks)) {
    if (rename) {
      // Git emits a rename as two extra fields: old path, then new path.
      if (rename.oldPath === null) {
        rename.oldPath = raw;
      } else {
        commit.files.push({ ...rename, path: raw });
        rename = null;
      }
      continue;
    }

    if (raw.startsWith('\x01')) {
      if (commit) yield commit;
      const [hash, date, author] = raw.slice(1).split('\x1f');
      commit = { hash, date, author, files: [] };
      continue;
    }

    const match = NUMSTAT.exec(raw.replace(/^\n/, ''));
    if (!commit || !match) continue;

    const [, added, deleted, path] = match;
    const counts = {
      added: added === '-' ? null : Number(added), // "-" means a binary file
      deleted: deleted === '-' ? null : Number(deleted),
    };
    if (path === '') rename = { ...counts, oldPath: null };
    else commit.files.push({ ...counts, path });
  }

  if (commit) yield commit;
}
