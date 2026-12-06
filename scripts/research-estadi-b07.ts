/** Manual, bounded legal/robots inspection only. Never fetches a sporting page or linked resource. */
import { writeJson, digest } from '../src/modules/extraction/files';

const resources = [];
for (const uri of [
  'https://www.estadiatletisme.cat/robots.txt',
  'https://www.estadiatletisme.cat/condicionsdus',
]) {
  const response = await fetch(uri, {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(`Policy inspection returned HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 512 * 1024)
    throw new Error('Policy response exceeds inspection limit');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  resources.push({
    uri,
    checkedAt: new Date().toISOString(),
    status: response.status,
    hash: digest(bytes),
    etag: response.headers.get('etag'),
    lastModified: response.headers.get('last-modified'),
    ...(uri.endsWith('robots.txt')
      ? {
          disallow: text
            .split(/\r?\n/)
            .filter((line) => /^Disallow:/i.test(line)),
        }
      : {
          reuseDecision:
            'Existing restrictions require express authorization; no authorization supplied. See DATA_SOURCES. Full legal content is not persisted.',
        }),
  });
}
const output = {
  checked: 'legal and robots metadata only',
  sportingRequests: 0,
  permission: 'pending',
  reusedSportingInventory:
    'docs/research/source-inventory.json (B00, 2026-12-04)',
  resources,
};
await writeJson('docs/validation/b07/source-review.json', output);
console.log(JSON.stringify(output, null, 2));
