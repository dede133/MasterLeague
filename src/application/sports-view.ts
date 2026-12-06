import { z } from 'zod';
import type { PortalData } from '../db/portal';
import type { SportsSummary } from '../db/sports';
import { calculateStandings } from '../modules/standings/calculate';
import { compareStandings } from '../modules/standings/compare';

export const sportsViews = [
  'calendario',
  'resultados',
  'clasificacion',
  'goleadores',
  'cruces',
] as const;
export type SportsView = (typeof sportsViews)[number];
export const publicationViews = [
  'documentos',
  'comite',
  'sanciones',
  'informacion',
  'destacados',
] as const;
export type PublicationView = (typeof publicationViews)[number];
export const isPublicationView = (view: string): view is PublicationView =>
  publicationViews.some((v) => v === view);
export type PortalView = 'resumen' | SportsView | PublicationView;
export const selectionSchema = z.strictObject({
  competicion: z.uuid().optional(),
  jornada: z.union([z.uuid(), z.literal('todas')]).optional(),
  equipo: z.uuid().optional(),
  tabla: z.enum(['publicada', 'calculada']).optional(),
  buscar: z
    .string()
    .trim()
    .max(100)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), 'Invalid search')
    .optional(),
  orden: z.enum(['publicado', 'goles']).optional(),
});
export type Selection = z.infer<typeof selectionSchema>;
export type Query = Record<string, string | string[] | undefined>;
export function splitSportsPath(context: string[]) {
  const last = context.at(-1);
  const view =
    publicationViews.find((v) => v === last) ??
    (context.length >= 3 ? sportsViews.find((v) => v === last) : undefined);
  return {
    context: view ? context.slice(0, -1) : context,
    view: view ?? ('resumen' as PortalView),
  };
}
export function sportsHref(
  base: string,
  view: PortalView,
  selection: Selection = {},
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(selection))
    if (value) query.set(key, value);
  return `${base}${view === 'resumen' ? '' : `/${view}`}${query.size ? `?${query}` : ''}`;
}
export function validateSelection(
  data: PortalData,
  view: PortalView,
  query: Query,
): Selection | null {
  const parsed = selectionSchema.safeParse(
    view === 'sanciones'
      ? Object.fromEntries(
          Object.entries(query).filter(
            ([key, value]) =>
              !(
                ['competicion', 'equipo', 'jornada'].includes(key) &&
                value === ''
              ),
          ),
        )
      : query,
  );
  if (!parsed.success) return null;
  const selection = parsed.data;
  if (isPublicationView(view)) {
    if (view !== 'sanciones')
      return Object.keys(selection).length ? null : selection;
    if (selection.tabla || selection.buscar !== undefined || selection.orden)
      return null;
    const rows = data.publications.sanctions;
    if (
      selection.competicion &&
      !data.catalog.competitions.some((c) => c.id === selection.competicion)
    )
      return null;
    const filtered = rows.filter(
      (s) =>
        !selection.competicion || s.competitionId === selection.competicion,
    );
    if (
      selection.equipo &&
      !filtered.some((s) => s.teamId === selection.equipo)
    )
      return null;
    if (
      selection.jornada &&
      !filtered.some((s) => s.roundId === selection.jornada)
    )
      return null;
    return selection;
  }
  if (selection.competicion) return null;
  if (view === 'cruces')
    return Object.keys(selection).length ? null : selection;
  if (view === 'resumen' && Object.keys(selection).length) return null;
  if (
    view !== 'goleadores' &&
    (selection.buscar !== undefined || selection.orden)
  )
    return null;
  if (view === 'goleadores' && (selection.jornada || selection.tabla))
    return null;
  if (view === 'clasificacion' && (selection.jornada || selection.equipo))
    return null;
  if (view !== 'clasificacion' && selection.tabla) return null;
  if (
    selection.jornada &&
    selection.jornada !== 'todas' &&
    !data.sports.rounds.some((r) => r.id === selection.jornada)
  )
    return null;
  if (
    selection.equipo &&
    !data.sports.participants.some((p) => p.teamId === selection.equipo)
  )
    return null;
  return selection;
}

