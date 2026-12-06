import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Manifest, Resource, JobState, Finding } from './contracts';
import { digest, objectHash, localResourcePath, writeJson } from './files';

const MAX_BYTES = 8 * 1024 * 1024;
const agent = 'FootballLeagueExtractor';
const lastRequest = new Map<string, number>();
export type AccessGuard = (manifest: Manifest, resource: Resource) => void;
export function assertPermission(m: Manifest, r: Resource) {
  if (!r.uri.startsWith('fixture:')) safeUrl(r.uri);
  if (m.source.permission === 'pending')
    throw new Error(
      'Permission pending: no retrieval, hashing or extraction is permitted',
    );
  if (
    m.source.dataKind === 'official' &&
    (m.source.permission !== 'authorized' ||
      !m.source.authorizationReference ||
      !m.access.authorizationReference)
  )
    throw new Error(
      'Explicit source and resource authorization references required',
    );
  if (m.source.dataKind === 'synthetic' && m.source.permission !== 'synthetic')
    throw new Error(
      'Synthetic content must declare its own synthetic permission',
    );
  if (m.source.dataKind === 'synthetic' && !r.uri.startsWith('fixture:')) {
    const url = new URL(r.uri);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      throw new Error(
        'A synthetic fixture must use a fixture URI or an explicitly configured local test server',
      );
  }
}
function safeUrl(value: string) {
  const url = new URL(value);
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.hash
  )
    throw new Error('Only credential-free HTTP(S) resource URLs are supported');
  if (
    url.protocol === 'http:' &&
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  )
    throw new Error('Remote resources require HTTPS');
  return url;
}
/** RFC-style group selection and longest matching Allow/Disallow; unsupported directives never grant permission. */
export function robotsAllows(text: string, value: string) {
  const groups: {
    agents: string[];
    rules: { allow: boolean; path: string }[];
  }[] = [];
  let group = {
    agents: [] as string[],
    rules: [] as { allow: boolean; path: string }[],
  };
  let sawRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split('#')[0]!.trim();
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase(),
      value = line.slice(colon + 1).trim();
    if (field === 'user-agent') {
      if (sawRules) {
        groups.push(group);
        group = { agents: [], rules: [] };
        sawRules = false;
      }
      group.agents.push(value.toLowerCase());
    } else if (['allow', 'disallow'].includes(field) && group.agents.length) {
      sawRules = true;
      if (value) group.rules.push({ allow: field === 'allow', path: value });
    }
  }
  groups.push(group);
  const specific = groups.filter((g) =>
    g.agents.some((a) => a !== '*' && agent.toLowerCase().includes(a)),
  );
  const selected = specific.length
    ? specific
    : groups.filter((g) => g.agents.includes('*'));
  const url = new URL(value);
  const allowed = (path: string) => {
    const matching = selected
      .flatMap((g) => g.rules)
      .filter((r) => {
        const anchored = r.path.endsWith('$');
        const pattern = (anchored ? r.path.slice(0, -1) : r.path)
          .split('*')
          .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('.*');
        return new RegExp(`^${pattern}${anchored ? '$' : ''}`).test(path);
      })
      .sort(
        (a, b) =>
          b.path.replace(/[*$]/g, '').length -
            a.path.replace(/[*$]/g, '').length ||
          Number(b.allow) - Number(a.allow),
      );
    return matching[0]?.allow ?? true;
  };
  return (
    allowed(`${url.pathname}${url.search}`) &&
    allowed(`${decodeURIComponent(url.pathname)}${url.search}`)
  );
}
async function request(
  url: string,
  headers: Record<string, string> = {},
  maxBytes = MAX_BYTES,
) {
  const parsed = safeUrl(url);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)) {
    const remaining =
      1500 - (Date.now() - (lastRequest.get(parsed.origin) ?? 0));
    if (remaining > 0) await new Promise((done) => setTimeout(done, remaining));
    lastRequest.set(parsed.origin, Date.now());
  }
  const response = await fetch(url, {
    headers: { 'User-Agent': `${agent}/1.0`, ...headers },
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 304) return { response, bytes: Buffer.alloc(0) };
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(
      `HTTP ${response.status}${response.status >= 300 && response.status < 400 ? ': redirects require explicit review; not followed' : ''}`,
    );
  }
  const declared = Number(response.headers.get('content-length'));
  if (declared > maxBytes) {
    await response.body?.cancel();
    throw new Error('Resource exceeds byte limit');
  }
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  if (reader)
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      total += next.value.length;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Resource exceeds byte limit');
      }
      chunks.push(next.value);
    }
  return { response, bytes: Buffer.concat(chunks) };
}
async function networkPolicy(m: Manifest) {
  const a = m.access;
  if (
    !a.network ||
    !a.reviewedAt ||
    !a.robotsUrl ||
    !a.robotsHash ||
    !a.termsUrl ||
    !a.termsHash
  )
    throw new Error('Network disabled or terms/robots review incomplete');
  const robots = await request(a.robotsUrl, {}, 256 * 1024);
  if (digest(robots.bytes) !== a.robotsHash)
    throw new Error(
      'Robots content changed: human review required before retrieval',
    );
  const terms = await request(a.termsUrl, {}, 512 * 1024);
  if (digest(terms.bytes) !== a.termsHash)
    throw new Error(
      'Terms content changed: human review required before retrieval',
    );
  return new TextDecoder('utf-8', { fatal: true }).decode(robots.bytes);
}
export async function checkResources(
  m: Manifest,
  manifestPath: string,
  directory: string,
  state: JobState,
  guard?: AccessGuard,
  unconditional = false,
) {
  const findings: Finding[] = [];
  let robots: string | undefined;
  for (const resource of m.resources) {
    const checkedAt = new Date().toISOString();
    const prior = state.resources[resource.id];
    try {
      assertPermission(m, resource);
      guard?.(m, resource);
      let bytes: Buffer,
        etag: string | undefined,
        lastModified: string | undefined,
        contentType: string | undefined;
      if (resource.path) {
        const path = await localResourcePath(manifestPath, resource.path);
        if ((await stat(path)).size > MAX_BYTES)
          throw new Error('Resource exceeds byte limit');
        bytes = await readFile(path);
        if (bytes.length > MAX_BYTES)
          throw new Error('Resource exceeds byte limit');
      } else {
        if (!m.access.allowedUrls.includes(resource.uri))
          throw new Error('URL is not explicitly allowlisted');
        if (
          !m.access.robotsUrl ||
          new URL(m.access.robotsUrl).origin !== new URL(resource.uri).origin
        )
          throw new Error(
            'Robots review must belong to the resource origin; use a separate manifest for another host',
          );
        robots ??= await networkPolicy(m);
        if (!robotsAllows(robots, resource.uri))
          throw new Error('Robots excludes resource');
        const headers: Record<string, string> = {};
        if (!unconditional && prior?.uri === resource.uri) {
          if (prior.etag) headers['If-None-Match'] = prior.etag;
          else if (prior.lastModified)
            headers['If-Modified-Since'] = prior.lastModified;
        }
        let result = await request(resource.uri, headers);
        if (result.response.status === 304) {
          try {
            bytes = await readFile(
              resolve(directory, 'content', prior?.hash ?? 'missing'),
            );
            if (digest(bytes) !== prior?.hash)
              throw new Error('Cache hash mismatch');
          } catch {
            result = await request(resource.uri);
            if (result.response.status === 304)
              throw new Error('304 without a cached representation');
            bytes = result.bytes;
          }
        } else bytes = result.bytes;
        if (result.response.status === 304 && !prior?.hash)
          throw new Error('304 without a known representation');
        etag =
          result.response.headers.get('etag') ??
          (result.response.status === 304 ? prior?.etag : undefined);
        lastModified =
          result.response.headers.get('last-modified') ??
          (result.response.status === 304 ? prior?.lastModified : undefined);
        contentType =
          result.response.headers.get('content-type') ?? prior?.contentType;
        if (
          resource.format === 'image' &&
          !contentType?.toLowerCase().startsWith('image/')
        )
          throw new Error(
            'Expected image response, received another content type',
          );
      }
      const hash = digest(bytes);
      await mkdir(resolve(directory, 'content'), { recursive: true });
      await writeFile(resolve(directory, 'content', hash), bytes);
      state.resources[resource.id] = {
        uri: resource.uri,
        checkedAt,
        changedAt: hash === prior?.hash ? prior.changedAt : checkedAt,
        hash,
        etag,
        lastModified,
        contentType,
        status: hash === prior?.hash ? 'unchanged' : 'ready',
        processing: hash === prior?.hash ? prior.processing : 'pending',
        errors: prior?.errors ?? [],
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Resource retrieval failed';
      const status =
        /Permission|authorization|Network disabled|allowlisted|Robots|Terms|review incomplete/.test(
          message,
        )
          ? 'blocked'
          : /HTTP (404|410)/.test(message)
            ? 'removed'
            : 'unavailable';
      state.resources[resource.id] = {
        ...prior,
        uri: resource.uri,
        checkedAt,
        status,
        errors: [...(prior?.errors ?? []), { at: checkedAt, message }],
      };
      findings.push({
        severity: resource.required ? 'error' : 'warning',
        code: `resource-${status}`,
        message,
        resource: resource.id,
      });
    }
  }
  state.manifestHash = objectHash(m);
  await writeJson(resolve(directory, 'state.json'), state);
  await writeJson(resolve(directory, 'check.json'), {
    checkedAt: new Date().toISOString(),
    findings,
    resources: state.resources,
  });
  return findings;
}
