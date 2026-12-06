import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { z } from 'zod';
import { LocalOcr, OCR_VERSION } from '../src/modules/extraction/ocr';
import {
  resourceSchema,
  manifestSchema,
} from '../src/modules/extraction/contracts';
import {
  readJson,
  writeJson,
  objectHash,
  digest,
} from '../src/modules/extraction/files';
import { whitespace } from '../src/modules/extraction/structured';
import { normalizeExtraction } from '../src/modules/extraction/normalize';
import { syntheticManifest } from '../src/adapters/extraction-synthetic';

const samples = z
  .array(
    z.object({
      filename: z.string(),
      variant: z.string(),
      resource: resourceSchema,
      expected: z.array(z.record(z.string(), z.string())),
    }),
  )
  .parse(await readJson('fixtures/extraction/images/expected.json'));
const engine = new LocalOcr();
const segmentation = process.argv.includes('--table') ? 'table' : 'cells';
const results = [];
const rawEvidence: unknown[] = [];
const started = performance.now();
await mkdir('docs/validation/b07', { recursive: true });
try {
  for (const sample of samples) {
    const bytes = await readFile(
      resolve('fixtures/extraction/images', sample.filename),
    );
    const start = performance.now();
    const configuredResource = resourceSchema.parse({
      ...sample.resource,
      preprocessing: { ...sample.resource.preprocessing, segmentation },
    });
    const output = await engine.extract(bytes, configuredResource);
    const milliseconds = performance.now() - start;
    rawEvidence.push({
      resource: configuredResource,
      sourceHash: digest(bytes),
      rows: output.rows,
    });
    const base = syntheticManifest(2);
    const resource = resourceSchema.parse({
      ...configuredResource,
      defaults:
        sample.resource.kind === 'calendar'
          ? { status: 'pending' }
          : sample.resource.defaults,
    });
    const manifest = manifestSchema.parse({ ...base, resources: [resource] });
    const normalized = normalizeExtraction(
      manifest,
      {
        version: 1,
        manifestHash: objectHash(manifest),
        fingerprint: digest(bytes),
        findings: [],
        resources: [
          {
            id: resource.id,
            uri: resource.uri,
            hash: digest(bytes),
            rows: output.rows,
            reused: false,
            milliseconds,
          },
        ],
      },
      '2026-12-05T12:00:00Z',
    );
    const cells = sample.expected.flatMap((expected, row) =>
      Object.entries(expected).map(([field, value]) => ({
        row: String(row + 1),
        field,
        expected: value,
        actual: output.rows[row]?.cells[field] ?? '',
        confidence: output.rows[row]?.confidence?.[field] ?? null,
        correct:
          whitespace(value) ===
          whitespace(output.rows[row]?.cells[field] ?? ''),
      })),
    );
    const wrongRows = new Set(
      cells.filter((c) => !c.correct).map((c) => c.row),
    );
    const validatedWrongRows = [...wrongRows].filter((row) =>
      normalized.findings.some(
        (f) =>
          f.row === row &&
          f.code !== 'row-confirmation-required' &&
          ['review', 'error'].includes(f.severity),
      ),
    );
    results.push({
      sample: sample.filename,
      variant: sample.variant,
      milliseconds,
      rows: sample.expected.length,
      correctlyExtractedRows: sample.expected.length - wrongRows.size,
      cells: cells.length,
      correctlyRecognizedCells: cells.filter((c) => c.correct).length,
      incorrectCells: cells.filter((c) => !c.correct).length,
      incorrectCellsWithConfidenceAtLeast85: cells.filter(
        (c) => !c.correct && (c.confidence ?? 0) >= 85,
      ).length,
      incorrectRowsDetectedByValidation: validatedWrongRows.length,
      incorrectRowsNotDetectedByValidation:
        wrongRows.size - validatedWrongRows.length,
      rowsRequiringHumanReview: output.rows.length,
      differences: cells.filter((c) => !c.correct),
      findings: normalized.findings,
    });
    console.log(
      JSON.stringify({
        sample: sample.filename,
        milliseconds: Math.round(milliseconds),
        correctCells: results.at(-1)!.correctlyRecognizedCells,
        cells: cells.length,
      }),
    );
  }
} finally {
  await engine.close();
}
const total = {
  rows: results.reduce((n, r) => n + r.rows, 0),
  correctlyExtractedRows: results.reduce(
    (n, r) => n + r.correctlyExtractedRows,
    0,
  ),
  cells: results.reduce((n, r) => n + r.cells, 0),
  correctlyRecognizedCells: results.reduce(
    (n, r) => n + r.correctlyRecognizedCells,
    0,
  ),
  incorrectRowsDetectedByValidation: results.reduce(
    (n, r) => n + r.incorrectRowsDetectedByValidation,
    0,
  ),
  incorrectRowsNotDetectedByValidation: results.reduce(
    (n, r) => n + r.incorrectRowsNotDetectedByValidation,
    0,
  ),
  highConfidenceIncorrectCells: results.reduce(
    (n, r) => n + r.incorrectCellsWithConfidenceAtLeast85,
    0,
  ),
};
await writeJson(
  `docs/validation/b07/ocr-benchmark${segmentation === 'table' ? '-table' : ''}.json`,
  {
    dataKind: 'synthetic',
    engine: OCR_VERSION,
    segmentation,
    node: process.version,
    platform: process.platform,
    elapsedMilliseconds: performance.now() - started,
    metricsDefinition:
      'Strict text equality after whitespace normalization only. Rows use manually calibrated grid coordinates. Validation detections exclude the blanket OCR review gate. No real Estadi sample or real-world accuracy claim.',
    total,
    results,
  },
);
await writeJson(
  `docs/validation/b07/ocr-rows${segmentation === 'table' ? '-table' : ''}.json`,
  {
    dataKind: 'synthetic',
    engine: OCR_VERSION,
    segmentation,
    resources: rawEvidence,
  },
);
console.log(JSON.stringify(total));
