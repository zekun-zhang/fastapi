// United States Civ Map: app controller.
(function (CIV) {
  var $ = function (id) { return document.getElementById(id); };
  var FILES = ["meta", "hexes", "counties", "cities", "features", "advisors", "sources"];
  var D = {}, W, R, ui = { lens: "terrain", hover: -1, selCity: null, selCounty: null };
  var dirty = true, lensCache = {}, pct = {};
  var HEX_KM2 = 541.27;

  function esc(s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  // ---------------------------------------------------------------- boot
  function load() {
    var done = 0;
    return Promise.all(FILES.map(function (f) {
      return fetch("data/" + f + ".json").then(function (r) {
        if (!r.ok) throw new Error(f + ".json: HTTP " + r.status);
        return r.json();
      }).then(function (j) { D[f] = j; done++; $("ldBar").style.width = (done / FILES.length * 100) + "%"; $("ldSub").textContent = "Loaded " + f; });
    }));
  }

  function start() {
    W = new CIV.World(D);
    R = new CIV.Renderer($("map"), W);
    if (window.innerWidth < 760) togglePanel("lenses", false);
    R.resize(); R.fit(panelPad());
    W.d.cities.forEach(function (c, i) { c.idx = i; });
    placeDistricts();
    buildLensPanel();
    var m = D.meta;
    $("topStats").textContent = CIV.fmt(m.us_pop, "people") + " people · GDP " + CIV.fmt(m.us_gdp, "usd") + " · " + D.cities.length + " cities · " + m.land_hexes.toLocaleString("en-US") + " land tiles of 25 km";
    $("loading").hidden = true;
    var saved = store("usciv-lens");
    setLens(saved && CIV.LENSES.some(function (l) { return l.key === saved; }) ? saved : "terrain");
    bindInput();
    requestAnimationFrame(loop);
  }

  function panelPad() {
    var narrow = window.innerWidth < 760;
    return { l: narrow ? 0 : ($("lenses").hidden ? 0 : 270), t: narrow ? 110 : 64 };
  }

  // Districts: each city's specialities occupy its ring of neighbouring land tiles.
  function placeDistricts() {
    var taken = {}, out = [];
    D.cities.forEach(function (c) { taken[c.hex] = 1; });
    D.cities.forEach(function (c, ci) {
      var ring = W.nb(c.hex).filter(function (k) { return k >= 0 && W.isLand(k) && !taken[k] && W.H.city[k] === ci; });
      c.districts.slice(0, ring.length).forEach(function (d, j) { taken[ring[j]] = 1; out.push({ k: ring[j], name: d[0], city: ci, lq: d[1] }); });
    });
    ui.districts = out;
    ui.districtAt = {};
    out.forEach(function (d) { ui.districtAt[d.k] = d; });
  }

  // ---------------------------------------------------------------- lenses
  function countyVals(field) { return D.counties[field]; }
  function lensValue(L, k) {
    if (L.hex) return W.H[L.hex][k];
    if (L.hexFn === "density") return W.H.pop[k] / HEX_KM2;
    if (L.county) { var c = W.H.c[k]; return c >= 0 ? countyVals(L.county)[c] : null; }
    return null;
  }
  function domain(L) {
    if (lensCache[L.key]) return lensCache[L.key];
    var vals = [];
    for (var k = 0; k < W.n; k++) { if (!W.isLand(k)) continue; var v = lensValue(L, k); if (v !== null && v !== undefined && isFinite(v)) vals.push(v); }
    vals.sort(function (a, b) { return a - b; });
    var lo = vals[Math.floor(vals.length * 0.02)], hi = vals[Math.floor(vals.length * 0.98)];
    if (L.scale === "log") { lo = Math.max(lo, L.hexFn === "density" ? 0.5 : 1); hi = Math.max(hi, lo * 10); }
    if (L.center !== undefined) { var mx = Math.max(Math.abs(lo - L.center), Math.abs(hi - L.center)); lo = L.center - mx; hi = L.center + mx; }
    return (lensCache[L.key] = { lo: lo, hi: hi });
  }
  function norm(L, v) {
    var d = domain(L);
    if (L.scale === "log") return v <= 0 ? 0 : (Math.log(v) - Math.log(d.lo)) / (Math.log(d.hi) - Math.log(d.lo));
    return (v - d.lo) / (d.hi - d.lo || 1);
  }
  var STATE_COLORS = ["#c9814f", "#6f9e5a", "#b56d8e", "#d4b04f", "#5c8fb8", "#9a7bc0", "#c66056", "#5aa59b", "#b0a160", "#7f93c9", "#c98fb3", "#86b06a"];
  function setLens(key) {
    var L = CIV.LENSES.filter(function (l) { return l.key === key; })[0];
    ui.lens = key; ui.L = L; store("usciv-lens", key);
    ui.terrainDetail = true; ui.rivers = true; ui.icons = key === "terrain" || key === "energy" || key === "food" || key === "prod";
    ui.borderKey = null; ui.yieldKey = null; ui.points = null; ui.borderColor = null; ui.borderWidth = 2;
    var stIdx = {};
    if (key === "terrain") {
      ui.lensColor = null;
      ui.borderKey = function (k) { var c = W.H.c[k]; return c >= 0 ? D.counties.st[c] : null; };
      ui.borderColor = "rgba(255,248,225,0.45)"; ui.borderWidth = 1.5;
    } else if (key === "political") {
      var states = Array.from(new Set(D.counties.st)).sort();
      states.forEach(function (s, i) { stIdx[s] = i; });
      ui.lensColor = function (k) { var c = W.H.c[k]; if (c < 0) return null; return STATE_COLORS[(stIdx[D.counties.st[c]] * 5) % STATE_COLORS.length]; };
      ui.borderKey = function (k) { var c = W.H.c[k]; return c >= 0 ? D.counties.st[c] : null; };
      ui.terrainDetail = true;
    } else if (key === "metros") {
      ui.lensColor = function (k) {
        var ci = W.H.city[k];
        if (ci < 0) return W.isLand(k) ? "#3b4a3a" : null;
        return "hsl(" + ((ci * 137.5) % 360) + ",45%," + (D.cities[ci].kind === "metro" ? 52 : 40) + "%)";
      };
      ui.borderKey = function (k) { var ci = W.H.city[k]; return ci >= 0 ? ci : null; };
      ui.borderColor = "rgba(10,14,22,0.7)"; ui.borderWidth = 1.5; ui.terrainDetail = false;
    } else {
      ui.terrainDetail = false; ui.rivers = key === "elev" || key === "precip" || key === "food";
      ui.lensColor = function (k) {
        if (!W.isLand(k)) return null;
        if (L.key === "energy") {
          var pw = W.H.pw[k];
          if (!pw) return "#232a33";
          var t = Math.max(0.25, Math.min(1, norm(L, pw)));
          var fc = CIV.FUEL_COLORS[D.meta.pcode[W.H.pf[k]]] || "#999";
          return mix("#232a33", fc, t);
        }
        var v = lensValue(L, k);
        if (v === null || v === undefined || !isFinite(v)) return "#2a2f38";
        if (L.scale === "log" && v <= 0) return CIV.ramp(L.ramp, 0);
        return CIV.ramp(L.ramp, norm(L, v));
      };
      if (["food", "prod", "gold", "sci", "cul", "faith"].indexOf(key) >= 0) ui.yieldKey = key;
      ui.borderKey = function (k) { var c = W.H.c[k]; return c >= 0 ? D.counties.st[c] : null; };
      ui.borderColor = "rgba(0,0,0,0.45)"; ui.borderWidth = 1.2;
      if (key === "military") ui.points = D.features.bases.map(function (b) { return { x: b.x, y: b.y, r: 3 + Math.min(6, Math.sqrt(b.km2) / 6), color: "#ff8a7a" }; });
      if (key === "quake") ui.points = null;
    }
    document.querySelectorAll(".lens").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-k") === key); b.setAttribute("aria-pressed", b.getAttribute("data-k") === key); });
    renderLegend();
    dirty = true;
  }
  function mix(a, b, t) {
    var A = parseInt(a.slice(1), 16), Bn = parseInt(b.slice(1), 16);
    var r = ((A >> 16) & 255) + ((((Bn >> 16) & 255) - ((A >> 16) & 255)) * t), g = ((A >> 8) & 255) + ((((Bn >> 8) & 255) - ((A >> 8) & 255)) * t), bl = (A & 255) + (((Bn & 255) - (A & 255)) * t);
    return "rgb(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(bl) + ")";
  }

  function buildLensPanel() {
    var groups = {}, order = [];
    CIV.LENSES.forEach(function (L) { if (!groups[L.group]) { groups[L.group] = []; order.push(L.group); } groups[L.group].push(L); });
    var html = '<div class="p-head"><h2>Lenses</h2><span class="count">' + CIV.LENSES.length + "</span></div><div class=\"p-body\">";
    order.forEach(function (g) {
      html += '<div class="lgroup"><div class="lg-title">' + esc(g) + '</div><div class="lg-items">';
      groups[g].forEach(function (L) {
        var sw = L.ramp ? "linear-gradient(90deg," + CIV.RAMPS[L.ramp].join(",") + ")" : L.key === "political" ? "linear-gradient(90deg,#c9814f,#6f9e5a,#5c8fb8)" : L.key === "metros" ? "linear-gradient(90deg,#d9a35a,#5ab0a0,#a07ad0)" : "linear-gradient(90deg,#6e9f45,#b8a95a,#857c72)";
        html += '<button class="lens" data-k="' + L.key + '" aria-pressed="false"><span class="sw" style="background:' + sw + '"></span>' + esc(L.name) + "</button>";
      });
      html += "</div></div>";
    });
    html += "</div>";
    $("lenses").innerHTML = html;
    $("lenses").querySelectorAll(".lens").forEach(function (b) { b.onclick = function () { setLens(b.getAttribute("data-k")); if (window.innerWidth < 760) togglePanel("lenses", false); }; });
  }

  function renderLegend() {
    var L = ui.L, el = $("legend"), h = "";
    if (!L) { el.hidden = true; return; }
    h += '<div class="lg-name">' + esc(L.name) + (L.unit ? ' <span class="unit">' + esc(L.unit) + "</span>" : "") + "</div>";
    if (L.ramp) {
      var d = domain(L);
      h += '<div class="lg-bar" style="background:linear-gradient(90deg,' + CIV.RAMPS[L.ramp].join(",") + ')"></div><div class="lg-ends"><span>' + CIV.fmt(d.lo, L.fmt) + "</span><span>" + CIV.fmt(d.hi, L.fmt) + (L.key === "gold" || L.key === "food" ? "" : "") + "</span></div>";
    }
    if (L.key === "energy") h += '<div class="chips">' + Object.keys(CIV.FUEL_COLORS).filter(function (k) { return k !== "other"; }).map(function (k) { return '<span><i style="background:' + CIV.FUEL_COLORS[k] + '"></i>' + k + "</span>"; }).join("") + "</div>";
    if (L.key === "terrain") h += '<div class="chips">' + [["grassland", "#6e9f45"], ["plains", "#b8a95a"], ["desert", "#dcc48a"], ["forest", "#4d7a35"], ["hills", "#8f8a56"], ["mountains", "#857c72"], ["marsh", "#5c8a6a"]].map(function (p) { return '<span><i style="background:' + p[1] + '"></i>' + p[0] + "</span>"; }).join("") + "</div>";
    if (L.about) h += '<p class="lg-about">' + esc(L.about) + "</p>";
    h += '<div class="lg-src">Source: ' + esc(L.source || "") + "</div>";
    el.innerHTML = h; el.hidden = false;
  }

  // ---------------------------------------------------------------- percentiles & formatting
  function percentile(field, v) {
    if (v === null || v === undefined) return null;
    if (!pct[field]) {
      pct[field] = D.counties[field].filter(function (x) { return x !== null && typeof x === "number"; }).sort(function (a, b) { return a - b; });
    }
    var a = pct[field], lo = 0, hi = a.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (a[mid] < v) lo = mid + 1; else hi = mid; }
    return Math.round(lo / a.length * 100);
  }
  var COUNTY_STATS = [
    ["People", [["pop", "Population", "int"], ["pop_growth_pct", "Growth 2020–24", "pct1"], ["med_age", "Median age", "num1"], ["degree_pct", "Bachelor's or higher", "pct1"],
      ["foreign_born_pct", "Foreign-born", "pct1"], ["other_language_pct", "Speak another language", "pct1"], ["veteran_pct", "Veterans", "pct1"], ["broadband_pct", "Broadband", "pct1"], ["commute_min", "Commute (min)", "num1"]]],
    ["Economy", [["gdp", "GDP", "usd"], ["gdp_per_capita", "GDP per person", "usd"], ["med_income", "Median household income", "usd"], ["per_capita_income", "Income per person", "usd"],
      ["poverty_pct", "Poverty", "pct1"], ["unemployment_pct", "Unemployment", "pct1"], ["home_value", "Median home value", "usd"], ["owner_pct", "Own their home", "pct1"],
      ["jobs", "Jobs (QCEW)", "int"], ["avg_pay", "Average pay", "usd"], ["federal_jobs", "Federal jobs", "int"]]],
    ["Industry", [["gdp_ag", "Agriculture GDP", "usd"], ["gdp_manufacturing", "Manufacturing GDP", "usd"], ["gdp_mining", "Mining, oil and gas GDP", "usd"], ["gdp_finance", "Finance GDP", "usd"],
      ["gdp_prof", "Professional services GDP", "usd"], ["gdp_info", "Information GDP", "usd"], ["coal_tons", "Coal mined (tons)", "int"]]],
    ["Institutions", [["est_colleges", "Colleges", "int"], ["est_rnd", "R&D labs", "int"], ["est_hospitals", "Hospitals", "int"], ["est_museums", "Museums", "int"],
      ["est_arts", "Arts and recreation venues", "int"], ["est_religious", "Religious organizations", "int"], ["religious_per_10k", "Congregations per 10k", "num1"]]],
    ["Health", [["health_index", "Health index", "num1"], ["obesity_pct", "Obesity", "pct1"], ["diabetes_pct", "Diabetes", "pct1"], ["smoking_pct", "Smoking", "pct1"],
      ["inactive_pct", "No leisure activity", "pct1"], ["depression_pct", "Depression", "pct1"], ["uninsured_pct", "Uninsured", "pct1"]]],
    ["Climate and hazards", [["temp_f", "Mean temperature (°F)", "num1"], ["precip_in", "Precipitation (in/yr)", "num1"], ["fema_declarations", "FEMA declarations", "int"],
      ["storm_tornado", "Tornadoes 2015–24", "int"], ["storm_hail", "Hail events", "int"], ["storm_flood", "Floods", "int"], ["storm_hurricane", "Tropical storms", "int"],
      ["storm_wildfire", "Wildfires", "int"], ["storm_damage", "Storm damage", "usd"], ["storm_deaths", "Storm deaths", "int"]]],
  ];

  function statRows(c, groups) {
    return groups.map(function (g) {
      return '<section class="sgroup"><h4>' + esc(g[0]) + "</h4>" + g[1].map(function (s) {
        var v = D.counties[s[0]] ? D.counties[s[0]][c] : null;
        if (v === null || v === undefined) return "";
        var p = percentile(s[0], v);
        return '<div class="srow"><span class="sl">' + esc(s[1]) + '</span><span class="sv">' + CIV.fmt(v, s[2]) + '</span><span class="sp" title="National percentile among counties"><i style="width:' + p + '%"></i><em>' + p + "</em></span></div>";
      }).join("") + "</section>";
    }).join("");
  }

  // ---------------------------------------------------------------- side panel views
  function openSide(html, onBind) {
    var el = $("side");
    el.innerHTML = '<button class="x" id="sideClose" aria-label="Close panel">×</button>' + html;
    el.hidden = false; el.scrollTop = 0;
    if (window.innerWidth < 760) togglePanel("lenses", false);
    $("sideClose").onclick = closeSide;
    if (onBind) onBind(el);
    el.querySelectorAll("[data-city]").forEach(function (b) { b.onclick = function () { showCity(+b.getAttribute("data-city"), true); }; });
    el.querySelectorAll("[data-county]").forEach(function (b) { b.onclick = function () { showCounty(b.getAttribute("data-county"), true); }; });
    el.querySelectorAll("[data-lens]").forEach(function (b) { b.onclick = function () { setLens(b.getAttribute("data-lens")); }; });
    setTab(null);
  }
  function closeSide() { $("side").hidden = true; ui.selCity = null; ui.selCounty = null; dirty = true; setTab(null); }

  function yieldsRow(y) {
    var items = [["food", "Food", y.food], ["prod", "Production", y.prod], ["gold", "Gold", y.gold], ["sci", "Science", y.sci], ["cul", "Culture", y.cul], ["faith", "Faith", y.faith]];
    return '<div class="yields">' + items.map(function (it) { return '<button class="yl y-' + it[0] + '" data-lens="' + it[0] + '" title="' + it[1] + ' lens"><b>' + CIV.fmt(it[2], "int") + "</b><span>" + it[1] + "</span></button>"; }).join("") + "</div>";
  }

  function showCity(ci, fly) {
    var c = D.cities[ci];
    ui.selCity = ci; ui.selCounty = null;
    if (fly) flyTo(W.cx[c.hex], W.cy[c.hex], Math.max(R.cam.z, 9 / W.R * 1.6));
    var rank = ci + 1;
    var counties = c.counties.map(function (f) { var k = D.counties.fips.indexOf(f); return k >= 0 ? '<button class="chip" data-county="' + f + '">' + esc(D.counties.name[k]) + ", " + esc(D.counties.st[k]) + "</button>" : ""; }).join("");
    var districts = c.districts.map(function (d) {
      return '<div class="district"><span class="dh" style="background:' + (CIV.DISTRICT_COLORS[d[0]] || "#888") + '"></span><span class="dn">' + esc(d[0]) + '</span><span class="dq" title="Location quotient: how concentrated this activity is compared with the US">' + (d[0] === "Neighborhood" ? "" : "×" + d[1].toFixed(1)) + "</span></div>";
    }).join("");
    var bar = function (rows, max) {
      return rows.map(function (r) { return '<div class="ind"><span class="in">' + esc(r[0]) + '</span><span class="ib"><i style="width:' + Math.min(100, r[1] / max * 100) + '%"></i></span><span class="iq">×' + r[1].toFixed(1) + '</span><span class="ie">' + CIV.fmt(r[2], "people") + "</span></div>"; }).join("");
    };
    var maxLq = Math.max.apply(null, c.industries.map(function (r) { return r[1]; }).concat(c.sectors.map(function (r) { return r[1]; })).concat([2]));
    var html = '<div class="cv-head"><div class="eyebrow">' + (c.kind === "metro" ? "Metropolitan area" : "Micropolitan area") + " · #" + rank + " by population</div>" +
      '<h2>' + esc(c.name) + "</h2>" + (c.title ? '<div class="title-badge">' + esc(c.title) + "</div>" : "") + '<div class="metro-name">' + esc(c.metro) + "</div></div>" +
      '<div class="kpis"><div><b>' + CIV.fmt(c.pop, "people") + "</b><span>people</span></div><div><b>" + CIV.fmt(c.gdp, "usd") + "</b><span>GDP</span></div><div><b>" +
      CIV.fmt(c.gdp / c.pop, "usd") + "</b><span>GDP per person</span></div><div><b>" + (c.growth_pct >= 0 ? "+" : "") + c.growth_pct.toFixed(1) + "%</b><span>growth since 2020</span></div></div>" +
      yieldsRow({ food: c.y_food, prod: c.y_prod, gold: c.y_gold, sci: c.y_sci, cul: c.y_cul, faith: c.y_faith }) +
      '<section><h3>Districts</h3><p class="note">Activities at least 1.25× as concentrated here as in the US overall, from BLS employment data. They are drawn on the tiles around the city centre.</p><div class="districts">' + districts + "</div></section>" +
      (c.industries.length ? "<section><h3>Signature industries</h3>" + bar(c.industries, maxLq) + "</section>" : "") +
      (c.sectors.length ? "<section><h3>Leading sectors</h3>" + bar(c.sectors, maxLq) + "</section>" : "") +
      '<section><h3>Vital statistics</h3><div class="facts">' +
      fact("Median household income", CIV.fmt(c.income, "usd")) + fact("Bachelor's or higher", c.degree_pct.toFixed(1) + "%") + fact("Median home value", CIV.fmt(c.home_value, "usd")) +
      fact("Jobs", CIV.fmt(c.jobs, "int")) + fact("Health index", c.health.toFixed(1)) +
      (c.airport ? fact("Main airport", c.airport + (c.pax ? " · " + CIV.fmt(c.pax, "people") + " boardings" : "")) : "") +
      (c.bases.length ? fact("Military", c.bases.slice(0, 3).join(", ")) : "") + "</div></section>" +
      "<section><h3>Counties</h3><div class=\"chips2\">" + counties + "</div></section>";
    openSide(html);
    dirty = true;
  }
  function fact(k, v) { return '<div class="fact"><span>' + esc(k) + "</span><b>" + esc(v) + "</b></div>"; }

  function showCounty(fips, fly, hexK) {
    var c = D.counties.fips.indexOf(fips);
    if (c < 0) return;
    ui.selCounty = c; ui.selCity = null;
    var hexes = []; for (var k = 0; k < W.n; k++) if (W.H.c[k] === c) hexes.push(k);
    if (fly && hexes.length) { var sx = 0, sy = 0; hexes.forEach(function (k) { sx += W.cx[k]; sy += W.cy[k]; }); flyTo(sx / hexes.length, sy / hexes.length, Math.max(R.cam.z, 0.9)); }
    var metro = D.counties.metro[c], mci = -1;
    if (metro) D.cities.forEach(function (ct, i) { if (ct.id === metro) mci = i; });
    var tile = "";
    if (hexK !== undefined && hexK >= 0) {
      var t = W.terrain[hexK], f = D.meta.fcode[W.H.f[hexK]], res = D.meta.rcode[W.H.res[hexK]], dist = ui.districtAt[hexK];
      var tags = [cap(t) + (f ? " · " + f : ""), W.H.rv[hexK] ? "River" : "", res ? (CIV.RES_STYLE[res] || [0, 0, res])[2] : "", W.H.park[hexK] ? "National Park Service land" : "",
        W.H.mil[hexK] ? "Military installation" : "", W.H.pw[hexK] ? CIV.fmt(W.H.pw[hexK], "mw") + " " + D.meta.pcode[W.H.pf[hexK]] + " power" : "",
        W.H.qk[hexK] ? W.H.qk[hexK] + " earthquakes (max M" + W.H.qm[hexK] + ")" : "", W.H.tor[hexK] ? W.H.tor[hexK] + " tornadoes" : "", dist ? dist.name + " district of " + D.cities[dist.city].name : ""].filter(Boolean);
      tile = '<section class="tile"><h3>This tile</h3><div class="tags">' + tags.map(function (x) { return '<span class="tag">' + esc(x) + "</span>"; }).join("") + "</div>" +
        '<div class="facts">' + fact("Elevation", CIV.fmt(W.H.e[hexK], "m")) + fact("People on this tile", CIV.fmt(W.H.pop[hexK], "int")) + fact("Density", CIV.fmt(W.H.pop[hexK] / HEX_KM2, "density") + " /km²") + "</div>" +
        yieldsRow({ food: W.H.food[hexK], prod: W.H.prod[hexK], gold: W.H.gold[hexK], sci: W.H.sci[hexK], cul: W.H.cul[hexK], faith: W.H.faith[hexK] }) + "</section>";
    }
    var res = D.counties.resource[c];
    var html = '<div class="cv-head"><div class="eyebrow">County · FIPS ' + esc(fips) + "</div><h2>" + esc(D.counties.name[c]) + ", " + esc(D.counties.st[c]) + "</h2>" +
      (mci >= 0 ? '<button class="link" data-city="' + mci + '">Part of ' + esc(D.cities[mci].name) + " (" + esc(D.cities[mci].metro) + ")</button>" : '<div class="metro-name">Outside the 524 mapped metro areas</div>') +
      (D.counties.fema_top_type[c] ? '<div class="metro-name">Most common FEMA disaster: ' + esc(D.counties.fema_top_type[c]) + "</div>" : "") +
      (res ? '<div class="metro-name">Signature resource: ' + esc(res) + "</div>" : "") + "</div>" + tile +
      '<p class="note">Bars show the national percentile among ' + D.counties.fips.length.toLocaleString("en-US") + " counties.</p>" + statRows(c, COUNTY_STATS);
    openSide(html);
    dirty = true;
  }
  function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

  function showAdvisors(key) {
    var A = D.advisors;
    if (!key) {
      openSide('<div class="cv-head"><div class="eyebrow">Cabinet</div><h2>Advisors</h2><p class="note">Each advisor briefs you from one part of the data. Pick one.</p></div><div class="advisors">' +
        A.map(function (a) { return '<button class="adv" data-adv="' + a.key + '"><span class="adv-mark" style="background:' + advColor(a.lens) + '">' + esc(a.name.split(" ")[0][0]) + '</span><span><b>' + esc(a.name) + "</b><em>" + esc(a.focus) + "</em></span></button>"; }).join("") + "</div>",
        function (el) { el.querySelectorAll("[data-adv]").forEach(function (b) { b.onclick = function () { showAdvisors(b.getAttribute("data-adv")); }; }); });
      setTab("btnAdvisors");
      return;
    }
    var a = A.filter(function (x) { return x.key === key; })[0];
    var lensKey = { mil: "military", fema: "fema", health: "health" }[a.lens] || a.lens;
    setLens(lensKey);
    var html = '<button class="link back" id="advBack">‹ All advisors</button><div class="cv-head"><div class="eyebrow">' + esc(a.focus) + "</div><h2>" + esc(a.name) + "</h2></div>" +
      a.facts.map(function (f) { return '<p class="brief">' + esc(f) + "</p>"; }).join("") +
      a.lists.map(function (l) {
        var fm = guessFmt(l[0]);
        return "<section><h3>" + esc(l[0]) + "</h3><ol class=\"rank\">" + l[1].map(function (r) {
          var cityIdx = -1;
          if (r[1] && !/^\d{5}$/.test(r[1])) D.cities.forEach(function (c, i) { if (c.id === r[1]) cityIdx = i; });
          var attr = /^\d{5}$/.test(r[1] || "") ? ' data-county="' + r[1] + '"' : cityIdx >= 0 ? ' data-city="' + cityIdx + '"' : "";
          return "<li><button class=\"rk\"" + attr + (attr ? "" : " disabled") + "><span>" + esc(r[0]) + '</span><b>' + CIV.fmt(r[2], fm) + "</b></button></li>";
        }).join("") + "</ol></section>";
      }).join("");
    openSide(html, function () { $("advBack").onclick = function () { showAdvisors(); }; });
    setTab("btnAdvisors");
  }
  function advColor(l) { var L = CIV.LENSES.filter(function (x) { return x.key === l || x.hex === l; })[0]; return L && L.ramp ? CIV.RAMPS[L.ramp][3] : "#e3b341"; }
  function guessFmt(title) {
    if (/GDP|income|\$|damage/i.test(title)) return "usd";
    if (/share|educated|veteran|uninsured|growing|shrinking|graduate/i.test(title)) return /share of GDP/i.test(title) ? "pct1" : "pct1";
    if (/healthiest|healthy/i.test(title)) return "num1";
    if (/per 10,000/i.test(title)) return "num1";
    if (/Largest metros/i.test(title)) return "people";
    return "int";
  }

  function showCities() {
    var sortKey = store("usciv-sort") || "pop";
    var cols = [["pop", "People", "people"], ["gdp", "GDP", "usd"], ["income", "Income", "usd"], ["degree_pct", "Degrees", "pct1"], ["growth_pct", "Growth", "pct1"]];
    var draw = function (q) {
      var list = D.cities.map(function (c, i) { return [c, i]; }).filter(function (p) { return !q || (p[0].name + " " + p[0].metro + " " + (p[0].title || "")).toLowerCase().indexOf(q) >= 0; });
      list.sort(function (a, b) { return b[0][sortKey] - a[0][sortKey]; });
      return list.slice(0, 200).map(function (p) {
        var c = p[0];
        return '<button class="crow" data-city="' + p[1] + '"><span class="cn"><b>' + esc(c.name) + "</b><em>" + esc(c.title || c.districts[0][0]) + '</em></span><span class="cvv">' + cols.map(function (k) { return '<span class="' + (k[0] === sortKey ? "on" : "") + '">' + CIV.fmt(c[k[0]], k[2]) + "</span>"; }).join("") + "</span></button>";
      }).join("") || '<p class="note">No city matches that filter.</p>';
    };
    var html = '<div class="cv-head"><div class="eyebrow">' + D.cities.length + ' metro and micro areas</div><h2>Cities</h2></div>' +
      '<input id="cityFilter" class="filter" type="search" placeholder="Filter by name or speciality (try: Motor City)">' +
      '<div class="sorts">' + cols.map(function (k) { return '<button class="sortb' + (k[0] === sortKey ? " on" : "") + '" data-sort="' + k[0] + '">' + k[1] + "</button>"; }).join("") + '</div><div id="clist">' + draw("") + "</div>";
    openSide(html, function (el) {
      var bindRows = function () { el.querySelectorAll("#clist [data-city]").forEach(function (b) { b.onclick = function () { showCity(+b.getAttribute("data-city"), true); }; }); };
      var f = $("cityFilter");
      f.oninput = function () { $("clist").innerHTML = draw(f.value.trim().toLowerCase()); bindRows(); };
      el.querySelectorAll("[data-sort]").forEach(function (b) { b.onclick = function () { sortKey = b.getAttribute("data-sort"); store("usciv-sort", sortKey); showCities(); }; });
    });
    setTab("btnCities");
  }

  function showSources() {
    var html = '<div class="cv-head"><div class="eyebrow">' + D.sources.length + " public datasets</div><h2>Sources</h2><p class=\"note\">Every number on this map comes from these files, downloaded and processed by the pipeline in <code>usaciv/pipeline</code>.</p></div>" +
      '<ol class="sources">' + D.sources.map(function (s) {
        return "<li><b>" + esc(s.agency) + "</b><span>" + esc(s.name) + "</span>" + (s.note ? "<em>" + esc(s.note) + "</em>" : "") + '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.url.replace(/^https?:\/\//, "").slice(0, 60)) + "</a></li>";
      }).join("") + "</ol>";
    openSide(html);
    setTab("btnSources");
  }

  function setTab(id) {
    ["btnAdvisors", "btnCities", "btnSources"].forEach(function (b) { $(b).classList.toggle("on", b === id); $(b).setAttribute("aria-pressed", b === id); });
  }
  function togglePanel(id, on) {
    var el = $(id);
    el.hidden = on === undefined ? !el.hidden : !on;
    $("btnLenses").setAttribute("aria-pressed", !$("lenses").hidden);
    $("btnLenses").classList.toggle("on", !$("lenses").hidden);
    dirty = true;
  }

  // ---------------------------------------------------------------- search
  var index = null;
  function buildIndex() {
    index = D.cities.map(function (c, i) { return { t: c.name + " · " + c.metro.split(", ").pop(), s: (c.name + " " + c.metro + " " + (c.title || "")).toLowerCase(), city: i, w: c.pop }; })
      .concat(D.counties.fips.map(function (f, i) { return { t: D.counties.name[i] + ", " + D.counties.st[i], s: (D.counties.name[i] + " " + D.counties.st[i] + " county").toLowerCase(), county: f, w: (D.counties.pop[i] || 0) / 3 }; }));
  }
  function search(q) {
    if (!index) buildIndex();
    q = q.trim().toLowerCase();
    var box = $("results");
    if (!q) { box.hidden = true; return []; }
    var hits = index.filter(function (e) { return e.s.indexOf(q) >= 0; }).sort(function (a, b) { return (b.s.indexOf(q) === 0) - (a.s.indexOf(q) === 0) || b.w - a.w; }).slice(0, 8);
    box.innerHTML = hits.map(function (h, i) { return '<button class="hit" data-i="' + i + '"><span>' + esc(h.t) + "</span><em>" + (h.city !== undefined ? "city" : "county") + "</em></button>"; }).join("") || '<div class="none">Nothing matches.</div>';
    box.hidden = false;
    box.querySelectorAll(".hit").forEach(function (b) { b.onmousedown = function (e) { e.preventDefault(); pickHit(hits[+b.getAttribute("data-i")]); }; });
    return hits;
  }
  function pickHit(h) {
    $("results").hidden = true; $("search").blur();
    if (h.city !== undefined) showCity(h.city, true); else showCounty(h.county, true);
  }

  // ---------------------------------------------------------------- camera animation
  var anim = null;
  function flyTo(wx, wy, z) {
    var c0 = { x: R.cam.x + R.vw / 2 / R.cam.z, y: R.cam.y + R.vh / 2 / R.cam.z, z: R.cam.z }, t0 = performance.now();
    var narrow = window.innerWidth < 760;
    var sidePad = !$("side").hidden && !narrow ? 200 : 0;

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    anim = function (now) {
      var t = reduce ? 1 : Math.min(1, (now - t0) / 650), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      var zz = Math.exp(Math.log(c0.z) + (Math.log(z) - Math.log(c0.z)) * e);
      R.cam.z = zz;
      R.cam.x = c0.x + (wx - c0.x) * e - (R.vw / 2 - sidePad * e) / zz;
      var lift = 0;
      if (narrow && !$("side").hidden) {
        var top = $("top").getBoundingClientRect().bottom, bot = $("side").getBoundingClientRect().top;
        lift = R.vh / 2 - (top + bot) / 2;
      }
      R.cam.y = c0.y + (wy - c0.y) * e - (R.vh / 2 - lift * e) / zz;
      dirty = true;
      if (t >= 1) anim = null;
    };
  }

  // ---------------------------------------------------------------- input
  function bindInput() {
    var cv = $("map"), ptrs = {}, drag = null, pinch = null;
    var pos = function (e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener("pointerdown", function (e) {
      cv.setPointerCapture(e.pointerId); var p = pos(e); ptrs[e.pointerId] = p;
      var ids = Object.keys(ptrs);
      if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: R.cam.z, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; drag = null; }
      else drag = { x: p[0], y: p[1], cx: R.cam.x, cy: R.cam.y, moved: false };
      anim = null;
    });
    cv.addEventListener("pointermove", function (e) {
      var p = pos(e);
      if (ptrs[e.pointerId]) ptrs[e.pointerId] = p;
      if (pinch) { var ids = Object.keys(ptrs); if (ids.length < 2) return; var a = ptrs[ids[0]], b = ptrs[ids[1]]; R.zoomAt(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d / R.cam.z, pinch.cx, pinch.cy); dirty = true; return; }
      if (drag) {
        var dx = p[0] - drag.x, dy = p[1] - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) > 5) { drag.moved = true; cv.classList.add("dragging"); $("tip").hidden = true; }
        if (drag.moved) { R.cam.x = drag.cx - dx / R.cam.z; R.cam.y = drag.cy - dy / R.cam.z; dirty = true; }
        return;
      }
      if (e.pointerType === "mouse") hover(p, e);
    });
    var up = function (e) {
      var p = pos(e), had = ptrs[e.pointerId];
      delete ptrs[e.pointerId];
      if (pinch) { if (Object.keys(ptrs).length < 2) pinch = null; drag = null; return; }
      cv.classList.remove("dragging");
      if (drag && !drag.moved && had && e.type === "pointerup") click(p);
      drag = null;
    };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", function () { $("tip").hidden = true; ui.hover = -1; dirty = true; });
    cv.addEventListener("wheel", function (e) { e.preventDefault(); var p = pos(e); R.zoomAt(Math.exp(-e.deltaY * 0.0016), p[0], p[1]); anim = null; dirty = true; }, { passive: false });
    window.addEventListener("resize", function () { R.resize(); dirty = true; });
    $("zIn").onclick = function () { R.zoomAt(1.4, R.vw / 2, R.vh / 2); dirty = true; };
    $("zOut").onclick = function () { R.zoomAt(1 / 1.4, R.vw / 2, R.vh / 2); dirty = true; };
    $("zFit").onclick = function () { R.fit(panelPad()); dirty = true; };
    $("btnLenses").onclick = function () { togglePanel("lenses"); if (window.innerWidth < 760 && !$("lenses").hidden) $("side").hidden = true; };
    $("btnAdvisors").onclick = function () { if ($("btnAdvisors").classList.contains("on")) closeSide(); else showAdvisors(); };
    $("btnCities").onclick = function () { if ($("btnCities").classList.contains("on")) closeSide(); else showCities(); };
    $("btnSources").onclick = function () { if ($("btnSources").classList.contains("on")) closeSide(); else showSources(); };
    var s = $("search"), hits = [];
    s.oninput = function () { hits = search(s.value); };
    s.onkeydown = function (e) { if (e.key === "Enter" && hits.length) pickHit(hits[0]); if (e.key === "Escape") { s.value = ""; search(""); s.blur(); } };
    s.onblur = function () { setTimeout(function () { $("results").hidden = true; }, 150); };
    window.addEventListener("keydown", function (e) {
      if (e.target.tagName === "INPUT") return;
      if (e.key === "Escape") closeSide();
      if (e.key === "/") { e.preventDefault(); s.focus(); }
      if (e.key === "+" || e.key === "=") { R.zoomAt(1.4, R.vw / 2, R.vh / 2); dirty = true; }
      if (e.key === "-") { R.zoomAt(1 / 1.4, R.vw / 2, R.vh / 2); dirty = true; }
      var pan = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
      if (pan) { R.cam.x += pan[0] / R.cam.z; R.cam.y += pan[1] / R.cam.z; dirty = true; }
    });
  }

  function hover(p, e) {
    var ci = R.bannerAt(p[0], p[1]);
    var wpt = R.toWorld(p[0], p[1]), k = W.pick(wpt[0], wpt[1]);
    if (k !== ui.hover) { ui.hover = k; dirty = true; }
    var tip = $("tip");
    if (ci >= 0) {
      var c = D.cities[ci];
      tip.innerHTML = "<b>" + esc(c.name) + "</b>" + (c.title ? ' <span class="tt">' + esc(c.title) + "</span>" : "") + "<br>" + CIV.fmt(c.pop, "people") + " people · GDP " + CIV.fmt(c.gdp, "usd") + "<br><em>Click for the city view</em>";
    } else if (k >= 0) {
      var cIdx = W.H.c[k], L = ui.L, lines = [];
      var dist = ui.districtAt[k];
      lines.push("<b>" + (cIdx >= 0 ? esc(D.counties.name[cIdx] + ", " + D.counties.st[cIdx]) : cap(W.terrain[k])) + "</b>");
      if (dist) lines.push('<span class="tt">' + esc(dist.name) + "</span> district of " + esc(D.cities[dist.city].name));
      if (W.isLand(k)) lines.push(esc(cap(W.terrain[k]) + (D.meta.fcode[W.H.f[k]] ? ", " + D.meta.fcode[W.H.f[k]] : "") + (W.H.rv[k] ? ", river" : "")) + " · " + CIV.fmt(W.H.e[k], "m"));
      if (L && (L.hex || L.county || L.hexFn)) { var v = lensValue(L, k); lines.push(esc(L.name) + ': <b class="tv">' + CIV.fmt(v, L.fmt) + "</b>" + (L.unit ? " " + esc(L.unit) : "")); }
      if (W.isLand(k)) lines.push('<span class="ty"><i class="y-food">' + W.H.food[k] + '</i><i class="y-prod">' + W.H.prod[k] + '</i><i class="y-gold">' + W.H.gold[k] + '</i><i class="y-sci">' + W.H.sci[k] + '</i><i class="y-cul">' + W.H.cul[k] + '</i><i class="y-faith">' + W.H.faith[k] + "</i></span>");
      tip.innerHTML = lines.join("<br>");
    } else { tip.hidden = true; return; }
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(window.innerWidth - w - 8, e.clientX + 16) + "px";
    tip.style.top = Math.min(window.innerHeight - h - 8, e.clientY + 16) + "px";
  }

  function click(p) {
    var ci = R.bannerAt(p[0], p[1]);
    if (ci >= 0) { showCity(ci, true); return; }
    var w = R.toWorld(p[0], p[1]), k = W.pick(w[0], w[1]);
    if (k < 0) return;
    var dist = ui.districtAt[k];
    var centre = D.cities.findIndex(function (c) { return c.hex === k; });
    if (centre >= 0) { showCity(centre, false); return; }
    if (dist && R.cam.z * W.R > 13) { showCity(dist.city, false); return; }
    var c = W.H.c[k];
    if (c >= 0) showCounty(D.counties.fips[c], false, k);
  }

  function loop(now) {
    if (anim) anim(now);
    if (dirty) { dirty = false; R.draw(ui); }
    requestAnimationFrame(loop);
  }

  load().then(start).catch(function (e) {
    $("ldSub").textContent = "Could not load the map data: " + e.message + ". Serve this folder over HTTP (for example: python3 -m http.server) rather than opening the file directly.";
    $("loading").classList.add("err");
  });
  window.CIV_APP = { ui: ui, D: D, showCity: showCity, showCounty: showCounty, setLens: setLens, showAdvisors: showAdvisors, get R() { return R; }, get W() { return W; } };
})(window.CIV);
