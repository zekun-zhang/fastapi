"""Download every raw dataset into usaciv/raw/. Safe to re-run: existing files are skipped.

    python3 pipeline/download.py
"""

import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

from sources import CENSUS_API, SOURCES, STATE_FIPS, STORM_YEARS

RAW = Path(__file__).resolve().parent.parent / "raw"
RAW.mkdir(exist_ok=True)
S = requests.Session()
S.headers["User-Agent"] = "Mozilla/5.0 (usaciv data pipeline)"


def get(url, dest, params=None, tries=4):
    dest = RAW / dest
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    for i in range(tries):
        try:
            with S.get(url, params=params, stream=True, timeout=180) as r:
                r.raise_for_status()
                tmp = dest.with_suffix(dest.suffix + ".part")
                with open(tmp, "wb") as f:
                    for chunk in r.iter_content(1 << 20):
                        f.write(chunk)
                tmp.rename(dest)
            print(f"  ok  {dest.name} ({dest.stat().st_size // 1024} KB)", flush=True)
            return dest
        except Exception as e:  # noqa: BLE001
            print(f"  retry {i + 1} {dest.name}: {e}", flush=True)
            time.sleep(3 * (i + 1))
    raise RuntimeError(f"failed: {url}")


def census_json(dataset_url, get_vars, geo, dest, extra=None):
    params = {"get": ",".join(get_vars), "for": geo}
    params.update(extra or {})
    return get(dataset_url, dest, params=params)


ACS_VARS = {
    "B01003_001E": "pop", "B19013_001E": "med_income", "B19301_001E": "per_capita_income", "B01002_001E": "med_age",
    "B15003_001E": "edu_total", "B15003_022E": "edu_ba", "B15003_023E": "edu_ma", "B15003_024E": "edu_prof", "B15003_025E": "edu_phd",
    "B17001_001E": "pov_total", "B17001_002E": "pov_below", "B25077_001E": "home_value", "B05002_001E": "nativity_total",
    "B05002_013E": "foreign_born", "B28002_001E": "hh_internet_total", "B28002_004E": "hh_broadband",
    "B08013_001E": "commute_minutes_total", "B08303_001E": "commuters", "B21001_001E": "vet_total", "B21001_002E": "veterans",
    "C16001_001E": "lang_total", "C16001_002E": "english_only", "B23025_003E": "labor_force", "B23025_005E": "unemployed",
    "B25003_001E": "tenure_total", "B25003_002E": "owner_occupied",
}
CBP_NAICS = {"8131": "religious", "71": "arts", "7121": "museums", "622": "hospitals", "6113": "colleges", "5417": "rnd_labs", "7211": "hotels"}


def main():
    jobs = []
    for key in ["county_shapes", "state_shapes", "cbsa_shapes", "places", "popest", "military", "bea_gdp", "bea_income",
                "qcew", "fema", "places_health", "eia860", "eia_coal", "climate_temp", "climate_precip", "airports", "rivers", "lakes"]:
        u = SOURCES[key]["url"]
        jobs.append((u, f"{key}{Path(u.split('?')[0]).suffix or '.txt'}"))
    for u in SOURCES["landmarks"]["url"]:
        jobs.append((u, "landmarks_" + re.search(r"tl_2023_(\d+)_", u).group(1) + ".zip"))

    # Storm events: newest revision of each year's file.
    listing = S.get(SOURCES["storms"]["url"], timeout=60).text
    for y in STORM_YEARS:
        files = sorted(set(re.findall(rf"StormEvents_details-ftp_v1\.0_d{y}_c\d+\.csv\.gz", listing)))
        jobs.append((SOURCES["storms"]["url"] + files[-1], f"storms_{y}.csv.gz"))

    with ThreadPoolExecutor(6) as ex:
        for f in [ex.submit(get, u, d) for u, d in jobs]:
            f.result()

    # ACS 5-year table-based summary files: stream each table, keep county rows only.
    for table in sorted({v.split("_")[0].lower() for v in ACS_VARS}):
        dest = RAW / f"acs_{table}.psv"
        if dest.exists():
            continue
        url = f"{SOURCES['acs_county']['url']}acsdt5y2023-{table}.dat"
        with S.get(url, stream=True, timeout=300) as r:
            r.raise_for_status()
            rows = []
            for i, raw_line in enumerate(r.iter_lines()):
                line = raw_line.decode("utf-8", "replace")
                if i == 0 or line.startswith("0500000US"):
                    rows.append(line)
        dest.write_text("\n".join(rows))
        print(f"  ok  {dest.name} ({len(rows) - 1} counties)", flush=True)
    get(SOURCES["popest_places"]["url"], "popest_places.csv")
    get(SOURCES["cbp"]["url"], "cbp_county.zip")

    # Earthquakes: one request per year keeps each under the 20k-row limit.
    for y in range(1990, 2026):
        get(SOURCES["earthquakes"]["url"], f"quakes_{y}.csv", params={
            "format": "csv", "starttime": f"{y}-01-01", "endtime": f"{y + 1}-01-01", "minmagnitude": 2.5,
            "minlatitude": 24, "maxlatitude": 50, "minlongitude": -125.5, "maxlongitude": -66})

    # Relief: read only the contiguous-US window of the global GeoTIFF.
    relief = RAW / "relief_conus.tif"
    if not relief.exists():
        import rasterio
        from rasterio.windows import from_bounds
        with rasterio.open("/vsicurl/" + SOURCES["relief"]["url"]) as src:
            win = from_bounds(-126, 23.5, -65.5, 50, src.transform)
            data = src.read(1, window=win)
            prof = src.profile.copy()
            prof.update(width=data.shape[1], height=data.shape[0], transform=src.window_transform(win), compress="deflate", tiled=False)
            prof.pop("blockxsize", None); prof.pop("blockysize", None)
            with rasterio.open(relief, "w", **prof) as dst:
                dst.write(data, 1)
        print(f"  ok  relief_conus.tif {data.shape}")

    (RAW / "manifest.json").write_text(json.dumps(sorted(p.name for p in RAW.iterdir()), indent=1))
    print("done")


if __name__ == "__main__":
    sys.exit(main())
