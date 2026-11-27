"""Turn the raw public datasets into the JSON the web map reads.

    python3 pipeline/build.py

Steps: county indicators -> hex grid (Albers, 25 km across flats) -> terrain from relief and
climate -> population/GDP spread onto hexes -> yields, resources, features -> metros with
districts -> advisor briefings.
"""

import gzip
import io
import json
import math
import re
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
import shapely
from pyproj import Transformer
from shapely.geometry import Point

from sources import SOURCES, STATE_FIPS

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw"
OUT = ROOT / "web" / "data"
OUT.mkdir(parents=True, exist_ok=True)
CRS = "EPSG:5070"  # CONUS Albers equal-area, metres
HEX_FLAT = 25_000.0  # distance between parallel sides
R = HEX_FLAT / math.sqrt(3)  # centre-to-corner
TO_LL = Transformer.from_crs(CRS, "EPSG:4326", always_xy=True)
TO_XY = Transformer.from_crs("EPSG:4326", CRS, always_xy=True)
STATES = set(STATE_FIPS)


def log(*a):
    print(*a, flush=True)


def num(x):
    try:
        v = float(x)
        return v if math.isfinite(v) else np.nan
    except (TypeError, ValueError):
        return np.nan


# ---------------------------------------------------------------- counties
def load_counties():
    g = gpd.read_file(f"zip://{RAW / 'county_shapes.zip'}")
    g = g[g.STATEFP.isin(STATES)].to_crs(CRS)
    g["fips"] = g.GEOID
    g = g[["fips", "NAME", "STUSPS", "STATE_NAME", "ALAND", "geometry"]].rename(columns={"NAME": "name", "STUSPS": "st", "STATE_NAME": "state"})
    g = g.set_index("fips", drop=False)
    g.index.name = None
    return g


def acs(table):
    d = pd.read_csv(RAW / f"acs_{table}.psv", sep="|", dtype=str)
    d["fips"] = d.GEO_ID.str[-5:]
    return d.set_index("fips")


