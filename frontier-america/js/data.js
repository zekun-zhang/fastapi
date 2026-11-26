// Frontier: America — static game data (geography, rules tables).
// Pure data, no DOM. Shared by the browser game and the headless simulator.
var FA = (typeof FA !== "undefined") ? FA : {};

FA.GEO = {
  // Bounding box of the playable map (contiguous United States).
  lonMin: -125.5, lonMax: -66.0, latMin: 24.3, latMax: 49.6,

  // Rough outline of the contiguous US, [lon, lat], clockwise from the
  // Olympic Peninsula. The Canadian border runs along the north shores of
  // the Great Lakes so the lakes themselves can be carved out below.
  outline: [
    [-124.7, 48.4], [-124.2, 47.2], [-124.0, 46.3], [-123.9, 45.2], [-124.1, 43.6],
    [-124.4, 42.0], [-124.2, 41.0], [-124.4, 40.4], [-123.7, 39.0], [-123.0, 38.0],
    [-122.5, 37.6], [-122.4, 37.1], [-121.9, 36.6], [-121.4, 35.8], [-120.7, 35.0],
    [-120.5, 34.5], [-119.3, 34.3], [-118.5, 34.0], [-117.9, 33.6], [-117.2, 32.6],
    [-114.7, 32.7], [-111.0, 31.3], [-108.2, 31.3], [-108.2, 31.8], [-106.5, 31.8],
    [-105.0, 30.7], [-104.5, 29.6], [-103.1, 28.97], [-102.4, 29.8], [-101.4, 29.8],
    [-100.3, 28.3], [-99.5, 27.5], [-99.1, 26.5], [-97.4, 25.9], [-97.3, 26.6],
    [-97.4, 27.8], [-96.6, 28.4], [-95.0, 29.2], [-93.8, 29.7], [-92.3, 29.6],
    [-91.0, 29.2], [-89.4, 28.9], [-89.2, 29.4], [-89.6, 30.2], [-88.4, 30.4],
    [-87.4, 30.3], [-86.0, 30.4], [-85.3, 29.7], [-84.5, 29.9], [-83.6, 29.6],
    [-82.8, 28.8], [-82.7, 27.6], [-82.2, 26.7], [-81.8, 26.1], [-81.1, 25.2],
    [-80.4, 25.2], [-80.1, 25.8], [-80.0, 26.8], [-80.6, 28.4], [-81.0, 29.3],
    [-81.4, 30.4], [-81.2, 31.5], [-80.6, 32.3], [-79.9, 32.7], [-79.0, 33.5],
    [-78.0, 33.9], [-77.3, 34.5], [-76.5, 34.8], [-75.5, 35.3], [-75.7, 36.3],
    [-75.9, 36.9], [-75.4, 38.0], [-75.0, 38.6], [-74.9, 39.0], [-74.2, 39.7],
    [-73.9, 40.5], [-73.0, 40.8], [-71.9, 41.1], [-70.6, 41.5], [-69.95, 41.7],
    [-70.5, 42.1], [-70.9, 42.6], [-70.6, 43.1], [-70.2, 43.7], [-69.0, 44.1],
    [-67.0, 44.8], [-67.8, 45.7], [-67.8, 47.1], [-68.6, 47.3], [-69.2, 47.45],
    [-70.3, 46.3], [-71.5, 45.0], [-74.8, 45.0], [-75.8, 44.5], [-76.4, 44.2],
    [-77.6, 44.1], [-79.2, 43.5], [-79.9, 43.2], [-80.4, 43.9], [-80.9, 45.0],
    [-81.6, 45.9], [-83.6, 46.1], [-84.5, 46.5], [-84.9, 47.5], [-86.4, 48.7],
    [-88.4, 48.5], [-89.6, 48.0], [-91.5, 48.1], [-93.0, 48.6], [-94.8, 48.8],
    [-95.2, 49.0], [-104.0, 49.0], [-111.0, 49.0], [-117.0, 49.0], [-123.0, 49.0],
    [-122.8, 48.2], [-123.4, 48.15],
  ],

  lakes: [
    // Lake Superior
    [[-92.1, 46.75], [-90.4, 46.6], [-88.3, 47.3], [-87.5, 46.5], [-86.0, 46.7], [-84.6, 46.5],
     [-84.8, 47.5], [-86.4, 48.6], [-88.5, 48.4], [-89.5, 48.0], [-91.0, 47.3]],
    // Lake Michigan
    [[-87.8, 41.7], [-87.0, 41.7], [-86.4, 42.5], [-86.2, 43.6], [-86.4, 44.6], [-85.5, 45.3],
     [-84.8, 45.8], [-86.0, 46.0], [-87.2, 45.5], [-87.7, 44.6], [-87.8, 43.6], [-87.9, 42.6]],
    // Lake Huron
    [[-84.3, 45.9], [-83.5, 45.1], [-83.3, 44.1], [-82.5, 43.1], [-81.7, 43.4], [-81.6, 44.4],
     [-80.5, 45.0], [-81.2, 45.8], [-83.0, 46.0]],
    // Lake Erie
    [[-83.4, 41.7], [-81.7, 41.45], [-80.3, 41.9], [-78.9, 42.85], [-80.4, 42.7], [-82.4, 42.1]],
    // Lake Ontario
    [[-79.8, 43.25], [-78.8, 43.3], [-76.4, 43.45], [-76.2, 44.15], [-77.6, 43.95], [-79.4, 43.75]],
    // Great Salt Lake
    [[-112.9, 41.6], [-112.2, 41.6], [-112.0, 41.0], [-112.6, 40.8], [-113.0, 41.1]],
  ],

  // Mountain ridges: polyline, influence width (degrees), peak height.
  ridges: [
    { pts: [[-114.5, 49.2], [-112.6, 47.5], [-111.0, 45.5], [-110.0, 44.2], [-109.0, 42.8], [-107.0, 40.5], [-106.2, 38.5], [-105.6, 36.5], [-105.6, 34.8]], w: 2.4, h: 1.0 },
    { pts: [[-117.0, 49.0], [-116.0, 47.0], [-115.2, 45.2], [-114.3, 44.3]], w: 1.7, h: 0.85 },
    { pts: [[-108.5, 39.2], [-107.8, 37.7], [-107.0, 37.2]], w: 1.4, h: 0.95 },
    { pts: [[-111.6, 42.0], [-111.5, 39.5], [-112.0, 38.0]], w: 1.0, h: 0.8 },
    { pts: [[-121.4, 49.0], [-121.6, 47.0], [-121.8, 45.3], [-122.0, 43.5], [-122.0, 41.5], [-121.2, 40.2], [-120.1, 38.8], [-118.9, 37.2], [-118.2, 35.6]], w: 1.3, h: 1.0 },
    { pts: [[-123.6, 47.8], [-123.4, 47.6]], w: 0.8, h: 0.9 },
    { pts: [[-123.6, 42.5], [-122.8, 41.0]], w: 1.0, h: 0.7 },
    { pts: [[-117.2, 34.3], [-116.6, 33.6]], w: 0.8, h: 0.75 },
    { pts: [[-69.5, 45.6], [-71.4, 44.2], [-73.2, 43.7], [-74.3, 44.0], [-74.6, 42.3], [-76.5, 41.2], [-78.5, 39.6], [-80.0, 38.2], [-81.7, 36.5], [-83.6, 35.4], [-84.6, 34.5]], w: 1.4, h: 0.72 },
    { pts: [[-94.5, 36.0], [-92.3, 36.6], [-91.0, 37.2]], w: 1.1, h: 0.5 },
    { pts: [[-103.7, 44.4], [-103.5, 43.6]], w: 0.6, h: 0.62 },
    { pts: [[-110.0, 34.6], [-109.0, 33.6]], w: 1.0, h: 0.55 },
    { pts: [[-105.8, 33.5], [-104.8, 32.0]], w: 0.8, h: 0.55 },
  ],

  rivers: {
    Mississippi: [[-95.2, 47.2], [-94.2, 46.3], [-93.2, 45.0], [-91.9, 44.3], [-91.2, 43.4], [-90.7, 42.2], [-91.1, 40.6], [-90.2, 38.6], [-89.4, 37.1], [-89.9, 35.6], [-90.9, 34.2], [-91.1, 32.6], [-91.5, 31.2], [-91.2, 30.5], [-90.1, 29.95], [-89.3, 29.2]],
    Missouri: [[-111.4, 47.4], [-109.0, 47.7], [-106.0, 48.0], [-103.0, 47.9], [-101.0, 47.4], [-100.6, 46.0], [-100.3, 44.4], [-98.5, 43.0], [-97.4, 42.8], [-96.4, 42.5], [-95.9, 41.3], [-95.3, 40.0], [-94.6, 39.1], [-93.0, 39.3], [-92.2, 38.6], [-90.3, 38.8]],
    Ohio: [[-80.0, 40.4], [-80.8, 39.7], [-81.6, 39.3], [-82.6, 38.6], [-84.5, 39.1], [-85.8, 38.2], [-87.0, 37.9], [-88.0, 37.6], [-89.1, 37.0]],
    Tennessee: [[-83.9, 35.95], [-85.3, 35.05], [-86.6, 34.6], [-88.0, 35.0], [-88.2, 36.5], [-88.5, 37.0]],
    Arkansas: [[-106.2, 39.0], [-104.6, 38.25], [-102.5, 38.05], [-99.6, 37.9], [-97.3, 37.7], [-96.0, 36.2], [-94.4, 35.4], [-92.3, 34.75], [-91.1, 33.9]],
    Red: [[-101.5, 34.8], [-99.0, 34.2], [-96.5, 33.8], [-94.0, 33.5], [-93.7, 32.5], [-92.4, 31.3], [-91.6, 31.0]],
    RioGrande: [[-106.7, 37.7], [-106.1, 36.5], [-106.6, 35.1], [-106.8, 33.0], [-106.5, 31.8], [-105.0, 30.7], [-104.5, 29.6], [-103.1, 29.0], [-101.4, 29.8], [-100.3, 28.4], [-99.5, 27.5], [-97.2, 25.9]],
    Colorado: [[-105.8, 40.2], [-107.3, 39.6], [-108.6, 39.1], [-109.6, 38.6], [-110.5, 37.6], [-111.6, 36.9], [-112.4, 36.2], [-113.7, 36.1], [-114.6, 35.2], [-114.6, 33.8], [-114.7, 32.7]],
    Columbia: [[-117.6, 49.0], [-118.3, 47.9], [-119.5, 47.6], [-119.9, 46.6], [-119.1, 46.1], [-120.9, 45.6], [-122.7, 45.6], [-123.9, 46.2]],
    Snake: [[-110.6, 44.2], [-111.9, 43.5], [-113.3, 42.6], [-115.0, 42.9], [-116.8, 43.8], [-116.9, 45.6], [-117.1, 46.4], [-118.9, 46.2]],
    Sacramento: [[-122.4, 40.6], [-122.0, 39.6], [-121.5, 38.6], [-121.9, 38.05]],
    SanJoaquin: [[-119.7, 36.8], [-120.6, 37.4], [-121.3, 37.95], [-121.9, 38.05]],
    Hudson: [[-74.0, 43.7], [-73.7, 42.7], [-73.9, 41.7], [-74.0, 40.7]],
    Platte: [[-105.0, 39.8], [-104.0, 40.6], [-102.0, 41.0], [-100.8, 41.1], [-98.5, 40.8], [-96.6, 41.0], [-95.9, 41.0]],
    Brazos: [[-101.5, 33.3], [-99.5, 33.0], [-97.4, 31.8], [-96.5, 30.6], [-95.4, 29.0]],
    Susquehanna: [[-75.9, 42.3], [-76.8, 41.2], [-76.9, 40.3], [-76.1, 39.6]],
    Savannah: [[-83.1, 34.7], [-82.0, 33.5], [-81.1, 32.1]],
    Alabama: [[-86.3, 32.4], [-87.5, 32.0], [-88.0, 30.7]],
  },

  // Real places. When a city is founded it takes the name of the nearest
  // place that has not been used yet.
  places: [
    ["Seattle", -122.33, 47.61], ["Tacoma", -122.44, 47.25], ["Spokane", -117.43, 47.66], ["Yakima", -120.51, 46.60],
    ["Portland", -122.68, 45.52], ["Eugene", -123.09, 44.05], ["Bend", -121.31, 44.06], ["Medford", -122.87, 42.33],
    ["Boise", -116.20, 43.62], ["Pocatello", -112.45, 42.87], ["Sacramento", -121.49, 38.58], ["San Francisco", -122.42, 37.77],
    ["San Jose", -121.89, 37.34], ["Fresno", -119.79, 36.74], ["Los Angeles", -118.24, 34.05], ["San Diego", -117.16, 32.72],
    ["Santa Barbara", -119.70, 34.42], ["Bakersfield", -119.02, 35.37], ["Redding", -122.39, 40.59], ["Eureka", -124.16, 40.80],
    ["Reno", -119.81, 39.53], ["Las Vegas", -115.14, 36.17], ["Elko", -115.76, 40.83], ["Salt Lake City", -111.89, 40.76],
    ["Provo", -111.66, 40.23], ["St. George", -113.58, 37.10], ["Phoenix", -112.07, 33.45], ["Tucson", -110.97, 32.22],
    ["Flagstaff", -111.65, 35.20], ["Yuma", -114.62, 32.69], ["Albuquerque", -106.65, 35.08], ["Santa Fe", -105.94, 35.69],
    ["Las Cruces", -106.76, 32.31], ["Roswell", -104.52, 33.39], ["El Paso", -106.44, 31.76], ["Denver", -104.99, 39.74],
    ["Colorado Springs", -104.82, 38.83], ["Grand Junction", -108.55, 39.06], ["Durango", -107.88, 37.28], ["Cheyenne", -104.82, 41.14],
    ["Casper", -106.31, 42.87], ["Jackson Hole", -110.76, 43.48], ["Billings", -108.50, 45.78], ["Helena", -112.04, 46.59],
    ["Missoula", -114.00, 46.87], ["Great Falls", -111.30, 47.50], ["Bismarck", -100.78, 46.81], ["Fargo", -96.79, 46.88],
    ["Minot", -101.30, 48.23], ["Rapid City", -103.23, 44.08], ["Sioux Falls", -96.73, 43.55], ["Pierre", -100.35, 44.37],
    ["Omaha", -95.93, 41.26], ["Lincoln", -96.70, 40.81], ["North Platte", -100.77, 41.12], ["Wichita", -97.34, 37.69],
    ["Topeka", -95.68, 39.05], ["Dodge City", -100.02, 37.75], ["Kansas City", -94.58, 39.10], ["St. Louis", -90.20, 38.63],
    ["Springfield", -93.29, 37.21], ["Oklahoma City", -97.52, 35.47], ["Tulsa", -95.99, 36.15], ["Amarillo", -101.83, 35.22],
    ["Lubbock", -101.86, 33.58], ["Dallas", -96.80, 32.78], ["Fort Worth", -97.33, 32.76], ["Austin", -97.74, 30.27],
    ["San Antonio", -98.49, 29.42], ["Houston", -95.37, 29.76], ["Corpus Christi", -97.40, 27.80], ["Laredo", -99.51, 27.53],
    ["Midland", -102.08, 32.00], ["Abilene", -99.73, 32.45], ["Little Rock", -92.29, 34.75], ["Shreveport", -93.75, 32.53],
    ["New Orleans", -90.07, 29.95], ["Baton Rouge", -91.15, 30.45], ["Lafayette", -92.02, 30.22], ["Jackson", -90.18, 32.30],
    ["Memphis", -90.05, 35.15], ["Nashville", -86.78, 36.16], ["Knoxville", -83.92, 35.96], ["Chattanooga", -85.31, 35.05],
    ["Birmingham", -86.80, 33.52], ["Mobile", -88.04, 30.69], ["Montgomery", -86.30, 32.37], ["Atlanta", -84.39, 33.75],
    ["Savannah", -81.10, 32.08], ["Jacksonville", -81.66, 30.33], ["Tallahassee", -84.28, 30.44], ["Tampa", -82.46, 27.95],
    ["Orlando", -81.38, 28.54], ["Miami", -80.19, 25.76], ["Pensacola", -87.22, 30.42], ["Charleston", -79.93, 32.78],
    ["Columbia", -81.03, 34.00], ["Charlotte", -80.84, 35.23], ["Raleigh", -78.64, 35.78], ["Wilmington", -77.94, 34.23],
    ["Norfolk", -76.29, 36.85], ["Richmond", -77.44, 37.54], ["Roanoke", -79.94, 37.27], ["Washington", -77.04, 38.91],
    ["Baltimore", -76.61, 39.29], ["Philadelphia", -75.17, 39.95], ["Pittsburgh", -79.99, 40.44], ["Harrisburg", -76.88, 40.27],
    ["New York", -74.01, 40.71], ["Albany", -73.76, 42.65], ["Buffalo", -78.88, 42.89], ["Syracuse", -76.15, 43.05],
    ["Boston", -71.06, 42.36], ["Providence", -71.41, 41.82], ["Hartford", -72.68, 41.76], ["Burlington", -73.21, 44.48],
    ["Bangor", -68.77, 44.80], ["Augusta", -69.78, 44.31], ["Concord", -71.54, 43.21], ["Cleveland", -81.69, 41.50],
    ["Columbus", -83.00, 39.96], ["Cincinnati", -84.51, 39.10], ["Toledo", -83.54, 41.65], ["Detroit", -83.05, 42.33],
    ["Grand Rapids", -85.67, 42.96], ["Marquette", -87.40, 46.55], ["Traverse City", -85.62, 44.76], ["Chicago", -87.63, 41.88],
    ["Peoria", -89.59, 40.69], ["Indianapolis", -86.16, 39.77], ["Fort Wayne", -85.14, 41.08], ["Louisville", -85.76, 38.25],
    ["Lexington", -84.50, 38.04], ["Milwaukee", -87.91, 43.04], ["Madison", -89.40, 43.07], ["Green Bay", -88.02, 44.51],
    ["Minneapolis", -93.27, 44.98], ["Duluth", -92.10, 46.79], ["Des Moines", -93.61, 41.59], ["Cedar Rapids", -91.67, 41.98],
    ["La Crosse", -91.24, 43.80], ["Evansville", -87.57, 37.97], ["Huntsville", -86.59, 34.73], ["Asheville", -82.55, 35.60],
    ["Erie", -80.09, 42.13], ["Scranton", -75.66, 41.41], ["Wheeling", -80.72, 40.06], ["Bemidji", -94.88, 47.47],
    ["Williston", -103.62, 48.15], ["Kalispell", -114.31, 48.20], ["Klamath Falls", -121.78, 42.22], ["Ely", -114.89, 39.25],
    ["Moab", -109.55, 38.57], ["Gallup", -108.74, 35.53], ["Odessa", -102.37, 31.85], ["Waco", -97.15, 31.55],
    ["Tyler", -95.30, 32.35], ["Joplin", -94.51, 37.08], ["Salina", -97.61, 38.84], ["Grand Island", -98.34, 40.92],
    ["Scottsbluff", -103.67, 41.87], ["Sheridan", -106.96, 44.80], ["Idaho Falls", -112.03, 43.49], ["Twin Falls", -114.46, 42.56],
  ],
};

