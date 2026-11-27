"""Registry of every public dataset the map is built from.

Each entry: key -> dict(agency, name, url, file, note). `url` may be a list for
multi-file sources. The web page shows this list as its data credits.
"""

CENSUS_API = "https://api.census.gov/data"
STATE_FIPS = [
    "01", "04", "05", "06", "08", "09", "10", "11", "12", "13", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25",
    "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "44", "45", "46",
    "47", "48", "49", "50", "51", "53", "54", "55", "56",
]  # contiguous US + DC

STORM_YEARS = list(range(2015, 2025))

SOURCES = {
    "county_shapes": dict(agency="Census Bureau", name="Cartographic boundary files: counties (1:5M, 2023)",
                          url="https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_5m.zip"),
    "state_shapes": dict(agency="Census Bureau", name="Cartographic boundary files: states (1:5M, 2023)",
                         url="https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_state_5m.zip"),
    "cbsa_shapes": dict(agency="Census Bureau", name="Core-based statistical areas (metros and micros, 2023)",
                        url="https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_cbsa_5m.zip"),
    "places": dict(agency="Census Bureau", name="Gazetteer: incorporated places and CDPs (2023)",
                   url="https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2023_Gazetteer/2023_Gaz_place_national.zip"),
    "popest": dict(agency="Census Bureau", name="County population estimates, 2020-2024",
                   url="https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/counties/totals/co-est2024-alldata.csv"),
    "acs_county": dict(agency="Census Bureau", name="American Community Survey 5-year (2023), table-based summary file",
                       url="https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/",
                       note="population, income, education, age, housing, poverty, internet, commute, veterans, language"),
    "popest_places": dict(agency="Census Bureau", name="City and town population estimates (2024)",
                          url="https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/cities/totals/sub-est2024.csv"),
    "cbp": dict(agency="Census Bureau", name="County Business Patterns (2022): establishments by industry",
                url="https://www2.census.gov/programs-surveys/cbp/datasets/2022/cbp22co.zip",
                note="religious organizations, arts venues, museums, hospitals, colleges, R&D labs, hotels"),
    "military": dict(agency="Census Bureau / DoD", name="TIGER/Line military installations (2023)",
                     url="https://www2.census.gov/geo/tiger/TIGER2023/MIL/tl_2023_us_mil.zip"),
    "landmarks": dict(agency="Census Bureau / NPS", name="TIGER/Line area landmarks: National Park Service land (2023)",
                      url=[f"https://www2.census.gov/geo/tiger/TIGER2023/AREALM/tl_2023_{s}_arealm.zip" for s in STATE_FIPS if s != "11"] +
                          ["https://www2.census.gov/geo/tiger/TIGER2023/AREALM/tl_2023_11_arealm.zip"]),
    "bea_gdp": dict(agency="Bureau of Economic Analysis", name="CAGDP2: GDP by county and industry",
                    url="https://apps.bea.gov/regional/zip/CAGDP2.zip"),
    "bea_income": dict(agency="Bureau of Economic Analysis", name="CAINC1: personal income by county",
                       url="https://apps.bea.gov/regional/zip/CAINC1.zip"),
    "qcew": dict(agency="Bureau of Labor Statistics", name="QCEW 2023 annual averages: employment and location quotients by industry",
                 url="https://data.bls.gov/cew/data/files/2023/csv/2023_annual_singlefile.zip"),
    "fema": dict(agency="FEMA", name="OpenFEMA disaster declarations summaries (1953-present)",
                 url="https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries.csv"),
    "places_health": dict(agency="CDC", name="PLACES: local data for better health, county data (2025 release)",
                          url="https://data.cdc.gov/api/views/swc5-untb/rows.csv?accessType=DOWNLOAD"),
    "eia860": dict(agency="Energy Information Administration", name="Form EIA-860 (2024): every US power plant",
                   url="https://www.eia.gov/electricity/data/eia860/archive/xls/eia8602024.zip"),
    "eia_coal": dict(agency="Energy Information Administration", name="Coal production by mine (2022)",
                     url="https://www.eia.gov/coal/data/public/xls/coalpublic2022.xls"),
    "climate_temp": dict(agency="NOAA NCEI", name="nClimDiv county average temperature",
                         url="https://www.ncei.noaa.gov/pub/data/cirs/climdiv/climdiv-tmpccy-v1.0.0-20261105"),
    "climate_precip": dict(agency="NOAA NCEI", name="nClimDiv county precipitation",
                           url="https://www.ncei.noaa.gov/pub/data/cirs/climdiv/climdiv-pcpncy-v1.0.0-20261105"),
    "storms": dict(agency="NOAA NCEI", name="Storm Events Database, 2015-2024 (tornadoes, hail, floods, hurricanes, wildfires)",
                   url="https://www.ncei.noaa.gov/pub/data/swdi/stormevents/csvfiles/"),
    "earthquakes": dict(agency="USGS", name="ANSS ComCat earthquakes M2.5+ since 1990",
                        url="https://earthquake.usgs.gov/fdsnws/event/1/query"),
    "relief": dict(agency="NOAA NCEI", name="ETOPO 2022 global relief model (60 arc-second surface elevation)",
                   url="https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif"),
    "airports": dict(agency="FAA", name="Commercial service airports: passenger enplanements (CY2025)",
                     url="https://www.faa.gov/airports/planning_capacity/passenger_allcargo_stats/passenger/arp-cy2025-commercial-service-enplanements.xlsx"),
    "rivers": dict(agency="Natural Earth", name="Rivers and lake centerlines (1:10M), for map drawing only",
                   url="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_rivers_lake_centerlines.geojson"),
    "lakes": dict(agency="Natural Earth", name="Lakes (1:10M), for map drawing only",
                  url="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_lakes.geojson"),
}