def county_indicators(C):
    log("county indicators")
    df = pd.DataFrame(index=C.index)
    get = lambda t, col: acs(t)[f"{t.upper()}_E{col:03d}"].map(num)  # noqa: E731
    df["pop_acs"] = get("b01003", 1)
    df["med_income"] = get("b19013", 1)
    df["per_capita_income"] = get("b19301", 1)
    df["med_age"] = get("b01002", 1)
    edu_t = get("b15003", 1)
    df["degree_pct"] = 100 * (get("b15003", 22) + get("b15003", 23) + get("b15003", 24) + get("b15003", 25)) / edu_t
    df["grad_pct"] = 100 * (get("b15003", 23) + get("b15003", 24) + get("b15003", 25)) / edu_t
    df["poverty_pct"] = 100 * get("b17001", 2) / get("b17001", 1)
    df["home_value"] = get("b25077", 1)
    df["foreign_born_pct"] = 100 * get("b05002", 13) / get("b05002", 1)
    df["broadband_pct"] = 100 * get("b28002", 4) / get("b28002", 1)
    df["commute_min"] = get("b08013", 1) / get("b08303", 1)
    df["veteran_pct"] = 100 * get("b21001", 2) / get("b21001", 1)
    df["other_language_pct"] = 100 - 100 * get("c16001", 2) / get("c16001", 1)
    df["unemployment_pct"] = 100 * get("b23025", 5) / get("b23025", 3)
    df["owner_pct"] = 100 * get("b25003", 2) / get("b25003", 1)

    pe = pd.read_csv(RAW / "popest.csv", dtype=str, encoding="latin1")
    pe = pe[pe.SUMLEV == "050"]
    pe["fips"] = pe.STATE + pe.COUNTY
    pe = pe.set_index("fips")
    df["pop"] = pe.POPESTIMATE2024.map(num)
    df["pop_growth_pct"] = 100 * (pe.POPESTIMATE2024.map(num) / pe.ESTIMATESBASE2020.map(num) - 1)
    df["pop"] = df["pop"].fillna(df["pop_acs"])

    # BEA GDP by industry (thousands of dollars, latest year).
    z = zipfile.ZipFile(RAW / "bea_gdp.zip")
    name = [n for n in z.namelist() if "ALL_AREAS" in n][0]
    g = pd.read_csv(z.open(name), skipinitialspace=True, encoding="latin1", dtype=str)
    g["fips"] = g.GeoFIPS.str.strip().str.strip('"')
    g = g[g.fips.str.len() == 5]
    year = [c for c in g.columns if c.isdigit()][-1]
    g["v"] = g[year].map(num)
    piv = ct_fix(g.pivot_table(index="fips", columns="LineCode", values="v", aggfunc="first"))
    lines = {"gdp": "1", "gdp_ag": "3", "gdp_mining": "6", "gdp_utilities": "10", "gdp_construction": "11", "gdp_manufacturing": "12",
             "gdp_info": "45", "gdp_finance": "51", "gdp_prof": "60", "gdp_education": "69", "gdp_health": "70", "gdp_arts": "76",
             "gdp_hospitality": "79", "gdp_government": "83", "gdp_trade": "88", "gdp_transport": "89"}
    for k, code in lines.items():
        df[k] = piv.get(code, pd.Series(dtype=float)) * 1000
    df["gdp_year"] = int(year)
    # BEA combines some Virginia independent cities with their counties: give the combined value to each part by population.
    combos = [f for f in piv.index if f.startswith("51") and f[2:] >= "900"]
    for f in combos:
        names = g[g.fips == f].GeoName.iloc[0]
        parts = [c for c in C.index if c.startswith("51") and C.loc[c, "name"].replace(" city", "") in names]
        tot = df.loc[parts, "pop"].sum() if parts else 0
        for c in parts:
            if pd.isna(df.loc[c, "gdp"]) and tot:
                for k in lines:
                    df.loc[c, k] = piv.loc[f].get(lines[k], np.nan) * 1000 * df.loc[c, "pop"] / tot
    df["gdp_per_capita"] = df.gdp / df["pop"]

    z = zipfile.ZipFile(RAW / "bea_income.zip")
    inc = pd.read_csv(z.open([n for n in z.namelist() if "ALL_AREAS" in n][0]), skipinitialspace=True, encoding="latin1", dtype=str)
    inc["fips"] = inc.GeoFIPS.str.strip().str.strip('"')
    inc = inc[inc.LineCode.str.strip() == "1"].set_index("fips")
    df["personal_income"] = ct_fix(inc[[c for c in inc.columns if c.isdigit()][-1]].map(num) * 1000)

    # County Business Patterns establishments.
    cbp = pd.read_csv(zipfile.ZipFile(RAW / "cbp_county.zip").open("cbp22co.txt"), dtype=str)
    cbp["fips"] = cbp.fipstate + cbp.fipscty
    cbp["est"] = cbp.est.map(num)
    for code, key in {"8131//": "est_religious", "71----": "est_arts", "7121//": "est_museums", "622///": "est_hospitals",
                      "6113//": "est_colleges", "5417//": "est_rnd", "7211//": "est_hotels", "------": "est_total"}.items():
        df[key] = ct_fix(cbp[cbp.naics == code].set_index("fips").est)
    for k in ["est_religious", "est_arts", "est_museums", "est_hospitals", "est_colleges", "est_rnd", "est_hotels"]:
        df[k] = df[k].fillna(0)
    df["religious_per_10k"] = 1e4 * df.est_religious / df["pop"]

    # CDC PLACES (age-adjusted where available).
    h = pd.read_csv(RAW / "places_health.csv", dtype=str, usecols=["LocationID", "MeasureId", "DataValueTypeID", "Data_Value"])
    h = h[h.DataValueTypeID == "AgeAdjPrv"]
    h["v"] = h.Data_Value.map(num)
    hp = h.pivot_table(index="LocationID", columns="MeasureId", values="v", aggfunc="first")
    for m, k in {"OBESITY": "obesity_pct", "DIABETES": "diabetes_pct", "CSMOKING": "smoking_pct", "LPA": "inactive_pct",
                 "DEPRESSION": "depression_pct", "BINGE": "binge_pct", "CHD": "heart_disease_pct", "ACCESS2": "uninsured_pct",
                 "SLEEP": "short_sleep_pct", "MHLTH": "mental_distress_pct", "CHECKUP": "checkup_pct"}.items():
        df[k] = hp.get(m)
    bad = ["obesity_pct", "diabetes_pct", "smoking_pct", "inactive_pct", "heart_disease_pct", "mental_distress_pct"]
    z_ = sum((df[b] - df[b].mean()) / df[b].std() for b in bad) / len(bad)
    df["health_index"] = (50 - 15 * z_).clip(0, 100)

    # FEMA disaster declarations by county.
    f = pd.read_csv(RAW / "fema.csv", dtype=str, usecols=["disasterNumber", "declarationType", "incidentType", "fipsStateCode", "fipsCountyCode", "fyDeclared"])
    f = f[f.fipsCountyCode != "000"]
    f["fips"] = f.fipsStateCode.str.zfill(2) + f.fipsCountyCode.str.zfill(3)
    f = f.drop_duplicates(["fips", "disasterNumber"])
    df["fema_declarations"] = ct_fix(f.groupby("fips").size().astype(float), "max")
    df["fema_major"] = ct_fix(f[f.declarationType == "DR"].groupby("fips").size().astype(float), "max")
    top = f.groupby(["fips", "incidentType"]).size().reset_index(name="n").sort_values("n").drop_duplicates("fips", keep="last").set_index("fips")
    df["fema_top_type"] = top.incidentType
    for old, parts in CT_XWALK.items():
        if old in top.index:
            for new in parts:
                df.loc[new, "fema_top_type"] = top.loc[old, "incidentType"]
    df[["fema_declarations", "fema_major"]] = df[["fema_declarations", "fema_major"]].fillna(0)

    # NOAA nClimDiv: 1991-2020 normals.
    ncdc = ["01", "04", "05", "06", "08", "09", "10", "12", "13", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28",
            "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "44", "45", "46", "47", "48", "49", "50", "51",
            "53", "54", "55", "56"]  # NCDC state codes 01..48 in alphabetical order -> FIPS
    for src, key, agg in [("climate_temp", "temp_f", "mean"), ("climate_precip", "precip_in", "sum")]:
        path = [p for p in RAW.iterdir() if p.name.startswith(src)][0]
        vals = defaultdict(list)
        for line in open(path):
            st, co, yr = int(line[0:2]), line[2:5], int(line[7:11])
            if st > 48 or not 1991 <= yr <= 2020:
                continue
            months = [float(x) for x in line[11:].split()]
            if any(m < -90 for m in months):
                continue
            vals[ncdc[st - 1] + co].append(np.mean(months) if agg == "mean" else np.sum(months))
        df[key] = ct_fix(pd.Series({k: np.mean(v) for k, v in vals.items()}), "first")
    # DC has no climdiv county: borrow Arlington VA.
    for k in ["temp_f", "precip_in"]:
        df.loc["11001", k] = df.loc["51013", k]

    # NOAA Storm Events 2015-2024.
    cats = {"Tornado": "tornado", "Hail": "hail", "Flash Flood": "flood", "Flood": "flood", "Hurricane (Typhoon)": "hurricane",
            "Tropical Storm": "hurricane", "Wildfire": "wildfire", "Winter Storm": "winter", "Blizzard": "winter", "Heavy Snow": "winter",
            "Ice Storm": "winter", "Excessive Heat": "heat", "Heat": "heat", "Drought": "drought", "Thunderstorm Wind": "wind"}
    cnt = Counter()
    deaths = Counter()
    damage = Counter()
    tornado_pts = []
    for y in range(2015, 2025):
        s = pd.read_csv(RAW / f"storms_{y}.csv.gz", dtype=str, usecols=["STATE_FIPS", "CZ_TYPE", "CZ_FIPS", "EVENT_TYPE", "DEATHS_DIRECT",
                                                                       "DAMAGE_PROPERTY", "BEGIN_LAT", "BEGIN_LON", "TOR_F_SCALE"])
        s = s[s.CZ_TYPE == "C"]
        s["fips"] = s.STATE_FIPS.str.zfill(2) + s.CZ_FIPS.str.zfill(3)
        for row in s.itertuples():
            c = cats.get(row.EVENT_TYPE)
            if c:
                cnt[(row.fips, c)] += 1
            deaths[row.fips] += int(num(row.DEATHS_DIRECT) or 0) if not pd.isna(num(row.DEATHS_DIRECT)) else 0
            dmg = str(row.DAMAGE_PROPERTY or "")
            mult = {"K": 1e3, "M": 1e6, "B": 1e9}.get(dmg[-1:], 1)
            v = num(dmg[:-1] if dmg[-1:] in "KMB" else dmg)
            if not pd.isna(v):
                damage[row.fips] += v * mult
            if row.EVENT_TYPE == "Tornado" and not pd.isna(num(row.BEGIN_LAT)):
                tornado_pts.append((num(row.BEGIN_LON), num(row.BEGIN_LAT), (row.TOR_F_SCALE or "EF0")[-1]))
    for c in set(cats.values()):
        df[f"storm_{c}"] = ct_fix(pd.Series({f: n for (f, cc), n in cnt.items() if cc == c}, dtype=float))
        df[f"storm_{c}"] = df[f"storm_{c}"].fillna(0)
    df["storm_deaths"] = ct_fix(pd.Series(deaths, dtype=float)).reindex(df.index).fillna(0)
    df["storm_damage"] = ct_fix(pd.Series(damage, dtype=float)).reindex(df.index).fillna(0)

    # EIA coal production by county.
    s = open(RAW / "eia_coal.xls", encoding="utf-8", errors="replace").read()
    rows = [[re.sub("<[^>]+>", "", c) for c in re.findall(r"<Cell[^>]*>(.*?)</Cell>", r, re.S)] for r in re.findall(r"<Row[^>]*>(.*?)</Row>", s, re.S)]
    hdr = rows[3]
    coal = pd.DataFrame(rows[4:], columns=hdr[: len(rows[4])]) if rows else pd.DataFrame()
    coal = pd.DataFrame([r for r in rows[4:] if len(r) == len(hdr)], columns=hdr)
    coal["tons"] = coal["Production (short tons)"].map(num)
    name_to_fips = {(r.state.lower(), norm_county(r["name"])): f for f, r in C.iterrows()}
    coal["fips"] = [name_to_fips.get((st.lower(), norm_county(co))) for st, co in zip(coal["Mine State"], coal["Mine County"])]
    df["coal_tons"] = coal.groupby("fips").tons.sum()
    df["coal_tons"] = df.coal_tons.fillna(0)
    return df, tornado_pts


# Connecticut replaced its 8 counties with 9 planning regions in 2022. BEA, BLS, FEMA, NOAA and CBP
# still report the old counties; split each old county across the regions by approximate population share.
CT_XWALK = {
    "09001": {"09190": 0.64, "09120": 0.36}, "09003": {"09110": 0.93, "09130": 0.07}, "09005": {"09160": 0.62, "09140": 0.38},
    "09007": {"09130": 1.0}, "09009": {"09170": 0.66, "09140": 0.34}, "09011": {"09180": 0.94, "09130": 0.06},
    "09013": {"09110": 0.6, "09150": 0.4}, "09015": {"09150": 1.0},
}


def ct_fix(obj, how="sum"):
    """Add Connecticut planning-region rows to a fips-indexed Series/DataFrame built from old counties."""
    if not any(str(k) in CT_XWALK for k in obj.index):
        return obj
    acc = {}
    for old, parts in CT_XWALK.items():
        if old not in obj.index:
            continue
        v = obj.loc[old]
        for new, w in parts.items():
            if how == "sum":
                acc[new] = acc.get(new, 0) + v * w
            elif new not in acc or w > acc[new][1]:
                acc[new] = (v, w)
    if how != "sum":
        acc = {k: v[0] for k, v in acc.items()}
    if isinstance(obj, pd.Series):
        add = pd.Series(acc, dtype=float)
        return pd.concat([obj, add[~add.index.isin(obj.index)]])
    add = pd.DataFrame(acc).T
    return pd.concat([obj, add[~add.index.isin(obj.index)]])