/** Calendar uses the nearest dated upcoming match; results use the last sporting round with a score. */
export function initialRound(
  sports: SportsSummary,
  view: 'calendario' | 'resultados',
  today: string,
) {
  const roundMap = new Map(sports.rounds.map((r) => [r.id, r]));
  if (view === 'resultados') {
    const last = sports.matches
      .filter(({ match }) => match.status === 'finished')
      .sort(
        (a, b) =>
          b.roundOrder - a.roundOrder ||
          (b.match.scheduledDate ?? '').localeCompare(
            a.match.scheduledDate ?? '',
          ),
      )[0];
    if (last) return roundMap.get(last.match.roundId) ?? null;
  } else {
    const pending = sports.matches.filter(
      ({ match }) => match.status === 'pending',
    );
    const upcoming = pending
      .filter(
        ({ match }) => match.scheduledDate && match.scheduledDate >= today,
      )
      .sort(
        (a, b) =>
          a.match.scheduledDate!.localeCompare(b.match.scheduledDate!) ||
          (a.match.scheduledTime ?? '').localeCompare(
            b.match.scheduledTime ?? '',
          ),
      )[0];
    const first =
      upcoming ?? pending.sort((a, b) => a.roundOrder - b.roundOrder)[0];
    if (first) return roundMap.get(first.match.roundId) ?? null;
  }
  return view === 'calendario'
    ? (sports.rounds.at(-1) ?? null)
    : (sports.rounds[0] ?? null);
}
export function fixtureSelection(
  data: PortalData,
  view: 'calendario' | 'resultados',
  selection: Selection,
  now = new Date(),
) {
  const sports = data.sports;
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: data.catalog.organization.timezone,
  }).format(now);
  const selected =
    selection.jornada === 'todas'
      ? null
      : (sports.rounds.find((r) => r.id === selection.jornada) ??
        initialRound(sports, view, today));
  const teamStages = new Set(
    sports.participants
      .filter((p) => p.teamId === selection.equipo)
      .map((p) => p.stageId),
  );
  const roundList =
    selection.jornada === 'todas'
      ? sports.rounds.filter(
          (r) => !selection.equipo || teamStages.has(r.stageId),
        )
      : selected
        ? [selected]
        : [];
  const participants = new Map(sports.participants.map((p) => [p.id, p]));
  const teams = [
    ...new Map(
      sports.participants.map((p) => [
        p.teamId,
        { id: p.teamId, name: p.name },
      ]),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const index = selected
    ? sports.rounds.findIndex((r) => r.id === selected.id)
    : -1;
  return {
    selected,
    teams,
    previous: index > 0 ? sports.rounds[index - 1] : null,
    next: index >= 0 ? (sports.rounds[index + 1] ?? null) : null,
    rounds: roundList.map((round) => ({
      round,
      matches: sports.matches.filter(
        ({ match }) =>
          match.roundId === round.id &&
          (!selection.equipo ||
            participants.get(match.homeParticipantId ?? '')?.teamId ===
              selection.equipo ||
            participants.get(match.awayParticipantId ?? '')?.teamId ===
              selection.equipo),
      ),
      byes: sports.byes.filter(
        ({ bye }) =>
          bye.roundId === round.id &&
          (!selection.equipo ||
            participants.get(bye.participantId)?.teamId === selection.equipo),
      ),
    })),
  };
}

/** Adapts the persistence read model to the unchanged strict B01 domain. Never combines groups. */
export function standingsForScope(
  data: PortalData,
  stageId: string,
  groupId: string | null,
) {
  const stage = data.stages.find((s) => s.id === stageId)!;
  const competition = data.catalog.competitions.find(
    (c) => c.id === stage.competitionId,
  )!;
  const matches = data.sports.matches.filter(
    ({ match }) => match.stageId === stageId && match.groupId === groupId,
  );
  const participants = data.sports.participants.filter(
    (p) => p.stageId === stageId && p.groupId === groupId,
  );
  const ids = new Set(participants.map((p) => p.id));
  const rounds = data.sports.rounds.filter((r) => r.stageId === stageId);
  const adjustments = data.sports.adjustments.filter(
    ({ adjustment }) =>
      adjustment.stageId === stageId && ids.has(adjustment.participantId),
  );
  const published = data.sports.snapshots.find(
    ({ snapshot }) =>
      snapshot.stageId === stageId && snapshot.groupId === groupId,
  );
  const scope = {
    organizationId: data.catalog.organization.id,
    competitionId: competition.id,
    stageId,
    groupId,
  };
  if (stage.kind === 'knockout')
    return {
      scope,
      stage,
      competition,
      participants,
      rounds,
      matches,
      published: undefined,
      calculated: null,
      comparison: null,
      newerResults: false,
      error: 'La clasificación de liga no se aplica a una fase eliminatoria.',
    };
  const kinds = new Set(
    matches
      .filter(({ match }) => match.status === 'finished')
      .map((m) => m.resultKind)
      .concat(adjustments.map((a) => a.sourceKind)),
  );
  if (kinds.has(null) || kinds.size > 1)
    return {
      scope,
      stage,
      competition,
      participants,
      rounds,
      matches,
      published,
      calculated: null,
      comparison: null,
      newerResults: false,
      error:
        'No se puede calcular una tabla conjunta con fuentes oficiales y sintéticas mezcladas o sin procedencia.',
    };
  if (
    competition.winPoints === null ||
    competition.drawPoints === null ||
    competition.lossPoints === null
  )
    return {
      scope,
      stage,
      competition,
      participants,
      rounds,
      matches,
      published,
      calculated: null,
      comparison: null,
      newerResults: false,
      error:
        'Reglas de puntuación desconocidas; no se calcula ni se muestra una clasificación inferida.',
    };
  const kind = [...kinds][0] ?? data.catalog.organization.dataKind;
  const cutoff =
    Math.max(
      0,
      ...matches
        .filter(({ match }) => match.status === 'finished')
        .map((m) => m.roundOrder),
    ) || null;
  const input = {
    scope,
    dataKind: kind,
    rules: {
      points: {
        win: competition.winPoints,
        draw: competition.drawPoints,
        loss: competition.lossPoints,
      },
      tieBreakers: competition.tieBreakers,
    },
    throughRoundOrder: cutoff,
    participants: participants.map(({ id, teamId }) => ({
      ...scope,
      id,
      teamId,
    })),
    rounds: rounds.map(({ id, order }) => ({
      organizationId: scope.organizationId,
      competitionId: competition.id,
      stageId,
      id,
      order,
    })),
    matches: matches.map(({ match: m }) => ({
      ...scope,
      id: m.id,
      roundId: m.roundId,
      homeParticipantId: m.homeParticipantId,
      awayParticipantId: m.awayParticipantId,
      status: m.status,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
    })),
    byes: data.sports.byes
      .filter(({ bye }) => bye.stageId === stageId && bye.groupId === groupId)
      .map(({ bye }) => ({
        ...scope,
        id: bye.id,
        roundId: bye.roundId,
        participantId: bye.participantId,
      })),
    adjustments: adjustments.map(({ adjustment: a }) => ({
      ...scope,
      id: a.id,
      participantId: a.participantId,
      points: a.points,
      reason: a.reason,
      evidenceId: a.evidenceId,
      effectiveRoundOrder: a.effectiveRoundOrder,
    })),
  };
  try {
    const calculated = calculateStandings(input);
    const comparison =
      published && published.sourceKind === calculated.basedOn
        ? compareStandings(calculated, {
            kind: 'published',
            dataKind: published.sourceKind,
            scope,
            throughRoundOrder: published.snapshot.throughRoundOrder,
            rows: published.rows.map(
              ({
                participantId,
                rank,
                played,
                won,
                drawn,
                lost,
                goalsFor,
                goalsAgainst,
                goalDifference,
                points,
              }) => ({
                participantId,
                rank,
                played,
                won,
                drawn,
                lost,
                goalsFor,
                goalsAgainst,
                goalDifference,
                points,
              }),
            ),
          })
        : null;
    const newerResults =
      !!published?.snapshot.publishedAt &&
      matches.some(
        (m) =>
          m.match.status === 'finished' &&
          m.resultObservedAt &&
          m.resultObservedAt > published.snapshot.publishedAt!,
      );
    return {
      scope,
      stage,
      competition,
      participants,
      rounds,
      matches,
      published,
      calculated,
      comparison,
      newerResults,
      error: null,
    };
  } catch {
    return {
      scope,
      stage,
      competition,
      participants,
      rounds,
      matches,
      published,
      calculated: null,
      comparison: null,
      newerResults: false,
      error:
        'No se pudo calcular esta tabla: los datos necesitan revisión de integridad.',
    };
  }
}
export function standingsScopes(data: PortalData) {
  const stages = data.stage
    ? [data.stage]
    : data.stages.filter((s) => s.competitionId === data.competition?.id);
  return stages.flatMap((stage) => {
    const groups = data.group
      ? [data.group]
      : data.groups.filter((g) => g.stageId === stage.id);
    return (groups.length ? groups.map((g) => g.id) : [null]).map((group) =>
      standingsForScope(data, stage.id, group),
    );
  });
}
export type StandingView = ReturnType<typeof standingsForScope>;
