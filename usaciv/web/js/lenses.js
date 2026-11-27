// Lens definitions: how each dataset colours the hex map.
window.CIV = window.CIV || {};

(function (CIV) {
  var RAMPS = {
    gold: ["#2b1d05", "#6b4a0c", "#b9851a", "#f2c230", "#fff3b0"],
    green: ["#14240f", "#2f5a1f", "#5d9a2f", "#9fd34a", "#e6ffb0"],
    orange: ["#2a1306", "#6e320e", "#b85a1b", "#f08c34", "#ffd7a8"],
    blue: ["#0b1830", "#173f78", "#2d73c2", "#5fb2ff", "#c9ecff"],
    purple: ["#1d0f2c", "#45226b", "#7a44b0", "#b47ae6", "#ead6ff"],
    white: ["#1a1a22", "#3e3e52", "#7c7c95", "#c5c5d6", "#ffffff"],
    heat: ["#0f0820", "#4a1062", "#9b2a5c", "#e0603a", "#fcd25a"],
    teal: ["#071e22", "#0f4a52", "#1d8a8f", "#45c6b8", "#c6fff0"],
    red: ["#1f0808", "#5c1414", "#a32626", "#e85a4a", "#ffc2b5"],
    diverge: ["#3b6fc4", "#8db5e8", "#efeae0", "#f0a46a", "#c8452a"],
    temp: ["#2a4fb8", "#73a8e8", "#e8e2cf", "#f0a050", "#c22e1f"],
    elev: ["#2f6b3a", "#9fb35a", "#d9c27a", "#9c7a52", "#f4f1ec"],
  };

  function hexToRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  var cache = {};
  function ramp(name, t) {
    var stops = cache[name] || (cache[name] = RAMPS[name].map(hexToRgb));
    t = Math.max(0, Math.min(1, t));
    var p = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p)), f = p - i, a = stops[i], b = stops[i + 1];
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * f) + "," + Math.round(a[1] + (b[1] - a[1]) * f) + "," + Math.round(a[2] + (b[2] - a[2]) * f) + ")";
  }
  CIV.ramp = ramp;
  CIV.RAMPS = RAMPS;

  CIV.FUEL_COLORS = { coal: "#5a4a3e", gas: "#f08c34", nuclear: "#c86bff", hydro: "#3a9ad9", wind: "#9fe0d6", solar: "#f6d743",
    geothermal: "#e25a4a", battery: "#7cd67a", oil: "#222222", biomass: "#7a9a3a", other: "#9aa" };

  // Each lens: key, name, group, src (county field | hex field | fn), ramp, scale ("lin" | "log"), fmt, unit, source, about.
  CIV.LENSES = [
    { key: "terrain", name: "Terrain", group: "Map", about: "Terrain from NOAA relief (mountains, hills) and NOAA county climate normals (desert, plains, grassland, forest, marsh).", source: "NOAA ETOPO 2022, nClimDiv" },
    { key: "political", name: "States", group: "Map", about: "The 48 contiguous states and DC.", source: "Census Bureau" },
    { key: "metros", name: "Metro areas", group: "Map", about: "The 524 largest metropolitan and micropolitan areas. Each is a city on this map.", source: "Census Bureau CBSA delineations" },

    { key: "food", name: "Food", group: "Yields", hex: "food", ramp: "green", fmt: "int", about: "Agriculture, forestry and fishing GDP, spread over each county's rural tiles, plus terrain base food.", source: "BEA CAGDP2" },
    { key: "prod", name: "Production", group: "Yields", hex: "prod", ramp: "orange", fmt: "int", about: "Manufacturing, mining, construction and utilities GDP.", source: "BEA CAGDP2" },
    { key: "gold", name: "Gold", group: "Yields", hex: "gold", ramp: "gold", fmt: "int", about: "Total GDP, spread over each county by population.", source: "BEA CAGDP2" },
    { key: "sci", name: "Science", group: "Yields", hex: "sci", ramp: "blue", fmt: "int", about: "Colleges and universities, R&D labs and professional-services GDP.", source: "Census CBP, BEA" },
    { key: "cul", name: "Culture", group: "Yields", hex: "cul", ramp: "purple", fmt: "int", about: "Arts venues, museums, arts GDP and National Park Service land.", source: "Census CBP, BEA, NPS" },
    { key: "faith", name: "Faith", group: "Yields", hex: "faith", ramp: "white", fmt: "int", about: "Religious organizations with paid staff.", source: "Census County Business Patterns" },

    { key: "pop", name: "Population density", group: "People", hexFn: "density", ramp: "heat", scale: "log", fmt: "density", unit: "people/km²", about: "City and town populations placed by their land area, the rest of each county spread evenly.", source: "Census population estimates 2024" },
    { key: "growth", name: "Growth 2020–24", group: "People", county: "pop_growth_pct", ramp: "diverge", center: 0, fmt: "pct1", unit: "%", source: "Census population estimates" },
    { key: "age", name: "Median age", group: "People", county: "med_age", ramp: "teal", fmt: "num1", unit: "years", source: "ACS 2019–2023" },
    { key: "degree", name: "Bachelor's degree", group: "People", county: "degree_pct", ramp: "blue", fmt: "pct", unit: "% of adults 25+", source: "ACS 2019–2023" },
    { key: "foreign", name: "Foreign-born", group: "People", county: "foreign_born_pct", ramp: "teal", fmt: "pct", unit: "%", source: "ACS 2019–2023" },
    { key: "broadband", name: "Broadband", group: "People", county: "broadband_pct", ramp: "blue", fmt: "pct", unit: "% of households", source: "ACS 2019–2023" },

    { key: "income", name: "Median income", group: "Money", county: "med_income", ramp: "gold", fmt: "usd", unit: "household", source: "ACS 2019–2023" },
    { key: "poverty", name: "Poverty", group: "Money", county: "poverty_pct", ramp: "red", fmt: "pct", unit: "%", source: "ACS 2019–2023" },
    { key: "home", name: "Home value", group: "Money", county: "home_value", ramp: "gold", scale: "log", fmt: "usd", unit: "median", source: "ACS 2019–2023" },
    { key: "unemp", name: "Unemployment", group: "Money", county: "unemployment_pct", ramp: "red", fmt: "pct1", unit: "%", source: "ACS 2019–2023" },

    { key: "health", name: "Health index", group: "Health", county: "health_index", ramp: "green", fmt: "num1", unit: "0–100", about: "Higher is healthier. Combines age-adjusted obesity, diabetes, smoking, inactivity, heart disease and frequent mental distress.", source: "CDC PLACES 2025" },
    { key: "obesity", name: "Obesity", group: "Health", county: "obesity_pct", ramp: "red", fmt: "pct1", unit: "% of adults", source: "CDC PLACES 2025" },
    { key: "uninsured", name: "Uninsured", group: "Health", county: "uninsured_pct", ramp: "red", fmt: "pct1", unit: "% of adults 18–64", source: "CDC PLACES 2025" },

    { key: "fema", name: "FEMA disasters", group: "Hazards", county: "fema_declarations", ramp: "red", fmt: "int", unit: "declarations since 1953", source: "OpenFEMA" },
    { key: "tornado", name: "Tornadoes", group: "Hazards", hex: "tor", ramp: "purple", scale: "log", fmt: "int", unit: "touchdowns 2015–2024", source: "NOAA Storm Events" },
    { key: "quake", name: "Earthquakes", group: "Hazards", hex: "qk", ramp: "heat", scale: "log", fmt: "int", unit: "M2.5+ since 1990", source: "USGS ComCat" },
    { key: "damage", name: "Storm damage", group: "Hazards", county: "storm_damage", ramp: "red", scale: "log", fmt: "usd", unit: "property 2015–2024", source: "NOAA Storm Events" },

    { key: "elev", name: "Elevation", group: "Land", hex: "e", ramp: "elev", fmt: "m", unit: "m", source: "NOAA ETOPO 2022" },
    { key: "temp", name: "Temperature", group: "Land", county: "temp_f", ramp: "temp", fmt: "deg", unit: "°F annual mean 1991–2020", source: "NOAA nClimDiv" },
    { key: "precip", name: "Precipitation", group: "Land", county: "precip_in", ramp: "blue", fmt: "in", unit: "in/yr 1991–2020", source: "NOAA nClimDiv" },

    { key: "energy", name: "Power plants", group: "Power", hex: "pw", ramp: "orange", scale: "log", fmt: "mw", unit: "MW nameplate", about: "Operating generators, coloured by each tile's largest plant fuel.", source: "EIA-860 2024" },
    { key: "military", name: "Military", group: "Power", county: "veteran_pct", ramp: "red", fmt: "pct1", unit: "% veterans", about: "Veteran share by county. Outlined tiles hold military installations.", source: "ACS, Census TIGER military installations" },
    { key: "jobs", name: "Average pay", group: "Power", county: "avg_pay", ramp: "gold", fmt: "usd", unit: "per job", source: "BLS QCEW 2023" },
  ];

  CIV.fmt = function (v, f) {
    if (v === null || v === undefined || (typeof v === "number" && !isFinite(v))) return "—";
    switch (f) {
      case "int": return Math.round(v).toLocaleString("en-US");
      case "pct": return v.toFixed(0) + "%";
      case "pct1": return v.toFixed(1) + "%";
      case "num1": return v.toFixed(1);
      case "usd":
        if (Math.abs(v) >= 1e12) return "$" + (v / 1e12).toFixed(2) + "T";
        if (Math.abs(v) >= 1e9) return "$" + (v / 1e9).toFixed(1) + "B";
        if (Math.abs(v) >= 1e6) return "$" + (v / 1e6).toFixed(1) + "M";
        if (Math.abs(v) >= 1e4) return "$" + Math.round(v / 1e3) + "k";
        return "$" + Math.round(v).toLocaleString("en-US");
      case "density": return v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(1);
      case "m": return Math.round(v).toLocaleString("en-US") + " m";
      case "deg": return v.toFixed(1) + "°F";
      case "in": return v.toFixed(0) + " in";
      case "mw": return Math.round(v).toLocaleString("en-US") + " MW";
      case "people":
        if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 1 : 2) + "M";
        if (v >= 1e3) return (v / 1e3).toFixed(v >= 1e5 ? 0 : 1) + "k";
        return Math.round(v).toString();
      default: return String(Math.round(v * 100) / 100);
    }
  };
})(window.CIV);