def norm_county(n):
    n = n.lower().replace("saint ", "st. ").replace("st ", "st. ").replace(" county", "").replace(" parish", "")
    return re.sub(r"[^a-z.]", "", n)


# ---------------------------------------------------------------- QCEW industries
QCEW_4 = {
    "3361": "Motor vehicles", "3363": "Auto parts", "3364": "Aerospace", "3344": "Semiconductors", "3254": "Pharmaceuticals",
    "5132": "Software publishing", "5182": "Data processing and hosting", "5415": "Computer systems design", "5417": "Scientific R&D",
    "6113": "Colleges and universities", "4831": "Deep sea shipping", "4883": "Port services", "4811": "Airlines", "5121": "Film and video",
    "7132": "Casinos", "7211": "Hotels and resorts", "2111": "Oil and gas extraction", "2121": "Coal mining", "2122": "Metal ore mining",
    "1133": "Logging", "1141": "Fishing", "1121": "Cattle ranching", "1111": "Grain and oilseed farming", "1113": "Fruit and nut farming",
    "1123": "Poultry farming", "3121": "Beverages (beer and wine)", "5231": "Securities and investment", "5221": "Banking",
    "5241": "Insurance", "8131": "Religious organizations", "6221": "Hospitals", "3241": "Oil refining", "4931": "Warehousing",
    "3116": "Meatpacking", "3311": "Steel", "3251": "Chemicals", "7111": "Performing arts", "7112": "Pro sports", "7121": "Museums",
    "5191": "Publishing and news", "4821": "Railroads", "3366": "Shipbuilding", "3329": "Firearms and metal products", "3221": "Paper mills",
    "3211": "Sawmills", "5112": "Software publishing (old)", "4862": "Gas pipelines", "2211": "Power generation",
}
QCEW_SECTORS = {"11": "Agriculture", "21": "Mining", "22": "Utilities", "23": "Construction", "31-33": "Manufacturing", "42": "Wholesale",
                "44-45": "Retail", "48-49": "Transportation", "51": "Information", "52": "Finance", "53": "Real estate", "54": "Professional services",
                "55": "Management", "56": "Administrative", "61": "Education", "62": "Health care", "71": "Arts and recreation",
                "72": "Hotels and food", "81": "Other services"}


def load_qcew():
    cache = RAW / "qcew_slim.csv"
    if not cache.exists():
        log("qcew: streaming 530 MB file")
        keep = []
        z = zipfile.ZipFile(RAW / "qcew.zip")
        it = pd.read_csv(z.open(z.namelist()[0]), dtype=str, chunksize=500_000,
                         usecols=["area_fips", "own_code", "industry_code", "agglvl_code", "annual_avg_emplvl", "annual_avg_estabs", "avg_annual_pay"])
        for ch in it:
            ch = ch[ch.area_fips.str.match(r"^\d{5}$") & ~ch.area_fips.str.endswith("000")]
            m = ((ch.agglvl_code == "70") & (ch.own_code == "0")) | ((ch.agglvl_code == "71")) | \
                ((ch.agglvl_code == "74") & (ch.own_code == "5")) | ((ch.agglvl_code == "76") & (ch.own_code == "5") & ch.industry_code.isin(QCEW_4))
            keep.append(ch[m])
        pd.concat(keep).to_csv(cache, index=False)
    q = pd.read_csv(cache, dtype=str)
    for c in ["annual_avg_emplvl", "annual_avg_estabs", "avg_annual_pay"]:
        q[c] = q[c].map(num)
    return q


# ---------------------------------------------------------------- hex grid
def make_grid(C):
    log("hex grid")
    minx, miny, maxx, maxy = C.total_bounds
    dx, dy = HEX_FLAT, 1.5 * R
    cols = int((maxx - minx) / dx) + 3
    rows = int((maxy - miny) / dy) + 3
    x0, y1 = minx - dx, maxy + dy  # row 0 at the top (north)
    cc, rr = np.meshgrid(np.arange(cols), np.arange(rows))
    cx = x0 + dx * (cc + 0.5 * (rr % 2))
    cy = y1 - dy * rr
    pts = gpd.GeoDataFrame({"col": cc.ravel(), "row": rr.ravel()}, geometry=gpd.points_from_xy(cx.ravel(), cy.ravel()), crs=CRS)
    j = gpd.sjoin(pts, C[["fips", "geometry"]], how="left", predicate="within")
    j = j[~j.index.duplicated()]
    pts["fips"] = j.fips
    # Fill coastal/gap hexes whose centre misses land but the hexagon is mostly land.
    land_union = shapely.union_all(C.geometry.buffer(0).values)
    miss = pts[pts.fips.isna()]
    near = miss[miss.distance(land_union) < R * 0.55]
    if len(near):
        hexes = gpd.GeoSeries([hexagon(p.x, p.y) for p in near.geometry], index=near.index, crs=CRS)
        inter = hexes.intersection(land_union).area / hexes.area
        good = inter[inter > 0.45].index
        if len(good):
            nj = gpd.sjoin_nearest(gpd.GeoDataFrame(geometry=near.loc[good].geometry, crs=CRS), C[["fips", "geometry"]], how="left")
            nj = nj[~nj.index.duplicated()]
            pts.loc[good, "fips"] = nj.fips
    pts["x"], pts["y"] = pts.geometry.x, pts.geometry.y
    lon, lat = TO_LL.transform(pts.x.values, pts.y.values)
    pts["lon"], pts["lat"] = lon, lat
    meta = dict(cols=cols, rows=rows, x0=x0, y1=y1, dx=dx, dy=dy, R=R)
    return pts, meta


def hexagon(x, y, r=R):
    return shapely.Polygon([(x + r * math.cos(math.radians(60 * i - 30)), y + r * math.sin(math.radians(60 * i - 30))) for i in range(6)])


def neighbors(i, cols, rows):
    c, r = i % cols, i // cols
    d = [(1, 0), (1, -1), (0, -1), (-1, 0), (0, 1), (1, 1)] if r % 2 else [(1, 0), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1)]
    out = []
    for a, b in d:
        cc, rr = c + a, r + b
        if 0 <= cc < cols and 0 <= rr < rows:
            out.append(rr * cols + cc)
    return out


def sample_relief(H):
    log("relief")
    src = rasterio.open(RAW / "relief_conus.tif")
    arr = src.read(1).astype(np.float32)
    inv = ~src.transform
    offs = [(0, 0)] + [(R * 0.5 * math.cos(math.radians(a)), R * 0.5 * math.sin(math.radians(a))) for a in range(0, 360, 60)] + \
           [(R * 0.85 * math.cos(math.radians(a + 30)), R * 0.85 * math.sin(math.radians(a + 30))) for a in range(0, 360, 60)]
    samples = []
    for ox, oy in offs:
        lon, lat = TO_LL.transform(H.x.values + ox, H.y.values + oy)
        col, row = inv * (np.array(lon), np.array(lat))
        col = np.clip(col.astype(int), 0, arr.shape[1] - 1)
        row = np.clip(row.astype(int), 0, arr.shape[0] - 1)
        samples.append(arr[row, col])
    S = np.vstack(samples)
    H["elev"] = S.mean(axis=0)
    H["elev_max"] = S.max(axis=0)
    H["rugged"] = S.std(axis=0)


