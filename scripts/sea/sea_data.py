"""
Copernicus Marine sea forecast for every UAE fishing spot.

Runs in GitHub Actions 4 times a day (.github/workflows/sea-data.yml).
Free data from the Copernicus Marine Service (licence: free, commercial use
allowed with attribution "Generated using E.U. Copernicus Marine Service
Information"). Needs COPERNICUSMARINE_SERVICE_USERNAME / _PASSWORD and
SUPABASE_DB_URL in the environment.

Spots: scripts/sea/points.json (the guide's spots, kept in sync by a test)
plus anglers' approved spots from the database.
"""
import datetime as dt
import json
import math
import os
import sys

import numpy as np
import copernicusmarine as cm
import psycopg

BOX = dict(minimum_longitude=51.0, maximum_longitude=57.0, minimum_latitude=22.4, maximum_latitude=26.7)
MAX_CELL_DEG = 0.15  # ~16 km: farther than this, the spot is too sheltered for the grid
HERE = os.path.dirname(os.path.abspath(__file__))


def points(conn):
    pts = {p["spot"]: p for p in json.load(open(os.path.join(HERE, "points.json")))}
    with conn.cursor() as cur:
        cur.execute("select slug, center_lat, center_lon from public.spots where verified = true and center_lat is not null and center_lon is not null")
        for slug, lat, lon in cur.fetchall():
            pts.setdefault(slug, {"spot": slug, "lat": float(lat), "lon": float(lon)})
    return list(pts.values())


def load(dataset_id, variables, start, end, depth=False):
    kw = dict(dataset_id=dataset_id, variables=variables, start_datetime=start, end_datetime=end, **BOX)
    if depth:
        kw.update(minimum_depth=0, maximum_depth=1)
    ds = cm.open_dataset(**kw)
    if "depth" in ds.dims:
        ds = ds.isel(depth=0)
    return ds.load()


def nearest_wet(field2d, lats, lons, lat, lon):
    """Index of the nearest grid cell with data, or None if farther than MAX_CELL_DEG."""
    wet = np.isfinite(field2d)
    if not wet.any():
        return None
    la, lo = np.meshgrid(lats, lons, indexing="ij")
    d = np.hypot(la - lat, (lo - lon) * math.cos(math.radians(lat)))
    d[~wet] = np.inf
    i = np.unravel_index(np.argmin(d), d.shape)
    return i if d[i] <= MAX_CELL_DEG else None


def r(v, n=2):
    return None if v is None or not np.isfinite(v) else round(float(v), n)


def main():
    now = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0)
    start, end = now - dt.timedelta(hours=1), now + dt.timedelta(days=7)
    hours = np.array([np.datetime64((start + dt.timedelta(hours=h)).replace(tzinfo=None)) for h in range(int((end - start).total_seconds() // 3600) + 1)])
    # Load a margin either side so 3-hourly products (waves) can be interpolated
    # onto every hour, whatever hour the job starts.
    s, e = (start - dt.timedelta(hours=6)).isoformat(), (end + dt.timedelta(hours=6)).isoformat()

    sources = {}
    jobs = {
        "wave": ("cmems_mod_glo_wav_anfc_0.083deg_PT3H-i", ["VHM0", "VHM0_SW1", "VTPK", "VMDR"], False),
        "temp": ("cmems_mod_glo_phy_anfc_0.083deg_PT1H-m", ["thetao"], True),
        "cur": ("cmems_mod_glo_phy_anfc_merged-uv_PT1H-i", ["utotal", "vtotal"], False),
        "sl": ("cmems_mod_glo_phy_anfc_merged-sl_PT1H-i", ["total_sea_level"], False),
    }
    for key, (ds_id, variables, depth) in jobs.items():
        try:
            ds = load(ds_id, variables, s, e, depth)
            # Waves come every 3 hours; interpolate everything onto whole hours.
            sources[key] = ds.interp(time=hours)
            print(f"{key}: {ds_id} ok, {dict(ds.sizes)}")
        except Exception as exc:  # keep going: one failed product must not lose the others
            print(f"{key}: {ds_id} FAILED: {exc}", file=sys.stderr)
    if "wave" not in sources:
        sys.exit("Wave forecast unavailable: nothing written (the site falls back to Open-Meteo).")

    with psycopg.connect(os.environ["SUPABASE_DB_URL"]) as conn:
        pts = points(conn)
        prow, frows = [], []
        for p in pts:
            cells = {}
            for key, ds in sources.items():
                # A cell is sea if it has data at any hour (one empty hour must not mask the sea).
                vals = ds[list(ds.data_vars)[0]].values
                anyhour = np.where(np.isfinite(vals).any(axis=0), 0.0, np.nan)
                cells[key] = nearest_wet(anyhour, ds.latitude.values, ds.longitude.values, p["lat"], p["lon"])
            w = cells.get("wave")
            phk = next((k for k in ("temp", "cur", "sl") if cells.get(k) is not None), None)
            ph = cells[phk] if phk else None
            wv = sources["wave"]
            prow.append((p["spot"], p["lat"], p["lon"],
                         r(wv.latitude.values[w[0]], 4) if w else None, r(wv.longitude.values[w[1]], 4) if w else None,
                         r(sources[phk].latitude.values[ph[0]], 4) if ph else None,
                         r(sources[phk].longitude.values[ph[1]], 4) if ph else None,
                         now))

            def series(key, var):
                c = cells.get(key)
                if c is None or key not in sources:
                    return [None] * len(hours)
                return sources[key][var].values[:, c[0], c[1]]

            hs, sw, tp, dr = (series("wave", v) for v in ("VHM0", "VHM0_SW1", "VTPK", "VMDR"))
            sst, u, v, sl = series("temp", "thetao"), series("cur", "utotal"), series("cur", "vtotal"), series("sl", "total_sea_level")
            if all(x is None for x in hs) and all(x is None for x in sst):
                continue
            for i, t in enumerate(hours):
                uu, vv = (u[i], v[i]) if u[i] is not None and v[i] is not None else (None, None)
                spd = math.hypot(uu, vv) * 1.943844 if uu is not None and np.isfinite(uu) and np.isfinite(vv) else None
                ang = (math.degrees(math.atan2(uu, vv)) + 360) % 360 if spd is not None else None
                frows.append((p["spot"], t.astype("datetime64[s]").item().replace(tzinfo=dt.timezone.utc),
                              r(hs[i]), r(sw[i]), r(tp[i], 1), r(dr[i], 0), r(sst[i], 1), r(spd), r(ang, 0), r(sl[i], 3)))

        with conn.transaction(), conn.cursor() as cur:
            cur.execute("delete from public.sea_fc")
            cur.execute("delete from public.sea_points")
            cur.executemany("insert into public.sea_points values (%s,%s,%s,%s,%s,%s,%s,%s)", prow)
            with cur.copy("copy public.sea_fc (spot, valid_time, wave_m, swell_m, wave_period_s, wave_dir, sst_c, current_kn, current_dir, sea_level_m) from stdin") as cp:
                for row in frows:
                    cp.write_row(row)
    print(f"wrote {len(prow)} spots, {len(frows)} hourly rows, issued {now.isoformat()}")


if __name__ == "__main__":
    main()
