import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';

export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export interface CaptionJob {
  id: string;
  path: string;
  status: JobStatus;
  created_at: string;
  updated_at: string;
  error?: string;
}

export interface QueueFile {
  version: 1;
  jobs: CaptionJob[];
}

export const STATUSES: JobStatus[] = ['queued', 'running', 'done', 'failed'];
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tif', '.tiff']);

export function emptyQueue(): QueueFile {
  return { version: 1, jobs: [] };
}

export function loadQueue(file: string): QueueFile {
  if (!existsSync(file)) return emptyQueue();
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as QueueFile;
  if (parsed.version !== 1 || !Array.isArray(parsed.jobs)) {
    throw new Error(`unsupported queue file: ${file}`);
  }
  return parsed;
}

export function saveQueue(file: string, queue: QueueFile): void {
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(file, `${JSON.stringify(queue, null, 2)}\n`, 'utf8');
}

export function isImage(file: string): boolean {
  return IMAGE_EXTENSIONS.has(extname(file).toLowerCase());
}

function walk(target: string, recursive: boolean): string[] {
  const info = statSync(target);
  if (info.isFile()) return isImage(target) ? [resolve(target)] : [];
  if (!info.isDirectory()) return [];
  const out: string[] = [];
  for (const entry of readdirSync(target)) {
    const child = join(target, entry);
    if (recursive && statSync(child).isDirectory()) out.push(...walk(child, recursive));
    else if (isImage(child)) out.push(resolve(child));
  }
  return out;
}

export function collectImages(targets: string[], recursive = true): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const target of targets) {
    for (const file of walk(resolve(target), recursive)) {
      if (seen.has(file)) continue;
      seen.add(file);
      out.push(file);
    }
  }
  return out.sort();
}

export function jobId(file: string, salt: string): string {
  return createHash('sha1').update(`${file}:${salt}`).digest('hex').slice(0, 12);
}

export function addImages(queue: QueueFile, files: string[], now = new Date().toISOString()): { added: CaptionJob[]; skipped: string[] } {
  const existing = new Set(queue.jobs.map((job) => job.path));
  const added: CaptionJob[] = [];
  const skipped: string[] = [];
  for (const file of files) {
    if (existing.has(file)) {
      skipped.push(file);
      continue;
    }
    const job: CaptionJob = {
      id: jobId(file, `${now}:${added.length}`),
      path: file,
      status: 'queued',
      created_at: now,
      updated_at: now,
    };
    queue.jobs.push(job);
    existing.add(file);
    added.push(job);
  }
  return { added, skipped };
}

export function updateStatus(queue: QueueFile, id: string, status: JobStatus, error?: string, now = new Date().toISOString()): CaptionJob | undefined {
  const job = queue.jobs.find((item) => item.id === id);
  if (!job) return undefined;
  job.status = status;
  job.updated_at = now;
  if (status === 'failed' && error) job.error = error;
  else delete job.error;
  return job;
}

export function nextQueued(queue: QueueFile): CaptionJob | undefined {
  return queue.jobs.find((job) => job.status === 'queued');
}

export function summarize(queue: QueueFile): Record<JobStatus, number> {
  const counts: Record<JobStatus, number> = { queued: 0, running: 0, done: 0, failed: 0 };
  for (const job of queue.jobs) counts[job.status] += 1;
  return counts;
}