# ---------------------------------------------------------------- main build
def main():
    C = load_counties()
    cdf, tornado_pts = county_indicators(C)
    H, meta = make_grid(C)
    cols, rows = meta["cols"], meta["rows"]
    N = len(H)
    sample_relief(H)
    land = H.fips.notna().values

    # Lakes (Natural Earth) to separate lakes from ocean.
    lakes = gpd.read_file(RAW / "lakes.geojson").to_crs(CRS)
    lakes = lakes[lakes.geometry.intersects(shapely.box(*C.total_bounds))]
    lk = gpd.sjoin(H[["geometry"]], lakes[["geometry"]], how="left", predicate="within")
    lk = lk[~lk.index.duplicated()]
    is_lake = lk.index_right.notna().values & ~land

    # Water depth class: coast = water next to land.
    terr = np.empty(N, dtype=object)
    for i in range(N):
        if land[i]:
            continue
        terr[i] = "lake" if is_lake[i] else ("coast" if any(land[n] for n in neighbors(i, cols, rows)) else "ocean")
    # Drop ocean hexes far from land (keep two rings) to save space.
    ring = land.copy()
    for _ in range(3):
        nr = ring.copy()
        for i in np.where(ring)[0]:
            for n in neighbors(i, cols, rows):
                nr[n] = True
        ring = nr
    keep = ring

    # Climate per hex from its county (water hexes borrow the nearest land hex later).
    fips = H.fips.values
    temp = np.array([cdf.temp_f.get(f, np.nan) if isinstance(f, str) else np.nan for f in fips])
    prec = np.array([cdf.precip_in.get(f, np.nan) if isinstance(f, str) else np.nan for f in fips])
    rng = np.random.default_rng(7)
    noise = rng.random(N)
    elev, rug, emax = H.elev.values, H.rugged.values, H.elev_max.values
    lat = H.lat.values
    feature = np.array([""] * N, dtype=object)
    for i in np.where(land)[0]:
        e, rg, p, t = elev[i], rug[i], prec[i], temp[i]
        if np.isnan(p):
            p, t = 30, 55
        if (rg > 330 and e > 1200) or rg > 520 or (emax[i] > 3300 and rg > 220):
            terr[i] = "mountains"
            continue
        hills = rg > 140 or (e > 1500 and rg > 90)
        if p < 13:
            base = "desert"
        elif p < 20:
            base = "plains"
        elif p < 34 or (t > 50 and p < 40 and lat[i] < 37 and H.lon.values[i] < -94):
            base = "grassland" if noise[i] > 0.35 or p > 26 else "plains"
        else:
            base = "grassland"
        if p >= 34 and (noise[i] < 0.55 + min(0.35, (p - 34) / 40)):
            feature[i] = "forest"
        if t < 44 and p > 24 and noise[i] < 0.75:
            feature[i] = "forest"
        if lon_of(H, i) < -121.3 and lat[i] > 40 and p > 30:
            feature[i] = "forest"
        if e < 8 and p > 52 and t > 64 and noise[i] < 0.6:
            feature[i] = "marsh"
        if t > 72 and noise[i] < 0.45:
            feature[i] = "marsh"
        if base == "desert" and feature[i] == "forest":
            feature[i] = ""
        terr[i] = "hills" if hills else base
        if t < 40 and e > 2500:
            terr[i] = "tundra"
    # Snow caps.
    for i in np.where(land)[0]:
        if terr[i] == "mountains" and emax[i] > 3600:
            feature[i] = "snow"

    # Rivers (Natural Earth centerlines, major ones only).
    rv = gpd.read_file(RAW / "rivers.geojson")
    rv = rv[(rv.featurecla.str.contains("River")) & (rv.scalerank <= 7)].to_crs(CRS)
    rv = rv[rv.geometry.intersects(shapely.box(*C.total_bounds))]
    rv = rv.clip(shapely.union_all(C.geometry.values).buffer(20000))
    river = np.zeros(N, dtype=bool)
    river_lines = []
    tree = shapely.STRtree(H.geometry.values)
    for geom, name, rank in zip(rv.geometry, rv.name.fillna(""), rv.scalerank):
        for line in getattr(geom, "geoms", [geom]):
            if line.length < 15000:
                continue
            pts = [line.interpolate(d) for d in np.arange(0, line.length, 4000)]
            for p in pts:
                idx = tree.query_nearest(p)[0]
                if land[idx]:
                    river[idx] = True
            simp = line.simplify(2500)
            river_lines.append({"n": name, "r": int(rank), "c": [[round(x / 1000, 1), round(y / 1000, 1)] for x, y in simp.coords]})

    # Spread population: places with their land area, remainder evenly over county land.
    log("population")
    gz = pd.read_csv(zipfile.ZipFile(RAW / "places.zip").open(zipfile.ZipFile(RAW / "places.zip").namelist()[0]), sep="\t", dtype=str)
    gz.columns = [c.strip() for c in gz.columns]
    pp = pd.read_csv(RAW / "popest_places.csv", dtype=str, encoding="latin1")
    pp = pp[pp.SUMLEV == "162"]
    pp["GEOID"] = pp.STATE + pp.PLACE
    pl = gz.merge(pp[["GEOID", "POPESTIMATE2024", "NAME"]], on="GEOID", how="inner", suffixes=("", "_pe"))
    pl["pop"] = pl.POPESTIMATE2024.map(num)
    pl = pl[pl.GEOID.str[:2].isin(STATES) & (pl["pop"] > 0)]
    pl["lat"], pl["lon"] = pl.INTPTLAT.map(num), pl.INTPTLONG.map(num)
    px, py = TO_XY.transform(pl.lon.values, pl.lat.values)
    pl["x"], pl["y"] = px, py
    pl["aland"] = pl.ALAND.map(num)
    pop = np.zeros(N)
    land_idx = np.where(land)[0]
    hex_by_county = defaultdict(list)
    for i in land_idx:
        hex_by_county[fips[i]].append(i)
    centers = np.column_stack([H.x.values, H.y.values])
    placed_by_county = defaultdict(float)
    ptree = shapely.STRtree(H.geometry.values)
    for row in pl.itertuples():
        idx = ptree.query_nearest(Point(row.x, row.y))[0]
        if not land[idx]:
            continue
        rad = math.sqrt(row.aland / math.pi)
        if rad > R * 0.8:
            d = np.hypot(centers[:, 0] - row.x, centers[:, 1] - row.y)
            cand = np.where((d < rad) & land)[0]
            if len(cand) > 1:
                w = 1 / (1 + d[cand] / R)
                pop[cand] += row.pop * w / w.sum()
                for c in cand:
                    placed_by_county[fips[c]] += row.pop * (1 / (1 + d[c] / R)) / w.sum()
                continue
        pop[idx] += row.pop
        placed_by_county[fips[idx]] += row.pop
    for f, idxs in hex_by_county.items():
        rem = max(0.0, cdf["pop"].get(f, 0) - placed_by_county.get(f, 0))
        pop[idxs] += rem / len(idxs)
    # Rescale each county so hex totals match the county estimate exactly.
    for f, idxs in hex_by_county.items():
        s = pop[idxs].sum()
        if s > 0:
            pop[idxs] *= cdf["pop"].get(f, 0) / s

    # Counties too small to own a hex centre (mostly Virginia independent cities) join their nearest land hex.
    orphans = {}
    for f in C.index:
        if f not in hex_by_county:
            idx = ptree.query_nearest(C.loc[f, "geometry"].representative_point())[0]
            if not land[idx]:
                d = np.hypot(centers[:, 0] - centers[idx, 0], centers[:, 1] - centers[idx, 1])
                d[~land] = np.inf
                idx = int(np.argmin(d))
            orphans[f] = int(idx)
            pop[idx] += cdf["pop"].get(f, 0)

    # Spread county money/establishments onto hexes.
    log("yields")
    share_pop = np.zeros(N)
    share_rural = np.zeros(N)
    for f, idxs in hex_by_county.items():
        idxs = np.array(idxs)
        p = pop[idxs]
        share_pop[idxs] = (p + 1) / (p + 1).sum()
        dens = p / 541.0
        tw = np.array([0.15 if terr[i] in ("mountains", "desert", "tundra") else 1.0 for i in idxs]) / (1 + dens / 150)
        share_rural[idxs] = tw / tw.sum()

    def spread(col, share):
        v = np.zeros(N)
        for f, idxs in hex_by_county.items():
            val = cdf[col].get(f, np.nan)
            if not pd.isna(val):
                v[idxs] = val * share[idxs]
        for f, i in orphans.items():
            val = cdf[col].get(f, np.nan)
            if not pd.isna(val):
                v[i] += val
        return v

    gdp = spread("gdp", share_pop)
    food_d = spread("gdp_ag", share_rural)
    prod_d = spread("gdp_manufacturing", share_pop) + spread("gdp_mining", share_rural) + spread("gdp_construction", share_pop) + spread("gdp_utilities", share_pop)
    sci_d = spread("est_colleges", share_pop) * 40 + spread("est_rnd", share_pop) * 10 + spread("gdp_prof", share_pop) / 2e6
    cul_d = spread("est_arts", share_pop) * 3 + spread("est_museums", share_pop) * 15 + spread("gdp_arts", share_pop) / 1e6
    faith_d = spread("est_religious", share_pop)

    def yld(v, k, top=8):
        return np.clip(np.round(np.log1p(np.maximum(v, 0) / k) * 1.6), 0, top).astype(int)

    food = yld(food_d, 4e6)
    for i in land_idx:  # terrain base food
        food[i] = max(food[i], {"grassland": 2, "plains": 1, "desert": 0, "hills": 1, "tundra": 0, "mountains": 0}.get(terr[i], 1) + (1 if river[i] and terr[i] == "desert" else 0))
    prod = yld(prod_d, 1.5e7)
    for i in land_idx:
        prod[i] = max(prod[i], {"hills": 2, "mountains": 1}.get(terr[i], 0) + (1 if feature[i] == "forest" else 0))
    gold = yld(gdp, 2.5e7, 12)
    sci = yld(sci_d, 30)
    cul = yld(cul_d, 20)
    faith = yld(faith_d, 3)
    for i in np.where(~land)[0]:
        food[i] = 1 if terr[i] == "ocean" else 2
        gold[i] = 0

    # Earthquakes.
    log("hazards and features")
    q = pd.concat([pd.read_csv(p, usecols=["latitude", "longitude", "mag"]) for p in sorted(RAW.glob("quakes_*.csv"))])
    qx, qy = TO_XY.transform(q.longitude.values, q.latitude.values)
    quake_n = np.zeros(N)
    quake_max = np.zeros(N)
    qi = ptree.query_nearest([Point(a, b) for a, b in zip(qx, qy)])[1]
    for k, m in zip(qi, q.mag.values):
        quake_n[k] += 1
        quake_max[k] = max(quake_max[k], m)
    tx, ty = TO_XY.transform([p[0] for p in tornado_pts], [p[1] for p in tornado_pts])
    tor_n = np.zeros(N)
    if len(tx):
        ti = ptree.query_nearest([Point(a, b) for a, b in zip(tx, ty)])[1]
        for k in ti:
            tor_n[k] += 1

    # Power plants (EIA-860), capacity by plant and main fuel.
    z = zipfile.ZipFile(RAW / "eia860.zip")
    plant = pd.read_excel(z.open([n for n in z.namelist() if n.startswith("2___Plant")][0]), header=1)
    gen = pd.read_excel(z.open([n for n in z.namelist() if n.startswith("3_1_Generator")][0]), header=1, sheet_name=0)
    gen = gen[gen.Status == "OP"]
    fuel_of = {"BIT": "coal", "SUB": "coal", "LIG": "coal", "RC": "coal", "WC": "coal", "ANT": "coal", "NG": "gas", "NUC": "nuclear",
               "WAT": "hydro", "WND": "wind", "SUN": "solar", "GEO": "geothermal", "MWH": "battery", "DFO": "oil", "RFO": "oil",
               "WDS": "biomass", "OBG": "biomass", "LFG": "biomass", "BLQ": "biomass"}
    gen["fuel"] = gen["Energy Source 1"].map(fuel_of).fillna("other")
    gen["mw"] = gen["Nameplate Capacity (MW)"].map(num)
    by = gen.groupby(["Plant Code", "fuel"]).mw.sum().reset_index().sort_values("mw").drop_duplicates("Plant Code", keep="last")
    tot = gen.groupby("Plant Code").mw.sum()
    plants = plant.merge(by, on="Plant Code")
    plants["mw_total"] = plants["Plant Code"].map(tot)
    plants = plants[plants.State.isin(set(C.st)) & plants.Latitude.notna()]
    ppx, ppy = TO_XY.transform(plants.Longitude.values.astype(float), plants.Latitude.values.astype(float))
    plants["x"], plants["y"] = ppx, ppy
    power_mw = np.zeros(N)
    power_fuel = np.array([""] * N, dtype=object)
    best_mw = np.zeros(N)
    pidx = ptree.query_nearest([Point(a, b) for a, b in zip(ppx, ppy)])[1]
    for k, mw, fu in zip(pidx, plants.mw_total.values, plants.fuel.values):
        power_mw[k] += mw
        if mw > best_mw[k]:
            best_mw[k], power_fuel[k] = mw, fu
    plant_list = [{"n": r["Plant Name"], "x": round(r.x / 1000, 1), "y": round(r.y / 1000, 1), "mw": round(r.mw_total), "f": r.fuel, "st": r.State}
                  for _, r in plants[plants.mw_total >= 100].iterrows()]

    # Military installations and National Park Service land (Census TIGER).
    mil = gpd.read_file(f"zip://{RAW / 'military.zip'}").to_crs(CRS)
    mil = mil[mil.geometry.intersects(shapely.box(*C.total_bounds))]
    mil["area_km2"] = mil.geometry.area / 1e6
    base_hex = np.array([""] * N, dtype=object)
    mtree = gpd.sjoin(H[["geometry"]], mil[["FULLNAME", "geometry"]], how="inner", predicate="within")
    for i, nm in zip(mtree.index, mtree.FULLNAME):
        base_hex[i] = nm or "Military installation"
    bases = []
    for _, r in mil[mil.area_km2 > 15].iterrows():
        c = r.geometry.representative_point()
        idx = ptree.query_nearest(c)[0]
        if not base_hex[idx]:
            base_hex[idx] = r.FULLNAME or "Military installation"
        bases.append({"n": r.FULLNAME, "x": round(c.x / 1000, 1), "y": round(c.y / 1000, 1), "km2": round(r.area_km2)})
    parks = []
    park_hex = np.array([""] * N, dtype=object)
    nps_frames = []
    for p in sorted(RAW.glob("landmarks_*.zip")):
        g = gpd.read_file(f"zip://{p}")
        g = g[g.MTFCC == "K2181"]
        if len(g):
            nps_frames.append(g)
    nps = pd.concat(nps_frames).to_crs(CRS)
    nps["area_km2"] = nps.geometry.area / 1e6
    nps = nps.dissolve(by="FULLNAME", as_index=False, aggfunc={"area_km2": "sum"})
    nps["area_km2"] = nps.geometry.area / 1e6
    pj = gpd.sjoin(H[["geometry"]], nps[["FULLNAME", "geometry"]], how="inner", predicate="within")
    for i, nm in zip(pj.index, pj.FULLNAME):
        park_hex[i] = nm
    for _, r in nps[nps.area_km2 > 2].iterrows():
        c = r.geometry.representative_point()
        idx = ptree.query_nearest(c)[0]
        if not park_hex[idx] and r.area_km2 > 40:
            park_hex[idx] = r.FULLNAME
        parks.append({"n": r.FULLNAME, "x": round(c.x / 1000, 1), "y": round(c.y / 1000, 1), "km2": round(r.area_km2, 1),
                      "np": bool(re.search(r"Natl (Park|Pk)\b|National Park\b", r.FULLNAME or ""))})
    cul = cul + (park_hex != "").astype(int) * 2

    # Resources (Civ-style bonus icons) from QCEW location quotients and EIA/USGS data.
    log("industries")
    Q = load_qcew()
    qc = Q[(Q.agglvl_code == "76")]
    emp4 = ct_fix(qc.pivot_table(index="area_fips", columns="industry_code", values="annual_avg_emplvl", aggfunc="sum").fillna(0))
    tot_emp = ct_fix(Q[(Q.agglvl_code == "70")].set_index("area_fips").annual_avg_emplvl)
    real = [f for f in emp4.index if f not in {n for p in CT_XWALK.values() for n in p}]
    nat = emp4.loc[real].sum() / tot_emp.reindex(real).sum()
    lq4 = emp4.div(tot_emp.reindex(emp4.index), axis=0).div(nat, axis=1)
    sec = ct_fix(Q[(Q.agglvl_code == "74")].pivot_table(index="area_fips", columns="industry_code", values="annual_avg_emplvl", aggfunc="sum").fillna(0))
    gov = ct_fix(Q[(Q.agglvl_code == "71")].pivot_table(index="area_fips", columns="own_code", values="annual_avg_emplvl", aggfunc="sum").fillna(0))
    cdf["jobs"] = tot_emp
    cdf["federal_jobs"] = gov.get("1")
    cdf["avg_pay"] = ct_fix(Q[(Q.agglvl_code == "70")].set_index("area_fips").avg_annual_pay, "first")

    res_rules = [("oil", ["2111"], 4), ("coal", ["2121"], 4), ("gold", ["2122"], 5), ("timber", ["1133", "3211"], 4), ("fish", ["1141"], 6),
                 ("cattle", ["1121"], 4), ("wheat", ["1111"], 3.5), ("fruit", ["1113"], 4), ("wine", ["3121"], 4), ("poultry", ["1123", "3116"], 5)]
    resource = np.array([""] * N, dtype=object)
    county_res = {}
    for f in C.index:
        best, bv = "", 0
        if f in lq4.index:
            for name, codes, thr in res_rules:
                v = max(lq4.loc[f].get(c, 0) for c in codes)
                e = max(emp4.loc[f].get(c, 0) for c in codes)
                if v > thr and e >= 40 and v / thr > bv:
                    best, bv = name, v / thr
        if cdf.coal_tons.get(f, 0) > 2e6:
            best = "coal"
        county_res[f] = best
    for f, idxs in hex_by_county.items():
        r = county_res.get(f)
        if not r:
            continue
        cands = [i for i in idxs if terr[i] != "mountains" and pop[i] < 50000]
        if r == "fish":
            cands = [i for i in idxs if any(not land[n] for n in neighbors(i, cols, rows))]
        rng2 = np.random.default_rng(int(f))
        for i in rng2.permutation(cands)[: max(1, len(cands) // 6)]:
            resource[i] = r

    # ---------------------------------------------------------------- metros ("cities")
    log("cities")
    cb = gpd.read_file(f"zip://{RAW / 'cbsa_shapes.zip'}").to_crs(CRS)
    cbsa_counties = gpd.sjoin(gpd.GeoDataFrame(geometry=C.geometry.representative_point(), index=C.index, crs=CRS), cb[["GEOID", "NAME", "LSAD", "geometry"]],
                              how="inner", predicate="within")
    county_cbsa = cbsa_counties.GEOID.to_dict()
    for f, i in orphans.items():
        hex_by_county.setdefault(f, [])
    cities = []
    for cid, grp in cbsa_counties.groupby("GEOID"):
        cf = list(grp.index)
        cp = cdf.loc[cf, "pop"].sum()
        cities.append((cid, grp.NAME.iloc[0], grp.LSAD.iloc[0], cf, cp))
    cities.sort(key=lambda c: -c[4])
    cities = cities[:524]
    pj_ = gpd.sjoin(gpd.GeoDataFrame(pl[["GEOID"]], geometry=gpd.points_from_xy(pl.x, pl.y), crs=CRS), C[["fips", "geometry"]], how="left", predicate="within")
    pj_ = pj_[~pj_.index.duplicated()]
    pl["county"] = pj_.fips
    miss = pl.county.isna()
    if miss.any():
        nn = gpd.sjoin_nearest(gpd.GeoDataFrame(geometry=gpd.points_from_xy(pl[miss].x, pl[miss].y), index=pl[miss].index, crs=CRS),
                               C[["fips", "geometry"]], how="left", max_distance=60000)
        nn = nn[~nn.index.duplicated()]
        pl.loc[miss, "county"] = nn.fips
    city_out = []
    hex_city = np.full(N, -1)
    realsec = [f for f in sec.index if f not in {n for p in CT_XWALK.values() for n in p}]
    natsec = sec.loc[realsec].sum() / tot_emp.reindex(realsec).sum()
    nat_fed = gov.get("1", pd.Series(dtype=float)).reindex(realsec).sum() / tot_emp.reindex(realsec).sum()
    nat_state = gov.get("2", pd.Series(dtype=float)).reindex(realsec).sum() / tot_emp.reindex(realsec).sum()
    for k, (cid, name, lsad, cf, cp) in enumerate(cities):
        # Centre: the largest place inside the metro.
        cpl = pl[pl.county.isin(cf)]
        if len(cpl):
            top = cpl.sort_values("pop").iloc[-1]
            cx_, cy_ = top.x, top.y
            principal = clean_place(top["NAME"])
        else:
            cen = C.loc[cf].geometry.union_all().representative_point()
            cx_, cy_, principal = cen.x, cen.y, name.split(",")[0].split("-")[0]
        ci = ptree.query_nearest(Point(cx_, cy_))[0]
        for f in cf:
            for i in hex_by_county.get(f, []):
                hex_city[i] = k
        e4 = emp4.reindex([f for f in cf if f in emp4.index]).sum()
        te = tot_emp.reindex(cf).sum()
        lq = (e4 / te) / nat if te else e4 * 0
        es = sec.reindex([f for f in cf if f in sec.index]).sum()
        lqs = (es / te) / natsec if te else es * 0
        gdp_c = cdf.loc[cf, "gdp"].sum()
        mil_here = [b["n"] for b in bases if hex_city_of(ptree, b, k, hex_city)]
        fed = gov.get("1", pd.Series(dtype=float)).reindex(cf).sum()
        stg = gov.get("2", pd.Series(dtype=float)).reindex(cf).sum()
        fed_lq = max((fed / te) / nat_fed, (stg / te) / nat_state) if te else 0
        districts = pick_districts(lq, lqs, e4, es, cdf.loc[cf], len(mil_here) > 0, power_mw[[i for f in cf for i in hex_by_county.get(f, [])]].sum(), fed_lq)
        title = pick_title(lq, e4)
        wsum = lambda col: float(np.nansum(cdf.loc[cf, col] * cdf.loc[cf, "pop"]) / max(1, cp))  # noqa: E731
        city_out.append({
            "id": cid, "name": principal, "metro": name, "kind": "metro" if lsad in ("M1", "Metropolitan Statistical Area") else "micro", "hex": int(ci),
            "x": round(cx_ / 1000, 1), "y": round(cy_ / 1000, 1), "pop": int(cp), "gdp": round(gdp_c), "counties": cf,
            "districts": districts, "title": title,
            "industries": [[QCEW_4[i], round(float(lq[i]), 2), int(e4[i])] for i in lq.sort_values(ascending=False).index[:8] if e4[i] >= 200 and lq[i] > 0.5],
            "sectors": [[QCEW_SECTORS.get(s, s), round(float(lqs[s]), 2), int(es[s])] for s in lqs.sort_values(ascending=False).index[:6] if s in QCEW_SECTORS],
            "jobs": int(te or 0), "income": round(wsum("med_income")), "degree_pct": round(wsum("degree_pct"), 1),
            "growth_pct": round(wsum("pop_growth_pct"), 2), "health": round(wsum("health_index"), 1), "home_value": round(wsum("home_value")),
            "bases": mil_here[:5], "airport": None,
            "y_food": int(food[[i for f in cf for i in hex_by_county.get(f, [])]].sum()),
            "y_prod": int(prod[[i for f in cf for i in hex_by_county.get(f, [])]].sum()),
            "y_gold": int(gold[[i for f in cf for i in hex_by_county.get(f, [])]].sum()),
            "y_sci": int(sci[[i for f in cf for i in hex_by_county.get(f, [])]].sum()),
            "y_cul": int(cul[[i for f in cf for i in hex_by_county.get(f, [])]].sum()),
            "y_faith": int(faith[[i for f in cf for i in hex_by_county.get(f, [])]].sum()),
        })

    # Airports (FAA enplanements) matched to places by city and state.
    ap = pd.read_excel(RAW / "airports.xlsx")
    ap = ap[ap.ST.isin(set(C.st))]
    plc = pl.assign(base=pl.NAME.str.replace(r" (city|town|village|borough|CDP)$", "", regex=True).str.lower())
    key = {(r.USPS, r.base): (r.x, r.y) for r in plc.itertuples()}
    airports = []
    for r in ap.itertuples():
        city = str(r.City).split("/")[0].split(",")[0].strip().lower()
        xy = key.get((r.ST, city))
        if not xy:
            continue
        enp = int(num(getattr(r, "_9")) or 0)
        airports.append({"code": r.Locid, "n": r._6, "city": r.City, "st": r.ST, "x": round(xy[0] / 1000, 1), "y": round(xy[1] / 1000, 1), "pax": enp, "hub": r.Hub})
    for c in city_out:
        near = [a for a in airports if math.hypot(a["x"] - c["x"], a["y"] - c["y"]) < 60]
        if near:
            c["airport"] = max(near, key=lambda a: a["pax"])["code"]
            c["pax"] = sum(a["pax"] for a in near)

    # ---------------------------------------------------------------- write
    log("write")
    idx = np.where(keep)[0]
    local_of = {int(g): n for n, g in enumerate(idx)}
    for c in city_out:
        c["hex"] = local_of[c["hex"]]
    tcode = ["ocean", "coast", "lake", "grassland", "plains", "desert", "hills", "mountains", "tundra"]
    fcode = ["", "forest", "marsh", "snow"]
    rcode = ["", "oil", "coal", "gold", "timber", "fish", "cattle", "wheat", "fruit", "wine", "poultry"]
    pcode = ["", "coal", "gas", "nuclear", "hydro", "wind", "solar", "geothermal", "battery", "oil", "biomass", "other"]
    county_list = list(C.index)
    cpos = {f: k for k, f in enumerate(county_list)}
    hexes = {
        "i": idx.tolist(),
        "t": [tcode.index(terr[i]) for i in idx],
        "f": [fcode.index(feature[i]) for i in idx],
        "rv": [int(river[i]) for i in idx],
        "c": [cpos.get(fips[i], -1) if isinstance(fips[i], str) else -1 for i in idx],
        "e": [int(round(elev[i])) for i in idx],
        "pop": [int(round(pop[i])) for i in idx],
        "food": food[idx].tolist(), "prod": prod[idx].tolist(), "gold": gold[idx].tolist(),
        "sci": sci[idx].tolist(), "cul": cul[idx].tolist(), "faith": faith[idx].tolist(),
        "res": [rcode.index(resource[i]) if resource[i] in rcode else 0 for i in idx],
        "pw": [int(round(power_mw[i])) for i in idx], "pf": [pcode.index(power_fuel[i]) if power_fuel[i] in pcode else 11 for i in idx],
        "qk": [int(quake_n[i]) for i in idx], "qm": [round(float(quake_max[i]), 1) for i in idx],
        "tor": [int(tor_n[i]) for i in idx],
        "city": [int(hex_city[i]) for i in idx],
        "mil": [int(bool(base_hex[i])) for i in idx], "park": [int(bool(park_hex[i])) for i in idx],
    }
    meta.update(tcode=tcode, fcode=fcode, rcode=rcode, pcode=pcode, hex_km=HEX_FLAT / 1000, land_hexes=int(land.sum()),
                gdp_year=int(cdf.gdp_year.iloc[0]), us_pop=int(cdf["pop"].sum()), us_gdp=float(cdf.gdp.sum()))
    keep_cols = [c for c in cdf.columns if c not in ("gdp_year", "pop_acs")]
    counties = {"fips": county_list, "name": [C.loc[f, "name"] for f in county_list], "st": [C.loc[f, "st"] for f in county_list],
                "metro": [county_cbsa.get(f) for f in county_list]}
    for c in keep_cols:
        vals = cdf[c].reindex(county_list)
        counties[c] = [None if (isinstance(v, float) and not math.isfinite(v)) or v is None or (not isinstance(v, str) and pd.isna(v))
                       else (v if isinstance(v, str) else (round(float(v), 2) if abs(float(v)) < 1e5 else int(round(float(v))))) for v in vals]
    counties["resource"] = [county_res.get(f, "") for f in county_list]
    # State borders, simplified.
    st = gpd.read_file(f"zip://{RAW / 'state_shapes.zip'}")
    st = st[st.STATEFP.isin(STATES)].to_crs(CRS)
    borders = []
    for g in st.geometry.boundary:
        for line in getattr(g, "geoms", [g]):
            s = line.simplify(3000)
            borders.append([[round(x / 1000, 1), round(y / 1000, 1)] for x, y in s.coords])
    feats = {"plants": plant_list, "airports": airports, "bases": bases, "parks": [p for p in parks if p["km2"] > 5], "rivers": river_lines, "states": borders}
    advisors = build_advisors(cdf, C, city_out, plant_list, airports, bases, parks, meta)
    srcs = [{"key": k, **{kk: (vv if not isinstance(vv, list) else vv[0].rsplit("/", 1)[0] + "/") for kk, vv in v.items()}} for k, v in SOURCES.items()]

    def clean(o):
        if isinstance(o, dict):
            return {k: clean(v) for k, v in o.items()}
        if isinstance(o, (list, tuple)):
            return [clean(v) for v in o]
        if hasattr(o, "item"):
            o = o.item()
        if isinstance(o, float) and not math.isfinite(o):
            return None
        return o

    def dump(name, obj):
        obj = clean(obj)
        (OUT / name).write_text(json.dumps(obj, separators=(",", ":"), allow_nan=False, default=lambda o: o.item() if hasattr(o, "item") else str(o)))
        log(f"  {name}: {(OUT / name).stat().st_size // 1024} KB")

    dump("meta.json", meta)
    dump("hexes.json", hexes)
    dump("counties.json", counties)
    dump("cities.json", city_out)
    dump("features.json", feats)
    dump("advisors.json", advisors)
    dump("sources.json", srcs)
    log("done:", len(idx), "hexes,", int(land.sum()), "land,", len(city_out), "cities")


def clean_place(name):
    n = re.sub(r"\s*\(balance\)$", "", name)
    n = n.split("/")[0]
    n = re.sub(r" (city|town|village|borough|municipality|CDP|city and borough|urban county|metro(politan)? government.*|consolidated government.*|unified government.*)$", "", n)
    n = re.sub(r"-[A-Z][a-z]+ County$", "", n)
    return n.strip()


def lon_of(H, i):
    return H.lon.values[i]


def hex_city_of(ptree, b, k, hex_city):
    return hex_city[ptree.query_nearest(Point(b["x"] * 1000, b["y"] * 1000))[0]] == k


DISTRICTS = [
    ("Campus", ["5132", "5112", "5182", "5415", "5417", "6113", "3344"], None),
    ("Industrial Zone", ["3311", "3251", "3241", "3329", "3221", "3361", "3363"], "31-33"),
    ("Commercial Hub", ["5221", "5231", "5241"], "52"),
    ("Harbor", ["4831", "4883", "3366", "1141"], None),
    ("Theater Square", ["7111", "5121", "7121", "5191"], "71"),
    ("Entertainment Complex", ["7132", "7211", "7112"], "72"),
    ("Aerodrome", ["4811", "3364"], None),
    ("Holy Site", ["8131"], None),
    ("Medical Center", ["6221", "3254"], "62"),
    ("Farmlands", ["1111", "1113", "1121", "1123", "3116"], "11"),
    ("Mine", ["2111", "2121", "2122"], "21"),
    ("Logistics Hub", ["4931", "4821", "4862"], "48-49"),
]


def pick_districts(lq, lqs, e4, es, cframe, has_base, power, fed_lq=0):
    out = []
    if fed_lq > 1.3:
        out.append(["Government Plaza", round(float(fed_lq), 2)])
    for name, codes, sector in DISTRICTS:
        vals = [(lq.get(c, 0), e4.get(c, 0)) for c in codes]
        v = max([x for x, e in vals if e >= 150] or [0])
        if sector and es.get(sector, 0) > 1000:
            v = max(v, lqs.get(sector, 0) * 0.95)
        out.append([name, round(float(v), 2)])
    if has_base:
        out.append(["Encampment", 2.0])
    if power > 6000:
        out.append(["Power Plant", round(min(2.0, power / 5000), 2)])
    out = [d for d in out if d[1] >= 1.25]
    out.sort(key=lambda d: -d[1])
    return out[:6] or [["Neighborhood", 1.0]]


TITLES = {"3361": "Motor City", "3363": "Motor City", "3364": "Aerospace City", "3344": "Chip Valley", "5132": "Software Capital",
          "5415": "Tech Hub", "5417": "Research Park", "6113": "College Town", "4831": "Port City", "4883": "Port City", "5121": "Hollywood",
          "7132": "Casino Strip", "7211": "Resort Town", "2111": "Oil Capital", "2121": "Coal Country", "2122": "Mining Town", "1133": "Timber Town",
          "1141": "Fishing Port", "1121": "Cow Town", "1111": "Breadbasket", "1113": "Orchard Country", "1123": "Poultry Capital",
          "3121": "Wine and Brew Country", "5231": "Wall Street", "5241": "Insurance Capital", "6221": "Medical City", "3241": "Refinery Row",
          "3116": "Meatpacking Town", "3311": "Steel Town", "3251": "Chemical Coast", "7111": "Music City", "4931": "Warehouse Hub",
          "3366": "Shipyard", "3221": "Mill Town", "3211": "Sawmill Town", "4811": "Hub City", "8131": "Church Town", "5191": "Media Town",
          "4821": "Rail Town", "3254": "Pharma Corridor"}


def pick_title(lq, e4):
    best, bv = None, 0
    for code, t in TITLES.items():
        v, e = lq.get(code, 0), e4.get(code, 0)
        if e >= 1000 and v > 2.5 and v * math.log10(e) > bv:
            best, bv = t, v * math.log10(e)
    return best


def build_advisors(cdf, C, cities, plants, airports, bases, parks, meta):
    def top_c(col, n=8, asc=False, minpop=0, fmt=None):
        d = cdf[(cdf["pop"] >= minpop) & cdf[col].notna()].sort_values(col, ascending=asc).head(n)
        return [[f"{C.loc[f, 'name']}, {C.loc[f, 'st']}", f, float(v)] for f, v in d[col].items()]

    def top_city(key, n=8, asc=False):
        cs = sorted([c for c in cities if c.get(key) is not None], key=lambda c: c[key], reverse=not asc)[:n]
        return [[c["name"] + ", " + c["metro"].split(", ")[-1], c["id"], c[key]] for c in cs]

    share = (cdf.gdp_ag / cdf.gdp).dropna().sort_values(ascending=False).head(8)
    farm_share = [[f"{C.loc[f, 'name']}, {C.loc[f, 'st']}", f, float(v)] for f, v in share.items()]
    fuel = defaultdict(float)
    for p in plants:
        fuel[p["f"]] += p["mw"]
    us = cdf
    adv = [
        {"key": "domestic", "name": "Domestic Advisor", "focus": "Population and growth", "lens": "pop",
         "facts": [f"{int(us['pop'].sum()):,} people live in the 48 contiguous states and DC.",
                   f"{(us.pop_growth_pct > 0).sum():,} of {len(us):,} counties grew between 2020 and 2024."],
         "lists": [["Largest metros", top_city("pop")], ["Fastest-growing metros", top_city("growth_pct")],
                   ["Fastest-shrinking counties (10k+ people)", top_c("pop_growth_pct", asc=True, minpop=10000)]]},
        {"key": "economic", "name": "Treasury Advisor", "focus": "GDP becomes gold", "lens": "gold",
         "facts": [f"Contiguous US GDP in {meta['gdp_year']}: ${us.gdp.sum() / 1e12:.1f} trillion."],
         "lists": [["Richest metros by GDP", top_city("gdp")], ["Highest median household income (counties)", top_c("med_income")],
                   ["GDP per person (counties, 10k+ people)", top_c("gdp_per_capita", minpop=10000)]]},
        {"key": "science", "name": "Science Advisor", "focus": "Universities, labs and degrees", "lens": "sci",
         "facts": [f"{int(us.est_colleges.sum()):,} college and university establishments and {int(us.est_rnd.sum()):,} R&D labs."],
         "lists": [["Most educated metros", top_city("degree_pct")], ["Most R&D labs (counties)", top_c("est_rnd")],
                   ["Highest share with graduate degrees", top_c("grad_pct", minpop=10000)]]},
        {"key": "industry", "name": "Industry Advisor", "focus": "Manufacturing, mining and energy", "lens": "prod",
         "facts": [f"Operating power plants of 100 MW or more: {len(plants):,}; " + ", ".join(f"{k} {v / 1000:.0f} GW" for k, v in sorted(fuel.items(), key=lambda kv: -kv[1])[:5]) + "."],
         "lists": [["Most manufacturing GDP (counties)", top_c("gdp_manufacturing")], ["Most mining and oil GDP (counties)", top_c("gdp_mining")],
                   ["Most coal mined (counties, short tons)", top_c("coal_tons")]]},
        {"key": "agriculture", "name": "Agriculture Advisor", "focus": "Farm GDP becomes food", "lens": "food",
         "facts": [f"Agriculture, forestry and fishing GDP: ${us.gdp_ag.sum() / 1e9:.0f} billion."],
         "lists": [["Largest farm economies (counties)", top_c("gdp_ag")], ["Most farm-dependent counties (share of GDP)", farm_share]]},
        {"key": "military", "name": "Military Advisor", "focus": "Bases and veterans", "lens": "mil",
         "facts": [f"{len(bases):,} military installations larger than 15 km² in the Census military-installation layer."],
         "lists": [["Largest installations (km²)", [[b["n"], None, b["km2"]] for b in sorted(bases, key=lambda b: -b["km2"])[:8]]],
                   ["Highest veteran share (counties, 10k+ people)", top_c("veteran_pct", minpop=10000)],
                   ["Most federal jobs (counties)", top_c("federal_jobs")]]},
        {"key": "culture", "name": "Culture Advisor", "focus": "Arts, museums and national parks", "lens": "cul",
         "facts": [f"{sum(1 for p in parks if p['np'])} national parks and {len(parks)} National Park Service units drawn on the map."],
         "lists": [["Most arts and entertainment venues (counties)", top_c("est_arts")], ["Most museums (counties)", top_c("est_museums")],
                   ["Largest National Park Service units (km²)", [[p["n"], None, p["km2"]] for p in sorted(parks, key=lambda p: -p["km2"])[:8]]]]},
        {"key": "faith", "name": "Faith Advisor", "focus": "Congregations per person", "lens": "faith",
         "facts": [f"{int(us.est_religious.sum()):,} religious organizations with paid staff (County Business Patterns)."],
         "lists": [["Most congregations per 10,000 people (10k+ people)", top_c("religious_per_10k", minpop=10000)],
                   ["Most congregations (counties)", top_c("est_religious")]]},
        {"key": "health", "name": "Medical Advisor", "focus": "CDC PLACES health index", "lens": "health",
         "facts": ["Health index combines age-adjusted obesity, diabetes, smoking, inactivity, heart disease and mental distress."],
         "lists": [["Healthiest metros", top_city("health")], ["Least healthy metros", top_city("health", asc=True)],
                   ["Highest uninsured share (counties)", top_c("uninsured_pct", minpop=10000)]]},
        {"key": "disaster", "name": "Disaster Advisor", "focus": "FEMA, storms and earthquakes", "lens": "fema",
         "facts": [f"Storm events 2015-2024 caused ${us.storm_damage.sum() / 1e9:.0f} billion in recorded property damage."],
         "lists": [["Most FEMA disaster declarations (counties)", top_c("fema_declarations")], ["Most tornadoes 2015-2024 (counties)", top_c("storm_tornado")],
                   ["Most storm damage 2015-2024 (counties, $)", top_c("storm_damage")]]},
    ]
    return adv


if __name__ == "__main__":
    main()
