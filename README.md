# git-activity-report
 for funny 😅
One command turns a Git history into a single offline HTML page that non-programmers can read.

![Sample report](docs/sample.png)

The screenshot uses made-up demo data.

## Usage

Needs Node.js 22+ and Git. No dependencies.

```sh
node cli.js path/to/project
```

The report is saved as `git-report.html` in the current folder and opens in any browser, offline.

| Option | Meaning |
|---|---|
| `-o FILE`, `--out FILE` | Output file |
| `--since 2026-01-01` | Only commits written on or after this date |
| `--lang en\|ar` | Report language: English (default) or Arabic |
| `--hide-names` | Replace contributor names with numbers |

## What is counted

- The current branch only, merge commits excluded.
- The author date, and the author's local hour.
- A renamed file stays one file.
- Binary files count as files, not lines.
- To merge two names of the same person, use [`.mailmap`](https://git-scm.com/docs/gitmailmap).

## Privacy

Nothing leaves your machine. Emails and commit messages are not shown.
File paths are, and `--hide-names` does not hide names inside them, so review the report before sharing it.

## Tests

```sh
npm test
```
