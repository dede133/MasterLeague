import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { z } from 'zod';
import type { Database } from '../../db/client';
import { importSchema } from '../imports/contract';
import { previewImport, applyImport } from '../imports/engine';
import {
  manifestSchema,
  extractedSchema,
  rawRowSchema,
  reviewSchema,
  type Extracted,
  type Finding,
  type Manifest,
} from './contracts';
import { assertPermission, checkResources, type AccessGuard } from './acquire';
import {
  loadJob,
  readManifest,
  objectHash,
  digest,
  readJson,
  writeJson,
  withJobLock,
} from './files';
import { extractStructured, decode, discoverHtml } from './structured';
import { LocalOcr, OCR_VERSION } from './ocr';
import { normalizeExtraction, reviewTemplate } from './normalize';

export const EXTRACTION_VERSION = 'b07-structured-v1';
async function context(manifestPath: string, directory: string) {
  const manifest = await readManifest(manifestPath),
    state = await loadJob(directory);
  if (state.manifestHash !== objectHash(manifest))
    throw new Error(
      'Manifest changed or resources not checked; run check first',
    );
  return { manifest, state };
}
export async function checkJob(
  manifestPath: string,
  directory: string,
  guard?: AccessGuard,
  unconditional = false,
) {
  return withJobLock(directory, async () => {
    const manifest = await readManifest(manifestPath);
    await writeJson(
      resolve(directory, 'history', `manifest-${objectHash(manifest)}.json`),
      manifest,
    );
    return checkResources(
      manifest,
      manifestPath,
      directory,
      await loadJob(directory),
      guard,
      unconditional,
    );
  });
}
/** Discovery never follows links or grants permission to newly found URLs. */
export async function discoverJob(
  manifestPath: string,
  directory: string,
  guard?: AccessGuard,
) {
  const { manifest, state } = await context(manifestPath, directory);
  const discoveries = [];
  for (const resource of manifest.resources.filter(
    (r) => r.format === 'html-table',
  )) {
    assertPermission(manifest, resource);
    guard?.(manifest, resource);
    const current = state.resources[resource.id];
    if (!current?.hash || !['ready', 'unchanged'].includes(current.status))
      continue;
    const bytes = await readFile(resolve(directory, 'content', current.hash));
    if (digest(bytes) !== current.hash)
      throw new Error('Resource cache corrupted; run check again');
    discoveries.push({
      resource: resource.id,
      links: discoverHtml(decode(bytes, resource.encoding), resource.uri),
    });
  }
  await writeJson(resolve(directory, 'discovery.json'), discoveries);
  return discoveries;
}
export async function extractJob(
  manifestPath: string,
  directory: string,
  guard?: AccessGuard,
): Promise<Extracted> {
  return withJobLock(directory, async () => {
    const { manifest, state } = await context(manifestPath, directory);
    const findings: Finding[] = [],
      resources: Extracted['resources'] = [];
    const ocr = new LocalOcr();
    try {
      for (const resource of manifest.resources) {
        const current = state.resources[resource.id];
        try {
          assertPermission(manifest, resource);
          guard?.(manifest, resource);
          if (
            !current?.hash ||
            !['ready', 'unchanged'].includes(current.status)
          )
            throw new Error(
              'Resource has no current successful check; previous content is retained but not promoted',
            );
          const bytes = await readFile(
            resolve(directory, 'content', current.hash),
          );
          if (digest(bytes) !== current.hash)
            throw new Error('Resource cache hash mismatch');
          const key = objectHash({
            hash: current.hash,
            version:
              resource.format === 'image' ? OCR_VERSION : EXTRACTION_VERSION,
            format: resource.format,
            columns: resource.columns,
            grid: resource.grid,
            preprocessing: resource.preprocessing,
            encoding: resource.encoding,
            delimiter: resource.delimiter,
          });
          const cachePath = resolve(directory, 'extractions', `${key}.json`);
          const started = performance.now();
          let rows,
            reused = false;
          try {
            rows = z.array(rawRowSchema).parse(await readJson(cachePath));
            reused = true;
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
              throw new Error(
                'Extraction cache invalid; inspect rather than silently replacing it',
              );
          }
          if (!rows) {
            state.extractionRuns++;
            if (resource.format === 'image') {
              const output = await ocr.extract(bytes, resource);
              rows = output.rows;
              await mkdir(resolve(directory, 'extractions'), {
                recursive: true,
              });
              await writeFile(
                resolve(directory, 'extractions', `${key}.tsv`),
                output.tsv,
              );
              await writeFile(
                resolve(directory, 'extractions', `${key}.txt`),
                output.text,
              );
            } else rows = extractStructured(bytes, resource);
            await writeJson(cachePath, rows);
          }
          current.processing = 'extracted';
          resources.push({
            id: resource.id,
            uri: resource.uri,
            hash: current.hash,
            rows,
            milliseconds: performance.now() - started,
            reused,
          });
        } catch (error) {
          const message = (
            error instanceof Error ? error.message : 'Extraction failed'
          ).slice(0, 1000);
          if (current) {
            current.processing = 'failed';
            current.errors.push({ at: new Date().toISOString(), message });
          }
          findings.push({
            severity: resource.required ? 'error' : 'warning',
            code: 'extraction-failed',
            message,
            resource: resource.id,
          });
        }
      }
    } finally {
      await ocr.close();
      await writeJson(resolve(directory, 'state.json'), state);
    }
    const manifestHash = objectHash(manifest);
    const fingerprint = objectHash({
      manifestHash,
      resources: resources.map(({ id, uri, hash, rows }) => ({
        id,
        uri,
        hash,
        rows,
      })),
      findings,
    });
    const output = extractedSchema.parse({
      version: 1,
      manifestHash,
      resources,
      findings,
      fingerprint,
    });
    await writeJson(resolve(directory, 'extracted.json'), output);
    await writeJson(
      resolve(directory, 'history', `extracted-${fingerprint}.json`),
      output,
    );
    await writeJson(
      resolve(directory, 'review-template.json'),
      reviewTemplate(output),
    );
    return output;
  });
}
async function normalizedInputs(
  manifestPath: string,
  directory: string,
  reviewPath?: string,
  guard?: AccessGuard,
) {
  const { manifest, state } = await context(manifestPath, directory);
  const extracted = extractedSchema.parse(
    await readJson(resolve(directory, 'extracted.json')),
  );
  if (extracted.manifestHash !== objectHash(manifest))
    throw new Error('Extraction manifest is stale');
  if (
    extracted.fingerprint !==
    objectHash({
      manifestHash: extracted.manifestHash,
      resources: extracted.resources.map(({ id, uri, hash, rows }) => ({
        id,
        uri,
        hash,
        rows,
      })),
      findings: extracted.findings,
    })
  )
    throw new Error(
      'Extraction artifact changed; use the review file rather than editing raw evidence',
    );
  for (const resource of manifest.resources) {
    assertPermission(manifest, resource);
    guard?.(manifest, resource);
    const current = state.resources[resource.id];
    const input = extracted.resources.find((r) => r.id === resource.id);
    if (
      input &&
      (current?.hash !== input.hash ||
        !['ready', 'unchanged'].includes(current.status))
    )
      throw new Error(
        'A previously included resource changed or failed; extract again before promotion',
      );
    if (
      resource.required &&
      (!current ||
        !['ready', 'unchanged'].includes(current.status) ||
        current.processing !== 'extracted' ||
        current.hash !== input?.hash)
    )
      throw new Error(
        'A required resource changed or failed after extraction; last applied data remains valid',
      );
  }
  const review = reviewPath
    ? reviewSchema.parse(await readJson(reviewPath))
    : undefined;
  if (review)
    await writeJson(
      resolve(directory, 'history', `review-${objectHash(review)}.json`),
      review,
    );
  const observedAt = extracted.resources
    .map((r) => state.resources[r.id]?.changedAt)
    .filter((v): v is string => !!v)
    .sort()
    .at(-1);
  if (!observedAt)
    throw new Error('No observed content available; nothing can be normalized');
  return {
    manifest,
    state,
    result: normalizeExtraction(manifest, extracted, observedAt, review),
  };
}
export async function normalizeJob(
  manifestPath: string,
  directory: string,
  reviewPath?: string,
  guard?: AccessGuard,
) {
  return withJobLock(directory, async () => {
    const { result } = await normalizedInputs(
      manifestPath,
      directory,
      reviewPath,
      guard,
    );
    await writeJson(resolve(directory, 'normalization.json'), result);
    await writeJson(
      resolve(directory, 'history', `normalized-${objectHash(result)}.json`),
      result,
    );
    await writeJson(resolve(directory, 'candidate.json'), result.file);
    return result;
  });
}
async function sealedCandidate(
  manifestPath: string,
  directory: string,
  reviewPath?: string,
  guard?: AccessGuard,
) {
  const current = await normalizedInputs(
    manifestPath,
    directory,
    reviewPath,
    guard,
  );
  const candidate = importSchema.parse(
    await readJson(resolve(directory, 'candidate.json')),
  );
  if (objectHash(candidate) !== current.result.candidateHash)
    throw new Error(
      'Candidate or review changed; regenerate normalize before preview/apply',
    );
  return { ...current, candidate };
}
export async function previewJob(
  db: Database,
  manifestPath: string,
  directory: string,
  reviewPath?: string,
  guard?: AccessGuard,
) {
  const { result, candidate } = await sealedCandidate(
    manifestPath,
    directory,
    reviewPath,
    guard,
  );
  const report = await previewImport(db, candidate);
  const output = {
    extractionPromotable: result.promotable,
    findings: [
      ...result.findings,
      ...report.errors.map((f) => ({
        severity: 'error' as const,
        code: `B02:${f.code}`,
        message: f.message,
        row: f.record,
      })),
      ...report.warnings.map((f) => ({
        severity: 'warning' as const,
        code: `B02:${f.code}`,
        message: f.message,
        row: f.record,
      })),
    ],
    import: report,
  };
  await writeJson(resolve(directory, 'preview.json'), output);
  return output;
}
export async function applyJob(
  db: Database,
  manifestPath: string,
  directory: string,
  reviewer: string,
  reviewPath?: string,
  guard?: AccessGuard,
) {
  if (!reviewer.trim() || reviewer === 'REPLACE_WITH_REVIEWER')
    throw new Error('Explicit reviewer identity required for apply');
  return withJobLock(directory, async () => {
    const { state, result, candidate } = await sealedCandidate(
      manifestPath,
      directory,
      reviewPath,
      guard,
    );
    if (!result.promotable)
      throw new Error(
        'Errors or pending review prevent promotion; inspect normalization.json',
      );
    const report = await applyImport(db, candidate);
    const at = new Date().toISOString();
    await writeJson(
      resolve(
        directory,
        'reports',
        `apply-${Date.now()}-${report.inputHash.slice(0, 12)}.json`,
      ),
      { reviewer, at, findings: result.findings, report },
    );
    if (['applied', 'unchanged'].includes(report.status)) {
      if (state.lastApplied?.hash !== report.inputHash)
        state.lastApplied = { at, hash: report.inputHash, runId: report.runId };
      await writeJson(resolve(directory, 'state.json'), state);
    }
    return report;
  });
}
// Used by synthetic fixtures and adapters without exposing source-specific code to B02.
export const validateManifest = (value: unknown): Manifest =>
  manifestSchema.parse(value);
