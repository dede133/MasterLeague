/** Read-only audit of the actual local B06 import; no fixture data is rendered by the portal. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createDatabase } from '../src/db/client';
import { loadPortal } from '../src/db/portal';
import { standingsScopes } from '../src/application/sports-view';

const { db, pool } = createDatabase(process.env.DATABASE_URL!);
try {
  const cup = (await loadPortal('liga-del-parque', ['2026-27', 'copa'], db))!;
  assert(cup, 'Import B06 first');
  const root = '/o/liga-del-parque/2026-27';
  const scopes = standingsScopes(cup).filter((s) => s.stage.kind === 'groups');
  assert.equal(scopes.length, 2);
  for (const scope of scopes) {
    assert.equal(scope.participants.length, 4);
    assert.equal(scope.matches.length, 6);
    assert.deepEqual(scope.comparison?.differences, []);
  }
  assert.equal(cup.sports.matches.length, 20);
  assert.equal(cup.publications.ties.length, 7);
  assert.equal(
    cup.publications.ties.filter((t) => t.winnerParticipantId).length,
    2,
  );
  assert.equal(
    cup.sports.matches.filter(({ match }) => match.homePenalties !== null)
      .length,
    1,
  );
  const all = (await loadPortal('liga-del-parque', ['2026-27'], db))!;
  assert.equal(all.publications.documents.length, 4);
  assert.equal(all.publications.bulletins.length, 3);
  assert.equal(all.publications.sanctions.length, 3);
  assert.equal(all.publications.recognitions.length, 2);
  assert.equal(all.sports.adjustments.length, 0);
  const organizations = [];
  for (const slug of ['demo-a', 'demo-b']) {
    const data = (await loadPortal(slug, [], db))!;
    assert.equal(data.publications.documents.length, 1);
    assert.equal(data.publications.sanctions.length, 0);
    assert.equal(data.publications.recognitions.length, 0);
    if (slug === 'demo-a') {
      assert.equal(data.sports.adjustments.length, 1);
      assert.equal(data.sports.adjustments[0]!.adjustment.points, -1);
    }
    organizations.push({
      slug,
      documents: data.publications.documents.length,
      sanctions: data.publications.sanctions.length,
      adjustments: data.sports.adjustments.map((a) => a.adjustment.points),
    });
  }
  const result = {
    dataKind: 'synthetic',
    checkedAt: new Date().toISOString(),
    groups: scopes.map((s) => ({
      id: s.scope.groupId,
      teams: s.participants.length,
      matches: s.matches.length,
      publishedCalculationDifferences: s.comparison?.differences.length,
    })),
    cup: {
      matches: cup.sports.matches.length,
      ties: 7,
      publishedQualifiers: 2,
      unresolvedQualifiers: 5,
      penaltyMatches: 1,
    },
    publications: {
      documents: 4,
      bulletins: 3,
      sanctions: 3,
      recognitions: 2,
      contact: !!all.publications.information,
    },
    organizations,
    routes: {
      cup: `${root}/copa`,
      knockout: `${root}/copa/cruces`,
      groups: scopes.map(
        (s) => `${root}/copa/${s.stage.id}/${s.scope.groupId}/clasificacion`,
      ),
      documents: `${root}/documentos`,
      committee: `${root}/comite`,
      sanctions: `${root}/sanciones`,
      information: `${root}/informacion`,
      recognitions: `${root}/copa/destacados`,
    },
  };
  await mkdir('docs/validation/b06', { recursive: true });
  await writeFile(
    'docs/validation/b06/data-integrity.json',
    `${JSON.stringify(result, null, 2)}\n`,
  );
  console.log(JSON.stringify(result, null, 2));
} finally {
  await pool.end();
}
