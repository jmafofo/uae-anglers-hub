import test from 'node:test';
import assert from 'node:assert/strict';
import { keepLead, parseForecasts, parseMetars, STATIONS } from '../lib/weather-verify';

test('METAR parsing keeps one on-the-hour report per station and drops unknown stations', () => {
  const rows = parseMetars([
    { icaoId: 'OMDB', reportTime: '2026-12-17T12:00:00.000Z', wdir: 'VRB', wspd: 5, temp: 31, dewp: 12, altim: 1012, visib: '6+', rawOb: 'METAR OMDB ...' },
    { icaoId: 'OMDB', reportTime: '2026-12-17T12:00:00.000Z', wdir: 330, wspd: 9 },
    { icaoId: 'OMDB', reportTime: '2026-12-17T12:30:00.000Z', wdir: 330, wspd: 9 },
    { icaoId: 'OMAL', reportTime: '2026-12-17T12:00:00.000Z', wspd: 13 },
  ]);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].wind_dir, rows[0].wind_kt, rows[0].pressure_hpa, rows[0].visibility], [null, 5, 1012, '6+']);
});

test('forecast parsing maps locations to stations, models to rows, and keeps only planned leads', () => {
  const issued = new Date('2026-12-17T02:00:00Z');
  const time = Array.from({ length: 24 * 8 }, (_, i) => new Date(Date.UTC(2026, 11, 17, i)).toISOString().slice(0, 16));
  const loc = { hourly: { time, wind_speed_10m_best_match: time.map(() => 7), temperature_2m_best_match: time.map(() => 25), wind_speed_10m_gfs_seamless: time.map(() => 9) } };
  const rows = parseForecasts(STATIONS.map(() => loc), issued);
  const perStation = rows.filter(r => r.station === 'OMAA' && r.model === 'best_match');
  assert.equal(perStation.length, 72 + 32);
  assert.ok(rows.every(r => keepLead(r.lead_h)));
  assert.ok(rows.some(r => r.model === 'gfs_seamless' && r.wind_kt === 9 && r.temp_c === null));
  assert.ok(!rows.some(r => r.model === 'ecmwf_ifs025'));
  assert.equal(new Set(rows.map(r => r.station)).size, 7);
});
