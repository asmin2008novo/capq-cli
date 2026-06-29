# capq-cli

Caption job queue for local image folders. It scans paths for common image files, stores jobs in JSON, and tracks each job as queued, running, done, or failed.

## Quick start

```sh
node --experimental-strip-types src/cli.ts add ./images --store q.json
node --experimental-strip-types src/cli.ts list --store q.json
node --experimental-strip-types src/cli.ts next --store q.json
```

The first command creates q.json, adds one job per image, and leaves every job queued.

## Commands and flags

| Flag or command | Applies to | Meaning |
| --- | --- | --- |
| `add <path...>` | command | Add image files from files or directories. |
| `list` | command | Print stored jobs, optionally filtered by status. |
| `status <id> <status>` | command | Set a job to queued, running, done, or failed. |
| `next` | command | Mark the first queued job as running. |
| `summary` | command | Print counts per status. |
| `--store <file>` | all | Queue file path. Defaults to `CAPQ_STORE` or `capq.json`. |
| `--status <value>` | list | Show only jobs with that status. |
| `--error <text>` | status | Store an error message when status is failed. |
| `--no-recursive` | add | Do not walk subdirectories. |
| `--json` | all | Print machine-readable JSON. |

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `CAPQ_STORE` | `capq.json` | Queue file used when `--store` is omitted. |

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Command completed. |
| 1 | Runtime or file error. |
| 2 | Missing or invalid command arguments. |
| 3 | Job id was not found, or no queued job remains. |

## Example

```sh
$ node --experimental-strip-types src/cli.ts add ./images --store q.json
added 3 job(s), skipped 0
$ node --experimental-strip-types src/cli.ts list --store q.json
4d7a1c9e02ab  queued  /work/images/frame-001.png
2f0e6b8d31c4  queued  /work/images/frame-002.png
```

## Queue format

The store is a JSON object with `version: 1` and a `jobs` array. Each job records an id, absolute path, status, timestamps, and an optional error.

## Tests

```sh
npm test
```

The tests use the Node test runner with `--experimental-strip-types`. Queue writes are not locked, so use one CLI process per store file.