FA.TERRAIN = {
  ocean:     { name: "Ocean",     f: 1, p: 0, g: 0, cost: 99, water: true, def: 0,    color: "#1d4f7a" },
  coast:     { name: "Coast",     f: 1, p: 0, g: 1, cost: 99, water: true, def: 0,    color: "#2f78a8" },
  lake:      { name: "Lake",      f: 2, p: 0, g: 1, cost: 99, water: true, def: 0,    color: "#3a8cc0" },
  grassland: { name: "Grassland", f: 2, p: 0, g: 0, cost: 1,  def: 0,    color: "#6aa84f" },
  plains:    { name: "Plains",    f: 1, p: 1, g: 0, cost: 1,  def: 0,    color: "#b5b553" },
  desert:    { name: "Desert",    f: 0, p: 0, g: 0, cost: 1,  def: 0,    color: "#d9c27e" },
  forest:    { name: "Forest",    f: 1, p: 2, g: 0, cost: 2,  def: 0.25, color: "#3f7a3a" },
  marsh:     { name: "Marsh",     f: 1, p: 0, g: 0, cost: 2,  def: -0.15, color: "#5f8f6e" },
  hills:     { name: "Hills",     f: 1, p: 2, g: 0, cost: 2,  def: 0.25, color: "#9c8a5a" },
  mountains: { name: "Mountains", f: 0, p: 0, g: 0, cost: 99, def: 0,    color: "#7c746c", impassable: true },
};

