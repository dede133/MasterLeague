import { parse, type DefaultTreeAdapterTypes as Tree } from 'parse5';
import type { Resource, RawRow } from './contracts';
import { importSchema } from '../imports/contract';

export const whitespace = (value: string) => value.replace(/\s+/gu, ' ').trim();
const headerKey = (value: string) =>
  whitespace(value).normalize('NFKC').toLowerCase();
export function decode(bytes: Uint8Array, encoding: Resource['encoding']) {
  return new TextDecoder(encoding, { fatal: true })
    .decode(bytes)
    .replace(/^\uFEFF/, '');
}
/** RFC4180-style quoting, escaped quotes and embedded newlines; malformed input fails closed. */
export function csvRows(text: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false,
    closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else cell += c;
    } else if (c === '"') {
      if (cell || closed) throw new Error('Malformed CSV quote');
      quoted = true;
    } else if (c === delimiter) {
      row.push(cell);
      cell = '';
      closed = false;
    } else if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = '';
      closed = false;
    } else {
      if (closed) throw new Error('Characters after a quoted CSV field');
      cell += c;
    }
  }
  if (quoted) throw new Error('Unclosed CSV quote');
  if (cell || row.length || closed) {
    row.push(cell);
    rows.push(row);
  }
  if (rows.length > 5001) throw new Error('Too many resource rows');
  return rows;
}
function elements(node: Tree.Node, tag: string): Tree.Element[] {
  const own = 'tagName' in node && node.tagName === tag ? [node] : [];
  return [
    ...own,
    ...('childNodes' in node
      ? node.childNodes.flatMap((c) => elements(c, tag))
      : []),
  ];
}
function textContent(node: Tree.Node): string {
  if (
    'tagName' in node &&
    ['script', 'style', 'noscript'].includes(node.tagName)
  )
    return '';
  if (node.nodeName === '#text' && 'value' in node) return node.value;
  if ('tagName' in node && node.tagName === 'br') return ' ';
  return 'childNodes' in node ? node.childNodes.map(textContent).join('') : '';
}
export function discoverHtml(text: string, base: string) {
  const tree = parse(text);
  const found: {
    uri: string;
    type: 'image' | 'link' | 'sheet' | 'embed';
    title: string;
    permission: 'unverified';
  }[] = [];
  for (const [tag, attribute, type] of [
    ['img', 'src', 'image'],
    ['a', 'href', 'link'],
    ['iframe', 'src', 'embed'],
  ] as const) {
    for (const node of elements(tree, tag)) {
      const value = node.attrs.find((a) => a.name === attribute)?.value;
      if (!value) continue;
      try {
        const url = new URL(value, base);
        if (
          !['http:', 'https:'].includes(url.protocol) ||
          url.username ||
          url.password
        )
          continue;
        url.hash = '';
        const resourceType =
          type === 'embed' &&
          url.hostname === 'docs.google.com' &&
          url.pathname.startsWith('/spreadsheets/')
            ? 'sheet'
            : type;
        const title = whitespace(
          textContent(node) ||
            node.attrs.find((a) => a.name === 'alt' || a.name === 'title')
              ?.value ||
            'Recurso enlazado',
        );
        if (!found.some((f) => f.uri === url.href && f.type === resourceType))
          found.push({
            uri: url.href,
            type: resourceType,
            title,
            permission: 'unverified',
          });
      } catch {
        /* Relative URLs without a valid base are not fetched or invented. */
      }
    }
  }
  return found;
}
function mapTable(
  matrix: string[][],
  resource: Resource,
  table: string,
): RawRow[] {
  const headers = matrix[0]?.map(headerKey) ?? [];
  if (!Object.keys(resource.columns).length)
    throw new Error('An explicit column mapping is required');
  if (new Set(headers).size !== headers.length)
    throw new Error('Duplicate or ambiguous table headers');
  const indices = Object.entries(resource.columns).map(([field, header]) => {
    const index = headers.indexOf(headerKey(header));
    if (index < 0) throw new Error(`Missing expected column: ${header}`);
    return { field, index };
  });
  const result = matrix.slice(1).map((cells, i) => {
    if (cells.length !== headers.length)
      throw new Error(
        `Incomplete ${table} row ${i + 2}: expected ${headers.length} cells, got ${cells.length}`,
      );
    return {
      key: String(i + 1),
      cells: Object.fromEntries(
        indices.map(({ field, index }) => [field, whitespace(cells[index]!)]),
      ),
      locator: `${table}/row-${i + 2}`,
    };
  });
  if (!result.length)
    throw new Error(
      'Expected table has no data rows; disappearance is not an empty update',
    );
  return result;
}
export function extractStructured(
  bytes: Uint8Array,
  resource: Resource,
): RawRow[] {
  const text = decode(bytes, resource.encoding);
  if (resource.format === 'records-json') {
    const records = importSchema.shape.records.parse(JSON.parse(text));
    if (!records.length)
      throw new Error('Empty structured export requires review');
    return records.map((r, i) => ({
      key: String(i + 1),
      cells: { record: JSON.stringify(r) },
      locator: `json/record-${i + 1}`,
    }));
  }
  if (resource.format === 'csv')
    return mapTable(csvRows(text, resource.delimiter), resource, 'csv');
  if (resource.format !== 'html-table')
    throw new Error('Not a deterministic structured resource');
  const tables = elements(parse(text), 'table');
  const candidates = tables
    .map((table, tableIndex) => {
      const rows = elements(table, 'tr').map((row) =>
        row.childNodes.filter(
          (n): n is Tree.Element =>
            'tagName' in n && ['th', 'td'].includes(n.tagName),
        ),
      );
      const headers = rows[0]?.map((c) => headerKey(textContent(c))) ?? [];
      if (
        !Object.values(resource.columns).every((h) =>
          headers.includes(headerKey(h)),
        ) ||
        !Object.keys(resource.columns).length
      )
        return null;
      if (
        rows.some((row) =>
          row.some((cell) =>
            cell.attrs.some(
              (a) => ['rowspan', 'colspan'].includes(a.name) && a.value !== '1',
            ),
          ),
        )
      )
        throw new Error(
          'Merged table cells require explicit review; not flattened',
        );
      return {
        index: tableIndex + 1,
        matrix: rows.map((row) => row.map((cell) => textContent(cell))),
      };
    })
    .filter((t) => t !== null);
  if (candidates.length !== 1)
    throw new Error(
      `Expected one table with the configured headers, found ${candidates.length}; source structure needs review`,
    );
  return mapTable(
    candidates[0]!.matrix,
    resource,
    `html/table-${candidates[0]!.index}`,
  );
}
