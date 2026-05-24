#!/usr/bin/env node
import { addImages, collectImages, loadQueue, nextQueued, saveQueue, STATUSES, summarize, updateStatus } from './store.ts';
import type { JobStatus } from './store.ts';

const USAGE = `Usage:
  capq add <path...> [--store q.json] [--no-recursive] [--json]
  capq list [--store q.json] [--status queued] [--json]
  capq status <id> <status> [--store q.json] [--error message]
  capq next [--store q.json] [--json]
  capq summary [--store q.json] [--json]`;

interface CliArgs {
  command: string;
  positionals: string[];
  flags: Map<string, string | boolean>;
}

function parseArgv(argv: string[]): CliArgs {
  const positionals: string[] = [];
  const flags = new Map<string, string | boolean>();
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      positionals.push(arg);
      continue;
    }
    const [key, inline] = arg.slice(2).split('=', 2);
    if (inline !== undefined) {
      flags.set(key, inline);
    } else if (key === 'json' || key === 'no-recursive' || key === 'help') {
      flags.set(key, true);
    } else {
      const value = argv[index + 1];
      if (value === undefined) throw new Error(`missing value for --${key}`);
      flags.set(key, value);
      index += 1;
    }
  }
  return { command: positionals.shift() ?? 'help', positionals, flags };
}

function storePath(flags: Map<string, string | boolean>): string {
  return String(flags.get('store') ?? process.env.CAPQ_STORE ?? 'capq.json');
}

function asStatus(value: unknown): JobStatus {
  if (typeof value === 'string' && STATUSES.includes(value as JobStatus)) return value as JobStatus;
  throw new Error(`unknown status: ${String(value)}`);
}

function printJson(value: unknown): void {
  console.log(JSON.stringify(value, null, 2));
}

function main(argv: string[]): number {
  try {
    const { command, positionals, flags } = parseArgv(argv);
    if (command === 'help' || flags.get('help')) {
      console.log(USAGE);
      return 0;
    }
    const store = storePath(flags);
    if (command === 'add') {
      if (positionals.length === 0) {
        console.error('capq add needs at least one path');
        return 2;
      }
      const files = collectImages(positionals, !flags.get('no-recursive'));
      if (files.length === 0) {
        console.error('no image files found');
        return 1;
      }
      const queue = loadQueue(store);
      const result = addImages(queue, files);
      saveQueue(store, queue);
      if (flags.get('json')) printJson({ store, added: result.added, skipped: result.skipped });
      else console.log(`added ${result.added.length} job(s), skipped ${result.skipped.length}`);
      return 0;
    }
    if (command === 'list') {
      const queue = loadQueue(store);
      const filter = flags.get('status');
      const status = filter === undefined ? undefined : asStatus(filter);
      const jobs = status ? queue.jobs.filter((job) => job.status === status) : queue.jobs;
      if (flags.get('json')) printJson({ store, jobs });
      else for (const job of jobs) console.log(`${job.id}\t${job.status}\t${job.path}`);
      return 0;
    }
    if (command === 'status') {
      if (positionals.length < 2) {
        console.error('capq status needs <id> <status>');
        return 2;
      }
      const queue = loadQueue(store);
      const error = flags.get('error');
      const job = updateStatus(queue, positionals[0], asStatus(positionals[1]), typeof error === 'string' ? error : undefined);
      if (!job) {
        console.error(`job not found: ${positionals[0]}`);
        return 3;
      }
      saveQueue(store, queue);
      if (flags.get('json')) printJson(job);
      else console.log(`${job.id}\t${job.status}\t${job.path}`);
      return 0;
    }
    if (command === 'next') {
      const queue = loadQueue(store);
      const job = nextQueued(queue);
      if (!job) {
        console.error('no queued jobs');
        return 3;
      }
      job.status = 'running';
      job.updated_at = new Date().toISOString();
      saveQueue(store, queue);
      if (flags.get('json')) printJson(job);
      else console.log(`${job.id}\t${job.path}`);
      return 0;
    }
    if (command === 'summary') {
      const queue = loadQueue(store);
      const counts = summarize(queue);
      if (flags.get('json')) printJson(counts);
      else console.log(`queued=${counts.queued} running=${counts.running} done=${counts.done} failed=${counts.failed}`);
      return 0;
    }
    console.error(`unknown command: ${command}`);
    return 2;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

process.exitCode = main(process.argv.slice(2));