FA.RESOURCES = {
  wheat:  { name: "Wheat",  f: 2, p: 0, g: 0, glyph: "W", color: "#f2d36b" },
  cattle: { name: "Cattle", f: 1, p: 1, g: 0, glyph: "C", color: "#c98d5b" },
  horses: { name: "Horses", f: 0, p: 2, g: 0, glyph: "H", color: "#a86f43" },
  fish:   { name: "Fish",   f: 2, p: 0, g: 1, glyph: "F", color: "#9fe0ff" },
  gold:   { name: "Gold",   f: 0, p: 0, g: 4, glyph: "$", color: "#ffd700" },
  silver: { name: "Silver", f: 0, p: 1, g: 2, glyph: "S", color: "#dde3ea" },
  coal:   { name: "Coal",   f: 0, p: 3, g: 0, glyph: "K", color: "#333333", tech: "industrialization" },
  oil:    { name: "Oil",    f: 0, p: 4, g: 1, glyph: "O", color: "#111111", tech: "combustion" },
  cotton: { name: "Cotton", f: 0, p: 0, g: 3, glyph: "T", color: "#ffffff" },
  timber: { name: "Timber", f: 0, p: 2, g: 1, glyph: "L", color: "#6b4a2b" },
};

FA.IMPROVEMENTS = {
  farm:   { name: "Farm",        turns: 4, f: 1, p: 0, g: 0 },
  mine:   { name: "Mine",        turns: 5, f: 0, p: 2, g: 0, tech: "mining" },
  mill:   { name: "Lumber Mill", turns: 5, f: 0, p: 1, g: 0, tech: "engineering" },
  ranch:  { name: "Ranch",       turns: 4, f: 1, p: 1, g: 0, tech: "husbandry" },
};

