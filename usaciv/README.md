# United States Civ Map

The contiguous United States as a Civilization-style hex map, built entirely from public data.
There are 14,497 land tiles, each 25 km across, plus 524 cities, 32 data lenses, 10 advisors and
a county explorer.

**View:** serve `web/` over HTTP, then open it in a browser. The page loads its data with `fetch`, so opening
`index.html` straight from disk does not work.

```bash
cd usaciv/web && python3 -m http.server 8000   # then open http://localhost:8000
```

## How the data becomes a game map

| Civ concept | Real data |
| --- | --- |
| Terrain: mountains, hills | NOAA ETOPO 2022 relief, from mean elevation and ruggedness inside each tile |
| Terrain: desert, plains, grassland, forest, marsh, snow | NOAA nClimDiv county temperature and precipitation normals, 1991–2020 |
| Rivers and lakes | Natural Earth centerlines (drawing only) |
| Population | Census 2024 city and town estimates placed by their land area; the rest of each county spread evenly |
| Gold | BEA county GDP, spread by population |
| Food | BEA agriculture, forestry and fishing GDP, spread over rural tiles |
| Production | BEA manufacturing, mining, construction and utilities GDP |
| Science | Census County Business Patterns colleges and R&D labs, plus professional-services GDP |
| Culture | Arts venues and museums (CBP), arts GDP, National Park Service land |
| Faith | Religious organizations (CBP) |
| Resources (oil, coal, ore, timber, cattle, wheat, wine and more) | BLS QCEW location quotients by county, plus EIA coal production |
| Cities | The 524 most populous Census metro and micro areas, centred on their largest city |
| Districts | BLS QCEW industry location quotients for each metro (see below) |
| Improvements | EIA-860 power plants, Census TIGER military installations and NPS land |

**Districts** are activities at least 1.25 times as concentrated in a metro as in the US overall:

| District | Industries |
| --- | --- |
| Campus | software, computer design, R&D, universities, chips |
| Industrial Zone | steel, chemicals, autos |
| Commercial Hub | banks, securities, insurance |
| Harbor | shipping, ports, shipyards |
| Theater Square | performing arts, film, museums |
| Entertainment Complex | casinos, resorts, pro sports |
| Aerodrome | airlines, aerospace |
| Holy Site | religious organizations |
| Medical Center | hospitals, pharma |
| Farmlands | farming and meatpacking |
| Mine | oil, coal and ore |
| Logistics Hub | warehousing, rail, pipelines |
| Government Plaza | federal or state government jobs |
| Encampment | military installations |
| Power Plant | 6 GW or more of generating capacity |

Each city also gets a title from its single most distinctive large industry. Detroit becomes
"Motor City", San Jose "Chip Valley", Houston "Oil Capital", Las Vegas "Casino Strip" and
Los Angeles "Hollywood".

## Data sources

There are 25 datasets from Census (ACS 5-year summary file, population estimates, County Business Patterns,
TIGER boundaries, CBSAs, Gazetteer, military installations, NPS landmarks), BEA (CAGDP2, CAINC1), BLS (QCEW),
FEMA (disaster declarations), CDC (PLACES), EIA (EIA-860 plants, coal production), NOAA (nClimDiv
temperature and precipitation, Storm Events, ETOPO 2022), USGS (earthquake catalog), FAA (enplanements)
and Natural Earth. The full list with URLs is in `pipeline/sources.py` and in the page's Sources panel.

**Connecticut:** Connecticut replaced its counties with planning regions in 2022, and BEA, BLS, FEMA, NOAA
and CBP still report the old counties. `pipeline/build.py` splits each old county across the new regions
by approximate population share.

## Rebuilding the data

```bash
pip install geopandas shapely pyproj rasterio pandas openpyxl requests
python3 usaciv/pipeline/download.py   # about 520 MB into usaciv/raw/ (git-ignored)
python3 usaciv/pipeline/build.py      # writes usaciv/web/data/*.json (about 3.6 MB)
```

The download needs network access to the agencies' servers: www2.census.gov, apps.bea.gov,
data.bls.gov, www.fema.gov, data.cdc.gov, www.eia.gov, www.ncei.noaa.gov, www.ngdc.noaa.gov,
earthquake.usgs.gov, www.faa.gov and raw.githubusercontent.com.

## Layout

| Path | Purpose |
| --- | --- |
| `pipeline/sources.py` | Dataset registry |
| `pipeline/download.py` | Fetches the raw files. ACS tables are streamed and only county rows are kept; for ETOPO, only the US window is read. |
| `pipeline/build.py` | County indicators → hex grid (EPSG:5070) → terrain, yields, resources, cities, districts, advisor briefings |
| `web/js/lenses.js` | The 32 lens definitions and number formats |
| `web/js/render.js` | Canvas hex renderer: terrain art, rivers, borders, districts, icons, city banners |
| `web/js/app.js` | Panels (city view, county explorer, advisors, city list, sources), search and input |
