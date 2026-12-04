"""Auditoría B00 sin red ni dependencias. No es un importador del producto."""
import hashlib
import json
from collections import Counter
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
data = json.loads((ROOT / 'second-division.synthetic.json').read_text(encoding='utf-8'))
assert data['dataKind'] == 'synthetic'
teams = {t['id'] for t in data['teams']}
schedule = data['schedule']
results = data['results']
checks = {}
checks['unique_team_ids'] = len(teams) == len(data['teams'])
checks['known_teams'] = all(m[k] in teams for m in schedule + results for k in ('home', 'away')) and all(b['team'] in teams for b in data['byes'])
checks['different_opponents'] = all(m['home'] != m['away'] for m in schedule + results)
checks['unique_schedule_ids'] = len({m['id'] for m in schedule}) == len(schedule)
keys = Counter((m['round'], m['home'], m['away']) for m in schedule)
checks['no_duplicate_scheduled_matches'] = all(v == 1 for v in keys.values())
checks['no_duplicate_results'] = len({r['matchId'] for r in results}) == len(results)
indexed = {m['id']: m for m in schedule}
checks['results_match_schedule'] = all(r['matchId'] in indexed and all(r[k] == indexed[r['matchId']][k] for k in ('round','home','away')) for r in results)
checks['valid_scores'] = all(type(r[k]) is int and r[k] >= 0 for r in results for k in ('homeGoals','awayGoals'))
checks['dates_transcribed'] = all(m['date'] == datetime.strptime(m['dateRaw'], '%d/%m/%Y').date().isoformat() if m['date'] else m['dateRaw'] == 'pendiente' for m in schedule)
checks['explicit_byes_consistent'] = all(b['team'] not in {m[k] for m in schedule if m['round'] == b['round'] for k in ('home','away')} for b in data['byes'])
checks['each_team_once_per_round'] = all(Counter([m[k] for m in schedule if m['round'] == n for k in ('home','away')] + [b['team'] for b in data['byes'] if b['round'] == n]) == Counter(teams) for n in {m['round'] for m in schedule})
calculated = {t: dict(played=0, won=0, drawn=0, lost=0, gf=0, ga=0, points=0) for t in sorted(teams)}
for r in results:
    if r['status'] != 'finished':
        continue
    for own, opponent, gf, ga in [(r['home'], r['away'], r['homeGoals'], r['awayGoals']), (r['away'], r['home'], r['awayGoals'], r['homeGoals'])]:
        row = calculated[own]
        row['played'] += 1
        row['gf'] += gf
        row['ga'] += ga
        outcome = 'win' if gf > ga else 'draw' if gf == ga else 'loss'
        row[{'win':'won','draw':'drawn','loss':'lost'}[outcome]] += 1
        row['points'] += data['context']['points'][outcome]
checks['calculated_pj_equals_ved'] = all(r['played'] == r['won'] + r['drawn'] + r['lost'] for r in calculated.values())
checks['calculated_gf_equals_ga'] = sum(r['gf'] for r in calculated.values()) == sum(r['ga'] for r in calculated.values())
checks['reported_pj_equals_ved'] = all(r['played'] == r['won'] + r['drawn'] + r['lost'] for r in data['reportedStandings']['rows'])
checks['reported_points_match_rule'] = all(r['points'] == r['won']*data['context']['points']['win'] + r['drawn']*data['context']['points']['draw'] + r['lost']*data['context']['points']['loss'] for r in data['reportedStandings']['rows'])
discrepancies = []
for row in data['reportedStandings']['rows']:
    for field, value in calculated[row['team']].items():
        if row[field] != value:
            discrepancies.append(dict(team=row['team'], field=field, reported=row[field], calculated=value, action='retain-both-pending-review'))
reported_gf = sum(r['gf'] for r in data['reportedStandings']['rows'])
reported_ga = sum(r['ga'] for r in data['reportedStandings']['rows'])
if reported_gf != reported_ga:
    discrepancies.append(dict(scope='reported-standings', field='sum-gf-vs-ga', gf=reported_gf, ga=reported_ga, action='retain-source-pending-review'))
pending = [m['id'] for m in schedule if m['id'] not in {r['matchId'] for r in results}]
report = dict(dataKind='synthetic-derived', checks=checks, calculatedStandings=calculated, pendingMatches=pending, explicitByes=len(data['byes']), discrepancies=discrepancies, sourceImageSha256=hashlib.sha256((ROOT/'synthetic-source.png').read_bytes()).hexdigest(), limits='No valida datos oficiales, desempates, sanciones, alias reales ni completitud histórica. Discrepancias deliberadas conservadas.')
(ROOT/'validation-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n',encoding='utf-8')
assert all(checks.values()), checks
assert pending == ['m3']
assert len(discrepancies) == 2, discrepancies
print(json.dumps(report, ensure_ascii=False, indent=2))