// cls: civilian | melee | ranged | mounted | siege | recon
FA.UNITS = {
  settler:   { name: "Settler",   abbr: "Se", cost: 55,  str: 0,  moves: 2, cls: "civilian" },
  worker:    { name: "Worker",    abbr: "Wk", cost: 35,  str: 0,  moves: 2, cls: "civilian" },
  scout:     { name: "Scout",     abbr: "Sc", cost: 20,  str: 4,  moves: 3, cls: "recon", obsolete: "militaryscience" },
  warrior:   { name: "Warrior",   abbr: "Wa", cost: 30,  str: 8,  moves: 2, cls: "melee", obsolete: "bronze" },
  archer:    { name: "Archer",    abbr: "Ar", cost: 35,  str: 5,  rstr: 8,  range: 2, moves: 2, cls: "ranged", tech: "archery", obsolete: "gunpowder" },
  spearman:  { name: "Spearman",  abbr: "Sp", cost: 45,  str: 11, moves: 2, cls: "melee", tech: "bronze", antiMounted: 0.5, obsolete: "gunpowder" },
  horseman:  { name: "Horseman",  abbr: "Ho", cost: 50,  str: 12, moves: 4, cls: "mounted", tech: "husbandry", obsolete: "militaryscience" },
  swordsman: { name: "Swordsman", abbr: "Sw", cost: 60,  str: 15, moves: 2, cls: "melee", tech: "iron", obsolete: "gunpowder" },
  catapult:  { name: "Catapult",  abbr: "Ca", cost: 65,  str: 6,  rstr: 13, range: 2, moves: 2, cls: "siege", tech: "mathematics", vsCity: 0.75, obsolete: "metallurgy" },
  musketman: { name: "Musketman", abbr: "Mu", cost: 90,  str: 22, moves: 2, cls: "melee", tech: "gunpowder", obsolete: "rifling" },
  cannon:    { name: "Cannon",    abbr: "Cn", cost: 105, str: 10, rstr: 24, range: 2, moves: 2, cls: "siege", tech: "metallurgy", vsCity: 0.75, obsolete: "combustion" },
  cavalry:   { name: "Cavalry",   abbr: "Cv", cost: 115, str: 28, moves: 4, cls: "mounted", tech: "militaryscience", obsolete: "combustion" },
  rifleman:  { name: "Rifleman",  abbr: "Ri", cost: 125, str: 34, moves: 2, cls: "melee", tech: "rifling", obsolete: "electricity" },
  infantry:  { name: "Infantry",  abbr: "In", cost: 160, str: 50, moves: 2, cls: "melee", tech: "electricity" },
  artillery: { name: "Artillery", abbr: "At", cost: 170, str: 16, rstr: 42, range: 3, moves: 2, cls: "siege", tech: "combustion", vsCity: 0.75 },
  tank:      { name: "Tank",      abbr: "Tk", cost: 190, str: 62, moves: 4, cls: "mounted", tech: "combustion" },
};

