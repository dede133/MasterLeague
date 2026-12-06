import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { access } from 'node:fs/promises';
import sharp from 'sharp';
import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import type { Resource, RawRow } from './contracts';

const require = createRequire(import.meta.url);
export const OCR_VERSION = 'tesseract.js-7.0.0-eng-1.0.0-grid-v2';
/** One local Tesseract worker, no cloud, remote language URL, auto-correction or engine fallback. */
export class LocalOcr {
  private worker?: Worker;
  private async recognize(image: Buffer, timeoutMs = 30000) {
    if (!this.worker) throw new Error('OCR worker not initialized');
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        this.worker.recognize(image, {}, { tsv: true, text: true }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () =>
              reject(
                new Error('OCR processing timeout; review a smaller region'),
              ),
            timeoutMs,
          );
        }),
      ]);
    } catch (error) {
      await this.close();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  async extract(
    bytes: Buffer,
    resource: Resource,
  ): Promise<{ rows: RawRow[]; tsv: string; text: string }> {
    if (!resource.grid) throw new Error('OCR grid not calibrated');
    const raster =
      bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
      (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
      (bytes.toString('ascii', 0, 4) === 'RIFF' &&
        bytes.toString('ascii', 8, 12) === 'WEBP');
    if (!raster)
      throw new Error(
        'Only PNG, JPEG or WebP raster sources are supported; no SVG, PDF or embedded external resources',
      );
    const grid = resource.grid;
    const metadata = await sharp(bytes, {
      limitInputPixels: 20000000,
    }).metadata();
    if (
      !metadata.width ||
      !metadata.height ||
      grid.top + grid.rows * grid.rowHeight > metadata.height ||
      grid.columns.some((c) => c.left + c.width > metadata.width!)
    )
      throw new Error(
        'OCR layout is outside image dimensions; recalibrate instead of guessing',
      );
    const left = Math.floor(Math.min(...grid.columns.map((c) => c.left)));
    const right = Math.ceil(
      Math.max(...grid.columns.map((c) => c.left + c.width)),
    );
    const top = Math.floor(grid.top),
      height = Math.ceil(grid.rows * grid.rowHeight);
    const scale = resource.preprocessing?.scale ?? 2;
    let image = sharp(bytes, { limitInputPixels: 20000000 })
      .extract({ left, top, width: right - left, height })
      .resize(Math.round((right - left) * scale), Math.round(height * scale));
    if (resource.preprocessing?.grayscale !== false)
      image = image.grayscale().normalise();
    if (resource.preprocessing?.threshold !== undefined)
      image = image.threshold(resource.preprocessing.threshold);
    const prepared = await image.png().toBuffer();
    if (!this.worker) {
      const langPath = resolve(
        dirname(require.resolve('@tesseract.js-data/eng/package.json')),
        '4.0.0_best_int',
      );
      await access(resolve(langPath, 'eng.traineddata.gz'));
      this.worker = await createWorker('eng', OEM.LSTM_ONLY, {
        langPath,
        gzip: true,
        cacheMethod: 'none',
      });
      await this.worker.setParameters({
        preserve_interword_spaces: '1',
        user_defined_dpi: '300',
      });
    }
    if ((resource.preprocessing?.segmentation ?? 'cells') === 'cells') {
      await this.worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      });
      const rows: RawRow[] = [],
        tsv: string[] = [],
        text: string[] = [];
      const deadline = Date.now() + 30000;
      for (let index = 0; index < grid.rows; index++) {
        const cells: Record<string, string> = {},
          confidence: Record<string, number | null> = {};
        for (const column of grid.columns) {
          if (Date.now() > deadline)
            throw new Error(
              'OCR image exceeded the bounded 30-second processing budget; reduce the reviewed region',
            );
          const crop = await sharp(prepared)
            .extract({
              left: Math.round((column.left - left) * scale),
              top: Math.round(
                (grid.top + index * grid.rowHeight - top) * scale,
              ),
              width: Math.floor(column.width * scale),
              height: Math.floor(grid.rowHeight * scale),
            })
            .extend({
              top: 10,
              bottom: 10,
              left: 10,
              right: 10,
              background: 'white',
            })
            .png()
            .toBuffer();
          const { data } = await this.recognize(
            crop,
            Math.max(1, deadline - Date.now()),
          );
          const value = data.text.replace(/\s+/gu, ' ').trim();
          cells[column.field] = value;
          confidence[column.field] = value ? data.confidence : null;
          tsv.push(
            `# row=${index + 1} field=${column.field} original-region=${column.left},${grid.top + index * grid.rowHeight},${column.width},${grid.rowHeight}\n${data.tsv ?? ''}`,
          );
          text.push(value);
        }
        rows.push({
          key: String(index + 1),
          cells,
          confidence,
          locator: `image/region-${left},${grid.top + index * grid.rowHeight},${right - left},${grid.rowHeight}/row-${index + 1}`,
        });
      }
      return { rows, tsv: tsv.join('\n'), text: text.join('\n') };
    }
    await this.worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await this.recognize(prepared);
    if (!data.tsv) throw new Error('OCR returned no TSV coordinates');
    const words = data.tsv
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .flatMap((line) => {
        const cells = line.split('\t');
        if (cells[0] !== '5' || !cells[11]?.trim()) return [];
        const [x, y, width, height, confidence] = cells
          .slice(6, 11)
          .map(Number);
        return [
          {
            x: x! / scale + left,
            y: y! / scale + top,
            width: width! / scale,
            height: height! / scale,
            confidence: confidence!,
            text: cells.slice(11).join('\t'),
          },
        ];
      });
    const rows = Array.from({ length: grid.rows }, (_, index) => {
      const rowTop = grid.top + index * grid.rowHeight;
      const cells: Record<string, string> = {},
        confidence: Record<string, number | null> = {};
      for (const col of grid.columns) {
        const tokens = words
          .filter(
            (w) =>
              w.x + w.width / 2 >= col.left &&
              w.x + w.width / 2 < col.left + col.width &&
              w.y + w.height / 2 >= rowTop &&
              w.y + w.height / 2 < rowTop + grid.rowHeight,
          )
          .sort((a, b) => (Math.abs(a.y - b.y) > 10 ? a.y - b.y : a.x - b.x));
        cells[col.field] = tokens
          .map((t) => t.text)
          .join(' ')
          .trim();
        confidence[col.field] = tokens.length
          ? Math.min(...tokens.map((t) => t.confidence))
          : null;
      }
      return {
        key: String(index + 1),
        cells,
        confidence,
        locator: `image/region-${left},${Math.round(rowTop)},${right - left},${grid.rowHeight}/row-${index + 1}`,
      };
    });
    return { rows, tsv: data.tsv, text: data.text };
  }
  async close() {
    await this.worker?.terminate();
    this.worker = undefined;
  }
}
