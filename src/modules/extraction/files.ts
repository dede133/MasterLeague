import { createHash, randomUUID } from 'node:crypto';
import {
  mkdir,
  readFile,
  rename,
  writeFile,
  open,
  unlink,
  realpath,
} from 'node:fs/promises';
import { resolve, relative, isAbsolute, dirname } from 'node:path';
import { canonical } from '../imports/plan';
import { manifestSchema, jobStateSchema, type JobState } from './contracts';

export const digest = (data: string | Uint8Array) =>
  createHash('sha256').update(data).digest('hex');
export const objectHash = (data: unknown) => digest(canonical(data));
export async function readJson(path: string): Promise<unknown> {
  const buffer = await readFile(path);
  if (buffer.length > 10 * 1024 * 1024)
    throw new Error('JSON exceeds local extraction size limit');
  return JSON.parse(
    new TextDecoder('utf-8', { fatal: true })
      .decode(buffer)
      .replace(/^\uFEFF/, ''),
  );
}
export async function writeJson(path: string, value: unknown) {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
  await rename(temp, path);
}
export async function readManifest(path: string) {
  return manifestSchema.parse(await readJson(path));
}
export async function localResourcePath(manifestPath: string, path: string) {
  const root = await realpath(dirname(resolve(manifestPath)));
  const target = await realpath(resolve(root, path));
  const rel = relative(root, target);
  if (!rel || rel.startsWith('..') || isAbsolute(rel))
    throw new Error(
      'Local resource must stay inside the manifest directory, including symlinks',
    );
  return target;
}
export async function loadJob(directory: string): Promise<JobState> {
  try {
    return jobStateSchema.parse(
      await readJson(resolve(directory, 'state.json')),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      return { version: 1, resources: {}, extractionRuns: 0 };
    throw error;
  }
}
export async function withJobLock<T>(
  directory: string,
  task: () => Promise<T>,
): Promise<T> {
  await mkdir(directory, { recursive: true });
  const path = resolve(directory, 'job.lock');
  const file = await open(path, 'wx').catch(() => {
    throw new Error(
      'Job already locked; inspect the owning process before removing a stale job.lock',
    );
  });
  try {
    await file.writeFile(
      JSON.stringify({ pid: process.pid, at: new Date().toISOString() }),
    );
    return await task();
  } finally {
    await file.close();
    await unlink(path);
  }
}