// Buildings: flat yields + percentage bonuses.
FA.BUILDINGS = {
  granary:    { name: "Granary",       cost: 55,  f: 2, tech: "pottery", upkeep: 1, desc: "+2 food" },
  library:    { name: "Library",       cost: 70,  s: 2, sPct: 0.25, tech: "writing", upkeep: 1, desc: "+2 science, +25% science" },
  barracks:   { name: "Barracks",      cost: 60,  tech: "bronze", upkeep: 1, desc: "New units are veterans (+25% strength)" },
  walls:      { name: "Walls",         cost: 65,  tech: "masonry", upkeep: 1, cityDef: 6, cityHp: 100, desc: "+6 city strength, +100 city HP" },
  market:     { name: "Market",        cost: 85,  g: 2, gPct: 0.25, tech: "currency", upkeep: 0, desc: "+2 gold, +25% gold" },
  workshop:   { name: "Workshop",      cost: 90,  p: 2, pPct: 0.1, tech: "engineering", upkeep: 1, desc: "+2 production, +10% production" },
  harbor:     { name: "Harbor",        cost: 85,  tech: "sailing", upkeep: 1, coastal: true, desc: "+1 food on worked water tiles" },
  university: { name: "University",    cost: 140, s: 3, sPct: 0.33, tech: "education", upkeep: 2, desc: "+3 science, +33% science" },
  bank:       { name: "Bank",          cost: 130, g: 3, gPct: 0.25, tech: "banking", upkeep: 0, desc: "+3 gold, +25% gold" },
  castle:     { name: "Fort",          cost: 110, tech: "gunpowder", upkeep: 1, cityDef: 10, cityHp: 100, needs: "walls", desc: "+10 city strength, +100 city HP" },
  factory:    { name: "Factory",       cost: 200, p: 4, pPct: 0.25, tech: "industrialization", upkeep: 3, desc: "+4 production, +25% production" },
  hospital:   { name: "Hospital",      cost: 170, f: 4, tech: "medicine", upkeep: 2, desc: "+4 food" },
  railyard:   { name: "Rail Depot",    cost: 160, p: 2, g: 2, tech: "railroad", upkeep: 1, desc: "+2 production, +2 gold" },
  powerplant: { name: "Power Plant",   cost: 230, pPct: 0.25, tech: "electricity", upkeep: 3, desc: "+25% production" },
  stock:      { name: "Stock Exchange",cost: 210, g: 4, gPct: 0.33, tech: "economics", upkeep: 0, desc: "+4 gold, +33% gold" },
  lab:        { name: "Research Lab",  cost: 250, s: 4, sPct: 0.5, tech: "computers", upkeep: 3, desc: "+4 science, +50% science" },
};

