import Link from 'next/link';
import { brandStyle } from '../config/branding';
import { type loadPortal, organizationPath } from '../db/portal';
import { ContextSelect } from './context-select';
import {
  EmptyState,
  MatchList,
  SectionHeading,
  StandingsSummary,
} from './sports';
import { Icon } from './icon';
import { SportsPage } from './sports-page';
import { ScorersSummary } from './scorers-page';
import { PublicationsPage, publicationLabels } from './publications-page';
import { CompetitionTabs } from './competition-tabs';
import {
  isPublicationView,
  sportsHref,
  type PortalView,
  type Selection,
} from '../application/sports-view';

type PortalData = NonNullable<Awaited<ReturnType<typeof loadPortal>>>;

export function Portal({
  data,
  view = 'resumen',
  selection = {},
}: {
  data: PortalData;
  view?: PortalView;
  selection?: Selection;
}) {
  const { catalog, season, competition, stage, group, sports } = data;
  const org = catalog.organization;
  const synthetic = org.dataKind === 'synthetic';
  const leagueTableApplies = stage
    ? stage.kind !== 'knockout'
    : !competition ||
      data.stages.some(
        (s) => s.competitionId === competition.id && s.kind !== 'knockout',
      );
  const root = organizationPath(org.slug);
  const seasonPath = season
    ? `${root}/${encodeURIComponent(season.slug)}`
    : root;
  const pathFor = (id: string) =>
    `${seasonPath}/${encodeURIComponent(catalog.competitions.find((c) => c.id === id)!.slug)}`;
  const competitionPath = competition ? pathFor(competition.id) : seasonPath;
  const currentPath = group
    ? `${competitionPath}/${stage!.id}/${group.id}`
    : stage
      ? `${competitionPath}/${stage.id}`
      : competitionPath;
  const inSection = (path: string, kind?: string) =>
    sportsHref(
      path,
      isPublicationView(view) ||
        view === 'cruces' ||
        (view === 'clasificacion' && kind === 'knockout')
        ? 'resumen'
        : view,
    );
  const stageLabel = (id: string, groupId?: string | null) => {
    const item = data.stages.find((s) => s.id === id);
    const division = data.divisions.find((d) => d.id === item?.divisionId);
    return [
      division?.name ?? item?.name ?? 'Fase',
      data.groups.find((g) => g.id === groupId)?.name,
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const contextLabel = (id: string, groupId: string | null) =>
    stage
      ? (data.groups.find((g) => g.id === groupId)?.name ?? '')
      : stageLabel(id, groupId);
  const scheduled = sports.matches
    .filter(({ match }) => match.status === 'pending')
    .slice(0, stage ? 5 : 6);
  const results = sports.matches
    .filter(({ match }) => match.status === 'finished')
    .sort(
      (a, b) =>
        (b.match.scheduledDate ?? '').localeCompare(
          a.match.scheduledDate ?? '',
        ) || b.roundOrder - a.roundOrder,
    )
    .slice(0, stage ? 5 : 6);
  const other = sports.matches
    .filter(
      ({ match }) =>
        match.status === 'postponed' || match.status === 'cancelled',
    )
    .slice(0, 3);
  const snapshots = sports.snapshots
    .filter(
      (record, index, list) =>
        list.findIndex(
          (r) =>
            r.snapshot.stageId === record.snapshot.stageId &&
            r.snapshot.groupId === record.snapshot.groupId,
        ) === index,
    )
    .sort(
      (a, b) =>
        data.stages.findIndex((s) => s.id === a.snapshot.stageId) -
        data.stages.findIndex((s) => s.id === b.snapshot.stageId),
    );
  const competitions = [...catalog.competitions].sort(
    (a, b) =>
      Number(data.divisions.some((d) => d.competitionId === b.id)) -
      Number(data.divisions.some((d) => d.competitionId === a.id)),
  );
  const localStages = data.stages.filter(
    (s) => s.competitionId === competition?.id,
  );
  const loosePhases = localStages.filter((s) => !s.divisionId);
  return (
    <div className="portal" style={brandStyle(org.branding?.primaryColor)}>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link
            href={seasonPath}
            className="brand-mark"
            aria-label="Inicio de organización"
          >
            <Icon name="pitch" width="28" height="28" />
          </Link>
          <details className="organization-menu">
            <summary aria-label={`Cambiar organización: ${org.name}`}>
              <strong>{org.name}</strong>
              <Icon name="chevron" width="16" height="16" />
            </summary>
            <div className="context-menu">
              <ContextSelect
                label="Organización"
                value={root}
                options={data.organizations.map((o) => ({
                  label: o.name,
                  href: organizationPath(o.slug),
                }))}
              />
              <Link href="/">Ver organizaciones</Link>
            </div>
          </details>
          {synthetic && <span className="demo-badge">Demo</span>}
          {season && (
            <details className="header-season season-menu" id="temporadas">
              <summary>
                <span>{season.label}</span>
                <Icon name="chevron" width="14" height="14" />
              </summary>
              <div className="season-options">
                <ContextSelect
                  label="Temporada"
                  value={seasonPath}
                  options={catalog.seasons.map((s) => ({
                    label: s.label,
                    href: `${root}/${encodeURIComponent(s.slug)}`,
                  }))}
                />
              </div>
            </details>
          )}
        </div>
      </header>
      <div className="page-container">
        <nav
          className="competition-navigation"
          aria-label="Competiciones y divisiones"
          id="competiciones"
        >
          <h2>Competiciones</h2>
          <div className="nav-scroll">
            <Link
              className="overview-link"
              href={seasonPath}
              aria-current={
                !competition && view === 'resumen' ? 'page' : undefined
              }
            >
              <Icon name="home" />
              Inicio
            </Link>
            {competitions.map((c) => {
              const dividedStages = data.stages.filter(
                (s) => s.competitionId === c.id && s.divisionId,
              );
              return (
                <div className="competition-nav-group" key={c.id}>
                  {dividedStages.length ? (
                    <>
                      <Link
                        className="competition-parent"
                        href={inSection(pathFor(c.id))}
                      >
                        {c.name}
                      </Link>
                      {dividedStages.map((s) => (
                        <Link
                          key={s.id}
                          href={inSection(`${pathFor(c.id)}/${s.id}`)}
                          aria-current={stage?.id === s.id ? 'page' : undefined}
                        >
                          <span className="nav-dot" />
                          {stageLabel(s.id)}
                          {data.stages.filter(
                            (other) => other.divisionId === s.divisionId,
                          ).length > 1 && <small>{s.name}</small>}
                        </Link>
                      ))}
                    </>
                  ) : (
                    <Link
                      href={inSection(pathFor(c.id))}
                      aria-current={
                        competition?.id === c.id ? 'page' : undefined
                      }
                    >
                      <Icon name="trophy" />
                      {c.name}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
          <a className="sidebar-info" href="#informacion">
            <Icon name="info" />
            Información
          </a>
        </nav>
        <main id="contenido" tabIndex={-1}>
          <div className="page-heading">
            <div>
              <h1>
                {isPublicationView(view)
                  ? publicationLabels[view]
                  : stage
                    ? stageLabel(stage.id, group?.id)
                    : (competition?.name ?? 'Partidos')}
              </h1>
              {stage && (
                <Link className="competition-caption" href={competitionPath}>
                  {competition?.name}
                </Link>
              )}
            </div>
          </div>
          {competition &&
            (!isPublicationView(view) || view === 'destacados') && (
              <>
                {loosePhases.length > 0 && (
                  <nav className="phase-nav" aria-label="Fases">
                    {loosePhases.map((s) => (
                      <Link
                        key={s.id}
                        href={inSection(`${competitionPath}/${s.id}`, s.kind)}
                        aria-current={stage?.id === s.id ? 'page' : undefined}
                      >
                        {s.name}
                      </Link>
                    ))}
                  </nav>
                )}
                {stage && data.groups.some((g) => g.stageId === stage.id) && (
                  <nav className="group-nav" aria-label="Grupos">
                    <Link
                      href={inSection(`${competitionPath}/${stage.id}`)}
                      aria-current={!group ? 'page' : undefined}
                    >
                      Todos los grupos
                    </Link>
                    {data.groups
                      .filter((g) => g.stageId === stage.id)
                      .map((g) => (
                        <Link
                          key={g.id}
                          href={inSection(
                            `${competitionPath}/${stage.id}/${g.id}`,
                          )}
                          aria-current={group?.id === g.id ? 'page' : undefined}
                        >
                          {g.name}
                        </Link>
                      ))}
                  </nav>
                )}
                <CompetitionTabs active={view}>
                  {(
                    [
                      'resumen',
                      'calendario',
                      'resultados',
                      'clasificacion',
                      'goleadores',
                      'cruces',
                      'destacados',
                    ] as const
                  )
                    .filter(
                      (tab) =>
                        (tab !== 'clasificacion' || leagueTableApplies) &&
                        (tab !== 'cruces' ||
                          (stage
                            ? stage.kind === 'knockout'
                            : localStages.some(
                                (s) => s.kind === 'knockout',
                              ))) &&
                        (tab !== 'destacados' ||
                          data.publications.recognitions.length > 0),
                    )
                    .map((tab) => (
                      <Link
                        key={tab}
                        href={sportsHref(
                          currentPath,
                          tab,
                          tab === 'goleadores'
                            ? {
                                equipo: selection.equipo,
                                buscar: selection.buscar,
                                orden: selection.orden,
                              }
                            : tab === 'clasificacion'
                              ? { tabla: selection.tabla }
                              : tab === 'resumen' ||
                                  tab === 'cruces' ||
                                  tab === 'destacados'
                                ? {}
                                : {
                                    jornada: selection.jornada,
                                    equipo: selection.equipo,
                                  },
                        )}
                        aria-current={view === tab ? 'page' : undefined}
                      >
                        {
                          {
                            resumen: 'Resumen',
                            calendario: 'Calendario',
                            resultados: 'Resultados',
                            clasificacion: 'Clasificación',
                            goleadores: 'Goleadores',
                            cruces: 'Cruces',
                            destacados: 'Destacados',
                          }[tab]
                        }
                      </Link>
                    ))}
                </CompetitionTabs>
              </>
            )}
          {stage?.qualification && !isPublicationView(view) && (
            <p className="context-note">
              Clasificación a siguientes fases: {stage.qualification}
            </p>
          )}
          {stage?.kind === 'groups' && view === 'resumen' && (
            <details className="context-note">
              <summary>
                Equipos participantes{group ? ` · ${group.name}` : ''}
              </summary>
              <ul>
                {sports.participants.map((p) => (
                  <li key={p.id}>
                    {p.name}
                    {!group
                      ? ` · ${data.groups.find((g) => g.id === p.groupId)?.name ?? 'Sin grupo'}`
                      : ''}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {isPublicationView(view) ? (
            <PublicationsPage
              data={data}
              view={view}
              base={currentPath}
              selection={selection}
            />
          ) : view !== 'resumen' ? (
            <SportsPage
              data={data}
              view={view}
              base={currentPath}
              selection={selection}
            />
          ) : (
            <div
              className={`sports-grid ${!snapshots.length ? 'without-table' : ''}`}
            >
              <div className="match-column">
                <section className="panel" id="encuentros">
                  <SectionHeading
                    note={`${scheduled.length} ${scheduled.length === 1 ? 'encuentro' : 'encuentros'}`}
                  >
                    {competition ? (
                      <Link href={sportsHref(currentPath, 'calendario')}>
                        Próximos partidos
                      </Link>
                    ) : (
                      'Próximos partidos'
                    )}
                  </SectionHeading>
                  <MatchList
                    items={scheduled}
                    participants={sports.participants}
                    contextLabel={contextLabel}
                    synthetic={synthetic}
                  />
                </section>
                <section className="panel" id="resultados">
                  <SectionHeading
                    note={`${results.length} ${results.length === 1 ? 'resultado' : 'resultados'}`}
                  >
                    {competition ? (
                      <Link href={sportsHref(currentPath, 'resultados')}>
                        Últimos resultados
                      </Link>
                    ) : (
                      'Últimos resultados'
                    )}
                  </SectionHeading>
                  <MatchList
                    items={results}
                    participants={sports.participants}
                    contextLabel={contextLabel}
                    synthetic={synthetic}
                  />
                </section>
                {!!other.length && (
                  <section className="panel">
                    <SectionHeading>Aplazados y cancelados</SectionHeading>
                    <MatchList
                      items={other}
                      participants={sports.participants}
                      contextLabel={contextLabel}
                      synthetic={synthetic}
                    />
                  </section>
                )}
              </div>
              <aside
                className="summary-column"
                aria-label="Clasificaciones y contexto"
                id="clasificacion"
              >
                {snapshots.length ? (
                  <>
                    {snapshots.slice(0, 1).map((record) => (
                      <StandingsSummary
                        key={record.snapshot.id}
                        fullHref={
                          competition
                            ? sportsHref(currentPath, 'clasificacion')
                            : undefined
                        }
                        record={record}
                        matches={sports.matches}
                        participants={sports.participants}
                        title={stageLabel(
                          record.snapshot.stageId,
                          record.snapshot.groupId,
                        )}
                        synthetic={synthetic}
                      />
                    ))}
                    {snapshots.length > 1 && (
                      <details className="more-standings">
                        <summary>
                          Más clasificaciones{' '}
                          <span>{snapshots.length - 1}</span>
                          <Icon name="chevron" width="16" height="16" />
                        </summary>
                        {snapshots.slice(1).map((record) => (
                          <StandingsSummary
                            key={record.snapshot.id}
                            fullHref={
                              competition
                                ? sportsHref(currentPath, 'clasificacion')
                                : undefined
                            }
                            record={record}
                            matches={sports.matches}
                            participants={sports.participants}
                            title={stageLabel(
                              record.snapshot.stageId,
                              record.snapshot.groupId,
                            )}
                            synthetic={synthetic}
                          />
                        ))}
                      </details>
                    )}
                  </>
                ) : leagueTableApplies ? (
                  <section className="panel">
                    <SectionHeading>Clasificación</SectionHeading>
                    <EmptyState>
                      No hay una clasificación publicada para esta selección.
                    </EmptyState>
                  </section>
                ) : null}
                {stage && competition && (
                  <ScorersSummary data={data} base={currentPath} />
                )}
                {competition && (
                  <details className="context-note">
                    <summary>Reglas de competición</summary>
                    {competition.winPoints === null ||
                    competition.drawPoints === null ||
                    competition.lossPoints === null ? (
                      <p>Reglas de puntuación no publicadas.</p>
                    ) : (
                      <p>
                        Victoria {competition.winPoints} · Empate{' '}
                        {competition.drawPoints} · Derrota{' '}
                        {competition.lossPoints}.
                      </p>
                    )}
                    <p>
                      {competition.tieBreakers === null
                        ? 'Criterios de desempate no disponibles.'
                        : 'Desempates configurados; consulta el detalle en Clasificación.'}
                    </p>
                  </details>
                )}
              </aside>
            </div>
          )}
          <details className="information" id="informacion">
            <summary>
              Información de la organización{' '}
              <Icon name="chevron" width="16" height="16" />
            </summary>
            <ul>
              {(
                [
                  'documentos',
                  'comite',
                  'sanciones',
                  'informacion',
                  'destacados',
                ] as const
              )
                .filter(
                  (v) =>
                    v === 'informacion' ||
                    (v === 'documentos' &&
                      data.publications.documents.length > 0) ||
                    (v === 'comite' &&
                      data.publications.bulletins.length > 0) ||
                    (v === 'sanciones' &&
                      (data.publications.sanctions.length > 0 ||
                        data.publications.documents.some(
                          (d) => d.category === 'disciplinary',
                        ))) ||
                    (v === 'destacados' &&
                      data.publications.recognitions.length > 0),
                )
                .map((v) => (
                  <li key={v}>
                    <Link
                      href={sportsHref(seasonPath, v)}
                      aria-current={view === v ? 'page' : undefined}
                    >
                      {publicationLabels[v]}
                    </Link>
                  </li>
                ))}
            </ul>
          </details>
          <footer>
            {synthetic
              ? 'Demostración con datos ficticios. Sin validez deportiva oficial.'
              : 'Consulta pública de competiciones.'}
            {data.lastApplied && (
              <p>
                Última importación de la organización:{' '}
                <time dateTime={data.lastApplied.toISOString()}>
                  {data.lastApplied.toLocaleString(org.locale, {
                    timeZone: org.timezone,
                  })}
                </time>
              </p>
            )}
          </footer>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Navegación móvil">
        <Link
          href={seasonPath}
          aria-current={!competition && view === 'resumen' ? 'page' : undefined}
        >
          <Icon name="home" />
          <span>Inicio</span>
        </Link>
        <a href="#competiciones">
          <Icon name="trophy" />
          <span>Ligas</span>
        </a>
        <Link
          href={
            competition
              ? sportsHref(currentPath, 'resultados')
              : isPublicationView(view)
                ? `${seasonPath}#resultados`
                : '#resultados'
          }
          aria-current={view === 'resultados' ? 'page' : undefined}
        >
          <Icon name="calendar" />
          <span>Resultados</span>
        </Link>
        <Link
          href={
            competition && leagueTableApplies
              ? sportsHref(currentPath, 'clasificacion')
              : snapshots.length
                ? isPublicationView(view)
                  ? `${seasonPath}#clasificacion`
                  : '#clasificacion'
                : '#informacion'
          }
          aria-current={view === 'clasificacion' ? 'page' : undefined}
        >
          <Icon
            name={
              (competition && leagueTableApplies) || snapshots.length
                ? 'table'
                : 'info'
            }
          />
          <span>
            {(competition && leagueTableApplies) || snapshots.length
              ? 'Tabla'
              : 'Info'}
          </span>
        </Link>
      </nav>
    </div>
  );
}
