/** Source-specific routes and access constraints only. No real sporting values or domain imports. */
import {
  manifestSchema,
  type Manifest,
  type Resource,
} from '../modules/extraction/contracts';

const origin = 'https://www.estadiatletisme.cat';
const excluded = [
  '/ajax.php',
  '/backup.php',
  '/pasarella.php',
  '/api/',
  '/ckcm/',
  '/doc/personals/',
  '/ical/',
  '/lib/',
];
export const estadiInventory = [
  ['f7', 'navigation-html'],
  ['1a', 'navigation-html'],
  ['2a', 'navigation-html'],
  ['3a', 'navigation-html'],
  ['calendari1a', 'image-references'],
  ['calendari2a', 'image-references'],
  ['calendari3a', 'image-references'],
  ['resultats1a', 'image-references'],
  ['resutlats2a', 'image-references'],
  ['resultats3a', 'image-references'],
  ['classificacio1a', 'image-references'],
  ['classificacio2a', 'image-references'],
  ['classificacio3a', 'image-references'],
  ['golejadors1', 'image-references'],
  ['golejadors2', 'image-references'],
  ['golejadors3', 'image-references'],
  ['copa', 'unverified-groups'],
  ['copa2', 'published-sheet-reference'],
  ['copa3', 'redirected-in-B00'],
  ['reglament', 'document-reference'],
  ['comite', 'document-reference'],
  ['sancions', 'disciplinary-document-reference'],
  ['contacte2', 'contact-html'],
  ['lestadi', 'information-html'],
  ['campsfutbol7', 'facilities-html'],
  ['ubicacio', 'location-html'],
  ['zamora3', 'redirected-in-B00'],
].map(([path, format]) => ({
  uri: `${origin}/${path}`,
  format,
  evidence:
    'B00 metadata, 2026-12-04; not re-fetched as sporting content in B07',
  sportingFormatVerified: false,
  permission: 'pending',
}));

export function guardEstadi(_manifest: Manifest, resource: Resource) {
  if (resource.uri.startsWith('fixture:')) return;
  const url = new URL(resource.uri),
    path = decodeURIComponent(url.pathname);
  if (/%[a-f0-9]{2}/i.test(path))
    throw new Error(
      'Doubly encoded source paths require review and are not requested',
    );
  if (
    ['www.estadiatletisme.cat', 'estadiatletisme.cat'].includes(url.hostname)
  ) {
    if (excluded.some((p) => path.startsWith(p)))
      throw new Error(
        'Estadi robots excludes this resource; no request permitted',
      );
  } else if (url.hostname === 'docs.google.com') {
    if (!/^\/spreadsheets\/d\/e\/[^/]+\/(?:pubhtml|pub)$/.test(path))
      throw new Error(
        'Only explicitly authorized published sheet/export URLs are candidates, never private sheet APIs',
      );
  } else
    throw new Error(
      'Host is outside the configured Estadi adapter; use a separately reviewed source',
    );
}
export function createEstadiManifest(): Manifest {
  return manifestSchema.parse({
    version: 1,
    adapter: 'estadi-atletisme',
    organization: { slug: 'estadi-atletisme', data: {} },
    source: {
      key: 'estadi-public-permission-pending',
      name: 'Estadi Atletisme · permission pending',
      adapter: 'estadi-atletisme',
      adapterVersion: 'b07-1',
      uri: `${origin}/f7`,
      dataKind: 'official',
      permission: 'pending',
    },
    access: {
      network: false,
      allowedUrls: [],
      termsUrl: `${origin}/condicionsdus`,
      robotsUrl: `${origin}/robots.txt`,
    },
    bootstrap: [],
    resources: estadiInventory.map((r, i) => ({
      id: `page-${i + 1}`,
      uri: r.uri,
      format: 'html-table',
      kind: 'records',
    })),
  });
}