FA.PROJECTS = {
  launch: { name: "Orbital Launch", cost: 1500, tech: "rocketry", desc: "Put the first crewed station in orbit. Winning project." },
};

// col = column in the tech tree view.
FA.TECHS = {
  agriculture:      { name: "Agriculture",       cost: 0,   col: 0, req: [] },
  pottery:          { name: "Pottery",           cost: 35,  col: 1, req: ["agriculture"] },
  husbandry:        { name: "Animal Husbandry",  cost: 35,  col: 1, req: ["agriculture"] },
  archery:          { name: "Archery",           cost: 35,  col: 1, req: ["agriculture"] },
  mining:           { name: "Mining",            cost: 35,  col: 1, req: ["agriculture"] },
  sailing:          { name: "Sailing",           cost: 50,  col: 2, req: ["pottery"] },
  writing:          { name: "Writing",           cost: 55,  col: 2, req: ["pottery"] },
  bronze:           { name: "Bronze Working",    cost: 55,  col: 2, req: ["mining"] },
  masonry:          { name: "Masonry",           cost: 55,  col: 2, req: ["mining"] },
  iron:             { name: "Iron Working",      cost: 95,  col: 3, req: ["bronze"] },
  mathematics:      { name: "Mathematics",       cost: 95,  col: 3, req: ["writing", "archery"] },
  currency:         { name: "Currency",          cost: 95,  col: 3, req: ["writing", "bronze"] },
  engineering:      { name: "Engineering",       cost: 150, col: 4, req: ["mathematics", "masonry"] },
  education:        { name: "Education",         cost: 170, col: 4, req: ["currency", "mathematics"] },
  gunpowder:        { name: "Gunpowder",         cost: 210, col: 5, req: ["iron", "engineering"] },
  banking:          { name: "Banking",           cost: 230, col: 5, req: ["education"] },
  metallurgy:       { name: "Metallurgy",        cost: 290, col: 6, req: ["gunpowder"] },
  medicine:         { name: "Medicine",          cost: 290, col: 6, req: ["education", "sailing"] },
  industrialization:{ name: "Industrialization", cost: 360, col: 7, req: ["banking", "metallurgy"] },
  militaryscience:  { name: "Military Science",  cost: 360, col: 7, req: ["metallurgy", "husbandry"] },
  railroad:         { name: "Railroad",          cost: 420, col: 8, req: ["industrialization"] },
  rifling:          { name: "Rifling",           cost: 420, col: 8, req: ["militaryscience", "industrialization"] },
  economics:        { name: "Economics",         cost: 420, col: 8, req: ["banking", "industrialization"] },
  electricity:      { name: "Electricity",       cost: 520, col: 9, req: ["railroad", "medicine"] },
  combustion:       { name: "Combustion",        cost: 560, col: 9, req: ["railroad", "rifling"] },
  computers:        { name: "Computers",         cost: 680, col: 10, req: ["electricity", "economics"] },
  rocketry:         { name: "Rocketry",          cost: 760, col: 11, req: ["computers", "combustion"] },
};

