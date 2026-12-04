import { readFile, stat } from 'node:fs/promises';
import { importSchema } from './contract';

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export async function readImportFile(path: string) {
  const info = await stat(path);
  if (!info.isFile() || info.size > MAX_IMPORT_BYTES)
    throw new Error('Import must be a regular JSON file of at most 2 MiB');
  const bytes = await readFile(path);
  if (bytes.byteLength > MAX_IMPORT_BYTES)
    throw new Error('Import file exceeds 2 MiB');
  const content = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return importSchema.parse(
    JSON.parse(content.replace(/^\uFEFF/, '')) as unknown,
  );
}