FA.ERAS = ["Ancient", "Ancient", "Ancient", "Classical", "Classical", "Medieval", "Medieval", "Industrial", "Industrial", "Modern", "Modern", "Space"];

// Fictional factions, each rooted in a real region of the US.
FA.FACTIONS = [
  { key: "cascadia", name: "Cascadia",              adj: "Cascadian",  color: "#19b3a6", start: [-122.5, 47.0], aggr: 0.4, bare: true },
  { key: "golden",   name: "Golden Coast Republic", adj: "Golden",     color: "#e8b923", start: [-121.3, 38.0], aggr: 0.5 },
  { key: "mesa",     name: "Mesa Dominion",         adj: "Mesan",      color: "#d2691e", start: [-111.5, 33.6], aggr: 0.7 },
  { key: "rockies",  name: "High Country Compact",  adj: "Highland",   color: "#8e6bd6", start: [-104.9, 39.9], aggr: 0.6 },
  { key: "lonestar", name: "Lone Star Union",       adj: "Lone Star",  color: "#d63a3a", start: [-97.2, 31.0],  aggr: 0.8 },
  { key: "prairie",  name: "Prairie Alliance",      adj: "Prairie",    color: "#a3d14b", start: [-96.4, 41.0],  aggr: 0.5 },
  { key: "lakes",    name: "Great Lakes Federation",adj: "Lakes",      color: "#3b82f6", start: [-87.9, 41.6],  aggr: 0.6 },
  { key: "gulf",     name: "Gulf Coast League",     adj: "Gulf",       color: "#2eaa4f", start: [-86.0, 33.0],  aggr: 0.6 },
  { key: "atlantic", name: "Atlantic Commonwealth", adj: "Atlantic",   color: "#e0559b", start: [-75.6, 40.3],  aggr: 0.5 },
];

// Nation names with the right article: "the Lone Star Union", but "Cascadia".
FA.the = function (p) { return (p.bare ? "" : "the ") + p.name; };
FA.The = function (p) { return (p.bare ? "" : "The ") + p.name; };

FA.CONFIG = {
  maxTurns: 330,
  cityMinDist: 4,
  baseSight: 2,
  unitHp: 100,
  cityBaseHp: 200,
};

if (typeof module !== "undefined") module.exports = FA;
