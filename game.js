/* Pandacorn Dash — a one-button auto-runner in the spirit of Geometry Dash.
 * Vanilla JS, one classic script. The page defines window.GAME = {title, rules, slots, assets}. */
(function () {
  "use strict";

  /* 1. SETUP - canvas, host config, defaults */
  var BUILD_ID = "2026-12-20g";
  window.__build = BUILD_ID;
  var GAME = (typeof window !== "undefined" && window.GAME) || {};

  var DEFAULTS = {
    duration: 60,
    hearts: 2,
    speedStart: 360,
    speedEnd: 560,
    gravity: 2200,
    jumpVelocity: 830,
    doubleJumpVelocity: 720,
    shieldSeconds: 4,
    sushiPoints: 1,
    pineapplePoints: 3,
    flyPoints: 2,
    heroSize: 84,
    heroHalfWidth: 22,
    heroHalfHeight: 26,
    blockSize: 64,
    spikeSize: 48,
    pickupSize: 44,
  };

  /* 2. RULES — every gameplay value lives here, read from GAME.rules
   *    (falling back to DEFAULTS). Edit this section to change gameplay. */
  var R = resolveRules(GAME.rules || {}, DEFAULTS);
  function resolveRules(rules, def) {
    var out = {};
    var key;
    for (key in def) out[key] = def[key];
    for (key in rules) {
      if (key in def) out[key] = num(rules[key], def[key]);
    }
    out.duration = Math.max(5, out.duration);
    out.hearts = Math.max(1, Math.round(out.hearts));
    out.heroSize = Math.max(32, out.heroSize);
    out.blockSize = Math.max(32, out.blockSize);
    return out;
  }
  function num(v, fallback) {
    var n = Number(v);
    return isFinite(n) ? n : fallback;
  }

  // Canvas: reuse an existing #game canvas, otherwise create one.
  var canvas = document.getElementById("game");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "game";
    canvas.tabIndex = 0;
    canvas.style.display = "block";
    canvas.style.width = "100vw";
    canvas.style.height = "100vh";
    canvas.style.touchAction = "none";
    canvas.style.webkitTapHighlightColor = "transparent";
    canvas.style.outline = "none";
    canvas.style.background = "#000";
    (document.body || document.documentElement).appendChild(canvas);
  }
  // Mobile game UI: disable text selection, callouts, and double-tap zoom
  // everywhere except text-entry controls, where selection must still work.
  var inputStyle = document.createElement("style");
  inputStyle.textContent =
    "*{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}" +
    "html,body,body *{touch-action:manipulation}" +
    "input,textarea,[contenteditable='true']{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}" +
    "canvas{touch-action:none}";
  (document.head || document.documentElement).appendChild(inputStyle);
  document.addEventListener("selectstart", function (e) {
    var t = e.target;
    if (
      t &&
      (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
    )
      return;
    e.preventDefault();
  });
  document.addEventListener("dblclick", function (e) {
    var t = e.target;
    if (
      t &&
      (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
    )
      return;
    e.preventDefault();
  });
  document.addEventListener(
    "gesturestart",
    function (e) {
      e.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener("contextmenu", function (e) {
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    e.preventDefault();
  });

  var ctx = canvas.getContext("2d");

  var ASSETS = GAME.assets || {};
  var SLOTS = GAME.slots || {};
  var TITLE = GAME.title || "Pandacorn Dash";

  var TAU = Math.PI * 2;
  var clamp = function (v, a, b) {
    return v < a ? a : v > b ? b : v;
  };
  var lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  /* 500 levels, generated from six theme templates. Each level uses one of
   * the six themes with a difficulty that ramps smoothly from level 1 to 500.
   * A section's obstacle pool is gated by a difficulty threshold, so early
   * levels only draw easy patterns and later levels unlock saws, pits and
   * towers. Levels are deterministic: every player sees the same courses. */
  var PATTERN_MIN_D = {
    block: 0,
    spikes2: 0,
    spikes3: 0.05,
    doubleBlock: 0.08,
    zigzag: 0.1,
    blockRow: 0.15,
    blockSpike: 0.2,
    tripleBlock: 0.22,
    padJump: 0.25,
    floating: 0.26,
    spikeRun: 0.3,
    spikeWave: 0.32,
    pitSingle: 0.35,
    sawSingle: 0.35,
    stairs: 0.38,
    tallSpikes: 0.4,
    blockPit: 0.4,
    spikePit: 0.42,
    plateau: 0.45,
    pitWide: 0.45,
    pitSpike: 0.48,
    padPit: 0.5,
    sawPair: 0.5,
    sawPit: 0.5,
    islands: 0.52,
    sawBlock: 0.55,
    sawRun: 0.55,
    blockSaw: 0.58,
    twinTower: 0.6,
    doublePit: 0.6,
    bounceGap: 0.62,
    sawTall: 0.65,
    floatingSaw: 0.66,
    spikeBlock: 0.68,
    spikeTower: 0.7,
    gauntlet: 0.75,
    dashGate: 0.34,
    dashGateSpike: 0.42,
    spikeDashGate: 0.5,
    staircase: 0.18,
    pillars: 0.26,
    bridge: 0.3,
    towerHop: 0.32,
    skybridge: 0.4,
    slideBar: 0.14,
    wallSingle: 0.22,
    rollerRun: 0.3,
    bombSingle: 0.3,
    slideDouble: 0.34,
    droneLane: 0.34,
    wingRun: 0.36,
    gravitySpikes: 0.38,
    waterSwim: 0.4,
    gravityRun: 0.42,
    gravityLong: 0.46,
    hopperRun: 0.44,
    bombPair: 0.46,
    crumbleBridge: 0.34,
    sawPatrol: 0.36,
    doubleWall: 0.5,
  };
  var THEMES = [
    {
      name: "Pineapple Party",
      theme: "pineapple",
      pickup: "slice",
      pickupSize: 52,
      propKinds: ["flower", "lollipop", "pinwheel"],
      music: {
        trans: 0,
        tempoStart: 108,
        tempoEnd: 122,
        lead: "triangle",
        leadVol: 0.06,
        arp: "sine",
        arpVol: 0.034,
      },
      palette: {
        sky: [
          [255, 244, 196],
          [255, 232, 166],
          [255, 214, 150],
        ],
        hills: [
          [190, 232, 160],
          [255, 205, 120],
        ],
        sun: [255, 210, 90],
        ground: [255, 247, 224],
        cloud: [255, 255, 255],
        accent: [255, 140, 90],
        core: [255, 220, 190],
        track: [
          [255, 203, 84],
          [255, 150, 102],
          [146, 214, 130],
          [255, 176, 196],
          [143, 217, 255],
        ],
        stars: 0,
      },
    },
    {
      name: "Wizard Academy",
      theme: "wizard",
      pickup: "wand",
      pickupSize: 52,
      propKinds: ["candle", "lollipop", "pinwheel"],
      music: {
        trans: -2,
        tempoStart: 112,
        tempoEnd: 128,
        lead: "square",
        leadVol: 0.038,
        arp: "triangle",
        arpVol: 0.03,
      },
      palette: {
        sky: [
          [92, 74, 160],
          [126, 102, 196],
          [170, 144, 222],
        ],
        hills: [
          [116, 96, 186],
          [82, 66, 148],
        ],
        sun: [255, 244, 200],
        ground: [240, 234, 255],
        cloud: [216, 206, 245],
        accent: [176, 120, 255],
        core: [228, 206, 255],
        track: [
          [255, 221, 128],
          [186, 160, 255],
          [158, 232, 220],
          [255, 158, 194],
          [143, 190, 255],
        ],
        stars: 0.9,
      },
    },
    {
      name: "Sushi Cafe",
      theme: "sushi",
      pickup: "pickup",
      pickupSize: 52,
      propKinds: ["flower", "lollipop", "pinwheel"],
      music: {
        trans: 2,
        tempoStart: 116,
        tempoEnd: 132,
        lead: "triangle",
        leadVol: 0.06,
        arp: "sine",
        arpVol: 0.034,
      },
      palette: {
        sky: [
          [255, 226, 238],
          [255, 208, 228],
          [255, 190, 216],
        ],
        hills: [
          [250, 186, 216],
          [170, 225, 214],
        ],
        sun: [255, 236, 180],
        ground: [255, 247, 250],
        cloud: [255, 255, 255],
        accent: [255, 110, 150],
        core: [255, 210, 226],
        track: [
          [255, 158, 190],
          [146, 226, 200],
          [255, 214, 107],
          [186, 170, 255],
          [255, 150, 128],
        ],
        stars: 0,
      },
    },
    {
      name: "Unicorn Kingdom",
      theme: "unicorn",
      pickup: "star",
      pickupSize: 52,
      propKinds: ["flower", "pinwheel", "lollipop"],
      music: {
        trans: 4,
        tempoStart: 120,
        tempoEnd: 138,
        lead: "sine",
        leadVol: 0.07,
        arp: "triangle",
        arpVol: 0.03,
      },
      palette: {
        sky: [
          [234, 224, 255],
          [255, 226, 246],
          [214, 244, 255],
        ],
        hills: [
          [255, 201, 234],
          [196, 225, 255],
        ],
        sun: [255, 236, 160],
        ground: [252, 246, 255],
        cloud: [255, 255, 255],
        accent: [155, 120, 255],
        core: [230, 218, 255],
        track: [
          [255, 158, 206],
          [255, 221, 128],
          [158, 232, 196],
          [143, 201, 255],
          [201, 170, 255],
        ],
        stars: 0.45,
      },
    },
    {
      name: "Game Night",
      theme: "boardgame",
      pickup: "die",
      pickupSize: 52,
      propKinds: ["lollipop", "pinwheel", "mushroom"],
      music: {
        trans: 5,
        tempoStart: 124,
        tempoEnd: 144,
        lead: "square",
        leadVol: 0.04,
        arp: "triangle",
        arpVol: 0.032,
      },
      palette: {
        sky: [
          [255, 241, 220],
          [255, 232, 206],
          [255, 224, 196],
        ],
        hills: [
          [205, 236, 207],
          [227, 213, 247],
        ],
        sun: [255, 224, 138],
        ground: [255, 246, 230],
        cloud: [255, 255, 255],
        accent: [255, 120, 164],
        core: [255, 217, 231],
        track: [
          [255, 214, 107],
          [255, 158, 194],
          [158, 232, 196],
          [201, 182, 255],
          [143, 217, 255],
        ],
        stars: 0.1,
      },
    },
    {
      name: "Saxophone Stage",
      theme: "jazz",
      pickup: "sax",
      pickupSize: 54,
      propKinds: ["note", "lollipop", "pinwheel"],
      music: {
        trans: -3,
        tempoStart: 126,
        tempoEnd: 148,
        lead: "sax",
        leadVol: 0.055,
        arp: "triangle",
        arpVol: 0.03,
      },
      palette: {
        sky: [
          [62, 44, 108],
          [104, 62, 142],
          [164, 86, 152],
        ],
        hills: [
          [86, 54, 136],
          [54, 36, 96],
        ],
        sun: [255, 224, 150],
        ground: [247, 234, 255],
        cloud: [212, 188, 242],
        accent: [255, 168, 72],
        core: [255, 224, 168],
        track: [
          [255, 196, 92],
          [255, 138, 170],
          [176, 160, 255],
          [146, 226, 200],
          [143, 217, 255],
        ],
        stars: 0.8,
      },
    },
  ];
  var SECTION_NAMES = ["Opening", "Rising", "Peak", "Finale"];
  var TOTAL_LEVELS = 500;

  // Level formats: every level carries one dominant play style. Featured
  // patterns are strongly favoured (and can show up a bit earlier than the
  // section band), while the rest fade back, so levels play very differently.
  var LEVEL_FORMATS = [
    { id: "mix", label: "Mix", gap: 1.0, feat: null },
    {
      id: "gravity",
      label: "Gravity",
      gap: 1.06,
      feat: ["gravitySpikes", "gravityRun", "gravityLong"],
    },
    {
      id: "terrain",
      label: "Skyline",
      gap: 1.03,
      feat: [
        "staircase",
        "pillars",
        "bridge",
        "towerHop",
        "skybridge",
        "zigzag",
        "tripleBlock",
        "stairs",
        "plateau",
        "islands",
        "twinTower",
      ],
    },
    {
      id: "lagoon",
      label: "Lagoon",
      gap: 1.07,
      feat: ["waterSwim", "slideBar", "slideDouble", "padJump", "bounceGap"],
    },
    {
      id: "dash",
      label: "Dashway",
      gap: 1.04,
      feat: ["dashGate", "dashGateSpike", "spikeDashGate"],
    },
    {
      id: "demolition",
      label: "Demolition",
      gap: 1.02,
      feat: [
        "bombSingle",
        "bombPair",
        "wallSingle",
        "doubleWall",
        "rollerRun",
        "droneLane",
        "hopperRun",
      ],
    },
    {
      id: "sawmill",
      label: "Sawmill",
      gap: 0.98,
      feat: [
        "sawSingle",
        "sawPair",
        "sawPit",
        "sawBlock",
        "sawRun",
        "blockSaw",
        "sawTall",
        "floatingSaw",
        "sawPatrol",
        "slideBar",
      ],
    },
    {
      id: "wild",
      label: "Wildcard",
      gap: 0.94,
      feat: [
        "wingRun",
        "crumbleBridge",
        "bombPair",
        "spikeTower",
        "gauntlet",
        "skybridge",
        "gravityRun",
        "waterSwim",
      ],
    },
  ];
  function levelFormatIndex(i) {
    var n = ((Math.floor(i || 0) % TOTAL_LEVELS) + TOTAL_LEVELS) % TOTAL_LEVELS;
    return (
      (n * 3 + Math.floor(n / THEMES.length) + Math.floor(n / 30)) %
      LEVEL_FORMATS.length
    );
  }
  function levelFormat(i) {
    return LEVEL_FORMATS[levelFormatIndex(i)];
  }

  function patternsFor(target) {
    // A difficulty band keeps each section varied without skipping the ramp:
    // patterns near the section's target difficulty, falling back to easier
    // ones only when the band is too thin.
    var lo = target - 0.32;
    var hi = target + 0.14;
    var band = [];
    var easy = [];
    var all = [];
    for (var pname in PATTERN_MIN_D) {
      if (!Object.prototype.hasOwnProperty.call(PATTERN_MIN_D, pname)) continue;
      var md = PATTERN_MIN_D[pname];
      all.push(pname);
      if (md <= target) easy.push(pname);
      if (md >= lo && md <= hi) band.push(pname);
    }
    return band.length >= 3 ? band : easy.length >= 3 ? easy : all;
  }

  function buildLevels() {
    var out = [];
    var total = TOTAL_LEVELS;
    for (var i = 0; i < total; i++) {
      var th = THEMES[i % THEMES.length];
      var world = Math.floor(i / THEMES.length) + 1;
      var t = total === 1 ? 0 : i / (total - 1);
      // Each level carries its own deterministic variant: tempo, gaps, pace
      // and the timing of its four sections all shift from level to level.
      var variant = levelVariant(i);
      var format = levelFormat(i);
      var gapMul = variant.gap * format.gap;
      var duration = Math.round(lerp(90, 160, t) + (variant.hue - 0.5) * 16);
      var speedStart = Math.round(lerp(320, 660, t) * variant.speed);
      var speedEnd = Math.round(lerp(470, 830, t) * variant.speed);
      var gapStart = Math.round(lerp(1.45, 0.9, t) * gapMul * 100) / 100;
      var gapEnd = Math.round(lerp(1.12, 0.74, t) * gapMul * 100) / 100;
      var ats = [0, variant.sec1, variant.sec2, variant.sec3];
      var base = [0.03, 0.14, 0.26, 0.38];
      var sections = [];
      for (var sn = 0; sn < SECTION_NAMES.length; sn++) {
        var target = Math.min(0.78, base[sn] + t * 0.42);
        sections.push({
          at: ats[sn],
          name: SECTION_NAMES[sn],
          patterns: patternsFor(target),
          target: target,
        });
      }
      out.push({
        name: th.name + " " + world,
        theme: th.theme,
        format: format.id,
        duration: duration,
        speedStart: speedStart,
        speedEnd: speedEnd,
        gapStart: gapStart,
        gapEnd: gapEnd,
        pickup: th.pickup,
        pickupSize: th.pickupSize,
        propKinds: th.propKinds,
        sections: sections,
        starAt: [ats[1], ats[2], Math.min(0.94, ats[3] + 0.02)],
        music: {
          trans:
            th.music.trans +
            (variant.layout === 3 ? 2 : variant.layout === 1 ? -2 : 0),
          tempoStart:
            th.music.tempoStart +
            Math.round(t * 8) +
            Math.round((variant.light - 0.5) * 12),
          tempoEnd:
            th.music.tempoEnd +
            Math.round(t * 8) +
            Math.round((variant.light - 0.5) * 12),
          lead: th.music.lead,
          leadVol: th.music.leadVol,
          arp: th.music.arp,
          arpVol: th.music.arpVol,
        },
        palette: th.palette,
      });
    }
    return out;
  }

  var LEVELS = buildLevels();
  var PERKS = [
    {
      name: "Pineapple Shield",
      desc: "Pineapples now grant a 4-second rainbow shield.",
      icon: "pineapple",
    },
    {
      name: "Fly Guardian",
      desc: "A fly friend blocks the first hit in every level.",
      icon: "fly",
    },
    {
      name: "Lucky Bounce",
      desc: "Every knockback throws you back 30% less.",
      icon: "star",
    },
    {
      name: "Unicorn Glide",
      desc: "Glide is yours from the start. This perk makes the float stronger.",
      icon: "star",
    },
    {
      name: "Encore Shield",
      desc: "Start every level inside a 5-second rainbow shield.",
      icon: "pineapple",
    },
    {
      name: "Champion Crown",
      desc: "A golden crown for beating every level.",
      icon: "crown",
    },
    {
      name: "Grenadier",
      desc: "Carry a third grenade and recharge grenades 30% faster.",
      icon: "bomb",
    },
    {
      name: "Bomb Suit",
      desc: "Bomb blasts throw you back 45% less.",
      icon: "bomb",
    },
    {
      name: "Wide Wings",
      desc: "Wing pickups last 50% longer.",
      icon: "wing",
    },
  ];

  var SAVE_KEY = "pandacorn-progress-v1";
  var cleared = 0; // number of distinct levels cleared, 0..LEVELS.length
  var bestStars = new Array(LEVELS.length).fill(0);
  var tutorialDone = false; // true once the tutorial run is completed
  // Endless mode state and its persisted scoreboard (best run first).
  var endlessActive = false;
  var endless = null;
  var endlessTop = [];
  var endlessLast = null;
  // First-sight mechanic tips: shown once per mechanic, saved in progress.
  var hintsSeen = {};
  var hintToast = null;
  // Dash afterimages: ghost silhouettes and speed streaks that stream behind.
  var dashTrail = [];
  var dashStreaks = [];
  var scoresOpen = false;
  // Global endless leaderboard (server-backed); the local endlessTop stays as
  // the offline fallback.
  var globalTop = [];
  var globalStatus = "idle"; // idle | loading | ok | off
  var endlessTotal = 0;
  // Perks unlock as the player clears the milestone level (same order as PERKS).
  var PERK_AT = [1, 10, 25, 50, 100, TOTAL_LEVELS, 75, 150, 250];

  function loadProgress() {
    try {
      var raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      var n = Number(data && data.cleared);
      if (isFinite(n)) cleared = clamp(Math.floor(n), 0, LEVELS.length);
      tutorialDone = !!(data && data.tutorialDone);
      hintsSeen = {};
      if (data && data.hintsSeen && typeof data.hintsSeen === "object") {
        for (var hk in data.hintsSeen) {
          if (data.hintsSeen[hk] && typeof hk === "string" && hk.length < 16)
            hintsSeen[hk] = 1;
        }
      }
      if (data && data.stars && data.stars.length) {
        for (var i = 0; i < bestStars.length; i++) {
          var sv = Number(data.stars[i]);
          bestStars[i] = isFinite(sv) ? clamp(Math.floor(sv), 0, 3) : 0;
        }
      }
      endlessTop = [];
      if (data && data.endlessTop && data.endlessTop.length) {
        for (var ei = 0; ei < data.endlessTop.length; ei++) {
          var e = data.endlessTop[ei] || {};
          var sc = Math.max(0, Math.round(Number(e.score) || 0));
          var dm = Math.max(0, Math.round(Number(e.m) || 0));
          var dt = Math.max(0, Math.round((Number(e.t) || 0) * 10) / 10);
          var dtier = Math.max(1, Math.round(Number(e.tier) || 1));
          if (!sc && !dm) continue;
          endlessTop.push({
            name: cleanBoardName(e.name),
            score: sc,
            m: dm,
            t: dt,
            tier: dtier,
          });
        }
        sortEndlessTop();
      }
      if (data && data.customLevels && data.customLevels.length) {
        customLevels = [];
        for (var cli = 0; cli < data.customLevels.length && cli < 24; cli++) {
          var cr = data.customLevels[cli] || {};
          var pcs = [];
          var rawPcs = cr.pieces || [];
          for (var cpi = 0; cpi < rawPcs.length; cpi++) {
            var cp = rawPcs[cpi] || {};
            var ccol = Math.round(Number(cp.col) || 0);
            var ctype = String(cp.type || "spike");
            if (ccol < 0 || ccol >= 72) continue;
            if (!creatorToolDef(ctype) || ctype === "erase") continue;
            if (creatorToolDef(ctype).id !== ctype) continue;
            pcs.push({ col: ccol, type: ctype });
          }
          customLevels.push({
            name: cleanBoardName(cr.name) || "My Level",
            pieces: pcs,
          });
        }
      }
    } catch (e) {
      /* storage may be blocked; play without saving */
    }
  }
  function sortEndlessTop() {
    endlessTop.sort(function (a, b) {
      return b.score - a.score || b.m - a.m || b.t - a.t;
    });
    if (endlessTop.length > ENDLESS_TOP_N) endlessTop.length = ENDLESS_TOP_N;
  }
  function cleanBoardName(v) {
    var s = String(v === undefined || v === null ? "" : v);
    s = s
      .replace(/[\x00-\x1f\x7f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return s.slice(0, 16);
  }
  // Global endless leaderboard API. Works from the Cloudflare-hosted copy
  // (/pandacorn/api/endless), straight from the game server (port 8777), or
  // falls back to the public Cloudflare host from anywhere else.
  function endlessApiUrl() {
    try {
      var loc = window.location || {};
      var path = String(loc.pathname || "");
      if (loc.origin && path.indexOf("/pandacorn/") === 0)
        return loc.origin + "/pandacorn/api/endless";
      if (
        loc.origin &&
        (loc.port === "8777" ||
          loc.hostname === "35.193.66.187" ||
          loc.hostname === "127.0.0.1" ||
          loc.hostname === "localhost")
      )
        return loc.origin + "/api/endless";
    } catch (e) {
      /* ignore */
    }
    return "https://studio.b3z.tech/pandacorn/api/endless";
  }
  // One table for the scoreboard: world rows (when the server answered or is
  // refreshing) plus the runs saved on this device. Each row is tagged global,
  // device, or both. Runs with the same player name and score merge into one
  // row; every different score stays in the list.
  function endlessBoardRows(limit) {
    var rows = [];
    var byKey = {};
    var world =
      globalStatus === "ok" || globalStatus === "loading" ? globalTop : [];
    var sources = [
      { list: world, isWorld: true },
      { list: endlessTop, isWorld: false },
    ];
    for (var si = 0; si < sources.length; si++) {
      var src = sources[si].list;
      for (var i = 0; i < src.length; i++) {
        var r = src[i];
        var key = r.name + "\u0001" + r.score;
        var row = byKey[key];
        if (!row) {
          row = {
            name: r.name,
            score: r.score,
            m: r.m,
            t: r.t,
            tier: r.tier,
            world: false,
            device: false,
          };
          byKey[key] = row;
          rows.push(row);
        }
        if (sources[si].isWorld) row.world = true;
        else row.device = true;
        if (r.m > row.m) row.m = r.m;
        if (r.t > row.t) row.t = r.t;
        if (r.tier > row.tier) row.tier = r.tier;
      }
    }
    rows.sort(function (a, b) {
      return b.score - a.score || b.m - a.m || a.t - b.t;
    });
    if (limit && rows.length > limit) rows.length = limit;
    return rows;
  }
  function normalizeBoardRows(raw) {
    var out = [];
    if (!raw || !raw.length) return out;
    for (var i = 0; i < raw.length; i++) {
      var r = raw[i] || {};
      out.push({
        name: cleanBoardName(r.name),
        score: Math.max(0, Math.round(Number(r.score) || 0)),
        m: Math.max(0, Math.round(Number(r.m) || 0)),
        t: Math.max(0, Math.round((Number(r.t) || 0) * 10) / 10),
        tier: Math.max(1, Math.round(Number(r.tier) || 1)),
      });
    }
    return out;
  }
  function fetchGlobalBoard(cb) {
    if (typeof fetch !== "function") {
      globalStatus = "off";
      if (cb) cb();
      return;
    }
    try {
      globalStatus = "loading";
      fetch(endlessApiUrl(), { cache: "no-store" })
        .then(function (r) {
          if (!r.ok) throw new Error("status " + r.status);
          return r.json();
        })
        .then(function (data) {
          if (data && data.ok && data.top && data.top.length !== undefined) {
            globalTop = normalizeBoardRows(data.top);
            endlessTotal = Math.max(0, Math.round(Number(data.total) || 0));
            globalStatus = "ok";
          } else {
            globalStatus = "off";
          }
          if (cb) cb();
        })
        .catch(function () {
          globalStatus = "off";
          if (cb) cb();
        });
    } catch (e) {
      globalStatus = "off";
      if (cb) cb();
    }
  }
  function submitEndlessScore(run, cb) {
    if (typeof fetch !== "function") {
      globalStatus = "off";
      if (cb) cb(false);
      return;
    }
    try {
      var body = JSON.stringify({
        name: heroDisplayName(),
        score: run.score,
        m: run.m,
        t: run.t,
        tier: run.tier,
      });
      fetch(endlessApiUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body,
      })
        .then(function (r) {
          if (!r.ok) throw new Error("status " + r.status);
          return r.json();
        })
        .then(function (data) {
          if (data && data.ok && data.top) {
            globalTop = normalizeBoardRows(data.top);
            endlessTotal = Math.max(0, Math.round(Number(data.total) || 0));
            globalStatus = "ok";
            if (endlessLast === run)
              run.rank = Math.max(0, Math.round(Number(data.rank) || 0));
            if (cb) cb(true);
          } else {
            globalStatus = "off";
            if (cb) cb(false);
          }
        })
        .catch(function () {
          globalStatus = "off";
          if (cb) cb(false);
        });
    } catch (e) {
      globalStatus = "off";
      if (cb) cb(false);
    }
  }
  function openScoresBoard() {
    scoresOpen = true;
    sfx.sushi();
    fetchGlobalBoard();
  }
  function saveProgress() {
    try {
      window.localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          cleared: cleared,
          stars: bestStars,
          tutorialDone: tutorialDone,
          endlessTop: endlessTop,
          customLevels: customLevels,
          hintsSeen: hintsSeen,
        }),
      );
    } catch (e) {
      /* ignore */
    }
  }
  function resetProgress() {
    cleared = 0;
    for (var i = 0; i < bestStars.length; i++) bestStars[i] = 0;
    tutorialDone = false;
    endlessTop = [];
    endlessLast = null;
    hintsSeen = {};
    hintToast = null;
    pickedLevel = 0;
    levelIdx = 0;
    saveProgress();
  }
  function perkOn(i) {
    if ((raceActive || endlessActive) && i !== 5) return false;
    return cleared >= PERK_AT[i];
  }
  function raceTrackLength(lv) {
    return lv.duration * ((lv.speedStart + lv.speedEnd) / 2);
  }
  function layoutRandom() {
    if (raceActive) {
      raceRngState = (raceRngState * 1664525 + 1013904223) >>> 0;
      return raceRngState / 4294967296;
    }
    return Math.random();
  }
  function levelUnlocked(i) {
    return i <= cleared && i < LEVELS.length;
  }
  function currentLevel() {
    if (customActive && customLevelObj) return customLevelObj;
    if (tutorialActive) return TUTORIAL;
    if (endlessActive) return endlessLevel();
    return LEVELS[phase === "title" ? pickedLevel : levelIdx] || LEVELS[0];
  }
  /* 1b. TUTORIAL — a fixed, deterministic run before Level 1 that teaches the
   * moves (short hop, held jump, flip, dash) and hazards (spike, block, pit,
   * saw), then a short combined run. Distances are in world pixels at the
   * fixed tutorial speed; x = hero.x + distance. */
  // Dash gate pits are GATE_W seconds-of-speed wide: wider than any jump
  // (full jump + flip + coyote clears ~1.38 * speed; with the Unicorn Glide
  // perk's short slow-fall ~1.63 * speed) and shorter than one dash
  // (DASH_DUR * DASH_MULT = 2.20 * speed). Declared before TUTORIAL
  // because the tutorial course uses it.
  var GATE_W = 1.75;
  var TUTORIAL_SPEED = 300;
  var TUTORIAL = (function () {
    var th = THEMES[0];
    return {
      name: "Tutorial",
      theme: th.theme,
      speedStart: TUTORIAL_SPEED,
      speedEnd: TUTORIAL_SPEED,
      duration: 27,
      pickup: th.pickup,
      pickupSize: th.pickupSize,
      propKinds: th.propKinds,
      starAt: [],
      sections: [{ at: 0, name: "Tutorial", patterns: [] }],
      music: th.music,
      palette: th.palette,
      // Each beat: prompt shows from `from`, the move is asked around `act`.
      // want: jump | hold | flip | dash | auto
      beats: [
        {
          id: "hop",
          from: 280,
          act: 760,
          want: "jump",
          prompt: "tutHop",
          icon: "\u2191",
        },
        {
          id: "hold",
          from: 1150,
          act: 1680,
          want: "hold",
          prompt: "tutHold",
          icon: "\u21e7",
        },
        {
          id: "flip",
          from: 2160,
          act: 2740,
          want: "flip",
          prompt: "tutFlip",
          icon: "\u21bb",
        },
        {
          id: "dash",
          from: 3420,
          act: 3860,
          want: "dash",
          prompt: "tutDash",
          icon: "\u26a1",
        },
        {
          id: "saw",
          from: 4330,
          act: 4880,
          want: "hold",
          prompt: "tutSaw",
          icon: "\u21e7",
        },
        {
          id: "combo",
          from: 5260,
          act: 5860,
          want: "auto",
          prompt: "tutCombo",
          icon: "\u2605",
        },
      ],
      // Obstacles in hero-relative distance. bh: block height, sh: spike height.
      // hint: the action bubble shown over the obstacle inside the tutorial.
      items: [
        { type: "spike", at: 760, w: 46, h: 42, hint: "jump" }, // hop
        { type: "block", at: 1680, w: 64, h: 92, hint: "hold" }, // hold: higher than a tap
        { type: "block", at: 2740, w: 64, h: 176, hint: "flip" }, // flip: higher than a full jump
        // Dash gate: wider than any jump (flip included), crossed only by dash.
        {
          type: "pit",
          at: 3860,
          w: Math.round(TUTORIAL_SPEED * GATE_W),
          gate: 1,
          hint: "dash",
        },
        { type: "saw", at: 4880, r: 32, above: 26, hint: "hold" }, // saw (hold jump clears it)
        { type: "spike", at: 5860, w: 46, h: 42, hint: "jump" }, // combo
        { type: "block", at: 6400, w: 64, h: 92, hint: "hold" },
        { type: "pit", at: 6960, w: 90, hint: "jump" },
      ],
      props: [
        380, 960, 1420, 2050, 2400, 3150, 3620, 4230, 4640, 5160, 5650, 6200,
        6740, 7330,
      ],
    };
  })();

  function tutorialPromptText(beat) {
    var p = inputPrimary();
    var key = beat.prompt;
    if (p === "touch" && TX.en[key + "Touch"] !== undefined)
      key = key + "Touch";
    else if (p === "mouse" && TX.en[key + "Mouse"] !== undefined)
      key = key + "Mouse";
    return T(key);
  }
  // True on a fresh profile so the title offers the tutorial first.
  function titleOffersTutorial() {
    return !tutorialDone && cleared === 0;
  }
  /* 1c. ENDLESS — one continuous run with no finish line. Speed and pattern
   * difficulty climb in tiers (one every ENDLESS_TIER_TIME seconds) and each
   * tier grants an upgrade. Hearts are the lives: a hit costs one heart and
   * throws the hero back; with no hearts left the run ends and the score goes
   * to the endless scoreboard. */
  var ENDLESS_SPEED_START = 330;
  var ENDLESS_SPEED_ACCEL = 2.4; // px/s added per second survived
  var ENDLESS_SPEED_MAX = 880;
  var ENDLESS_TIER_TIME = 15; // seconds per tier
  var ENDLESS_DIFF_START = 0.05;
  var ENDLESS_DIFF_STEP = 0.05; // pattern difficulty per tier
  var ENDLESS_DIFF_MAX = 0.78;
  var ENDLESS_HEARTS = 3;
  var ENDLESS_TOP_N = 10;
  var ENDLESS_UPGRADES = [
    { id: "dash", icon: "\u26a1", cap: 2, name: "upDash", desc: "upDashDesc" },
    {
      id: "charge",
      icon: "\u23f1",
      cap: 2,
      name: "upCharge",
      desc: "upChargeDesc",
    },
    {
      id: "shield",
      icon: "\ud83d\udee1",
      cap: 2,
      name: "upShield",
      desc: "upShieldDesc",
    },
    {
      id: "heart",
      icon: "\u2665",
      cap: 2,
      name: "upHeart",
      desc: "upHeartDesc",
    },
    {
      id: "bounce",
      icon: "\u21a9",
      cap: 2,
      name: "upBounce",
      desc: "upBounceDesc",
    },
    {
      id: "glide",
      icon: "\ud83d\udd4a",
      cap: 2,
      name: "upGlide",
      desc: "upGlideDesc",
    },
    {
      id: "magnet",
      icon: "\ud83e\uddf2",
      cap: 2,
      name: "upMagnet",
      desc: "upMagnetDesc",
    },
    {
      id: "grenade",
      icon: "\ud83d\udca3",
      cap: 2,
      name: "upGrenade",
      desc: "upGrenadeDesc",
    },
  ];
  var ENDLESS_CAP = {};
  for (var eu = 0; eu < ENDLESS_UPGRADES.length; eu++)
    ENDLESS_CAP[ENDLESS_UPGRADES[eu].id] = ENDLESS_UPGRADES[eu].cap;

  function endlessTierOf(t) {
    return Math.floor(Math.max(0, t) / ENDLESS_TIER_TIME);
  }
  function endlessDifficulty() {
    return clamp(
      ENDLESS_DIFF_START + endlessTierOf(elapsed) * ENDLESS_DIFF_STEP,
      0,
      ENDLESS_DIFF_MAX,
    );
  }
  function endlessTierProgress() {
    if (ENDLESS_TIER_TIME <= 0) return 0;
    return clamp((elapsed % ENDLESS_TIER_TIME) / ENDLESS_TIER_TIME, 0, 1);
  }
  function endlessSpeed() {
    return Math.min(
      ENDLESS_SPEED_MAX,
      ENDLESS_SPEED_START + elapsed * ENDLESS_SPEED_ACCEL,
    );
  }
  var endlessLevelCache = null;
  function endlessLevel() {
    var tier = endlessTierOf(elapsed);
    if (endlessLevelCache && endlessLevelCache.tier === tier)
      return endlessLevelCache.lv;
    var th = THEMES[tier % THEMES.length];
    var diff = clamp(
      ENDLESS_DIFF_START + tier * ENDLESS_DIFF_STEP,
      0,
      ENDLESS_DIFF_MAX,
    );
    var gap = lerp(1.5, 0.82, clamp(diff / ENDLESS_DIFF_MAX, 0, 1));
    // Once the pattern ladder tops out, the breathers between patterns keep
    // tightening tier by tier.
    var maxedTier = Math.ceil(
      (ENDLESS_DIFF_MAX - ENDLESS_DIFF_START) / ENDLESS_DIFF_STEP,
    );
    if (tier > maxedTier) gap = Math.max(0.62, gap - (tier - maxedTier) * 0.02);
    var lv = {
      name: T("endlessRun"),
      theme: th.theme,
      duration: 1,
      speedStart: ENDLESS_SPEED_START,
      speedEnd: ENDLESS_SPEED_MAX,
      gapStart: gap,
      gapEnd: gap,
      pickup: th.pickup,
      pickupSize: th.pickupSize,
      propKinds: th.propKinds,
      sections: [
        {
          at: 0,
          name: T("endlessRun"),
          patterns: patternsFor(diff),
          target: diff,
        },
      ],
      starAt: [],
      music: th.music,
      palette: th.palette,
    };
    endlessLevelCache = { tier: tier, lv: lv };
    return lv;
  }
  function endlessUp(id) {
    return endless && endless.upgrades ? endless.upgrades[id] || 0 : 0;
  }
  function dashRechargeTime() {
    return (
      DASH_RECHARGE * (endlessActive ? Math.pow(0.75, endlessUp("charge")) : 1)
    );
  }
  function dashMaxFor() {
    return 2 + (endlessActive ? endlessUp("dash") : 0);
  }
  function glideSeconds() {
    // 0.3 s cap per ground jump: jump + flip + glide stays short of a dash gate.
    return GLIDE_TIME;
  }
  function canGlide() {
    // Glide is a base move now; perk 3 and endless glide make the float slower.
    return true;
  }
  function sectionFor(lv, d) {
    var secs = lv.sections || [];
    var idx = 0;
    for (var i = 0; i < secs.length; i++) {
      if (d >= secs[i].at) idx = i;
    }
    return {
      index: idx,
      section: secs[idx] || { name: lv.name, patterns: ["block"] },
    };
  }
  function currentProgress() {
    if (endlessActive) return endlessTierProgress();
    if (raceActive && raceTrack > 0) {
      return clamp(dist / raceTrack, 0, 1);
    }
    if (phase === "playing" || phase === "won" || phase === "lost") {
      return clamp(elapsed / currentLevel().duration, 0, 1);
    }
    return 0;
  }
  // Bar progress toward the finish portal: real distance, so a knockback shows
  // on the bar and losing on time leaves the bar short of the end. In endless
  // the bar shows progress toward the next tier.
  function courseProgress() {
    if (endlessActive) return endlessTierProgress();
    if (trackLen > 0 && phase !== "title") return clamp(dist / trackLen, 0, 1);
    return currentProgress();
  }
  function juiceFactor() {
    if (endlessActive && phase !== "title")
      return clamp(
        1 + endlessDifficulty() * 5 + endlessTierProgress() * 0.5,
        0,
        6,
      );
    var li = phase === "title" ? pickedLevel : levelIdx;
    var d = phase === "playing" ? currentProgress() : phase === "title" ? 0 : 1;
    // Juice saturates at the original level-6 intensity so 500 levels do not
    // blow up particle and trail counts.
    return clamp(Math.min(li, 5) + d, 0, 6);
  }
  function mixColor(a, b, t) {
    return [
      Math.round(lerp(a[0], b[0], t)),
      Math.round(lerp(a[1], b[1], t)),
      Math.round(lerp(a[2], b[2], t)),
    ];
  }
  function css(c, a) {
    return (
      "rgba(" +
      c[0] +
      "," +
      c[1] +
      "," +
      c[2] +
      "," +
      (a === undefined ? 1 : a) +
      ")"
    );
  }
  /* 2a. LANGUAGES — English, Farsi (Persian script), and Finglish. */
  var LANG_ORDER = ["en", "fa", "fi"];
  var LANG_LABELS = { en: "English", fa: "فارسی", fi: "Finglish" };
  var TX = {
    en: {
      gameTitleDefault: "Pandacorn Dash",
      heroNameDefault: "Pandacorn",
      adventureLine: "{name}'s adventure",
      levelOf: "LEVEL {n} OF {total}  ·  {time}",
      levelPick: "LEVEL {n} OF {total}",
      chooseLevel: "← → choose an unlocked level",
      startHint: "Space or tap to start  ·  jump, then jump again to flip",
      pauseMusicCustomize:
        "P pause  ·  M music  ·  C customize  ·  X dash  ·  G grenade  ·  S slide  ·  T tutorial  ·  E endless  ·  B scores",
      perksPrefix: "Perks: ",
      unlockFirst: "Clear Level 1 to unlock: {perk}",
      levelComplete: "Level {n} Complete!",
      finalHeading: "{name} beat every level!",
      score: "Score",
      stars: "Stars",
      hearts: "hearts",
      flyingWith: "Flying with {names}",
      moreFriends: "+ more",
      newPerk: "NEW PERK UNLOCKED",
      nextLevel: "Next: Level {n} · {name}",
      finalClear: "Champion Crown earned! All {n} levels cleared.",
      pressSpaceLevel: "Press Space or tap for Level {n}: {name}",
      finalReplay: "Press Space or tap to play Level 1 again",
      pressReplay: "Press R to replay this level",
      lostHeading: "Oh no!",
      lostTime: "Time's up!",
      levelLine: "Level {n} · {name}",
      lostRetry: "Press Space or tap to try again",
      paused: "Paused",
      resume: "Press P or Space to resume",
      combo: "COMBO",
      shieldTime: "Shield {n}s",
      bannerLevel: "Level {n} · {name}",
      floatShield: "Shield! +{pts}",
      floatJoin: "{name} joined! +{pts}",
      floatStar: "Star {n}/3",
      floatCombo: "COMBO x{mult}!",
      floatPad: "BOING!",
      floatSplash: "Splash!",
      floatKnock: "Thrown back!",
      floatSave: "{name} saved you!",
      designTitle: "Design Studio",
      done: "Done",
      tabMe: "Me",
      tabFriends: "Fly Friends",
      tabWorld: "World",
      tabMusic: "Music",
      groupNameTitle: "Name & Title",
      groupColors: "Colors",
      groupStyle: "Style",
      groupTrail: "Trail",
      groupFriends: "Fly Friends",
      groupPalette: "My Palette",
      groupMusic: "Music",
      groupLanguage: "Language",
      labelHeroName: "Hero name",
      labelGameTitle: "Game title",
      labelFur: "Fur",
      labelBelly: "Belly & muzzle",
      labelMarkings: "Markings & paws",
      labelInnerEars: "Inner ears",
      labelBlush: "Blush",
      labelEyes: "Eyes",
      labelHornCrown: "Horn & crown",
      labelAccessory: "Accessory",
      labelAura: "Aura glow",
      labelMane: "Mane",
      labelEars: "Ears",
      labelHorn: "Horn",
      labelPattern: "Pattern",
      labelManeStyle: "Mane",
      labelTrailStyle: "Trail style",
      labelTrailA: "Trail color A",
      labelTrailB: "Trail color B",
      labelFlyColor: "Fly body color",
      labelFlyNames: "Friend names (comma separated)",
      labelUseWorld: "Use my world colors",
      labelSkyTop: "Sky top",
      labelSkyBottom: "Sky bottom",
      labelHills: "Hills",
      labelGround: "Ground",
      labelAccent: "Accent & hazards",
      labelSun: "Sun",
      labelLeadSound: "Lead sound",
      labelTempo: "Tempo",
      labelVolume: "Volume",
      labelLanguage: "Language",
      placeholderHeroName: "Pandacorn",
      placeholderTitle: "Pandacorn Dash",
      placeholderFlyNames: "Parde, Parviz, Pardis",
      presetCandy: "Candy",
      presetSunset: "Sunset",
      presetOcean: "Ocean",
      presetForest: "Forest",
      presetGalaxy: "Galaxy",
      presetPastel: "Pastel",
      optionEarsPanda: "Panda round",
      optionEarsCat: "Cat pointy",
      optionEarsBunny: "Bunny long",
      optionEarsBear: "Bear round",
      optionEarsFox: "Fox pointy",
      optionEarsDragon: "Dragon fin",
      optionHornUnicorn: "Unicorn horn",
      optionHornAntenna: "Sparkle antenna",
      optionHornAntlers: "Antlers",
      optionHornNone: "None",
      optionPatternPanda: "Panda patches",
      optionPatternStars: "Stars",
      optionPatternStripes: "Stripes",
      optionPatternHearts: "Hearts",
      optionPatternNone: "None",
      optionAccNone: "None",
      optionAccBow: "Bow",
      optionAccFlower: "Flower",
      optionAccPartyHat: "Party hat",
      optionAccGlasses: "Glasses",
      optionAccHeadphones: "Headphones",
      optionAccWizardHat: "Wizard hat",
      optionAccCrown: "Crown",
      optionManeRainbow: "Rainbow",
      optionManeSolid: "My color",
      optionManeNone: "None",
      optionTrailRainbow: "Rainbow",
      optionTrailStars: "Stars",
      optionTrailHearts: "Hearts",
      optionTrailBubbles: "Bubbles",
      optionTrailSparks: "Sparks",
      optionLeadAuto: "Level theme",
      optionLeadSine: "Soft sine",
      optionLeadTriangle: "Bouncy triangle",
      optionLeadSquare: "Chiptune square",
      optionLeadSax: "Smooth saxophone",
      btnSurprise: "🎲 Surprise",
      btnReset: "Reset",
      btnPlay: "▶ Play",
      fabLabel: "🎨 Customize",
      flyNamesDefault: [
        "Parde",
        "Parviz",
        "Pardis",
        "Parisa",
        "Parsa",
        "Paria",
        "Pouya",
        "Pantea",
        "Parastoo",
        "Peyman",
      ],
      levelNames: {
        "Pineapple Party": "Pineapple Party",
        "Wizard Academy": "Wizard Academy",
        "Sushi Cafe": "Sushi Cafe",
        "Unicorn Kingdom": "Unicorn Kingdom",
        "Game Night": "Game Night",
        "Saxophone Stage": "Saxophone Stage",
      },
      sectionNames: {
        "Beach Warm-Up": "Beach Warm-Up",
        "Bounce Bay": "Bounce Bay",
        "Palm Grove": "Palm Grove",
        "Pineapple Peak": "Pineapple Peak",
        "First Spells": "First Spells",
        "Floating Candles": "Floating Candles",
        "Room of Wands": "Room of Wands",
        "Midnight Rush": "Midnight Rush",
        "Opening Bells": "Opening Bells",
        "Sliding Trays": "Sliding Trays",
        "Wasabi Waves": "Wasabi Waves",
        "Boba Rush": "Boba Rush",
        "Rainbow Road": "Rainbow Road",
        "Cloud Hops": "Cloud Hops",
        "Starlight Steps": "Starlight Steps",
        "Thunder Saws": "Thunder Saws",
        "Unicorn Finale": "Unicorn Finale",
        "Rules Recap": "Rules Recap",
        "Jenga Tower": "Jenga Tower",
        "Missing Tiles": "Missing Tiles",
        "Pencil & Saw": "Pencil & Saw",
        "Final Boss Rush": "Final Boss Rush",
        "Sound Check": "Sound Check",
        "Melody Run": "Melody Run",
        Syncopation: "Syncopation",
        "Sax Solo": "Sax Solo",
        "Grand Finale": "Grand Finale",
        Opening: "Opening",
        Rising: "Rising",
        Peak: "Peak",
        Finale: "Finale",
      },
      perkNames: [
        "Pineapple Shield",
        "Fly Guardian",
        "Lucky Bounce",
        "Unicorn Glide",
        "Encore Shield",
        "Champion Crown",
        "Grenadier",
        "Bomb Suit",
        "Wide Wings",
      ],
      perkDescs: [
        "Pineapples now grant a 4-second rainbow shield.",
        "A fly friend blocks the first hit in every level.",
        "Every knockback throws you back 30% less.",
        "Glide is yours from the start. This perk makes the float stronger.",
        "Start every level inside a 5-second rainbow shield.",
        "A golden crown for beating every level.",
        "Carry a third grenade and recharge grenades 30% faster.",
        "Bomb blasts throw you back 45% less.",
        "Wing pickups last 50% longer.",
      ],
      hintKeyStart: "Space to start · Space again to flip",
      hintMouseStart: "Click or Space to start · again to flip",
      hintTouchStart: "Tap to start · tap again to flip",
      hintPadStart: "A to start · A again to flip",
      hintPlayKey: "▶ Space",
      hintPlayMouse: "▶ Click",
      hintPlayTouch: "▶ Tap",
      hintPlayPad: "▶ A",
      rotateHint: "Rotate to landscape for the best view",
      lostRetryTouch: "Tap to try again",
      lostRetryKey: "Press Space to try again",
      lostRetryPad: "Press A to try again",
      resumeTouch: "Tap to resume",
      resumePad: "Press A to resume",
      pauseAria: "Pause",
      musicAria: "Music",
      dashAria: "Dash",
      menuAria: "Back to menu",
      pauseMenuHint: "Esc = menu",
      raceButton: "🏁 Race",
      raceTitle: "Race",
      raceClose: "Close",
      raceSubtitle:
        "Race friends on the same course. First to the finish wins!",
      raceNameLabel: "Your racer name",
      raceNamePlaceholder: "Name",
      raceQuick: "⚡ Quick",
      raceCreate: "＋ Room",
      raceJoin: "Join",
      raceBot: "🤖 Race Bot",
      raceAddBot: "🤖 Bot",
      raceBotName: "Bot",
      raceCodePlaceholder: "Code",
      raceConnecting: "Connecting...",
      raceOffline: "Race server offline",
      raceLobbyTitle: "Lobby",
      raceRoomCode: "Room code",
      raceShareHint: "Friends open this page, press Race, and enter this code.",
      raceYou: "you",
      raceHost: "Host",
      racePlayers: "Racers",
      raceWaitingPlayers: "Waiting for friends to join...",
      raceLevel: "Course",
      raceStart: "🏁 Start",
      raceLeave: "Leave",
      raceReadyHost: "Start when ready",
      raceCopied: "Code copied!",
      raceCopy: "Copy",
      raceCountdown: "Get ready!",
      raceGo: "GO!",
      raceFinished: "Finished!",
      raceWipeout: "Oops!",
      raceResultsTitle: "Results",
      raceWaitingResults: "Waiting...",
      raceAllDone: "Race complete!",
      racePlayAgain: "🔁 Again",
      raceBackLobby: "Lobby",
      raceWaitingHost: "Waiting...",
      raceNoPlayers: "No racers yet",
      raceModeLevel: "Level race",
      raceModeEndless: "Endless race",
      raceScoreLabel: "Score",
      raceWatching: "Run over! Watching the others...",
      raceStartEndless: "∞ Start",
      creator: "Creator",
      creatorTitle: "Level Creator",
      creatorName: "Level name",
      creatorHint:
        "Pick a piece, then click the track to place it. Wheel or arrows scroll. Use Erase to remove a placed piece.",
      creatorEmpty: "No saved levels yet",
      creatorPan: "Scroll",
      creatorClear: "Clear",
      creatorSave: "Save",
      creatorPlay: "Play",
      creatorPlayBanner: "Custom level",
      creatorCleared: "Custom level cleared!",
      creatorAgain: "Press Space or tap to keep building",
      creatorFinish: "FINISH",
      raceTimeOut: "—",
      raceErrorNotHost: "Host only",
      raceErrorNotFound: "Room not found",
      raceErrorInProgress: "Race already started",
      raceErrorFull: "Room is full",
      raceErrorConn: "Connection lost",
      raceErrorBadCode: "Enter a 4-letter code",
      raceEnterHint: "Press Enter to start",
      tutorial: "Tutorial",
      tutHop: "Tap SPACE to jump",
      tutHopMouse: "Click to jump",
      tutHopTouch: "Tap to jump",
      tutHold: "Hold SPACE to jump higher",
      tutHoldMouse: "Hold click to jump higher",
      tutHoldTouch: "Hold to jump higher",
      tutFlip: "Tap SPACE again in mid-air to flip",
      tutFlipMouse: "Click again in mid-air to flip",
      tutFlipTouch: "Tap again in mid-air to flip",
      tutDash: "Press X to dash",
      tutDashMouse: "Right-click to dash",
      tutDashTouch: "Tap ⚡ to dash",
      tutSaw: "Hold SPACE to jump over the saw",
      tutSawMouse: "Hold click to jump over the saw",
      tutSawTouch: "Hold to jump over the saw",
      tutCombo: "Now put it together!",
      tutNice: "Nice!",
      tutDone: "Tutorial complete!",
      tutDoneSub: "You know the moves. Level 1 is next!",
      tutStartLevel: "▶ Start Level 1",
      resetProgress: "Reset progress",
      resetArmed: "Tap again to reset",
      endless: "Endless",
      endlessRun: "Endless Run",
      endlessScores: "Scores",
      endlessBoardTitle: "Endless scoreboard",
      endlessEmpty: "No endless runs yet. Tap ∞ Endless and go!",
      endlessOver: "Run over!",
      endlessDistance: "Distance",
      endlessTier: "Tier",
      endlessTime: "Time",
      endlessBest: "Best",
      endlessTierUp: "TIER {n}",
      endlessNewBest: "NEW BEST!",
      endlessAgain: "Space or tap to run again  ·  Esc for the menu",
      endlessClose: "Esc or tap to close",
      endlessOffline: "Offline: showing runs saved on this device",
      endlessRank: "World rank #{n}",
      endlessGlobalLine: "{n} players on the board",
      endlessBoardGlobal: "GLOBAL",
      endlessBoardDevice: "DEVICE",
      floatBoom: "BOOM!",
      floatWall: "Wall down!",
      floatBubble: "Bubble shield!",
      floatWings: "Wings!",
      floatFeather: "Feather glide!",
      floatAmmo: "+Grenade",
      floatHeartPickup: "+Heart",
      floatBuddyMagnet: "{name}: treat magnet!",
      floatBuddyBomber: "{name}: grenade bomber!",
      floatBuddyBubble: "{name}: bubble shield!",
      floatBombArm: "Bomb!",
      floatSquish: "Squish!",
      floatGem: "Gem +{n}!",
      floatDashCell: "Dash +1!",
      wingTime: "Wings {n}s",
      bomberTime: "Bomber {n}s",
      magnetTime: "Magnet {n}s",
      bubbleOn: "Bubble",
      slideAria: "Slide",
      grenadeAria: "Throw grenade",
      hintWild: "X dash · G grenade · S slide",
      hint_slide: "Crouch bar! Hold S or ⬇ to slide under",
      hint_wall: "Cracked wall! Press G (or 💣) to throw a grenade",
      hint_bomb: "Fuse bomb! Dash through the blast, or be far away",
      hint_enemy: "Enemy! Jump on its head to squash it, or blast it",
      hint_water: "Pool ahead! Tap in the water to swim upward",
      hint_grav: "Gravity portal! You run on the ceiling for a while",
      upDash: "Extra Dash",
      upDashDesc: "+1 dash charge",
      upCharge: "Quick Charge",
      upChargeDesc: "Dash recharges 25% faster",
      upShield: "Rainbow Shield",
      upShieldDesc: "Shield now, and longer shields",
      upBounce: "Soft Bounce",
      upBounceDesc: "Knockbacks are 25% shorter",
      upGlide: "Feather Glide",
      upGlideDesc: "Hold jump while falling to glide",
      upHeart: "Extra Heart",
      upHeartDesc: "+1 heart",
      upMagnet: "Treat Magnet",
      upMagnetDesc: "Treats fly to you from further away",
      upGrenade: "Grenade Pouch",
      upGrenadeDesc: "+1 grenade charge and faster grenade refills",
      upMaxed: "Power Up",
      upMaxedDesc: "+250 bonus points and a shield",
      groupSpecies: "Character type",
      optionSpeciesPanda: "Panda",
      optionSpeciesCat: "Cat",
      optionSpeciesFox: "Fox",
      optionSpeciesBunny: "Bunny",
      optionSpeciesBear: "Bear",
      optionSpeciesDragon: "Dragon",
      optionSpeciesUnicorn: "Unicorn",
      optionSpeciesPenguin: "Penguin",
      optionSpeciesFrog: "Frog",
      optionSpeciesRobot: "Robot",
      optionSpeciesGhost: "Ghost",
      optionSpeciesSlime: "Slime",
      optionEarsNone: "No ears",
      groupSaved: "My characters",
      labelSaveChar: "Character name",
      placeholderCharName: "Name this look",
      btnSaveChar: "Save",
      savedEmpty: "No saved characters yet",
      charLoadAria: "Load character",
      charDeleteAria: "Delete character",
      floatOuch: "Ouch!",
      myLevelDefault: "My Level",
      creatorTool_spike: "Spike",
      creatorTool_block: "Block",
      creatorTool_tall: "Tall block",
      creatorTool_crumble: "Crumble deck",
      creatorTool_saw: "Saw",
      creatorTool_pad: "Jump pad",
      creatorTool_pit: "Pit",
      creatorTool_gate: "Dash gate",
      creatorTool_slideBar: "Slide bar",
      creatorTool_bomb: "Bomb",
      creatorTool_wall: "Wall",
      creatorTool_roller: "Roller",
      creatorTool_hopper: "Hopper",
      creatorTool_drone: "Drone",
      creatorTool_grav: "Gravity",
      creatorTool_water: "Water",
      creatorTool_wing: "Wings",
      creatorTool_treat: "Treat",
      creatorTool_feather: "Feather",
      creatorTool_ammo: "Grenade",
      creatorTool_erase: "Erase",
    },
    fa: {
      gameTitleDefault: "پاندکورن دَش",
      heroNameDefault: "پاندکورن",
      adventureLine: "ماجراجوییِ {name}",
      levelOf: "مرحلهٔ {n} از {total}  ·  {time}",
      levelPick: "مرحلهٔ {n} از {total}",
      chooseLevel: "با ← → مرحلهٔ باز را انتخاب کن",
      startHint:
        "برای شروع Space بزن یا لمس کن  ·  بپر، دوباره بپر تا چرخ بزنی",
      pauseMusicCustomize:
        "P توقف  ·  M موسیقی  ·  C شخصی‌سازی  ·  X شتاب  ·  G نارنجک  ·  S سُرش  ·  T آموزش  ·  E بی‌پایان  ·  B امتیازها",
      perksPrefix: "قابلیت‌ها: ",
      unlockFirst: "برای باز شدن {perk}، مرحلهٔ ۱ را تمام کن",
      levelComplete: "مرحلهٔ {n} تمام شد!",
      finalHeading: "{name} همهٔ مرحله‌ها را برد!",
      score: "امتیاز",
      stars: "ستاره‌ها",
      hearts: "جان",
      flyingWith: "در حال پرواز با {names}",
      moreFriends: "+ بیشتر",
      newPerk: "قابلیت جدیدی باز شد!",
      nextLevel: "بعدی: مرحلهٔ {n} · {name}",
      finalClear: "تاج قهرمان را گرفتی! همهٔ {n} مرحله را تمام کردی.",
      pressSpaceLevel: "برای مرحلهٔ {n}: {name} Space بزن یا لمس کن",
      finalReplay: "برای بازی دوبارهٔ مرحلهٔ ۱، Space بزن یا لمس کن",
      pressReplay: "برای تکرار این مرحله R را بزن",
      lostHeading: "ای وای!",
      lostTime: "زمان تمام شد!",
      levelLine: "مرحلهٔ {n} · {name}",
      lostRetry: "برای تلاش دوباره Space بزن یا لمس کن",
      paused: "توقف",
      resume: "برای ادامه P یا Space را بزن",
      combo: "کمبو",
      shieldTime: "سپر {n} ثانیه",
      bannerLevel: "مرحلهٔ {n} · {name}",
      floatShield: "سپر! +{pts}",
      floatJoin: "{name} آمد! +{pts}",
      floatStar: "ستارهٔ {n} از ۳",
      floatCombo: "کمبو ×{mult}!",
      floatPad: "بوینگ!",
      floatSplash: "شرررپ!",
      floatKnock: "به عقب پرت شدی!",
      floatSave: "{name} نجاتت داد!",
      designTitle: "استودیوی طراحی",
      done: "تمام",
      tabMe: "من",
      tabFriends: "دوستان مگسی",
      tabWorld: "دنیا",
      tabMusic: "موسیقی",
      groupNameTitle: "نام و عنوان",
      groupColors: "رنگ‌ها",
      groupStyle: "سبک",
      groupTrail: "دنباله",
      groupFriends: "دوستان مگسی",
      groupPalette: "پالت من",
      groupMusic: "موسیقی",
      groupLanguage: "زبان",
      labelHeroName: "نام قهرمان",
      labelGameTitle: "عنوان بازی",
      labelFur: "رنگ خز",
      labelBelly: "رنگ شکم و پوزه",
      labelMarkings: "رنگ خال‌ها و پنجه‌ها",
      labelInnerEars: "رنگ داخل گوش",
      labelBlush: "رنگ گونه",
      labelEyes: "رنگ چشم",
      labelHornCrown: "رنگ شاخ و تاج",
      labelAccessory: "تزئین",
      labelAura: "درخشش هاله",
      labelMane: "رنگ یال",
      labelEars: "گوش‌ها",
      labelHorn: "شاخ",
      labelPattern: "طرح",
      labelManeStyle: "یال",
      labelTrailStyle: "طرح دنباله",
      labelTrailA: "رنگ اول دنباله",
      labelTrailB: "رنگ دوم دنباله",
      labelFlyColor: "رنگ بدن مگس‌ها",
      labelFlyNames: "نام دوستان (با ویرگول جدا کن)",
      labelUseWorld: "از رنگ‌های دنیای من استفاده کن",
      labelSkyTop: "آسمان (بالا)",
      labelSkyBottom: "آسمان (پایین)",
      labelHills: "تپه‌ها",
      labelGround: "زمین",
      labelAccent: "رنگ اصلی و خطرها",
      labelSun: "خورشید",
      labelLeadSound: "صدای ساز اصلی",
      labelTempo: "ضرب‌آهنگ",
      labelVolume: "بلندی صدا",
      labelLanguage: "زبان",
      placeholderHeroName: "پاندکورن",
      placeholderTitle: "پاندکورن دَش",
      placeholderFlyNames: "پرده، پرویز، پردیس",
      presetCandy: "آبنباتی",
      presetSunset: "غروب",
      presetOcean: "اقیانوس",
      presetForest: "جنگل",
      presetGalaxy: "کهکشان",
      presetPastel: "پاستلی",
      optionEarsPanda: "پاندا (گرد)",
      optionEarsCat: "گربه (نوک‌تیز)",
      optionEarsBunny: "خرگوش (بلند)",
      optionEarsBear: "خرس (گرد)",
      optionEarsFox: "روباه (نوک‌تیز)",
      optionEarsDragon: "اژدها (تیغه‌دار)",
      optionHornUnicorn: "شاخ تک‌شاخ",
      optionHornAntenna: "آنتن درخشان",
      optionHornAntlers: "شاخ گوزنی",
      optionHornNone: "ندارد",
      optionPatternPanda: "لکه‌های پاندا",
      optionPatternStars: "ستاره‌ها",
      optionPatternStripes: "راه‌راه",
      optionPatternHearts: "قلب‌ها",
      optionPatternNone: "ندارد",
      optionAccNone: "ندارد",
      optionAccBow: "پاپیون",
      optionAccFlower: "گل",
      optionAccPartyHat: "کلاه جشن",
      optionAccGlasses: "عینک",
      optionAccHeadphones: "هدفون",
      optionAccWizardHat: "کلاه جادوگر",
      optionAccCrown: "تاج",
      optionManeRainbow: "رنگین‌کمانی",
      optionManeSolid: "رنگ دلخواه",
      optionManeNone: "ندارد",
      optionTrailRainbow: "رنگین‌کمانی",
      optionTrailStars: "ستاره‌ای",
      optionTrailHearts: "قلبی",
      optionTrailBubbles: "حبابی",
      optionTrailSparks: "جرقه‌ای",
      optionLeadAuto: "مطابق مرحله",
      optionLeadSine: "موج نرم",
      optionLeadTriangle: "مثلثی شاد",
      optionLeadSquare: "چیپ‌تونی",
      optionLeadSax: "ساکسوفون نرم",
      btnSurprise: "🎲 تصادفی",
      btnReset: "بازنشانی",
      btnPlay: "▶ بازی",
      fabLabel: "🎨 شخصی‌سازی",
      flyNamesDefault: [
        "پرده",
        "پرویز",
        "پردیس",
        "پریسا",
        "پارسا",
        "پریا",
        "پویا",
        "پانته‌آ",
        "پرستو",
        "پیمان",
      ],
      levelNames: {
        "Pineapple Party": "جشن آناناس",
        "Wizard Academy": "آکادمی جادو",
        "Sushi Cafe": "کافه سوشی",
        "Unicorn Kingdom": "پادشاهی تک‌شاخ",
        "Game Night": "شب بازی",
        "Saxophone Stage": "صحنهٔ ساکسوفون",
      },
      sectionNames: {
        "Beach Warm-Up": "گرم‌کردن ساحل",
        "Bounce Bay": "خلیج پرش",
        "Palm Grove": "نخلستان",
        "Pineapple Peak": "قلهٔ آناناس",
        "First Spells": "اولین جادوها",
        "Floating Candles": "شمع‌های شناور",
        "Room of Wands": "اتاق چوب‌جادوها",
        "Midnight Rush": "هجوم نیمه‌شب",
        "Opening Bells": "زنگ‌های آغاز",
        "Sliding Trays": "سینی‌های لغزان",
        "Wasabi Waves": "موج‌های واسابی",
        "Boba Rush": "شتاب بابا",
        "Rainbow Road": "جادهٔ رنگین‌کمان",
        "Cloud Hops": "جهش روی ابرها",
        "Starlight Steps": "پله‌های ستاره‌ای",
        "Thunder Saws": "اره‌های رعد",
        "Unicorn Finale": "فینال تک‌شاخ",
        "Rules Recap": "مرور قوانین",
        "Jenga Tower": "برج جنگا",
        "Missing Tiles": "کاشی‌های گم‌شده",
        "Pencil & Saw": "مداد و اره",
        "Final Boss Rush": "نبرد نهایی باس",
        "Sound Check": "تست صدا",
        "Melody Run": "دوی ملودی",
        Syncopation: "سینکوپ",
        "Sax Solo": "تک‌نوازی ساکسوفون",
        "Grand Finale": "فینال بزرگ",
        Opening: "آغاز",
        Rising: "اوج‌گیری",
        Peak: "قله",
        Finale: "فینال",
      },
      perkNames: [
        "سپر آناناس",
        "نگهبان مگس",
        "برگشت خوش‌شانس",
        "سُرش تک‌شاخ",
        "سپر آغاز",
        "تاج قهرمان",
        "نارنجک‌انداز",
        "لباس ضد انفجار",
        "بال‌های پهن",
      ],
      perkDescs: [
        "از این به بعد آناناس‌ها یک سپر رنگین‌کمانی ۴ ثانیه‌ای به تو می‌دهند.",
        "یک مگس دوست، اولین ضربه را در هر مرحله برایت می‌گیرد.",
        "هر برخورد ۳۰٪ کمتر به عقب پرتت می‌کند.",
        "سُرش از اول در اختیار توست؛ این قابلیت شناوری را قوی‌تر می‌کند.",
        "هر مرحله را با یک سپر رنگین‌کمانی ۵ ثانیه‌ای شروع می‌کنی.",
        "با تمام کردن همهٔ مرحله‌ها یک تاج طلایی می‌گیری.",
        "یک نارنجک سوم با خودت حمل می‌کنی و نارنجک‌ها ۳۰٪ سریع‌تر پر می‌شوند.",
        "انفجار بمب ۴۵٪ کمتر به عقب پرتت می‌کند.",
        "بال‌ها ۵۰٪ بیشتر دوام می‌آورند.",
      ],
      hintKeyStart: "Space برای شروع · دوباره Space برای چرخ",
      hintMouseStart: "کلیک یا Space برای شروع · دوباره برای چرخ",
      hintTouchStart: "برای شروع لمس کن · دوباره لمس کن تا چرخ بزنی",
      hintPadStart: "A برای شروع · دوباره A برای چرخ",
      hintPlayKey: "▶ Space",
      hintPlayMouse: "▶ کلیک",
      hintPlayTouch: "▶ لمس",
      hintPlayPad: "▶ A",
      rotateHint: "برای بهترین دید، گوشی را افقی بگیر",
      lostRetryTouch: "برای تلاش دوباره لمس کن",
      lostRetryKey: "برای تلاش دوباره Space را بزن",
      lostRetryPad: "برای تلاش دوباره A را بزن",
      resumeTouch: "برای ادامه لمس کن",
      resumePad: "برای ادامه A را بزن",
      pauseAria: "توقف",
      musicAria: "موسیقی",
      dashAria: "شتاب",
      menuAria: "بازگشت به منو",
      pauseMenuHint: "Esc = منو",
      raceButton: "🏁 مسابقه",
      raceTitle: "مسابقه",
      raceClose: "بستن",
      raceSubtitle:
        "با دوستانت روی یک مسیر مسابقه بده. هر کس اول به خط پایان برسد، برنده است!",
      raceNameLabel: "نام بازیکن تو",
      raceNamePlaceholder: "نام",
      raceQuick: "⚡ مسابقهٔ سریع",
      raceCreate: "＋ ساخت اتاق",
      raceJoin: "پیوستن",
      raceBot: "🤖 مسابقه با ربات",
      raceAddBot: "🤖 افزودن ربات",
      raceBotName: "ربات",
      raceCodePlaceholder: "کد",
      raceConnecting: "در حال اتصال...",
      raceOffline: "سرور مسابقه در دسترس نیست",
      raceLobbyTitle: "اتاق انتظار",
      raceRoomCode: "کد اتاق",
      raceShareHint:
        "دوستانت این صفحه را باز کنند، «مسابقه» را بزنند و این کد را وارد کنند.",
      raceYou: "تو",
      raceHost: "میزبان",
      racePlayers: "بازیکنان",
      raceWaitingPlayers: "منتظر پیوستن دوستان...",
      raceLevel: "مسیر",
      raceStart: "🏁 شروع",
      raceLeave: "خروج",
      raceReadyHost: "هر وقت آماده بودی، شروع کن",
      raceCopied: "کد کپی شد!",
      raceCopy: "کپی",
      raceCountdown: "آماده باش!",
      raceGo: "برو!",
      raceFinished: "تمام شد!",
      raceWipeout: "ای وای!",
      raceResultsTitle: "نتایج",
      raceWaitingResults: "در انتظار...",
      raceAllDone: "مسابقه تمام شد!",
      racePlayAgain: "🔁 دوباره",
      raceBackLobby: "اتاق انتظار",
      raceWaitingHost: "در انتظار...",
      raceNoPlayers: "هنوز بازیکنی نیست",
      raceModeLevel: "مسابقهٔ مرحله‌ای",
      raceModeEndless: "مسابقهٔ بی‌پایان",
      raceScoreLabel: "امتیاز",
      raceWatching: "دورت تمام شد! بقیه را تماشا کن...",
      raceStartEndless: "∞ شروع",
      creator: "سازندهٔ مرحله",
      creatorTitle: "سازندهٔ مرحله",
      creatorName: "نام مرحله",
      creatorHint:
        "یک قطعه انتخاب کن و برای گذاشتنش روی مسیر کلیک کن. با چرخ ماوس یا دکمه‌های جهت جابه‌جا شو. با «پاک‌کن» قطعه‌های گذاشته‌شده را بردار.",
      creatorEmpty: "هنوز مرحله‌ای ذخیره نکرده‌ای",
      creatorPan: "جابه‌جایی",
      creatorClear: "پاک کردن همه",
      creatorSave: "ذخیره",
      creatorPlay: "بازی",
      creatorPlayBanner: "مرحلهٔ خودت",
      creatorCleared: "مرحلهٔ خودت را تمام کردی!",
      creatorAgain: "برای ادامهٔ ساختن Space بزن یا لمس کن",
      creatorFinish: "پایان",
      raceTimeOut: "—",
      raceErrorNotHost: "فقط میزبان",
      raceErrorNotFound: "اتاق پیدا نشد",
      raceErrorInProgress: "مسابقه شروع شده است",
      raceErrorFull: "اتاق پر است",
      raceErrorConn: "اتصال قطع شد",
      raceErrorBadCode: "کد ۴ حرفی را وارد کن",
      raceEnterHint: "برای شروع Enter را بزن",
      tutorial: "آموزش",
      tutHop: "برای پرش Space بزن",
      tutHopMouse: "برای پرش کلیک کن",
      tutHopTouch: "برای پرش لمس کن",
      tutHold: "Space را نگه دار تا بالاتر بپری",
      tutHoldMouse: "کلیک را نگه دار تا بالاتر بپری",
      tutHoldTouch: "نگه دار تا بالاتر بپری",
      tutFlip: "در هوا دوباره Space بزن تا چرخ بزنی",
      tutFlipMouse: "در هوا دوباره کلیک کن تا چرخ بزنی",
      tutFlipTouch: "در هوا دوباره لمس کن تا چرخ بزنی",
      tutDash: "برای شتاب X را بزن",
      tutDashMouse: "برای شتاب راست‌کلیک کن",
      tutDashTouch: "برای شتاب ⚡ را لمس کن",
      tutSaw: "Space را نگه دار تا از روی اره بپری",
      tutSawMouse: "کلیک را نگه دار تا از روی اره بپری",
      tutSawTouch: "نگه دار تا از روی اره بپری",
      tutCombo: "حالا همه را با هم انجام بده!",
      tutNice: "آفرین!",
      tutDone: "آموزش تمام شد!",
      tutDoneSub: "حرکت‌ها را یاد گرفتی. نوبت مرحلهٔ ۱ است!",
      tutStartLevel: "▶ شروع مرحلهٔ ۱",
      resetProgress: "پاک کردن پیشرفت",
      resetArmed: "برای پاک کردن دوباره بزن",
      endless: "بی‌پایان",
      endlessRun: "دویدن بی‌پایان",
      endlessScores: "امتیازها",
      endlessBoardTitle: "جدول امتیازهای بی‌پایان",
      endlessEmpty: "هنوز رکوردی نداری. «بی‌پایان» را بزن و شروع کن!",
      endlessOver: "دورت تمام شد!",
      endlessDistance: "مسافت",
      endlessTier: "درجه",
      endlessTime: "زمان",
      endlessBest: "بهترین",
      endlessTierUp: "درجهٔ {n}",
      endlessNewBest: "رکورد جدید!",
      endlessAgain: "برای دویدن دوباره Space بزن یا لمس کن  ·  Esc برای منو",
      endlessClose: "برای بستن Esc بزن یا لمس کن",
      endlessOffline: "آفلاین: رکوردهای ذخیره‌شده روی همین دستگاه",
      endlessRank: "رتبهٔ جهانی: {n}",
      endlessGlobalLine: "{n} بازیکن در جدول",
      endlessBoardGlobal: "جهانی",
      endlessBoardDevice: "دستگاه",
      floatBoom: "بوم!",
      floatWall: "دیوار ترکید!",
      floatBubble: "سپر حبابی!",
      floatWings: "بال‌ها!",
      floatFeather: "سُرش پَری!",
      floatAmmo: "+نارنجک",
      floatHeartPickup: "+جان",
      floatBuddyMagnet: "{name}: آهنربای خوراکی!",
      floatBuddyBomber: "{name}: نارنجک‌انداز!",
      floatBuddyBubble: "{name}: سپر حبابی!",
      floatBombArm: "بمب!",
      floatSquish: "له شد!",
      floatGem: "جواهر +{n}!",
      floatDashCell: "شتاب +۱!",
      wingTime: "بال {n} ثانیه",
      bomberTime: "نارنجک‌انداز {n} ثانیه",
      magnetTime: "آهنربا {n} ثانیه",
      bubbleOn: "حباب",
      slideAria: "سُرش",
      grenadeAria: "پرتاب نارنجک",
      hintWild: "X شتاب · G نارنجک · S سُرش",
      hint_slide: "مانع کوتاه! S یا ⬇ را نگه دار تا از زیرش سُر بخوری",
      hint_wall: "دیوار ترک‌خورده! G (یا 💣) را بزن تا نارنجک پرتاب کنی",
      hint_bomb: "بمب ساعتی! یا با شتاب از انفجار رد شو، یا دور بمان",
      hint_enemy: "دشمن! روی سرش بپر تا له شود، یا با نارنجک منفجرش کن",
      hint_water: "استخر! داخل آب ضربه بزن تا به بالا شنا کنی",
      hint_grav: "دروازهٔ جاذبه! مدتی روی سقف می‌دوی",
      upDash: "شتاب اضافه",
      upDashDesc: "+۱ بار شتاب",
      upCharge: "شارژ سریع",
      upChargeDesc: "شتاب ۲۵٪ سریع‌تر پر می‌شود",
      upShield: "سپر رنگین‌کمانی",
      upShieldDesc: "همین حالا سپر بگیر و سپرهایت طولانی‌تر شوند",
      upBounce: "برگشت نرم",
      upBounceDesc: "به عقب پرت شدن ۲۵٪ کوتاه‌تر می‌شود",
      upGlide: "سُرش پری",
      upGlideDesc: "هنگام سقوط، پرش را نگه دار تا سُر بخوری",
      upHeart: "جان اضافه",
      upHeartDesc: "+۱ جان",
      upMagnet: "آهنربای خوراکی",
      upMagnetDesc: "خوراکی‌ها از فاصلهٔ بیشتری به سمتت کشیده می‌شوند",
      upGrenade: "کیف نارنجک",
      upGrenadeDesc: "+۱ نارنجک و پر شدن سریع‌تر نارنجک‌ها",
      upMaxed: "ارتقای ویژه",
      upMaxedDesc: "+۲۵۰ امتیاز جایزه و یک سپر",
      groupSpecies: "نوع شخصیت",
      optionSpeciesPanda: "پاندا",
      optionSpeciesCat: "گربه",
      optionSpeciesFox: "روباه",
      optionSpeciesBunny: "خرگوش",
      optionSpeciesBear: "خرس",
      optionSpeciesDragon: "اژدها",
      optionSpeciesUnicorn: "تک‌شاخ",
      optionSpeciesPenguin: "پنگوئن",
      optionSpeciesFrog: "قورباغه",
      optionSpeciesRobot: "ربات",
      optionSpeciesGhost: "روح",
      optionSpeciesSlime: "اسلایم",
      optionEarsNone: "بدون گوش",
      groupSaved: "شخصیت‌های من",
      labelSaveChar: "نام شخصیت",
      placeholderCharName: "نام این شخصیت",
      btnSaveChar: "ذخیره",
      savedEmpty: "هنوز شخصیتی ذخیره نکرده‌ای",
      charLoadAria: "بارگذاری شخصیت",
      charDeleteAria: "حذف شخصیت",
      floatOuch: "آخ!",
      myLevelDefault: "مرحلهٔ من",
      creatorTool_spike: "نیزه",
      creatorTool_block: "بلوک",
      creatorTool_tall: "بلوک بلند",
      creatorTool_crumble: "سکوی فروریز",
      creatorTool_saw: "اره",
      creatorTool_pad: "تختهٔ پرش",
      creatorTool_pit: "چاله",
      creatorTool_gate: "دروازهٔ شتاب",
      creatorTool_slideBar: "مانع سُرش",
      creatorTool_bomb: "بمب",
      creatorTool_wall: "دیوار",
      creatorTool_roller: "غلتان",
      creatorTool_hopper: "جهنده",
      creatorTool_drone: "پهپاد",
      creatorTool_grav: "جاذبه",
      creatorTool_water: "آب",
      creatorTool_wing: "بال",
      creatorTool_treat: "خوراکی",
      creatorTool_feather: "پر",
      creatorTool_ammo: "نارنجک",
      creatorTool_erase: "پاک‌کن",
    },
    fi: {
      gameTitleDefault: "Pandakorn Dash",
      heroNameDefault: "Pandakorn",
      adventureLine: "Majaraye {name}",
      levelOf: "LEVEL {n} AZ {total}  ·  {time}",
      levelPick: "LEVEL {n} AZ {total}",
      chooseLevel: "← → level-e baz shode ra entekhab kon",
      startHint:
        "Baraye shoru Space ya tap kon  ·  bepar, dobare bepar ta flip bezani",
      pauseMusicCustomize:
        "P tavaqof  ·  M musiqi  ·  C tarahi  ·  X dash  ·  G narenjak  ·  S sor khordan  ·  T âmuzesh  ·  E bipayan  ·  B emtiazha",
      perksPrefix: "Perkha: ",
      unlockFirst: "Level 1 ra tamam kon ta {perk} baz shavad",
      levelComplete: "Level {n} Tamam Shod!",
      finalHeading: "{name} hame-ye levelha ra bord!",
      score: "Emtiyaz",
      stars: "Setareha",
      hearts: "jan",
      flyingWith: "Dar parvaz ba {names}",
      moreFriends: "+ bishtar",
      newPerk: "PERK-E JADID BAZ SHOD",
      nextLevel: "Ba'di: Level {n} · {name}",
      finalClear: "Taj-e Ghahreman gerefti! Hame-ye {n} level tamam shod.",
      pressSpaceLevel: "Baraye Level {n}: {name} Space ya tap kon",
      finalReplay: "Space ya tap kon ta Level 1 dobare bazi shavad",
      pressReplay: "R ra bezan ta in level dobare bazi shavad",
      lostHeading: "Vay!",
      lostTime: "Vaght tamoom shod!",
      levelLine: "Level {n} · {name}",
      lostRetry: "Space ya tap kon ta dobare emtehan koni",
      paused: "Tavaqof",
      resume: "P ya Space ra bezan ta edame bedi",
      combo: "COMBO",
      shieldTime: "Separ {n}s",
      bannerLevel: "Level {n} · {name}",
      floatShield: "Separ! +{pts}",
      floatJoin: "{name} hamraft shod! +{pts}",
      floatStar: "Setare-ye {n}/3",
      floatCombo: "COMBO x{mult}!",
      floatPad: "BOING!",
      floatSplash: "Splash!",
      floatKnock: "Part shodi aghab!",
      floatSave: "{name} nejatat dad!",
      designTitle: "Studio-ye Tarahi",
      done: "Tamam",
      tabMe: "Man",
      tabFriends: "Doostane Magas",
      tabWorld: "Donya",
      tabMusic: "Musiqi",
      groupNameTitle: "Nam va Onvan",
      groupColors: "Rangha",
      groupStyle: "Style",
      groupTrail: "Radde-pa",
      groupFriends: "Doostane Magas",
      groupPalette: "Palet-e Man",
      groupMusic: "Musiqi",
      groupLanguage: "Zaban",
      labelHeroName: "Nam-e Ghahreman",
      labelGameTitle: "Onvan-e Bazi",
      labelFur: "Khoros",
      labelBelly: "Shekam va Puze",
      labelMarkings: "Khalha va Panjeha",
      labelInnerEars: "Dakhele Gushha",
      labelBlush: "Sorkhi-e Lapa",
      labelEyes: "Cheshmha",
      labelHornCrown: "Shakh va Taj",
      labelAccessory: "Aksesuari",
      labelAura: "Nur-e Halo",
      labelMane: "Yal",
      labelEars: "Gushha",
      labelHorn: "Shakh",
      labelPattern: "Naghsh",
      labelManeStyle: "Yal",
      labelTrailStyle: "Style-e Radde-pa",
      labelTrailA: "Rang-e Radde-pa A",
      labelTrailB: "Rang-e Radde-pa B",
      labelFlyColor: "Rang-e Badane Magas",
      labelFlyNames: "Namhaye Doostan (ba virgul)",
      labelUseWorld: "Ranghaye Donya-ye Man",
      labelSkyTop: "Aseman-e Bala",
      labelSkyBottom: "Aseman-e Payin",
      labelHills: "Tapeha",
      labelGround: "Zamin",
      labelAccent: "Rang-e Vizhe va Khatarha",
      labelSun: "Khorshid",
      labelLeadSound: "Sedaye Asli",
      labelTempo: "Tempo",
      labelVolume: "Seda",
      labelLanguage: "Zaban",
      placeholderHeroName: "Pandakorn",
      placeholderTitle: "Pandakorn Dash",
      placeholderFlyNames: "Parde, Parviz, Pardis",
      presetCandy: "Abnabat",
      presetSunset: "Ghorub",
      presetOcean: "Oghyanus",
      presetForest: "Jangal",
      presetGalaxy: "Kahkeshan",
      presetPastel: "Pastel",
      optionEarsPanda: "Panda-ye Gerd",
      optionEarsCat: "Gorbe-ye Tiz",
      optionEarsBunny: "Khargush-e Deraz",
      optionEarsBear: "Khers-e Gerd",
      optionEarsFox: "Rubah-e Tiz",
      optionEarsDragon: "Ejdeha-ye Pardar",
      optionHornUnicorn: "Shakh-e Unicorn",
      optionHornAntenna: "Anten-e Derakhshan",
      optionHornAntlers: "Shakh-e Shakhdar",
      optionHornNone: "Nadarad",
      optionPatternPanda: "Khalhaye Panda",
      optionPatternStars: "Setareha",
      optionPatternStripes: "Rahrah",
      optionPatternHearts: "Ghalbha",
      optionPatternNone: "Nadarad",
      optionAccNone: "Nadarad",
      optionAccBow: "Popi",
      optionAccFlower: "Gol",
      optionAccPartyHat: "Kolaf-e Jashn",
      optionAccGlasses: "Aynak",
      optionAccHeadphones: "Hedfone",
      optionAccWizardHat: "Kolaf-e Jadu",
      optionAccCrown: "Taj",
      optionManeRainbow: "Rangin-kaman",
      optionManeSolid: "Rang-e Man",
      optionManeNone: "Nadarad",
      optionTrailRainbow: "Rangin-kaman",
      optionTrailStars: "Setareha",
      optionTrailHearts: "Ghalbha",
      optionTrailBubbles: "Hobabha",
      optionTrailSparks: "Derakhshha",
      optionLeadAuto: "Halat-e Level",
      optionLeadSine: "Sine-ye Narm",
      optionLeadTriangle: "Triangle-e Bazi",
      optionLeadSquare: "Chiptune Square",
      optionLeadSax: "Saxophone-e Narm",
      btnSurprise: "🎲 Surprise",
      btnReset: "Reset",
      btnPlay: "▶ Play",
      fabLabel: "🎨 Tarahi",
      flyNamesDefault: [
        "Parde",
        "Parviz",
        "Pardis",
        "Parisa",
        "Parsa",
        "Paria",
        "Pouya",
        "Pantea",
        "Parastoo",
        "Peyman",
      ],
      levelNames: {
        "Pineapple Party": "Jashn-e Ananas",
        "Wizard Academy": "Akademi-ye Jadu",
        "Sushi Cafe": "Kafe-ye Sushi",
        "Unicorn Kingdom": "Mamlekat-e Unicorn",
        "Game Night": "Shab-e Bazi",
        "Saxophone Stage": "Sahne-ye Saxophone",
      },
      sectionNames: {
        "Beach Warm-Up": "Garm-kardan-e Sahel",
        "Bounce Bay": "Khalij-e Pashidan",
        "Palm Grove": "Bagh-e Nakhl",
        "Pineapple Peak": "Qolle-ye Ananas",
        "First Spells": "Avvalin Jaduha",
        "Floating Candles": "Shamha-ye Parande",
        "Room of Wands": "Otakh-e Chapdastiha",
        "Midnight Rush": "Dobe Nime-shab",
        "Opening Bells": "Zangha-ye Shoru",
        "Sliding Trays": "Sini-ha-ye Lakhzesh",
        "Wasabi Waves": "Mowjha-ye Wasabi",
        "Boba Rush": "Dobe Boba",
        "Rainbow Road": "Jadde-ye Rangin-kaman",
        "Cloud Hops": "Paridan-e Abri",
        "Starlight Steps": "Pelle-ha-ye Setarehi",
        "Thunder Saws": "Arehha-ye Ra'd",
        "Unicorn Finale": "Final-e Unicorn",
        "Rules Recap": "Morur-e Qavanin",
        "Jenga Tower": "Borj-e Jenga",
        "Missing Tiles": "Khaneha-ye Gomshode",
        "Pencil & Saw": "Medad va Areh",
        "Final Boss Rush": "Dobe Akharin Boss",
        "Sound Check": "Barresi-ye Seda",
        "Melody Run": "Dobe Melodi",
        Syncopation: "Syncopation",
        "Sax Solo": "Solo-ye Sax",
        "Grand Finale": "Final-e Bozorg",
        Opening: "Shoru",
        Rising: "Pishravi",
        Peak: "Qolle",
        Finale: "Payan",
      },
      perkNames: [
        "Separ-e Ananas",
        "Negahban-e Magas",
        "Bazgasht-e Khoshshans",
        "Seilane Unicorn",
        "Separ-e Encore",
        "Taj-e Ghahreman",
        "Grenad-andaz",
        "Lebas-e Zedd-e Enfejar",
        "Bal-ha-ye Pahn",
      ],
      perkDescs: [
        "Ananas-ha hala yek separ-e 4 saniye-i rangin-kamani midahand.",
        "Yek doost-e magas avvalin zarbe ra dar har level migirad.",
        "Har barkhord 30% kamtar aghabat partet mikonad.",
        "Seilane az avval baraye tost; in perk shenavari ra ghavi-tar mikonad.",
        "Har level ra ba yek separ-e 5 saniye-i rangin-kamani shoru kon.",
        "Yek taj-e talai baraye tamam kardan-e hame-ye levelha.",
        "Yek narenjak-e sevvom hamrah dar va narenjak-ha 30% sari-tar por mishavand.",
        "Enfejar-e bomb-ha 45% kamtar aghabat partet mikonad.",
        "Bal-ha 50% bishtar mimanand.",
      ],
      hintKeyStart: "Space baraye shoru · dobare Space baraye flip",
      hintMouseStart: "Click ya Space baraye shoru · dobare baraye flip",
      hintTouchStart: "Tap kon ta shoru shavad · dobare tap kon ta flip bezani",
      hintPadStart: "A baraye shoru · dobare A baraye flip",
      hintPlayKey: "▶ Space",
      hintPlayMouse: "▶ Click",
      hintPlayTouch: "▶ Tap",
      hintPlayPad: "▶ A",
      rotateHint: "Baraye behtarin did, landscape kon",
      lostRetryTouch: "Baraye dobare tap kon",
      lostRetryKey: "Baraye dobare Space bezan",
      lostRetryPad: "Baraye dobare A bezan",
      resumeTouch: "Baraye edame tap kon",
      resumePad: "Baraye edame A bezan",
      pauseAria: "Tavaqof",
      musicAria: "Musiqi",
      dashAria: "Dash",
      menuAria: "Bazgasht be menu",
      pauseMenuHint: "Esc = menu",
      raceButton: "🏁 Race",
      raceTitle: "Race",
      raceClose: "Bastan",
      raceSubtitle:
        "Ba doostanet ro-ye yek masir race bede. Avali ke beresad bordast!",
      raceNameLabel: "Nam-e racer-e to",
      raceNamePlaceholder: "Nam",
      raceQuick: "⚡ Quick",
      raceCreate: "＋ Otâq",
      raceJoin: "Vorud",
      raceBot: "🤖 Race ba Bot",
      raceAddBot: "🤖 Bot",
      raceBotName: "Bot",
      raceCodePlaceholder: "Code",
      raceConnecting: "Dar hale ettesal...",
      raceOffline: "Race server khamush ast",
      raceLobbyTitle: "Lobby",
      raceRoomCode: "Kod-e Otagh",
      raceShareHint:
        "Doostanet in safhe ra baz konand, Race ra bezanand va in kod ra vared konand.",
      raceYou: "to",
      raceHost: "Mizban",
      racePlayers: "Race-con-ha",
      raceWaitingPlayers: "Montazere payvastan-e doostan...",
      raceLevel: "Masir",
      raceStart: "🏁 Shoru",
      raceLeave: "Khoruj",
      raceReadyHost: "Har vaght amade boodi shoru kon",
      raceCopied: "Kod copy shod!",
      raceCopy: "Copy",
      raceCountdown: "Amade bash!",
      raceGo: "Boro!",
      raceFinished: "Tamam shod!",
      raceWipeout: "Akh!",
      raceResultsTitle: "Results",
      raceWaitingResults: "Waiting...",
      raceAllDone: "Race tamam shod!",
      racePlayAgain: "🔁 Dobare",
      raceBackLobby: "Lobby",
      raceWaitingHost: "Waiting...",
      raceNoPlayers: "Hanoz kasi nist",
      raceModeLevel: "Mosabeghe-ye Marhale",
      raceModeEndless: "Mosabeghe-ye Bipayan",
      raceScoreLabel: "Emtiaz",
      raceWatching: "Dor tamam shod! Baghiye ra tamasha kon...",
      raceStartEndless: "∞ Shoru",
      creator: "Sazande",
      creatorTitle: "Sazande-ye Marhale",
      creatorName: "Nam-e marhale",
      creatorHint:
        "Yek qet'e entekhab kon, baad rooye masir click kon. Ba charkh-e mouse ya dokmeha jabeja sho. Ba pak-kon qet'e ra bardar.",
      creatorEmpty: "Hanoz marhale-i zakhire nashode",
      creatorPan: "Jabejaei",
      creatorClear: "Pak",
      creatorSave: "Zakhire",
      creatorPlay: "Bazi",
      creatorPlayBanner: "Marhale-ye khodat",
      creatorCleared: "Marhale-ye khodat ra rad kardi!",
      creatorAgain: "Baraye edame-ye sakhtan Space ya tap kon",
      creatorFinish: "Payan",
      raceTimeOut: "—",
      raceErrorNotHost: "Faqat mizban",
      raceErrorNotFound: "Otâq peyda nashod",
      raceErrorInProgress: "Race shoru shode",
      raceErrorFull: "Otâq por ast",
      raceErrorConn: "Ettesal ghat shod",
      raceErrorBadCode: "Yek kod-e 4 harfi",
      raceEnterHint: "Baraye shoru Enter ra bezan",
      tutorial: "Âmuzesh",
      tutHop: "Baraye paridan Space ra bezan",
      tutHopMouse: "Baraye paridan click kon",
      tutHopTouch: "Baraye paridan tap kon",
      tutHold: "Space ra negah dar ta balatar bepari",
      tutHoldMouse: "Click ra negah dar ta balatar bepari",
      tutHoldTouch: "Negah dar ta balatar bepari",
      tutFlip: "To hava dobare Space ra bezan ta flip bezani",
      tutFlipMouse: "To hava dobare click kon ta flip bezani",
      tutFlipTouch: "To hava dobare tap kon ta flip bezani",
      tutDash: "Baraye dash X ra bezan",
      tutDashMouse: "Baraye dash right-click kon",
      tutDashTouch: "Baraye dash ⚡ ra tap kon",
      tutSaw: "Baraye paridan az arre Space ra negah dar",
      tutSawMouse: "Baraye paridan az arre click ra negah dar",
      tutSawTouch: "Baraye paridan az arre negah dar",
      tutCombo: "Hala hame ra ba ham!",
      tutNice: "Âfarin!",
      tutDone: "Âmuzesh tamam shod!",
      tutDoneSub: "Harakat ra yad gerefti. Hala Level 1!",
      tutStartLevel: "▶ Shoru-ye Level 1",
      resetProgress: "Pak kardan-e pishraft",
      resetArmed: "Baraye pak kardan dobare bezan",
      endless: "Bipayan",
      endlessRun: "Dovidan-e Bipayan",
      endlessScores: "Emtiazha",
      endlessBoardTitle: "Jadval-e Emtiaz-e Bipayan",
      endlessEmpty: "Hanoz run-e bipayan nadashti. Bipayan ra bezan!",
      endlessOver: "Dor tamoom shod!",
      endlessDistance: "Masafat",
      endlessTier: "Tier",
      endlessTime: "Zaman",
      endlessBest: "Behtarin",
      endlessTierUp: "TIER {n}",
      endlessNewBest: "REKORD-E TAZE!",
      endlessAgain: "Baraye dobare Space ya tap kon  ·  Esc baraye menu",
      endlessClose: "Esc ya tap baraye bastan",
      endlessOffline: "Offline: runhaye zakhire-shode bar in dastgah",
      endlessRank: "Rank-e jahani #{n}",
      endlessGlobalLine: "{n} bazikon dar jadval",
      endlessBoardGlobal: "Jahani",
      endlessBoardDevice: "Dastgah",
      floatBoom: "BOOM!",
      floatWall: "Divar tarakid!",
      floatBubble: "Separ-e Hobabi!",
      floatWings: "Balha!",
      floatFeather: "Seilane Par!",
      floatAmmo: "+Narenjak",
      floatHeartPickup: "+Ghalb",
      floatBuddyMagnet: "{name}: Ahanrobay-e Khoraki!",
      floatBuddyBomber: "{name}: Narenjak-andaz!",
      floatBuddyBubble: "{name}: Separ-e Hobabi!",
      floatBombArm: "Bomb!",
      floatSquish: "Squish!",
      floatGem: "Javaher +{n}!",
      floatDashCell: "Dash +1!",
      wingTime: "Bal {n}s",
      bomberTime: "Narenjak-andaz {n}s",
      magnetTime: "Ahanroba {n}s",
      bubbleOn: "Hobab",
      slideAria: "Sor khordan",
      grenadeAria: "Partab-e narenjak",
      hintWild: "X dash · G narenjak · S sor khordan",
      hint_slide: "Mane'-e kootah! S ya ⬇ ra negah dar ta sor bokhori",
      hint_wall:
        "Divar-e tarak-khorde! G (ya 💣) ra bezan ta narenjak biandazi",
      hint_bomb:
        "Bomb-e sa'ati! Ba dash az enfejar rad sho, ya az an door bash",
      hint_enemy:
        "Doshman! Rooye sarash bepar ta leh shavad, ya monfajerash kon",
      hint_water: "Estakhr! Dakhel-e ab zarbe bezan ta bala shavi",
      hint_grav: "Darvaze-ye jozbe! Moddati rooye saghf midavi",
      upDash: "Dash-e Bishtar",
      upDashDesc: "+1 dash charge",
      upCharge: "Charge-e Sari",
      upChargeDesc: "Dash 25% sari-tar por mishavad",
      upShield: "Separ-e Rangin-Kamani",
      upShieldDesc: "Foran separ, va separhaye bolandtar",
      upBounce: "Partab-e Narm",
      upBounceDesc: "Partabha 25% kootahtar mishavand",
      upGlide: "Parvaz-e Par",
      upGlideDesc: "Dar oftadan jump ra negah dar ta sor bokhori",
      upHeart: "Ghalb-e Ezafe",
      upHeartDesc: "+1 ghalb",
      upMagnet: "Ahanrobay-e Khoraki",
      upMagnetDesc: "Khorakiha az door-tar be sametet miaiand",
      upGrenade: "Kif-e Narenjak",
      upGrenadeDesc: "+1 narenjak va por shodan-e sari-tar-e narenjakha",
      upMaxed: "Niroo-ye Vizhe",
      upMaxedDesc: "+250 emtiaz-e jayeze va yek separ",
      groupSpecies: "Jenis karakter",
      optionSpeciesPanda: "Panda",
      optionSpeciesCat: "Kucing",
      optionSpeciesFox: "Rubah",
      optionSpeciesBunny: "Kelinci",
      optionSpeciesBear: "Beruang",
      optionSpeciesDragon: "Naga",
      optionSpeciesUnicorn: "Unicorn",
      optionSpeciesPenguin: "Pinguin",
      optionSpeciesFrog: "Katak",
      optionSpeciesRobot: "Robot",
      optionSpeciesGhost: "Hantu",
      optionSpeciesSlime: "Slime",
      optionEarsNone: "Tanpa telinga",
      groupSaved: "Karakter saya",
      labelSaveChar: "Nama karakter",
      placeholderCharName: "Namai tampilan ini",
      btnSaveChar: "Simpan",
      savedEmpty: "Belum ada karakter tersimpan",
      charLoadAria: "Muat karakter",
      charDeleteAria: "Hapus karakter",
      floatOuch: "Aduh!",
      myLevelDefault: "Level saya",
      creatorTool_spike: "Paku",
      creatorTool_block: "Balok",
      creatorTool_tall: "Balok tinggi",
      creatorTool_crumble: "Papan runtuh",
      creatorTool_saw: "Gergaji",
      creatorTool_pad: "Papan lompat",
      creatorTool_pit: "Jurang",
      creatorTool_gate: "Gerbang dash",
      creatorTool_slideBar: "Palang luncur",
      creatorTool_bomb: "Bom",
      creatorTool_wall: "Dinding",
      creatorTool_roller: "Penggelinding",
      creatorTool_hopper: "Pelompat",
      creatorTool_drone: "Drone",
      creatorTool_grav: "Gravitasi",
      creatorTool_water: "Air",
      creatorTool_wing: "Sayap",
      creatorTool_treat: "Camilan",
      creatorTool_feather: "Bulu",
      creatorTool_ammo: "Granat",
      creatorTool_erase: "Hapus",
    },
  };
  // Modes panel strings (main-menu play modes hub).
  TX.en.fullscreen = "Fullscreen";
  TX.en.exitFullscreen = "Exit fullscreen";
  TX.en.modes = "Modes";
  TX.fa.fullscreen = "تمام‌صفحه";
  TX.fa.exitFullscreen = "خروج از تمام‌صفحه";
  TX.fa.modes = "حالت\u200cها";
  TX.fi.fullscreen = "Fullscreen";
  TX.fi.exitFullscreen = "Khoruj az fullscreen";
  TX.fi.modes = "Halat-ha";
  function curLang() {
    return cust && cust.lang && TX[cust.lang] ? cust.lang : "en";
  }
  function localizeDigits(s) {
    if (curLang() !== "fa") return String(s);
    return String(s).replace(/[0-9]/g, function (d) {
      return "\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9".charAt(
        Number(d),
      );
    });
  }
  function T(key, vars) {
    var lang = curLang();
    var dict = TX[lang] || TX.en;
    var s = dict[key];
    if (s === undefined) s = TX.en[key];
    if (s === undefined) return key;
    if (vars) {
      for (var k in vars) {
        s = s.split("{" + k + "}").join(String(vars[k]));
      }
    }
    return localizeDigits(s);
  }
  function N(v) {
    return localizeDigits(v);
  }
  function levelNameOf(lv) {
    var dict = (TX[curLang()] || TX.en).levelNames || {};
    var exact = dict[lv.name];
    if (exact !== undefined) return localizeDigits(exact);
    // Generated name "Theme Base 7": localize the base, keep the number.
    var m = /^(.*)\s(\d+)$/.exec(lv.name);
    if (m && dict[m[1]] !== undefined) {
      return localizeDigits(dict[m[1]] + " " + m[2]);
    }
    return localizeDigits(lv.name);
  }
  function sectionNameOf(sec) {
    if (!sec) return "";
    var dict = (TX[curLang()] || TX.en).sectionNames || {};
    return localizeDigits(dict[sec.name] || sec.name);
  }
  function perkNameAt(i) {
    var arr = (TX[curLang()] || TX.en).perkNames || [];
    return localizeDigits(arr[i] || (PERKS[i] && PERKS[i].name) || "");
  }
  function perkDescAt(i) {
    var arr = (TX[curLang()] || TX.en).perkDescs || [];
    return localizeDigits(arr[i] || (PERKS[i] && PERKS[i].desc) || "");
  }
  function languageButtonsHtml() {
    var out = "";
    for (var i = 0; i < LANG_ORDER.length; i++) {
      var code = LANG_ORDER[i];
      var label = LANG_LABELS[code];
      out +=
        '<button type="button" class="pd-langbtn' +
        (curLang() === code ? " is-on" : "") +
        '" data-lang="' +
        code +
        '">' +
        label +
        "</button>";
    }
    return out;
  }
  /* 2b. CUSTOMIZATION — a full Design Studio for the hero, friends, world,
   *     and music. Everything saves to localStorage and draws live. */
  var CUSTOM_KEY = "PD_CUSTOM_V1";
  var DEFAULT_FLY_NAMES = [
    "Parde",
    "Parviz",
    "Pardis",
    "Parisa",
    "Parsa",
    "Paria",
    "Pouya",
    "Pantea",
    "Parastoo",
    "Peyman",
  ];
  var WORLD_PRESETS = {
    candy: {
      skyTop: "#ffe3f1",
      skyBottom: "#cfe9ff",
      hills: "#ffc2df",
      ground: "#fff4fb",
      accent: "#ff7fae",
      sun: "#ffe08a",
    },
    sunset: {
      skyTop: "#5b2a86",
      skyBottom: "#ff9e6b",
      hills: "#8a3f78",
      ground: "#ffe9d6",
      accent: "#ffb347",
      sun: "#fff1a8",
    },
    ocean: {
      skyTop: "#b8ecff",
      skyBottom: "#4aa8e0",
      hills: "#2d7fb8",
      ground: "#e8fbff",
      accent: "#1fb5a8",
      sun: "#fff3b0",
    },
    forest: {
      skyTop: "#e6f7d9",
      skyBottom: "#a8d5a2",
      hills: "#5aa469",
      ground: "#f4ffe9",
      accent: "#f08a4b",
      sun: "#ffe98a",
    },
    galaxy: {
      skyTop: "#1a1640",
      skyBottom: "#5b2c83",
      hills: "#32215e",
      ground: "#e9dcff",
      accent: "#ff6ad5",
      sun: "#ffe58f",
    },
    pastel: {
      skyTop: "#e9f4ff",
      skyBottom: "#fde8ff",
      hills: "#c7e8d4",
      ground: "#fffaf2",
      accent: "#8f8cff",
      sun: "#ffd98a",
    },
  };
  var CUSTOM_LISTS = {
    species: [
      "panda",
      "cat",
      "fox",
      "bunny",
      "bear",
      "dragon",
      "unicorn",
      "penguin",
      "frog",
      "robot",
      "ghost",
      "slime",
    ],
    earStyle: ["panda", "cat", "bunny", "bear", "fox", "dragon", "none"],
    hornStyle: ["unicorn", "antenna", "antlers", "none"],
    pattern: ["panda", "stars", "stripes", "hearts", "none"],
    accessory: [
      "none",
      "bow",
      "flower",
      "partyHat",
      "glasses",
      "headphones",
      "wizardHat",
      "crown",
    ],
    maneStyle: ["rainbow", "solid", "none"],
    trailStyle: ["rainbow", "stars", "hearts", "bubbles", "sparks"],
    musicLead: ["auto", "sine", "triangle", "square", "sax"],
    lang: ["en", "fa", "fi"],
  };
  var CUSTOM_COLORS = [
    "fur",
    "fur2",
    "patch",
    "earColor",
    "cheek",
    "eyeColor",
    "hornColor",
    "accessoryColor",
    "aura",
    "maneColor",
    "trailColor",
    "trailColor2",
    "flyColor",
    "skyTop",
    "skyBottom",
    "hills",
    "ground",
    "accent",
    "sun",
  ];
  var DEFAULT_CUSTOM = {
    lang: "en",
    heroName: "Pandacorn",
    title: "Pandacorn Dash",
    species: "panda",
    fur: "#fffaf2",
    fur2: "#ffe9df",
    patch: "#2b2340",
    earColor: "#ff9ec2",
    cheek: "#ffb3c7",
    eyeColor: "#2b2340",
    hornColor: "#ffd35c",
    accessoryColor: "#ff9ec2",
    aura: "#ffd66b",
    maneColor: "#ff9ec2",
    earStyle: "panda",
    hornStyle: "unicorn",
    pattern: "panda",
    accessory: "none",
    maneStyle: "rainbow",
    trailStyle: "rainbow",
    trailColor: "#ff8fd0",
    trailColor2: "#8fd9ff",
    flyColor: "#7fd8ea",
    flyNames:
      "Parde, Parviz, Pardis, Parisa, Parsa, Paria, Pouya, Pantea, Parastoo, Peyman",
    worldCustom: false,
    skyTop: "#fff4c4",
    skyBottom: "#ffd696",
    hills: "#bee8a0",
    ground: "#fff7e0",
    accent: "#ff8c5a",
    sun: "#ffd25a",
    musicLead: "auto",
    musicTempo: 1,
    musicVol: 0.8,
  };
  // Character types: each one picks a body shape, matching features and a
  // starter palette. Every part stays editable afterwards.
  var SPECIES_PRESETS = {
    panda: {
      earStyle: "panda",
      hornStyle: "unicorn",
      pattern: "panda",
      maneStyle: "rainbow",
      cols: {
        fur: "#fffaf2",
        fur2: "#ffe9df",
        patch: "#2b2340",
        earColor: "#ff9ec2",
        cheek: "#ffb3c7",
        eyeColor: "#2b2340",
        hornColor: "#ffd35c",
        accessoryColor: "#ff9ec2",
        maneColor: "#ff9ec2",
        aura: "#ffd66b",
      },
    },
    cat: {
      earStyle: "cat",
      hornStyle: "none",
      pattern: "stripes",
      maneStyle: "none",
      cols: {
        fur: "#ffd9a8",
        fur2: "#fff3e0",
        patch: "#c97b3d",
        earColor: "#ffb3c7",
        cheek: "#ff9db5",
        eyeColor: "#2f6b4a",
        hornColor: "#ffd35c",
        accessoryColor: "#ff9ec2",
        maneColor: "#ffd66b",
        aura: "#ffe08a",
      },
    },
    fox: {
      earStyle: "fox",
      hornStyle: "none",
      pattern: "none",
      maneStyle: "none",
      cols: {
        fur: "#ff9c4a",
        fur2: "#fff4e6",
        patch: "#7a3f1d",
        earColor: "#ffd0a8",
        cheek: "#ffb38a",
        eyeColor: "#2b2340",
        hornColor: "#ffd35c",
        accessoryColor: "#9fe8ff",
        maneColor: "#ffb347",
        aura: "#ffc46b",
      },
    },
    bunny: {
      earStyle: "bunny",
      hornStyle: "none",
      pattern: "hearts",
      maneStyle: "none",
      cols: {
        fur: "#fff1f5",
        fur2: "#ffffff",
        patch: "#ff8fb8",
        earColor: "#ffb3d1",
        cheek: "#ffa8c8",
        eyeColor: "#5b2a4a",
        hornColor: "#ffd35c",
        accessoryColor: "#ff9ec2",
        maneColor: "#ffc2dd",
        aura: "#ffc9e0",
      },
    },
    bear: {
      earStyle: "bear",
      hornStyle: "none",
      pattern: "none",
      maneStyle: "none",
      cols: {
        fur: "#b97a4e",
        fur2: "#f2d3b3",
        patch: "#6b4226",
        earColor: "#e7b58d",
        cheek: "#e79a8a",
        eyeColor: "#2b2340",
        hornColor: "#ffd35c",
        accessoryColor: "#9fe8ff",
        maneColor: "#d9a577",
        aura: "#ffd08a",
      },
    },
    dragon: {
      earStyle: "dragon",
      hornStyle: "none",
      pattern: "stars",
      maneStyle: "solid",
      cols: {
        fur: "#6fd6c0",
        fur2: "#d8fff2",
        patch: "#1f7a6b",
        earColor: "#ffb347",
        cheek: "#ff9db5",
        eyeColor: "#2b2340",
        hornColor: "#ffb347",
        accessoryColor: "#ff8c5a",
        maneColor: "#2f9d8a",
        aura: "#8fffe0",
      },
    },
    unicorn: {
      earStyle: "cat",
      hornStyle: "unicorn",
      pattern: "stars",
      maneStyle: "rainbow",
      cols: {
        fur: "#fff6fb",
        fur2: "#ffffff",
        patch: "#ff9ec2",
        earColor: "#c9b6ff",
        cheek: "#ffb3d1",
        eyeColor: "#4a3f8a",
        hornColor: "#ffd35c",
        accessoryColor: "#c9b6ff",
        maneColor: "#ff9ec2",
        aura: "#ffd6f0",
      },
    },
    penguin: {
      earStyle: "none",
      hornStyle: "none",
      pattern: "none",
      maneStyle: "none",
      cols: {
        fur: "#2f3a56",
        fur2: "#ffffff",
        patch: "#ffb347",
        earColor: "#ffb347",
        cheek: "#ffb3c7",
        eyeColor: "#2b2340",
        hornColor: "#ffb347",
        accessoryColor: "#ff9ec2",
        maneColor: "#9fe8ff",
        aura: "#9fe8ff",
      },
    },
    frog: {
      earStyle: "none",
      hornStyle: "none",
      pattern: "none",
      maneStyle: "none",
      cols: {
        fur: "#7ed957",
        fur2: "#d9f7b8",
        patch: "#3f8f3a",
        earColor: "#7ed957",
        cheek: "#ffb3c7",
        eyeColor: "#2b2340",
        hornColor: "#ffd35c",
        accessoryColor: "#ff9ec2",
        maneColor: "#9fe8ff",
        aura: "#c8ff9a",
      },
    },
    robot: {
      earStyle: "none",
      hornStyle: "none",
      pattern: "stars",
      maneStyle: "none",
      cols: {
        fur: "#bfd4e6",
        fur2: "#eef6ff",
        patch: "#5b6b8a",
        earColor: "#ffb347",
        cheek: "#9fe8ff",
        eyeColor: "#38e8ff",
        hornColor: "#ffd35c",
        accessoryColor: "#ff9ec2",
        maneColor: "#9fe8ff",
        aura: "#9fe8ff",
      },
    },
    ghost: {
      earStyle: "none",
      hornStyle: "none",
      pattern: "stars",
      maneStyle: "none",
      cols: {
        fur: "#f4f0ff",
        fur2: "#ffffff",
        patch: "#b39ddb",
        earColor: "#c9b6ff",
        cheek: "#ffc2dd",
        eyeColor: "#4a3f7a",
        hornColor: "#ffd35c",
        accessoryColor: "#c9b6ff",
        maneColor: "#c9b6ff",
        aura: "#d9c8ff",
      },
    },
    slime: {
      earStyle: "none",
      hornStyle: "none",
      pattern: "none",
      maneStyle: "none",
      cols: {
        fur: "#8ef0c8",
        fur2: "#d8fff0",
        patch: "#2fa88a",
        earColor: "#8ef0c8",
        cheek: "#ffb3c7",
        eyeColor: "#2b2340",
        hornColor: "#ffd35c",
        accessoryColor: "#ff9ec2",
        maneColor: "#9fe8ff",
        aura: "#b8ffe0",
      },
    },
  };
  var cust = cloneCustom(DEFAULT_CUSTOM);
  var designOpen = false;
  var designUI = null;
  var designChromeState = "";

  function cloneCustom(src) {
    var out = {};
    for (var k in DEFAULT_CUSTOM) {
      out[k] = src && src[k] !== undefined ? src[k] : DEFAULT_CUSTOM[k];
    }
    return out;
  }
  function isHexColor(v) {
    return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
  }
  function escapeAttr(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
  function sanitizeCustomValue(key, value) {
    var def = DEFAULT_CUSTOM[key];
    if (CUSTOM_COLORS.indexOf(key) >= 0) {
      return isHexColor(value) ? String(value).toLowerCase() : def;
    }
    if (CUSTOM_LISTS[key]) {
      return CUSTOM_LISTS[key].indexOf(value) >= 0 ? value : def;
    }
    if (key === "worldCustom") return !!value;
    if (key === "musicTempo") {
      return clamp(num(value, def), 0.7, 1.4);
    }
    if (key === "musicVol") return clamp(num(value, def), 0, 1);
    if (key === "heroName") return String(value || "").slice(0, 16);
    if (key === "title") return String(value || "").slice(0, 24);
    if (key === "flyNames") return String(value || "").slice(0, 220);
    return def;
  }
  function loadCustom() {
    cust = cloneCustom(DEFAULT_CUSTOM);
    try {
      var raw = window.localStorage.getItem(CUSTOM_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data && typeof data === "object") {
        for (var k in DEFAULT_CUSTOM) {
          if (Object.prototype.hasOwnProperty.call(data, k)) {
            cust[k] = sanitizeCustomValue(k, data[k]);
          }
        }
      }
    } catch (e) {
      /* storage may be blocked; play with defaults */
    }
  }
  function saveCustom() {
    try {
      window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(cust));
    } catch (e) {
      /* ignore */
    }
  }
  /* 2c. SAVED CHARACTERS — named looks the player can save, reload and
   *     delete from the Design Studio. Look fields only; language, world
   *     palette and music stay with the player, not the character. */
  var SAVED_CHARS_KEY = "PD_SAVED_CHARS_V1";
  var SAVED_CHARS_MAX = 8;
  var CHAR_LOOK_FIELDS = [
    "heroName",
    "species",
    "fur",
    "fur2",
    "patch",
    "earColor",
    "cheek",
    "eyeColor",
    "hornColor",
    "accessoryColor",
    "aura",
    "maneColor",
    "earStyle",
    "hornStyle",
    "pattern",
    "accessory",
    "maneStyle",
    "trailStyle",
    "trailColor",
    "trailColor2",
  ];
  var savedChars = [];
  function snapshotCharacter(src) {
    var out = {};
    for (var i = 0; i < CHAR_LOOK_FIELDS.length; i++) {
      var k = CHAR_LOOK_FIELDS[i];
      out[k] = sanitizeCustomValue(
        k,
        src && src[k] !== undefined ? src[k] : cust[k],
      );
    }
    return out;
  }
  function loadSavedChars() {
    savedChars = [];
    try {
      var raw = window.localStorage.getItem(SAVED_CHARS_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!Array.isArray(data)) return;
      for (
        var i = 0;
        i < data.length && savedChars.length < SAVED_CHARS_MAX;
        i++
      ) {
        var rec = data[i] || {};
        var nm = cleanBoardName(rec.name).slice(0, 18);
        if (!nm || !rec.look || typeof rec.look !== "object") continue;
        savedChars.push({ name: nm, look: snapshotCharacter(rec.look) });
      }
    } catch (e) {
      /* storage may be blocked; keep an empty shelf */
    }
  }
  function persistSavedChars() {
    try {
      window.localStorage.setItem(SAVED_CHARS_KEY, JSON.stringify(savedChars));
    } catch (e) {
      /* ignore */
    }
  }
  function saveCharacterAs(rawName) {
    var nm = String(rawName === undefined ? "" : rawName)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 18);
    if (!nm) nm = heroDisplayName().slice(0, 18) || "Pandacorn";
    var look = snapshotCharacter(cust);
    var found = -1;
    for (var i = 0; i < savedChars.length; i++) {
      if (savedChars[i].name.toLowerCase() === nm.toLowerCase()) {
        found = i;
        break;
      }
    }
    if (found >= 0) {
      savedChars[found] = { name: nm, look: look };
    } else {
      savedChars.push({ name: nm, look: look });
      if (savedChars.length > SAVED_CHARS_MAX) savedChars.shift();
    }
    persistSavedChars();
    renderSavedChars();
    if (audio) sfx.sushi();
    return {
      ok: true,
      index: found >= 0 ? found : savedChars.length - 1,
      count: savedChars.length,
    };
  }
  function loadCharacterAt(i) {
    var rec = savedChars[i];
    if (!rec) return false;
    for (var k in rec.look) {
      if (Object.prototype.hasOwnProperty.call(rec.look, k)) {
        cust[k] = sanitizeCustomValue(k, rec.look[k]);
      }
    }
    applyCustomChange();
    syncDesignInputs();
    refreshOptionThumbs();
    renderSavedChars();
    updateDocumentTitle();
    if (audio) sfx.star();
    return true;
  }
  function deleteCharacterAt(i) {
    if (!savedChars[i]) return false;
    savedChars.splice(i, 1);
    persistSavedChars();
    renderSavedChars();
    return true;
  }
  function savedCharsHtml() {
    if (!savedChars.length) {
      return (
        '<div class="pd-char-empty">' + escapeAttr(T("savedEmpty")) + "</div>"
      );
    }
    var out = '<div class="pd-char-grid">';
    for (var i = 0; i < savedChars.length; i++) {
      var rec = savedChars[i];
      out +=
        '<div class="pd-char-card">' +
        '<button type="button" class="pd-char-load" data-char-load="' +
        i +
        '" title="' +
        escapeAttr(T("charLoadAria") + ": " + rec.name) +
        '"><img class="pd-char-art" src="' +
        heroThumbURL(rec.look, "full") +
        '" alt="" width="96" height="96"><span class="pd-char-name">' +
        escapeAttr(rec.name) +
        "</span></button>" +
        '<button type="button" class="pd-char-del" data-char-del="' +
        i +
        '" aria-label="' +
        escapeAttr(T("charDeleteAria") + ": " + rec.name) +
        '">\u2715</button></div>';
    }
    return out + "</div>";
  }
  function renderSavedChars() {
    if (!designUI || !designUI.panel) return;
    try {
      var box = designUI.panel.querySelector("[data-saved-chars]");
      if (box) box.innerHTML = savedCharsHtml();
    } catch (e) {
      /* ignore */
    }
  }
  function saveCharacterFromInput() {
    if (!designUI || !designUI.panel) return;
    var input = designUI.panel.querySelector("#pd-char-name");
    var res = saveCharacterAs(input ? input.value : "");
    if (input) input.value = "";
    return res;
  }
  function applySpecies(key) {
    var p = SPECIES_PRESETS[key];
    if (!p) return;
    cust.species = key;
    cust.earStyle = p.earStyle;
    cust.hornStyle = p.hornStyle;
    cust.pattern = p.pattern;
    cust.maneStyle = p.maneStyle;
    for (var ck in p.cols) cust[ck] = p.cols[ck];
    applyCustomChange();
    syncDesignInputs();
    refreshOptionThumbs();
  }
  function hexToRgb(c) {
    if (Array.isArray(c)) return c;
    if (typeof c === "string") {
      var s = c.trim();
      if (s.charAt(0) === "#") s = s.slice(1);
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      if (s.length === 6) {
        var n = parseInt(s, 16);
        if (isFinite(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
    }
    return [255, 255, 255];
  }
  function colorCss(hex, alpha) {
    return css(hexToRgb(hex), alpha);
  }
  function displayTitle() {
    var t = String(cust.title || "").trim();
    if (!t || t === DEFAULT_CUSTOM.title) return T("gameTitleDefault");
    return t;
  }
  function heroDisplayName() {
    var n = String(cust.heroName || "").trim();
    if (!n || n === DEFAULT_CUSTOM.heroName) return T("heroNameDefault");
    return n;
  }
  function flyNames() {
    var raw = String(cust.flyNames || "");
    if (raw.replace(/\s+/g, " ").trim() === DEFAULT_CUSTOM.flyNames) {
      var loc = (TX[curLang()] || TX.en).flyNamesDefault;
      if (loc && loc.length) {
        var locOut = [];
        for (var li = 0; li < loc.length; li++)
          locOut.push(localizeDigits(loc[li]));
        return locOut;
      }
    }
    var parts = raw.split(",");
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim().slice(0, 18);
      if (p) out.push(p);
    }
    return out.length ? out : DEFAULT_FLY_NAMES.slice();
  }
  // Deterministic per-level variation: every level of a theme gets its own
  // palette tint, backdrop composition and section rhythm, so two levels of
  // the same theme never look or play the same.
  function levelVariant(i) {
    var n = ((Math.floor(i || 0) % TOTAL_LEVELS) + TOTAL_LEVELS) % TOTAL_LEVELS;
    return {
      hue: hash(n * 11.3 + 2.1),
      sat: hash(n * 7.7 + 9.4),
      light: hash(n * 5.1 + 4.2),
      layout: Math.floor(hash(n * 3.3 + 1.7) * 4),
      clouds: Math.floor(hash(n * 2.9 + 6.6) * 6),
      bunting: hash(n * 4.3 + 0.8) > 0.4,
      birds: Math.floor(hash(n * 6.1 + 3.9) * 4),
      sunSide: hash(n * 8.7 + 5.5) > 0.5 ? 1 : -1,
      sunY: 92 + hash(n * 4.8 + 7.7) * 84,
      sunSize: 54 + hash(n * 6.4 + 3.1) * 18,
      stars: Math.floor(hash(n * 9.2 + 1.4) * 26),
      sec1: 0.2 + hash(n * 12.1 + 0.3) * 0.1,
      sec2: 0.44 + hash(n * 13.7 + 0.6) * 0.12,
      sec3: 0.67 + hash(n * 15.3 + 0.9) * 0.12,
      speed: 0.95 + hash(n * 9.7 + 2.8) * 0.1,
      gap: 0.94 + hash(n * 8.3 + 4.6) * 0.12,
    };
  }
  function rgbHueShift(c, deg, satMul, lightAdd) {
    var r = c[0] / 255,
      g = c[1] / 255,
      b = c[2] / 255;
    var mx = Math.max(r, g, b),
      mn = Math.min(r, g, b);
    var h = 0,
      s = 0,
      l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    h = (((h + deg / 360) % 1) + 1) % 1;
    s = clamp(s * satMul, 0, 1);
    l = clamp(l + lightAdd, 0.04, 0.96);
    function hue2(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [
      Math.round(hue2(p, q, h + 1 / 3) * 255),
      Math.round(hue2(p, q, h) * 255),
      Math.round(hue2(p, q, h - 1 / 3) * 255),
    ];
  }
  function themedPalette(base, i) {
    var v = levelVariant(i);
    var deg = (v.hue - 0.5) * 44; // -22..+22 degrees
    var sat = 0.92 + v.sat * 0.24;
    var light = (v.light - 0.5) * 0.08;
    function adj(c, degMul, lightMul) {
      return rgbHueShift(
        c,
        deg * (degMul === undefined ? 1 : degMul),
        sat,
        light * (lightMul === undefined ? 1 : lightMul),
      );
    }
    var track = [];
    for (var t = 0; t < base.track.length; t++)
      track.push(adj(base.track[t], 0.7, 0.6));
    return {
      sky: [adj(base.sky[0]), adj(base.sky[1]), adj(base.sky[2])],
      hills: [adj(base.hills[0], 0.85), adj(base.hills[1], 0.85)],
      sun: adj(base.sun, 0.45, 0.5),
      ground: adj(base.ground, 0.3, 0.45),
      cloud: adj(base.cloud, 0.35, 0.4),
      accent: adj(base.accent),
      core: adj(base.core),
      track: track,
      stars: base.stars,
    };
  }
  function paletteForLevel(i) {
    var lv =
      typeof i === "object" && i
        ? i
        : LEVELS[clamp(Math.round(i), 0, LEVELS.length - 1)] || LEVELS[0];
    if (!cust.worldCustom) {
      var idx = typeof i === "number" ? i : endlessTierOf(elapsed);
      return themedPalette(lv.palette, idx);
    }
    var top = hexToRgb(cust.skyTop);
    var bot = hexToRgb(cust.skyBottom);
    var mid = mixColor(top, bot, 0.5);
    var hills = hexToRgb(cust.hills);
    var ground = hexToRgb(cust.ground);
    var accent = hexToRgb(cust.accent);
    var sun = hexToRgb(cust.sun);
    var white = [255, 255, 255];
    var ink = [43, 35, 64];
    return {
      sky: [top, mid, bot],
      hills: [mixColor(hills, white, 0.08), mixColor(hills, ink, 0.16)],
      sun: sun,
      ground: ground,
      cloud: mixColor(ground, white, 0.55),
      accent: accent,
      core: mixColor(accent, white, 0.62),
      track: [
        accent,
        mixColor(accent, white, 0.35),
        mixColor(accent, ink, 0.12),
        mixColor(accent, white, 0.22),
        mixColor(accent, [255, 240, 180], 0.45),
      ],
      stars: 0.18,
    };
  }
  // Section moods: across a run the sky, hills, ground and sun drift from
  // morning through noon into a golden dusk, so every quarter of the level
  // reads differently at a glance.
  function moodPalette(base, t) {
    var warm = [255, 236, 176];
    var rose = [255, 176, 150];
    var dusk = [74, 52, 128];
    var night = [38, 30, 84];
    var out = {
      sky: [base.sky[0], base.sky[1], base.sky[2]],
      hills: [base.hills[0], base.hills[1]],
      sun: base.sun,
      ground: base.ground,
      cloud: base.cloud,
      accent: base.accent,
      core: base.core,
      track: base.track,
      stars: base.stars,
      sunset: 0,
    };
    if (t <= 0.5) {
      var w = t / 0.5;
      out.sky = [
        mixColor(base.sky[0], warm, 0.26 * w),
        mixColor(base.sky[1], warm, 0.24 * w),
        mixColor(base.sky[2], [255, 216, 158], 0.26 * w),
      ];
      out.sun = mixColor(base.sun, [255, 246, 210], 0.35 * w);
    } else {
      var w2 = (t - 0.5) / 0.5;
      var noonSky = [
        mixColor(base.sky[0], warm, 0.26),
        mixColor(base.sky[1], warm, 0.24),
        mixColor(base.sky[2], [255, 216, 158], 0.26),
      ];
      var noonSun = mixColor(base.sun, [255, 246, 210], 0.35);
      out.sky = [
        mixColor(noonSky[0], night, 0.42 * w2),
        mixColor(noonSky[1], dusk, 0.4 * w2),
        mixColor(noonSky[2], rose, 0.5 * w2),
      ];
      out.hills = [
        mixColor(base.hills[0], dusk, 0.35 * w2),
        mixColor(base.hills[1], night, 0.32 * w2),
      ];
      out.ground = mixColor(base.ground, [255, 214, 170], 0.4 * w2);
      out.sun = mixColor(noonSun, [255, 140, 100], 0.6 * w2);
      out.cloud = mixColor(base.cloud, rose, 0.45 * w2);
      out.stars = Math.max(base.stars, 0.7 * w2);
      out.sunset = w2;
    }
    return out;
  }
  function activePalette() {
    var base =
      endlessActive && phase !== "title" && !designOpen
        ? paletteForLevel(endlessLevel())
        : paletteForLevel(
            phase === "title" || designOpen ? pickedLevel : levelIdx,
          );
    if (phase === "playing" || phase === "won" || phase === "lost") {
      if (tutorialActive) return base;
      return moodPalette(base, currentProgress());
    }
    return base;
  }
  function applyCustomChange() {
    saveCustom();
    updateDesignInputStates();
  }
  function setCustomPatch(patch) {
    if (!patch || typeof patch !== "object") return;
    for (var k in DEFAULT_CUSTOM) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) {
        cust[k] = sanitizeCustomValue(k, patch[k]);
      }
    }
    saveCustom();
    syncDesignInputs();
  }
  function applyWorldPreset(name) {
    var p = WORLD_PRESETS[name];
    if (!p) return;
    for (var k in p) cust[k] = p[k];
    cust.worldCustom = true;
    applyCustomChange();
    syncDesignInputs();
  }
  function pickOne(arr, avoid) {
    if (!arr.length) return avoid;
    var choices = arr;
    if (avoid !== undefined && arr.length > 1) {
      choices = arr.filter(function (v) {
        return v !== avoid;
      });
    }
    return choices[Math.floor(Math.random() * choices.length)];
  }
  function randomizeCustom() {
    var furs = [
      "#fffaf2",
      "#ffe0b5",
      "#ffd1dc",
      "#d9c8ff",
      "#c8f0e4",
      "#bfe4ff",
      "#ffe9a8",
      "#ffc9b5",
      "#e6d8ff",
      "#f7f7f7",
    ];
    var marks = [
      "#2b2340",
      "#7a4b63",
      "#5b4b8a",
      "#2d6a7a",
      "#b5506e",
      "#6b4a2f",
      "#3d4a8a",
      "#a34b3d",
    ];
    var fonds = [
      "#ffb3c7",
      "#ff9ec2",
      "#ffc79e",
      "#ffd1dc",
      "#ffa8a8",
      "#d6b8ff",
      "#b8f0e0",
    ];
    var accents = [
      "#ffe066",
      "#ff8c5a",
      "#ff9ec2",
      "#9fe8ff",
      "#9ee8c4",
      "#c9b6ff",
      "#ffd66b",
      "#8fe3d0",
    ];
    cust.species = pickOne(CUSTOM_LISTS.species);
    var spPreset = SPECIES_PRESETS[cust.species] || SPECIES_PRESETS.panda;
    cust.earStyle = spPreset.earStyle;
    cust.hornStyle = spPreset.hornStyle;
    cust.pattern = spPreset.pattern;
    cust.maneStyle = spPreset.maneStyle;
    cust.fur = pickOne(furs);
    cust.fur2 = pickOne(furs, cust.fur);
    cust.patch = pickOne(marks);
    cust.earColor = pickOne(fonds);
    cust.cheek = pickOne(fonds);
    cust.eyeColor = pickOne([
      "#2b2340",
      "#4a2f6b",
      "#1f5f6b",
      "#7a2f4f",
      "#2b4b2b",
    ]);
    cust.hornColor = pickOne([
      "#ffd35c",
      "#ff9ec2",
      "#9fe8ff",
      "#c9b6ff",
      "#9ee8c4",
      "#ffffff",
    ]);
    cust.accessoryColor = pickOne(accents);
    cust.aura = pickOne(accents);
    cust.maneColor = pickOne(fonds);
    cust.accessory = pickOne(CUSTOM_LISTS.accessory);
    cust.trailStyle = pickOne(CUSTOM_LISTS.trailStyle);
    cust.trailColor = pickOne(accents);
    cust.trailColor2 = pickOne(accents, cust.trailColor);
    cust.flyColor = pickOne([
      "#7fd8ea",
      "#9fe8ff",
      "#ffb3d1",
      "#c9b6ff",
      "#9ee8c4",
      "#ffd66b",
    ]);
    var presetNames = Object.keys(WORLD_PRESETS);
    var preset = WORLD_PRESETS[pickOne(presetNames)];
    for (var k in preset) cust[k] = preset[k];
    cust.worldCustom = true;
    saveCustom();
    syncDesignInputs();
    refreshOptionThumbs();
  }
  function resetCustom() {
    var keepLang = curLang();
    cust = cloneCustom(DEFAULT_CUSTOM);
    cust.lang = keepLang;
    saveCustom();
    syncDesignInputs();
    refreshOptionThumbs();
  }

  /* HTML Design Studio UI */
  function inputRow(label, key, type, extra) {
    return (
      '<label class="pd-row"><span>' +
      label +
      '</span><input type="' +
      type +
      '" data-key="' +
      key +
      '" value="' +
      escapeAttr(cust[key]) +
      '"' +
      (extra || "") +
      "></label>"
    );
  }
  // Quick colour swatches beside every colour input: one tap recolours
  // without opening the system colour picker.
  var DESIGN_SWATCHES = [
    "#fffaf2",
    "#ffd1dc",
    "#ffe0b5",
    "#ffe08a",
    "#9ee8c4",
    "#8fd9ff",
    "#c9b6ff",
    "#ff9ec2",
    "#ff5d8f",
    "#ffd66b",
    "#6b5a86",
    "#2b2340",
  ];
  function colorRow(label, key, extra) {
    var swatches = "";
    for (var i = 0; i < DESIGN_SWATCHES.length; i++) {
      swatches +=
        '<button type="button" class="pd-swatch" data-swatch-key="' +
        key +
        '" data-swatch="' +
        DESIGN_SWATCHES[i] +
        '" style="background:' +
        DESIGN_SWATCHES[i] +
        '" aria-label="' +
        DESIGN_SWATCHES[i] +
        '"></button>';
    }
    return (
      '<div class="pd-colorrow"><div class="pd-colorhead"><span>' +
      label +
      '</span><input type="color" data-key="' +
      key +
      '" value="' +
      escColor(cust[key]) +
      '"' +
      (extra || "") +
      '></div><div class="pd-swatches">' +
      swatches +
      "</div></div>"
    );
  }
  function escColor(v) {
    return isHexColor(v) ? v : "#ffffff";
  }
  function stackTextRow(label, key, maxLength, placeholder) {
    return (
      '<label class="pd-row pd-stack"><span>' +
      label +
      '</span><input type="text" maxlength="' +
      maxLength +
      '" data-key="' +
      key +
      '" value="' +
      escapeAttr(cust[key]) +
      '"' +
      (placeholder ? ' placeholder="' + escapeAttr(placeholder) + '"' : "") +
      "></label>"
    );
  }
  function stackTextareaRow(label, key, maxLength, placeholder) {
    return (
      '<label class="pd-row pd-stack"><span>' +
      label +
      '</span><textarea maxlength="' +
      maxLength +
      '" rows="2" data-key="' +
      key +
      '"' +
      (placeholder ? ' placeholder="' + escapeAttr(placeholder) + '"' : "") +
      ">" +
      escapeAttr(cust[key]) +
      "</textarea></label>"
    );
  }
  function rangeRow(label, key, min, max, step) {
    return (
      '<label class="pd-row"><span>' +
      label +
      '</span><span class="pd-range"><input type="range" data-key="' +
      key +
      '" min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '" value="' +
      cust[key] +
      '"><output data-output="' +
      key +
      '"></output></span></label>'
    );
  }

  /* Option thumbnails: every feature pick is a grid of live mini previews
   * instead of a dropdown, so the player sees each choice before picking. */
  function newThumbCanvas() {
    var c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    return c;
  }
  function heroThumbURL(overrides, mode) {
    var o = cloneCustom(cust);
    for (var k in overrides) o[k] = overrides[k];
    // Draw with margin on a larger canvas, then crop to a head close-up so
    // the difference between options (ears, horn, accessory, mane, pattern)
    // reads at a glance. "full" keeps the whole body for character types and
    // saved characters.
    var src = document.createElement("canvas");
    src.width = 360;
    src.height = 360;
    var g = src.getContext("2d");
    g.translate(180, 180);
    drawCustomHeroArt(g, mode === "full" ? 300 : 320, o, 0, {
      run: false,
      air: false,
      vy: 0,
    });
    var out = newThumbCanvas();
    var c = out.getContext("2d");
    c.fillStyle = "#fff7ea";
    c.fillRect(0, 0, 128, 128);
    if (mode === "full") c.drawImage(src, 34, 6, 292, 292, 0, 0, 128, 128);
    else c.drawImage(src, 45, 10, 270, 270, 0, 0, 128, 128);
    return out.toDataURL("image/png");
  }
  function trailThumbURL(style) {
    var out = newThumbCanvas();
    var c = out.getContext("2d");
    c.fillStyle = "#fff7ea";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "rgba(43,35,64,0.06)";
    c.fillRect(0, 52, 128, 24);
    if (style === "rainbow") {
      var cols = ["#ff8fd0", "#ffd66b", "#9ee8c4", "#8fd9ff", "#c9b6ff"];
      for (var i = 0; i < 5; i++) {
        c.fillStyle = cols[i];
        c.fillRect(8 + i * 23, 54, 18, 20);
      }
    } else if (style === "stars") {
      c.fillStyle = "#ffd66b";
      c.strokeStyle = "#2b2340";
      c.lineWidth = 3;
      for (var si = 0; si < 4; si++) {
        c.save();
        c.translate(24 + si * 27, 58 + (si % 2) * 12);
        c.beginPath();
        for (var sp = 0; sp < 10; sp++) {
          var a = -Math.PI / 2 + (sp * Math.PI) / 5;
          var rr = sp % 2 ? 4 : 10;
          c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
    } else if (style === "hearts") {
      c.fillStyle = "#ff5d8f";
      c.strokeStyle = "#2b2340";
      c.lineWidth = 3;
      for (var hi = 0; hi < 4; hi++) {
        c.save();
        c.translate(25 + hi * 26, 62 + (hi % 2) * 10);
        c.scale(0.8, 0.8);
        c.beginPath();
        c.moveTo(0, 10);
        c.bezierCurveTo(12, -6, 6, -14, 0, -4);
        c.bezierCurveTo(-6, -14, -12, -6, 0, 10);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
    } else if (style === "bubbles") {
      c.strokeStyle = "#2b2340";
      c.lineWidth = 3;
      for (var bi = 0; bi < 5; bi++) {
        var bx = 20 + bi * 22,
          by = 62 + (bi % 2) * 12;
        var br = 6 + (bi % 3) * 3;
        c.beginPath();
        c.arc(bx, by, br, 0, TAU);
        c.fillStyle = "rgba(143,217,255,0.5)";
        c.fill();
        c.stroke();
      }
    } else if (style === "sparks") {
      c.strokeStyle = "#2b2340";
      c.fillStyle = "#ffd66b";
      c.lineWidth = 3;
      c.lineJoin = "round";
      for (var zi = 0; zi < 4; zi++) {
        c.save();
        c.translate(24 + zi * 27, 64 + (zi % 2) * 10);
        c.beginPath();
        c.moveTo(5, -11);
        c.lineTo(-4, 2);
        c.lineTo(-1, 2);
        c.lineTo(-5, 11);
        c.lineTo(4, -2);
        c.lineTo(1, -2);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
    }
    return out.toDataURL("image/png");
  }
  function waveThumbURL(style) {
    var out = newThumbCanvas();
    var c = out.getContext("2d");
    c.fillStyle = "#fff7ea";
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "#2b2340";
    c.lineWidth = 5;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.beginPath();
    if (style === "sine") {
      c.moveTo(12, 64);
      for (var x = 0; x <= 104; x += 4) {
        c.lineTo(12 + x, 64 + Math.sin((x / 104) * Math.PI * 4) * 30);
      }
      c.stroke();
    } else if (style === "triangle") {
      c.moveTo(12, 64);
      c.lineTo(38, 30);
      c.lineTo(64, 98);
      c.lineTo(90, 30);
      c.lineTo(116, 64);
      c.stroke();
    } else if (style === "square") {
      c.moveTo(12, 34);
      c.lineTo(34, 34);
      c.lineTo(34, 94);
      c.lineTo(56, 94);
      c.lineTo(56, 34);
      c.lineTo(78, 34);
      c.lineTo(78, 94);
      c.lineTo(100, 94);
      c.lineTo(100, 34);
      c.lineTo(116, 34);
      c.stroke();
    } else if (style === "sax") {
      c.moveTo(40, 64);
      c.quadraticCurveTo(56, 30, 72, 58);
      c.quadraticCurveTo(88, 86, 104, 60);
      c.stroke();
    } else {
      c.fillStyle = "#ffd66b";
      c.strokeStyle = "#2b2340";
      c.beginPath();
      for (var sp2 = 0; sp2 < 10; sp2++) {
        var a2 = -Math.PI / 2 + (sp2 * Math.PI) / 5;
        var rr2 = sp2 % 2 ? 9 : 26;
        c.lineTo(64 + Math.cos(a2) * rr2, 64 + Math.sin(a2) * rr2);
      }
      c.closePath();
      c.fill();
      c.stroke();
    }
    return out.toDataURL("image/png");
  }
  function thumbRow(label, key, pairs) {
    var cells = "";
    for (var i = 0; i < pairs.length; i++) {
      var val = pairs[i][0];
      var text = pairs[i][1];
      var src;
      if (key === "trailStyle") src = trailThumbURL(val);
      else if (key === "musicLead") src = waveThumbURL(val);
      else if (key === "species") {
        var pv = SPECIES_PRESETS[val] || SPECIES_PRESETS.panda;
        var so = {
          species: val,
          earStyle: pv.earStyle,
          hornStyle: pv.hornStyle,
          pattern: pv.pattern,
          maneStyle: pv.maneStyle,
        };
        for (var ck in pv.cols) so[ck] = pv.cols[ck];
        src = heroThumbURL(so, "full");
      } else {
        var o = {};
        o[key] = val;
        src = heroThumbURL(o);
      }
      var on = cust[key] === val ? " is-on" : "";
      cells +=
        '<button type="button" class="pd-thumb' +
        on +
        '" data-key="' +
        key +
        '" data-value="' +
        val +
        '" aria-pressed="' +
        (cust[key] === val ? "true" : "false") +
        '"><img class="pd-thumb-art" src="' +
        src +
        '" alt="" width="128" height="128"><span class="pd-thumb-label">' +
        text +
        "</span></button>";
    }
    return (
      '<div class="pd-group"><h3>' +
      label +
      '</h3><div class="pd-grid">' +
      cells +
      "</div></div>"
    );
  }

  function buildDesignHTML() {
    var worldPresetChips = "";
    var presetKeys = {
      candy: "presetCandy",
      sunset: "presetSunset",
      ocean: "presetOcean",
      forest: "presetForest",
      galaxy: "presetGalaxy",
      pastel: "presetPastel",
    };
    for (var pn in WORLD_PRESETS) {
      worldPresetChips +=
        '<button type="button" class="pd-chip" data-world-preset="' +
        pn +
        '">' +
        T(presetKeys[pn]) +
        "</button>";
    }
    // The Me tab leads with identity (name, title, language) so those
    // settings sit at the top with no scrolling, then the dress-up choices
    // (head close-up thumbnails) and colours.
    var heroTab =
      '<section class="pd-tabpanel is-on" data-panel="hero">' +
      thumbRow(T("groupSpecies"), "species", [
        ["panda", T("optionSpeciesPanda")],
        ["cat", T("optionSpeciesCat")],
        ["fox", T("optionSpeciesFox")],
        ["bunny", T("optionSpeciesBunny")],
        ["bear", T("optionSpeciesBear")],
        ["dragon", T("optionSpeciesDragon")],
        ["unicorn", T("optionSpeciesUnicorn")],
        ["penguin", T("optionSpeciesPenguin")],
        ["frog", T("optionSpeciesFrog")],
        ["robot", T("optionSpeciesRobot")],
        ["ghost", T("optionSpeciesGhost")],
        ["slime", T("optionSpeciesSlime")],
      ]) +
      '<div class="pd-group"><h3>' +
      T("groupNameTitle") +
      "</h3>" +
      stackTextRow(
        T("labelHeroName"),
        "heroName",
        16,
        T("placeholderHeroName"),
      ) +
      stackTextRow(T("labelGameTitle"), "title", 24, T("placeholderTitle")) +
      "</div>" +
      '<div class="pd-group"><h3>' +
      T("groupLanguage") +
      '</h3><div class="pd-langrow">' +
      languageButtonsHtml() +
      "</div></div>" +
      '<div class="pd-group"><h3>' +
      T("groupSaved") +
      '</h3><div class="pd-saverow"><input type="text" id="pd-char-name" class="pd-charinput" maxlength="18" placeholder="' +
      escapeAttr(T("placeholderCharName")) +
      '" aria-label="' +
      escapeAttr(T("labelSaveChar")) +
      '"><button type="button" class="pd-chip pd-savechar" data-char-action="save">' +
      escapeAttr(T("btnSaveChar")) +
      '</button></div><div class="pd-charsaved" data-saved-chars>' +
      savedCharsHtml() +
      "</div></div>" +
      thumbRow(T("labelAccessory"), "accessory", [
        ["none", T("optionAccNone")],
        ["bow", T("optionAccBow")],
        ["flower", T("optionAccFlower")],
        ["partyHat", T("optionAccPartyHat")],
        ["glasses", T("optionAccGlasses")],
        ["headphones", T("optionAccHeadphones")],
        ["wizardHat", T("optionAccWizardHat")],
        ["crown", T("optionAccCrown")],
      ]) +
      thumbRow(T("labelEars"), "earStyle", [
        ["panda", T("optionEarsPanda")],
        ["cat", T("optionEarsCat")],
        ["bunny", T("optionEarsBunny")],
        ["bear", T("optionEarsBear")],
        ["fox", T("optionEarsFox")],
        ["dragon", T("optionEarsDragon")],
        ["none", T("optionEarsNone")],
      ]) +
      thumbRow(T("labelHorn"), "hornStyle", [
        ["unicorn", T("optionHornUnicorn")],
        ["antenna", T("optionHornAntenna")],
        ["antlers", T("optionHornAntlers")],
        ["none", T("optionHornNone")],
      ]) +
      thumbRow(T("labelManeStyle"), "maneStyle", [
        ["rainbow", T("optionManeRainbow")],
        ["solid", T("optionManeSolid")],
        ["none", T("optionManeNone")],
      ]) +
      thumbRow(T("labelPattern"), "pattern", [
        ["panda", T("optionPatternPanda")],
        ["stars", T("optionPatternStars")],
        ["stripes", T("optionPatternStripes")],
        ["hearts", T("optionPatternHearts")],
        ["none", T("optionPatternNone")],
      ]) +
      thumbRow(T("labelTrailStyle"), "trailStyle", [
        ["rainbow", T("optionTrailRainbow")],
        ["stars", T("optionTrailStars")],
        ["hearts", T("optionTrailHearts")],
        ["bubbles", T("optionTrailBubbles")],
        ["sparks", T("optionTrailSparks")],
      ]) +
      '<div class="pd-group"><h3>' +
      T("groupColors") +
      "</h3>" +
      colorRow(T("labelFur"), "fur") +
      colorRow(T("labelBelly"), "fur2") +
      colorRow(T("labelMarkings"), "patch") +
      colorRow(T("labelInnerEars"), "earColor") +
      colorRow(T("labelBlush"), "cheek") +
      colorRow(T("labelEyes"), "eyeColor") +
      colorRow(T("labelHornCrown"), "hornColor") +
      colorRow(T("labelAccessory"), "accessoryColor") +
      colorRow(T("labelMane"), "maneColor") +
      colorRow(T("labelAura"), "aura") +
      colorRow(T("labelTrailA"), "trailColor") +
      colorRow(T("labelTrailB"), "trailColor2") +
      "</div>" +
      "</section>";
    var friendsTab =
      '<section class="pd-tabpanel" data-panel="friends">' +
      '<div class="pd-group"><h3>' +
      T("groupFriends") +
      "</h3>" +
      colorRow(T("labelFlyColor"), "flyColor") +
      stackTextareaRow(
        T("labelFlyNames"),
        "flyNames",
        220,
        T("placeholderFlyNames"),
      ) +
      "</div></section>";
    var worldTab =
      '<section class="pd-tabpanel" data-panel="world">' +
      '<div class="pd-group"><h3>' +
      T("groupPalette") +
      "</h3>" +
      '<label class="pd-row pd-check"><span>' +
      T("labelUseWorld") +
      '</span><input type="checkbox" data-key="worldCustom"' +
      (cust.worldCustom ? " checked" : "") +
      "></label>" +
      '<div class="pd-presets">' +
      worldPresetChips +
      "</div>" +
      colorRow(T("labelSkyTop"), "skyTop", " data-world-color") +
      colorRow(T("labelSkyBottom"), "skyBottom", " data-world-color") +
      colorRow(T("labelHills"), "hills", " data-world-color") +
      colorRow(T("labelGround"), "ground", " data-world-color") +
      colorRow(T("labelAccent"), "accent", " data-world-color") +
      colorRow(T("labelSun"), "sun", " data-world-color") +
      "</div></section>";
    var musicTab =
      '<section class="pd-tabpanel" data-panel="music">' +
      thumbRow(T("labelLeadSound"), "musicLead", [
        ["auto", T("optionLeadAuto")],
        ["sine", T("optionLeadSine")],
        ["triangle", T("optionLeadTriangle")],
        ["square", T("optionLeadSquare")],
        ["sax", T("optionLeadSax")],
      ]) +
      '<div class="pd-group"><h3>' +
      T("groupMusic") +
      "</h3>" +
      rangeRow(T("labelTempo"), "musicTempo", "0.7", "1.4", "0.01") +
      rangeRow(T("labelVolume"), "musicVol", "0", "1", "0.05") +
      "</div></section>";
    return (
      '<aside class="pd-panel" role="dialog" aria-modal="true" aria-label="' +
      escapeAttr(T("designTitle")) +
      '">' +
      '<header class="pd-head"><div class="pd-brand">\u2728 ' +
      T("designTitle") +
      '</div><button type="button" class="pd-iconbtn" data-action="close">' +
      T("done") +
      "</button></header>" +
      '<nav class="pd-tabs" role="tablist">' +
      '<button type="button" class="pd-tab is-on" data-tab="hero">' +
      T("tabMe") +
      "</button>" +
      '<button type="button" class="pd-tab" data-tab="friends">' +
      T("tabFriends") +
      "</button>" +
      '<button type="button" class="pd-tab" data-tab="world">' +
      T("tabWorld") +
      "</button>" +
      '<button type="button" class="pd-tab" data-tab="music">' +
      T("tabMusic") +
      "</button>" +
      "</nav>" +
      '<div class="pd-body">' +
      heroTab +
      friendsTab +
      worldTab +
      musicTab +
      "</div>" +
      '<footer class="pd-foot">' +
      '<button type="button" class="pd-btn" data-action="random">' +
      T("btnSurprise") +
      "</button>" +
      '<button type="button" class="pd-btn" data-action="reset">' +
      T("btnReset") +
      "</button>" +
      '<button type="button" class="pd-btn pd-primary" data-action="play">' +
      T("btnPlay") +
      "</button>" +
      "</footer></aside>"
    );
  }
  function bindLangButtons(container) {
    var btns = container.querySelectorAll("[data-lang]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function (e) {
        setLanguage(e.currentTarget.getAttribute("data-lang"));
      });
    }
  }
  function bindDesignPanel(panel) {
    var tabs = panel.querySelectorAll(".pd-tab");
    for (var ti = 0; ti < tabs.length; ti++) {
      tabs[ti].addEventListener("click", function (e) {
        var tab = e.currentTarget.getAttribute("data-tab");
        var allTabs = panel.querySelectorAll(".pd-tab");
        var allPanels = panel.querySelectorAll(".pd-tabpanel");
        for (var a = 0; a < allTabs.length; a++) {
          allTabs[a].classList.toggle(
            "is-on",
            allTabs[a].getAttribute("data-tab") === tab,
          );
        }
        for (var b = 0; b < allPanels.length; b++) {
          allPanels[b].classList.toggle(
            "is-on",
            allPanels[b].getAttribute("data-panel") === tab,
          );
        }
      });
    }
    var actions = panel.querySelectorAll("[data-action]");
    for (var ai = 0; ai < actions.length; ai++) {
      actions[ai].addEventListener("click", function (e) {
        var action = e.currentTarget.getAttribute("data-action");
        if (action === "close") closeDesign();
        else if (action === "play") {
          closeDesign();
          startLevel(pickedLevel);
        } else if (action === "random") randomizeCustom();
        else if (action === "reset") resetCustom();
      });
    }
    var presets = panel.querySelectorAll("[data-world-preset]");
    for (var pi = 0; pi < presets.length; pi++) {
      presets[pi].addEventListener("click", function (e) {
        applyWorldPreset(e.currentTarget.getAttribute("data-world-preset"));
      });
    }
    var thumbs = panel.querySelectorAll(".pd-thumb");
    for (var th = 0; th < thumbs.length; th++) {
      thumbs[th].addEventListener("click", function (e) {
        var t = e.currentTarget;
        var key = t.getAttribute("data-key");
        var value = t.getAttribute("data-value");
        if (!key || !Object.prototype.hasOwnProperty.call(DEFAULT_CUSTOM, key))
          return;
        if (key === "species") {
          applySpecies(value);
          renderSavedChars();
          return;
        }
        cust[key] = sanitizeCustomValue(key, value);
        saveCustom();
        updateDesignInputStates();
      });
    }
    function onControl(e) {
      var t = e.target;
      if (!t || !t.getAttribute) return;
      var key = t.getAttribute("data-key");
      if (!key || !Object.prototype.hasOwnProperty.call(DEFAULT_CUSTOM, key))
        return;
      var val;
      if (t.type === "checkbox") val = !!t.checked;
      else if (t.type === "range") val = Number(t.value);
      else val = t.value;
      cust[key] = sanitizeCustomValue(key, val);
      saveCustom();
      if (key === "title") updateDocumentTitle();
      updateDesignInputStates();
      if (e.type === "change" && CUSTOM_COLORS.indexOf(key) >= 0) {
        refreshOptionThumbs();
      }
    }
    panel.addEventListener("input", onControl);
    panel.addEventListener("change", onControl);
    panel.addEventListener("keydown", function (e) {
      var t = e.target;
      if (t && t.id === "pd-char-name" && e.key === "Enter") {
        e.preventDefault();
        saveCharacterFromInput();
      }
    });
    // Saved-character actions, colour swatches and option picks all delegate
    // through the panel so rebuilt cards keep working.
    panel.addEventListener("click", function (e) {
      var target = e.target;
      while (
        target &&
        target !== panel &&
        (!target.getAttribute ||
          (!target.getAttribute("data-char-load") &&
            !target.getAttribute("data-char-del") &&
            !target.getAttribute("data-char-action") &&
            !target.getAttribute("data-swatch")))
      )
        target = target.parentNode;
      if (!target || target === panel) return;
      var charAction = target.getAttribute("data-char-action");
      if (charAction === "save") {
        saveCharacterFromInput();
        return;
      }
      var charLoad = target.getAttribute("data-char-load");
      if (charLoad !== null && charLoad !== undefined && charLoad !== "") {
        loadCharacterAt(Number(charLoad));
        return;
      }
      var charDel = target.getAttribute("data-char-del");
      if (charDel !== null && charDel !== undefined && charDel !== "") {
        deleteCharacterAt(Number(charDel));
        return;
      }
      var key = target.getAttribute("data-swatch-key");
      var val = target.getAttribute("data-swatch");
      if (!key || !Object.prototype.hasOwnProperty.call(DEFAULT_CUSTOM, key))
        return;
      cust[key] = sanitizeCustomValue(key, val);
      saveCustom();
      syncDesignInputs();
      refreshOptionThumbs();
    });
  }
  function mountDesignPanel() {
    if (!designUI) return;
    var root = designUI.root;
    root.innerHTML = buildDesignHTML();
    var panel = root.firstElementChild || root.querySelector(".pd-panel");
    if (!panel) return;
    designUI.panel = panel;
    panel.dir = curLang() === "fa" ? "rtl" : "ltr";
    bindDesignPanel(panel);
    bindLangButtons(panel);
    syncDesignInputs();
  }
  function rebuildDesignPanel() {
    if (!designUI) return;
    var tabName = "hero";
    try {
      var active =
        designUI.panel && designUI.panel.querySelector(".pd-tab.is-on");
      if (active) tabName = active.getAttribute("data-tab") || "hero";
    } catch (e) {
      /* ignore */
    }
    mountDesignPanel();
    try {
      if (designUI.panel && tabName !== "hero") {
        var btn = designUI.panel.querySelector(
          '.pd-tab[data-tab="' + tabName + '"]',
        );
        if (btn) btn.click();
      }
    } catch (e) {
      /* ignore */
    }
  }
  function updateLangBar() {
    if (!designUI || !designUI.langBar) return;
    var btn = designUI.langBar.querySelector("[data-lang-cycle]");
    if (!btn) return;
    var lang = curLang();
    var label = LANG_LABELS[lang] || lang;
    if (btn.textContent !== label) btn.textContent = label;
    btn.title = T("groupLanguage") + " (L)";
    btn.setAttribute("aria-label", T("groupLanguage") + ": " + label);
  }
  function updateDocumentTitle() {
    try {
      if (document) document.title = displayTitle();
    } catch (e) {
      /* ignore */
    }
  }
  function applyLanguageChrome() {
    try {
      var lang = curLang();
      if (document.documentElement) {
        document.documentElement.lang =
          lang === "fa" ? "fa" : lang === "fi" ? "fa-Latn" : "en";
        document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
      }
      updateDocumentTitle();
      if (designUI) {
        designUI.fab.textContent = T("fabLabel");
        designUI.fab.setAttribute("aria-label", T("designTitle"));
        if (designUI.panel) designUI.panel.dir = lang === "fa" ? "rtl" : "ltr";
        updateLangBar();
      }
      refreshRaceUI();
      refreshTitleChrome(true);
    } catch (e) {
      /* ignore */
    }
  }
  // One place every visible label is refreshed when the language changes, so
  // no DOM button (Play, creator tools, race panel, scores) is left behind.
  function refreshAllTextUI() {
    rebuildDesignPanel();
    applyLanguageChrome();
    designChromeState = "";
    syncDesignChrome();
    if (titleUI && titleUI.scores) {
      titleUI.scores.title = T("endlessScores") + " (B)";
    }
    if (racePanelOpen) {
      renderRacePanel();
      raceUpdateChrome();
    }
    if (editorOpen) renderEditorPanel();
    syncTouchControls();
    refreshTitleChrome(true);
  }
  function setLanguage(lang) {
    if (!TX[lang]) lang = "en";
    cust.lang = lang;
    saveCustom();
    refreshAllTextUI();
  }
  function cycleLanguage() {
    var idx = LANG_ORDER.indexOf(curLang());
    setLanguage(LANG_ORDER[(idx + 1) % LANG_ORDER.length]);
  }
  function initDesignUI() {
    designUI = null;
    try {
      if (typeof document === "undefined" || !document.body) return;
      if (typeof document.body.appendChild !== "function") return;
      var style = document.createElement("style");
      style.textContent = [
        ".pd-fab{position:fixed;right:22px;bottom:22px;z-index:45;display:none;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;border:4px solid #2b2340;background:linear-gradient(135deg,#ffe08a,#ffb3d9);color:#2b2340;font:800 19px/1 Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;cursor:pointer;box-shadow:0 5px 0 #2b2340;touch-action:manipulation;animation:pdFabFloat 2.8s ease-in-out infinite}",
        ".pd-fab:active{transform:translateY(3px);box-shadow:0 2px 0 #2b2340}",
        "@keyframes pdFabFloat{0%,100%{box-shadow:0 5px 0 #2b2340}50%{box-shadow:0 7px 0 #2b2340,0 0 0 7px rgba(255,179,217,.28)}}",
        "@keyframes pdPanelIn{from{opacity:0;transform:translateX(34px) scale(.97)}to{opacity:1;transform:none}}",
        "@keyframes pdPanelMobileIn{from{opacity:0;transform:translateY(30px) scale(.98)}to{opacity:1;transform:none}}",
        "@keyframes pdTabIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}",
        ".pd-design{position:fixed;inset:0;z-index:50;pointer-events:none;font-family:Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif}",
        ".pd-design[hidden]{display:none!important}",
        ".pd-panel{position:absolute;top:12px;right:12px;bottom:12px;width:min(420px,44vw);pointer-events:auto;display:flex;flex-direction:column;background:rgba(255,250,242,.97);border:5px solid #2b2340;border-radius:26px;box-shadow:0 10px 0 rgba(43,35,64,.25);overflow:hidden;color:#2b2340;animation:pdPanelIn .34s cubic-bezier(.2,.9,.25,1.08) both}",
        ".pd-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 16px 12px;background:linear-gradient(135deg,#ffe08a,#ffd0e4);border-bottom:4px solid #2b2340}",
        ".pd-brand{font-weight:900;font-size:23px;letter-spacing:.2px}",
        ".pd-iconbtn{border:3px solid #2b2340;border-radius:999px;background:#fff;color:#2b2340;font:800 14px system-ui,'Segoe UI',Tahoma,sans-serif;padding:7px 14px;cursor:pointer;box-shadow:0 3px 0 #2b2340}",
        ".pd-iconbtn:active{transform:translateY(2px);box-shadow:0 1px 0 #2b2340}",
        ".pd-tabs{display:flex;gap:5px;padding:10px 12px 0;background:#fff7ea}",
        ".pd-tab{flex:1;border:3px solid #2b2340;border-bottom:none;border-radius:12px 12px 0 0;background:#f1e6d6;font:800 13px system-ui,'Segoe UI',Tahoma,sans-serif;padding:9px 4px;cursor:pointer;color:#5a4a72;white-space:nowrap}",
        ".pd-tab.is-on{background:#fff;color:#2b2340;box-shadow:inset 0 4px 0 #ffb3d9}",
        ".pd-body{flex:1;overflow-y:auto;padding:12px 14px 16px;background:#fff;border-top:3px solid #2b2340}",
        ".pd-tabpanel{display:none}",
        ".pd-tabpanel.is-on{display:block;animation:pdTabIn .22s ease both}",
        ".pd-group{margin:0 0 12px;padding:10px 12px 8px;border:3px solid #2b2340;border-radius:16px;background:#fff9f0}",
        ".pd-group h3{margin:0 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.9px;color:#8a5a7a}",
        ".pd-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 0;font-size:14px;font-weight:700;color:#3f3158}",
        ".pd-row>span:first-child{flex:1;line-height:1.35}",
        ".pd-stack{flex-direction:column;align-items:stretch;gap:4px}",
        ".pd-row input[type=color]{width:42px;height:32px;padding:0;border:3px solid #2b2340;border-radius:10px;background:#fff;cursor:pointer;transition:transform .14s ease}",
        ".pd-row input[type=color]:hover{transform:scale(1.08) rotate(-3deg)}",
        ".pd-row input[type=color]:disabled{opacity:.3;cursor:not-allowed;transform:none}",
        ".pd-row select,.pd-row input[type=text]{font:700 14px system-ui,'Segoe UI',Tahoma,sans-serif;color:#2b2340;border:2.5px solid #2b2340;border-radius:10px;background:#fff;padding:6px 8px;width:200px;max-width:58%;box-sizing:border-box;min-width:0}",
        ".pd-stack input[type=text],.pd-stack textarea{width:100%;max-width:100%}",
        ".pd-row textarea{font:700 13px system-ui,'Segoe UI',Tahoma,sans-serif;color:#2b2340;border:2.5px solid #2b2340;border-radius:10px;background:#fff;padding:7px 8px;box-sizing:border-box;resize:vertical;min-height:62px}",
        ".pd-check input{width:22px;height:22px;accent-color:#ff8fb8;cursor:pointer}",
        ".pd-presets{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}",
        ".pd-chip{border:2.5px solid #2b2340;border-radius:999px;padding:6px 10px;font:800 12px system-ui,'Segoe UI',Tahoma,sans-serif;cursor:pointer;background:#ffe08a;color:#2b2340}",
        ".pd-chip.is-on{box-shadow:0 0 0 3px #ff8fb8}",
        ".pd-langrow{display:flex;gap:6px;flex-wrap:wrap}",
        ".pd-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}",
        ".pd-thumb{display:flex;flex-direction:column;align-items:center;gap:3px;border:3px solid #2b2340;border-radius:14px;background:#fff;padding:6px 5px 5px;cursor:pointer;box-shadow:0 3px 0 #2b2340;transition:transform .12s ease,box-shadow .12s ease}",
        ".pd-thumb-art{width:100%;height:auto;aspect-ratio:1;object-fit:contain;border-radius:9px;background:#fff7ea;display:block}",
        ".pd-thumb-label{font:800 12px/1.15 system-ui,'Segoe UI',Tahoma,sans-serif;color:#2b2340;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}",
        ".pd-colorhead input[type=color]{width:42px;height:30px;padding:0;border:3px solid #2b2340;border-radius:10px;background:#fff;cursor:pointer;flex:none}",
        ".pd-colorrow{display:flex;flex-direction:column;gap:6px;padding:7px 0;border-bottom:1.5px dashed rgba(43,35,64,.14)}",
        ".pd-colorrow:last-child{border-bottom:none}",
        ".pd-colorhead{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:14px;font-weight:700;color:#3f3158}",
        ".pd-swatches{display:flex;flex-wrap:wrap;gap:5px}",
        ".pd-swatch{width:23px;height:23px;border-radius:50%;border:2.5px solid #2b2340;cursor:pointer;padding:0;transition:transform .12s ease,box-shadow .12s ease}",
        ".pd-swatch:hover{transform:scale(1.14)}",
        ".pd-swatch:active{transform:scale(.94)}",
        ".pd-swatch.is-on{box-shadow:0 0 0 3px #ff8fb8,0 0 0 5px #2b2340}",
        ".pd-swatch:focus-visible{outline:3px solid #8f5bff;outline-offset:2px}",
        ".pd-thumb:hover{transform:translateY(-2px)}",
        ".pd-thumb:active{transform:translateY(1px);box-shadow:0 1px 0 #2b2340}",
        ".pd-thumb.is-on{box-shadow:0 0 0 3px #ff8fb8,0 3px 0 #2b2340}",
        ".pd-thumb:focus-visible{outline:3px solid #8f5bff;outline-offset:2px}",
        ".pd-lang{position:fixed;right:22px;top:22px;z-index:46;display:none;align-items:center}",
        ".pd-langbtn{border:2.5px solid #2b2340;border-radius:999px;padding:6px 12px;font:800 13px Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;background:#fff;color:#2b2340;cursor:pointer}",
        ".pd-langbtn.is-on{background:linear-gradient(135deg,#ffe08a,#ffb3d9)}",
        ".pd-lang .pd-langbtn{border:4px solid #2b2340;border-radius:999px;padding:10px 16px;font:800 15px/1 Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;background:rgba(255,250,242,.96);box-shadow:0 5px 0 #2b2340;min-width:88px;text-align:center;touch-action:manipulation}",
        ".pd-lang .pd-langbtn:hover{background:#fff1c9}",
        ".pd-lang .pd-langbtn:active{transform:translateY(2px);box-shadow:0 2px 0 #2b2340}",
        ".pd-btn,.pd-iconbtn,.pd-tab,.pd-chip,.pd-langbtn{transition:transform .12s ease,box-shadow .12s ease,background .16s ease,color .16s ease}",
        ".pd-btn:hover,.pd-iconbtn:hover,.pd-chip:hover,.pd-langbtn:hover{transform:translateY(-2px)}",
        ".pd-btn:active,.pd-iconbtn:active,.pd-chip:active,.pd-langbtn:active{transform:translateY(1px)}",
        ".pd-range{display:flex;align-items:center;gap:6px;flex:none}",
        ".pd-range input[type=range]{width:118px;accent-color:#ff8fb8}",
        ".pd-range output{min-width:38px;text-align:right;font-size:12px;color:#8a5a7a}",
        ".pd-foot{display:flex;gap:8px;padding:11px 12px;background:#fff7ea;border-top:4px solid #2b2340}",
        ".pd-btn{flex:1;border:3px solid #2b2340;border-radius:13px;padding:10px 6px;font:800 14px system-ui,'Segoe UI',Tahoma,sans-serif;background:#e9f6ff;color:#2b2340;cursor:pointer;box-shadow:0 3px 0 #2b2340}",
        ".pd-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #2b2340}",
        ".pd-btn.pd-primary{background:linear-gradient(135deg,#9ee8c4,#8fd9ff);flex:1.25}",
        ".pd-saverow{display:flex;gap:6px;align-items:center;margin-bottom:7px}",
        ".pd-charinput{flex:1;min-width:0;font:700 13px system-ui,'Segoe UI',Tahoma,sans-serif;color:#2b2340;border:2.5px solid #2b2340;border-radius:10px;background:#fff;padding:7px 9px;box-sizing:border-box}",
        ".pd-savechar{flex:none;background:linear-gradient(135deg,#9ee8c4,#8fd9ff);padding:8px 12px}",
        ".pd-char-empty{font-size:12px;font-weight:800;color:#8a7f92;padding:4px 0 2px;text-align:center}",
        ".pd-char-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}",
        ".pd-char-card{position:relative;min-width:0}",
        ".pd-char-load{display:flex;flex-direction:column;align-items:center;gap:2px;width:100%;padding:4px 3px 4px;border:3px solid #2b2340;border-radius:13px;background:#fff;cursor:pointer;box-shadow:0 3px 0 #2b2340;transition:transform .12s ease,box-shadow .12s ease}",
        ".pd-char-load:hover{transform:translateY(-2px);box-shadow:0 5px 0 #2b2340}",
        ".pd-char-load:active{transform:translateY(1px);box-shadow:0 1px 0 #2b2340}",
        ".pd-char-art{width:100%;height:auto;aspect-ratio:1;object-fit:contain;border-radius:8px;background:#fff7ea;display:block}",
        ".pd-char-name{font:800 10.5px/1.15 system-ui,'Segoe UI',Tahoma,sans-serif;color:#2b2340;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
        ".pd-char-del{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:2.5px solid #2b2340;background:#ffd6dc;color:#8e1f3c;font:900 11px/1 system-ui,sans-serif;cursor:pointer;padding:0;box-shadow:0 2px 0 #2b2340}",
        ".pd-char-del:active{transform:translateY(1px);box-shadow:none}",
        "@media (max-width:760px){.pd-panel{top:auto;left:8px;right:8px;bottom:8px;width:auto;height:58vh;border-radius:22px;animation-name:pdPanelMobileIn}.pd-fab{right:12px;bottom:14px;font-size:16px;padding:10px 16px}.pd-brand{font-size:19px}.pd-tab{font-size:12px;padding:8px 2px}}",
      ].join("\n");
      (document.head || document.documentElement).appendChild(style);

      var fab = document.createElement("button");
      fab.type = "button";
      fab.className = "pd-fab";
      fab.textContent = T("fabLabel");
      fab.setAttribute("aria-label", T("designTitle"));
      document.body.appendChild(fab);

      var root = document.createElement("div");
      root.id = "pd-design";
      root.className = "pd-design";
      root.hidden = true;
      document.body.appendChild(root);

      var langBar = document.createElement("div");
      langBar.className = "pd-lang";
      langBar.innerHTML =
        '<button type="button" class="pd-langbtn" data-lang-cycle></button>';
      document.body.appendChild(langBar);

      designUI = { fab: fab, root: root, panel: null, langBar: langBar };
      fab.addEventListener("click", function () {
        openDesign();
      });
      langBar.firstChild.addEventListener("click", function () {
        cycleLanguage();
      });
      mountDesignPanel();
      applyLanguageChrome();
      syncDesignChrome();
    } catch (e) {
      designUI = null;
    }
  }
  function syncDesignInputs() {
    if (!designUI) return;
    try {
      var controls = designUI.panel.querySelectorAll("[data-key]");
      for (var i = 0; i < controls.length; i++) {
        var c = controls[i];
        var key = c.getAttribute("data-key");
        if (!key || !Object.prototype.hasOwnProperty.call(DEFAULT_CUSTOM, key))
          continue;
        if (c.type === "checkbox") c.checked = !!cust[key];
        else if (
          key === "heroName" &&
          cust.heroName === DEFAULT_CUSTOM.heroName
        )
          c.value = T("heroNameDefault");
        else if (key === "title" && cust.title === DEFAULT_CUSTOM.title)
          c.value = T("gameTitleDefault");
        else if (
          key === "flyNames" &&
          String(cust.flyNames || "")
            .replace(/\s+/g, " ")
            .trim() === DEFAULT_CUSTOM.flyNames
        )
          c.value = flyNames().join(", ");
        else c.value = cust[key];
      }
      updateDesignInputStates();
    } catch (e) {
      /* ignore */
    }
  }
  function updateDesignInputStates() {
    if (!designUI) return;
    try {
      var panel = designUI.panel;
      var worldInputs = panel.querySelectorAll("[data-world-color]");
      for (var i = 0; i < worldInputs.length; i++) {
        worldInputs[i].disabled = !cust.worldCustom;
      }
      var outs = panel.querySelectorAll("output[data-output]");
      for (var j = 0; j < outs.length; j++) {
        var ok = outs[j].getAttribute("data-output");
        if (ok === "musicTempo") {
          outs[j].textContent =
            N(Math.round(Number(cust.musicTempo) * 100)) + "%";
        } else if (ok === "musicVol") {
          outs[j].textContent =
            N(Math.round(Number(cust.musicVol) * 100)) + "%";
        }
      }
      var chips = panel.querySelectorAll("[data-world-preset]");
      for (var k = 0; k < chips.length; k++) {
        var pname = chips[k].getAttribute("data-world-preset");
        var p = WORLD_PRESETS[pname];
        var match =
          !!p &&
          cust.worldCustom &&
          cust.skyTop === p.skyTop &&
          cust.skyBottom === p.skyBottom &&
          cust.hills === p.hills &&
          cust.ground === p.ground &&
          cust.accent === p.accent &&
          cust.sun === p.sun;
        chips[k].classList.toggle("is-on", !!match);
      }
      var thumbs = panel.querySelectorAll(".pd-thumb");
      for (var ti = 0; ti < thumbs.length; ti++) {
        var tkey = thumbs[ti].getAttribute("data-key");
        var tval = thumbs[ti].getAttribute("data-value");
        var on = cust[tkey] === tval;
        thumbs[ti].classList.toggle("is-on", on);
        thumbs[ti].setAttribute("aria-pressed", on ? "true" : "false");
      }
      var swatches = panel.querySelectorAll(".pd-swatch");
      for (var si = 0; si < swatches.length; si++) {
        var skey = swatches[si].getAttribute("data-swatch-key");
        var sval = swatches[si].getAttribute("data-swatch");
        var cur = String(cust[skey] || "").toLowerCase();
        var son = cur === String(sval).toLowerCase();
        swatches[si].classList.toggle("is-on", son);
        swatches[si].setAttribute("aria-pressed", son ? "true" : "false");
      }
    } catch (e) {
      /* ignore */
    }
  }
  function refreshOptionThumbs() {
    // Re-render the hero thumbnails after a colour change so each option
    // preview keeps the player's current palette.
    if (!designUI || !designUI.panel) return;
    try {
      var thumbs = designUI.panel.querySelectorAll(".pd-thumb");
      for (var i = 0; i < thumbs.length; i++) {
        var t = thumbs[i];
        var key = t.getAttribute("data-key");
        var val = t.getAttribute("data-value");
        if (key === "trailStyle" || key === "musicLead" || key === "species")
          continue;
        var img = t.querySelector(".pd-thumb-art");
        if (!img) continue;
        var o = {};
        o[key] = val;
        img.src = heroThumbURL(o);
      }
    } catch (e) {
      /* ignore */
    }
  }
  function titleMenuVisible() {
    return (
      phase === "title" &&
      !designOpen &&
      !editorOpen &&
      !racePanelOpen &&
      !scoresOpen &&
      !modesOpen &&
      !(raceNet.pending && !raceNet.startFired)
    );
  }
  function syncDesignChrome() {
    syncRaceChrome();
    syncTouchControls();
    refreshTitleChrome();
    if (!designUI) return;
    var showFab = phase === "title" && !designOpen && !racePanelOpen;
    if (designUI.langBar) {
      var langDisp = titleMenuVisible() ? "flex" : "none";
      if (designUI.langBar.style.display !== langDisp)
        designUI.langBar.style.display = langDisp;
    }
    var state = showFab ? "fab" : "hidden";
    if (state === designChromeState) return;
    designChromeState = state;
    designUI.fab.style.display = showFab ? "flex" : "none";
  }
  function openDesign() {
    if (designOpen || phase !== "title") return;
    designOpen = true;
    obstacles.length = 0;
    pickups.length = 0;
    props.length = 0;
    particles.length = 0;
    floaters.length = 0;
    trail.length = 0;
    trailFlies.length = 0;
    if (designUI) {
      designUI.root.hidden = false;
      syncDesignInputs();
    }
    ensureAudio();
    musicStart();
    syncDesignChrome();
  }
  function closeDesign() {
    if (!designOpen) return;
    designOpen = false;
    if (designUI) designUI.root.hidden = true;
    musicStop();
    syncDesignChrome();
  }

  /* Vector hero painter: every part follows the Design Studio choices. */
  function heroHeartPath(g, x, y, s) {
    g.beginPath();
    g.moveTo(x, y + s * 0.35);
    g.bezierCurveTo(
      x + s * 1.1,
      y - s * 0.6,
      x + s * 0.6,
      y - s * 1.15,
      x,
      y - s * 0.4,
    );
    g.bezierCurveTo(
      x - s * 0.6,
      y - s * 1.15,
      x - s * 1.1,
      y - s * 0.6,
      x,
      y + s * 0.35,
    );
    g.closePath();
  }
  function drawHeroStarShape(g, x, y, r, fill, rot) {
    g.save();
    g.translate(x, y);
    g.rotate(rot || 0);
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (i * Math.PI) / 5;
      var rr = i % 2 ? r * 0.45 : r;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.restore();
  }
  /* Species-specific bodies that do not use the round panda head: ghost,
   * slime, robot, penguin and frog. Same 256-unit stage as the standard hero. */
  function drawSpecialSpeciesArt(g, sp, o, t, motion, st) {
    var ink = "#2b2340";
    var fur = o.fur,
      fur2 = o.fur2,
      patch = o.patch;
    var eyeCol = o.eyeColor,
      cheek = o.cheek,
      hornCol = o.hornColor,
      accCol = o.accessoryColor,
      pat = o.pattern;
    var blink = st.blink,
      air = st.airBorne,
      runMoving = st.runMoving,
      pain = st.pain;
    g.lineJoin = "round";
    g.lineCap = "round";
    function crissCross(g2, ex, ey, col) {
      g2.strokeStyle = col || ink;
      g2.lineWidth = 8;
      g2.lineCap = "round";
      g2.beginPath();
      g2.moveTo(ex - 10, ey - 10);
      g2.lineTo(ex + 10, ey + 10);
      g2.moveTo(ex + 10, ey - 10);
      g2.lineTo(ex - 10, ey + 10);
      g2.stroke();
    }
    if (sp === "ghost") {
      var floatY = Math.sin(t * 2.4) * 4;
      g.save();
      g.translate(0, floatY * 0.5);
      g.lineJoin = "round";
      // Little floating hands.
      for (var ga = -1; ga <= 1; ga += 2) {
        g.beginPath();
        g.ellipse(
          128 + ga * 98,
          154,
          17,
          23,
          ga * (0.5 + Math.sin(t * 4) * 0.08),
          0,
          TAU,
        );
        g.fillStyle = colorCss(fur, 0.94);
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 8;
        g.stroke();
      }
      // Wavy sheet body.
      g.beginPath();
      g.moveTo(128, 36);
      g.bezierCurveTo(188, 36, 210, 88, 210, 144);
      g.quadraticCurveTo(210, 190, 198, 204);
      g.quadraticCurveTo(186 + Math.sin(t * 3) * 4, 222, 170, 204);
      g.quadraticCurveTo(154, 188, 143, 208);
      g.quadraticCurveTo(128, 228, 113, 208);
      g.quadraticCurveTo(101, 190, 86, 204);
      g.quadraticCurveTo(70 + Math.sin(t * 3 + 1) * 4, 222, 58, 204);
      g.quadraticCurveTo(46, 190, 46, 144);
      g.bezierCurveTo(46, 88, 68, 36, 128, 36);
      g.closePath();
      var gg = g.createLinearGradient(0, 40, 0, 220);
      gg.addColorStop(0, colorCss(fur, 0.97));
      gg.addColorStop(1, colorCss(fur2, 0.92));
      g.fillStyle = gg;
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 8;
      g.stroke();
      g.fillStyle = "rgba(255,255,255,0.6)";
      g.beginPath();
      g.ellipse(86, 90, 20, 11, -0.5, 0, TAU);
      g.fill();
      if (pat === "stars") {
        drawHeroStarShape(g, 78, 112, 9, patch, -0.2);
        drawHeroStarShape(g, 180, 104, 8, patch, 0.3);
        drawHeroStarShape(g, 128, 72, 7, patch, 0.1);
      } else if (pat === "hearts") {
        heroHeartPath(g, 78, 112, 8);
        g.fillStyle = patch;
        g.fill();
        heroHeartPath(g, 180, 106, 7);
        g.fill();
      } else if (pat === "stripes") {
        g.strokeStyle = colorCss(patch, 0.45);
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(66, 180);
        g.quadraticCurveTo(128, 198, 190, 180);
        g.stroke();
      }
      g.fillStyle = colorCss(cheek, 0.75);
      g.beginPath();
      g.arc(74, 168, 12, 0, TAU);
      g.arc(182, 168, 12, 0, TAU);
      g.fill();
      for (var ge = -1; ge <= 1; ge += 2) {
        var gx = 128 + ge * 34,
          gy = 140;
        if (pain) crissCross(g, gx, gy, ink);
        else if (blink) {
          g.strokeStyle = ink;
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(gx - 12, gy);
          g.lineTo(gx + 12, gy);
          g.stroke();
        } else {
          g.beginPath();
          g.ellipse(gx, gy, 13, 17, 0, 0, TAU);
          g.fillStyle = "#ffffff";
          g.fill();
          g.beginPath();
          g.ellipse(gx + ge * 2, gy + 2, 7.5, 10, 0, 0, TAU);
          g.fillStyle = eyeCol;
          g.fill();
          g.beginPath();
          g.arc(gx + ge * 2 - 2.5, gy - 2, 2.8, 0, TAU);
          g.fillStyle = "#ffffff";
          g.fill();
        }
      }
      if (pain || air) {
        g.beginPath();
        g.ellipse(128, 174, 9, 11, 0, 0, TAU);
        g.fillStyle = "#6d2947";
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 4.5;
        g.stroke();
      } else {
        g.strokeStyle = ink;
        g.lineWidth = 5;
        g.beginPath();
        g.arc(128, 166, 12, 0.12 * Math.PI, 0.88 * Math.PI);
        g.stroke();
      }
      g.restore();
      return;
    }
    if (sp === "slime") {
      var sq = 1 + Math.sin(t * 3.2) * 0.03 + (air ? 0.06 : 0);
      g.save();
      g.translate(128, 214);
      g.scale(1 / sq, sq);
      g.translate(-128, -214);
      g.fillStyle = "rgba(43,35,64,0.14)";
      g.beginPath();
      g.ellipse(128, 224, 86, 12, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(44, 204);
      g.bezierCurveTo(28, 156, 52, 74, 128, 66);
      g.bezierCurveTo(204, 74, 228, 156, 212, 204);
      g.quadraticCurveTo(198, 222, 180, 208);
      g.quadraticCurveTo(162, 224, 146, 210);
      g.quadraticCurveTo(128, 226, 110, 210);
      g.quadraticCurveTo(94, 224, 76, 208);
      g.quadraticCurveTo(58, 222, 44, 204);
      g.closePath();
      var sg = g.createRadialGradient(96, 110, 12, 128, 160, 104);
      sg.addColorStop(0, colorCss(fur2, 0.96));
      sg.addColorStop(0.5, colorCss(fur, 0.94));
      sg.addColorStop(1, colorCss(patch, 0.55));
      g.fillStyle = sg;
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 8;
      g.stroke();
      g.fillStyle = "rgba(255,255,255,0.6)";
      g.beginPath();
      g.ellipse(88, 104, 18, 10, -0.6, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(72, 124, 4.5, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.75)";
      g.lineWidth = 3.5;
      for (var sb = 0; sb < 3; sb++) {
        var bx = 168 + Math.sin(t * 2 + sb) * 6;
        var by = 88 + ((t * 14 + sb * 22) % 34);
        g.globalAlpha = 0.6;
        g.beginPath();
        g.arc(bx, by, 5 + sb * 1.5, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
      if (pat === "stars") {
        drawHeroStarShape(g, 86, 132, 8, patch, -0.2);
        drawHeroStarShape(g, 172, 122, 7, patch, 0.3);
      } else if (pat === "hearts") {
        heroHeartPath(g, 86, 132, 7);
        g.fillStyle = patch;
        g.fill();
        heroHeartPath(g, 172, 124, 6);
        g.fill();
      } else if (pat === "stripes") {
        g.strokeStyle = colorCss(patch, 0.35);
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(56, 180);
        g.quadraticCurveTo(128, 200, 200, 180);
        g.stroke();
      }
      g.fillStyle = colorCss(cheek, 0.8);
      g.beginPath();
      g.arc(74, 176, 12, 0, TAU);
      g.arc(182, 176, 12, 0, TAU);
      g.fill();
      for (var se = -1; se <= 1; se += 2) {
        var sx = 128 + se * 36,
          sy = 148;
        if (pain) crissCross(g, sx, sy, ink);
        else if (blink) {
          g.strokeStyle = ink;
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(sx - 12, sy);
          g.lineTo(sx + 12, sy);
          g.stroke();
        } else {
          g.beginPath();
          g.ellipse(sx, sy, 14, 18, 0, 0, TAU);
          g.fillStyle = "#ffffff";
          g.fill();
          g.strokeStyle = "rgba(43,35,64,0.35)";
          g.lineWidth = 2.5;
          g.stroke();
          g.beginPath();
          g.ellipse(sx + se * 2, sy + 3, 8, 10.5, 0, 0, TAU);
          g.fillStyle = eyeCol;
          g.fill();
          g.beginPath();
          g.arc(sx + se * 2 - 2.5, sy - 1, 3, 0, TAU);
          g.fillStyle = "#ffffff";
          g.fill();
        }
      }
      g.strokeStyle = ink;
      g.lineWidth = 5;
      if (pain || air) {
        g.beginPath();
        g.ellipse(128, 180, 10, 9, 0, 0, TAU);
        g.fillStyle = "#6d2947";
        g.fill();
        g.stroke();
      } else {
        g.beginPath();
        g.arc(128, 172, 16, 0.12 * Math.PI, 0.88 * Math.PI);
        g.stroke();
      }
      g.restore();
      return;
    }
    if (sp === "robot") {
      g.save();
      g.translate(Math.sin(t * 2.6) * 1.5, 0);
      // Antenna.
      g.strokeStyle = ink;
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(128, 66);
      g.quadraticCurveTo(128, 44, 142, 30);
      g.stroke();
      g.strokeStyle = hornCol;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(128, 66);
      g.quadraticCurveTo(128, 44, 142, 30);
      g.stroke();
      g.beginPath();
      g.arc(144, 28, 12, 0, TAU);
      g.fillStyle = accCol;
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 6;
      g.stroke();
      drawHeroStarShape(g, 144, 28, 5, "rgba(255,255,255,0.85)", t);
      // Side speakers.
      for (var rs = -1; rs <= 1; rs += 2) {
        g.beginPath();
        if (g.roundRect) g.roundRect(128 + rs * 86 - 14, 112, 28, 58, 10);
        else g.rect(128 + rs * 86 - 14, 112, 28, 58);
        g.fillStyle = o.earColor;
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 7;
        g.stroke();
      }
      // Head box.
      g.beginPath();
      if (g.roundRect) g.roundRect(44, 62, 168, 164, 34);
      else g.rect(44, 62, 168, 164);
      var rg = g.createLinearGradient(0, 62, 0, 226);
      rg.addColorStop(0, colorCss(fur2));
      rg.addColorStop(0.55, colorCss(fur));
      rg.addColorStop(1, colorCss(patch, 0.55));
      g.fillStyle = rg;
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 8;
      g.stroke();
      g.fillStyle = accCol;
      for (var rb = -1; rb <= 1; rb += 2) {
        g.beginPath();
        g.arc(128 + rb * 72, 202, 5.5, 0, TAU);
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 3;
        g.stroke();
      }
      // Visor.
      g.beginPath();
      if (g.roundRect) g.roundRect(62, 102, 132, 62, 22);
      else g.rect(62, 102, 132, 62);
      g.fillStyle = "#2b2340";
      g.fill();
      var eyeGlow = 0.75 + 0.25 * Math.sin(t * 7);
      for (var le = -1; le <= 1; le += 2) {
        var lx = 128 + le * 32,
          ly = 133;
        if (pain) {
          g.strokeStyle = "#ff5d6f";
          g.lineWidth = 8;
          g.beginPath();
          g.moveTo(lx - 10, ly - 10);
          g.lineTo(lx + 10, ly + 10);
          g.moveTo(lx + 10, ly - 10);
          g.lineTo(lx - 10, ly + 10);
          g.stroke();
        } else if (blink) {
          g.fillStyle = eyeCol;
          g.fillRect(lx - 12, ly - 2, 24, 5);
        } else {
          g.fillStyle = eyeCol;
          g.globalAlpha = eyeGlow;
          if (g.roundRect) {
            g.beginPath();
            g.roundRect(lx - 12, ly - 14, 24, 28, 10);
            g.fill();
          } else g.fillRect(lx - 12, ly - 14, 24, 28);
          g.globalAlpha = 1;
          g.fillStyle = "#ffffff";
          g.beginPath();
          g.arc(lx - 4, ly - 5, 3.5, 0, TAU);
          g.fill();
        }
      }
      // Speaker mouth.
      if (pain || air) {
        g.beginPath();
        g.ellipse(128, 186, 10, 9, 0, 0, TAU);
        g.fillStyle = "#ff5d6f";
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 4;
        g.stroke();
      } else {
        g.strokeStyle = eyeCol;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(106, 188);
        g.quadraticCurveTo(128, 198, 150, 188);
        g.stroke();
      }
      g.fillStyle = colorCss(patch, 0.65);
      g.beginPath();
      g.arc(62, 80, 4.5, 0, TAU);
      g.arc(194, 80, 4.5, 0, TAU);
      g.fill();
      if (pat === "stars") drawHeroStarShape(g, 128, 84, 7, accCol, t * 0.4);
      else if (pat === "hearts") {
        heroHeartPath(g, 128, 86, 6);
        g.fillStyle = accCol;
        g.fill();
      }
      g.restore();
      return;
    }
    if (sp === "penguin") {
      var waddle = runMoving
        ? Math.sin(t * 17) * 0.085
        : Math.sin(t * 2.6) * 0.03;
      var hopY = air ? 6 : Math.abs(Math.sin(t * 17)) * 2;
      g.save();
      g.translate(128, 214);
      g.rotate(waddle);
      g.translate(-128, -214 - hopY);
      // Orange feet step in time.
      for (var pf = -1; pf <= 1; pf += 2) {
        var stepP = runMoving
          ? Math.sin(t * 17 + (pf > 0 ? Math.PI : 0)) * 8
          : 0;
        g.save();
        g.translate(128 + pf * 34, 224 - Math.max(0, stepP) * 0.4);
        g.rotate(pf * 0.15 + stepP * 0.02);
        g.beginPath();
        g.ellipse(pf * 10, 0, 28, 12, 0, 0, TAU);
        g.fillStyle = colorCss(hornCol);
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.stroke();
        g.restore();
      }
      // Flippers.
      for (var fl = -1; fl <= 1; fl += 2) {
        g.save();
        g.translate(128 + fl * 74, 150);
        g.rotate(fl * (0.32 + Math.sin(t * 8 + fl) * 0.12 + (air ? 0.55 : 0)));
        g.beginPath();
        g.ellipse(fl * 16, 0, 20, 46, 0, 0, TAU);
        g.fillStyle = colorCss(fur);
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 8;
        g.stroke();
        g.restore();
      }
      // Body.
      g.beginPath();
      g.ellipse(128, 140, 82, 92, 0, 0, TAU);
      g.fillStyle = colorCss(fur);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 8;
      g.stroke();
      // White belly and face mask.
      g.beginPath();
      g.ellipse(128, 164, 54, 64, 0, 0, TAU);
      g.fillStyle = colorCss(fur2);
      g.fill();
      g.beginPath();
      g.ellipse(100, 126, 34, 38, -0.15, 0, TAU);
      g.ellipse(156, 126, 34, 38, 0.15, 0, TAU);
      g.fill();
      if (pat === "stars") {
        drawHeroStarShape(g, 128, 190, 8, patch, t * 0.3);
        drawHeroStarShape(g, 108, 172, 5, patch, -0.3);
        drawHeroStarShape(g, 148, 172, 5, patch, 0.3);
      } else if (pat === "hearts") {
        heroHeartPath(g, 128, 192, 8);
        g.fillStyle = patch;
        g.fill();
      }
      g.fillStyle = colorCss(cheek, 0.8);
      g.beginPath();
      g.arc(78, 152, 12, 0, TAU);
      g.arc(178, 152, 12, 0, TAU);
      g.fill();
      for (var pe = -1; pe <= 1; pe += 2) {
        var pex = 128 + pe * 27,
          pey = 120;
        if (pain) crissCross(g, pex, pey, ink);
        else if (blink) {
          g.strokeStyle = ink;
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(pex - 11, pey);
          g.lineTo(pex + 11, pey);
          g.stroke();
        } else {
          g.beginPath();
          g.ellipse(pex, pey, 11.5, 13.5, 0, 0, TAU);
          g.fillStyle = "#ffffff";
          g.fill();
          g.strokeStyle = "rgba(43,35,64,0.4)";
          g.lineWidth = 2.5;
          g.stroke();
          g.beginPath();
          g.arc(pex + pe * 1, pey + 2.5, 7, 0, TAU);
          g.fillStyle = eyeCol;
          g.fill();
          g.beginPath();
          g.arc(pex + pe * 1 - 2.4, pey - 0.5, 2.6, 0, TAU);
          g.fillStyle = "#ffffff";
          g.fill();
        }
      }
      // Beak.
      g.beginPath();
      g.moveTo(112, 142);
      g.quadraticCurveTo(128, 134, 144, 142);
      g.quadraticCurveTo(138, 152, 128, 156);
      g.quadraticCurveTo(118, 152, 112, 142);
      g.closePath();
      g.fillStyle = colorCss(hornCol);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 5;
      g.stroke();
      if (pain || air) {
        g.beginPath();
        g.ellipse(128, 162, 8, 9, 0, 0, TAU);
        g.fillStyle = "#6d2947";
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 4;
        g.stroke();
      }
      g.restore();
      return;
    }
    if (sp === "frog") {
      var squat = 1 + Math.sin(t * 2.8) * 0.025 + (air ? -0.05 : 0);
      g.save();
      g.translate(128, 220);
      g.scale(1 / squat, squat);
      g.translate(-128, -220);
      // Back feet with toes.
      for (var ff = -1; ff <= 1; ff += 2) {
        var stepF = runMoving
          ? Math.max(0, Math.sin(t * 17 + (ff > 0 ? Math.PI : 0))) * 10
          : 0;
        g.save();
        g.translate(128 + ff * 56, 222 - stepF);
        g.beginPath();
        g.ellipse(0, 0, 32, 13, ff * 0.12, 0, TAU);
        g.fillStyle = colorCss(patch, 0.9);
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.stroke();
        for (var toe = -1; toe <= 1; toe++) {
          g.beginPath();
          g.arc(ff * 24, toe * 9, 5, 0, TAU);
          g.fillStyle = colorCss(patch);
          g.fill();
        }
        g.restore();
      }
      // Wide body.
      g.beginPath();
      g.ellipse(128, 154, 96, 76, 0, 0, TAU);
      g.fillStyle = colorCss(fur);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 8;
      g.stroke();
      g.beginPath();
      g.ellipse(128, 190, 58, 32, 0, 0, TAU);
      g.fillStyle = colorCss(fur2, 0.92);
      g.fill();
      if (pat === "stars") {
        drawHeroStarShape(g, 128, 92, 9, patch, t * 0.3);
        drawHeroStarShape(g, 92, 102, 6, patch, -0.3);
        drawHeroStarShape(g, 164, 102, 6, patch, 0.3);
      } else if (pat === "stripes") {
        g.strokeStyle = colorCss(patch, 0.5);
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(70, 100);
        g.quadraticCurveTo(128, 84, 186, 100);
        g.moveTo(60, 122);
        g.quadraticCurveTo(128, 106, 196, 122);
        g.stroke();
      } else if (pat === "hearts") {
        heroHeartPath(g, 128, 96, 9);
        g.fillStyle = patch;
        g.fill();
      }
      // Eye bumps.
      for (var fe = -1; fe <= 1; fe += 2) {
        var fx = 128 + fe * 48,
          fy = 80;
        g.beginPath();
        g.arc(fx, fy, 32, 0, TAU);
        g.fillStyle = colorCss(fur);
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 8;
        g.stroke();
        if (pain) crissCross(g, fx, fy, ink);
        else if (blink) {
          g.strokeStyle = ink;
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(fx - 13, fy);
          g.lineTo(fx + 13, fy);
          g.stroke();
        } else {
          g.beginPath();
          g.arc(fx, fy, 21, 0, TAU);
          g.fillStyle = "#ffffff";
          g.fill();
          g.strokeStyle = "rgba(43,35,64,0.3)";
          g.lineWidth = 3;
          g.stroke();
          g.beginPath();
          g.arc(fx + fe * 2, fy + 2, 12, 0, TAU);
          g.fillStyle = eyeCol;
          g.fill();
          g.beginPath();
          g.arc(fx + fe * 2 - 4, fy - 3, 4.5, 0, TAU);
          g.fillStyle = "#ffffff";
          g.fill();
        }
      }
      g.fillStyle = colorCss(cheek, 0.8);
      g.beginPath();
      g.arc(66, 168, 13, 0, TAU);
      g.arc(190, 168, 13, 0, TAU);
      g.fill();
      g.fillStyle = ink;
      g.beginPath();
      g.arc(118, 128, 3.5, 0, TAU);
      g.arc(138, 128, 3.5, 0, TAU);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 6;
      if (pain || air) {
        g.beginPath();
        g.ellipse(128, 160, 20, 15, 0, 0, TAU);
        g.fillStyle = "#6d2947";
        g.fill();
        g.stroke();
        g.fillStyle = "#ff8fa8";
        g.beginPath();
        g.ellipse(128, 165, 11, 6, 0, 0, TAU);
        g.fill();
      } else {
        g.beginPath();
        g.moveTo(76, 152);
        g.quadraticCurveTo(128, 176, 180, 152);
        g.stroke();
        g.strokeStyle = "rgba(43,35,64,0.35)";
        g.lineWidth = 4;
        g.beginPath();
        g.arc(104, 156, 12, 0.1 * Math.PI, 0.9 * Math.PI);
        g.stroke();
      }
      g.restore();
      return;
    }
  }
  function drawCustomHeroArt(g, size, o, t, motion) {
    var ink = "#2b2340";
    var runMoving = !!(motion && motion.run);
    var airBorne = !!(motion && motion.air);
    var fallSpeed = motion && motion.vy ? motion.vy : 0;
    var blink = t % 3.8 > 3.6;
    var stride = runMoving ? Math.sin(t * 17) : 0;
    // Ear wiggle: bouncing while running, flapping a touch in the air.
    var earWiggle = runMoving
      ? Math.sin(t * 17) * 5
      : airBorne
        ? Math.sin(t * 10) * 4
        : Math.sin(t * 2.4) * 2.2;
    var k = size / 256;
    g.save();
    g.scale(k, k);
    g.translate(-128, -128);
    g.lineJoin = "round";
    g.lineCap = "round";
    var fur = o.fur;
    var furRgb = hexToRgb(fur);
    var furLight = mixColor(furRgb, [255, 255, 255], 0.42);
    var furShade = mixColor(furRgb, [43, 35, 64], 0.18);
    var patch = o.patch;
    var earCol = o.earColor;
    var cheek = o.cheek;
    var eyeCol = o.eyeColor;
    var hornCol = o.hornColor;
    var accCol = o.accessoryColor;

    // Soft rainbow (or custom) mane tufts behind the head.
    if (o.maneStyle !== "none") {
      var maneCols =
        o.maneStyle === "rainbow"
          ? ["#ff9ec2", "#ffd66b", "#9ee8c4", "#c9b6ff"]
          : [
              o.maneColor,
              mixColor(hexToRgb(o.maneColor), [255, 255, 255], 0.3),
              mixColor(hexToRgb(o.maneColor), [43, 35, 64], 0.16),
            ];
      var tufts = [
        [76, 58, 31, 0],
        [60, 90, 28, 1],
        [55, 124, 26, 2],
        [180, 58, 31, 0],
        [196, 90, 28, 1],
        [201, 124, 26, 3],
      ];
      for (var mt = 0; mt < tufts.length; mt++) {
        var mf = tufts[mt];
        var msway =
          Math.sin(t * 7 + mt * 1.3) * 3.5 + (runMoving ? stride * 4 : 0);
        g.beginPath();
        g.arc(mf[0] + msway, mf[1], mf[2], 0, TAU);
        g.fillStyle = maneCols[mf[3] % maneCols.length];
        g.fill();
        g.strokeStyle = "rgba(43,35,64,0.35)";
        g.lineWidth = 4;
        g.stroke();
      }
      // Tiny sparkle strands on the mane.
      drawHeroStarShape(g, 46, 106, 10, "rgba(255,255,255,0.85)", t * 0.5);
      drawHeroStarShape(g, 210, 104, 10, "rgba(255,255,255,0.85)", -t * 0.5);
    }

    var species =
      CUSTOM_LISTS.species.indexOf(o.species) >= 0 ? o.species : "panda";
    var specialSpecies =
      species === "ghost" ||
      species === "slime" ||
      species === "robot" ||
      species === "penguin" ||
      species === "frog";
    var painAmt = motion && motion.pain ? clamp(motion.pain, 0, 1) : 0;
    if (specialSpecies) {
      drawSpecialSpeciesArt(g, species, o, t, motion, {
        blink: blink,
        airBorne: airBorne,
        runMoving: runMoving,
        pain: painAmt > 0,
      });
    } else {
      // Ears.
      var earType = o.earStyle;
      if (earType === "none") {
        /* no ears */
      } else if (earType === "panda" || earType === "bear") {
        for (var es = -1; es <= 1; es += 2) {
          var ex = 128 + es * (56 + earWiggle * 0.35);
          var ey = 72 - Math.abs(earWiggle) * 0.55;
          g.beginPath();
          g.arc(ex, ey, 31, 0, TAU);
          g.fillStyle = earType === "panda" ? patch : fur;
          g.fill();
          g.strokeStyle = ink;
          g.lineWidth = 8;
          g.stroke();
          g.beginPath();
          g.arc(ex, ey, 13, 0, TAU);
          g.fillStyle = earCol;
          g.fill();
          g.strokeStyle = "rgba(43,35,64,0.28)";
          g.lineWidth = 3;
          g.stroke();
        }
      } else if (
        earType === "cat" ||
        earType === "fox" ||
        earType === "dragon"
      ) {
        var earH = earType === "fox" ? 36 : earType === "dragon" ? 30 : 44;
        for (var ec = -1; ec <= 1; ec += 2) {
          g.save();
          g.translate(128, 0);
          g.scale(ec, 1);
          g.rotate(0.035 * earWiggle + (airBorne ? 0.05 : 0));
          g.beginPath();
          g.moveTo(-78, 122);
          g.lineTo(-66, earH + 14);
          g.lineTo(-18, 82);
          g.closePath();
          g.fillStyle = fur;
          g.fill();
          g.strokeStyle = ink;
          g.lineWidth = 8;
          g.stroke();
          g.beginPath();
          g.moveTo(-68, 106);
          g.lineTo(-61, earH + 32);
          g.lineTo(-36, 88);
          g.closePath();
          g.fillStyle = earCol;
          g.fill();
          if (earType === "dragon") {
            g.beginPath();
            g.moveTo(-64, earH + 12);
            g.lineTo(-54, earH - 6);
            g.lineTo(-48, earH + 18);
            g.closePath();
            g.fillStyle = accCol;
            g.fill();
            g.strokeStyle = ink;
            g.lineWidth = 5;
            g.stroke();
          }
          g.restore();
        }
      } else if (earType === "bunny") {
        for (var eb = -1; eb <= 1; eb += 2) {
          g.save();
          g.translate(128 + eb * 42, 42);
          g.rotate(
            eb * (0.16 + 0.035 * earWiggle) + (airBorne ? -eb * 0.1 : 0),
          );
          g.beginPath();
          g.ellipse(0, 0, 23, 58, 0, 0, TAU);
          g.fillStyle = fur;
          g.fill();
          g.strokeStyle = ink;
          g.lineWidth = 8;
          g.stroke();
          g.beginPath();
          g.ellipse(0, 7, 11, 38, 0, 0, TAU);
          g.fillStyle = earCol;
          g.fill();
          g.restore();
        }
      }

      // Horn styles.
      if (o.hornStyle === "unicorn") {
        g.beginPath();
        g.moveTo(110, 88);
        g.lineTo(128, 12);
        g.lineTo(146, 88);
        g.closePath();
        g.fillStyle = hornCol;
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 8;
        g.stroke();
        g.strokeStyle = colorCss(
          mixColor(hexToRgb(hornCol), [43, 35, 64], 0.4),
          0.9,
        );
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(118, 64);
        g.lineTo(138, 64);
        g.moveTo(123, 44);
        g.lineTo(133, 44);
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.55)";
        g.beginPath();
        g.moveTo(126, 26);
        g.lineTo(131, 32);
        g.lineTo(123, 38);
        g.closePath();
        g.fill();
      } else if (o.hornStyle === "antenna") {
        g.strokeStyle = ink;
        g.lineWidth = 11;
        g.beginPath();
        g.moveTo(128, 58);
        g.quadraticCurveTo(124, 30, 136, 18);
        g.stroke();
        g.strokeStyle = hornCol;
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(128, 58);
        g.quadraticCurveTo(124, 30, 136, 18);
        g.stroke();
        g.beginPath();
        g.arc(138, 16, 11, 0, TAU);
        g.fillStyle = accCol;
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 5;
        g.stroke();
        drawHeroStarShape(g, 138, 16, 5, "rgba(255,255,255,0.8)", t);
      } else if (o.hornStyle === "antlers") {
        for (var side = -1; side <= 1; side += 2) {
          g.save();
          g.translate(128, 0);
          g.scale(side, 1);
          g.strokeStyle = ink;
          g.lineWidth = 15;
          g.beginPath();
          g.moveTo(-28, 68);
          g.quadraticCurveTo(-50, 44, -54, 14);
          g.moveTo(-44, 44);
          g.lineTo(-72, 28);
          g.moveTo(-50, 28);
          g.lineTo(-42, 4);
          g.stroke();
          g.strokeStyle = hornCol;
          g.lineWidth = 8;
          g.beginPath();
          g.moveTo(-28, 68);
          g.quadraticCurveTo(-50, 44, -54, 14);
          g.moveTo(-44, 44);
          g.lineTo(-72, 28);
          g.moveTo(-50, 28);
          g.lineTo(-42, 4);
          g.stroke();
          g.restore();
        }
      }

      // Dragon back ridges poke above the head outline.
      if (species === "dragon") {
        var ridges = [
          [72, 64, 22],
          [128, 54, 30],
          [184, 64, 22],
        ];
        for (var ri = 0; ri < ridges.length; ri++) {
          var rd = ridges[ri];
          g.beginPath();
          g.moveTo(rd[0] - 17, rd[1] + 22);
          g.lineTo(rd[0], rd[1] - rd[2]);
          g.lineTo(rd[0] + 17, rd[1] + 22);
          g.closePath();
          g.fillStyle = hornCol;
          g.fill();
          g.strokeStyle = ink;
          g.lineWidth = 6;
          g.lineJoin = "round";
          g.stroke();
        }
      }
      // Head with soft gradient and paper-cut outline.
      var hg = g.createRadialGradient(96, 94, 18, 128, 138, 98);
      hg.addColorStop(0, css(furLight));
      hg.addColorStop(0.6, css(furRgb));
      hg.addColorStop(1, css(furShade));
      g.beginPath();
      g.arc(128, 138, 88, 0, TAU);
      g.fillStyle = hg;
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 8;
      g.stroke();
      // Fox cheek fluff tufts.
      if (species === "fox") {
        for (var fc = -1; fc <= 1; fc += 2) {
          g.save();
          g.translate(128, 0);
          g.scale(fc, 1);
          g.beginPath();
          g.moveTo(-82, 150);
          g.lineTo(-106, 142);
          g.lineTo(-92, 164);
          g.lineTo(-108, 172);
          g.lineTo(-86, 180);
          g.closePath();
          g.fillStyle = css(mixColor(furRgb, [255, 255, 255], 0.5));
          g.fill();
          g.strokeStyle = ink;
          g.lineWidth = 7;
          g.lineJoin = "round";
          g.stroke();
          g.restore();
        }
      }

      // Markings.
      if (o.pattern === "panda") {
        g.save();
        g.translate(100, 133);
        g.rotate(-0.3);
        g.beginPath();
        g.ellipse(0, 0, 23.5, 29.5, 0, 0, TAU);
        g.fillStyle = patch;
        g.fill();
        g.restore();
        g.save();
        g.translate(156, 133);
        g.rotate(0.3);
        g.beginPath();
        g.ellipse(0, 0, 23.5, 29.5, 0, 0, TAU);
        g.fillStyle = patch;
        g.fill();
        g.restore();
      } else if (o.pattern === "stripes") {
        g.strokeStyle = colorCss(patch, 0.9);
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(98, 80);
        g.quadraticCurveTo(128, 93, 158, 80);
        g.moveTo(93, 98);
        g.quadraticCurveTo(128, 113, 163, 98);
        g.stroke();
        g.beginPath();
        g.moveTo(44, 140);
        g.quadraticCurveTo(54, 148, 58, 160);
        g.moveTo(212, 140);
        g.quadraticCurveTo(202, 148, 198, 160);
        g.stroke();
      } else if (o.pattern === "stars") {
        drawHeroStarShape(g, 100, 96, 13, patch, -0.2);
        drawHeroStarShape(g, 154, 88, 10, patch, 0.3);
        drawHeroStarShape(g, 128, 112, 8, patch, 0.1);
        drawHeroStarShape(g, 62, 144, 9, patch, 0.2);
        drawHeroStarShape(g, 194, 144, 9, patch, -0.2);
      } else if (o.pattern === "hearts") {
        heroHeartPath(g, 100, 96, 12);
        g.fillStyle = patch;
        g.fill();
        heroHeartPath(g, 156, 92, 9);
        g.fill();
        heroHeartPath(g, 128, 106, 7);
        g.fill();
        heroHeartPath(g, 62, 146, 8);
        g.fill();
        heroHeartPath(g, 194, 146, 8);
        g.fill();
      }

      // Muzzle.
      g.beginPath();
      g.ellipse(
        128,
        species === "bear" ? 162 : 160,
        species === "bear"
          ? 46
          : species === "dragon" || species === "fox"
            ? 42
            : 38,
        species === "bear"
          ? 29
          : species === "dragon" || species === "fox"
            ? 27
            : 25,
        0,
        0,
        TAU,
      );
      g.fillStyle = colorCss(o.fur2, 0.88);
      g.fill();
      g.strokeStyle = "rgba(43,35,64,0.2)";
      g.lineWidth = 4;
      g.stroke();

      // Cheeks and freckles.
      g.fillStyle = colorCss(cheek, 0.86);
      g.beginPath();
      g.arc(74, 167, 13.5, 0, TAU);
      g.arc(182, 167, 13.5, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.6)";
      g.beginPath();
      g.arc(69, 162.5, 3.8, 0, TAU);
      g.arc(177, 162.5, 3.8, 0, TAU);
      g.fill();
      if (o.pattern === "none" || o.pattern === "stripes") {
        g.fillStyle = colorCss(patch, 0.55);
        var freckles = [
          [84, 172],
          [94, 176],
          [162, 176],
          [172, 172],
        ];
        for (var fr = 0; fr < freckles.length; fr++) {
          g.beginPath();
          g.arc(freckles[fr][0], freckles[fr][1], 2.2, 0, TAU);
          g.fill();
        }
      }

      // Cat whiskers and dragon nostril dots.
      if (species === "cat") {
        g.strokeStyle = "rgba(43,35,64,0.6)";
        g.lineWidth = 3.5;
        g.lineCap = "round";
        for (var wk = -1; wk <= 1; wk++) {
          g.beginPath();
          g.moveTo(62, 160 + wk * 7);
          g.lineTo(28, 150 + wk * 11);
          g.moveTo(194, 160 + wk * 7);
          g.lineTo(228, 150 + wk * 11);
          g.stroke();
        }
      } else if (species === "dragon") {
        g.fillStyle = ink;
        g.beginPath();
        g.arc(116, 144, 3, 0, TAU);
        g.arc(140, 144, 3, 0, TAU);
        g.fill();
      }
      // Eyes.
      if (painAmt > 0) {
        g.strokeStyle = ink;
        g.lineWidth = 8;
        g.lineCap = "round";
        for (var ep = -1; ep <= 1; ep += 2) {
          var epx = 128 + ep * 29;
          g.beginPath();
          g.moveTo(epx - ep * 11, 119);
          g.lineTo(epx + ep * 8, 133);
          g.lineTo(epx - ep * 11, 147);
          g.stroke();
        }
      } else if (o.pattern === "panda") {
        for (var pe = -1; pe <= 1; pe += 2) {
          var pxx = 128 + pe * 30;
          if (blink) {
            g.strokeStyle = "#ffffff";
            g.lineWidth = 5;
            g.beginPath();
            g.arc(pxx - pe * 2, 122, 10, 0.15 * Math.PI, 0.85 * Math.PI);
            g.stroke();
          } else {
            // Big glossy kawaii eyes: large white, big iris, two highlights.
            g.beginPath();
            g.ellipse(pxx - pe * 2, 126, 11.5, 13, 0, 0, TAU);
            g.fillStyle = "#ffffff";
            g.fill();
            g.strokeStyle = "rgba(43,35,64,0.35)";
            g.lineWidth = 2.5;
            g.stroke();
            g.beginPath();
            g.arc(pxx + pe * 1, 128.5, 7.2, 0, TAU);
            g.fillStyle = eyeCol;
            g.fill();
            g.beginPath();
            g.arc(pxx + pe * 1 - 2.4, 125.5, 2.6, 0, TAU);
            g.fillStyle = "#ffffff";
            g.fill();
            g.beginPath();
            g.arc(pxx + pe * 1 + 2.2, 131.5, 1.3, 0, TAU);
            g.fill();
          }
        }
      } else {
        for (var e = -1; e <= 1; e += 2) {
          var exx = 128 + e * 27;
          if (blink) {
            g.strokeStyle = ink;
            g.lineWidth = 5;
            g.beginPath();
            g.arc(exx, 128, 13, 0.15 * Math.PI, 0.85 * Math.PI);
            g.stroke();
          } else {
            g.beginPath();
            g.ellipse(exx, 133, 14, 17, 0, 0, TAU);
            g.fillStyle = "#ffffff";
            g.fill();
            g.strokeStyle = ink;
            g.lineWidth = 5;
            g.stroke();
            g.beginPath();
            g.ellipse(exx + e * 2, 136, 7.5, 9, 0, 0, TAU);
            g.fillStyle = eyeCol;
            g.fill();
            g.beginPath();
            g.arc(exx + e * 2 - 2.5, 132, 2.6, 0, TAU);
            g.arc(exx + e * 2 + 2.5, 139.5, 1.3, 0, TAU);
            g.fillStyle = "#ffffff";
            g.fill();
          }
        }
      }
      // Eyelashes.
      if (!blink && painAmt <= 0) {
        g.strokeStyle = ink;
        g.lineWidth = 3.5;
        g.beginPath();
        g.moveTo(88, 117);
        g.lineTo(80, 109);
        g.moveTo(168, 117);
        g.lineTo(176, 109);
        g.stroke();
      }

      // Nose, mouth and expression.
      var noseRx =
        species === "bear"
          ? 10
          : species === "fox" || species === "dragon"
            ? 8.5
            : 7.5;
      var noseRy = species === "bear" ? 7.5 : 5.6;
      g.beginPath();
      g.ellipse(128, 147, noseRx, noseRy, 0, 0, TAU);
      g.fillStyle = ink;
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.45)";
      g.beginPath();
      g.ellipse(125.5, 145.4, 2.6, 1.6, -0.3, 0, TAU);
      g.fill();
      if (painAmt > 0 || airBorne) {
        // Open mouth: a joyful gasp in the air, a crying "ow" while hurt.
        var openH = painAmt > 0 ? 12 : fallSpeed < -120 ? 9 : 12;
        g.beginPath();
        g.ellipse(128, 167, 9.5, openH, 0, 0, TAU);
        g.fillStyle = "#6d2947";
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 4.5;
        g.stroke();
        g.fillStyle = "#ff8fa8";
        g.beginPath();
        g.ellipse(128, 171, 5.5, Math.max(3, openH * 0.45), 0, 0, TAU);
        g.fill();
      } else {
        // Cat-smile "w" mouth: a little stem and two soft arcs.
        g.strokeStyle = ink;
        g.lineWidth = 4.5;
        g.beginPath();
        g.moveTo(128, 152.5);
        g.lineTo(128, 158);
        g.stroke();
        g.beginPath();
        g.arc(120.5, 158, 7.5, 0.08 * Math.PI, 0.92 * Math.PI);
        g.stroke();
        g.beginPath();
        g.arc(135.5, 158, 7.5, 0.08 * Math.PI, 0.92 * Math.PI);
        g.stroke();
      }
      if (species === "bunny" && painAmt <= 0 && !airBorne) {
        g.fillStyle = "#ffffff";
        g.strokeStyle = ink;
        g.lineWidth = 3;
        for (var tt = -1; tt <= 1; tt += 2) {
          g.beginPath();
          if (g.roundRect) g.roundRect(128 + tt * 4.6 - 4, 161, 8, 12, 2.5);
          else g.rect(128 + tt * 4.6 - 4, 161, 8, 12);
          g.fill();
          g.stroke();
        }
      } else if (species === "dragon" && (painAmt > 0 || airBorne)) {
        g.fillStyle = "#ffffff";
        g.strokeStyle = ink;
        g.lineWidth = 3;
        for (var fg2 = -1; fg2 <= 1; fg2 += 2) {
          g.beginPath();
          g.moveTo(128 + fg2 * 13, 160);
          g.lineTo(128 + fg2 * 8, 172);
          g.lineTo(128 + fg2 * 18, 164);
          g.closePath();
          g.fill();
          g.stroke();
        }
      }
      if (painAmt > 0) {
        // Pain tears fly off the top corners of the head.
        g.fillStyle = "#8fd9ff";
        g.strokeStyle = ink;
        g.lineWidth = 4;
        for (var tr = -1; tr <= 1; tr += 2) {
          var tx = 128 + tr * (80 + painAmt * 8);
          var ty = 78 - (1 - painAmt) * 18;
          g.beginPath();
          g.moveTo(tx, ty - 12);
          g.quadraticCurveTo(tx + tr * 10, ty + 4, tx, ty + 8);
          g.quadraticCurveTo(tx - tr * 10, ty + 4, tx, ty - 12);
          g.closePath();
          g.fill();
          g.stroke();
        }
      }

      // Paws with a springy running step.
      for (var pw = -1; pw <= 1; pw += 2) {
        var pawPhase = t * 17 + (pw > 0 ? Math.PI : 0);
        var pawLift = runMoving
          ? Math.max(0, Math.sin(pawPhase)) * 12
          : airBorne
            ? 4 + Math.sin(t * 10 + pw) * 2
            : Math.sin(t * 2.6 + pw) * 1.6;
        var pawSwing = runMoving ? Math.cos(pawPhase) * 7 : 0;
        var pawX = 128 + pw * 32 + pawSwing;
        var pawY = 228 - pawLift;
        // Motion dash behind a lifted paw.
        if (runMoving && pawLift > 4) {
          g.strokeStyle = "rgba(255,255,255,0.75)";
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(pawX - pw * 26, pawY - 6);
          g.lineTo(pawX - pw * 40, pawY - 8);
          g.moveTo(pawX - pw * 22, pawY + 2);
          g.lineTo(pawX - pw * 32, pawY + 1);
          g.stroke();
        }
        g.beginPath();
        g.ellipse(pawX, pawY, 22, 15, pawSwing * 0.03, 0, TAU);
        g.fillStyle = patch;
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.35)";
        g.beginPath();
        g.ellipse(pawX - pw * 5, pawY - 5, 8, 3.5, pw * 0.15, 0, TAU);
        g.fill();
        g.strokeStyle = "rgba(43,35,64,0.4)";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(pawX - 5, pawY + 4);
        g.lineTo(pawX - 5, pawY + 10);
        g.moveTo(pawX + 5, pawY + 4);
        g.lineTo(pawX + 5, pawY + 10);
        g.stroke();
      }
    }

    // Accessories drawn last so they shine in front.
    if (o.accessory === "bow") {
      g.save();
      g.translate(186, 48);
      g.rotate(0.32);
      g.fillStyle = accCol;
      g.strokeStyle = ink;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(28, -17);
      g.lineTo(28, 17);
      g.closePath();
      g.moveTo(0, 0);
      g.lineTo(-28, -17);
      g.lineTo(-28, 17);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 9, 0, TAU);
      g.fillStyle = colorCss(
        mixColor(hexToRgb(accCol), [255, 255, 255], 0.25),
        1,
      );
      g.fill();
      g.stroke();
      g.restore();
    } else if (o.accessory === "flower") {
      g.save();
      g.translate(62, 52);
      g.rotate(-0.15);
      g.fillStyle = accCol;
      g.strokeStyle = ink;
      g.lineWidth = 4;
      for (var pet = 0; pet < 5; pet++) {
        var pa = (pet * TAU) / 5 - Math.PI / 2;
        g.beginPath();
        g.ellipse(
          Math.cos(pa) * 13,
          Math.sin(pa) * 13,
          9,
          13,
          pa + Math.PI / 2,
          0,
          TAU,
        );
        g.fill();
        g.stroke();
      }
      g.beginPath();
      g.arc(0, 0, 8, 0, TAU);
      g.fillStyle = hornCol;
      g.fill();
      g.stroke();
      g.restore();
    } else if (o.accessory === "partyHat") {
      g.save();
      g.translate(172, 4);
      g.rotate(0.28);
      g.fillStyle = accCol;
      g.strokeStyle = ink;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(-28, 74);
      g.lineTo(0, 4);
      g.lineTo(28, 74);
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(-18, 48);
      g.lineTo(17, 55);
      g.moveTo(-9, 24);
      g.lineTo(10, 28);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 10, 0, TAU);
      g.fillStyle = hornCol;
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 5;
      g.stroke();
      g.restore();
    } else if (o.accessory === "glasses") {
      g.strokeStyle = ink;
      g.lineWidth = 9;
      g.beginPath();
      g.arc(101, 132, 24, 0, TAU);
      g.moveTo(179, 132);
      g.arc(155, 132, 24, 0, TAU);
      g.moveTo(125, 130);
      g.lineTo(131, 130);
      g.moveTo(77, 126);
      g.lineTo(54, 118);
      g.moveTo(179, 126);
      g.lineTo(202, 118);
      g.stroke();
      g.strokeStyle = accCol;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(101, 132, 24, 0, TAU);
      g.moveTo(179, 132);
      g.arc(155, 132, 24, 0, TAU);
      g.moveTo(125, 130);
      g.lineTo(131, 130);
      g.moveTo(77, 126);
      g.lineTo(54, 118);
      g.moveTo(179, 126);
      g.lineTo(202, 118);
      g.stroke();
      g.fillStyle = "rgba(255,255,255,0.22)";
      g.beginPath();
      g.arc(101, 132, 21, 0, TAU);
      g.arc(155, 132, 21, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.75)";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(101, 132, 16, Math.PI * 1.05, Math.PI * 1.35);
      g.stroke();
      g.beginPath();
      g.arc(155, 132, 16, Math.PI * 1.05, Math.PI * 1.35);
      g.stroke();
    } else if (o.accessory === "headphones") {
      g.strokeStyle = ink;
      g.lineWidth = 15;
      g.beginPath();
      g.arc(128, 118, 82, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
      g.strokeStyle = accCol;
      g.lineWidth = 8;
      g.beginPath();
      g.arc(128, 118, 82, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
      for (var hc = -1; hc <= 1; hc += 2) {
        g.save();
        g.translate(128 + hc * 82, 140);
        g.beginPath();
        g.roundRect
          ? g.roundRect(-14, -24, 28, 48, 12)
          : g.rect(-14, -24, 28, 48);
        g.fillStyle = accCol;
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.4)";
        g.beginPath();
        g.ellipse(-4, -10, 4, 10, 0, 0, TAU);
        g.fill();
        g.restore();
      }
    } else if (o.accessory === "wizardHat") {
      g.save();
      g.translate(0, -4);
      g.fillStyle = accCol;
      g.strokeStyle = ink;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(128, 0);
      g.quadraticCurveTo(156, 46, 194, 92);
      g.quadraticCurveTo(128, 113, 62, 92);
      g.quadraticCurveTo(100, 46, 128, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = colorCss(
        mixColor(hexToRgb(accCol), [43, 35, 64], 0.35),
        0.9,
      );
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(82, 82);
      g.quadraticCurveTo(128, 96, 174, 82);
      g.stroke();
      drawHeroStarShape(g, 128, 58, 11, hornCol, 0.2);
      drawHeroStarShape(g, 104, 78, 7, hornCol, -0.3);
      drawHeroStarShape(g, 152, 72, 7, hornCol, 0.4);
      g.restore();
    } else if (o.accessory === "crown") {
      g.save();
      g.translate(0, -4);
      g.fillStyle = hornCol;
      g.strokeStyle = ink;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(92, 78);
      g.lineTo(82, 38);
      g.lineTo(110, 56);
      g.lineTo(128, 26);
      g.lineTo(146, 56);
      g.lineTo(174, 38);
      g.lineTo(164, 78);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = accCol;
      g.beginPath();
      g.arc(128, 66, 6, 0, TAU);
      g.arc(104, 68, 4, 0, TAU);
      g.arc(152, 68, 4, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
  }

  /* Vector fly friend painter, tinted by the chosen fly color. */
  function drawFlyFriend(x, y, size, rot, alpha) {
    ctx.save();
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    var k = size / 128;
    ctx.scale(k, k);
    ctx.translate(-64, -64);
    var ink = "#2b2340";
    var body = hexToRgb(cust.flyColor);
    var bodyLight = mixColor(body, [255, 255, 255], 0.35);
    var bodyDark = mixColor(body, [43, 35, 64], 0.2);
    var wing = mixColor(body, [255, 255, 255], 0.68);
    var flapWave = Math.sin(anim * 26 + x * 0.03);
    var flap = 1 + flapWave * 0.22;
    var flapRot = flapWave * 0.34;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // Wings flap up and down as they pivot from the shoulders.
    ctx.fillStyle = colorCss(mixColor(wing, [255, 255, 255], 0), 0.9);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.save();
    ctx.translate(42, 46);
    ctx.rotate(-0.5 + flapRot);
    ctx.scale(flap, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 15, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(86, 46);
    ctx.rotate(0.5 - flapRot);
    ctx.scale(flap, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 15, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Antennae bob with the flap.
    var antBob = flapWave * 3;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(58, 48);
    ctx.lineTo(54 + antBob, 34);
    ctx.moveTo(70, 48);
    ctx.lineTo(74 + antBob, 34);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(54 + antBob, 33, 4.5, 0, TAU);
    ctx.arc(74 + antBob, 33, 4.5, 0, TAU);
    ctx.fill();
    // Body with gradient.
    var bg = ctx.createRadialGradient(54, 60, 5, 64, 74, 34);
    bg.addColorStop(0, css(bodyLight));
    bg.addColorStop(0.65, css(body));
    bg.addColorStop(1, css(bodyDark));
    ctx.beginPath();
    ctx.arc(64, 74, 28, 0, TAU);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.stroke();
    // Eyes.
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(53, 68, 10, 0, TAU);
    ctx.arc(75, 68, 10, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(55, 70, 4.5, 0, TAU);
    ctx.arc(77, 70, 4.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(53.5, 68, 1.6, 0, TAU);
    ctx.arc(75.5, 68, 1.6, 0, TAU);
    ctx.fill();
    // Smile and cheeks.
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(54, 84);
    ctx.quadraticCurveTo(64, 92, 74, 84);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,179,199,0.8)";
    ctx.beginPath();
    ctx.arc(42, 84, 5, 0, TAU);
    ctx.arc(86, 84, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // World size: landscape 1280x720, portrait 720x1280.
  var world = { w: 1280, h: 720 };
  var GY = 600; // ground line, set in resize()
  var dpr = 1;
  var fitScale = 1;
  var ox = 0;
  var oy = 0;

  /* 2c. DEVICE + INPUT DETECTION */
  var inputState = {
    touch: false,
    mouse: true,
    keyboard: true,
    gamepad: false,
    last: "keyboard",
  };
  var device = {
    type: "desktop",
    phone: false,
    tablet: false,
    desktop: true,
    portrait: false,
    landscape: true,
    aspect: 16 / 9,
    wide: false,
    compact: false,
    narrow: false,
    touch: false,
    mouse: true,
    keyboard: true,
    gamepad: false,
    primary: "keyboard",
  };
  var deviceUI = null;
  var gamepadPrev = { a: false, start: false, left: false, right: false };
  function initDeviceDetection() {
    var coarse = false,
      fine = false,
      hover = false;
    try {
      if (window.matchMedia) {
        coarse = window.matchMedia("(pointer: coarse)").matches;
        fine = window.matchMedia("(pointer: fine)").matches;
        hover = window.matchMedia("(hover: hover)").matches;
      }
    } catch (e) {
      /* ignore */
    }
    var nav = typeof navigator !== "undefined" ? navigator : null;
    var maxTouch = nav && nav.maxTouchPoints ? nav.maxTouchPoints : 0;
    var touch = maxTouch > 0 || coarse || "ontouchstart" in window;
    var touchLike = touch && coarse && !fine && !hover;
    inputState.touch = touch;
    inputState.mouse = fine || hover || !touch;
    inputState.keyboard = !touchLike;
    inputState.gamepad = false;
    inputState.last =
      touchLike || (touch && !inputState.mouse) ? "touch" : "keyboard";
    var w = window.innerWidth || 1280;
    var h = window.innerHeight || 720;
    updateDeviceProfile(w, h);
    applyDeviceClasses();
    try {
      window.addEventListener(
        "pointerdown",
        function (e) {
          noteInput(e.pointerType === "touch" ? "touch" : "mouse");
        },
        true,
      );
      window.addEventListener("gamepadconnected", function () {
        inputState.gamepad = true;
        updateDeviceProfile(
          window.innerWidth || 1280,
          window.innerHeight || 720,
        );
        applyDeviceClasses();
        syncTouchControls();
      });
      window.addEventListener("gamepaddisconnected", function () {
        inputState.gamepad = false;
        if (inputState.last === "gamepad")
          inputState.last = inputState.touch
            ? "touch"
            : inputState.mouse
              ? "mouse"
              : "keyboard";
        updateDeviceProfile(
          window.innerWidth || 1280,
          window.innerHeight || 720,
        );
        applyDeviceClasses();
        syncTouchControls();
      });
    } catch (e) {
      /* ignore */
    }
  }
  function updateDeviceProfile(w, h) {
    w = Math.max(1, w);
    h = Math.max(1, h);
    var minS = Math.min(w, h);
    var maxS = Math.max(w, h);
    var touch = inputState.touch;
    var type = "desktop";
    if (touch && (maxS <= 960 || minS <= 540)) type = "phone";
    else if (touch && minS <= 900) type = "tablet";
    device.type = type;
    device.phone = type === "phone";
    device.tablet = type === "tablet";
    device.desktop = type === "desktop";
    device.portrait = h > w;
    device.landscape = !device.portrait;
    device.aspect = w / h;
    device.wide = device.aspect >= 2;
    device.compact = device.portrait ? w <= 560 : h <= 520;
    device.narrow = w < 620;
    device.touch = inputState.touch;
    device.mouse = inputState.mouse;
    device.keyboard = inputState.keyboard;
    device.gamepad = inputState.gamepad;
    device.primary = inputState.last;
  }
  function applyDeviceClasses() {
    try {
      if (
        typeof document === "undefined" ||
        !document.documentElement ||
        !document.documentElement.classList
      )
        return;
      var cl = document.documentElement.classList;
      var names = [
        ["dev-phone", device.phone],
        ["dev-tablet", device.tablet],
        ["dev-desktop", device.desktop],
        ["ar-portrait", device.portrait],
        ["ar-landscape", device.landscape],
        ["ar-wide", device.wide],
        ["vp-compact", device.compact],
        ["in-touch", device.touch || device.phone || device.tablet],
        ["in-mouse", device.mouse && !device.phone && !device.tablet],
        ["in-keyboard", device.keyboard],
        ["in-gamepad", device.gamepad],
      ];
      for (var i = 0; i < names.length; i++) {
        if (names[i][1]) cl.add(names[i][0]);
        else cl.remove(names[i][0]);
      }
    } catch (e) {
      /* ignore */
    }
  }
  function refreshDeviceLayout() {
    var w = window.innerWidth || canvas.clientWidth || 1280;
    var h = window.innerHeight || canvas.clientHeight || 720;
    updateDeviceProfile(w, h);
    applyDeviceClasses();
    syncTouchControls();
  }
  function noteInput(kind) {
    var changed = false;
    if (kind === "keyboard" && !inputState.keyboard) {
      inputState.keyboard = true;
      changed = true;
    } else if (kind === "mouse" && !inputState.mouse) {
      inputState.mouse = true;
      changed = true;
    } else if (kind === "touch" && !inputState.touch) {
      inputState.touch = true;
      changed = true;
    } else if (kind === "gamepad" && !inputState.gamepad) {
      inputState.gamepad = true;
      changed = true;
    }
    if (inputState.last !== kind) {
      inputState.last = kind;
      changed = true;
    }
    if (changed) {
      var w = window.innerWidth || canvas.clientWidth || 1280;
      var h = window.innerHeight || canvas.clientHeight || 720;
      updateDeviceProfile(w, h);
      applyDeviceClasses();
      syncTouchControls();
    }
  }
  function inputPrimary() {
    if (inputState.last === "touch" || inputState.last === "gamepad")
      return inputState.last;
    if (inputState.last === "mouse" && inputState.mouse) return "mouse";
    if (inputState.keyboard) return "keyboard";
    if (inputState.touch) return "touch";
    if (inputState.mouse) return "mouse";
    return "keyboard";
  }
  function titleStartHint() {
    var p = inputPrimary();
    if (p === "gamepad") return T("hintPlayPad");
    if (p === "touch") return T("hintPlayTouch");
    if (p === "mouse") return T("hintPlayMouse");
    return T("hintPlayKey");
  }
  function titleShortcutHint() {
    if (!inputState.keyboard) return "";
    if (inputState.last === "touch" || inputState.last === "gamepad") return "";
    return T("pauseMusicCustomize");
  }
  function retryHint() {
    var p = inputPrimary();
    if (p === "gamepad") return T("lostRetryPad");
    if (p === "touch") return T("lostRetryTouch");
    if (p === "keyboard") return T("lostRetryKey");
    return T("lostRetry");
  }
  function resumeHint() {
    var p = inputPrimary();
    if (p === "gamepad") return T("resumePad");
    if (p === "touch") return T("resumeTouch");
    return T("resume");
  }
  function pollGamepad() {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    var pads;
    try {
      pads = navigator.getGamepads();
    } catch (e) {
      return;
    }
    if (!pads) return;
    var pad = null;
    for (var i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) {
      if (inputState.gamepad) {
        inputState.gamepad = false;
        gamepadPrev.a =
          gamepadPrev.start =
          gamepadPrev.left =
          gamepadPrev.right =
            false;
        if (inputState.last === "gamepad")
          inputState.last = inputState.touch
            ? "touch"
            : inputState.mouse
              ? "mouse"
              : "keyboard";
        refreshDeviceLayout();
      }
      return;
    }
    if (!inputState.gamepad) {
      inputState.gamepad = true;
      refreshDeviceLayout();
    }
    var btn = function (n) {
      return !!(pad.buttons && pad.buttons[n] && pad.buttons[n].pressed);
    };
    var a = btn(0);
    var start = btn(9);
    var left = btn(14);
    var right = btn(15);
    var up = btn(12);
    var down = btn(13);
    var dash = btn(2);
    if (
      (a || start || left || right || up || down || dash) &&
      inputState.last !== "gamepad"
    ) {
      noteInput("gamepad");
    }
    if (phase === "playing" && !paused && !raceActive) {
      if (a) jumpHeld = true;
      else if (gamepadPrev.a) releaseJump();
    }
    if (start && !gamepadPrev.start) gamepadPause();
    if (a && !gamepadPrev.a) gamepadAction();
    if (dash && !gamepadPrev.dash && phase === "playing" && !paused) {
      tryDash();
    }
    if (
      phase === "title" &&
      !designOpen &&
      !racePanelOpen &&
      !modesOpen &&
      !(raceNet.pending && !raceNet.startFired)
    ) {
      var maxPick = Math.min(LEVELS.length - 1, cleared);
      if (left && !gamepadPrev.left && pickedLevel > 0) {
        pickedLevel--;
        sfx.sushi();
      }
      if (right && !gamepadPrev.right && pickedLevel < maxPick) {
        pickedLevel++;
        sfx.sushi();
      }
      if (up && !gamepadPrev.up && pickedLevel < maxPick) {
        pickedLevel = Math.min(maxPick, pickedLevel + 6);
        sfx.sushi();
      }
      if (down && !gamepadPrev.down && pickedLevel > 0) {
        pickedLevel = Math.max(0, pickedLevel - 6);
        sfx.sushi();
      }
    }
    gamepadPrev.a = a;
    gamepadPrev.start = start;
    gamepadPrev.left = left;
    gamepadPrev.right = right;
    gamepadPrev.up = up;
    gamepadPrev.down = down;
    gamepadPrev.dash = dash;
  }
  function gamepadPause() {
    if (finishFxTimer > 0 || designOpen || racePanelOpen || modesOpen) return;
    if (raceNet.pending && !raceNet.startFired) return;
    if (phase === "playing" && !raceActive) paused = !paused;
    else if (paused) paused = false;
  }
  function gamepadAction() {
    if (finishFxTimer > 0 || designOpen || racePanelOpen || modesOpen) return;
    if (raceNet.pending && !raceNet.startFired) return;
    if (phase === "title") {
      startFromTitle();
    } else if (phase === "won") {
      if (raceActive || restartGuard > 0) return;
      advanceFromWon();
    } else if (phase === "lost") {
      if (restartGuard > 0) return;
      retryAfterLost();
    } else if (paused) {
      paused = false;
    } else if (phase === "playing") {
      pressJump();
    }
  }

  /* 3. STATE */
  var phase = "title";
  var anim = 0; // continuous animation clock, never reset
  var time = 0; // seconds remaining in "playing"
  var elapsed = 0; // seconds since the round started
  var score = 0;
  var hearts = R.hearts;
  var maxHearts = R.hearts;
  var levelIdx = 0;
  var pickedLevel = 0;
  var newlyUnlocked = -1;
  var levelStarsCollected = 0;
  var starMark = 0;
  var PAD_LAUNCH = 1150;
  var shield = 0; // seconds of sparkle shield remaining
  var invuln = 0; // seconds of post-hit invulnerability
  var dashTimer = 0; // seconds remaining in the current dash
  var dashCharges = 2; // dashes available
  var dashMax = 2;
  var dashRecharge = 0; // seconds until the next charge
  var DASH_DUR = 0.44;
  var DASH_MULT = 5.0;
  var DASH_RECHARGE = 3.5;
  var GATE_MAX_GAP = 11; // seconds of travel without a gate before one is forced
  // GATE_W (declared near TUTORIAL) sizes dash gate pits; the numbers stay in
  // "seconds of speed" so the rule holds at every level speed.
  function gatePitWidth() {
    return Math.round(speed * GATE_W);
  }
  function dashRangePx() {
    return DASH_DUR * DASH_MULT * speed;
  }
  // No death in solo play: a hit throws the hero back instead.
  var KNOCKBACK_PX = 480; // base throw-back distance on a hit
  var KNOCKBACK_SPEED = 900; // px/s the world rushes back during a throw
  var knockbackLeft = 0; // px still to be thrown back
  // Tutorial run state.
  var tutorialActive = false; // true while the tutorial course runs
  var tutorialComplete = false; // won overlay after finishing the tutorial
  var tutorialStep = -1; // index of the current tutorial beat
  var tutorialDoneFlags = []; // one flag per beat: move performed
  var tutorialStepPop = 0; // prompt pop animation
  var tutorialJumping = false; // a grounded jump is in flight (hold watch)
  var tutorialJumpHeldFor = 0; // seconds the jump has been held

  // Jump feel: snappier fall, a beat of hang at the apex, short hops on tap.
  var JUMP_GRAV_UP = 1.0; // gravity multiplier while rising (snappy, no float)
  var JUMP_GRAV_DOWN = 1.55; // gravity multiplier while falling (fast landing)
  var JUMP_APEX_GRAV = 0.5; // gravity multiplier inside the apex band
  var JUMP_APEX_BAND = 90; // |vy| below this counts as "at the peak"
  var JUMP_CUT = 0.6; // upward velocity kept when the button is released early
  var JUMP_COYOTE = 0.1; // seconds a jump still works after leaving a ledge
  var JUMP_BUFFER_TIME = 0.1; // seconds a jump press stays armed before landing
  var jumpBuffer = 0; // seconds left on a buffered jump
  var lastFallVy = 0; // fall speed at the last landing, for juice scaling
  // Unicorn Glide perk: holding jump while falling slows the fall (215 px/s)
  // for at most GLIDE_TIME seconds per ground jump. The cap keeps a glide from
  // turning a jump into a crossing of the dash gates.
  var GLIDE_TIME = 0.3;
  var lostByTime = false; // the last run ended on the clock, not a hit
  // Wild mechanics: grenades, walls, bombs, slide bars, gravity portals, water,
  // wings and friends. Windows are in "seconds of speed" where noted so they
  // scale with every level speed and in endless.
  var GRENADE_MAX = 2; // starting grenade charges
  var GRENADE_RECHARGE = 2.4; // seconds per grenade charge
  var GRENADE_RANGE = 3.4; // targets further than this many seconds of speed are ignored
  var GRENADE_BLAST = 168; // blast radius in world px
  var grenadeCharges = 2;
  var grenadeMax = 2;
  var grenadeRecharge = 0;
  var grenades = []; // live thrown grenades
  var explosions = []; // blast rings for drawing
  var BOMB_TRIGGER = 0.6; // a bomb arms when the hero is this many seconds of speed away
  var BOMB_FUSE = 0.72; // seconds from armed to blast
  var BOMB_BLAST = 168; // blast radius px
  var slideInput = false; // player holds slide (key or touch)
  var gravityDir = 1; // 1 = feet on the floor, -1 = feet on the ceiling
  var CEIL_Y = 140; // ceiling line (the floor when gravity is flipped)
  var WATER_SURFACE = 176; // how far below GY the water surface sits
  var SWIM_GRAV = 0.18; // gravity scale while swimming
  var SWIM_STROKE = 520; // swim stroke speed
  var SWIM_TOP_PAD = 20; // hero cannot rise closer than this to the surface
  var WING_TIME = 3.2; // seconds of flight from a wing pickup
  var CRUMBLE_TIME = 0.38; // seconds a crumble deck holds after you land on it
  var FEATHER_GLIDE = 2.0; // seconds of glide added by a feather pickup
  var buddy = { magnet: 0, bomber: 0, bomberTick: 0 };
  var bubble = 0; // 1 while a friend bubble absorbs the next hit
  var lastBombDist = -1e9; // spawn dist of the last bomb or gate pattern
  var prevChunkGapPx = 0; // clear gap the previous chunk left before the next one
  var shotMode = false; // ?shot=<scene> visual QA freeze-frame
  // Lightweight counters (reset every run) for tests and balancing.
  var stats = {
    grenades: 0,
    wallsBlasted: 0,
    bombsBlasted: 0,
    enemiesBlasted: 0,
    slideFrames: 0,
    swimFrames: 0,
    flightFrames: 0,
    flippedFrames: 0,
    crumbles: 0,
    patterns: {},
  };
  function resetStats() {
    stats.grenades = 0;
    stats.wallsBlasted = 0;
    stats.bombsBlasted = 0;
    stats.enemiesBlasted = 0;
    stats.slideFrames = 0;
    stats.swimFrames = 0;
    stats.flightFrames = 0;
    stats.flippedFrames = 0;
    stats.crumbles = 0;
    stats.patterns = {};
  }
  var raceActive = false; // true during an online race run
  var endlessRace = false; // true during a multiplayer endless race run
  var raceTrack = 0; // race distance in world pixels
  // Solo levels run over the same fixed-length course as a race (the distance
  // a clean runner covers in lv.duration seconds). The portal stands at the
  // end of that course and the clock is a real time limit: reaching the
  // portal wins the level, running out of time before it loses (retry).
  var trackLen = 0;
  var SOLO_TIME_SLACK = 2; // extra seconds on the clock over a clean run
  var FINISH_CLEAR_PX = 360; // last stretch of the course kept free of hazards
  var raceSeed = 0; // shared deterministic course seed
  var raceRngState = 0;
  var raceStun = 0; // seconds the course is frozen after a bump
  var raceLocalFinished = false;
  var raceFinishTime = 0;
  var raceWipeouts = 0;
  var finishFxTimer = 0;
  var finishFxTotal = 1.65;
  var finishFxMode = "";
  var finishFxSpark = 0;
  var finishFxCount = 0;
  var gateShown = false; // the finish gate has opened on this run
  var gateRemaining = 0; // px of ground still to travel past it
  var racePanelOpen = false;
  var racePanelView = "menu";
  var raceUI = null;
  var raceGhosts = {};
  var raceNet = {
    ws: null,
    open: false,
    connecting: null,
    playerId: null,
    room: null,
    roster: [],
    snapshot: [],
    results: null,
    pending: null,
    startFired: false,
    error: "",
    notice: "",
    lastSend: 0,
    offset: 0,
    offsetSet: false,
    countdownTimer: null,
    connectSeq: 0,
  };
  var shake = 0; // screen shake amount (seconds remaining)
  var flash = 0; // soft collect/hurt screen flash
  var flashCol = "#ffd66b";
  var hurtFx = 0; // hit feedback timer: red edge pulse, burst, pain face
  var HURT_FX_MAX = 0.62;
  var hitFxSeq = 0;
  var lastHitKind = "";
  var painSfxCount = 0;
  var hudTimerUrgent = false;
  var hudShake = 0;
  var zoomPulse = 0;
  var slowmo = 0;
  var combo = 0;
  var comboTimer = 0;
  var scorePop = 0;
  var beatFlash = 0;
  var hudPulse = 0;
  var cameraRoll = 0;
  var ambientTick = 0;
  var eventFlash = 0;
  var paused = false;
  var muted = false;
  var restartGuard = 0;
  var speed = R.speedStart;
  var dist = 0; // total scroll distance, for parallax and spawning
  var nextChunkDist = 0;
  var gapCount = 0;
  var lastPattern = "";
  var recentPatterns = [];
  var lastGateDist = -1e9; // spawn dist of the last dash gate pattern
  var bannerText = "";
  var bannerSub = "";
  var bannerTimer = 0;
  var bannerElapsed = 0;
  var overlayEnter = 0;
  var overlayKey = "";
  var shownScore = 0;
  var heartJiggle = 0;
  var sectionIdx = 0;
  var lastTime = 0;
  var fps = 0;
  var fpsAccum = 0;
  // Adaptive quality: slow machines drop canvas pixel scale and decorative
  // effects so the game stays responsive on weak laptops.
  var renderQ = 1; // canvas pixel scale multiplier (1, 0.8 or 0.65)
  var lowFx = false; // skip heavy decorative layers when true
  var baseDpr = 1;
  var lastCssW = 1280;
  var lastCssH = 720;
  var slowWindows = 0;
  var fastWindows = 0;
  try {
    var hwCores = navigator.hardwareConcurrency || 8;
    var hwMem = navigator.deviceMemory || 8;
    if (hwCores <= 4 || hwMem <= 4) {
      renderQ = 0.8;
      lowFx = true;
    }
  } catch (e) {
    /* ignore */
  }
  var fpsFrames = 0;
  var guardian = { active: false, flee: 0, fx: 0, fy: 0, name: "Parde" };
  var lastHazard = null;
  var flyNamed = 0;
  var FLY_NAMES = [
    "Parde",
    "Parviz",
    "Pardis",
    "Parisa",
    "Parsa",
    "Paria",
    "Pouya",
    "Pantea",
    "Parastoo",
    "Peyman",
  ];

  var hero = {
    x: 280,
    y: 0,
    vy: 0,
    grounded: true,
    jumpsUsed: 0,
    rot: 0,
    support: null,
    coyote: 0,
    sx: 1,
    sy: 1,
    flip: 0,
    runPuff: 0,
    trailTick: 0,
    gliding: false,
    glideTick: 0,
    glideLeft: 0, // seconds of slow fall left from the last ground jump
    slide: 0, // 0..1 eased squash for the slide pose
    sliding: false,
    swim: false,
    flight: 0, // seconds of wing flight left
    wingTick: 0,
    swimStroke: 0, // seconds until the next swim stroke
  };
  var jumpHeld = false;
  var obstacles = []; // blocks and pencil spikes
  var pickups = []; // themed treats, pineapples, fly friends
  var trailFlies = []; // collected fly friends that follow Pandacorn
  var props = []; // non-colliding paper flowers, lollipops and signs
  var trail = []; // rainbow ribbon behind Pandacorn
  var particles = [];
  var floaters = [];
  var PAL = LEVELS[0].palette;

  var keys = Object.create(null);

  /* 4. ASSET LOADING + FALLBACKS */
  var images = {
    hero: null,
    pickup: null,
    fly: null,
    pineapple: null,
    block: null,
    background: null,
    slice: null,
    wand: null,
    star: null,
    die: null,
    sax: null,
  };
  var loading = {
    hero: false,
    pickup: false,
    fly: false,
    pineapple: false,
    block: false,
    background: false,
    slice: false,
    wand: false,
    star: false,
    die: false,
    sax: false,
  };
  var bgPattern = null;
  var assetsReady = 0;

  function loadImage(key, url) {
    if (!url) return;
    var img = new Image();
    loading[key] = true;
    img.onload = function () {
      images[key] = img;
      loading[key] = false;
      assetsReady++;
      if (key === "background") buildBackground();
      imageSettled();
    };
    img.onerror = function () {
      loading[key] = false;
      assetsReady++;
      imageSettled();
    };
    img.src = url;
  }

  function buildBackground() {
    bgPattern = null;
    if (!images.background) return;
    if (SLOTS.background && SLOTS.background.tile) {
      var tile = document.createElement("canvas");
      tile.width = images.background.naturalWidth || 512;
      tile.height = images.background.naturalHeight || 512;
      var tctx = tile.getContext("2d");
      tctx.drawImage(images.background, 0, 0, tile.width, tile.height);
      bgPattern = ctx.createPattern(tile, "repeat");
    }
  }

  /* 5. AUDIO — WebAudio bleeps and a looping chiptune, created on first gesture */
  var audio = null;
  var music = {
    master: null,
    timer: null,
    playing: false,
    nextTime: 0,
    step: 0,
    scene: null,
    noise: null,
  };
  var MUSIC_VOLUME = 0.6;
  function ensureAudio() {
    if (audio) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio = new AC();
      if (audio.state === "suspended") {
        var p = audio.resume();
        if (p && p.catch) p.catch(function () {});
      }
      music.master = audio.createGain();
      music.master.gain.value = 0.0001;
      music.master.connect(audio.destination);
    } catch (e) {
      audio = null;
    }
  }
  function noiseBurst(dur, vol, freq, q, delay) {
    if (!audio || muted) return;
    try {
      var t0 = audio.currentTime + (delay || 0);
      var src = audio.createBufferSource();
      src.buffer = getNoise();
      var filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq || 800, t0);
      filter.Q.value = q || 0.9;
      var gain = audio.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audio.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.03);
    } catch (e) {
      /* never throw */
    }
  }
  function tone(freq, dur, type, vol, slide, delay) {
    if (!audio || muted) return;
    try {
      var t0 = audio.currentTime + (delay || 0);
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(freq, t0);
      if (slide)
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(30, slide),
          t0 + dur,
        );
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) {
      /* never throw */
    }
  }
  var sfx = {
    jump: function () {
      // Snappy upward whoosh: a fast low-to-high sweep.
      tone(380, 0.09, "triangle", 0.055, 1080);
      tone(520, 0.06, "sine", 0.03, 1420, 0.02);
    },
    djump: function () {
      tone(740, 0.14, "triangle", 0.06, 1280);
    },
    sushi: function () {
      tone(1040, 0.07, "sine", 0.07, 1400);
    },
    fly: function () {
      tone(1250, 0.06, "sine", 0.05, 1520);
      tone(1560, 0.09, "sine", 0.04, 1750, 0.07);
    },
    pineapple: function () {
      tone(660, 0.09, "triangle", 0.06);
      tone(880, 0.09, "triangle", 0.06, null, 0.08);
      tone(1180, 0.16, "triangle", 0.06, 1480, 0.16);
    },
    pad: function () {
      tone(300, 0.1, "square", 0.05, 900);
      tone(900, 0.14, "sine", 0.05, 1400, 0.06);
    },
    star: function () {
      tone(1320, 0.1, "sine", 0.06);
      tone(1760, 0.12, "sine", 0.055, null, 0.08);
      tone(2100, 0.22, "sine", 0.05, null, 0.16);
    },
    sax: function () {
      tone(392, 0.12, "sawtooth", 0.035, 466);
      tone(523, 0.1, "sawtooth", 0.035, 0, 0.09);
      tone(659, 0.18, "sawtooth", 0.03, 784, 0.17);
    },
    pain: function () {
      // Comic "ow-ow!" yelp: a rising chirp that drops into a groan, a gritty
      // noise puff and a low thump so a hit is unmistakable by ear.
      painSfxCount++;
      tone(760, 0.09, "sawtooth", 0.065, 520);
      tone(540, 0.16, "triangle", 0.08, 300, 0.07);
      tone(360, 0.26, "sawtooth", 0.055, 150, 0.17);
      noiseBurst(0.16, 0.085, 900, 0.7);
      tone(120, 0.16, "square", 0.045, 62, 0.01);
    },
    hurt: function () {
      sfx.pain();
    },
    win: function () {
      tone(660, 0.12, "sine", 0.07);
      tone(880, 0.12, "sine", 0.07, null, 0.11);
      tone(1180, 0.24, "sine", 0.07, null, 0.22);
    },
    lose: function () {
      tone(300, 0.3, "sawtooth", 0.08, 90);
    },
    dash: function () {
      tone(880, 0.09, "sine", 0.05, 1650);
      tone(1320, 0.12, "sine", 0.04, 1900, 0.05);
    },
    dashReady: function () {
      tone(1200, 0.06, "sine", 0.03, 1400);
    },
    grenade: function () {
      tone(300, 0.08, "triangle", 0.05, 520);
    },
    boom: function () {
      tone(140, 0.32, "sawtooth", 0.11, 42);
      tone(420, 0.12, "triangle", 0.06, 90, 0.01);
      tone(70, 0.38, "square", 0.05, 40, 0.02);
    },
    bubble: function () {
      tone(900, 0.1, "sine", 0.05, 1500);
      tone(1500, 0.08, "sine", 0.04, 1100, 0.08);
    },
    splash: function () {
      tone(520, 0.08, "sine", 0.04, 180);
      tone(260, 0.14, "triangle", 0.04, 120, 0.04);
    },
    crumble: function () {
      tone(190, 0.16, "square", 0.05, 80);
      tone(120, 0.22, "triangle", 0.05, 55, 0.06);
    },
    landSoft: function () {
      tone(180, 0.07, "sine", 0.05, 90);
    },
    landHard: function () {
      tone(140, 0.1, "sine", 0.08, 70);
      tone(320, 0.05, "triangle", 0.05, 0, 0.02);
    },
  };

  /* 5b. MUSIC — two tracks. Gameplay runs a bouncy 8-bar chiptune in C over
   * C - Am - F - G, and its tempo rises with the run. Menus run a separate
   * slow loop in F, so the title, the design panel and the race lobby never
   * sound like the middle of a run. */
  function setMusicGain(v) {
    if (!audio || !music.master) return;
    try {
      music.master.gain.setTargetAtTime(v, audio.currentTime, 0.03);
    } catch (e) {
      music.master.gain.value = v;
    }
  }
  function mtof(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }
  function musicNote(freq, t, dur, type, vol, pan) {
    try {
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      var out = gain;
      if (pan && audio.createStereoPanner) {
        var panner = audio.createStereoPanner();
        panner.pan.value = pan;
        gain.connect(panner);
        out = panner;
      }
      out.connect(music.master);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    } catch (e) {
      /* never throw */
    }
  }
  function getNoise() {
    if (music.noise) return music.noise;
    var len = Math.floor(audio.sampleRate * 0.4);
    var buf = audio.createBuffer(1, len, audio.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    music.noise = buf;
    return buf;
  }
  function musicNoise(t, dur, vol, type, freq, q) {
    try {
      var src = audio.createBufferSource();
      src.buffer = getNoise();
      var filter = audio.createBiquadFilter();
      filter.type = type || "highpass";
      filter.frequency.setValueAtTime(freq || 6000, t);
      if (q) filter.Q.setValueAtTime(q, t);
      var gain = audio.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(music.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    } catch (e) {
      /* never throw */
    }
  }
  function musicKick(t, vol) {
    try {
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(44, t + 0.12);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain);
      gain.connect(music.master);
      osc.start(t);
      osc.stop(t + 0.18);
    } catch (e) {
      /* never throw */
    }
  }
  function musicSaxNote(freq, t, dur, vol, pan) {
    try {
      var osc = audio.createOscillator();
      var osc2 = audio.createOscillator();
      var filter = audio.createBiquadFilter();
      var gain = audio.createGain();
      osc.type = "sawtooth";
      osc2.type = "square";
      osc.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq, t);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1500, t);
      filter.frequency.linearRampToValueAtTime(2300, t + 0.05);
      filter.frequency.linearRampToValueAtTime(1200, t + dur);
      filter.Q.value = 2.2;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.035);
      gain.gain.setValueAtTime(vol * 0.85, t + dur * 0.7);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      // Gentle wobble for a brassy reed feel.
      var lfo = audio.createOscillator();
      var lfoGain = audio.createGain();
      lfo.frequency.setValueAtTime(5.6, t);
      lfoGain.gain.setValueAtTime(freq * 0.012, t);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfoGain.connect(osc2.frequency);
      var mix2 = audio.createGain();
      mix2.gain.value = 0.35;
      osc.connect(filter);
      osc2.connect(mix2);
      mix2.connect(filter);
      filter.connect(gain);
      var out = gain;
      if (pan && audio.createStereoPanner) {
        var panner = audio.createStereoPanner();
        panner.pan.value = pan;
        gain.connect(panner);
        out = panner;
      }
      out.connect(music.master);
      osc.start(t);
      osc2.start(t);
      lfo.start(t);
      osc.stop(t + dur + 0.04);
      osc2.stop(t + dur + 0.04);
      lfo.stop(t + dur + 0.04);
    } catch (e) {
      /* never throw */
    }
  }
  var MUSIC_ROOTS = [48, 45, 41, 43, 48, 45, 41, 43];
  var MUSIC_CHORDS = [
    [60, 64, 67, 72],
    [57, 60, 64, 69],
    [53, 57, 60, 65],
    [55, 59, 62, 67],
    [60, 64, 67, 72],
    [57, 60, 64, 69],
    [53, 57, 60, 65],
    [55, 59, 62, 67],
  ];
  var MUSIC_ARP = [0, 1, 2, 3, 2, 1, 2, 3];
  var MUSIC_MELODY = [
    [76, 79, 81, 79, 76, 74, 72, 74],
    [76, 81, 84, 81, 79, 76, 72, 76],
    [77, 81, 84, 81, 79, 77, 81, 79],
    [79, 83, 86, 83, 81, 79, 74, 79],
    [76, 79, 84, 81, 79, 76, 74, 79],
    [76, 81, 84, 88, 86, 84, 81, 76],
    [77, 81, 84, 86, 84, 81, 79, 81],
    [74, 79, 83, 86, 88, 86, 83, 79],
  ];

  /* The menu track: 84 BPM in F, half-note bass, a warm pad and rests in the
   * melody. It shares the scheduler with gameplay but none of the material. */
  var MENU_TEMPO = 84;
  var MENU_ROOTS = [41, 45, 46, 48, 50, 46, 41, 48];
  var MENU_CHORDS = [
    [65, 69, 72, 76], // Fmaj7
    [57, 60, 64, 67], // Am7
    [58, 62, 65, 69], // Bbmaj7
    [60, 64, 67, 74], // Cadd9
    [62, 65, 69, 72], // Dm7
    [58, 62, 65, 69], // Bbmaj7
    [65, 69, 72, 76], // Fmaj7
    [60, 64, 67, 74], // Cadd9
  ];
  var MENU_MELODY = [
    [null, 76, null, 81, null, 79, null, null],
    [null, 84, null, 81, null, 76, null, null],
    [null, 77, null, 81, null, 84, null, 79],
    [null, 76, null, 79, null, 74, null, null],
    [null, 74, null, 77, null, 81, null, null],
    [null, 77, null, 81, null, 84, null, 86],
    [null, 84, null, 81, null, 79, null, 76],
    [null, 74, null, 79, null, 84, null, null],
  ];
  function musicPadNote(freq, t, dur, vol) {
    try {
      var osc = audio.createOscillator();
      var osc2 = audio.createOscillator();
      var filter = audio.createBiquadFilter();
      var gain = audio.createGain();
      osc.type = "triangle";
      osc2.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq, t);
      osc2.detune.setValueAtTime(9, t);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, t);
      filter.Q.value = 0.6;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.35);
      gain.gain.setValueAtTime(vol, t + dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(music.master);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + dur + 0.05);
      osc2.stop(t + dur + 0.05);
    } catch (e) {
      /* never throw */
    }
  }
  function scheduleMenuStep(step, t, stepDur) {
    var bar = Math.floor(step / 16) % 8;
    var s = step % 16;
    var chord = MENU_CHORDS[bar];
    var barDur = stepDur * 16;
    var ci;
    // Pad: the whole chord, swelling under the bar.
    if (s === 0) {
      for (ci = 0; ci < chord.length; ci++)
        musicPadNote(mtof(chord[ci]), t, barDur * 0.98, 0.014);
    }
    // Bass: one long root per bar, a fifth lifting late in the bar.
    if (s === 0)
      musicNote(mtof(MENU_ROOTS[bar]), t, stepDur * 11, "triangle", 0.075, 0);
    if (s === 12)
      musicNote(mtof(MENU_ROOTS[bar] + 7), t, stepDur * 3, "triangle", 0.05, 0);
    // Soft arpeggio, wider than the pad.
    if (s % 4 === 2)
      musicNote(
        mtof(chord[(s / 2) % chord.length]),
        t,
        0.32,
        "sine",
        0.018,
        -0.22,
      );
    // Melody: sparse, with real rests, and a bell an octave above.
    if (s % 2 === 0) {
      var lm = MENU_MELODY[bar][s / 2];
      if (lm) {
        var useLead =
          cust.musicLead && cust.musicLead !== "auto" ? cust.musicLead : "sine";
        if (useLead === "sax") {
          musicSaxNote(mtof(lm), t, 0.42, 0.026, 0.16);
        } else {
          var leadVol = 0.05;
          if (useLead === "square") leadVol = 0.032;
          else if (useLead === "triangle") leadVol = 0.045;
          musicNote(mtof(lm), t, 0.5, useLead, leadVol, 0.16);
        }
        musicNote(mtof(lm + 12), t + 0.02, 0.6, "sine", 0.011, -0.1);
      }
    }
    // One soft kick per bar, a shaker on the offbeat, a woodblock tick.
    if (s === 0) musicKick(t, 0.07);
    if (s % 4 === 2) musicNoise(t, 0.05, 0.014, "bandpass", 5200, 0.8);
    if (s === 6) musicNoise(t, 0.03, 0.024, "bandpass", 2400, 3);
  }
  function scheduleMusicStep(step, t) {
    var cfg = currentLevel().music;
    var tr = cfg.trans;
    var li = phase === "playing" ? levelIdx : designOpen ? pickedLevel : 0;
    var bar = Math.floor(step / 16) % 8;
    var s = step % 16;
    var root = MUSIC_ROOTS[bar] + tr;
    var chord = [];
    for (var ci = 0; ci < MUSIC_CHORDS[bar].length; ci++)
      chord.push(MUSIC_CHORDS[bar][ci] + tr);

    // Bass: bouncy eighth notes with a fifth lift.
    if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) {
      var bm = root + (s === 11 ? 7 : s === 14 ? 12 : 0);
      musicNote(mtof(bm), t, 0.16, "triangle", 0.09, 0);
    }
    // Plucked arpeggio, soft on the left.
    if (s % 2 === 0) {
      var idx = s / 2;
      var toneMidi = chord[MUSIC_ARP[idx] % chord.length];
      musicNote(mtof(toneMidi), t, 0.12, cfg.arp, cfg.arpVol, -0.25);
    }
    // Lead melody, a little right of centre.
    if (s % 2 === 0) {
      var lm = MUSIC_MELODY[bar][s / 2] + tr;
      var useLead =
        cust.musicLead && cust.musicLead !== "auto" ? cust.musicLead : cfg.lead;
      if (useLead === "sax") {
        musicSaxNote(mtof(lm), t, 0.21, cfg.leadVol, 0.14);
      } else {
        var leadVol = cfg.leadVol;
        if (useLead === "square") leadVol *= 0.72;
        else if (useLead === "triangle" && cfg.lead === "sax") leadVol *= 0.8;
        musicNote(mtof(lm), t, 0.17, useLead, leadVol, 0.18);
      }
    }
    // Drums pick up as the levels climb.
    if (s === 0 || s === 8 || s === 11) musicKick(t, s === 8 ? 0.14 : 0.11);
    if (s === 4 || s === 12) musicNoise(t, 0.09, 0.045, "bandpass", 1900, 0.9);
    if (s % 2 === 0) {
      musicNoise(t, 0.03, s % 4 === 2 ? 0.03 : 0.018, "highpass", 7600, 0);
    } else if (li >= 3) {
      musicNoise(t, 0.02, 0.012, "highpass", 8200, 0);
    }
    if (li >= 4 && s === 14) musicKick(t, 0.07);
  }
  function musicScene() {
    return phase === "playing" ? "game" : "menu";
  }
  function musicTick() {
    if (!audio || !music.master) return;
    var now = audio.currentTime;
    var active =
      music.playing &&
      !paused &&
      !muted &&
      (phase === "playing" || phase === "title" || designOpen);
    setMusicGain(
      active ? MUSIC_VOLUME * clamp(num(cust.musicVol, 0.8), 0, 1) : 0.0001,
    );
    if (!active) {
      music.nextTime = now + 0.06;
      return;
    }
    if (audio.state !== "running") {
      music.nextTime = now + 0.06;
      return;
    }
    if (music.nextTime < now) music.nextTime = now + 0.05;
    var scene = musicScene();
    if (scene !== music.scene) {
      // A track change restarts its loop so the first bar lands cleanly.
      music.scene = scene;
      music.step = 0;
      music.nextTime = now + 0.06;
    }
    var tempoScale = clamp(num(cust.musicTempo, 1), 0.7, 1.4);
    var tempo;
    if (scene === "menu") {
      tempo = MENU_TEMPO * tempoScale;
    } else {
      var mcfg = currentLevel().music;
      tempo =
        lerp(mcfg.tempoStart, mcfg.tempoEnd, currentProgress()) * tempoScale;
    }
    var stepDur = 60 / tempo / 4;
    while (music.nextTime < now + 0.14) {
      if (scene === "menu")
        scheduleMenuStep(music.step, music.nextTime, stepDur);
      else scheduleMusicStep(music.step, music.nextTime);
      music.nextTime += stepDur;
      music.step = (music.step + 1) % 128;
    }
  }
  function musicStart() {
    ensureAudio();
    if (!audio) return;
    music.playing = true;
    music.step = 0;
    music.scene = null;
    music.nextTime = audio.currentTime + 0.09;
    if (!music.timer) music.timer = setInterval(musicTick, 30);
  }
  function musicStop() {
    music.playing = false;
    if (music.timer) {
      clearInterval(music.timer);
      music.timer = null;
    }
    setMusicGain(0.0001);
  }

  /* 6. INPUT */
  function pressJump() {
    jumpHeld = true;
    tryJump();
  }
  function releaseJump() {
    jumpHeld = false;
    // Variable jump height: releasing early cuts the upward velocity so a
    // tap is a short hop and a full hold is a full leap. Works in either
    // gravity direction; wings, swimming and dashes have their own physics.
    if (
      !hero.grounded &&
      hero.vy * gravityDir < 0 &&
      dashTimer <= 0 &&
      hero.flight <= 0 &&
      !hero.swim
    ) {
      hero.vy *= JUMP_CUT;
    }
  }
  function tryJump() {
    if (phase !== "playing" || paused) return;
    if (knockbackLeft > 0) return; // no jumping while being thrown back
    if (hero.swim) {
      // Swimming: every press is a stroke away from the floor's gravity.
      if (hero.swimStroke > 0) return;
      hero.swimStroke = 0.14;
      hero.vy = -SWIM_STROKE * gravityDir;
      hero.grounded = false;
      hero.support = null;
      hero.coyote = 0;
      hero.jumpsUsed = 2;
      hero.flip = 0;
      hero.rot = 0;
      hero.sx = 0.86;
      hero.sy = 1.16;
      var jfS = juiceFactor();
      addRing(hero.x, hero.y, "#bfe6ff", 6, 60 + jfS * 6, 0.3, 4);
      addParticles(hero.x, hero.y + 10, "#ffffff", 6, { speed: 150 });
      sfx.jump();
      return;
    }
    if (hero.flight > 0) {
      // Wings: a press lifts off the ground at once; holding climbs.
      if (hero.grounded || hero.coyote > 0) {
        hero.grounded = false;
        hero.support = null;
        hero.coyote = 0;
        hero.vy = -390 * gravityDir;
        puff(hero.x, hero.y + R.heroHalfHeight * gravityDir, "#ffffff", 8);
        addRing(hero.x, hero.y, "#ffe9a8", 8, 72, 0.32, 5);
        sfx.jump();
      } else if (hero.vy * gravityDir > -250) {
        hero.vy = -250 * gravityDir;
      }
      return;
    }
    var gd = gravityDir;
    var floorSide = R.heroHalfHeight * gd; // hero floor-side surface offset
    if (hero.grounded || hero.coyote > 0) {
      hero.vy = -R.jumpVelocity * gd;
      hero.grounded = false;
      hero.support = null;
      hero.jumpsUsed = 1;
      hero.coyote = 0;
      jumpBuffer = 0;
      hero.rot = 0;
      hero.flip = 0;
      hero.glideLeft = glideSeconds();
      hero.sx = 0.84;
      hero.sy = 1.18;
      tutorialJumping = tutorialActive;
      tutorialJumpHeldFor = 0;
      tutorialNoteAction("jump");
      var jf = juiceFactor();
      puff(
        hero.x,
        hero.y + floorSide + 4 * gd,
        "#ffffff",
        Math.round(8 + jf * 2),
      );
      addRing(
        hero.x,
        hero.y + floorSide,
        css(PAL.accent),
        8,
        56 + jf * 8,
        0.3,
        4,
      );
      addParticles(
        hero.x,
        hero.y + 8 * gd,
        css(PAL.accent),
        Math.round(4 + jf),
        { shape: "star", rMin: 4, rMax: 7, speed: 160 },
      );
      zoomPulse = Math.max(zoomPulse, 0.004 + jf * 0.002);
      cameraRoll = (Math.random() - 0.5) * 0.004;
      sfx.jump();
    } else if (hero.jumpsUsed < 2) {
      hero.vy =
        Math.max(-1180, Math.min(hero.vy * gd, 0) - R.doubleJumpVelocity) * gd;
      hero.jumpsUsed = 2;
      hero.flip = 0.44;
      hero.rot = 0;
      hero.sx = 1.16;
      hero.sy = 0.84;
      // A rainbow star burst around the flip, bigger at higher levels.
      var jf2 = juiceFactor();
      burstStars(hero.x, hero.y + 6, Math.round(16 + jf2 * 4));
      addParticles(hero.x, hero.y + 10, "#ffffff", Math.round(9 + jf2 * 3));
      addParticles(
        hero.x,
        hero.y + 10,
        css(PAL.accent),
        Math.round(6 + jf2 * 2),
        { speed: 240 },
      );
      addRing(hero.x, hero.y, "#ffffff", 10, 90 + jf2 * 10, 0.38, 5);
      addRing(hero.x, hero.y, css(PAL.accent), 4, 60 + jf2 * 8, 0.3, 4);
      zoomPulse = Math.max(zoomPulse, 0.007 + jf2 * 0.002);
      cameraRoll = 0.012;
      tutorialNoteAction("flip");
      sfx.djump();
    } else {
      // No jumps left and still airborne: arm a buffered jump so a press just
      // before landing fires the instant the hero touches down.
      jumpBuffer = JUMP_BUFFER_TIME;
    }
  }

  // Dash visuals and feel, shared by the player's dash and the free
  // victory dash that carries the hero into the gate at time-out.
  function dashBurst() {
    hero.sx = 1.5;
    hero.sy = 0.72;
    cameraRoll = -0.02;
    zoomPulse = Math.max(zoomPulse, 0.03);
    slowmo = Math.max(slowmo, 0.08);
    addRing(hero.x, hero.y, "#9fe8ff", 10, 150, 0.32, 6);
    addRing(hero.x, hero.y, "#ffffff", 6, 240, 0.26, 4);
    addParticles(hero.x, hero.y, "#9fe8ff", 22, { speed: 420, shape: "spark" });
    // Kickoff streaks shooting left from the launch point.
    for (var k = 0; k < 10; k++) {
      dashStreaks.push({
        x: hero.x - rand(6, 70),
        y: hero.y + rand(-56, 56),
        len: rand(140, 320),
        w: rand(2.5, 6),
        life: rand(0.2, 0.34),
        age: 0,
        col: k % 3 === 0 ? "#ffffff" : "#2bb3f0",
      });
    }
    dashTrail.push({
      x: hero.x,
      y: hero.y,
      age: 0,
      life: 0.3,
      sx: 1.4,
      sy: 0.8,
    });
    if (sfx.dash) sfx.dash();
  }
  function startDashBurst() {
    dashTimer = DASH_DUR;
    invuln = Math.max(invuln, DASH_DUR + 0.12);
    dashBurst();
  }
  function tryDash() {
    if (phase !== "playing" || paused) return;
    if (window.__dashLocked) return; // test hook: jump-only runs
    if (knockbackLeft > 0) return; // no dash while being thrown back
    if (dashCharges <= 0 || dashTimer > 0) return;
    dashCharges--;
    // Keep any recharge already in progress instead of restarting it, so a
    // steady rhythm of dashes is sustainable (one refill every 3.5 s).
    if (dashRecharge <= 0) dashRecharge = dashRechargeTime();
    startDashBurst();
    tutorialNoteAction("dash");
    // Race dash is shared: the server relays it so every racer rides along.
    if (raceActive || endlessRace) raceSend({ type: "dash" });
  }
  function racePeerDash() {
    // A racer dashed. Ride the same burst without spending a charge, and
    // clear stun/knockback so the whole field really moves together.
    if (phase !== "playing" || paused) return;
    if (!(raceActive || endlessRace) || raceLocalFinished) return;
    if (dashTimer > 0) return;
    raceStun = 0;
    knockbackLeft = 0;
    startDashBurst();
  }
  function dashPuff() {
    // Streak particles while the dash runs.
    particles.push({
      x: hero.x - rand(10, 40),
      y: hero.y + rand(-30, 30),
      vx: rand(-900, -500),
      vy: rand(-40, 40),
      life: rand(0.18, 0.3),
      age: 0,
      color: Math.random() < 0.5 ? "#9fe8ff" : "#ffffff",
      r: rand(2.5, 5),
      shape: "spark",
      rot: 0,
      spin: 0,
      grav: 0,
    });
  }
  function dashChargeFx() {
    // A soft chime when a dash refills.
    addRing(hero.x, hero.y, "#9fe8ff", 4, 40, 0.24, 3);
    if (sfx.dashReady) sfx.dashReady();
  }

  function landFeel(fallVy) {
    // Landing feel scales with how hard the hero hit the ground: squash,
    // a camera dip, dust and a thud all grow with fall speed.
    lastFallVy = fallVy;
    var impact = clamp(fallVy / 1400, 0.15, 1);
    hero.sx = 1 + 0.3 * impact;
    hero.sy = 1 - 0.26 * impact;
    zoomPulse = Math.max(zoomPulse, 0.004 + impact * 0.007);
    cameraRoll = Math.max(cameraRoll, 0.003 + impact * 0.007);
    hudShake = Math.max(hudShake, impact * 0.14);
    if (impact > 0.55) sfx.landHard();
    else sfx.landSoft();
    // A buffered jump fires the instant the hero touches down.
    if (jumpBuffer > 0) {
      jumpBuffer = 0;
      tryJump();
    }
  }

  document.addEventListener("keydown", function (e) {
    ensureAudio();
    noteInput("keyboard");
    var lower = (e.key || "").toLowerCase();
    var tgt = e.target;
    var typing =
      tgt &&
      (tgt.tagName === "INPUT" ||
        tgt.tagName === "TEXTAREA" ||
        tgt.tagName === "SELECT" ||
        tgt.isContentEditable);
    if (finishFxTimer > 0) {
      if (lower === " " || lower === "enter" || lower === "arrowup")
        e.preventDefault();
      return;
    }
    if (designOpen) {
      if (lower === "escape") {
        e.preventDefault();
        closeDesign();
      } else if (lower === "l" && !typing) {
        cycleLanguage();
      }
      return;
    }
    if (editorOpen) {
      if (lower === "escape") {
        e.preventDefault();
        closeCreator();
      }
      return;
    }
    if (modesOpen) {
      if (lower === "escape") {
        e.preventDefault();
        closeModes();
      }
      return;
    }
    if (racePanelOpen) {
      if (lower === "escape") {
        e.preventDefault();
        if (racePanelView === "lobby") raceLeaveRoom();
        else if (racePanelView === "results") raceLeaveRoom();
        else closeRacePanel();
      }
      return;
    }
    if (raceNet.pending && !raceNet.startFired) {
      if (
        lower === " " ||
        lower === "spacebar" ||
        lower === "enter" ||
        lower === "arrowup" ||
        lower === "w"
      )
        e.preventDefault();
      return;
    }
    if (raceActive && (phase === "won" || phase === "lost")) return;
    if (e.repeat) {
      if (
        lower === " " ||
        lower === "arrowup" ||
        lower === "w" ||
        lower === "arrowdown" ||
        lower === "arrowleft" ||
        lower === "arrowright"
      )
        e.preventDefault();
      return;
    }
    if (
      lower === "arrowup" ||
      lower === "arrowdown" ||
      lower === "arrowleft" ||
      lower === "arrowright" ||
      lower === " " ||
      lower === "spacebar" ||
      lower === "tab"
    ) {
      e.preventDefault();
    }
    if (lower === "m") {
      muted = !muted;
      return;
    }
    if (lower === "f") {
      toggleGameFullscreen();
      return;
    }
    if (lower === "c" && phase === "title") {
      openDesign();
      return;
    }
    if (lower === "l" && phase === "title" && !typing) {
      cycleLanguage();
      return;
    }

    if (phase === "title") {
      if (scoresOpen) {
        if (
          lower === "escape" ||
          lower === "b" ||
          lower === " " ||
          lower === "spacebar" ||
          lower === "enter"
        ) {
          scoresOpen = false;
          sfx.sushi();
        }
        return;
      }
      if (lower === "e") {
        startEndless();
        return;
      }
      if (lower === "b") {
        openScoresBoard();
        return;
      }
      var maxPick = Math.min(LEVELS.length - 1, cleared);
      if (lower === "arrowleft" || lower === "a") {
        if (pickedLevel > 0) {
          pickedLevel--;
          sfx.sushi();
        }
        return;
      }
      if (lower === "arrowright" || lower === "d") {
        if (pickedLevel < maxPick) {
          pickedLevel++;
          sfx.sushi();
        }
        return;
      }
      // Up/down jump a whole world (six levels) for fast travel through 500.
      if (lower === "arrowup" || lower === "w") {
        if (pickedLevel < maxPick) {
          pickedLevel = Math.min(maxPick, pickedLevel + 6);
          sfx.sushi();
        }
        return;
      }
      if (lower === "arrowdown" || lower === "s") {
        if (pickedLevel > 0) {
          pickedLevel = Math.max(0, pickedLevel - 6);
          sfx.sushi();
        }
        return;
      }
      if (lower === "t") {
        startTutorial();
        return;
      }
      if (lower === "y") {
        openCreator();
        return;
      }
      if (lower === " " || lower === "spacebar" || lower === "enter") {
        startFromTitle();
      }
      return;
    }
    if (phase === "won") {
      if (restartGuard > 0) return;
      if (lower === "r") {
        if (customActive) startCustomPlay();
        else if (tutorialComplete) advanceFromWon();
        else startLevel(levelIdx);
        return;
      }
      if (lower === "escape") {
        goToTitle();
        return;
      }
      if (lower === " " || lower === "spacebar" || lower === "enter") {
        advanceFromWon();
      }
      return;
    }
    if (phase === "lost") {
      if (restartGuard > 0) return;
      if (lower === "escape") {
        goToTitle();
        return;
      }
      if (
        lower === " " ||
        lower === "spacebar" ||
        lower === "enter" ||
        lower === "r"
      ) {
        retryAfterLost();
      }
      return;
    }
    if ((lower === "p" || lower === "escape") && phase === "playing") {
      if (raceActive) return;
      if (lower === "escape" && paused) {
        goToTitle();
        return;
      }
      paused = !paused;
      return;
    }
    if (paused) {
      if (lower === "p" || lower === " " || lower === "enter") paused = false;
      return;
    }

    if (
      lower === " " ||
      lower === "spacebar" ||
      lower === "arrowup" ||
      lower === "w" ||
      lower === "enter"
    ) {
      pressJump();
      return;
    }
    if (lower === "x" || lower === "shift" || lower === "k") {
      tryDash();
      return;
    }
    if (lower === "g" || lower === "h") {
      tryGrenade();
      return;
    }
    if (lower === "s" || lower === "arrowdown") {
      slideInput = true;
    }
  });
  document.addEventListener("keyup", function (e) {
    var lower = (e.key || "").toLowerCase();
    if (
      lower === " " ||
      lower === "spacebar" ||
      lower === "arrowup" ||
      lower === "w" ||
      lower === "enter"
    ) {
      releaseJump();
    }
    if (lower === "s" || lower === "arrowdown") {
      slideInput = false;
    }
  });

  function startLevel(idx, opts) {
    ensureAudio();
    requestGameFullscreen();
    if (designOpen) closeDesign();
    customActive = false;
    tutorialActive = false;
    tutorialComplete = false;
    if (!(opts && opts.endless)) endlessActive = false;
    scoresOpen = false;
    levelIdx = clamp(Math.round(idx), 0, LEVELS.length - 1);
    var lv = LEVELS[levelIdx];
    var raceStart = !!(opts && opts.race);
    raceActive = raceStart;
    endlessRace = false;
    raceTrack = raceStart ? raceTrackLength(lv) : 0;
    trackLen = raceTrackLength(lv);
    raceStun = 0;
    raceLocalFinished = false;
    raceFinishTime = 0;
    raceWipeouts = 0;
    if (raceStart) {
      raceSeed = (Number(opts.seed) || 1) >>> 0;
      raceRngState = raceSeed;
    }
    phase = "playing";
    time = lv.duration + SOLO_TIME_SLACK;
    elapsed = 0;
    score = 0;
    levelStarsCollected = 0;
    starMark = 0;
    sectionIdx = 0;
    maxHearts = R.hearts;
    hearts = maxHearts;
    newlyUnlocked = -1;
    shield = 0;
    invuln = 0;
    dashTimer = 0;
    dashTrail.length = 0;
    dashStreaks.length = 0;
    dashMax = 2;
    dashCharges = dashMax;
    dashRecharge = 0;
    grenadeMax = GRENADE_MAX + (perkOn(6) ? 1 : 0);
    grenadeCharges = grenadeMax;
    grenadeRecharge = 0;
    grenades.length = 0;
    explosions.length = 0;
    slideInput = false;
    gravityDir = 1;
    bubble = 0;
    buddy.magnet = 0;
    buddy.bomber = 0;
    buddy.bomberTick = 0;
    knockbackLeft = 0;
    jumpBuffer = 0;
    lastFallVy = 0;
    shake = 0;
    flash = 0;
    hurtFx = 0;
    hudTimerUrgent = false;
    flashCol = "#ffd66b";
    eventFlash = 0;
    hudShake = 0;
    zoomPulse = 0;
    slowmo = 0;
    combo = 0;
    comboTimer = 0;
    scorePop = 0;
    hudPulse = 0;
    cameraRoll = 0;
    ambientTick = 0;
    paused = false;
    restartGuard = 0;
    speed = lv.speedStart;
    dist = 0;
    nextChunkDist = 320;
    gateShown = false;
    gateRemaining = 0;
    gapCount = 0;
    lastPattern = "";
    recentPatterns = [];
    lastGateDist = -1e9;
    lastBombDist = -1e9;
    prevChunkGapPx = speed;
    resetStats();
    lostByTime = false;
    bannerText = T("bannerLevel", {
      n: levelIdx + 1,
      name: levelNameOf(lv),
    });
    bannerSub = "";
    bannerTimer = 2.3;
    bannerElapsed = 0;
    shownScore = 0;
    heartJiggle = 0;
    obstacles.length = 0;
    pickups.length = 0;
    props.length = 0;
    trailFlies.length = 0;
    trail.length = 0;
    particles.length = 0;
    floaters.length = 0;
    guardian.active = perkOn(1);
    guardian.flee = 0;
    guardian.fx = 0;
    guardian.fy = 0;
    guardian.name = flyNames()[0];
    flyNamed = guardian.active ? 1 : 0;
    hero.x = 280;
    hero.y = GY - R.heroHalfHeight;
    hero.vy = 0;
    hero.grounded = true;
    hero.jumpsUsed = 0;
    hero.rot = 0;
    hero.support = null;
    hero.coyote = 0;
    hero.sx = 1;
    hero.sy = 1;
    hero.flip = 0;
    hero.runPuff = 0;
    hero.trailTick = 0;
    hero.gliding = false;
    hero.glideTick = 0;
    hero.glideLeft = 0;
    hero.slide = 0;
    hero.sliding = false;
    hero.swim = false;
    hero.flight = 0;
    hero.wingTick = 0;
    hero.swimStroke = 0;
    jumpHeld = false;
    if (perkOn(4)) shield = Math.max(shield, 5); // Encore Shield
    zoomPulse = 0.006 + Math.min(levelIdx, 5) * 0.002;
    flashCol = "#fffaf2";
    flash = 0.08;
    musicStart();
    emitPhase();
  }
  function startGame() {
    startLevel(levelIdx);
  }

  /* Tutorial run: reuses the level reset, then lays out the fixed course. */
  function startTutorial() {
    startLevel(0);
    tutorialActive = true;
    tutorialComplete = false;
    tutorialStep = -1;
    tutorialDoneFlags = [];
    tutorialStepPop = 0;
    tutorialJumping = false;
    tutorialJumpHeldFor = 0;
    levelIdx = 0;
    phase = "playing";
    time = TUTORIAL.duration;
    trackLen = TUTORIAL.duration * TUTORIAL_SPEED;
    speed = TUTORIAL.speedStart;
    dist = 0;
    gateShown = false;
    gateRemaining = 0;
    nextChunkDist = Infinity; // no random chunks
    obstacles.length = 0;
    pickups.length = 0;
    props.length = 0;
    levelStarsCollected = 0;
    starMark = 0;
    bannerText = T("tutorial");
    bannerSub = "";
    bannerTimer = 2.3;
    bannerElapsed = 0;
    spawnTutorialCourse();
    emitPhase();
  }
  function spawnTutorialCourse() {
    var i;
    for (i = 0; i < TUTORIAL.items.length; i++) {
      var it = TUTORIAL.items[i];
      var x = hero.x + it.at;
      if (it.type === "spike") {
        obstacles.push({
          type: "spike",
          pat: "tutorial",
          hint: it.hint || "",
          x: x,
          y: GY - it.h,
          w: it.w,
          h: it.h,
        });
      } else if (it.type === "block") {
        obstacles.push({
          type: "block",
          pat: "tutorial",
          hint: it.hint || "",
          x: x,
          y: GY - it.h,
          w: it.w,
          h: it.h,
        });
      } else if (it.type === "pit") {
        obstacles.push({
          type: "pit",
          pat: "tutorial",
          hint: it.hint || "",
          gate: it.gate ? 1 : 0,
          x: x,
          y: GY,
          w: it.w,
          h: 96,
        });
      } else if (it.type === "saw") {
        obstacles.push({
          type: "saw",
          pat: "tutorial",
          hint: it.hint || "",
          x: x,
          y: GY - it.above - it.r,
          w: it.r * 2,
          h: it.r * 2,
          r: it.r,
        });
      }
    }
    for (i = 0; i < TUTORIAL.props.length; i++) {
      spawnProp(hero.x + TUTORIAL.props[i]);
    }
  }
  // Called from tryJump / tryDash to tick off the current beat's move.
  function tutorialNoteAction(kind) {
    if (!tutorialActive || phase !== "playing") return;
    var step = tutorialStep;
    if (step < 0 || step >= TUTORIAL.beats.length) return;
    var beat = TUTORIAL.beats[step];
    var ok = beat.want === kind || (beat.want === "jump" && kind === "hold");
    if (!ok || tutorialDoneFlags[step]) return;
    tutorialDoneFlags[step] = true;
    tutorialStepPop = 1;
    addFloater(hero.x, hero.y - 92, T("tutNice"), "#9fe8ff");
    burstStars(hero.x, hero.y - 60, 10);
    sfx.sushi();
  }
  function updateTutorial(dt) {
    var beats = TUTORIAL.beats;
    var step = -1;
    for (var i = 0; i < beats.length; i++) {
      if (dist >= beats[i].from) step = i;
    }
    if (step !== tutorialStep) {
      tutorialStep = step;
      tutorialStepPop = 1;
    }
    if (tutorialStepPop > 0)
      tutorialStepPop = Math.max(0, tutorialStepPop - dt * 4);
    // Hold detection: a grounded jump still held after a short beat counts as
    // a held (full height) jump.
    if (tutorialJumping) {
      if (hero.grounded || !jumpHeld || dashTimer > 0) {
        tutorialJumping = false;
      } else {
        tutorialJumpHeldFor += dt;
        if (tutorialJumpHeldFor >= 0.16) {
          tutorialJumping = false;
          tutorialNoteAction("hold");
        }
      }
    }
    // The combined beat ticks off once the gauntlet has been passed.
    if (step >= 0) {
      var b = beats[step];
      if (
        b.want === "auto" &&
        dist >= TUTORIAL.duration * TUTORIAL_SPEED - 340 &&
        !tutorialDoneFlags[step]
      ) {
        tutorialDoneFlags[step] = true;
        tutorialStepPop = 1;
      }
    }
  }
  function completeTutorial() {
    tutorialActive = false;
    tutorialComplete = true;
    tutorialDone = true;
    saveProgress();
    phase = "won";
    paused = false;
    jumpHeld = false;
    restartGuard = 0.55;
    musicStop();
    celebrateWin();
    sfx.win();
    emitPhase();
  }
  // After a win screen: tutorial goes straight to Level 1, levels go to next.
  function advanceFromWon() {
    if (customActive) {
      customActive = false;
      phase = "title";
      emitPhase();
      openCreator();
      return;
    }
    if (tutorialComplete) {
      tutorialComplete = false;
      startLevel(0);
      return;
    }
    if (levelIdx < LEVELS.length - 1) startLevel(levelIdx + 1);
    else startLevel(0);
  }
  // Start the tutorial when the title is on a fresh profile, else the level.
  function startFromTitle() {
    if (titleOffersTutorial()) startTutorial();
    else startLevel(pickedLevel);
  }

  /* Endless run: reuse the level reset, then drop the finish line and clock.
   * The tier, the in-run upgrades and the hearts start fresh every run. */
  function freshEndlessUpgrades() {
    return {
      dash: 0,
      charge: 0,
      shield: 0,
      heart: 0,
      bounce: 0,
      glide: 0,
      magnet: 0,
      grenade: 0,
    };
  }
  function startEndless() {
    ensureAudio();
    endlessRace = false;
    endlessActive = true;
    startLevel(0, { endless: true });
    endlessActive = true;
    trackLen = 0;
    time = 0;
    elapsed = 0;
    endlessLevelCache = null;
    endless = {
      tier: 0,
      upgrades: freshEndlessUpgrades(),
      bag: [],
      grants: 0,
    };
    endlessLast = null;
    dashMax = dashMaxFor();
    dashCharges = dashMax;
    dashRecharge = 0;
    grenadeMax = grenadeMaxFor();
    grenadeCharges = grenadeMax;
    grenadeRecharge = 0;
    maxHearts = ENDLESS_HEARTS;
    hearts = maxHearts;
    bannerText = T("endlessRun");
    bannerSub = "";
    bannerTimer = 2.3;
    bannerElapsed = 0;
    musicStart();
    emitPhase();
  }
  function retryAfterLost() {
    if (endlessRace) return; // endless races wait for the results panel
    if (customActive) startCustomPlay();
    else if (endlessActive) startEndless();
    else startLevel(levelIdx);
  }
  // Multiplayer endless: the same run as solo endless, but everyone shares a
  // countdown and the room ranks racers by score when the runs end.
  function startMultiEndless() {
    startEndless();
    endlessRace = true;
    raceActive = false;
    raceLocalFinished = false;
    raceFinishTime = 0;
    raceStun = 0;
    raceNet.lastSend = 0;
    phase = "playing";
    emitPhase();
  }
  // Grant the next endless upgrade: a shuffled bag of upgrades still under
  // their cap, so every run mixes them in a different order.
  function grantEndlessUpgrade(tier) {
    if (!endless) return;
    var open = [];
    for (var i = 0; i < ENDLESS_UPGRADES.length; i++) {
      var u = ENDLESS_UPGRADES[i];
      if (endlessUp(u.id) < ENDLESS_CAP[u.id]) open.push(u.id);
    }
    var id = null;
    if (open.length) {
      endless.bag = endless.bag.filter(function (b) {
        return open.indexOf(b) >= 0;
      });
      if (!endless.bag.length) {
        endless.bag = open.slice();
        for (var s = endless.bag.length - 1; s > 0; s--) {
          var j = Math.floor(layoutRandom() * (s + 1));
          var tmp = endless.bag[s];
          endless.bag[s] = endless.bag[j];
          endless.bag[j] = tmp;
        }
      }
      id = endless.bag.pop();
    }
    var upName = T("upMaxed");
    var upDesc = T("upMaxedDesc");
    if (id) {
      endless.upgrades[id]++;
      var spec = null;
      for (var k = 0; k < ENDLESS_UPGRADES.length; k++) {
        if (ENDLESS_UPGRADES[k].id === id) spec = ENDLESS_UPGRADES[k];
      }
      if (spec) {
        upName = T(spec.name);
        upDesc = T(spec.desc);
      }
      applyEndlessUpgrade(id);
    } else {
      // Everything maxed: bonus points and a shield.
      score += 250;
      shield = Math.max(shield, 6);
    }
    endless.grants++;
    bannerText = T("endlessTierUp", { n: tier + 1 }) + " \u00b7 " + upName;
    bannerTimer = 2.6;
    bannerElapsed = 0;
    addFloater(
      hero.x,
      hero.y - 72,
      T("endlessTierUp", { n: tier + 1 }) + "!",
      "#ffe066",
    );
    addFloater(hero.x, hero.y - 104, upName, "#c9f1ff");
    burstStars(hero.x, hero.y - 10, 18);
    addParticles(hero.x, hero.y, css(PAL.accent), 26, { speed: 300 });
    addParticles(hero.x, hero.y, "#ffffff", 16, { speed: 240 });
    addRing(hero.x, hero.y, css(PAL.accent), 16, 200, 0.6, 10);
    addRing(hero.x, hero.y, "#ffffff", 8, 130, 0.45, 6);
    zoomPulse = Math.max(zoomPulse, 0.02);
    slowmo = Math.max(slowmo, 0.12);
    sfx.star();
    return upDesc;
  }
  function applyEndlessUpgrade(id) {
    if (id === "dash") {
      dashMax = dashMaxFor();
      dashCharges = Math.min(dashMax, dashCharges + 1);
      if (dashCharges >= dashMax) dashRecharge = 0;
    } else if (id === "heart") {
      maxHearts = Math.min(ENDLESS_HEARTS + 2, maxHearts + 1);
      hearts = Math.min(maxHearts, hearts + 1);
    } else if (id === "shield") {
      shield = Math.max(shield, 5);
    } else if (id === "charge") {
      if (dashCharges < dashMax)
        dashRecharge = Math.min(dashRecharge, dashRechargeTime());
    } else if (id === "grenade") {
      grenadeMax = grenadeMaxFor();
      grenadeCharges = Math.min(grenadeMax, grenadeCharges + 1);
      if (grenadeCharges >= grenadeMax) grenadeRecharge = 0;
    }
  }
  function endlessGameOver() {
    if (phase !== "playing" || !endlessActive) return;
    var prevBest = endlessTop.length ? endlessTop[0].score : 0;
    var run = {
      name: heroDisplayName(),
      score: Math.round(score),
      m: Math.round(dist / 10),
      t: Math.round(elapsed * 10) / 10,
      tier: endlessTierOf(elapsed) + 1,
      best: false,
      rank: 0,
    };
    if (run.score > prevBest) run.best = true;
    // A run that ends before it really started (no score, almost no ground
    // covered) stays off the board.
    if (run.score > 0 || run.m >= 25) {
      endlessTop.push({
        name: run.name,
        score: run.score,
        m: run.m,
        t: run.t,
        tier: run.tier,
      });
      sortEndlessTop();
      saveProgress();
      // Post the run to the global board; the over screen fills in the rank
      // and the world table as soon as the reply arrives.
      submitEndlessScore(run);
    }
    endlessLast = run;
    if (endlessRace) {
      // Multiplayer endless: report the score and wait for the room results.
      raceSend({
        type: "finish",
        finishTime: round(elapsed),
        score: Math.round(score),
        stars: 0,
      });
      raceLocalFinished = true;
      raceFinishTime = elapsed;
      phase = "lost";
      paused = false;
      jumpHeld = false;
      restartGuard = 0.55;
      musicStop();
      emitPhase();
      openRaceResultsPanel();
      return;
    }
    endGame(false);
  }

  function endGame(won) {
    phase = won ? "won" : "lost";
    paused = false;
    jumpHeld = false;
    restartGuard = 0.55;
    musicStop();
    if (won) {
      newlyUnlocked = -1;
      if (!customActive) {
        var nc = Math.max(cleared, levelIdx + 1);
        if (nc > cleared) {
          cleared = nc;
          for (var pi = 0; pi < PERK_AT.length; pi++) {
            if (PERK_AT[pi] === nc) newlyUnlocked = pi;
          }
        }
        if (levelStarsCollected > (bestStars[levelIdx] || 0)) {
          bestStars[levelIdx] = levelStarsCollected;
        }
        saveProgress();
      }
      celebrateWin();
      sfx.win();
    } else {
      sfx.lose();
    }
    emitPhase();
  }

  function goToTitle() {
    // Leave any online race cleanly, then land back on the title screen.
    if (raceActive || raceLocalFinished || raceNet.room) {
      if (raceNet.room) raceSend({ type: "leave" });
      raceResetClient();
      raceNet.room = null;
    }
    raceActive = false;
    endlessRace = false;
    raceLocalFinished = false;
    raceStun = 0;
    raceTrack = 0;
    racePanelOpen = false;
    designOpen = false;
    if (designUI) designUI.root.hidden = true;
    editorOpen = false;
    if (editor.ui) editor.ui.root.hidden = true;
    dashTimer = 0;
    jumpBuffer = 0;
    tutorialActive = false;
    tutorialComplete = false;
    endlessActive = false;
    customActive = false;
    scoresOpen = false;
    endlessLevelCache = null;
    finishFxTimer = 0;
    phase = "title";
    paused = false;
    jumpHeld = false;
    musicStop();
    syncDesignChrome();
    syncRaceChrome();
    syncTouchControls();
    emitPhase();
  }

  function finishGateX() {
    var remaining = raceActive ? Math.max(0, raceTrack - dist) : gateRemaining;
    return hero.x + 130 + remaining;
  }
  // The finish gate opens only once the run is nearly over. It used to be
  // drawn from the first frame, so the tutorial showed it long before its end.
  // Once it is on screen it is part of the course: it slides with the ground at
  // the ground's own speed, so a dash or a knockback moves it exactly as far as
  // that moves the track.
  // The finish is announced early: from this far out the gate is tracked,
  // approach markers + an edge beacon lead the eye in, and the arch becomes
  // visible as soon as it enters the screen.
  var FINISH_GATE_LEAD = 2600; // px of track left when the finish announces
  function finishGateVisible() {
    if (phase !== "playing" && !heroInPortal()) return false;
    return raceActive || gateShown;
  }
  // The level ends with the hero flying into the finish gate. The win screen
  // holds that moment: the gate stays open where he went through, and the
  // track is not given a second copy of him standing on it.
  function heroInPortal() {
    return phase === "won" && !raceActive;
  }
  function beginFinishSequence(mode) {
    if (finishFxTimer > 0) return;
    finishFxMode = mode;
    var dur = window.__headless ? 0 : 1.65;
    if (dur <= 0) {
      completeFinishSequence();
      return;
    }
    finishFxTimer = dur;
    finishFxTotal = dur;
    finishFxSpark = 0.04;
    finishFxCount = 0;
    paused = false;
    jumpHeld = false;
    slowmo = 0;
    flashCol = css(PAL.accent);
    flash = Math.max(flash, 0.34);
    zoomPulse = Math.max(zoomPulse, 0.055);
    cameraRoll = 0.03;
    sfx.star();
    var cx = finishGateX();
    var cy = GY - 155;
    addRing(cx, cy, css(PAL.sun), 22, 340, 0.85, 16);
    addRing(cx, cy, css(PAL.accent), 14, 270, 0.7, 12);
    addRing(cx, cy, "#ffffff", 8, 190, 0.55, 8);
    addParticles(cx, cy, css(PAL.accent), 38, { speed: 360 });
    addParticles(cx, cy, "#ffffff", 26, {
      speed: 300,
      shape: "star",
      rMin: 4,
      rMax: 9,
    });
    for (var i = 0; i < 4; i++) {
      burstStars(cx + rand(-110, 110), cy - rand(-120, 80), 14);
    }
  }
  function updateFinishFx(dt) {
    var prev = finishFxTimer;
    finishFxTimer = Math.max(0, finishFxTimer - dt);
    finishFxSpark -= dt;
    var t = 1 - finishFxTimer / finishFxTotal;
    if (finishFxSpark <= 0) {
      finishFxSpark = 0.11;
      finishFxCount++;
      var cx = finishGateX();
      var cy = GY - 165;
      var ang = finishFxCount * 1.9;
      var rad = 80 + ((finishFxCount * 37) % 170);
      var wx = cx + Math.cos(ang) * rad;
      var wy = cy - 70 + Math.sin(ang * 1.3) * rad * 0.9;
      var col = css(PAL.track[finishFxCount % PAL.track.length]);
      addRing(wx, wy, col, 8, 120 + t * 90, 0.5, 7);
      addParticles(wx, wy, col, 16, {
        speed: 230,
        shape: finishFxCount % 3 === 0 ? "star" : "circle",
        rMin: 3,
        rMax: 7,
      });
      if (finishFxCount % 3 === 0)
        burstStars(cx + rand(-160, 160), cy - rand(-140, 40), 10);
    }
    if (finishFxTimer <= 0 && prev > 0) completeFinishSequence();
  }
  function completeFinishSequence() {
    var mode = finishFxMode;
    finishFxMode = "";
    finishFxTimer = 0;
    if (mode === "race" && raceActive) {
      phase = "won";
      paused = false;
      jumpHeld = false;
      restartGuard = 0.55;
      musicStop();
      celebrateWin();
      sfx.win();
      emitPhase();
      openRaceResultsPanel();
    } else if (mode === "tutorial") {
      completeTutorial();
    } else {
      endGame(true);
    }
  }
  function finishRaceLocal() {
    if (raceLocalFinished) return;
    raceLocalFinished = true;
    raceFinishTime = elapsed;
    raceStun = 0;
    raceSend({
      type: "finish",
      finishTime: round(elapsed),
      score: round(score),
      stars: levelStarsCollected,
    });
    beginFinishSequence("race");
  }

  function updateRaceGhosts(dt) {
    if (!raceActive) return;
    var roster = raceNet.roster || [];
    var byId = {};
    for (var r = 0; r < roster.length; r++) byId[roster[r].id] = roster[r];
    var list = raceNet.snapshot || [];
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!p || p.id === raceNet.playerId) continue;
      seen[p.id] = true;
      var st = p.state || {};
      var prof = byId[p.id] || {};
      var target = {
        progress: Number(p.progress) || 0,
        x: Number(st.x) || 280,
        y: typeof st.y === "number" ? st.y : GY - R.heroHalfHeight,
        rot: Number(st.rot) || 0,
        flip: Number(st.flip) || 0,
        sx: Number(st.sx) || 1,
        sy: Number(st.sy) || 1,
        grounded: st.grounded !== false,
        stun: Number(st.stun) || 0,
      };
      var g = raceGhosts[p.id];
      if (!g) {
        g = raceGhosts[p.id] = {
          id: p.id,
          name: prof.name || "Racer",
          look: prof.look || {},
          slot: Number(prof.slot) || 0,
          progress: target.progress,
          x: target.x,
          y: target.y,
          rot: target.rot,
          flip: target.flip,
          sx: target.sx,
          sy: target.sy,
          grounded: target.grounded,
          stun: target.stun,
        };
      } else {
        var k = 1 - Math.exp(-dt * 16);
        g.name = prof.name || g.name;
        g.look = prof.look || g.look;
        g.progress += (target.progress - g.progress) * k;
        g.x += (target.x - g.x) * k;
        g.y += (target.y - g.y) * k;
        g.rot += (target.rot - g.rot) * k;
        g.flip += (target.flip - g.flip) * k;
        g.sx += (target.sx - g.sx) * k;
        g.sy += (target.sy - g.sy) * k;
        g.grounded = target.grounded;
        g.stun = target.stun;
      }
      g.finished = !!p.finished;
      g.finishTime = p.finishTime;
      g.rank = p.rank || 0;
      g.score = Number(p.score) || 0;
      g.stars = Number(p.stars) || 0;
      g.hearts = Number(p.hearts) || 0;
    }
    for (var id in raceGhosts) {
      if (!seen[id]) delete raceGhosts[id];
    }
  }

  /* 7. SPAWNING + HELPERS */
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  var CONFETTI = [
    "#ffd66b",
    "#ff9ec2",
    "#9ee8c4",
    "#c9b6ff",
    "#8fd9ff",
    "#ffb07a",
  ];

  function addRing(x, y, color, r0, r1, life, lw) {
    particles.push({
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      life: life || 0.4,
      age: 0,
      color: color,
      r: 0,
      r0: r0,
      r1: r1,
      lw: lw || 6,
      shape: "ring",
      rot: 0,
      spin: 0,
      grav: 0,
    });
  }
  function addParticles(x, y, color, n, opts) {
    opts = opts || {};
    for (var i = 0; i < n; i++) {
      var a = rand(0, TAU);
      var sp = opts.speed || rand(40, 180);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp + (opts.drift || 0),
        vy: Math.sin(a) * sp,
        life: rand(opts.lifeMin || 0.3, opts.lifeMax || 0.7),
        age: 0,
        color: color,
        r: rand(opts.rMin || 2, opts.rMax || 5),
        shape: opts.shape || "circle",
        rot: rand(0, TAU),
        spin: rand(-7, 7),
        grav: opts.grav || 0,
      });
    }
  }
  function puff(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      particles.push({
        x: x + rand(-16, 16),
        y: y + rand(-4, 2),
        vx: rand(-90, 20),
        vy: rand(-55, 5),
        life: rand(0.22, 0.42),
        age: 0,
        color: color,
        r: rand(2, 5),
        shape: "circle",
        rot: 0,
        spin: 0,
        grav: 0,
      });
    }
  }
  function burstStars(x, y, n) {
    for (var i = 0; i < n; i++) {
      var a = (i / n) * TAU + rand(-0.2, 0.2);
      var sp = rand(110, 250);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.4, 0.72),
        age: 0,
        color: CONFETTI[i % CONFETTI.length],
        r: rand(5, 9),
        shape: "star",
        rot: rand(0, TAU),
        spin: rand(-8, 8),
        grav: 0,
      });
    }
  }
  function addFloater(x, y, text, color) {
    floaters.push({
      x: x,
      y: y,
      text: text,
      color: color || "#ffffff",
      age: 0,
      life: 0.9,
    });
  }

  // --- Level patterns: each returns obstacles and pickups relative to a start x ---
  // --- Level patterns: each returns obstacles and pickups relative to a start x.
  // Geometry is parameterized by layoutRandom() so one pattern type produces
  // many layouts: heights, counts and spacing all vary per spawn.
  function buildPatterns() {
    var bs = R.blockSize;
    var sh = R.spikeSize;
    function R0() {
      return layoutRandom();
    }
    function rint(a, b) {
      return a + Math.floor(R0() * (b - a + 1));
    }
    function sp(dx, h) {
      return { dx: dx, w: sh, h: h };
    }
    function bk(dx, above, h) {
      return { dx: dx, above: above, h: h || bs };
    }
    // Terrain helpers: a column of n solid blocks (top at `top` px above the
    // ground) and a floating deck of n blocks whose top is at `top`.
    function colBlk(out, dx, n, top) {
      for (var i = 0; i < n; i++) out.push(bk(dx + i * bs, 0, top));
    }
    function deckBlk(out, dx, n, top) {
      for (var i = 0; i < n; i++) out.push(bk(dx + i * bs, top - bs, bs));
    }
    function sw(dx, above, r) {
      return { dx: dx, above: above, r: r };
    }
    function pu(dx, dy) {
      return { dx: dx, dy: dy, kind: "sushi" };
    }
    return [
      {
        name: "block",
        minD: 0,
        build: function () {
          var h = R0() < 0.35 ? bs : bs * 2;
          return {
            w: 160,
            blocks: [bk(40, 0, h)],
            spikes: [],
            pickups: [pu(70, 120), pu(104, 164)],
          };
        },
      },
      {
        name: "spikes2",
        minD: 0,
        build: function () {
          return {
            w: 160,
            blocks: [],
            spikes: [sp(28, sh - 2), sp(76, sh - 2)],
            pickups: [pu(52, 124), pu(76, 156), pu(102, 124)],
          };
        },
      },
      {
        name: "spikes3",
        minD: 0.05,
        build: function () {
          var h0 = rint(40, 52);
          var h1 = rint(40, 52);
          var h2 = rint(40, 52);
          return {
            w: 205,
            blocks: [],
            spikes: [sp(26, h0), sp(74, h1), sp(122, h2)],
            pickups: [pu(50, 126), pu(80, 158), pu(110, 158), pu(140, 126)],
          };
        },
      },
      {
        name: "doubleBlock",
        minD: 0.08,
        build: function () {
          var gap = rint(70, 96);
          return {
            w: 60 + gap + 70,
            blocks: [bk(24, 0, bs), bk(24 + gap, 0, bs)],
            spikes: [],
            pickups: [pu(56, 108), pu(56 + gap, 108)],
          };
        },
      },
      {
        name: "zigzag",
        minD: 0.1,
        build: function () {
          // Up a 64 px step, up another, then hop down the same way. Step
          // spacing follows jump timing: 0.68 s of speed climbing, 0.82 s
          // dropping. Columns are three blocks wide so landings have room.
          var up = Math.round(speed * 0.68);
          var down = Math.round(speed * 0.82);
          var blocks = [];
          var treats = [];
          var x = 20;
          colBlk(blocks, x, 3, bs);
          treats.push(pu(x + bs * 1.5, bs + 50));
          x += up;
          colBlk(blocks, x, 3, 2 * bs);
          treats.push(pu(x + bs * 1.5, 2 * bs + 50));
          x += down;
          colBlk(blocks, x, 3, bs);
          treats.push(pu(x + bs * 1.5, bs + 50));
          x += 3 * bs;
          return { w: x + 70, blocks: blocks, spikes: [], pickups: treats };
        },
      },
      {
        name: "blockRow",
        minD: 0.15,
        build: function () {
          var gap = rint(96, 128);
          return {
            w: 40 + gap + 60,
            blocks: [bk(24, 0, bs), bk(24 + gap, 0, bs)],
            spikes: [],
            pickups: [pu(56, 108), pu(56 + gap, 108)],
          };
        },
      },
      {
        name: "blockSpike",
        minD: 0.2,
        build: function () {
          return {
            w: 190,
            blocks: [bk(22, 0, bs)],
            spikes: [sp(106, sh - 2)],
            pickups: [pu(40, 130), pu(86, 160), pu(130, 126)],
          };
        },
      },
      {
        name: "tripleBlock",
        minD: 0.22,
        build: function () {
          // Two same-height decks, then a step up to a taller deck.
          var flat = Math.round(speed * 0.77);
          var up = Math.round(speed * 0.68);
          var blocks = [];
          var treats = [];
          var x = 20;
          colBlk(blocks, x, 3, bs);
          treats.push(pu(x + bs * 1.5, bs + 50));
          x += flat;
          colBlk(blocks, x, 3, bs);
          treats.push(pu(x + bs * 1.5, bs + 50));
          x += up;
          colBlk(blocks, x, 3, 2 * bs);
          treats.push(pu(x + bs * 1.5, 2 * bs + 52));
          x += 3 * bs;
          return { w: x + 70, blocks: blocks, spikes: [], pickups: treats };
        },
      },
      {
        name: "padJump",
        minD: 0.25,
        build: function () {
          var n = rint(2, 3);
          var spikes = [];
          for (var i = 0; i < n; i++) spikes.push(sp(250 + i * 44, sh - 2));
          return {
            w: 380,
            blocks: [],
            spikes: spikes,
            pads: [{ dx: 40, w: 76 }],
            pickups: [
              pu(140, 222),
              pu(195, 298),
              pu(250, 326),
              pu(305, 300),
              pu(355, 222),
            ],
          };
        },
      },
      {
        name: "floating",
        minD: 0.26,
        build: function () {
          var above = rint(80, 104);
          return {
            w: 200,
            blocks: [bk(40, above, bs)],
            spikes: [],
            pickups: [pu(72, 190), pu(126, 186)],
          };
        },
      },
      {
        name: "spikeRun",
        minD: 0.3,
        build: function () {
          var n = rint(4, 5);
          var spikes = [];
          for (var i = 0; i < n; i++)
            spikes.push(sp(24 + i * 44, rint(38, 52)));
          return {
            w: 24 + n * 44 + 30,
            blocks: [],
            spikes: spikes,
            pickups: [pu(24 + n * 22, 150)],
          };
        },
      },
      {
        name: "spikeWave",
        minD: 0.32,
        build: function () {
          var n = rint(4, 6);
          var spikes = [];
          for (var i = 0; i < n; i++)
            spikes.push(sp(24 + i * 44, rint(36, 50)));
          return {
            w: 24 + n * 44 + 30,
            blocks: [],
            spikes: spikes,
            pickups: [pu(24 + n * 22, 152)],
          };
        },
      },
      {
        name: "pitSingle",
        minD: 0.35,
        build: function () {
          var w = rint(110, 150);
          return {
            w: w + 70,
            blocks: [],
            spikes: [],
            pits: [{ dx: 30, w: w }],
            pickups: [pu(30 + w * 0.5, 120)],
          };
        },
      },
      {
        name: "sawSingle",
        minD: 0.35,
        build: function () {
          var above = rint(28, 40);
          return {
            w: 170,
            blocks: [],
            spikes: [],
            saws: [sw(48, above, 34)],
            pickups: [pu(56, 122), pu(82, 154), pu(108, 122)],
          };
        },
      },
      {
        name: "stairs",
        minD: 0.38,
        build: function () {
          // One 64 px step, then a 128 px deck with a gap to land on top.
          var up = Math.round(speed * 0.68);
          var blocks = [];
          var treats = [];
          var x = 20;
          colBlk(blocks, x, 3, bs);
          treats.push(pu(x + bs * 1.5, bs + 50));
          x += up;
          colBlk(blocks, x, 3, 2 * bs);
          treats.push(pu(x + bs * 1.5, 2 * bs + 52));
          x += 3 * bs;
          return { w: x + 70, blocks: blocks, spikes: [], pickups: treats };
        },
      },
      {
        name: "tallSpikes",
        minD: 0.4,
        build: function () {
          var n = rint(2, 3);
          var spikes = [];
          for (var i = 0; i < n; i++)
            spikes.push(sp(24 + i * 50, rint(64, 84)));
          return {
            w: 24 + n * 50 + 30,
            blocks: [],
            spikes: spikes,
            pickups: [pu(24 + n * 25, 150)],
          };
        },
      },
      {
        name: "blockPit",
        minD: 0.4,
        build: function () {
          var pw = rint(120, 160);
          return {
            w: 60 + 120 + pw + 40,
            blocks: [bk(20, 0, bs)],
            spikes: [],
            pits: [{ dx: 180, w: pw }],
            pickups: [pu(52, 108), pu(180 + pw * 0.5, 140)],
          };
        },
      },
      {
        name: "spikePit",
        minD: 0.42,
        build: function () {
          var pw = rint(120, 160);
          return {
            w: 40 + 120 + pw + 40,
            blocks: [],
            spikes: [sp(20, sh - 2)],
            pits: [{ dx: 160, w: pw }],
            pickups: [pu(44, 128), pu(160 + pw * 0.5, 140)],
          };
        },
      },
      {
        name: "plateau",
        minD: 0.45,
        build: function () {
          var n = rint(3, 4);
          var blocks = [];
          for (var i = 0; i < n; i++) blocks.push(bk(20 + i * 64, 0, bs));
          return {
            w: 20 + n * 64 + 40,
            blocks: blocks,
            spikes: [],
            pickups: [pu(20 + n * 32, 108)],
          };
        },
      },
      {
        name: "pitWide",
        minD: 0.45,
        build: function () {
          var pw = rint(150, 190);
          return {
            w: pw + 70,
            blocks: [],
            spikes: [],
            pits: [{ dx: 24, w: pw }],
            pickups: [pu(24 + pw * 0.5, 130)],
          };
        },
      },
      {
        name: "pitSpike",
        minD: 0.48,
        build: function () {
          var pw = rint(130, 170);
          return {
            w: pw + 90,
            blocks: [],
            spikes: [sp(pw + 30, sh - 2)],
            pits: [{ dx: 24, w: pw }],
            pickups: [pu(24 + pw * 0.5, 136), pu(pw + 52, 120)],
          };
        },
      },
      {
        name: "padPit",
        minD: 0.5,
        build: function () {
          var pw = rint(150, 190);
          return {
            w: 120 + pw + 60,
            blocks: [],
            spikes: [],
            pads: [{ dx: 40, w: 76 }],
            pits: [{ dx: 190, w: pw }],
            pickups: [pu(140, 222), pu(190 + pw * 0.5, 300)],
          };
        },
      },
      {
        name: "sawPair",
        minD: 0.5,
        build: function () {
          var a0 = rint(28, 36);
          var a1 = rint(28, 36);
          return {
            w: 240,
            blocks: [],
            spikes: [],
            saws: [sw(28, a0, 32), sw(116, a1, 32)],
            pickups: [pu(24, 124), pu(70, 166), pu(120, 166), pu(160, 124)],
          };
        },
      },
      {
        name: "sawPit",
        minD: 0.5,
        build: function () {
          var pw = rint(130, 170);
          return {
            w: 90 + pw + 60,
            blocks: [],
            spikes: [],
            saws: [sw(30, 32, 32)],
            pits: [{ dx: 150, w: pw }],
            pickups: [pu(56, 150), pu(150 + pw * 0.5, 150)],
          };
        },
      },
      {
        name: "islands",
        minD: 0.52,
        build: function () {
          var a0 = rint(80, 96);
          var a1 = rint(112, 128);
          return {
            w: 250,
            blocks: [bk(20, a0, bs), bk(118, a1, bs)],
            spikes: [],
            pickups: [pu(52, a0 + 100), pu(150, a1 + 100)],
          };
        },
      },
      {
        name: "sawBlock",
        minD: 0.55,
        build: function () {
          return {
            w: 240,
            blocks: [bk(126, 0, bs)],
            spikes: [],
            saws: [sw(24, 34, 34)],
            pickups: [pu(40, 140), pu(95, 176), pu(158, 108)],
          };
        },
      },
      {
        name: "sawRun",
        minD: 0.55,
        build: function () {
          var n = rint(2, 3);
          var saws = [];
          for (var i = 0; i < n; i++)
            saws.push(sw(20 + i * 66, rint(28, 40), 30));
          return {
            w: 20 + n * 66 + 40,
            blocks: [],
            spikes: [],
            saws: saws,
            pickups: [pu(20 + n * 33, 150)],
          };
        },
      },
      {
        name: "blockSaw",
        minD: 0.58,
        build: function () {
          return {
            w: 250,
            blocks: [bk(20, 0, bs * 2)],
            spikes: [],
            saws: [sw(150, 32, 32)],
            pickups: [pu(56, 176), pu(180, 150)],
          };
        },
      },
      {
        name: "twinTower",
        minD: 0.6,
        build: function () {
          var top = R0() < 0.5;
          return {
            w: 175,
            blocks: [bk(36, 0, bs), bk(36, bs - 16, top ? bs : bs * 0.75)],
            spikes: [],
            pickups: [pu(68, 172), pu(132, 126)],
          };
        },
      },
      {
        name: "doublePit",
        minD: 0.6,
        build: function () {
          var w0 = rint(110, 140);
          var w1 = rint(110, 140);
          return {
            w: 30 + w0 + 90 + w1 + 40,
            blocks: [],
            spikes: [],
            pits: [
              { dx: 30, w: w0 },
              { dx: 30 + w0 + 90, w: w1 },
            ],
            pickups: [pu(30 + w0 * 0.5, 130), pu(30 + w0 + 90 + w1 * 0.5, 130)],
          };
        },
      },
      {
        name: "bounceGap",
        minD: 0.62,
        build: function () {
          var pw = rint(190, 240);
          return {
            w: 120 + pw + 60,
            blocks: [],
            spikes: [],
            pads: [{ dx: 40, w: 76 }],
            pits: [{ dx: 170, w: pw }],
            pickups: [pu(130, 210), pu(170 + pw * 0.5, 320)],
          };
        },
      },
      {
        name: "sawTall",
        minD: 0.65,
        build: function () {
          var above = rint(40, 52);
          return {
            w: 180,
            blocks: [],
            spikes: [],
            saws: [sw(40, above, 48)],
            pickups: [pu(58, 142), pu(88, 184), pu(118, 142)],
          };
        },
      },
      {
        name: "floatingSaw",
        minD: 0.66,
        build: function () {
          return {
            w: 240,
            blocks: [bk(120, 92, bs)],
            spikes: [],
            saws: [sw(30, 26, 30)],
            pickups: [pu(60, 150), pu(160, 190)],
          };
        },
      },
      {
        name: "spikeBlock",
        minD: 0.68,
        build: function () {
          return {
            w: 200,
            blocks: [bk(100, 0, bs)],
            spikes: [sp(16, sh - 4)],
            pickups: [pu(42, 126), pu(80, 164), pu(132, 128)],
          };
        },
      },
      {
        name: "spikeTower",
        minD: 0.7,
        build: function () {
          return {
            w: 240,
            blocks: [bk(150, 0, bs * 2)],
            spikes: [sp(20, 66), sp(70, 78)],
            pickups: [pu(44, 150), pu(90, 166), pu(186, 176)],
          };
        },
      },
      {
        name: "gauntlet",
        minD: 0.75,
        build: function () {
          return {
            w: 330,
            blocks: [bk(16, 0, bs)],
            spikes: [sp(120, sh - 2)],
            saws: [sw(230, 34, 34)],
            pickups: [pu(48, 120), pu(150, 140), pu(260, 150)],
          };
        },
      },
      // Dash gates: pits wider than any jump (a full jump, a flip and coyote
      // time still fall short), crossable only by dashing. Treats ride the
      // dash line across the gap, so they mark the safe path.
      {
        name: "dashGate",
        minD: 0.34,
        hasGate: true,
        build: function () {
          var pw = gatePitWidth();
          var treats = [];
          for (var g = 1; g <= 5; g++) treats.push(pu(24 + (pw * g) / 6, 58));
          return {
            w: 24 + pw + 70,
            blocks: [],
            spikes: [],
            pits: [{ dx: 24, w: pw, gate: 1 }],
            pickups: treats,
          };
        },
      },
      {
        name: "dashGateSpike",
        minD: 0.42,
        hasGate: true,
        build: function () {
          var pw = gatePitWidth();
          var spikeDx = Math.round(24 + pw + speed * 0.62 + 30);
          var treats = [];
          for (var g = 1; g <= 5; g++) treats.push(pu(24 + (pw * g) / 6, 58));
          treats.push(pu(spikeDx + 4, 118));
          treats.push(pu(spikeDx + 28, 150));
          return {
            w: spikeDx + 46 + 40,
            blocks: [],
            spikes: [sp(spikeDx, sh - 2)],
            pits: [{ dx: 24, w: pw, gate: 1 }],
            pickups: treats,
          };
        },
      },
      {
        name: "spikeDashGate",
        minD: 0.5,
        hasGate: true,
        build: function () {
          var pw = gatePitWidth();
          var pitDx = Math.round(16 + 46 + speed * 0.72 + 30);
          var treats = [pu(16 + 20, 118), pu(16 + 30, 150)];
          for (var g = 1; g <= 5; g++)
            treats.push(pu(pitDx + (pw * g) / 6, 58));
          return {
            w: pitDx + pw + 50,
            blocks: [],
            spikes: [sp(16, sh - 2)],
            pits: [{ dx: pitDx, w: pw, gate: 1 }],
            pickups: treats,
          };
        },
      },
      // --- Terrain patterns: climbs, decks, pillars and towers. Every gap is a
      // fraction of the current speed so a full-hold jump lands on the next
      // deck: 0.68 s of speed climbs one 64 px step, 0.77 s of speed hops
      // between decks of the same height. Columns are three blocks wide so the
      // landing window is comfortable.
      {
        name: "staircase",
        minD: 0.18,
        build: function () {
          var blocks = [];
          var treats = [];
          var stepUp = Math.round(speed * 0.68);
          var flat = Math.round(speed * 0.77);
          var x = 20;
          for (var s = 1; s <= 3; s++) {
            colBlk(blocks, x, 3, s * bs);
            treats.push(pu(x + bs * 1.5, s * bs + 50));
            x += s < 3 ? stepUp : flat;
          }
          colBlk(blocks, x, 3, 3 * bs); // top deck
          treats.push(pu(x + bs * 1.5, 3 * bs + 54));
          x += 3 * bs;
          return { w: x + 70, blocks: blocks, spikes: [], pickups: treats };
        },
      },
      {
        name: "pillars",
        minD: 0.26,
        build: function () {
          var n = rint(3, 4);
          var flat = Math.round(speed * 0.77);
          var blocks = [];
          var treats = [];
          var spikes = [];
          var x = 20;
          for (var i = 0; i < n; i++) {
            colBlk(blocks, x, 3, bs);
            treats.push(pu(x + bs * 1.5, bs + 50));
            if (i < n - 1) {
              var gx = x + 3 * bs + (flat - 3 * bs) * 0.5;
              spikes.push(sp(gx - sh * 0.5, sh - 2));
            }
            x += flat;
          }
          return {
            w: x - flat + 3 * bs + 70,
            blocks: blocks,
            spikes: spikes,
            pickups: treats,
          };
        },
      },
      {
        name: "bridge",
        minD: 0.3,
        build: function () {
          var n = rint(3, 4);
          var flat = Math.round(speed * 0.77);
          var span = (n - 1) * flat + 3 * bs;
          var blocks = [];
          var treats = [];
          var x = 20;
          for (var i = 0; i < n; i++) {
            colBlk(blocks, x, 3, bs);
            treats.push(pu(x + bs * 1.5, bs + 46));
            x += flat;
          }
          return {
            w: 20 + span + 80,
            blocks: blocks,
            spikes: [],
            pits: [{ dx: 20, w: span }],
            pickups: treats,
          };
        },
      },
      {
        name: "towerHop",
        minD: 0.32,
        build: function () {
          var n = rint(2, 3);
          var flat = Math.round(speed * 0.77);
          var blocks = [];
          var treats = [];
          var x = 20;
          for (var i = 0; i < n; i++) {
            colBlk(blocks, x, 3, 2 * bs);
            treats.push(pu(x + bs * 1.5, 2 * bs + 52));
            x += flat;
          }
          return {
            w: x - flat + 3 * bs + 70,
            blocks: blocks,
            spikes: [],
            pickups: treats,
          };
        },
      },
      {
        name: "skybridge",
        minD: 0.4,
        build: function () {
          var n = rint(2, 3);
          var flat = Math.round(speed * 0.77);
          var span = (n - 1) * flat + 3 * bs;
          var blocks = [];
          var treats = [];
          var x = 20;
          for (var i = 0; i < n; i++) {
            deckBlk(blocks, x, 3, 96);
            treats.push(pu(x + bs * 1.5, 96 + 46));
            x += flat;
          }
          return {
            w: 20 + span + 90,
            blocks: blocks,
            spikes: [],
            pits: [{ dx: 20, w: span }],
            pickups: treats,
          };
        },
      },
      // --- Wild patterns: slide bars, walls, bombs, enemies, wings, gravity
      // portals and water strips. All windows are fractions of the current
      // speed, so their timing holds from level 1 to 500 and in endless.
      {
        name: "slideBar",
        minD: 0.14,
        build: function () {
          var bw = Math.round(speed * 1.15);
          var treats = [];
          for (var g = 1; g <= 6; g++) treats.push(pu(40 + (bw * g) / 7, 36));
          treats.push(pu(40 - 26, 120));
          treats.push(pu(40 + bw + 40, 120));
          return {
            w: 40 + bw + 60,
            blocks: [],
            spikes: [],
            bars: [{ dx: 40, w: bw }],
            pickups: treats,
          };
        },
      },
      {
        name: "slideDouble",
        minD: 0.34,
        build: function () {
          var b1 = Math.round(speed * 0.75);
          var gapS = Math.round(speed * 0.42);
          var b2 = Math.round(speed * 0.9);
          var x2 = 40 + b1 + gapS;
          var treats = [];
          for (var g = 1; g <= 4; g++) treats.push(pu(40 + (b1 * g) / 5, 36));
          for (var g2 = 1; g2 <= 5; g2++)
            treats.push(pu(x2 + (b2 * g2) / 6, 36));
          treats.push(pu(40 + b1 + gapS * 0.5, 120));
          return {
            w: x2 + b2 + 70,
            blocks: [],
            spikes: [],
            bars: [
              { dx: 40, w: b1 },
              { dx: x2, w: b2 },
            ],
            pickups: treats,
          };
        },
      },
      {
        name: "bombSingle",
        minD: 0.3,
        hasBomb: true,
        build: function () {
          return {
            w: 420,
            blocks: [],
            spikes: [],
            bombs: [{ dx: 60 }],
            pickups: [pu(30, 70), pu(250, 76), pu(300, 128), pu(350, 76)],
          };
        },
      },
      {
        name: "bombPair",
        minD: 0.46,
        hasBomb: true,
        build: function () {
          var d2 = 60 + Math.round(speed * 3.4);
          return {
            w: d2 + 120,
            blocks: [],
            spikes: [],
            bombs: [{ dx: 60 }, { dx: d2 }],
            pickups: [pu(30, 70), pu(d2 - 50, 70), pu(d2 + 90, 78)],
          };
        },
      },
      {
        name: "wallSingle",
        minD: 0.22,
        hasWall: true,
        build: function () {
          return {
            w: 270,
            blocks: [],
            spikes: [],
            walls: [{ dx: 40, hp: 1 }],
            pickups: [
              pu(20, 70),
              { dx: 160, dy: 76, kind: "ammo" },
              pu(210, 120),
              pu(260, 76),
              pu(290, 76),
            ],
          };
        },
      },
      {
        name: "rollerRun",
        minD: 0.3,
        build: function () {
          var x1 = 60;
          var x2 = 60 + Math.round(speed * 1.35);
          return {
            w: x2 + 46 + 80,
            blocks: [],
            spikes: [],
            enemies: [
              { dx: x1, kind: "roller" },
              { dx: x2, kind: "roller" },
            ],
            pickups: [pu(x1 + 20, 130), pu(x2 - 40, 150), pu(x2 + 50, 130)],
          };
        },
      },
      {
        name: "droneLane",
        minD: 0.34,
        build: function () {
          return {
            w: 320,
            blocks: [],
            spikes: [],
            enemies: [{ dx: 150, kind: "drone" }],
            pickups: [pu(70, 70), pu(140, 70), pu(210, 70), pu(280, 70)],
          };
        },
      },
      {
        name: "hopperRun",
        minD: 0.44,
        build: function () {
          var x1 = 130;
          return {
            w: 300,
            blocks: [],
            spikes: [],
            enemies: [{ dx: x1, kind: "hopper" }],
            pickups: [pu(x1 + 20, 130), pu(x1 + 64, 164), pu(x1 + 108, 130)],
          };
        },
      },
      {
        name: "wingRun",
        minD: 0.36,
        build: function () {
          var s = speed;
          var treats = [{ dx: 30, dy: 70, kind: "wing" }];
          var path = [
            [0.4, 150],
            [0.75, 230],
            [1.1, 300],
            [1.45, 330],
            [1.8, 310],
            [2.15, 250],
            [2.5, 180],
            [2.85, 110],
          ];
          for (var i = 0; i < path.length; i++)
            treats.push(pu(30 + Math.round(s * path[i][0]), path[i][1]));
          return {
            w: 30 + Math.round(s * 3.2),
            blocks: [],
            spikes: [],
            saws: [
              sw(Math.round(s * 0.85) - 32, 90, 32),
              sw(Math.round(s * 1.8) - 32, 440, 32),
            ],
            pickups: treats,
          };
        },
      },
      {
        name: "gravitySpikes",
        minD: 0.38,
        build: function () {
          var s = speed;
          var inDx = 40;
          // Long flip: about 4.4 s of ceiling running with four spikes.
          var zoneW = Math.round(s * 4.4);
          var outDx = inDx + zoneW;
          var spOff = [0.95, 1.85, 2.75, 3.3];
          var spikes = [];
          for (var k = 0; k < spOff.length; k++)
            spikes.push({
              dx: inDx + Math.round(s * spOff[k]),
              w: sh,
              h: 46,
              ceil: true,
            });
          var treats = [];
          for (var t = 1; t <= 8; t++)
            treats.push(pu(inDx + Math.round((zoneW * t) / 9), 420));
          return {
            w: outDx + 38 + Math.round(s * 0.9),
            blocks: [],
            spikes: spikes,
            gravs: [
              { dx: inDx, dir: -1 },
              { dx: outDx, dir: 1 },
            ],
            rails: [{ dx: inDx, w: outDx + 38 - inDx }],
            pickups: treats,
          };
        },
      },
      {
        name: "gravityRun",
        minD: 0.42,
        build: function () {
          var s = speed;
          var inDx = 40;
          // Long ceiling run (~8 s): spikes, a three-block deck, a short
          // two-block deck, then a final spike pair before the way back.
          var sp1 = inDx + Math.round(s * 1.0);
          var deckDx = inDx + Math.round(s * 1.9);
          var deckW = 3 * bs;
          var sp2 = deckDx + deckW + Math.round(s * 1.0);
          var deck2Dx = sp2 + Math.round(s * 1.6);
          var deck2W = 2 * bs;
          var sp3 = deck2Dx + deck2W + Math.round(s * 0.95);
          var sp4 = sp3 + Math.round(s * 0.95);
          var outDx = sp4 + Math.round(s * 1.2);
          var blocks = [];
          for (var b = 0; b < 3; b++)
            blocks.push({ dx: deckDx + b * bs, ceil: 1, above: 0, h: bs });
          for (var b2 = 0; b2 < 2; b2++)
            blocks.push({
              dx: deck2Dx + b2 * bs,
              ceil: 1,
              above: 0,
              h: bs,
            });
          var treats = [
            pu(inDx + Math.round(s * 0.55), 420),
            pu(deckDx + 96, 350),
            pu(sp2 + Math.round(s * 0.45), 420),
            pu(deck2Dx + bs, 350),
            pu(sp3 + Math.round(s * 0.45), 420),
            pu(sp4 + Math.round(s * 0.45), 420),
          ];
          return {
            w: outDx + 38 + Math.round(s * 0.9),
            blocks: blocks,
            spikes: [
              { dx: sp1, w: sh, h: 46, ceil: true },
              { dx: sp2, w: sh, h: 46, ceil: true },
              { dx: sp3, w: sh, h: 46, ceil: true },
              { dx: sp4, w: sh, h: 46, ceil: true },
            ],
            gravs: [
              { dx: inDx, dir: -1 },
              { dx: outDx, dir: 1 },
            ],
            rails: [{ dx: inDx, w: outDx + 38 - inDx }],
            pickups: treats,
          };
        },
      },
      {
        name: "gravityLong",
        minD: 0.46,
        build: function () {
          var s = speed;
          var inDx = 40;
          // The big flip: roughly 10 s on the ceiling with two decks and six
          // ceiling spikes, so the gravity state really becomes the level.
          var sp1 = inDx + Math.round(s * 1.0);
          var sp2 = inDx + Math.round(s * 1.9);
          var deckDx = inDx + Math.round(s * 2.75);
          var deckW = 3 * bs;
          var sp3 = deckDx + deckW + Math.round(s * 0.95);
          var deck2Dx = sp3 + Math.round(s * 1.6);
          var deck2W = 2 * bs;
          var sp4 = deck2Dx + deck2W + Math.round(s * 0.9);
          var sp5 = sp4 + Math.round(s * 0.95);
          var sp6 = sp5 + Math.round(s * 0.95);
          var outDx = sp6 + Math.round(s * 1.2);
          var blocks = [];
          for (var b = 0; b < 3; b++)
            blocks.push({ dx: deckDx + b * bs, ceil: 1, above: 0, h: bs });
          for (var b2 = 0; b2 < 2; b2++)
            blocks.push({
              dx: deck2Dx + b2 * bs,
              ceil: 1,
              above: 0,
              h: bs,
            });
          var treats = [
            pu(inDx + Math.round(s * 0.5), 420),
            pu(sp1 + Math.round(s * 0.45), 420),
            pu(sp2 + Math.round(s * 0.45), 420),
            pu(deckDx + 96, 350),
            pu(sp3 + Math.round(s * 0.45), 420),
            pu(deck2Dx + bs, 350),
            pu(sp4 + Math.round(s * 0.45), 420),
            pu(sp5 + Math.round(s * 0.45), 420),
            pu(sp6 + Math.round(s * 0.45), 420),
          ];
          return {
            w: outDx + 38 + Math.round(s * 0.95),
            blocks: blocks,
            spikes: [
              { dx: sp1, w: sh, h: 46, ceil: true },
              { dx: sp2, w: sh, h: 46, ceil: true },
              { dx: sp3, w: sh, h: 46, ceil: true },
              { dx: sp4, w: sh, h: 46, ceil: true },
              { dx: sp5, w: sh, h: 46, ceil: true },
              { dx: sp6, w: sh, h: 46, ceil: true },
            ],
            gravs: [
              { dx: inDx, dir: -1 },
              { dx: outDx, dir: 1 },
            ],
            rails: [{ dx: inDx, w: outDx + 38 - inDx }],
            pickups: treats,
          };
        },
      },
      {
        name: "waterSwim",
        minD: 0.4,
        build: function () {
          var s = speed;
          var wLen = Math.round(s * 3.4);
          var x0 = 40;
          var spOffsets = [0.9, 1.45, 2.1, 2.65];
          var spikes = [];
          var treats = [];
          for (var i = 0; i < spOffsets.length; i++) {
            spikes.push(sp(x0 + Math.round(s * spOffsets[i]), rint(56, 74)));
          }
          for (var t = 1; t <= 8; t++)
            treats.push(pu(x0 + Math.round((wLen * t) / 9), 124));
          return {
            w: x0 + wLen + Math.round(s * 0.8),
            blocks: [],
            spikes: spikes,
            waters: [{ dx: x0, w: wLen }],
            pickups: treats,
          };
        },
      },
      // --- Fragile decks and patrol saws: timing and route reading. Crumble
      // decks hold for CRUMBLE_TIME after landing; hop deck to deck.
      {
        name: "crumbleBridge",
        minD: 0.34,
        build: function () {
          var n = 4;
          var flat = Math.round(speed * 0.77);
          var blocks = [];
          var spikes = [];
          var treats = [];
          var x = 30;
          for (var i = 0; i < n; i++) {
            // Three blocks wide: wide enough to stand on for a beat, short
            // enough that the deck gives way under a slow runner.
            for (var c = 0; c < 3; c++)
              blocks.push({ dx: x + c * bs, above: 0, h: bs, crumble: 1 });
            treats.push(pu(x + bs * 1.5, bs + 50));
            if (i < n - 1) {
              var gmid = x + 3 * bs + (flat - 3 * bs) * 0.5;
              spikes.push(sp(gmid - sh * 0.5, sh - 2));
            }
            x += flat;
          }
          return {
            w: x - flat + 3 * bs + 70,
            blocks: blocks,
            spikes: spikes,
            pickups: treats,
          };
        },
      },
      {
        name: "sawPatrol",
        minD: 0.36,
        build: function () {
          var gapS = Math.round(speed * 1.3);
          var saws = [];
          var treats = [];
          for (var i = 0; i < 3; i++) {
            var sx = 70 + i * gapS;
            saws.push({
              dx: sx,
              above: 44,
              r: 28,
              slideAmp: 56 + (i % 2) * 16,
              slidePeriod: 1.5 + i * 0.15,
              slidePhase: i * 1.7,
            });
            treats.push(pu(sx + 28 - 54, 112));
            treats.push(pu(sx + 28, 150));
            treats.push(pu(sx + 28 + 54, 112));
          }
          return {
            w: 70 + 2 * gapS + 56 + 100,
            saws: saws,
            blocks: [],
            spikes: [],
            pickups: treats,
          };
        },
      },
      {
        name: "doubleWall",
        minD: 0.5,
        hasWall: true,
        build: function () {
          var w1 = 40;
          var w2 = 40 + Math.round(speed * 2.5);
          return {
            w: w2 + 190,
            blocks: [],
            spikes: [],
            walls: [
              { dx: w1, hp: 1 },
              { dx: w2, hp: 1 },
            ],
            pickups: [
              pu(w1 + 96, 84),
              { dx: w1 + 176, dy: 76, kind: "ammo" },
              pu(w2 - 96, 124),
              pu(w2 + 120, 86),
            ],
          };
        },
      },
    ];
  }

  var PATTERNS = buildPatterns();
  var PATTERN_MAP = {};
  for (var pi = 0; pi < PATTERNS.length; pi++)
    PATTERN_MAP[PATTERNS[pi].name] = PATTERNS[pi];
  // Guard: pattern names and difficulty must match the level generator's table.
  var minDNames = 0;
  for (var pk1 in PATTERN_MIN_D) {
    if (Object.prototype.hasOwnProperty.call(PATTERN_MIN_D, pk1)) {
      minDNames++;
      if (!PATTERN_MAP[pk1]) throw new Error("pattern not built: " + pk1);
    }
  }
  for (var pi2 = 0; pi2 < PATTERNS.length; pi2++) {
    var pspec = PATTERNS[pi2];
    if (!(pspec.name in PATTERN_MIN_D))
      throw new Error("pattern missing from PATTERN_MIN_D: " + pspec.name);
    if (PATTERN_MIN_D[pspec.name] !== pspec.minD)
      throw new Error("minD drift for " + pspec.name);
  }
  if (minDNames !== PATTERNS.length)
    throw new Error(
      "pattern count drift: " + minDNames + " vs " + PATTERNS.length,
    );

  function spawnProp(x) {
    var kinds = currentLevel().propKinds;
    props.push({
      kind: pick(kinds),
      x: x,
      size: rand(26, 40),
      color: Math.floor(rand(0, 5)),
      age: rand(0, TAU),
      tilt: rand(-0.18, 0.18),
    });
  }

  // Place every obstacle and pickup of a pattern layout in the world.
  // spawnX is the world x of layout dx = 0.
  function materializeLayout(layout, spawnX, patName) {
    var i;
    var lv = currentLevel();
    var blocks = layout.blocks || [];
    for (i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      obstacles.push({
        type: "block",
        pat: patName,
        x: spawnX + b.dx,
        y: b.ceil ? CEIL_Y + (b.above || 0) : GY - b.above - b.h,
        w: R.blockSize,
        h: b.h,
        ceil: b.ceil ? 1 : 0,
        // Crumble blocks: land on one and it shakes, then falls away.
        crumble: b.crumble ? 1 : 0,
        crumbleT: 0,
        crumbleFall: 0,
        crumbleVy: 0,
      });
    }
    var spikes = layout.spikes || [];
    for (i = 0; i < spikes.length; i++) {
      var s = spikes[i];
      obstacles.push({
        type: "spike",
        pat: patName,
        x: spawnX + s.dx,
        y: s.ceil ? CEIL_Y : GY - s.h,
        w: s.w,
        h: s.h,
        ceil: s.ceil ? 1 : 0,
      });
    }
    var bars = layout.bars || [];
    for (i = 0; i < bars.length; i++) {
      var br = bars[i];
      obstacles.push({
        type: "bar",
        pat: patName,
        x: spawnX + br.dx,
        y: GY - 330,
        w: br.w,
        h: 286,
      });
    }
    var walls = layout.walls || [];
    for (i = 0; i < walls.length; i++) {
      var wl = walls[i];
      var wh = wl.h || 300;
      obstacles.push({
        type: "wall",
        pat: patName,
        x: spawnX + wl.dx,
        y: GY - wh,
        w: 46,
        h: wh,
        hp: wl.hp || 1,
        maxhp: wl.hp || 1,
      });
    }
    var bombs = layout.bombs || [];
    for (i = 0; i < bombs.length; i++) {
      var bm = bombs[i];
      obstacles.push({
        type: "bomb",
        pat: patName,
        x: spawnX + bm.dx,
        y: GY - 54,
        w: 54,
        h: 54,
        fuse: -1,
        boom: 0,
      });
    }
    var gravs = layout.gravs || [];
    for (i = 0; i < gravs.length; i++) {
      var gv = gravs[i];
      obstacles.push({
        type: "grav",
        pat: patName,
        x: spawnX + gv.dx,
        y: CEIL_Y,
        w: 38,
        h: GY - CEIL_Y,
        dir: gv.dir < 0 ? -1 : 1,
        fired: false,
      });
    }
    var rails = layout.rails || [];
    for (i = 0; i < rails.length; i++) {
      var rl = rails[i];
      obstacles.push({
        type: "rail",
        pat: patName,
        x: spawnX + rl.dx,
        y: CEIL_Y - 22,
        w: rl.w,
        h: 22,
      });
    }
    var waters = layout.waters || [];
    for (i = 0; i < waters.length; i++) {
      var wt = waters[i];
      obstacles.push({
        type: "water",
        pat: patName,
        x: spawnX + wt.dx,
        y: GY - WATER_SURFACE,
        w: wt.w,
        h: GY - (GY - WATER_SURFACE) + 120,
      });
    }
    var enemies = layout.enemies || [];
    for (i = 0; i < enemies.length; i++) {
      var en = enemies[i];
      var kind = en.kind || "roller";
      obstacles.push({
        type: "enemy",
        pat: patName,
        kind: kind,
        x: spawnX + en.dx,
        y: kind === "drone" ? GY - 184 : kind === "hopper" ? GY - 46 : GY - 46,
        baseY:
          kind === "hopper" ? GY - 44 : kind === "drone" ? GY - 184 : GY - 46,
        w: 46,
        h: 46,
        alive: true,
        phase: rand(0, TAU),
        hopT: 0,
        bob: 0,
        spin: 0,
      });
    }
    var pads = layout.pads || [];
    for (i = 0; i < pads.length; i++) {
      var pd = pads[i];
      obstacles.push({
        type: "pad",
        pat: patName,
        x: spawnX + pd.dx,
        y: GY - 26,
        w: pd.w || 76,
        h: 26,
        hit: 0,
      });
    }
    var saws = layout.saws || [];
    for (i = 0; i < saws.length; i++) {
      var sw = saws[i];
      obstacles.push({
        type: "saw",
        pat: patName,
        x: spawnX + sw.dx,
        y: GY - sw.above - sw.r,
        w: sw.r * 2,
        h: sw.r * 2,
        r: sw.r,
        // Sliding saws patrol left and right on a short rail.
        baseX: spawnX + sw.dx,
        slideAmp: sw.slideAmp || 0,
        slidePeriod: sw.slidePeriod || 0,
        slidePhase: sw.slidePhase || rand(0, TAU),
      });
    }
    var pits = layout.pits || [];
    for (i = 0; i < pits.length; i++) {
      var pt = pits[i];
      obstacles.push({
        type: "pit",
        pat: patName,
        gate: pt.gate ? 1 : 0,
        x: spawnX + pt.dx,
        y: GY,
        w: pt.w,
        h: 96,
      });
    }
    var layoutPickups = layout.pickups || [];
    for (i = 0; i < layoutPickups.length; i++) {
      var pk = layoutPickups[i];
      pickups.push({
        kind: pk.kind === "sushi" ? lv.pickup : pk.kind,
        x: spawnX + pk.dx,
        y: GY - pk.dy,
        age: rand(0, 2),
      });
    }
  }

  function patternAffinity(name) {
    var key = 0;
    for (var i = 0; i < name.length; i++)
      key = (key * 31 + name.charCodeAt(i)) % 9973;
    var n = endlessActive ? endlessTierOf(elapsed) : levelIdx;
    var h = hash(n * 17.3 + key * 0.137 + 5.1);
    return 0.45 + h * 1.7;
  }
  // The format of the level currently being played (or previewed on title).
  function activeFormat() {
    if (endlessActive && phase !== "title" && !designOpen)
      return levelFormat(endlessTierOf(elapsed));
    if (phase === "title" || designOpen) return levelFormat(pickedLevel);
    if (tutorialActive || customActive) return LEVEL_FORMATS[0];
    return levelFormat(levelIdx);
  }
  function formatWeight(name) {
    var f = activeFormat();
    if (!f || !f.feat) return 1;
    return f.feat.indexOf(name) >= 0 ? 4.8 : 0.36;
  }
  function spawnChunk() {
    var lv = currentLevel();
    var d = currentProgress();
    var i;
    var secInfo = sectionFor(lv, d);
    var pool = secInfo.section.patterns;
    var options = [];
    // Dash gates need a dash charge: keep at least ~3.2s of travel between
    // them so the 3.5s recharge can keep up.
    var gateReady = dist - lastGateDist >= speed * 3.2;
    // Dash-demanding patterns (dash gates, fuse bombs) share one resource, so
    // keep at least ~3.2s of travel between any two of them.
    function dashSpaceFromBombs() {
      return dist - lastBombDist >= speed * 3.2;
    }
    function usable(p) {
      if (!p) return false;
      if (p.hasGate) return gateReady && dashSpaceFromBombs();
      if (p.hasBomb)
        return gateReady && dashSpaceFromBombs() && dashSpaceFromBombs();
      return true;
    }
    // A short "no repeat" bag keeps the last few patterns out of the draw so a
    // run never settles into a loop of the same two hazards.
    for (var ai = 0; ai < pool.length; ai++) {
      var p = PATTERN_MAP[pool[ai]];
      if (usable(p) && recentPatterns.indexOf(p.name) < 0) options.push(p);
    }
    if (!options.length) {
      for (var bi = 0; bi < pool.length; bi++) {
        var bp = PATTERN_MAP[pool[bi]];
        if (usable(bp) && recentPatterns.indexOf(bp.name) < 0) {
          options.push(bp);
          break;
        }
      }
    }
    if (!options.length) {
      for (var ci = 0; ci < pool.length; ci++) {
        var cp = PATTERN_MAP[pool[ci]];
        if (usable(cp)) {
          options.push(cp);
          break;
        }
      }
    }
    if (!options.length) options = [PATTERNS[0]];
    // Featured patterns of the level's format join the draw even when the
    // section band has not reached them yet (a little earlier only), and are
    // allowed to repeat across the no-repeat bag so the format stays loud.
    var fmtDef = activeFormat();
    if (fmtDef && fmtDef.feat) {
      var sectionTarget =
        typeof secInfo.section.target === "number"
          ? secInfo.section.target
          : 0.45;
      for (var fi = 0; fi < fmtDef.feat.length; fi++) {
        var fp = PATTERN_MAP[fmtDef.feat[fi]];
        if (!fp || !usable(fp)) continue;
        if (fp.name === lastPattern) continue;
        if ((fp.minD || 0) > sectionTarget + 0.22 && levelIdx < 24) continue;
        var haveIt = false;
        for (var oj = 0; oj < options.length; oj++) {
          if (options[oj].name === fp.name) {
            haveIt = true;
            break;
          }
        }
        if (!haveIt) options.push(fp);
      }
    }
    var totalW = 0;
    var weights = [];
    for (var wi = 0; wi < options.length; wi++) {
      var w =
        1 + (options[wi].minD || 0) * (0.5 + Math.min(levelIdx, 12) * 0.45);
      // Per-level pattern affinity: each level favours its own mix of
      // patterns, so two levels at the same difficulty still play differently.
      w *= patternAffinity(options[wi].name);
      w *= formatWeight(options[wi].name);
      totalW += w;
      weights.push(totalW);
    }
    var roll = layoutRandom() * totalW;
    var pat = options[0];
    for (var si = 0; si < options.length; si++) {
      if (roll <= weights[si]) {
        pat = options[si];
        break;
      }
    }
    // Gates keep their teeth: when the section pool holds a gate pattern and
    // none has come for GATE_MAX_GAP seconds, this chunk becomes a gate.
    if (
      !pat.hasGate &&
      gateReady &&
      dist - lastGateDist >= speed * GATE_MAX_GAP
    ) {
      var gatePool = [];
      for (var gi = 0; gi < pool.length; gi++) {
        var gp = PATTERN_MAP[pool[gi]];
        if (gp && gp.hasGate) gatePool.push(gp);
      }
      if (gatePool.length)
        pat =
          gatePool[
            Math.floor(layoutRandom() * gatePool.length) % gatePool.length
          ];
    }
    lastPattern = pat.name;
    stats.patterns[pat.name] = (stats.patterns[pat.name] || 0) + 1;
    recentPatterns.push(pat.name);
    while (recentPatterns.length > 6) recentPatterns.shift();
    if (pat.hasGate) {
      lastGateDist = dist;
      lastBombDist = dist;
    }
    if (pat.hasBomb) lastBombDist = dist;
    var layout = pat.build();
    // Spawn just past the right edge of the world so obstacles enter from
    // off-screen on any width class (wide monitors get a wider world).
    var spawnX = Math.max(1360, world.w + 60);
    // Stop at the finish line: the last stretch of the course stays clear so
    // the approach to the portal is clean.
    var courseEnd = raceActive ? raceTrack : trackLen;
    if (
      !endlessActive &&
      dist + (spawnX - hero.x) + layout.w > courseEnd - FINISH_CLEAR_PX
    ) {
      nextChunkDist = Infinity;
      return;
    }

    materializeLayout(layout, spawnX, pat.name);
    var layoutPickups = layout.pickups || [];

    // A wall must never arrive without a grenade in hand: any chunk holding a
    // destructible wall gets a grenade refill in the clear approach gap just
    // before it. The gap is on the running line, so every runner passes it.
    if (pat.hasWall) {
      var approach = Math.max(
        70,
        Math.min(prevChunkGapPx * 0.55, speed * 0.78),
      );
      pickups.push({ kind: "ammo", x: spawnX - approach, y: GY - 64, age: 0 });
    }

    // A hidden golden star appears at each milestone, above the best treat.
    var starSlots = lv.starAt || [];
    if (starMark < starSlots.length && d >= starSlots[starMark]) {
      starMark++;
      var bestPk = null;
      for (i = 0; i < layoutPickups.length; i++) {
        if (!bestPk || layoutPickups[i].dy > bestPk.dy)
          bestPk = layoutPickups[i];
      }
      var starX = spawnX + (bestPk ? bestPk.dx : layout.w * 0.5);
      var starDy = (bestPk ? bestPk.dy : 176) + 26;
      pickups.push({ kind: "levelstar", x: starX, y: GY - starDy, age: 0 });
    }

    // One treat in the flat gap before the next chunk, plus theme props.
    var gapSec = lerp(lv.gapStart, lv.gapEnd, d);
    var gapPx = gapSec * speed;
    var gapMid = spawnX + layout.w + gapPx * 0.45;
    var treat = lv.pickup;
    gapCount++;
    if (gapCount === 1) {
      pickups.push({ kind: "fly", x: gapMid, y: GY - 150, age: 0 });
    } else if (gapCount === 2) {
      pickups.push({ kind: "pineapple", x: gapMid, y: GY - 74, age: 0 });
    } else {
      var r = layoutRandom();
      if (r < 0.1) {
        var bonusList = [
          "feather",
          "ammo",
          "heart",
          "buddy",
          "gem",
          "dashcell",
        ];
        var bonus =
          bonusList[
            Math.floor(layoutRandom() * bonusList.length) % bonusList.length
          ];
        pickups.push({ kind: bonus, x: gapMid, y: GY - 78, age: 0 });
      } else if (r < 0.34) {
        pickups.push({ kind: "fly", x: gapMid, y: GY - 152, age: 0 });
      } else if (r < 0.5) {
        pickups.push({ kind: "pineapple", x: gapMid, y: GY - 74, age: 0 });
      } else if (r < 0.7) {
        pickups.push({ kind: treat, x: gapMid - 64, y: GY - 84, age: 0 });
        pickups.push({ kind: treat, x: gapMid, y: GY - 130, age: 0 });
        pickups.push({ kind: treat, x: gapMid + 64, y: GY - 84, age: 0 });
      } else {
        for (var q = -1; q <= 2; q++) {
          pickups.push({
            kind: treat,
            x: gapMid - 84 + q * 56,
            y: GY - 70,
            age: 0,
          });
        }
      }
    }
    spawnProp(spawnX + layout.w + gapPx * 0.1);
    spawnProp(spawnX + layout.w + gapPx * 0.84);

    prevChunkGapPx = gapPx;
    nextChunkDist = dist + layout.w + gapPx;
  }
  function addScore(base) {
    combo++;
    comboTimer = 1.8;
    scorePop = 1;
    hudPulse = 1;
    var mult = 1 + Math.min(4, Math.floor(combo / 5));
    score += base * mult;
    return mult;
  }

  function collectPickup(i) {
    var p = pickups[i];
    pickups.splice(i, 1);
    var jf = juiceFactor();
    if (p.kind === "levelstar") {
      addScore(5);
      levelStarsCollected = Math.min(3, levelStarsCollected + 1);
      burstStars(p.x, p.y, Math.round(24 + jf * 4));
      addParticles(p.x, p.y, "#ffe066", Math.round(22 + jf * 3), {
        speed: 240,
      });
      addRing(p.x, p.y, "#ffe066", 12, 150 + jf * 12, 0.55, 9);
      addRing(p.x, p.y, "#ffffff", 6, 100 + jf * 8, 0.42, 5);
      addFloater(
        p.x,
        p.y - 34,
        T("floatStar", { n: levelStarsCollected }) + "!",
        "#ffe066",
      );
      zoomPulse = Math.max(zoomPulse, 0.026 + jf * 0.003);
      slowmo = Math.max(slowmo, 0.24);
      cameraRoll = -0.012;
      sfx.star();
      return;
    }
    if (p.kind === "pineapple") {
      addScore(R.pineapplePoints);
      var shielded = perkOn(0);
      if (shielded) shield = R.shieldSeconds;
      addParticles(p.x, p.y, "#ffd66b", Math.round(12 + jf * 3));
      addParticles(p.x, p.y, "#ff9ec2", Math.round(8 + jf));
      addParticles(p.x, p.y, "#9ee8c4", Math.round(8 + jf));
      addParticles(p.x, p.y, "#c9b6ff", Math.round(8 + jf));
      burstStars(p.x, p.y, Math.round(14 + jf * 3));
      addRing(p.x, p.y, "#ffd66b", 10, 110 + jf * 8, 0.45, 7);
      if (shielded) {
        addFloater(
          p.x,
          p.y - 28,
          T("floatShield", { pts: R.pineapplePoints }),
          "#ffe9a8",
        );
      } else {
        addFloater(p.x, p.y - 28, "+" + N(R.pineapplePoints), "#ffe9a8");
      }
      zoomPulse = Math.max(zoomPulse, 0.028);
      sfx.pineapple();
    } else if (p.kind === "fly") {
      addScore(R.flyPoints);
      var names = flyNames();
      var flyName = names[flyNamed % names.length];
      flyNamed++;
      if (trailFlies.length < 10) {
        trailFlies.push({
          x: hero.x - 20,
          y: hero.y,
          off: trailFlies.length * 1.7,
          name: flyName,
        });
      }
      addParticles(p.x, p.y, "#9fe8ff", Math.round(14 + jf * 2));
      addParticles(p.x, p.y, "#ffffff", Math.round(8 + jf), {
        shape: "star",
        rMin: 4,
        rMax: 8,
      });
      addRing(p.x, p.y, "#9fe8ff", 8, 90 + jf * 6, 0.4, 6);
      addFloater(
        p.x,
        p.y - 26,
        T("floatJoin", { name: flyName, pts: R.flyPoints }),
        "#c9f1ff",
      );
      zoomPulse = Math.max(zoomPulse, 0.018);
      sfx.fly();
    } else if (p.kind === "wing") {
      addScore(2);
      hero.flight = WING_TIME * (perkOn(8) ? 1.5 : 1);
      hero.grounded = false;
      hero.support = null;
      hero.vy = Math.min(hero.vy, -220 * gravityDir);
      addParticles(p.x, p.y, "#fff3c4", 16, { speed: 240, shape: "petal" });
      addParticles(p.x, p.y, "#ffffff", 8, { speed: 180, shape: "star" });
      addRing(p.x, p.y, "#ffe9a8", 10, 140, 0.45, 7);
      addFloater(p.x, p.y - 26, T("floatWings"), "#ffe9a8");
      zoomPulse = Math.max(zoomPulse, 0.02);
      sfx.star();
    } else if (p.kind === "feather") {
      addScore(2);
      hero.glideLeft = Math.max(hero.glideLeft, 0) + FEATHER_GLIDE;
      addParticles(p.x, p.y, "#bfe6ff", 14, { speed: 200, shape: "petal" });
      addParticles(p.x, p.y, "#ffffff", 8, { speed: 160, shape: "star" });
      addRing(p.x, p.y, "#bfe6ff", 8, 110, 0.4, 6);
      addFloater(p.x, p.y - 26, T("floatFeather"), "#c9f1ff");
      zoomPulse = Math.max(zoomPulse, 0.014);
      sfx.fly();
    } else if (p.kind === "ammo") {
      addScore(1);
      grenadeCharges = grenadeMax;
      grenadeRecharge = 0;
      addParticles(p.x, p.y, "#ffd08a", 14, { speed: 220 });
      addRing(p.x, p.y, "#ffd08a", 8, 100, 0.36, 5);
      addFloater(p.x, p.y - 26, T("floatAmmo"), "#ffd08a");
      sfx.pad();
    } else if (p.kind === "gem") {
      var gemMult = addScore(5);
      addParticles(p.x, p.y, "#7fe7ff", 18, { speed: 240, shape: "diamond" });
      addParticles(p.x, p.y, "#ffffff", 10, { speed: 190, shape: "spark" });
      addRing(p.x, p.y, "#7fe7ff", 10, 130, 0.42, 6);
      addFloater(
        p.x,
        p.y - 26,
        T("floatGem", { n: N(5 * gemMult) }),
        "#9fe8ff",
      );
      zoomPulse = Math.max(zoomPulse, 0.016);
      sfx.star();
    } else if (p.kind === "dashcell") {
      if (dashCharges < dashMax) {
        dashCharges = Math.min(dashMax, dashCharges + 1);
        if (dashCharges >= dashMax) dashRecharge = 0;
        dashChargeFx();
        addFloater(p.x, p.y - 26, T("floatDashCell"), "#9fe8ff");
      } else {
        addScore(2);
        addFloater(p.x, p.y - 26, "+" + N(2), "#9fe8ff");
      }
      addParticles(p.x, p.y, "#9fe8ff", 14, { speed: 230, shape: "spark" });
      addRing(p.x, p.y, "#9fe8ff", 8, 96, 0.34, 5);
      zoomPulse = Math.max(zoomPulse, 0.012);
      sfx.dashReady();
    } else if (p.kind === "heart") {
      if (endlessActive || raceActive) {
        hearts = Math.min(maxHearts, hearts + 1);
        addFloater(p.x, p.y - 26, T("floatHeartPickup"), "#ff9ec2");
      } else {
        addScore(2);
        addFloater(p.x, p.y - 26, "+" + N(2), "#ff9ec2");
      }
      addParticles(p.x, p.y, "#ff9ec2", 16, { speed: 220, shape: "heart" });
      addRing(p.x, p.y, "#ff9ec2", 10, 120, 0.42, 6);
      zoomPulse = Math.max(zoomPulse, 0.016);
      sfx.pineapple();
    } else if (p.kind === "buddy") {
      addScore(1);
      var bnames = flyNames();
      var bname = bnames[flyNamed % bnames.length];
      flyNamed++;
      if (trailFlies.length < 10) {
        trailFlies.push({
          x: hero.x - 20,
          y: hero.y,
          off: trailFlies.length * 1.7,
          name: bname,
        });
      }
      var broll = Math.random();
      var bkind = broll < 0.34 ? "magnet" : broll < 0.67 ? "bubble" : "bomber";
      if (bkind === "magnet") {
        buddy.magnet = 8;
        addFloater(
          p.x,
          p.y - 26,
          T("floatBuddyMagnet", { name: bname }),
          "#ffe08a",
        );
      } else if (bkind === "bubble") {
        bubble = 1;
        addFloater(
          p.x,
          p.y - 26,
          T("floatBuddyBubble", { name: bname }),
          "#bfe6ff",
        );
      } else {
        buddy.bomber = 8;
        buddy.bomberTick = 0.35;
        addFloater(
          p.x,
          p.y - 26,
          T("floatBuddyBomber", { name: bname }),
          "#ffd08a",
        );
      }
      addParticles(p.x, p.y, "#ffe9a8", 16, { speed: 240, shape: "star" });
      addRing(p.x, p.y, "#ffe9a8", 9, 120, 0.42, 6);
      zoomPulse = Math.max(zoomPulse, 0.018);
      sfx.fly();
      sfx.sushi();
    } else {
      var mult = addScore(R.sushiPoints);
      addParticles(p.x, p.y, "#fff3c4", Math.round(12 + jf * 2), {
        speed: 170,
      });
      addParticles(p.x, p.y, css(PAL.accent), Math.round(5 + jf * 2));
      addParticles(p.x, p.y, "#ffffff", Math.round(5 + jf), {
        shape: "star",
        rMin: 4,
        rMax: 7,
      });
      addRing(p.x, p.y, css(PAL.accent), 6, 54 + jf * 5, 0.32, 4);
      addFloater(p.x, p.y - 24, "+" + N(R.sushiPoints), "#fff3c4");
      if (combo > 0 && combo % 5 === 0) {
        addFloater(
          hero.x,
          hero.y - 66,
          T("floatCombo", { mult: mult }),
          "#ffe066",
        );
        burstStars(hero.x, hero.y, 10);
        zoomPulse = Math.max(zoomPulse, 0.02);
      }
      if (currentLevel().theme === "jazz") sfx.sax();
      else sfx.sushi();
    }
  }

  function guardianSave() {
    guardian.active = false;
    guardian.flee = 1.25;
    guardian.fx = hero.x - 44;
    guardian.fy = hero.y - 54;
    invuln = Math.max(invuln, 1.2);
    shake = Math.max(shake, 0.16);
    hudShake = Math.max(hudShake, 0.14);
    addParticles(hero.x, hero.y, "#9fe8ff", 26);
    burstStars(hero.x, hero.y, 14);
    addRing(hero.x, hero.y, "#9fe8ff", 10, 140, 0.5, 8);
    addFloater(
      hero.x,
      hero.y - 48,
      T("floatSave", { name: guardian.name }),
      "#c9f1ff",
    );
    zoomPulse = Math.max(zoomPulse, 0.014);
    cameraRoll = 0.012;
    slowmo = Math.max(slowmo, 0.12);
    sfx.fly();
  }

  // Shared hit feedback: a yelp, a hard camera kick, a burst of comic spikes
  // and stars around the hero, a red edge pulse and the hero's pain face.
  function playHitFeedback(color, kind) {
    var col = color || "#ff5d6f";
    hurtFx = HURT_FX_MAX;
    hitFxSeq++;
    lastHitKind = kind || "hit";
    shake = Math.max(shake, 0.42);
    hudShake = Math.max(hudShake, 0.3);
    flashCol = col;
    flash = Math.max(flash, 0.3);
    zoomPulse = Math.max(zoomPulse, 0.028 + juiceFactor() * 0.004);
    cameraRoll = (Math.random() < 0.5 ? -1 : 1) * 0.055;
    sfx.pain();
    addFloater(hero.x, hero.y - 152, T("floatOuch"), "#ffd0d8");
  }

  // A hit in solo play (levels and tutorial) never kills: the hero is thrown
  // back a lot along the course and then keeps running from there.
  function startKnockback(pushPx, color) {
    if (perkOn(2)) pushPx = Math.round(pushPx * 0.7); // Lucky Bounce perk
    if (endlessActive)
      pushPx = Math.round(pushPx * Math.pow(0.75, endlessUp("bounce")));
    knockbackLeft = Math.max(knockbackLeft, pushPx);
    invuln = Math.max(invuln, pushPx / KNOCKBACK_SPEED + 0.7);
    heartJiggle = 0.6;
    combo = 0;
    comboTimer = 0;
    dashTimer = 0;
    hero.sx = 1.28;
    hero.sy = 0.74;
    hero.vy = -430;
    hero.grounded = false;
    hero.support = null;
    hero.jumpsUsed = 2;
    hero.flip = 0;
    hero.rot = 0;
    playHitFeedback(color || "#ff5d6f", "knockback");
    addParticles(hero.x, hero.y, color || "#ff8a6e", 26);
    addParticles(hero.x, hero.y, "#ffd0d8", 12, {
      shape: "star",
      rMin: 4,
      rMax: 8,
      speed: 260,
    });
    addParticles(hero.x, hero.y, color || "#ff8a6e", 10, { speed: 320 });
    addFloater(hero.x, hero.y - 96, T("floatKnock"), "#ffb0b0");
  }

  function hurtHero(source, force, pushMult) {
    var mult = pushMult || 1;
    if (source) {
      lastHazard = {
        type: source.type,
        pat: source.pat || "",
        x: Math.round(source.x),
        time: round(elapsed),
        section: sectionIdx + 1,
      };
    }
    if (!force) {
      if (shield > 0 || invuln > 0) return;
      if (bubble > 0) {
        popBubble();
        return;
      }
      if (guardian.active) {
        guardianSave();
        return;
      }
    }
    if (endlessActive) {
      // Endless: hearts are the lives. A hit costs one heart and throws the
      // hero back; the last heart ends the run.
      hearts--;
      heartJiggle = 0.6;
      if (hearts <= 0) {
        hearts = 0;
        playHitFeedback("#ff5d6f", "ko");
        endlessGameOver();
        return;
      }
      startKnockback(Math.round(KNOCKBACK_PX * mult), "#ff5d6f");
      return;
    }
    if (!raceActive) {
      // No death: thrown back instead.
      startKnockback(Math.round(KNOCKBACK_PX * mult), "#ff5d6f");
      return;
    }
    // Online race: hits cost a heart, then a short wipeout stun.
    hearts--;
    heartJiggle = 0.6;
    combo = 0;
    comboTimer = 0;
    invuln = 1.5;
    raceStun = Math.max(raceStun, 0.34);
    hero.sx = 1.25;
    hero.sy = 0.76;
    playHitFeedback("#ff5d6f", "race");
    addParticles(hero.x, hero.y, "#ff8a6e", 24);
    addParticles(hero.x, hero.y, "#ffd0d8", 12, {
      shape: "star",
      rMin: 4,
      rMax: 8,
      speed: 260,
    });
    addRing(hero.x, hero.y, "#ff8a6e", 12, 150, 0.5, 9);
    addRing(hero.x, hero.y, "#ffffff", 6, 90, 0.32, 4);
    addParticles(hero.x, hero.y, "#ff8a6e", 10, { speed: 320 });
    if (!hero.grounded) {
      hero.vy = Math.min(hero.vy, -340);
    } else {
      hero.vy = -380;
      hero.grounded = false;
      hero.support = null;
      hero.jumpsUsed = 2;
    }
    if (hearts <= 0) {
      hearts = 0;
      raceWipeouts++;
      hearts = maxHearts;
      raceStun = Math.max(raceStun, 1.25);
      invuln = Math.max(invuln, 1.6);
      addFloater(hero.x, hero.y - 74, T("raceWipeout"), "#ffb3c7");
    }
  }

  function overPit(x) {
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      if (o.type === "pit" && x > o.x + 4 && x < o.x + o.w - 4) return o;
    }
    return null;
  }

  function launchPad(pad) {
    pad.hit = 0.28;
    hero.vy = -PAD_LAUNCH;
    hero.grounded = false;
    hero.support = null;
    hero.jumpsUsed = 1;
    hero.rot = 0;
    hero.flip = 0;
    hero.glideLeft = glideSeconds();
    hero.sx = 0.78;
    hero.sy = 1.28;
    var jf = juiceFactor();
    puff(hero.x, GY - 4, "#ffffff", 14);
    burstStars(hero.x, hero.y + 16, Math.round(16 + jf * 3));
    addParticles(hero.x, GY - 10, css(PAL.accent), 16 + Math.round(jf * 3), {
      speed: 280,
      grav: 160,
    });
    addRing(hero.x, GY - 8, css(PAL.accent), 10, 130 + jf * 16, 0.46, 8);
    addRing(hero.x, GY - 8, "#ffffff", 6, 86 + jf * 10, 0.34, 4);
    zoomPulse = Math.max(zoomPulse, 0.016 + jf * 0.0025);
    cameraRoll = 0.012;
    slowmo = Math.max(slowmo, 0.08);
    addFloater(hero.x, hero.y - 44, T("floatPad"), "#ffe066");
    sfx.pad();
  }

  function pitFall(pit) {
    lastHazard = {
      type: "pit",
      pat: (pit && pit.pat) || "",
      x: pit ? Math.round(pit.x) : 0,
      time: round(elapsed),
      section: sectionIdx + 1,
    };
    // A dash-gate pit is only safe mid-dash: post-hit invulnerability or a
    // shield must not let a player bounce across a gate without dashing.
    var safe = pit && pit.gate ? dashTimer > 0 : invuln > 0 || shield > 0;
    if (!safe) {
      if (guardian.active) {
        guardianSave();
      } else if (endlessActive) {
        // Endless: a pit costs a heart and throws the hero back.
        hearts--;
        heartJiggle = 0.6;
        if (hearts <= 0) {
          hearts = 0;
          playHitFeedback("#8fd9ff", "ko");
          endlessGameOver();
          return;
        }
        var intoE = pit ? Math.max(0, hero.x - pit.x) : 60;
        startKnockback(clamp(260 + intoE, 280, 800), "#8fd9ff");
        addFloater(hero.x, hero.y - 56, T("floatSplash"), "#bfe6ff");
        addRing(hero.x, GY + 10, "#8fd9ff", 16, 180, 0.55, 10);
        addParticles(hero.x, GY + 20, "#8fd9ff", 30, { speed: 340, grav: 300 });
      } else if (!raceActive) {
        // No death: splash out and get thrown back to before the pit edge.
        var into = pit ? Math.max(0, hero.x - pit.x) : 60;
        startKnockback(clamp(260 + into, 280, 800), "#8fd9ff");
        addFloater(hero.x, hero.y - 56, T("floatSplash"), "#bfe6ff");
        addRing(hero.x, GY + 10, "#8fd9ff", 16, 180, 0.55, 10);
        addParticles(hero.x, GY + 20, "#8fd9ff", 30, { speed: 340, grav: 300 });
      } else {
        // Online race: hearts, then a short wipeout stun.
        hearts--;
        heartJiggle = 0.6;
        combo = 0;
        comboTimer = 0;
        invuln = 1.5;
        raceStun = Math.max(raceStun, 0.34);
        hero.sx = 1.25;
        hero.sy = 0.76;
        playHitFeedback("#8fd9ff", "splash");
        addFloater(hero.x, hero.y - 42, T("floatSplash"), "#bfe6ff");
        addRing(hero.x, GY + 10, "#8fd9ff", 16, 180, 0.55, 10);
        addParticles(hero.x, GY + 20, "#8fd9ff", 30, { speed: 340, grav: 300 });
        if (hearts <= 0) {
          hearts = 0;
          raceWipeouts++;
          hearts = maxHearts;
          raceStun = Math.max(raceStun, 1.25);
          invuln = Math.max(invuln, 1.6);
          addFloater(hero.x, hero.y - 74, T("raceWipeout"), "#ffb3c7");
        }
      }
    }
    hero.y = Math.min(hero.y, GY + 52);
    hero.vy = -960;
    hero.grounded = false;
    hero.support = null;
    hero.jumpsUsed = 2;
    hero.rot = 0;
    hero.flip = 0;
    hero.sx = Math.max(hero.sx, 1.12);
    hero.sy = Math.min(hero.sy, 0.88);
    addParticles(hero.x, GY + 34, "#a8dcff", 18, { speed: 260, grav: 280 });
    addParticles(hero.x, GY + 30, "#ffffff", 6, {
      shape: "star",
      rMin: 4,
      rMax: 7,
    });
    zoomPulse = Math.max(zoomPulse, 0.008);
  }

  /* 7b. WILD MECHANICS — grenades, walls, bombs, gravity, wings, buddies. */
  function grenadeMaxFor() {
    return (
      GRENADE_MAX +
      (perkOn(6) ? 1 : 0) +
      (endlessActive && endless ? endlessUp("grenade") : 0)
    );
  }
  function grenadeRechargeTime() {
    var t = GRENADE_RECHARGE;
    if (perkOn(6)) t *= 0.7; // Grenadier perk
    if (endlessActive) t *= Math.pow(0.82, endlessUp("grenade"));
    return t;
  }
  function grenadeReadyFx() {
    addRing(hero.x, hero.y, "#ffd66b", 4, 44, 0.24, 3);
    if (sfx.bubble) sfx.bubble();
    else sfx.dashReady && sfx.dashReady();
  }
  function tryGrenade() {
    if (phase !== "playing" || paused) return;
    if (window.__grenadeLocked) return; // test hook
    if (knockbackLeft > 0) return;
    if (hero.swim) return;
    if (grenadeCharges <= 0) return;
    grenadeCharges--;
    if (grenadeRecharge <= 0) grenadeRecharge = grenadeRechargeTime();
    throwGrenade(hero.x, hero.y, true);
  }
  function buddyBombThrow() {
    if (phase !== "playing") return;
    if (!nearestGrenadeTarget(hero.x + 40)) return;
    throwGrenade(hero.x + 46, hero.y - 24 * gravityDir, false);
  }
  function nearestGrenadeTarget(fromX) {
    var range = GRENADE_RANGE * speed;
    var target = null;
    var bestDx = 1e9;
    for (var i = 0; i < obstacles.length; i++) {
      var ob = obstacles[i];
      var live =
        (ob.type === "wall" && ob.hp > 0 && !ob.dead) ||
        (ob.type === "enemy" && ob.alive !== false);
      if (!live) continue;
      var cx = ob.x + ob.w * 0.5;
      var dx = cx - fromX;
      if (dx < 44 || dx > range) continue;
      if (dx < bestDx) {
        bestDx = dx;
        target = ob;
      }
    }
    return target;
  }
  // Lob a grenade at the nearest live target ahead (a wall, an enemy or an
  // idle bomb) or at a spot a short way ahead when there is none. The fuse is
  // timed so the blast lands on the target where it will be at detonation.
  function throwGrenade(fromX, fromY, byHero) {
    var target = nearestGrenadeTarget(fromX);
    var flight, tx, ty, dxUsed;
    if (target) {
      var cx = target.x + target.w * 0.5;
      dxUsed = cx - fromX;
      var extra =
        target.type === "enemy" && target.kind === "roller" ? speed * 0.55 : 0;
      flight = clamp(dxUsed / (speed * 2.6), 0.2, 0.92);
      tx = cx - (speed + extra) * flight;
      ty =
        target.type === "bomb"
          ? target.y + target.h * 0.5
          : target.type === "enemy"
            ? target.y + target.h * 0.5
            : target.y + Math.min(100, target.h * 0.5);
    } else {
      flight = 0.5;
      dxUsed = speed * 0.9;
      tx = fromX + speed * 0.5;
      ty = GY - 24;
    }
    var sx = fromX + 22;
    var sy = fromY - 26 * gravityDir;
    grenades.push({
      sx: sx,
      sy: sy,
      tx: tx,
      ty: ty,
      x: sx,
      y: sy,
      t: 0,
      dur: flight,
      arc: clamp(dxUsed * 0.16, 64, 170),
      spin: 0,
      byHero: !!byHero,
    });
    if (byHero) {
      hero.sx = Math.max(hero.sx, 1.14);
      hero.sy = Math.min(hero.sy, 0.9);
      stats.grenades++;
    }
    addParticles(sx, sy, "#ffe9a8", 7, { speed: 150 });
    if (sfx.grenade) sfx.grenade();
  }
  function updateGrenades(dt) {
    for (var i = grenades.length - 1; i >= 0; i--) {
      var g = grenades[i];
      g.t += dt;
      g.spin += dt * 11;
      var u = clamp(g.t / g.dur, 0, 1);
      g.x = lerp(g.sx, g.tx, u);
      g.y = lerp(g.sy, g.ty, u) - Math.sin(u * Math.PI) * g.arc;
      if (g.t >= g.dur) {
        grenades.splice(i, 1);
        explodeGrenadeAt(g.x, g.y, true);
      }
    }
    for (var e = explosions.length - 1; e >= 0; e--) {
      explosions[e].age += dt;
      if (explosions[e].age >= explosions[e].life) explosions.splice(e, 1);
    }
  }
  function explodeGrenadeAt(x, y, chainBombs) {
    var jf = juiceFactor();
    explosions.push({
      x: x,
      y: y,
      age: 0,
      life: 0.5,
      r: GRENADE_BLAST,
      col: "#ffbe55",
    });
    addRing(x, y, "#ffbe55", 16, GRENADE_BLAST * 2.2, 0.5, 12);
    addRing(x, y, "#ffffff", 8, GRENADE_BLAST * 1.4, 0.36, 6);
    addParticles(x, y, "#ffbe55", Math.round(24 + jf * 4), {
      speed: 320,
      grav: 150,
    });
    addParticles(x, y, "#ff7a59", Math.round(14 + jf * 2), {
      speed: 250,
      shape: "diamond",
    });
    addParticles(x, y, "#ffffff", 10, { speed: 220, shape: "spark" });
    shake = Math.max(shake, 0.2);
    hudShake = Math.max(hudShake, 0.16);
    zoomPulse = Math.max(zoomPulse, 0.013);
    if (sfx.boom) sfx.boom();
    for (var i = obstacles.length - 1; i >= 0; i--) {
      var ob = obstacles[i];
      if (ob.dead) continue;
      var cx = ob.x + ob.w * 0.5;
      var cy = ob.y + ob.h * 0.5;
      var dist = Math.sqrt((cx - x) * (cx - x) + (cy - y) * (cy - y));
      if (ob.type === "wall" && ob.hp > 0) {
        if (dist < GRENADE_BLAST + ob.w * 0.5 + 24) damageWall(ob);
      } else if (ob.type === "enemy" && ob.alive !== false) {
        if (dist < GRENADE_BLAST + 14) killEnemy(ob);
      } else if (ob.type === "bomb" && !ob.boom && chainBombs) {
        if (dist < GRENADE_BLAST + 12 && (ob.fuse < 0 || ob.fuse > 0.07))
          ob.fuse = 0.07;
      }
    }
    addFloater(x, Math.max(40, y - 30), T("floatBoom"), "#ffd08a");
  }
  function damageWall(ob) {
    ob.hp--;
    if (ob.hp > 0) {
      addParticles(ob.x + ob.w * 0.5, ob.y + 70, "#c9b6ff", 14, { speed: 260 });
      return;
    }
    ob.dead = true;
    stats.wallsBlasted++;
    for (var k = 0; k < 28; k++) {
      particles.push({
        x: ob.x + rand(0, ob.w),
        y: ob.y + rand(100, ob.h),
        vx: rand(-260, 140),
        vy: rand(-420, -80),
        life: rand(0.5, 1.0),
        age: 0,
        color: k % 3 === 0 ? "#ffd08a" : k % 3 === 1 ? "#c9b6ff" : "#fff3c4",
        r: rand(8, 18),
        shape: "diamond",
        rot: rand(0, TAU),
        spin: rand(-9, 9),
        grav: 900,
      });
    }
    if (hero.support === ob) hero.support = null;
    addScore(2);
    addFloater(ob.x + ob.w * 0.5, ob.y + 110, T("floatWall"), "#ffe066");
    zoomPulse = Math.max(zoomPulse, 0.01);
  }
  function killEnemy(ob) {
    if (ob.alive === false) return;
    ob.alive = false;
    ob.dead = true;
    stats.enemiesBlasted++;
    var cx = ob.x + ob.w * 0.5;
    var cy =
      ob.kind === "drone"
        ? ob.y + (ob.bob || 0) + ob.h * 0.5
        : ob.y + ob.h * 0.5;
    addScore(3);
    burstStars(cx, cy, 16);
    addParticles(cx, cy, "#ff8a6e", 18, { speed: 280 });
    addRing(cx, cy, "#ffe066", 8, 110, 0.4, 6);
    addFloater(cx, cy - 20, "+" + N(3), "#ffe066");
  }
  function setGravityDir(dir) {
    dir = dir < 0 ? -1 : 1;
    if (gravityDir === dir) return;
    gravityDir = dir;
    hero.grounded = false;
    hero.support = null;
    hero.coyote = 0;
    hero.jumpsUsed = 1;
    hero.flip = 0;
    hero.rot = 0;
    hero.glideLeft = 0;
    addRing(hero.x, hero.y, dir < 0 ? "#9fe8ff" : "#ffb3c7", 14, 220, 0.5, 9);
    addParticles(hero.x, hero.y, dir < 0 ? "#9fe8ff" : "#ffb3c7", 22, {
      speed: 280,
    });
    zoomPulse = Math.max(zoomPulse, 0.014);
    slowmo = Math.max(slowmo, 0.06);
    if (sfx.flip) sfx.flip();
    else sfx.djump();
  }
  function detonateBomb(ob) {
    if (ob.boom) return;
    ob.boom = 0.42;
    ob.fuse = -1;
    stats.bombsBlasted++;
    var cx = ob.x + ob.w * 0.5;
    var cy = ob.y + ob.h * 0.5;
    explosions.push({
      x: cx,
      y: cy,
      age: 0,
      life: 0.45,
      r: BOMB_BLAST,
      col: "#ff8a6e",
    });
    addRing(cx, cy, "#ff8a6e", 14, BOMB_BLAST * 2.2, 0.45, 10);
    addRing(cx, cy, "#ffe066", 8, BOMB_BLAST * 1.5, 0.34, 6);
    addParticles(cx, cy, "#ff8a6e", 26, { speed: 320, grav: 140 });
    addParticles(cx, cy, "#ffe066", 12, { speed: 260, shape: "spark" });
    // A bomb blast stays local: no full-screen flash, only the blast circle,
    // ring, particles and a light camera shake. (A hit still flashes red.)
    shake = Math.max(shake, 0.16);
    hudShake = Math.max(hudShake, 0.16);
    zoomPulse = Math.max(zoomPulse, 0.013);
    if (sfx.boom) sfx.boom();
    var blast = BOMB_BLAST * (perkOn(7) ? 0.85 : 1);
    var d = Math.sqrt(
      (hero.x - cx) * (hero.x - cx) + (hero.y - cy) * (hero.y - cy),
    );
    if (d < blast) hurtHero(ob, false, perkOn(7) ? 0.55 : 1);
  }
  // Per-frame hazard pass: bomb triggers and fuses, enemy behaviours, gravity
  // portals switching the hero's gravity when crossed.
  function updateHazards(dt) {
    for (var i = obstacles.length - 1; i >= 0; i--) {
      var ob = obstacles[i];
      if (ob.dead) {
        ob.goneT = (ob.goneT || 0) + dt;
        if (ob.goneT > 0.2) obstacles.splice(i, 1);
        continue;
      }
      // Crumble decks: count down once landed on, then drop off the track.
      if (ob.type === "block" && ob.crumbleFall > 0) {
        ob.crumbleFall += dt;
        ob.crumbleVy += 2400 * dt;
        ob.y += ob.crumbleVy * dt;
        if (ob.crumbleFall > 0.8) ob.dead = true;
        continue;
      }
      if (ob.type === "block" && ob.crumble && ob.crumbleT > 0) {
        ob.crumbleT -= dt;
        if (ob.crumbleT <= 0) {
          ob.crumbleT = 0;
          if (hero.support === ob) {
            hero.grounded = false;
            hero.support = null;
            hero.coyote = JUMP_COYOTE * 0.5;
          }
          startCrumbleFall(ob);
        }
        continue;
      }
      // Sliding saws patrol their rail left and right.
      if (ob.type === "saw" && ob.slideAmp) {
        ob.x =
          ob.baseX +
          Math.sin(anim * ob.slidePeriod + ob.slidePhase) * ob.slideAmp;
      }
      if (ob.type === "bomb") {
        if (ob.boom) {
          ob.boom -= dt;
          if (ob.boom <= 0) ob.dead = true;
          continue;
        }
        if (ob.fuse < 0) {
          if (
            ob.x - hero.x <= speed * BOMB_TRIGGER &&
            ob.x + ob.w > hero.x - 12
          )
            ob.fuse = BOMB_FUSE;
        } else {
          ob.fuse -= dt;
          if (ob.fuse <= 0) detonateBomb(ob);
        }
      } else if (ob.type === "enemy" && ob.alive !== false) {
        if (ob.kind === "roller") {
          ob.x -= speed * 0.55 * dt;
          ob.spin = (ob.spin || 0) + dt * 9;
        } else if (ob.kind === "hopper") {
          // A real hop: half the cycle resting on the ground, half in the air.
          ob.hopT = (ob.hopT || 0) + dt;
          var hop = Math.sin(ob.hopT * 3.4 + ob.phase);
          ob.y = ob.baseY - Math.max(0, hop) * 62;
        } else if (ob.kind === "drone") {
          var tgt = clamp(hero.y - 34, CEIL_Y + 56, GY - 112);
          ob.y += (tgt - ob.y) * (1 - Math.exp(-dt * 3.2));
          ob.bob = Math.sin(anim * 7 + ob.phase) * 6;
        }
      } else if (ob.type === "grav" && !ob.fired) {
        if (hero.x >= ob.x + ob.w * 0.5) {
          ob.fired = true;
          setGravityDir(ob.dir);
        }
      }
    }
  }
  // Start the countdown for a whole contiguous crumble deck at once, so the
  // deck gives way together instead of re-arming block by block underfoot.
  function armCrumbleDeck(blk) {
    if (blk.crumbleT > 0 || blk.crumbleFall > 0) return;
    var deck = [blk];
    blk.crumbleT = CRUMBLE_TIME;
    var grew = true;
    while (grew) {
      grew = false;
      for (var i = 0; i < obstacles.length; i++) {
        var o = obstacles[i];
        if (
          o.type !== "block" ||
          !o.crumble ||
          o.crumbleT > 0 ||
          o.crumbleFall > 0
        )
          continue;
        if (Math.abs(o.y - blk.y) > 1 || o.h !== blk.h) continue;
        for (var d = 0; d < deck.length; d++) {
          var rightEdge = deck[d].x + deck[d].w;
          if (
            (o.x >= rightEdge - 2 && o.x <= rightEdge + 6) ||
            (o.x + o.w >= deck[d].x - 6 && o.x + o.w <= deck[d].x + 2)
          ) {
            deck.push(o);
            o.crumbleT = CRUMBLE_TIME;
            grew = true;
            break;
          }
        }
      }
    }
  }
  function startCrumbleFall(ob) {
    if (ob.crumbleFall > 0) return;
    ob.crumbleFall = 0.001;
    ob.crumbleVy = -40;
    stats.crumbles = (stats.crumbles || 0) + 1;
    addParticles(ob.x + ob.w / 2, ob.y + 12, "#ffcf8a", 14, {
      speed: 210,
      grav: 700,
      shape: "diamond",
    });
    addRing(ob.x + ob.w / 2, ob.y + ob.h / 2, "#ffcf8a", 6, 70, 0.3, 4);
    if (sfx.crumble) sfx.crumble();
  }
  // First-sight mechanic tips: the first time a hazard type enters the screen
  // outside the tutorial, show a short tip pill naming the move that beats it.
  function updateHintToast(dt) {
    if (hintToast) {
      hintToast.t -= dt;
      if (hintToast.t <= 0) hintToast = null;
    }
    if (phase !== "playing" || tutorialActive || raceActive || endlessRace)
      return;
    for (var i = 0; i < obstacles.length; i++) {
      var ob = obstacles[i];
      if (ob.dead || ob.x + ob.w < hero.x - 40 || ob.x > world.w + 80) continue;
      var key = null;
      if (ob.type === "bar") key = "slide";
      else if (ob.type === "wall" && ob.hp > 0) key = "wall";
      else if (ob.type === "bomb") key = "bomb";
      else if (ob.type === "enemy") key = "enemy";
      else if (ob.type === "water") key = "water";
      else if (ob.type === "grav") key = "grav";
      if (!key || hintsSeen[key]) continue;
      hintsSeen[key] = 1;
      saveProgress();
      hintToast = { key: key, t: 3.4 };
      break;
    }
  }
  function popBubble() {
    bubble = 0;
    invuln = Math.max(invuln, 0.9);
    addRing(hero.x, hero.y, "#bfe6ff", 10, 160, 0.42, 8);
    addParticles(hero.x, hero.y, "#bfe6ff", 24, { speed: 270 });
    addFloater(hero.x, hero.y - 52, T("floatBubble"), "#bfe6ff");
    if (sfx.bubble) sfx.bubble();
    else sfx.fly();
  }

  /* 8. UPDATE */
  function update(dt) {
    PAL = activePalette();
    anim += dt;
    if (shotMode) return; // frozen frame for visual QA
    if (restartGuard > 0) restartGuard -= dt;
    if (flash > 0) flash = Math.max(0, flash - dt);
    if (hurtFx > 0) hurtFx = Math.max(0, hurtFx - dt);
    if (eventFlash > 0) eventFlash = Math.max(0, eventFlash - dt * 2.5);
    if (hudShake > 0) hudShake = Math.max(0, hudShake - dt);
    if (bannerTimer > 0) {
      bannerTimer = Math.max(0, bannerTimer - dt);
      bannerElapsed += dt;
    }
    if (zoomPulse > 0) zoomPulse = Math.max(0, zoomPulse - dt * 0.15);
    if (scorePop > 0) scorePop = Math.max(0, scorePop - dt * 4);
    if (hudPulse > 0) hudPulse = Math.max(0, hudPulse - dt * 3);
    if (heartJiggle > 0) heartJiggle = Math.max(0, heartJiggle - dt * 1.8);
    shownScore += (score - shownScore) * (1 - Math.exp(-dt * 14));
    if (Math.abs(score - shownScore) < 0.4) shownScore = score;
    cameraRoll += (0 - cameraRoll) * (1 - Math.exp(-dt * 9));
    beatFlash = Math.max(0, 1 - ((anim * 2.14) % 1) * 3.2);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }
    if (guardian.flee > 0) {
      guardian.flee -= dt;
      guardian.fx += 360 * dt;
      guardian.fy -= 230 * dt;
    }
    hero.sx += (1 - hero.sx) * (1 - Math.exp(-dt * 13));
    hero.sy += (1 - hero.sy) * (1 - Math.exp(-dt * 13));
    updateParticles(dt);
    updateFloaters(dt);
    updateTrailFlies(dt);
    updateTrail(dt);
    updateAmbient(dt);
    updateRaceGhosts(dt);
    for (var i = 0; i < pickups.length; i++) pickups[i].age += dt;

    if (phase !== "playing") {
      hudTimerUrgent = false;
      // Gentle idle scroll behind the overlays, except on the solo win screen:
      // that frame is held still so the gate the hero went through stays put.
      if (!heroInPortal()) dist += 26 * dt;
      return;
    }

    if (finishFxTimer > 0) {
      updateFinishFx(dt);
      return;
    }

    if (raceStun > 0) raceStun = Math.max(0, raceStun - dt);
    elapsed += dt;
    if (!raceActive && !endlessActive) time = Math.max(0, time - dt);
    hudTimerUrgent =
      !endlessActive && !tutorialActive && time > 0 && time <= 10;
    if (tutorialActive) updateTutorial(dt);

    // Endless tiers: every new tier grants an upgrade and, with it, new speed.
    if (endlessActive && endless) {
      var tierNow = endlessTierOf(elapsed);
      while (tierNow > endless.tier) {
        endless.tier++;
        grantEndlessUpgrade(endless.tier);
      }
      if (endlessLevelCache && endlessLevelCache.tier !== tierNow) {
        endlessLevelCache = null; // new theme palette and track
        if (audio && music.playing) musicStart();
      }
    }

    var lv = currentLevel();
    var d = currentProgress();
    speed = endlessActive
      ? endlessSpeed()
      : lerp(lv.speedStart, lv.speedEnd, d);
    var jf = juiceFactor();
    // Dash: a short invulnerable burst that rushes the world past the hero.
    if (dashTimer > 0) {
      dashTimer -= dt;
      dashPuff();
      dashTrail.push({
        x: hero.x,
        y: hero.y,
        age: 0,
        life: 0.3,
        sx: hero.sx,
        sy: hero.sy,
      });
      if (dashTrail.length > 16) dashTrail.shift();
      for (var ds = 0; ds < 3; ds++) {
        dashStreaks.push({
          x: hero.x - rand(0, 80),
          y: hero.y + rand(-62, 62),
          len: rand(110, 280),
          w: rand(2, 5.5),
          life: rand(0.16, 0.32),
          age: 0,
          col: Math.random() < 0.35 ? "#ffffff" : "#2bb3f0",
        });
      }
      if (dashStreaks.length > 150)
        dashStreaks.splice(0, dashStreaks.length - 150);
    } else if (dashCharges < dashMax) {
      dashRecharge -= dt;
      if (dashRecharge <= 0) {
        dashCharges++;
        dashRecharge = dashCharges < dashMax ? dashRechargeTime() : 0;
        dashChargeFx();
      }
    }
    if (grenadeCharges < grenadeMax) {
      grenadeRecharge -= dt;
      if (grenadeRecharge <= 0) {
        grenadeCharges++;
        grenadeRecharge =
          grenadeCharges < grenadeMax ? grenadeRechargeTime() : 0;
        grenadeReadyFx();
      }
    }
    var dashMult = dashTimer > 0 ? DASH_MULT : 1;
    var scroll = speed * dashMult * dt;
    if (raceActive) {
      if (raceStun > 0) scroll = 0;
      time = Math.max(0, (raceTrack - dist) / Math.max(1, speed));
    }
    if (knockbackLeft > 0) {
      // Thrown back: the world rushes backward instead of forward.
      var kbStep = Math.min(knockbackLeft, KNOCKBACK_SPEED * dt);
      knockbackLeft -= kbStep;
      scroll = -kbStep;
    }
    dist += scroll;
    // Dash afterimages stream backwards with the rushing world.
    for (var dti = dashTrail.length - 1; dti >= 0; dti--) {
      var dg = dashTrail[dti];
      dg.age += dt;
      dg.x -= scroll * 0.55;
      if (dg.age >= dg.life) dashTrail.splice(dti, 1);
    }
    for (var dsi = dashStreaks.length - 1; dsi >= 0; dsi--) {
      var dst = dashStreaks[dsi];
      dst.age += dt;
      dst.x -= scroll * 1.12;
      if (dst.age >= dst.life) dashStreaks.splice(dsi, 1);
    }
    if (raceActive && dist >= raceTrack) {
      dist = raceTrack;
      time = 0;
      finishRaceLocal();
      return;
    }
    if (!raceActive && !endlessActive) {
      // The portal stands at the end of the fixed course. It opens for the
      // last stretch and never moves except with the ground.
      var toFinish = trackLen - dist;
      if (!gateShown && toFinish <= FINISH_GATE_LEAD) gateShown = true;
      if (gateShown) {
        gateRemaining = Math.max(0, toFinish);
        if (gateRemaining <= 0) {
          time = 0;
          beginFinishSequence(tutorialActive ? "tutorial" : "solo");
          return;
        }
      }
      if (time <= 0) {
        // Out of time before the portal: the gate never jumps to the hero and
        // the level is not cleared. A hit costs ground, so the dash is how a
        // player wins that ground back and gets through the gate in time.
        time = 0;
        if (tutorialActive) {
          gateShown = true;
          beginFinishSequence("tutorial");
        } else {
          lostByTime = true;
          endGame(false);
        }
        return;
      }
    }

    var secInfo = sectionFor(lv, d);
    if (secInfo.index > sectionIdx) {
      sectionIdx = secInfo.index;
      bannerText = sectionNameOf(secInfo.section);
      bannerTimer = 2.1;
      bannerElapsed = 0;
      burstStars(hero.x, hero.y - 10, 14 + Math.round(jf * 2));
      addParticles(hero.x, hero.y - 10, css(PAL.accent), 20, { speed: 260 });
      addRing(hero.x, hero.y, css(PAL.accent), 14, 180 + jf * 14, 0.55, 8);
      zoomPulse = Math.max(zoomPulse, 0.012 + Math.min(levelIdx, 5) * 0.002);
      cameraRoll = 0.012;
      slowmo = Math.max(slowmo, 0.1);
      sfx.sushi();
    }

    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake -= dt;
    if (shield > 0) shield = Math.max(0, shield - dt);
    if (jumpBuffer > 0) jumpBuffer -= dt;

    // Rainbow trail behind Pandacorn, thicker and brighter with juice.
    hero.trailTick -= dt;
    if (hero.trailTick <= 0) {
      hero.trailTick = lerp(0.022, 0.013, clamp(jf / 6, 0, 1));
      trail.push({
        x: hero.x - 6 + rand(-4, 4),
        y: hero.y + rand(-7, 7),
        age: 0,
        life: rand(0.28, 0.42) + jf * 0.03,
        r: rand(9, 15) + jf * 1.2,
        hue: (anim * 250) % 360,
      });
      if (jf > 1.6) {
        trail.push({
          x: hero.x - 4 + rand(-3, 3),
          y: hero.y + rand(-5, 5),
          age: 0,
          life: rand(0.2, 0.32),
          r: rand(5, 9),
          hue: (anim * 250 + 140) % 360,
        });
      }
      var maxTrail = Math.round(90 + jf * 18);
      while (trail.length > maxTrail) trail.shift();
    }
    // Little running dust puffs, more at higher levels.
    if (hero.grounded) {
      hero.runPuff -= dt;
      if (hero.runPuff <= 0) {
        hero.runPuff = lerp(0.22, 0.13, d) / (1 + levelIdx * 0.08);
        hero.runSide = -(hero.runSide || 1);
        puff(
          hero.x + hero.runSide * 14 - 4,
          hero.y + R.heroHalfHeight + 2,
          "rgba(255,255,255,0.9)",
          jf > 1.5 ? 2 : 1,
        );
        if (jf > 1.2) {
          particles.push({
            x: hero.x - hero.runSide * 20,
            y: hero.y + R.heroHalfHeight - 2,
            vx: -speed * 0.22 + rand(-20, 8),
            vy: rand(-60, -10),
            life: 0.42,
            age: 0,
            color: css(PAL.accent, 0.85),
            r: rand(3, 5.5),
            shape: "diamond",
            rot: rand(0, TAU),
            spin: rand(-5, 5),
            grav: 120,
          });
        }
      }
    }

    // Spawn ahead of the hero (the tutorial course is fixed, so no random spawns).
    var guard = 0;
    while (!tutorialActive && dist >= nextChunkDist && guard < 3) {
      spawnChunk();
      guard++;
    }

    // Scroll the world.
    for (i = obstacles.length - 1; i >= 0; i--) {
      var ob = obstacles[i];
      ob.x -= scroll;
      if (ob.baseX !== undefined) ob.baseX -= scroll;
      if (ob.type === "pad" && ob.hit > 0) ob.hit -= dt;
      if (ob.x + ob.w < -120) {
        if (hero.support === ob) hero.support = null;
        obstacles.splice(i, 1);
      }
    }
    for (i = pickups.length - 1; i >= 0; i--) {
      pickups[i].x -= scroll;
      if (pickups[i].x < -90) pickups.splice(i, 1);
    }
    for (i = props.length - 1; i >= 0; i--) {
      props[i].x -= scroll;
      if (props[i].x < -80) props.splice(i, 1);
    }

    // Wild hazards tick first: bomb fuses, enemies, gravity portals, thrown
    // grenades and their blasts.
    updateHazards(dt);
    updateGrenades(dt);

    // Keep the hero grounded on the floor, the ceiling, or a paper block.
    if (hero.grounded) {
      if (hero.support) {
        var sb = hero.support;
        if (
          sb.dead ||
          sb.crumbleFall > 0 ||
          hero.x < sb.x - 10 ||
          hero.x > sb.x + sb.w + 10
        ) {
          // Stepping off one block of a deck onto the next: re-attach to the
          // neighbour at the same surface instead of micro-falling each block.
          var feetAt = hero.y + R.heroHalfHeight * gravityDir;
          var nextSup = null;
          for (var si2 = 0; si2 < obstacles.length; si2++) {
            var cand = obstacles[si2];
            if (
              cand.type !== "block" ||
              cand.dead ||
              cand.crumbleFall > 0 ||
              cand === sb
            )
              continue;
            if (hero.x < cand.x - 10 || hero.x > cand.x + cand.w + 10) continue;
            var csurf = gravityDir > 0 ? cand.y : cand.y + cand.h;
            if (Math.abs(csurf - feetAt) > 14) continue;
            nextSup = cand;
            break;
          }
          if (nextSup) {
            hero.support = nextSup;
            if (nextSup.crumble) armCrumbleDeck(nextSup);
            hero.y =
              gravityDir > 0
                ? nextSup.y - R.heroHalfHeight
                : nextSup.y + nextSup.h + R.heroHalfHeight;
          } else {
            hero.grounded = false;
            hero.support = null;
            hero.coyote = JUMP_COYOTE;
          }
        } else {
          if (hero.support === sb) {
            hero.y =
              gravityDir > 0
                ? sb.y - R.heroHalfHeight
                : sb.y + sb.h + R.heroHalfHeight;
          }
        }
      } else if (gravityDir > 0 && dashTimer <= 0 && overPit(hero.x)) {
        // The ground fell away underfoot: start falling into the pit.
        hero.grounded = false;
        hero.vy = 0;
        hero.coyote = 0;
      } else {
        hero.y = (gravityDir > 0 ? GY : CEIL_Y) - R.heroHalfHeight * gravityDir;
      }
    }
    if (hero.coyote > 0 && !hero.grounded) hero.coyote -= dt;
    if (hero.swimStroke > 0)
      hero.swimStroke = Math.max(0, hero.swimStroke - dt);

    // Slide: hold down on the ground to duck under low bars.
    hero.sliding =
      slideInput &&
      !window.__slideLocked &&
      hero.grounded &&
      gravityDir > 0 &&
      !hero.swim &&
      dashTimer <= 0;
    hero.slide +=
      ((hero.sliding ? 1 : 0) - hero.slide) * (1 - Math.exp(-dt * 24));

    // Swim zones: float and stroke while the hero is inside a water strip.
    var inWater = null;
    for (i = 0; i < obstacles.length; i++) {
      var wb = obstacles[i];
      if (
        wb.type === "water" &&
        hero.x > wb.x + 6 &&
        hero.x < wb.x + wb.w - 6
      ) {
        inWater = wb;
        break;
      }
    }
    if (inWater && !hero.swim) {
      addRing(hero.x, GY - WATER_SURFACE + 10, "#9fe8ff", 12, 160, 0.45, 8);
      addParticles(hero.x, GY - WATER_SURFACE + 14, "#bfe6ff", 22, {
        speed: 280,
        grav: 300,
      });
      if (sfx.splash) sfx.splash();
      else sfx.pad();
    }
    hero.swim = !!inWater;
    if (hero.sliding) stats.slideFrames++;
    if (hero.swim) stats.swimFrames++;
    if (hero.flight > 0) stats.flightFrames++;
    if (gravityDir < 0) stats.flippedFrames++;
    if (hero.swim) {
      hero.flight = 0;
      hero.gliding = false;
      hero.flip = 0;
      hero.jumpsUsed = 2;
      hero.sliding = false;
    }

    // Friends with jobs: magnet pulls treats from further away, the bomber
    // friend lobs a grenade at the next wall or enemy every so often.
    if (buddy.magnet > 0) buddy.magnet = Math.max(0, buddy.magnet - dt);
    if (buddy.bomber > 0) {
      buddy.bomber = Math.max(0, buddy.bomber - dt);
      buddy.bomberTick -= dt;
      if (buddy.bomberTick <= 0) {
        buddy.bomberTick = 1.5;
        buddyBombThrow();
      }
    }

    // Holding jump bounces again on landing, like Geometry Dash.
    if (jumpHeld && hero.grounded) tryJump();

    // Bounce pads launch hero automatically (floor gravity only).
    if (gravityDir > 0) {
      for (i = 0; i < obstacles.length; i++) {
        var pad = obstacles[i];
        if (pad.type !== "pad" || pad.hit > 0) continue;
        if (
          hero.x + 18 > pad.x &&
          hero.x - 18 < pad.x + pad.w &&
          hero.vy >= -40 &&
          hero.y + R.heroHalfHeight >= GY - 34
        ) {
          launchPad(pad);
        }
      }
    }

    // Vertical motion and air animation. Works in either gravity direction:
    // gd is +1 with feet on the floor, -1 with feet on the ceiling.
    if (!hero.grounded) {
      var gd = gravityDir;
      if (dashTimer > 0) {
        // Dash: glide flat and level so it clears pits, ignoring gravity.
        hero.vy = 0;
        hero.gliding = false;
      } else if (hero.swim) {
        // Water: light gravity, a soft top surface, strokes push upward.
        hero.vy += R.gravity * SWIM_GRAV * gd * dt;
        if (hero.vy * gd > 460) hero.vy = 460 * gd;
        var surfTop =
          GY - WATER_SURFACE + R.heroHalfHeight * 0.4 + SWIM_TOP_PAD;
        if (gd > 0 && hero.y < surfTop) {
          hero.y = surfTop;
          if (hero.vy < 0) hero.vy = Math.max(hero.vy, 70);
        }
        hero.gliding = false;
        // Bubble trail while swimming.
        if (Math.random() < dt * 22) {
          particles.push({
            x: hero.x + rand(-16, 16),
            y: hero.y + rand(0, 16),
            vx: rand(-30, -6),
            vy: rand(-40, -10),
            life: rand(0.4, 0.8),
            age: 0,
            color: "#d8f4ff",
            r: rand(3, 6),
            shape: "circle",
            rot: 0,
            spin: 0,
            grav: -60,
          });
        }
      } else if (hero.flight > 0) {
        // Wing flight: hold jump to climb, release to sink.
        hero.flight = Math.max(0, hero.flight - dt);
        var flyTgt = (jumpHeld ? -430 : 330) * gd;
        hero.vy += (flyTgt - hero.vy) * (1 - Math.exp(-dt * 9));
        hero.gliding = false;
        hero.wingTick -= dt;
        if (hero.wingTick <= 0) {
          hero.wingTick = 0.06;
          particles.push({
            x: hero.x + rand(-30, 30),
            y: hero.y + rand(-20, 20),
            vx: rand(-40, -10),
            vy: rand(10, 60),
            life: rand(0.25, 0.45),
            age: 0,
            color: Math.random() < 0.5 ? "#fff3c4" : "#ffffff",
            r: rand(4, 8),
            shape: "petal",
            rot: rand(0, TAU),
            spin: rand(-4, 4),
            grav: 40,
          });
        }
      } else {
        // Asymmetric gravity: lighter rise, a beat of hang at the peak,
        // then a snappy fall.
        var gmul = hero.vy * gd < 0 ? JUMP_GRAV_UP : JUMP_GRAV_DOWN;
        if (Math.abs(hero.vy) < JUMP_APEX_BAND) gmul = JUMP_APEX_GRAV;
        hero.vy += R.gravity * gmul * gd * dt;
        if (hero.vy * gd > 1500) hero.vy = 1500 * gd;
        // Glide: for everyone. Holding jump while falling slows the fall
        // (215 px/s; the Unicorn Glide perk makes it 150 px/s, endless
        // glide upgrades stack on top). The 0.3 s cap per ground jump keeps
        // a glide-jump from reaching across a dash gate.
        hero.gliding = false;
        if (jumpHeld && hero.vy * gd > 0 && hero.glideLeft > 0) {
          hero.glideLeft = Math.max(0, hero.glideLeft - dt);
          var gcap =
            (perkOn(3) ? 150 : 215) *
            (endlessActive ? Math.pow(0.8, endlessUp("glide")) : 1);
          if (hero.vy * gd > gcap) hero.vy = gcap * gd;
          hero.gliding = true;
          hero.glideTick -= dt;
          if (hero.glideTick <= 0) {
            hero.glideTick = 0.045;
            particles.push({
              x: hero.x + rand(-28, 28),
              y: hero.y + rand(8, 30) * gd,
              vx: rand(-30, 10),
              vy: rand(30, 90) * gd,
              life: rand(0.25, 0.45),
              age: 0,
              color: CONFETTI[Math.floor(rand(0, CONFETTI.length))],
              r: rand(4, 7),
              shape: "star",
              rot: rand(0, TAU),
              spin: rand(-6, 6),
              grav: 0,
            });
          }
        }
      }
      hero.y += hero.vy * dt;
      if (hero.flip > 0) {
        hero.flip -= dt;
        var fp = 1 - Math.max(0, hero.flip) / 0.44;
        hero.rot = fp * TAU * gd;
      } else {
        hero.rot = clamp((hero.vy * gd) / R.jumpVelocity, -0.55, 0.7) * 0.55;
      }

      // Landing: the floor-side edge of the hero is y + hh*gd.
      var hhL = R.heroHalfHeight;
      var prevFeet = hero.y + hhL * gd - hero.vy * dt;
      var feet = hero.y + hhL * gd;
      if (hero.vy * gd >= 0) {
        var landed = false;
        for (i = 0; i < obstacles.length; i++) {
          var blk = obstacles[i];
          if (blk.type !== "block" || blk.dead) continue;
          if (blk.crumbleFall > 0) continue;
          var bsurf = gd > 0 ? blk.y : blk.y + blk.h;
          var crosses =
            gd > 0
              ? prevFeet <= bsurf + 8 && feet >= bsurf
              : prevFeet >= bsurf - 8 && feet <= bsurf;
          if (
            crosses &&
            hero.x + R.heroHalfWidth > blk.x + 2 &&
            hero.x - R.heroHalfWidth < blk.x + blk.w - 2
          ) {
            var fallVy = hero.vy;
            hero.y = bsurf - hhL * gd;
            hero.vy = 0;
            hero.grounded = true;
            hero.support = blk;
            hero.jumpsUsed = 0;
            hero.rot = 0;
            hero.flip = 0;
            if (blk.crumble) armCrumbleDeck(blk);
            puff(
              hero.x,
              hero.y + hhL * gd,
              "#ffffff",
              Math.round(10 + jf * 2.5),
            );
            addRing(
              hero.x,
              hero.y + hhL * gd,
              css(PAL.accent),
              10,
              80 + jf * 12,
              0.34,
              6,
            );
            burstStars(hero.x, hero.y + 10 * gd, Math.round(4 + jf * 1.2));
            landFeel(fallVy);
            landed = true;
            break;
          }
        }
        var floorSurf = gd > 0 ? GY : CEIL_Y;
        var hitsFloor = gd > 0 ? feet >= GY : feet <= CEIL_Y;
        if (!landed && hitsFloor && (gd < 0 || !overPit(hero.x))) {
          var gFallVy = hero.vy;
          hero.y = floorSurf - hhL * gd;
          hero.vy = 0;
          hero.grounded = true;
          hero.support = null;
          hero.jumpsUsed = 0;
          hero.rot = 0;
          hero.flip = 0;
          puff(hero.x, hero.y + hhL * gd, "#ffffff", Math.round(10 + jf * 2.5));
          addRing(
            hero.x,
            floorSurf - 2 * gd,
            css(PAL.accent),
            12,
            90 + jf * 14,
            0.36,
            6,
          );
          addRing(
            hero.x,
            floorSurf - 2 * gd,
            "#ffffff",
            4,
            58 + jf * 8,
            0.26,
            3,
          );
          burstStars(hero.x, floorSurf - 8 * gd, Math.round(5 + jf * 1.4));
          landFeel(gFallVy);
          if (jf > 0.5) {
            addParticles(
              hero.x,
              floorSurf - 4 * gd,
              css(PAL.accent),
              Math.round(4 + jf * 2.5),
              { shape: "star", rMin: 4, rMax: 8, speed: 190 },
            );
          }
        }
      }
    } else {
      hero.gliding = false;
      if (hero.flight > 0) hero.flight = Math.max(0, hero.flight - dt);
    }

    // Fell into a pit: lose a heart (or ward), then bounce back out.
    if (!hero.grounded && gravityDir > 0 && !hero.swim && hero.y > GY + 78) {
      pitFall(overPit(hero.x));
      if (phase !== "playing") return;
    }

    // Hero collision box is a little smaller than the art, to be kind.
    var hw = R.heroHalfWidth;
    var hh = R.heroHalfHeight;
    var hx1 = hero.x - hw * 0.82,
      hx2 = hero.x + hw * 0.82;
    var hy1 = hero.y - hh * 0.88,
      hy2 = hero.y + hh * 0.88;

    for (i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      if (o.x > hero.x + 140 || o.x + o.w < hero.x - 120) continue;
      if (o.dead) continue;
      if (o.type === "water" || o.type === "grav" || o.type === "rail")
        continue;
      if (o.type === "spike") {
        var sx1 = o.x + 10,
          sx2 = o.x + o.w - 10;
        var sy1 = o.y + 10,
          sy2 = o.ceil ? o.y + o.h - 10 : o.y + o.h;
        if (hx2 > sx1 && hx1 < sx2 && hy2 > sy1 && hy1 < sy2) {
          hurtHero(o);
        }
      } else if (o.type === "saw") {
        var scx = o.x + o.r,
          scy = o.y + o.r;
        var nx = clamp(scx, hx1, hx2),
          ny = clamp(scy, hy1, hy2);
        var ddx = scx - nx,
          ddy = scy - ny;
        var rr = o.r * 0.78;
        if (ddx * ddx + ddy * ddy < rr * rr) {
          hurtHero(o);
        }
      } else if (o.type === "block") {
        if (hero.support === o) continue;
        if (o.crumbleFall > 0) continue;
        var bx1 = o.x + 3,
          bx2 = o.x + o.w - 3;
        var by1 = o.y + 3,
          by2 = o.y + o.h - 2;
        if (hx2 > bx1 && hx1 < bx2 && hy2 > by1 && hy1 < by2) {
          hurtHero(o);
        }
      } else if (o.type === "bar") {
        // Low overhead bar: only a sliding hero fits underneath.
        if (hx2 > o.x + 4 && hx1 < o.x + o.w - 4 && hero.slide < 0.55) {
          var standTop = hero.y - hh * 0.88;
          if (standTop < o.y + o.h && hero.y + hh * 0.88 > o.y) hurtHero(o);
        }
      } else if (o.type === "wall") {
        // Intact walls stop everything, dashes included: blast them first.
        if (o.hp <= 0) continue;
        if (
          hx2 > o.x + 2 &&
          hx1 < o.x + o.w - 2 &&
          hy2 > o.y &&
          hy1 < o.y + o.h
        ) {
          dashTimer = 0;
          hurtHero(o, true);
        }
      } else if (o.type === "bomb") {
        if (o.boom) continue;
        if (
          hx2 > o.x + 5 &&
          hx1 < o.x + o.w - 5 &&
          hy2 > o.y + 3 &&
          hy1 < o.y + o.h - 2
        ) {
          detonateBomb(o);
        }
      } else if (o.type === "enemy") {
        if (o.alive === false) continue;
        var ey = o.kind === "drone" ? o.y + (o.bob || 0) : o.y;
        if (
          hx2 > o.x + 6 &&
          hx1 < o.x + o.w - 6 &&
          hy2 > ey + 6 &&
          hy1 < ey + o.h - 6
        ) {
          // Stomp: coming down on top of an enemy squashes it and bounces the
          // hero off instead of hurting. Sideways contact still hurts.
          var feetNow = hero.y + hh * 0.88;
          var fromAbove = hero.vy > 110 && feetNow < ey + 30 && gravityDir > 0;
          if (fromAbove) {
            var sx = o.x + o.w * 0.5;
            var sy = ey + o.h * 0.5;
            killEnemy(o);
            hero.vy = -R.jumpVelocity * 0.74;
            hero.grounded = false;
            hero.support = null;
            hero.jumpsUsed = Math.min(hero.jumpsUsed, 1);
            hero.coyote = 0;
            hero.flip = 0;
            hero.sx = 1.22;
            hero.sy = 0.78;
            addRing(sx, sy, "#ffe066", 8, 100, 0.34, 6);
            addParticles(sx, sy, "#ffffff", 12, { speed: 220 });
            addFloater(sx, sy - 40, T("floatSquish"), "#ffe066");
            zoomPulse = Math.max(zoomPulse, 0.012);
            if (sfx.pad) sfx.pad();
          } else {
            hurtHero(o);
          }
        }
      }
    }

    // Pickups: generous circle against the hero box. A magnet friend or the
    // endless magnet upgrade pulls treats in from further away.
    for (i = pickups.length - 1; i >= 0; i--) {
      var p = pickups[i];
      var magnetR =
        (endlessActive ? endlessUp("magnet") * 46 : 0) +
        (buddy.magnet > 0 ? 150 : 0);
      if (
        Math.abs(p.x - hero.x) < 50 + magnetR &&
        Math.abs(p.y - hero.y) < 54 + magnetR
      ) {
        collectPickup(i);
      }
    }
  }

  function celebrateWin() {
    var jf = juiceFactor();
    var n = Math.round(42 + jf * 10);
    for (var i = 0; i < n; i++) {
      particles.push({
        x: rand(world.w * 0.15, world.w * 0.85),
        y: rand(40, 220),
        vx: rand(-360, 360),
        vy: rand(-180, 120),
        life: rand(1.2, 2.2),
        age: 0,
        color: CONFETTI[i % CONFETTI.length],
        r: rand(5, 10),
        shape: i % 3 === 0 ? "star" : "card",
        rot: rand(0, TAU),
        spin: rand(-7, 7),
        grav: 260,
      });
    }
    zoomPulse = Math.max(zoomPulse, 0.028 + jf * 0.004);
    flashCol = "#ffe066";
    flash = Math.max(flash, 0.16);
    addRing(hero.x, hero.y, "#ffe066", 20, 320, 0.9, 10);
    addRing(hero.x, hero.y, "#ffffff", 10, 220, 0.7, 6);
  }

  function updateTrail(dt) {
    var sp = phase === "playing" ? speed : 0;
    for (var i = trail.length - 1; i >= 0; i--) {
      var t = trail[i];
      t.age += dt;
      t.x -= sp * dt;
      if (t.age >= t.life) trail.splice(i, 1);
    }
  }

  function updateTrailFlies(dt) {
    var k = 1 - Math.exp(-dt * 5);
    for (var i = 0; i < trailFlies.length; i++) {
      var f = trailFlies[i];
      var tx = hero.x - 32 - i * 24 + Math.sin(anim * 5 + f.off) * 7;
      var ty =
        hero.y - 14 + Math.cos(anim * 4.2 + f.off * 1.3) * 13 - (i % 2) * 7;
      f.x += (tx - f.x) * k;
      f.y += (ty - f.y) * k;
    }
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.sway) p.x += Math.sin(anim * p.sway + (p.phase || 0)) * 30 * dt;
      if (p.grav) p.vy += p.grav * dt;
      var drag = p.shape === "circle" ? 3 : 1.2;
      p.vx *= Math.exp(-dt * drag);
      p.vy *= Math.exp(-dt * drag);
      p.rot = (p.rot || 0) + (p.spin || 0) * dt;
    }
  }

  function updateFloaters(dt) {
    for (var i = floaters.length - 1; i >= 0; i--) {
      var f = floaters[i];
      f.age += dt;
      f.y -= 46 * dt;
      if (f.age >= f.life) floaters.splice(i, 1);
    }
  }

  function updateAmbient(dt) {
    ambientTick -= dt;
    if (ambientTick > 0) return;
    var active = phase === "playing" || designOpen;
    ambientTick = active ? 0.08 - Math.min(0.04, levelIdx * 0.008) : 0.13;
    var theme = currentLevel().theme;
    var count = active ? 1 + Math.floor(Math.min(levelIdx, 5) / 2) : 1;
    if (designOpen) count = 2;
    var sp = phase === "playing" ? speed : 40;
    for (var i = 0; i < count; i++) {
      var shape = "spark";
      var col = css(PAL.accent);
      var r = rand(3, 6);
      if (theme === "pineapple") {
        shape = Math.random() < 0.55 ? "petal" : "leaf";
        col = Math.random() < 0.5 ? css(PAL.track[3]) : "#ffd66b";
        r = rand(4, 7.5);
      } else if (theme === "wizard") {
        shape = Math.random() < 0.55 ? "spark" : "star";
        col = Math.random() < 0.5 ? "#fff3b0" : css(PAL.track[3]);
        r = rand(3.5, 6.5);
      } else if (theme === "sushi") {
        shape = Math.random() < 0.68 ? "petal" : "heart";
        col = Math.random() < 0.5 ? "#ffc2d9" : css(PAL.track[1]);
        r = rand(4, 7.5);
      } else if (theme === "unicorn") {
        shape = ["star", "heart", "spark"][Math.floor(Math.random() * 3)];
        col = css(PAL.track[Math.floor(rand(0, PAL.track.length))]);
        r = rand(4, 7.5);
      } else if (theme === "boardgame") {
        shape = Math.random() < 0.7 ? "diamond" : "star";
        col = css(PAL.track[Math.floor(rand(0, PAL.track.length))]);
        r = rand(4, 7.5);
      } else if (theme === "jazz") {
        shape = Math.random() < 0.35 ? "note" : "spark";
        col = Math.random() < 0.5 ? "#ffe08a" : css(PAL.accent);
        r = rand(4, 7.5);
      }
      particles.push({
        x: rand(world.w * 0.1, world.w + 40),
        y: rand(80, GY - 24),
        vx: rand(-sp * 0.42, -sp * 0.1) - (active ? 0 : 18),
        vy: rand(-22, 22),
        life: rand(1.1, 2.4),
        age: 0,
        color: col,
        r: r,
        shape: shape,
        rot: rand(0, TAU),
        spin: rand(-3, 3),
        grav: shape === "leaf" || shape === "petal" ? 18 : 0,
        sway: rand(1.2, 2.8),
        phase: rand(0, TAU),
      });
    }
  }

  /* 9. RENDER */
  // Design Studio stage: a dressing mirror. The free area beside (or above)
  // the panel is filled by a close-up of the character on a pedestal, drawn
  // in CSS pixels so it works on every screen shape.
  function drawDesignScene() {
    var cssW = canvas.width / dpr;
    var cssH = canvas.height / dpr;
    // Measure the real panel box so the character sits in the uncovered
    // stage for every layout: bottom sheet on portrait phones, right-hand
    // panel on landscape phones, tablets, and desktop.
    var panelEl = designUI && designUI.panel;
    var pw = panelEl ? panelEl.offsetWidth : 0;
    var ph = panelEl ? panelEl.offsetHeight : 0;
    var px = panelEl ? panelEl.offsetLeft : 0;
    var py = panelEl ? panelEl.offsetTop : 0;
    var stageW = cssW;
    var stageH = cssH;
    if (pw > 0 && ph > 0) {
      if (pw >= cssW * 0.85) {
        stageH = Math.max(120, py);
      } else {
        stageW = Math.max(120, px);
      }
    }
    var cx = stageW / 2;
    var cy = stageH / 2;
    // Zoomed character: fills the stage square without crossing the panel.
    var size = Math.min(stageW * 0.94, stageH * 0.84);
    var pedY = cy + size * 0.46;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Themed sky backdrop.
    var sky = ctx.createLinearGradient(0, 0, 0, stageH);
    sky.addColorStop(0, css(PAL.sky[0]));
    sky.addColorStop(0.55, css(PAL.sky[1]));
    sky.addColorStop(1, css(PAL.sky[2]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, cssW, cssH);
    // Drifting paper clouds behind the character.
    var cloudSc = clamp(stageH / 620, 0.45, 1.5);
    for (var c = 0; c < 3; c++) {
      var cloudX =
        stageW * (0.12 + c * 0.38) + Math.sin(anim * 0.4 + c * 1.9) * 18;
      var cloudY = stageH * (0.14 + (c % 2) * 0.11);
      ctx.save();
      ctx.globalAlpha = 0.7;
      drawCloud(cloudX, cloudY, (0.6 + (c % 2) * 0.16) * cloudSc);
      ctx.restore();
    }
    // Soft vignette so the character pops.
    var vg = ctx.createRadialGradient(
      cx,
      cy,
      size * 0.22,
      cx,
      cy,
      Math.max(stageW, stageH) * 0.82,
    );
    vg.addColorStop(0, "rgba(255,255,255,0)");
    vg.addColorStop(1, "rgba(43,35,64,0.24)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, stageW, stageH);

    // Spotlight glow behind the character (tinted by the chosen aura).
    var glow = ctx.createRadialGradient(
      cx,
      cy - size * 0.04,
      size * 0.06,
      cx,
      cy,
      size * 0.62,
    );
    glow.addColorStop(0, colorCss(cust.aura, 0.42));
    glow.addColorStop(0.55, colorCss(cust.aura, 0.15));
    glow.addColorStop(1, colorCss(cust.aura, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.04, size * 0.62, 0, TAU);
    ctx.fill();

    // Pedestal under the feet.
    var pedRx = size * 0.31;
    var pedRy = size * 0.062;
    ctx.fillStyle = "rgba(43,35,64,0.14)";
    ctx.beginPath();
    ctx.ellipse(cx, pedY + size * 0.014, pedRx, pedRy, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,250,242,0.94)";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = Math.max(3, size * 0.011);
    ctx.beginPath();
    ctx.ellipse(cx, pedY, pedRx, pedRy, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = colorCss(PAL.accent, 0.8);
    ctx.lineWidth = Math.max(2, size * 0.007);
    ctx.beginPath();
    ctx.ellipse(cx, pedY, pedRx * 0.72, pedRy * 0.68, 0, 0, TAU);
    ctx.stroke();

    // The character, big: gentle idle bob and sway.
    var bob = Math.sin(anim * 2.6) * size * 0.012;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(Math.sin(anim * 2.2) * 0.02);
    drawCustomHeroArt(ctx, size, cust, anim, {
      run: false,
      air: false,
      vy: 0,
    });
    ctx.restore();

    // Twinkling studio sparkles around the character.
    for (var ps = 0; ps < 8; ps++) {
      var pa = anim * (0.45 + (ps % 3) * 0.16) + ps * 0.9;
      var pr = size * (0.52 + (ps % 3) * 0.1);
      var px = cx + Math.cos(pa) * pr;
      var py = cy + Math.sin(pa * 1.3) * size * 0.4;
      if (px < 12 || px > stageW - 12 || py < 12 || py > stageH - 12) continue;
      var tw = 0.5 + 0.5 * Math.sin(anim * 4 + ps * 1.7);
      ctx.save();
      ctx.globalAlpha = 0.35 + tw * 0.6;
      ctx.translate(px, py);
      ctx.rotate(anim + ps);
      drawDoodleStar(
        (4 + tw * 5) * clamp(size / 320, 0.7, 1.8),
        ps % 2 ? cust.aura : cust.trailColor,
        "rgba(43,35,64,0.2)",
      );
      ctx.restore();
    }

    // One fly friend hovering by her shoulder.
    var flyX = cx + size * 0.4;
    var flyY = cy - size * 0.2 + Math.sin(anim * 2.8) * size * 0.02;
    if (flyX < stageW - 36) {
      drawFlyFriend(
        flyX,
        flyY,
        Math.max(44, size * 0.1),
        Math.sin(anim * 9) * 0.12,
        1,
      );
    }
  }

  function render() {
    syncDesignChrome();
    PAL = activePalette();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = css(PAL.sky[1]);
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    var shX = shake > 0 ? rand(-1, 1) * shake * 6 * dpr : 0;
    var shY = shake > 0 ? rand(-1, 1) * shake * 6 * dpr : 0;
    ctx.setTransform(
      dpr * fitScale,
      0,
      0,
      dpr * fitScale,
      dpr * ox + shX,
      dpr * oy + shY,
    );
    if (zoomPulse > 0.0005) {
      ctx.translate(world.w / 2, world.h / 2);
      ctx.rotate(cameraRoll || 0);
      ctx.scale(1 + zoomPulse, 1 + zoomPulse);
      ctx.translate(-world.w / 2, -world.h / 2);
    } else if (Math.abs(cameraRoll) > 0.0005) {
      ctx.translate(world.w / 2, world.h / 2);
      ctx.rotate(cameraRoll);
      ctx.translate(-world.w / 2, -world.h / 2);
    }

    if (designOpen) {
      drawDesignScene();
      return;
    }
    if (editorOpen) {
      drawEditorScene();
      return;
    }
    drawBackground();
    // Speed streaks belong to the dash rush only; plain running has no wind.
    if (dashTimer > 0) drawSpeedLines();
    drawGround();
    drawProps();
    if (finishGateVisible()) {
      drawFinishApproach();
      drawFinishGate();
    }

    var i;
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "water") drawWaterZone(obstacles[i], false);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "rail") drawRail(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "pit") drawPit(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "block") drawBlock(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "spike") drawSpike(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "bar") drawSlideBar(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "pad") drawPad(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "saw") drawSaw(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "pit" && obstacles[i].gate)
        drawDashGateMarks(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "wall") drawWall(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "grav") drawGravPortal(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "bomb") drawBomb(obstacles[i]);
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "enemy") drawEnemy(obstacles[i]);
    }
    drawGrenades();
    if (tutorialActive) drawTutorialSigns();
    for (i = 0; i < pickups.length; i++) drawPickup(pickups[i]);
    if (!heroInPortal()) {
      drawDashTrail();
      drawTrail();
      for (i = 0; i < trailFlies.length; i++) drawTrailFly(trailFlies[i], i);
    }
    drawGuardian();
    if (raceActive || endlessRace) drawOpponents();
    if (hurtFx > 0) drawHurtFx();
    if (!heroInPortal()) {
      drawHeroShadow();
      drawHero();
      drawHeroBubble();
    }
    for (i = 0; i < obstacles.length; i++) {
      if (obstacles[i].type === "water") drawWaterZone(obstacles[i], true);
    }
    drawBuddies();
    if (finishFxTimer > 0) drawFinishSpectacle();
    drawParticles();
    drawFloaters();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (flash > 0) {
      ctx.globalAlpha = Math.min(0.55, flash * 1.1);
      ctx.fillStyle = flashCol;
      ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.globalAlpha = 1;
    }
    // Soft beat pulse + vignette for extra punch.
    var cw = canvas.width / dpr,
      ch = canvas.height / dpr;
    if (phase === "playing") {
      var vg = ctx.createRadialGradient(
        cw / 2,
        ch / 2,
        ch * 0.35,
        cw / 2,
        ch / 2,
        ch * 0.85,
      );
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(43,32,64," + (0.16 + beatFlash * 0.06) + ")");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, cw, ch);
      // Dash rush: cyan edge glow and white streaks sweeping left.
      if (dashTimer > 0) {
        var dk = clamp(dashTimer / DASH_DUR, 0, 1);
        var edge = ctx.createLinearGradient(0, 0, cw, 0);
        edge.addColorStop(0, "rgba(120,225,255," + 0.26 * dk + ")");
        edge.addColorStop(0.4, "rgba(120,225,255,0)");
        edge.addColorStop(1, "rgba(200,248,255," + 0.2 * dk + ")");
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, cw, ch);
        if (!lowFx) {
          var rush = ctx.createRadialGradient(
            cw * 0.32,
            ch * 0.5,
            ch * 0.18,
            cw * 0.32,
            ch * 0.5,
            ch * 0.8,
          );
          rush.addColorStop(0, "rgba(190,244,255," + 0.14 * dk + ")");
          rush.addColorStop(1, "rgba(190,244,255,0)");
          ctx.fillStyle = rush;
          ctx.fillRect(0, 0, cw, ch);
        }
        ctx.save();
        ctx.lineCap = "round";
        for (var dl = 0; dl < (lowFx ? 8 : 16); dl++) {
          var ly =
            ((dl * 67.3 + anim * 420 * (1 + (dl % 3) * 0.5)) % (ch + 60)) - 30;
          var lx =
            cw +
            120 -
            ((anim * 2600 * (1 + (dl % 4) * 0.4) + dl * 197.3) % (cw + 320));
          var llen = 110 + (dl % 5) * 60;
          ctx.strokeStyle = "rgba(126,224,255," + (0.42 + 0.36 * dk) + ")";
          ctx.lineWidth = 2 + (dl % 3) * 1.6;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + llen, ly);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // Hit feedback: red edge pulse closing in, plus a white blink on impact.
    if (hurtFx > 0) {
      var hk = clamp(hurtFx / HURT_FX_MAX, 0, 1);
      var hv = ctx.createRadialGradient(
        cw / 2,
        ch / 2,
        Math.min(cw, ch) * 0.26,
        cw / 2,
        ch / 2,
        Math.max(cw, ch) * 0.74,
      );
      hv.addColorStop(0, "rgba(255,40,70,0)");
      hv.addColorStop(0.66, "rgba(255,40,70," + (0.15 * hk).toFixed(3) + ")");
      hv.addColorStop(1, "rgba(170,0,28," + (0.52 * hk).toFixed(3) + ")");
      ctx.fillStyle = hv;
      ctx.fillRect(0, 0, cw, ch);
      if (hk > 0.8) {
        ctx.fillStyle = "rgba(255,80,96," + ((hk - 0.8) * 1.1).toFixed(3) + ")";
        ctx.fillRect(0, 0, cw, ch);
      }
    }
    // Portrait: the play field is letterboxed, so nudge toward landscape.
    if (device.portrait && !designOpen) {
      var rh = T("rotateHint");
      if (rh) {
        var rhFont = Math.round(15 * clamp(Math.min(cw, ch) / 520, 0.85, 1.6));
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font =
          "bold " +
          rhFont +
          "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
        var rw = ctx.measureText(rh).width;
        var pw = rw + 56;
        var ph = 34;
        // Keep clear of the title pills (bottom corners) and the touch
        // controls (bottom right) on portrait screens.
        var py = ch - 24 - ph / 2;
        if (phase === "title") py = Math.min(py, ch * 0.8);
        else if (phase === "playing" && inputState.touch) py -= 62;
        ctx.fillStyle = "rgba(43,35,64,0.78)";
        roundRectPath(cw / 2 - pw / 2, py - ph / 2, pw, ph, ph / 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineWidth = 2.5;
        roundRectPath(cw / 2 - pw / 2, py - ph / 2, pw, ph, ph / 2);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillText("\u21bb " + rh, cw / 2, py + 1);
        ctx.restore();
      }
    }
    drawHUD();
    drawOverlay();
  }

  function hash(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function drawFineBackdrop() {
    var theme = currentLevel().theme;
    ctx.save();

    // Soft watercolor washes (skipped in low-effects mode).
    var washCols = [PAL.track[0], PAL.track[4] || PAL.accent, PAL.accent];
    for (var w = 0; w < (lowFx ? 0 : 3); w++) {
      var wx = world.w * (0.16 + w * 0.34) + Math.sin(anim * 0.12 + w) * 26;
      var wy = 160 + (w % 2) * 95;
      var wg = ctx.createRadialGradient(wx, wy, 8, wx, wy, 170);
      wg.addColorStop(0, css(washCols[w], 0.1));
      wg.addColorStop(0.6, css(washCols[w], 0.05));
      wg.addColorStop(1, css(washCols[w], 0));
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, 170, 0, TAU);
      ctx.fill();
    }

    // Paper grid dots (skipped in low-effects mode).
    if (!lowFx) {
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      for (var gx = 26; gx < world.w; gx += 58) {
        for (var gy = 98; gy < GY - 8; gy += 54) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1.7, 0, TAU);
          ctx.fill();
        }
      }
    }

    // Theme silhouettes painted into the distance.
    if (theme === "pineapple") {
      var palmTint = css(mixColor(PAL.hills[1], PAL.sky[2], 0.34), 0.62);
      for (var p = 0; p < 3; p++) {
        var spanP = world.w + 560;
        var px =
          ((((p * 470 + 130 - dist * 0.07) % spanP) + spanP) % spanP) - 240;
        drawBackdropPalm(px, GY - 40, 1.05 + (p % 2) * 0.22, palmTint);
      }
      // Distant sailboat.
      var bx = world.w * 0.62 - ((dist * 0.025) % (world.w + 260)) + 130;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.translate(bx, GY - 140);
      ctx.fillStyle = css(mixColor(PAL.accent, PAL.sky[1], 0.25), 1);
      ctx.beginPath();
      ctx.moveTo(-34, 8);
      ctx.quadraticCurveTo(0, 26, 34, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(43,35,64,0.45)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, -58);
      ctx.stroke();
      ctx.fillStyle = css(PAL.track[4], 0.9);
      ctx.beginPath();
      ctx.moveTo(4, -56);
      ctx.lineTo(38, 0);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(PAL.ground, 0.95);
      ctx.beginPath();
      ctx.moveTo(-4, -46);
      ctx.lineTo(-30, 0);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Seagulls.
      for (var sg = 0; sg < 4; sg++) {
        var sgx =
          ((((sg * 300 + 90 - dist * 0.11 - anim * 8) % (world.w + 200)) +
            (world.w + 200)) %
            (world.w + 200)) -
          100;
        var sgy = 150 + sg * 38 + Math.sin(anim * 2 + sg) * 8;
        ctx.strokeStyle = "rgba(43,35,64,0.42)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(sgx - 10, sgy, 12, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sgx + 10, sgy, 12, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }
    } else if (theme === "wizard") {
      var towerTint = css(mixColor(PAL.hills[1], PAL.sky[1], 0.3), 0.65);
      for (var tc = 0; tc < 2; tc++) {
        var spanC = world.w + 620;
        var cxx =
          ((((tc * 720 + 90 - dist * 0.05) % spanC) + spanC) % spanC) - 310;
        drawBackdropCastle(cxx, GY - 70, 1 + tc * 0.2, towerTint);
      }
      // Floating spell books.
      for (var fb = 0; fb < 3; fb++) {
        var fbx =
          ((((fb * 350 + 170 - dist * 0.13 - anim * 9) % (world.w + 220)) +
            (world.w + 220)) %
            (world.w + 220)) -
          110;
        var fby = 210 + fb * 74 + Math.sin(anim * 1.8 + fb * 2) * 14;
        ctx.save();
        ctx.translate(fbx, fby);
        ctx.rotate(Math.sin(anim * 1.2 + fb) * 0.22 - 0.1);
        ctx.fillStyle = css(PAL.track[fb % PAL.track.length], 0.55);
        ctx.strokeStyle = "rgba(43,35,64,0.35)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-28, 0);
        ctx.quadraticCurveTo(-13, -10, 0, 0);
        ctx.quadraticCurveTo(13, -10, 28, 0);
        ctx.lineTo(28, 17);
        ctx.quadraticCurveTo(13, 8, 0, 18);
        ctx.quadraticCurveTo(-13, 8, -28, 17);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 18);
        ctx.stroke();
        ctx.restore();
      }
    } else if (theme === "sushi") {
      var gateTint = css(mixColor(PAL.accent, [43, 35, 64], 0.3), 0.45);
      var spanG = world.w + 700;
      for (var gt = 0; gt < 2; gt++) {
        var gtx =
          ((((gt * 760 + 250 - dist * 0.06) % spanG) + spanG) % spanG) - 260;
        drawBackdropTorii(gtx, GY - 55, 1.05, gateTint);
      }
      // Cherry blossom branch from the top left.
      ctx.save();
      ctx.translate(-10, 70);
      ctx.strokeStyle = "rgba(107,74,47,0.55)";
      ctx.lineWidth = 11;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(120, 24, 220, 86);
      ctx.moveTo(90, 18);
      ctx.quadraticCurveTo(150, 6, 200, 14);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(150, 44);
      ctx.quadraticCurveTo(210, 48, 252, 74);
      ctx.stroke();
      for (var bl = 0; bl < 16; bl++) {
        var bxx = 34 + hash(bl * 3.1) * 240;
        var byy = 8 + hash(bl * 5.7) * 86;
        ctx.fillStyle = css(PAL.track[(bl + 1) % PAL.track.length], 0.72);
        ctx.beginPath();
        for (var bp = 0; bp < 5; bp++) {
          var ba = (bp * TAU) / 5 + bl;
          ctx.arc(bxx + Math.cos(ba) * 7, byy + Math.sin(ba) * 7, 6, 0, TAU);
        }
        ctx.fill();
        ctx.fillStyle = "rgba(255,240,170,0.85)";
        ctx.beginPath();
        ctx.arc(bxx, byy, 3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // Paper lanterns hanging in the distance.
      for (var ln = 0; ln < 4; ln++) {
        var lx = world.w * (0.15 + ln * 0.22);
        var ly = 112 + Math.sin(anim * 1.4 + ln) * 5 + (ln % 2) * 12;
        ctx.strokeStyle = "rgba(43,35,64,0.3)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(lx, 74);
        ctx.lineTo(lx, ly - 16);
        ctx.stroke();
        var lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 38);
        lg.addColorStop(0, "rgba(255,224,130,0.42)");
        lg.addColorStop(1, "rgba(255,224,130,0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, 38, 0, TAU);
        ctx.fill();
        ctx.fillStyle = css(PAL.track[ln % PAL.track.length], 0.85);
        ctx.strokeStyle = "rgba(43,35,64,0.35)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 11, 16, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(lx - 7, ly - 5);
        ctx.lineTo(lx + 7, ly - 5);
        ctx.moveTo(lx - 7, ly + 5);
        ctx.lineTo(lx + 7, ly + 5);
        ctx.stroke();
      }
    } else if (theme === "unicorn") {
      var crysTint = css(mixColor(PAL.hills[0], PAL.track[4], 0.35), 0.7);
      drawBackdropCrystal(
        200 - ((dist * 0.05) % (world.w + 500)),
        GY - 150,
        1,
        crysTint,
      );
      drawBackdropCrystal(
        950 - ((dist * 0.045) % (world.w + 500)),
        GY - 180,
        1.2,
        crysTint,
      );
      // Heart clouds.
      for (var hc = 0; hc < 4; hc++) {
        var hcx =
          ((((hc * 330 + 110 - dist * 0.09 - anim * 7) % (world.w + 200)) +
            (world.w + 200)) %
            (world.w + 200)) -
          100;
        var hcy = 130 + (hc % 2) * 60 + Math.sin(anim * 1.3 + hc) * 6;
        ctx.globalAlpha = 0.35;
        heroHeartPath(ctx, hcx, hcy, 16);
        ctx.fillStyle = css(PAL.track[hc % PAL.track.length], 1);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (theme === "boardgame") {
      // Giant pencil and paper airplane drifting behind the board.
      var penX = world.w * 0.72 - ((dist * 0.05) % (world.w + 500)) + 100;
      drawBackdropPencil(penX, 172, 1.05, -0.42);
      var planeX =
        ((((220 - dist * 0.09 + anim * 12) % (world.w + 300)) +
          (world.w + 300)) %
          (world.w + 300)) -
        150;
      var planeY = 205 + Math.sin(anim * 1.7) * 14;
      ctx.save();
      ctx.translate(planeX, planeY);
      ctx.rotate(-0.14 + Math.sin(anim * 1.2) * 0.05);
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = css(PAL.ground, 1);
      ctx.strokeStyle = "rgba(43,35,64,0.4)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-38, 0);
      ctx.lineTo(38, -18);
      ctx.lineTo(12, 8);
      ctx.lineTo(0, 2);
      ctx.lineTo(-18, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(38, -18);
      ctx.lineTo(0, 2);
      ctx.stroke();
      ctx.restore();
      // Giant game pawns at the horizon.
      for (var gp = 0; gp < 3; gp++) {
        var ppx =
          ((((gp * 430 + 90 - dist * 0.07) % (world.w + 500)) +
            (world.w + 500)) %
            (world.w + 500)) -
          250;
        ctx.fillStyle = css(PAL.track[(gp * 2) % PAL.track.length], 0.36);
        ctx.beginPath();
        ctx.arc(ppx, GY - 190, 22, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ppx - 30, GY - 20);
        ctx.quadraticCurveTo(ppx - 16, GY - 155, ppx - 14, GY - 160);
        ctx.lineTo(ppx + 14, GY - 160);
        ctx.quadraticCurveTo(ppx + 16, GY - 155, ppx + 30, GY - 20);
        ctx.closePath();
        ctx.fill();
      }
    } else if (theme === "jazz") {
      // Stage curtains framing the scene.
      for (var side = -1; side <= 1; side += 2) {
        ctx.save();
        ctx.translate(side === -1 ? 0 : world.w, 0);
        ctx.scale(side === -1 ? 1 : -1, 1);
        var curtainW = 105;
        var cg = ctx.createLinearGradient(0, 0, curtainW, 0);
        cg.addColorStop(0, "rgba(70,34,96,0.78)");
        cg.addColorStop(0.5, "rgba(132,56,122,0.62)");
        cg.addColorStop(1, "rgba(92,42,112,0.5)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(curtainW, 0);
        ctx.quadraticCurveTo(curtainW - 22, 220, curtainW * 0.7, 390);
        ctx.quadraticCurveTo(curtainW * 0.42, 510, curtainW * 0.2, GY + 60);
        ctx.lineTo(0, GY + 60);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,214,107,0.34)";
        ctx.lineWidth = 3;
        for (var cf = 1; cf <= 4; cf++) {
          ctx.beginPath();
          ctx.moveTo(cf * 20, 0);
          ctx.quadraticCurveTo(cf * 18 - 10, 250, cf * 12 - 8, GY + 40);
          ctx.stroke();
        }
        // Curtain tie-back.
        ctx.strokeStyle = "rgba(255,214,107,0.8)";
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(0, 340);
        ctx.quadraticCurveTo(44, 382, curtainW * 0.66, 386);
        ctx.stroke();
        ctx.restore();
      }
      // Marquee bulbs across the top.
      for (var mb = 0; mb < 18; mb++) {
        var mbx = 38 + (mb * (world.w - 76)) / 17;
        var mby = 44 + Math.sin(anim * 4 + mb * 0.7) * 2;
        var lit = 0.55 + 0.45 * Math.sin(anim * 4 + mb * 1.7);
        ctx.fillStyle = "rgba(255,224,130," + (0.25 + lit * 0.65) + ")";
        ctx.beginPath();
        ctx.arc(mbx, mby, 8 + lit * 2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.beginPath();
        ctx.arc(mbx - 2, mby - 2, 2.5, 0, TAU);
        ctx.fill();
      }
      // Big vinyl record peeking from behind the stage.
      ctx.save();
      ctx.translate(world.w * 0.24 - ((dist * 0.04) % 700), 240);
      ctx.fillStyle = "rgba(43,35,64,0.42)";
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2.5;
      for (var rg = 0; rg < 4; rg++) {
        ctx.beginPath();
        ctx.arc(0, 0, 26 + rg * 9, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = css(PAL.accent, 0.75);
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(43,35,64,0.65)";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Butterflies for every world.
    for (var bf = 0; bf < 3; bf++) {
      var spanB = world.w + 280;
      var bfx =
        ((((bf * 430 + 170 - dist * 0.15 - anim * 15) % spanB) + spanB) %
          spanB) -
        140;
      var bfy = 250 + bf * 62 + Math.sin(anim * 1.9 + bf * 2) * 22;
      var flap = Math.sin(anim * 9 + bf * 1.3);
      ctx.save();
      ctx.translate(bfx, bfy);
      ctx.rotate(Math.sin(anim * 1.4 + bf) * 0.25);
      ctx.fillStyle = css(PAL.track[(bf + 2) % PAL.track.length], 0.8);
      ctx.strokeStyle = "rgba(43,35,64,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-9, -3, 9 * (0.6 + flap * 0.35), 12, -0.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(9, -3, 9 * (0.6 + flap * 0.35), 12, 0.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(43,35,64,0.55)";
      ctx.beginPath();
      ctx.ellipse(0, 2, 2.5, 8, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // One drifting hot-air balloon.
    var balX =
      ((world.w * 0.42 - dist * 0.045 - anim * 4 + 240) % (world.w + 360)) -
      120;
    var balY = 190 + Math.sin(anim * 0.9) * 10;
    ctx.save();
    ctx.translate(balX, balY);
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = css(PAL.track[0], 0.9);
    ctx.strokeStyle = "rgba(43,35,64,0.4)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.bezierCurveTo(-48, -42, 48, -42, 36, 0);
    ctx.quadraticCurveTo(20, 30, 0, 34);
    ctx.quadraticCurveTo(-20, 30, -36, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = css(PAL.track[1], 0.85);
    ctx.beginPath();
    ctx.moveTo(-14, -30);
    ctx.quadraticCurveTo(-26, -4, -10, 32);
    ctx.lineTo(10, 32);
    ctx.quadraticCurveTo(26, -4, 14, -30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(43,35,64,0.45)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-16, 30);
    ctx.lineTo(-12, 52);
    ctx.moveTo(16, 30);
    ctx.lineTo(12, 52);
    ctx.stroke();
    ctx.fillStyle = css(mixColor(PAL.accent, [107, 74, 47], 0.3), 1);
    ctx.fillRect(-13, 50, 26, 17);
    ctx.strokeRect(-13, 50, 26, 17);
    ctx.restore();

    ctx.restore();
  }

  function drawBackdropPalm(x, y, sc, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = tint;
    ctx.fillStyle = tint;
    ctx.lineCap = "round";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-6, -80, 14, -150);
    ctx.stroke();
    var cx = 14,
      cy = -150;
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI * 0.95 + (i * (Math.PI * 1.4)) / 5;
      var ex = cx + Math.cos(a) * 82;
      var ey = cy + Math.sin(a) * 44 + 14;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.cos(a) * 42,
        cy + Math.sin(a) * 58 - 14,
        ex,
        ey,
      );
      ctx.quadraticCurveTo(
        cx + Math.cos(a) * 36,
        cy + Math.sin(a) * 34 + 14,
        cx,
        cy,
      );
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx + 8, cy + 12, 5, 0, TAU);
    ctx.arc(cx - 6, cy + 16, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawBackdropCastle(x, y, sc, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = tint;
    ctx.strokeStyle = tint;
    var towers = [
      [-54, 64, 150, 60],
      [-16, 100, 120, 44],
      [28, 150, 80, 52],
      [66, 110, 130, 40],
    ];
    for (var i = 0; i < towers.length; i++) {
      var t = towers[i];
      ctx.beginPath();
      ctx.rect(t[0] - t[3] / 2, -t[1], t[3], t[1] + 20);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(t[0] - t[3] / 2 - 7, -t[1]);
      ctx.lineTo(t[0], -t[1] - 40);
      ctx.lineTo(t[0] + t[3] / 2 + 7, -t[1]);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,235,160,0.7)";
      ctx.beginPath();
      ctx.arc(t[0], -t[1] + 28, 7, Math.PI, 0);
      ctx.lineTo(t[0] + 7, -t[1] + 38);
      ctx.lineTo(t[0] - 7, -t[1] + 38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
    }
    ctx.restore();
  }

  function drawBackdropTorii(x, y, sc, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.strokeStyle = tint;
    ctx.fillStyle = tint;
    ctx.globalAlpha = 0.55;
    ctx.lineCap = "round";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-74, -150);
    ctx.lineTo(-66, 40);
    ctx.moveTo(74, -150);
    ctx.lineTo(66, 40);
    ctx.stroke();
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(-104, -128);
    ctx.quadraticCurveTo(0, -152, 104, -128);
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-88, -94);
    ctx.lineTo(88, -94);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -144);
    ctx.lineTo(0, -116);
    ctx.stroke();
    ctx.restore();
  }

  function drawBackdropCrystal(x, y, sc, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = tint;
    var crystals = [
      [-56, 0, 34, 126],
      [0, -10, 46, 168],
      [58, 0, 32, 118],
    ];
    for (var i = 0; i < crystals.length; i++) {
      var c = crystals[i];
      ctx.beginPath();
      ctx.moveTo(c[0], -c[3]);
      ctx.lineTo(c[0] + c[2], -c[3] * 0.55);
      ctx.lineTo(c[0] + c[2] * 0.7, 20);
      ctx.lineTo(c[0] - c[2] * 0.7, 20);
      ctx.lineTo(c[0] - c[2], -c[3] * 0.55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBackdropPencil(x, y, sc, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = "rgba(43,35,64,0.4)";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    // Eraser.
    ctx.fillStyle = css(PAL.track[1], 1);
    ctx.beginPath();
    ctx.roundRect
      ? ctx.roundRect(-130, -18, 34, 36, 8)
      : ctx.rect(-130, -18, 34, 36);
    ctx.fill();
    ctx.stroke();
    // Metal band.
    ctx.fillStyle = "rgba(220,225,235,0.95)";
    ctx.fillRect(-96, -18, 16, 36);
    ctx.strokeRect(-96, -18, 16, 36);
    // Body.
    ctx.fillStyle = css(PAL.track[0], 1);
    ctx.fillRect(-80, -18, 136, 36);
    ctx.strokeRect(-80, -18, 136, 36);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(-78, -14, 132, 8);
    ctx.fillStyle = css(PAL.accent, 0.8);
    ctx.fillRect(-80, 4, 136, 6);
    // Wood tip and lead.
    ctx.fillStyle = "#f0c890";
    ctx.beginPath();
    ctx.moveTo(56, -18);
    ctx.lineTo(104, 0);
    ctx.lineTo(56, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = css(PAL.patch || "#2b2340", 1);
    ctx.beginPath();
    ctx.moveTo(88, -6);
    ctx.lineTo(104, 0);
    ctx.lineTo(88, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawForegroundFoliage() {
    var period = lowFx ? 430 : 215;
    var par = 0.9;
    var off = -(((dist * par) % period) + period) % period;
    var count = Math.ceil(world.w / period) + 3;
    var stemCol = css(mixColor(PAL.hills[1], [43, 35, 64], 0.4), 0.7);
    var leafCol = css(mixColor(PAL.hills[0], [255, 255, 255], 0.06), 0.75);
    for (var i = 0; i < count; i++) {
      var x = off + i * period;
      var idx = Math.round((x + dist * par) / period);
      var kind = ((idx % 8) + 8) % 8;
      var sc = 0.55 + hash(idx * 3.7) * 0.3;
      var col = css(
        mixColor(PAL.track[((idx % 5) + 5) % 5], PAL.hills[0], 0.42),
        0.85,
      );
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.translate(x + 24 + hash(idx * 1.9) * 46, GY + 3);
      ctx.scale(sc, sc);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      if (kind === 0 || kind === 4) {
        // Grass tuft and tiny sparkle.
        ctx.strokeStyle = stemCol;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.quadraticCurveTo(-12, -14, -18, -22);
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-2, -16, 2, -28);
        ctx.moveTo(8, 0);
        ctx.quadraticCurveTo(13, -13, 19, -20);
        ctx.stroke();
      } else if (kind === 1 || kind === 6) {
        // Daisy.
        ctx.strokeStyle = stemCol;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-4, -14, 0, -24);
        ctx.stroke();
        ctx.fillStyle = leafCol;
        ctx.beginPath();
        ctx.ellipse(8, -9, 8, 4, -0.5, 0, TAU);
        ctx.fill();
        for (var pt = 0; pt < 5; pt++) {
          var pa = (pt * TAU) / 5 - Math.PI / 2;
          ctx.beginPath();
          ctx.arc(Math.cos(pa) * 7, -25 + Math.sin(pa) * 7, 5.2, 0, TAU);
          ctx.fillStyle = col;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, -25, 4.5, 0, TAU);
        ctx.fillStyle = "#ffe066";
        ctx.fill();
        ctx.strokeStyle = "rgba(43,35,64,0.45)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (kind === 2) {
        // Mushroom.
        ctx.fillStyle = "#fff6e6";
        ctx.strokeStyle = "rgba(43,35,64,0.55)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect
          ? ctx.roundRect(-5, -13, 10, 14, 4)
          : ctx.rect(-5, -13, 10, 14);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -15, 15, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.beginPath();
        ctx.arc(-6, -21, 2.6, 0, TAU);
        ctx.arc(5, -19, 2, 0, TAU);
        ctx.fill();
      } else if (kind === 3) {
        // Tulip.
        ctx.strokeStyle = stemCol;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -22);
        ctx.stroke();
        ctx.fillStyle = leafCol;
        ctx.beginPath();
        ctx.ellipse(-8, -8, 9, 4, 0.5, 0, TAU);
        ctx.ellipse(8, -11, 9, 4, -0.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.strokeStyle = "rgba(43,35,64,0.42)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, -34);
        ctx.quadraticCurveTo(-10, -19, 0, -17);
        ctx.quadraticCurveTo(10, -19, 9, -34);
        ctx.lineTo(4, -28);
        ctx.lineTo(0, -36);
        ctx.lineTo(-4, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Clover and pebble.
        ctx.fillStyle = leafCol;
        for (var cl = 0; cl < 3; cl++) {
          var ca = (cl * TAU) / 3 - Math.PI / 2;
          ctx.beginPath();
          ctx.arc(Math.cos(ca) * 7, -16 + Math.sin(ca) * 7, 6, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = stemCol;
        ctx.beginPath();
        ctx.arc(0, -16, 4, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.ellipse(22, -2, 9, 4, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawBackground() {
    var lvBg = currentLevel();
    var themeBg = lvBg.theme;
    var vBg = levelVariant(
      endlessActive && phase !== "title" && !designOpen
        ? endlessTierOf(elapsed)
        : phase === "title" || designOpen
          ? pickedLevel
          : levelIdx,
    );
    // Colour-blended sky per zone, with the scrapbook paper texture on top.
    var sky = ctx.createLinearGradient(0, 0, 0, GY);
    sky.addColorStop(0, css(PAL.sky[0]));
    sky.addColorStop(0.55, css(PAL.sky[1]));
    sky.addColorStop(1, css(PAL.sky[2]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, world.w, world.h);
    if (bgPattern) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = bgPattern;
      ctx.fillRect(0, 0, world.w, world.h);
      ctx.restore();
    }

    // Twinkling stars arrive in the night skies; the count shifts per level.
    if (PAL.stars > 0.02) {
      var starN = Math.max(8, vBg.stars);
      if (lowFx) starN = Math.min(starN, 8);
      for (var t = 0; t < starN; t++) {
        var tw = 0.5 + 0.5 * Math.sin(anim * (1.4 + hash(t) * 1.6) + t * 2.1);
        ctx.save();
        ctx.globalAlpha = PAL.stars * (0.35 + 0.65 * tw);
        ctx.translate(
          hash(t * 3.7 + 1) * world.w,
          30 + hash(t * 5.1 + 2) * 300,
        );
        ctx.rotate(anim * 0.4 + t);
        drawDoodleStar(5 + hash(t * 2.3) * 7, "#fff8d9", "rgba(255,255,255,0)");
        ctx.restore();
      }
    }

    drawThemeBackdrop();
    drawFineBackdrop();

    // Sky orb: a paper sun (or sleepy moon) whose side, height and size come
    // from the level variant. The jazz stage keeps only its spotlights.
    if (themeBg !== "jazz") {
      ctx.save();
      var sunR = vBg.sunSize;
      var sunX =
        vBg.sunSide > 0
          ? world.w - (110 + vBg.layout * 34)
          : 110 + vBg.layout * 34;
      var sunY = vBg.sunY + Math.round((PAL.sunset || 0) * 96);
      var fs = sunR / 64;
      ctx.fillStyle = css(PAL.sun, 0.22);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 1.5 + Math.sin(anim * 2) * 5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = css(PAL.sun, 0.9);
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      for (var ray = 0; ray < 12; ray++) {
        var ra = anim * 0.25 + ray * (TAU / 12);
        var r1 = sunR + 18 * fs,
          r2 = sunR + (ray % 2 ? 28 : 38) * fs;
        ctx.beginPath();
        ctx.moveTo(sunX + Math.cos(ra) * r1, sunY + Math.sin(ra) * r1);
        ctx.lineTo(sunX + Math.cos(ra) * r2, sunY + Math.sin(ra) * r2);
        ctx.stroke();
      }
      ctx.fillStyle = css(PAL.sun);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(43,35,64,0.16)";
      ctx.lineWidth = 4;
      ctx.stroke();
      // Sleepy face.
      ctx.strokeStyle = "rgba(43,35,64,0.45)";
      ctx.fillStyle = "rgba(43,35,64,0.45)";
      ctx.lineWidth = 3.5;
      var blinkOrb = (anim * 0.6 + vBg.light * 3) % 4 < 0.16;
      if (blinkOrb) {
        ctx.beginPath();
        ctx.moveTo(sunX - 31 * fs, sunY - 8 * fs);
        ctx.lineTo(sunX - 13 * fs, sunY - 4 * fs);
        ctx.moveTo(sunX + 31 * fs, sunY - 8 * fs);
        ctx.lineTo(sunX + 13 * fs, sunY - 4 * fs);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(
          sunX - 22 * fs,
          sunY - 8 * fs,
          11 * fs,
          0.15 * Math.PI,
          0.85 * Math.PI,
        );
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(
          sunX + 22 * fs,
          sunY - 8 * fs,
          11 * fs,
          0.15 * Math.PI,
          0.85 * Math.PI,
        );
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(sunX, sunY + 12 * fs, 13 * fs, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sunX - 38 * fs, sunY + 14 * fs, 7 * fs, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sunX + 38 * fs, sunY + 14 * fs, 7 * fs, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Paper clouds drifting slowly. Count varies per level and per theme.
    var cloudMax =
      themeBg === "wizard"
        ? 2
        : themeBg === "jazz" || themeBg === "boardgame"
          ? 3
          : 5;
    var cloudN = Math.min(vBg.clouds, cloudMax);
    if (lowFx) cloudN = Math.min(cloudN, 2);
    for (var c = 0; c < cloudN; c++) {
      var span = world.w + 360;
      var cx =
        ((((c * 320 + 120 - dist * 0.06 - anim * 9) % span) + span) % span) -
        180;
      var cy = 96 + (c % 3) * 82 + Math.sin(anim * 0.5 + c) * 7;
      drawCloud(cx, cy, 0.82 + (c % 3) * 0.13);
    }

    // Little paper birds on the outdoor themes; none on the night or stage.
    var birdN = themeBg === "wizard" || themeBg === "jazz" ? 0 : vBg.birds;
    if (lowFx) birdN = 0;
    for (var bb = 0; bb < birdN; bb++) {
      var bSpan = world.w + 220;
      var bx =
        ((((bb * 431 + 160 - dist * 0.09 - anim * (22 + bb * 9)) % bSpan) +
          bSpan) %
          bSpan) -
        110;
      var by = 120 + bb * 54 + Math.sin(anim * 1.1 + bb * 2.3) * 12;
      var wing = Math.sin(anim * 9 + bb * 1.7) * 7;
      ctx.save();
      ctx.translate(bx, by);
      ctx.strokeStyle = "rgba(43,35,64,0.42)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-14, wing);
      ctx.quadraticCurveTo(-5, -5 - wing * 0.4, 0, 0);
      ctx.quadraticCurveTo(5, -5 - wing * 0.4, 14, wing);
      ctx.stroke();
      ctx.restore();
    }

    // Paper bunting on some levels only (the night and stage themes skip it).
    if (!lowFx && vBg.bunting && themeBg !== "wizard" && themeBg !== "jazz") {
      drawBunting();
    }

    // Floating doodles in the distance, drawn as each theme's own motifs.
    var doodleCount = Math.round(8 + juiceFactor() * 1.3);
    if (lowFx) doodleCount = Math.min(doodleCount, 4);
    for (var k = 0; k < doodleCount; k++) {
      var dspan = world.w + 260;
      var dx = ((((k * 211 + 70 - dist * 0.14) % dspan) + dspan) % dspan) - 130;
      var dy = 150 + hash(k + 3) * 235 + Math.sin(anim * 0.9 + k * 2) * 11;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.sin(anim * 0.45 + k) * 0.35);
      ctx.globalAlpha = 0.58 + clamp(juiceFactor() * 0.03, 0, 0.14);
      var dc = css(PAL.track[k % PAL.track.length]);
      if (themeBg === "wizard" || themeBg === "unicorn") {
        if (themeBg === "unicorn" && k % 4 === 3) {
          heroHeartPath(ctx, 0, 0, 15);
          ctx.fillStyle = dc;
          ctx.fill();
          ctx.strokeStyle = "rgba(43,35,64,0.22)";
          ctx.lineWidth = 3;
          ctx.stroke();
        } else {
          drawDoodleStar(14 + (k % 3) * 6, dc, "rgba(43,35,64,0.22)");
        }
      } else if (themeBg === "boardgame") {
        if (k % 2 === 0) drawDoodleCard(29, dc);
        else drawDoodleDie(25, dc);
      } else if (themeBg === "jazz") {
        drawNote(0, 0, 22 + (k % 3) * 6, dc, Math.sin(anim * 0.45 + k) * 0.3);
      } else if (themeBg === "sushi") {
        if (k % 3 === 0) {
          heroHeartPath(ctx, 0, 0, 13);
          ctx.fillStyle = dc;
          ctx.fill();
          ctx.strokeStyle = "rgba(43,35,64,0.22)";
          ctx.lineWidth = 3;
          ctx.stroke();
        } else {
          drawDoodleStar(16 + (k % 3) * 5, dc, "rgba(43,35,64,0.22)");
        }
      } else {
        drawDoodleStar(18 + (k % 3) * 6, dc, "rgba(43,35,64,0.22)");
      }
      ctx.restore();
    }

    // Layered paper hills behind the ground; skyline shape shifts per level.
    var hillShift = (vBg.layout - 1.5) * 18;
    drawHills(
      PAL.hills[0],
      0.22,
      320 + vBg.layout * 34,
      178 + hillShift,
      20,
      1,
    );
    drawHills(
      PAL.hills[1],
      0.38,
      268 + vBg.layout * 22,
      128 - hillShift * 0.6,
      48,
      2,
    );
    drawForegroundFoliage();
  }

  function drawThemeBackdrop() {
    var lv = currentLevel();
    var theme = lv.theme;
    var jf = juiceFactor();
    if (theme === "unicorn") {
      // Soft pastel rainbow arcs in the sky.
      var colors = ["#ff9ec2", "#ffd66b", "#9ee8c4", "#8fd9ff", "#c9b6ff"];
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.lineCap = "round";
      for (var r = 0; r < colors.length; r++) {
        ctx.strokeStyle = colors[r];
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.arc(
          250 + Math.sin(anim * 0.3) * 8,
          GY + 30,
          300 - r * 15,
          Math.PI * 1.08,
          Math.PI * 1.92,
        );
        ctx.stroke();
      }
      // A second small rainbow far right at higher juice.
      if (jf > 3) {
        ctx.globalAlpha = 0.3;
        for (r = 0; r < colors.length; r++) {
          ctx.strokeStyle = colors[r];
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.arc(
            world.w - 130,
            GY + 20,
            210 - r * 11,
            Math.PI * 1.08,
            Math.PI * 1.92,
          );
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (theme === "wizard") {
      // Floating candles drift across the night sky.
      var candleCount = 5 + Math.round(jf * 0.6);
      for (var c = 0; c < candleCount; c++) {
        var span = world.w + 200;
        var cx =
          ((((c * 290 + 120 - dist * 0.06 - anim * 8) % span) + span) % span) -
          100;
        var cy = 170 + (c % 3) * 86 + Math.sin(anim * 1.1 + c * 1.8) * 12;
        drawCandle(cx, cy, 0.8 + (c % 2) * 0.3);
      }
    } else if (theme === "pineapple") {
      var img = images.pineapple;
      if (img) {
        for (var p = 0; p < 3; p++) {
          var span2 = world.w + 320;
          var px =
            ((((p * 470 + 180 - dist * 0.07) % span2) + span2) % span2) - 160;
          var py = 190 + (p % 2) * 165 + Math.sin(anim * 0.8 + p * 2) * 12;
          var sz = 120 + (p % 2) * 35;
          ctx.save();
          ctx.globalAlpha = 0.15;
          ctx.translate(px, py);
          ctx.rotate(0.12 + Math.sin(anim * 0.6 + p) * 0.08);
          ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
          ctx.restore();
        }
      }
    } else if (theme === "sushi") {
      var simg = images.pickup;
      if (simg) {
        for (var s = 0; s < 3; s++) {
          var span3 = world.w + 340;
          var sx =
            ((((s * 460 + 140 - dist * 0.07) % span3) + span3) % span3) - 170;
          var sy = 205 + (s % 2) * 150 + Math.sin(anim * 0.9 + s * 2.2) * 10;
          var ssz = 112 + (s % 2) * 30;
          ctx.save();
          ctx.globalAlpha = 0.16;
          ctx.translate(sx, sy);
          ctx.rotate(-0.08 + Math.sin(anim * 0.5 + s) * 0.08);
          ctx.drawImage(simg, -ssz / 2, -ssz / 2, ssz, ssz);
          ctx.restore();
        }
      }
    } else if (theme === "boardgame") {
      // Oversized faded board-game pieces in the sky.
      var pieces = 3 + Math.round(jf * 0.35);
      for (var b = 0; b < pieces; b++) {
        var span4 = world.w + 300;
        var bx =
          ((((b * 410 + 170 - dist * 0.05) % span4) + span4) % span4) - 150;
        var by = 200 + (b % 2) * 155 + Math.sin(anim * 0.7 + b) * 10;
        ctx.save();
        ctx.globalAlpha = 0.17;
        ctx.translate(bx, by);
        ctx.rotate(
          Math.sin(anim * 0.35 + b * 1.7) * 0.4 + (b % 2 ? 0.2 : -0.15),
        );
        if (b % 2 === 0)
          drawDoodleDie(64, css(PAL.track[b % PAL.track.length]));
        else drawDoodleCard(58, css(PAL.track[b % PAL.track.length]));
        ctx.restore();
      }
    } else if (theme === "jazz") {
      // Swinging stage spotlights and floating golden notes.
      ctx.save();
      for (var sl = 0; sl < 2; sl++) {
        var dir = sl === 0 ? 1 : -1;
        var ox = sl === 0 ? 140 : world.w - 140;
        var ang = dir * (0.28 + Math.sin(anim * 0.8 + sl * 2) * 0.22);
        ctx.save();
        ctx.translate(ox, 0);
        ctx.rotate(ang);
        var beam = ctx.createLinearGradient(0, 0, 0, GY + 120);
        beam.addColorStop(
          0,
          sl === 0 ? "rgba(255,214,107,0.32)" : "rgba(143,217,255,0.24)",
        );
        beam.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(26, 0);
        ctx.lineTo(300, GY + 160);
        ctx.lineTo(-220, GY + 160);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      for (var n = 0; n < 8; n++) {
        var nspan = world.w + 260;
        var nx =
          ((((n * 260 + 80 - dist * 0.1 - anim * 12) % nspan) + nspan) %
            nspan) -
          130;
        var ny = 150 + hash(n * 3.1) * 260 + Math.sin(anim * 1.2 + n) * 16;
        drawNote(
          nx,
          ny,
          26 + (n % 3) * 8,
          css(PAL.track[n % PAL.track.length], 0.7),
          Math.sin(anim * 0.9 + n) * 0.3,
        );
      }
      var saximg = images.sax;
      if (saximg) {
        for (var q = 0; q < 2; q++) {
          var qspan = world.w + 360;
          var qx =
            ((((q * 520 + 240 - dist * 0.06) % qspan) + qspan) % qspan) - 180;
          var qy = 220 + q * 150 + Math.sin(anim * 1.1 + q) * 12;
          ctx.save();
          ctx.globalAlpha = 0.16;
          ctx.translate(qx, qy);
          ctx.rotate(-0.18 + Math.sin(anim * 0.7 + q) * 0.1);
          ctx.drawImage(saximg, -90, -90, 180, 180);
          ctx.restore();
        }
      }
    }
  }

  function drawNote(x, y, size, color, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * 0.13);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(0, size * 0.5, size * 0.32, size * 0.23, -0.35, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(size * 0.27, size * 0.42);
    ctx.lineTo(size * 0.27, -size * 0.55);
    ctx.quadraticCurveTo(size * 0.68, -size * 0.35, size * 0.56, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawCandle(x, y, sc) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    var flick = Math.sin(anim * 9 + x * 0.03) * 0.16;
    // Warm halo.
    var g = ctx.createRadialGradient(0, -28, 2, 0, -28, 42);
    g.addColorStop(0, "rgba(255,224,130,0.5)");
    g.addColorStop(1, "rgba(255,224,130,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -28, 44, 0, TAU);
    ctx.fill();
    // Wax body.
    ctx.fillStyle = "#fff7e0";
    ctx.strokeStyle = "rgba(43,35,64,0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-10, -8, 20, 44, 6);
    else ctx.rect(-10, -8, 20, 44);
    ctx.fill();
    ctx.stroke();
    // Wax drips.
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath();
    ctx.ellipse(-4, 0, 5, 9, 0.2, 0, TAU);
    ctx.fill();
    // Flame.
    ctx.fillStyle = "#ffcf4d";
    ctx.beginPath();
    ctx.ellipse(flick * 7, -24, 8, 15, flick, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#fff6d0";
    ctx.beginPath();
    ctx.ellipse(flick * 4, -21, 3.5, 8, flick, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawCloud(x, y, sc) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    // Soft paper shadow.
    ctx.fillStyle = "rgba(43,35,64,0.1)";
    ctx.beginPath();
    ctx.arc(-46, 13, 28, 0, TAU);
    ctx.arc(-10, -3, 40, 0, TAU);
    ctx.arc(38, 7, 32, 0, TAU);
    ctx.arc(2, 27, 36, 0, TAU);
    ctx.fill();
    // Puffy body.
    var cloudRgb = hexToRgb(PAL.cloud);
    var cg = ctx.createLinearGradient(0, -48, 0, 54);
    cg.addColorStop(0, css(mixColor(cloudRgb, [255, 255, 255], 0.55)));
    cg.addColorStop(0.65, css(cloudRgb, 0.98));
    cg.addColorStop(1, css(mixColor(cloudRgb, [43, 35, 64], 0.12), 0.9));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(-46, 6, 28, 0, TAU);
    ctx.arc(-10, -10, 40, 0, TAU);
    ctx.arc(38, 0, 32, 0, TAU);
    ctx.arc(2, 20, 36, 0, TAU);
    ctx.fill();
    // Shaded underside.
    ctx.fillStyle = "rgba(43,35,64,0.07)";
    ctx.beginPath();
    ctx.arc(0, 27, 34, 0, TAU);
    ctx.arc(-43, 16, 24, 0, TAU);
    ctx.arc(34, 20, 24, 0, TAU);
    ctx.fill();
    // Top highlight swirls.
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-14, -14, 22, Math.PI * 1.08, Math.PI * 1.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(30, 0, 16, Math.PI * 1.1, Math.PI * 1.45);
    ctx.stroke();
    // Sleepy face.
    ctx.strokeStyle = "rgba(43,35,64,0.36)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-16, 8, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(12, 6, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, 17, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,179,199,0.5)";
    ctx.beginPath();
    ctx.arc(-30, 17, 6, 0, TAU);
    ctx.arc(26, 15, 6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawBunting() {
    var seg = 78;
    var par = 0.3;
    var off = -(((dist * par) % seg) + seg) % seg;
    var y = 74;
    ctx.save();
    // Twisted string with tiny shadow.
    ctx.strokeStyle = "rgba(43,35,64,0.12)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, y + 2);
    ctx.quadraticCurveTo(world.w * 0.25, y + 14, world.w * 0.5, y + 4);
    ctx.quadraticCurveTo(world.w * 0.75, y - 6, world.w, y + 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(43,35,64,0.34)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(world.w * 0.25, y + 12, world.w * 0.5, y + 2);
    ctx.quadraticCurveTo(world.w * 0.75, y - 8, world.w, y);
    ctx.stroke();
    var count = Math.ceil(world.w / seg) + 3;
    for (var i = 0; i < count; i++) {
      var x = off + i * seg;
      var idx = Math.floor((x + dist * par) / seg);
      var col =
        PAL.track[
          ((idx % PAL.track.length) + PAL.track.length) % PAL.track.length
        ];
      var sway = Math.sin(anim * 2 + idx * 0.7) * 4;
      var flagY = y + Math.sin(((x + seg / 2) / world.w) * Math.PI * 2) * 3;
      ctx.beginPath();
      ctx.moveTo(x + 4, flagY);
      ctx.lineTo(x + seg - 4, flagY);
      ctx.lineTo(x + seg / 2 + sway, flagY + 31);
      ctx.closePath();
      ctx.fillStyle = css(col, 0.94);
      ctx.fill();
      ctx.strokeStyle = "rgba(43,35,64,0.28)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Painted pattern on each flag.
      ctx.save();
      ctx.translate(x + seg / 2, flagY + 13);
      if (i % 3 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.62)";
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, TAU);
        ctx.fill();
      } else if (i % 3 === 1) {
        ctx.strokeStyle = "rgba(255,255,255,0.62)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-13, -3);
        ctx.lineTo(13, -3);
        ctx.moveTo(-9, 3);
        ctx.lineTo(9, 3);
        ctx.stroke();
      } else {
        drawDoodleStar(6, "rgba(255,255,255,0.68)", "rgba(255,255,255,0)");
      }
      ctx.restore();
      // Little knot at the string.
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.beginPath();
      ctx.arc(x + 4, flagY, 2.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDoodleStar(r, fill, stroke) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (i * Math.PI) / 5;
      var rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  function drawDoodleCard(size, fill) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = "rgba(43,35,64,0.28)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (ctx.roundRect)
      ctx.roundRect(-size / 2, -size / 2 - 4, size, size + 10, 7);
    else ctx.rect(-size / 2, -size / 2 - 4, size, size + 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.arc(0, 2, size * 0.18, 0, TAU);
    ctx.fill();
  }

  function drawDoodleDie(size, fill) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = "rgba(43,35,64,0.28)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-size / 2, -size / 2, size, size, 7);
    else ctx.rect(-size / 2, -size / 2, size, size);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(43,35,64,0.4)";
    var o = size * 0.22;
    var pts = [
      [-o, -o],
      [o, -o],
      [0, 0],
      [-o, o],
      [o, o],
    ];
    for (var i = 0; i < pts.length; i++) {
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], size * 0.07, 0, TAU);
      ctx.fill();
    }
  }

  function drawHills(color, par, period, radius, lift, seed) {
    var offset = -(((dist * par) % period) + period) % period;
    for (var x = offset - period; x < world.w + period; x += period) {
      var idx = Math.round((x + dist * par) / period);
      var h = hash(idx * 13 + seed);
      var cx = x + period * 0.5;
      var rr = radius + h * 40;
      ctx.fillStyle = css(color);
      ctx.beginPath();
      ctx.arc(cx, GY + lift + 40, rr, Math.PI, 0);
      ctx.fill();
      // Paper polka dots and contour strokes on the hill.
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      for (var j = 0; j < 6; j++) {
        var px = cx + (j - 2.5) * rr * 0.25;
        var py = GY - rr * 0.3 - hash(idx * 7 + j + seed) * rr * 0.45;
        ctx.beginPath();
        ctx.arc(px, py, 4 + (j % 3) * 1.6, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, GY + lift + 40, rr - 12, Math.PI * 1.13, Math.PI * 1.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, GY + lift + 40, rr - 25, Math.PI * 1.42, Math.PI * 1.72);
      ctx.stroke();
      // Tiny hill flower.
      var fx = cx + (hash(idx * 5.1 + seed) - 0.5) * rr * 1.1;
      var fy = GY - rr * 0.38 - hash(idx * 2.9 + seed) * rr * 0.25;
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      for (var fp = 0; fp < 5; fp++) {
        var fa = (fp * TAU) / 5;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(fa) * 4, fy + Math.sin(fa) * 4, 3.2, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,214,107,0.8)";
      ctx.beginPath();
      ctx.arc(fx, fy, 2.8, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = css(color);
    ctx.fillRect(0, GY, world.w, world.h - GY);
  }

  function drawSpeedLines() {
    if (phase !== "playing") return;
    var jf = juiceFactor();
    var d = clamp(jf / 6, 0, 1);
    var dashK = dashTimer > 0 ? clamp(dashTimer / DASH_DUR, 0, 1) : 0;
    var dashBoost = 1 + dashK * 3.4;
    var n =
      Math.round(lerp(12, 38, d) + Math.min(levelIdx, 5) * 5) +
      Math.round(44 * dashK);
    if (lowFx) n = Math.round(n * 0.55);
    ctx.save();
    ctx.lineCap = "round";
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < n; i++) {
        var span = world.w + 420;
        var pos =
          (anim * (speed * (1.6 + pass * 0.9) * dashBoost) +
            hash(i * 5.3 + pass * 9) * span) %
          span;
        var x = world.w + 160 - pos;
        var y = 80 + hash(i * 7.9 + 3 + pass) * 420;
        var len =
          (lerp(26, 110, d) + Math.min(levelIdx, 5) * 9) *
          (0.45 + hash(i * 2.1 + pass * 4)) *
          (pass === 0 ? 1 : 1.7) *
          (1 + dashK * 2.1);
        ctx.strokeStyle =
          dashK > 0 && i % 3 === 0
            ? "rgba(190,244,255," + (0.35 + 0.45 * dashK) + ")"
            : i % 5 === 0
              ? css(PAL.accent, 0.16 + d * 0.32)
              : i % 5 === 1
                ? css(PAL.track[0], 0.12 + d * 0.24)
                : "rgba(255,255,255," + (0.08 + d * 0.28) + ")";
        ctx.lineWidth =
          (1.5 + (i % 4) + Math.min(levelIdx, 5) * 0.35) *
          (pass === 0 ? 0.8 : 1.4) *
          (1 + dashK * 0.8);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Dash afterimages: cyan glass silhouettes of the hero and bright streaks
  // that sweep left behind, so a dash reads as a blue comet rush.
  function drawDashTrail() {
    if (!dashTrail.length && !dashStreaks.length) return;
    ctx.save();
    ctx.lineCap = "round";
    var dashStep = lowFx ? 2 : 1;
    // Dark cyan drop shadow behind each ghost so it reads on bright skies.
    for (var si = 0; si < (lowFx ? 0 : dashTrail.length); si++) {
      var sg = dashTrail[si];
      var sa = clamp(1 - sg.age / sg.life, 0, 1);
      if (sa <= 0) continue;
      ctx.fillStyle = "rgba(24,104,160," + 0.22 * sa + ")";
      roundRectPath(
        sg.x - 50 * (sg.sx || 1),
        sg.y - 34 * (sg.sy || 1) + 4,
        52 * (sg.sx || 1),
        52 * (sg.sy || 1),
        16,
      );
      ctx.fill();
    }
    for (var i = 0; i < dashTrail.length; i += dashStep) {
      var g = dashTrail[i];
      var a = clamp(1 - g.age / g.life, 0, 1);
      if (a <= 0) continue;
      var ww = 50 * (g.sx || 1);
      var hh = 46 * (g.sy || 1);
      var gx0 = g.x - ww * 1.9;
      var grd = ctx.createLinearGradient(gx0, 0, g.x + 14, 0);
      grd.addColorStop(0, "rgba(56,170,238,0)");
      grd.addColorStop(0.5, "rgba(56,170,238," + 0.34 * a + ")");
      grd.addColorStop(1, "rgba(150,228,255," + 0.6 * a + ")");
      ctx.fillStyle = grd;
      roundRectPath(gx0, g.y - hh * 0.72, ww * 1.9, hh * 1.44, 18);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(g.x - 6, g.y - 16, 23, 0, TAU);
      ctx.fill();
      // bright speed slits inside the ghost
      ctx.strokeStyle = "rgba(255,255,255," + 0.85 * a + ")";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(g.x - 56 - (1 - a) * 90, g.y - 12);
      ctx.lineTo(g.x - 2, g.y - 12);
      ctx.moveTo(g.x - 40 - (1 - a) * 90, g.y + 8);
      ctx.lineTo(g.x - 2, g.y + 8);
      ctx.stroke();
    }
    for (var j = 0; j < dashStreaks.length; j += dashStep) {
      var st2 = dashStreaks[j];
      var al = clamp(1 - st2.age / st2.life, 0, 1);
      if (al <= 0) continue;
      ctx.globalAlpha = al * 0.9;
      ctx.strokeStyle = st2.col;
      ctx.lineWidth = st2.w;
      ctx.beginPath();
      ctx.moveTo(st2.x, st2.y);
      ctx.lineTo(st2.x + st2.len * (0.55 + 0.45 * al), st2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawProps() {
    for (var i = 0; i < props.length; i++) {
      var pr = props[i];
      if (pr.x < -70 || pr.x > world.w + 70) continue;
      var baseCol =
        PAL.track[
          ((pr.color % PAL.track.length) + PAL.track.length) % PAL.track.length
        ];
      // Faded, low-contrast decorations stay in the background layer.
      var col = css(mixColor(baseCol, PAL.hills[0], 0.5), 0.85);
      var s = pr.size * 0.78;
      var bob = Math.sin(anim * 2.2 + pr.age) * 1.1;
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.translate(pr.x, GY - s * 0.5 + bob);
      ctx.rotate(pr.tilt + Math.sin(anim * 1.5 + pr.age) * 0.05);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(43,35,64,0.45)";
      ctx.lineWidth = 2.5;
      if (pr.kind === "flower") {
        ctx.strokeStyle = "#5faf78";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.55);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.strokeStyle = "rgba(43,35,64,0.45)";
        ctx.lineWidth = 2;
        for (var p = 0; p < 5; p++) {
          var a = p * (TAU / 5) - Math.PI / 2;
          ctx.beginPath();
          ctx.arc(
            Math.cos(a) * s * 0.32,
            Math.sin(a) * s * 0.32 - s * 0.1,
            s * 0.26,
            0,
            TAU,
          );
          ctx.fillStyle = col;
          ctx.fill();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, -s * 0.1, s * 0.18, 0, TAU);
        ctx.fillStyle = "#ffd66b";
        ctx.fill();
        ctx.stroke();
      } else if (pr.kind === "lollipop") {
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.6);
        ctx.lineTo(0, -s * 0.05);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -s * 0.45, s * 0.42, 0, TAU);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.8)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -s * 0.45, s * 0.22, 0.2, Math.PI * 1.4);
        ctx.stroke();
      } else if (pr.kind === "star") {
        ctx.translate(0, -s * 0.15);
        drawDoodleStar(s * 0.58, col, "#2b2340");
      } else if (
        pr.kind === "pineapple" ||
        pr.kind === "wand" ||
        pr.kind === "sushi" ||
        pr.kind === "sax"
      ) {
        var pimg =
          pr.kind === "pineapple"
            ? images.pineapple
            : pr.kind === "wand"
              ? images.wand
              : pr.kind === "sax"
                ? images.sax
                : images.pickup;
        if (pimg) {
          var psz = s * 1.75;
          ctx.drawImage(pimg, -psz / 2, -s * 0.3 - psz / 2, psz, psz);
        } else {
          drawDoodleStar(s * 0.5, col, "#2b2340");
        }
      } else if (pr.kind === "note") {
        drawNote(
          0,
          -s * 0.55,
          s * 0.75,
          col,
          Math.sin(anim * 2 + pr.age) * 0.15,
        );
      } else if (pr.kind === "candle") {
        drawCandle(0, -s * 0.55, s / 62);
      } else if (pr.kind === "die") {
        drawDoodleDie(s * 1.05, col);
      } else if (pr.kind === "boba") {
        // Cute bubble tea cup with a straw.
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(s * 0.08, -s * 0.72);
        ctx.lineTo(s * 0.16, -s * 0.3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.3, -s * 0.32);
        ctx.lineTo(s * 0.3, -s * 0.32);
        ctx.lineTo(s * 0.22, s * 0.5);
        ctx.lineTo(-s * 0.22, s * 0.5);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.ellipse(-s * 0.1, -s * 0.1, s * 0.05, s * 0.18, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#2b2340";
        ctx.beginPath();
        ctx.arc(-s * 0.1, s * 0.34, s * 0.055, 0, TAU);
        ctx.arc(s * 0.04, s * 0.38, s * 0.055, 0, TAU);
        ctx.arc(s * 0.14, s * 0.3, s * 0.05, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#ffe08a";
        ctx.beginPath();
        ctx.ellipse(0, -s * 0.36, s * 0.33, s * 0.08, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else if (pr.kind === "mushroom") {
        ctx.fillStyle = "#fff6e6";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-s * 0.16, 0, s * 0.32, s * 0.55, 5);
        else ctx.rect(-s * 0.16, 0, s * 0.32, s * 0.55);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.48, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.beginPath();
        ctx.arc(-s * 0.18, -s * 0.2, s * 0.08, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(s * 0.2, -s * 0.14, s * 0.06, 0, TAU);
        ctx.fill();
      } else {
        // Pinwheel
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.6);
        ctx.lineTo(0, 0);
        ctx.stroke();
        var spin = anim * 2.4 + pr.age;
        for (var v = 0; v < 4; v++) {
          var va = spin + v * (Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(va) * s * 0.5, Math.sin(va) * s * 0.5);
          ctx.lineTo(
            Math.cos(va + 0.9) * s * 0.34,
            Math.sin(va + 0.9) * s * 0.34,
          );
          ctx.closePath();
          ctx.fillStyle = v % 2 ? col : "#ffd66b";
          ctx.fill();
          ctx.strokeStyle = "#2b2340";
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.09, 0, TAU);
        ctx.fillStyle = "#ff9ec2";
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawGround() {
    // Paper strip ground with painted gradients, grain and stamps.
    var groundBase = hexToRgb(PAL.ground);
    var gg = ctx.createLinearGradient(0, GY, 0, world.h);
    gg.addColorStop(0, css(groundBase));
    gg.addColorStop(0.55, css(mixColor(groundBase, PAL.accent, 0.09)));
    gg.addColorStop(1, css(mixColor(groundBase, PAL.accent, 0.18)));
    ctx.fillStyle = gg;
    ctx.fillRect(0, GY, world.w, world.h - GY);
    // Paper grain speckles (skipped in low-FX).
    ctx.save();
    ctx.fillStyle = "rgba(43,35,64,0.09)";
    for (var gs = 0; gs < (lowFx ? 0 : 36); gs++) {
      var sx =
        ((((gs * 173 + 31 - dist * 0.5) % (world.w + 40)) + (world.w + 40)) %
          (world.w + 40)) -
        20;
      var sy = GY + 16 + hash(gs * 2.7) * (world.h - GY - 24);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6 + (gs % 3) * 0.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // Bright paper rim.
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(0, GY + 3, world.w, 4);

    // Board-game track: bouncing pastel stepping circles.
    var step = 92;
    var start = -((dist % step) + step) % step;
    ctx.save();
    ctx.strokeStyle = "rgba(43,35,64,0.16)";
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(0, GY + 72);
    ctx.lineTo(world.w, GY + 72);
    ctx.stroke();
    ctx.setLineDash([]);
    var count = Math.ceil(world.w / step) + 3;
    for (var i = 0; i < count; i++) {
      var x = start + i * step + 24;
      var idx = Math.floor((x + dist) / step);
      var c =
        PAL.track[
          ((idx % PAL.track.length) + PAL.track.length) % PAL.track.length
        ];
      var pop =
        1 +
        Math.sin(anim * 4 + idx * 1.3) *
          (0.06 + Math.min(levelIdx, 5) * 0.025) +
        beatFlash * (0.04 + Math.min(levelIdx, 5) * 0.015);
      // Drop shadow under each stepping stone.
      ctx.beginPath();
      ctx.arc(x + 2, GY + 75, 20 * pop, 0, TAU);
      ctx.fillStyle = "rgba(43,35,64,0.14)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, GY + 72, 20 * pop, 0, TAU);
      ctx.fillStyle = css(c);
      ctx.fill();
      ctx.strokeStyle = "rgba(43,35,64,0.42)";
      ctx.lineWidth = 4;
      ctx.stroke();
      // Inner ring and shine.
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, GY + 72, 12 * pop, Math.PI * 1.05, Math.PI * 1.55);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.62)";
      ctx.beginPath();
      ctx.arc(x - 6, GY + 66, 5, 0, TAU);
      ctx.fill();
      // Tiny star stitch between stones.
      var tx = x + step * 0.5;
      ctx.save();
      ctx.translate(tx, GY + 40);
      ctx.rotate(Math.PI / 4 + Math.sin(anim * 2 + idx) * 0.15);
      ctx.fillStyle = css(c, 0.55);
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
    // Little hand-drawn dashes near the surface.
    ctx.strokeStyle = "rgba(43,35,64,0.22)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    var dash = 64;
    var dstart = -((dist % dash) + dash) % dash;
    for (var d = 0; d < Math.ceil(world.w / dash) + 2; d++) {
      var dx = dstart + d * dash + 14;
      ctx.beginPath();
      ctx.moveTo(dx, GY + 22);
      ctx.quadraticCurveTo(dx + 11, GY + 18, dx + 22, GY + 22);
      ctx.stroke();
    }
    // Tiny stamped flowers and hearts along the paper strip.
    for (var st = 0; st < Math.ceil(world.w / 288) + 2; st++) {
      var stx = (-(((dist * 0.75) % 288) + 288) % 288) + st * 288 + 80;
      var sty = GY + 104 + Math.sin(st * 1.7) * 6;
      ctx.save();
      ctx.translate(stx, sty);
      ctx.globalAlpha = 0.6;
      if (st % 2 === 0) {
        heroHeartPath(ctx, 0, 0, 7);
        ctx.fillStyle = css(PAL.track[(st + 1) % PAL.track.length], 0.85);
        ctx.fill();
      } else {
        ctx.fillStyle = css(PAL.accent, 0.65);
        for (var sf = 0; sf < 5; sf++) {
          var sfa = (sf * TAU) / 5;
          ctx.beginPath();
          ctx.ellipse(Math.cos(sfa) * 6, Math.sin(sfa) * 6, 4, 6, sfa, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // Top edge line with a second soft line for a hand-inked look.
    ctx.strokeStyle = "rgba(43,35,64,0.18)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, GY + 2);
    ctx.lineTo(world.w, GY + 2);
    ctx.stroke();
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, GY);
    ctx.lineTo(world.w, GY);
    ctx.stroke();
  }

  // Crumble block: a brittle sandstone slab with cracks. It shakes when the
  // hero lands on it, drops crumbs, then tumbles off the track.
  function drawCrumbleBlock(ob) {
    var x = ob.x,
      y = ob.y,
      w = ob.w,
      h = ob.h;
    var falling = ob.crumbleFall > 0;
    var armed = !falling && ob.crumbleT > 0;
    var urgent = armed && ob.crumbleT < 0.42;
    ctx.save();
    if (falling) {
      ctx.globalAlpha = Math.max(0, 1 - ob.crumbleFall / 0.8);
      var pivot = Math.round(x) % 2 === 0 ? 1 : -1;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(ob.crumbleFall * 2.4 * pivot);
      ctx.translate(-(x + w / 2), -(y + h / 2));
    } else if (armed) {
      var shk = urgent ? 3.4 : 1.5;
      ctx.translate(Math.sin(anim * 72) * shk, Math.cos(anim * 58) * shk * 0.5);
    }
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "#ffd9a0");
    g.addColorStop(1, "#e8a35f");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 5;
    roundRectPath(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    // top landing ledge highlight
    ctx.fillStyle = "#fff1d6";
    roundRectPath(x + 5, y + 4, w - 10, 9, 4);
    ctx.fill();
    // crack lines
    ctx.strokeStyle = "rgba(43,35,64,0.65)";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.22, y + 5);
    ctx.lineTo(x + w * 0.36, y + h * 0.38);
    ctx.lineTo(x + w * 0.28, y + h * 0.58);
    ctx.lineTo(x + w * 0.42, y + h * 0.82);
    ctx.moveTo(x + w * 0.36, y + h * 0.38);
    ctx.lineTo(x + w * 0.62, y + h * 0.46);
    ctx.lineTo(x + w * 0.78, y + h * 0.22);
    ctx.moveTo(x + w * 0.62, y + h * 0.46);
    ctx.lineTo(x + w * 0.58, y + h * 0.74);
    ctx.stroke();
    // small "fragile" crack badge at the centre
    ctx.fillStyle = "#fffaf2";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.56, 12, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#c96a1e";
    ctx.font = "900 15px Fredoka, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("!", x + w / 2, y + h * 0.56 + 0.5);
    if (armed) {
      var n = urgent ? 4 : 2;
      ctx.fillStyle = "#c98a4d";
      for (var ci = 0; ci < n; ci++) {
        var ph = (anim * 3.2 + ci * 0.37) % 1;
        ctx.beginPath();
        ctx.arc(
          x + w * (0.2 + ci * 0.2),
          y + h + ph * (urgent ? 30 : 16),
          3.2 - ci * 0.4,
          0,
          TAU,
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawBlock(ob) {
    if (ob.crumble) {
      drawCrumbleBlock(ob);
      return;
    }
    var x = ob.x,
      y = ob.y,
      w = ob.w,
      h = ob.h;
    ctx.save();
    var pulse = 0.5 + 0.5 * Math.sin(anim * 4 + x * 0.02);
    // Danger glow.
    ctx.fillStyle = "rgba(255,93,111," + (0.1 + pulse * 0.08) + ")";
    roundRectPath(x - 7, y - 7, w + 14, h + 14, 16);
    ctx.fill();
    // Drop shadow.
    ctx.fillStyle = "rgba(43,35,64,0.24)";
    roundRectPath(x + 4, y + 6, w, h, 12);
    ctx.fill();
    // Dark hazard crate body.
    var grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, "#3b3158");
    grad.addColorStop(1, "#231c3a");
    ctx.fillStyle = grad;
    roundRectPath(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = "#17122b";
    ctx.lineWidth = 5;
    ctx.stroke();
    // Inner amber frame.
    ctx.strokeStyle = "rgba(255,179,71,0.92)";
    ctx.lineWidth = 3;
    roundRectPath(x + 6, y + 6, w - 12, h - 12, 8);
    ctx.stroke();
    // Bottom hazard stripe band.
    ctx.save();
    roundRectPath(x + 6, y + 6, w - 12, h - 12, 8);
    ctx.clip();
    var bandH = Math.min(15, h * 0.26);
    var bandY = y + h - 6 - bandH;
    ctx.fillStyle = "#ffb347";
    ctx.fillRect(x + 6, bandY, w - 12, bandH);
    ctx.fillStyle = "#1f1933";
    for (var sx = x - bandH; sx < x + w + bandH; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, bandY + bandH);
      ctx.lineTo(sx + 7, bandY + bandH);
      ctx.lineTo(sx + 7 + bandH, bandY);
      ctx.lineTo(sx + bandH, bandY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Center warning disc with exclamation mark.
    var cx = x + w * 0.5;
    var cy = y + h * 0.42;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * 0.25, 0, TAU);
    ctx.fillStyle = "#ff5d6f";
    ctx.fill();
    ctx.strokeStyle = "#17122b";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = "#fffaf2";
    var ew = Math.max(3, w * 0.075);
    roundRectPath(cx - ew / 2, cy - h * 0.13, ew, h * 0.16, ew / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + h * 0.1, ew * 0.75, 0, TAU);
    ctx.fill();
    // Top corner bolts.
    ctx.fillStyle = "rgba(255,250,242,0.72)";
    for (var bi = 0; bi < 2; bi++) {
      ctx.beginPath();
      ctx.arc(x + 11 + bi * (w - 22), y + 11, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSpike(s) {
    if (s.ceil) {
      // Ceiling spike: the floor spike mirrored to hang from the ceiling line.
      ctx.save();
      ctx.translate(0, CEIL_Y);
      ctx.scale(1, -1);
      ctx.translate(0, -GY);
      drawSpike({ x: s.x, w: s.w, h: s.h });
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.lineJoin = "round";
    var x = s.x,
      w = s.w,
      h = s.h - 4;
    var wob = Math.sin(anim * 5 + s.x * 0.03) * 1.4;
    // Danger glow so spikes pop from the pastel background instead of blending
    // into it (the first tutorial spike was almost invisible without this).
    var gp = 0.5 + 0.5 * Math.sin(anim * 6 + s.x * 0.02);
    var glowR = w * 1.55 + 16;
    var glow = ctx.createRadialGradient(
      x + w / 2,
      GY - h * 0.45,
      3,
      x + w / 2,
      GY - h * 0.45,
      glowR,
    );
    glow.addColorStop(0, "rgba(255,86,110," + (0.44 + gp * 0.2) + ")");
    glow.addColorStop(0.55, "rgba(255,120,90," + (0.16 + gp * 0.08) + ")");
    glow.addColorStop(1, "rgba(255,120,90,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x + w / 2, GY - h * 0.45, glowR, 0, TAU);
    ctx.fill();
    // Ringed footprint on the ground.
    ctx.strokeStyle = "rgba(43,35,64," + (0.4 + gp * 0.25) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, GY + 2, w * 0.62, 7, 0, 0, TAU);
    ctx.stroke();
    // Soft base shadow.
    ctx.fillStyle = "rgba(43,35,64,0.16)";
    ctx.beginPath();
    ctx.ellipse(x + w / 2, GY + 2, w * 0.5, 6, 0, 0, TAU);
    ctx.fill();
    // Pencil point: gradient body, lighter core and a shaded flank.
    var sg = ctx.createLinearGradient(x + w * 0.2, GY - h, x + w * 0.8, GY);
    sg.addColorStop(0, "#ffb07a");
    sg.addColorStop(0.55, "#ff6b5e");
    sg.addColorStop(1, "#d9445f");
    ctx.beginPath();
    ctx.moveTo(x + 3, GY);
    ctx.lineTo(x + w * 0.5 + wob, GY - h);
    ctx.lineTo(x + w - 3, GY);
    ctx.closePath();
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 5.5;
    ctx.stroke();
    // Right flank shading.
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5 + wob, GY - h);
    ctx.lineTo(x + w - 3, GY);
    ctx.lineTo(x + w * 0.62, GY);
    ctx.closePath();
    ctx.fillStyle = "rgba(43,35,64,0.12)";
    ctx.fill();
    // Lighter core stripe.
    ctx.beginPath();
    ctx.moveTo(x + w * 0.34, GY - 3);
    ctx.lineTo(x + w * 0.5 + wob * 0.7, GY - h * 0.62);
    ctx.lineTo(x + w * 0.66, GY - 3);
    ctx.closePath();
    ctx.fillStyle = "#ffe08a";
    ctx.fill();
    // Highlight near the tip and a tiny glint line.
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.beginPath();
    ctx.arc(x + w * 0.5 + wob * 0.8, GY - h * 0.7, 2.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.42 + wob * 0.4, GY - h * 0.56);
    ctx.lineTo(x + w * 0.48 + wob * 0.9, GY - h * 0.78);
    ctx.stroke();
    // Base stitches.
    ctx.fillStyle = "rgba(43,35,64,0.28)";
    ctx.beginPath();
    ctx.arc(x + w * 0.28, GY - 5, 2, 0, TAU);
    ctx.arc(x + w * 0.72, GY - 5, 2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPit(o) {
    var gate = !!o.gate;
    var deep = gate
      ? mixColor([56, 198, 244], [43, 35, 64], 0.72)
      : mixColor([255, 93, 111], [43, 35, 64], 0.72);
    var x = o.x,
      w = o.w;
    // Dark chasm fill.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - 4, GY + 2);
    for (var px = 0; px <= w + 8; px += 8) {
      ctx.lineTo(x - 4 + px, GY - 2 + Math.sin(anim * 5 + (x + px) * 0.05) * 3);
    }
    ctx.lineTo(x + w + 4, world.h);
    ctx.lineTo(x - 4, world.h);
    ctx.closePath();
    var pg = ctx.createLinearGradient(0, GY, 0, GY + 120);
    pg.addColorStop(0, css(deep));
    pg.addColorStop(0.55, css(mixColor(deep, [20, 12, 36], 0.35)));
    pg.addColorStop(1, css(mixColor(deep, [12, 8, 24], 0.55)));
    ctx.fillStyle = pg;
    ctx.fill();
    // Painted inner walls.
    ctx.strokeStyle = gate ? "rgba(120,220,255,0.55)" : "rgba(255,122,89,0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 5, GY + 6);
    ctx.lineTo(x + 10, GY + 64);
    ctx.moveTo(x + w - 5, GY + 6);
    ctx.lineTo(x + w - 10, GY + 64);
    ctx.stroke();
    // Glowing wavy surface line.
    ctx.strokeStyle = gate ? "#5fe0ff" : "#ff7a59";
    ctx.lineWidth = gate ? 6 : 5;
    ctx.beginPath();
    for (px = 0; px <= w + 8; px += 8) {
      var wy = GY + 8 + Math.sin(anim * 6 + (x + px) * 0.06) * 4;
      if (px === 0) ctx.moveTo(x - 4 + px, wy);
      else ctx.lineTo(x + px - 4, wy);
    }
    ctx.stroke();
    // Rising fireflies and bubbles inside the pit.
    for (var ff = 0; ff < 3; ff++) {
      var ffx = x + 24 + hash(ff * 4.3 + x * 0.01) * (w - 48);
      var ffy = GY + 52 - ((anim * 18 + ff * 29) % 54);
      var fa = 0.4 + 0.5 * Math.sin(anim * 4 + ff);
      ctx.fillStyle = gate
        ? "rgba(159,232,255," + (0.35 + fa * 0.55) + ")"
        : "rgba(255,238,150," + (0.35 + fa * 0.55) + ")";
      ctx.beginPath();
      ctx.arc(ffx, ffy, 2.4, 0, TAU);
      ctx.fill();
    }
    // Bubbles drifting up inside the pit.
    for (var b = 0; b < 5; b++) {
      var bx = x + 16 + hash(b * 7.1 + x * 0.01) * (w - 32);
      var by = GY + 46 - ((anim * 26 + b * 31 + hash(b + x * 0.02) * 50) % 46);
      ctx.strokeStyle = "rgba(255,255,255,0.58)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 3.5 + (b % 3) * 1.8, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.beginPath();
      ctx.arc(bx - 2, by - 2, 1.1, 0, TAU);
      ctx.fill();
    }
    // Tiny paper leaves on the lips (not on dash gates: those get their own marks).
    ctx.fillStyle = css(PAL.track[0], 0.8);
    for (var lf = 0; lf < (gate ? 0 : 2); lf++) {
      ctx.save();
      ctx.translate(lf === 0 ? x - 4 : x + w + 4, GY - 4);
      ctx.rotate(lf === 0 ? -0.6 : 0.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 4, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // Cute warning chevrons on both lips.
    ctx.fillStyle = "#2b2340";
    for (var s = 0; s < 2; s++) {
      var sx = s === 0 ? x - 10 : x + w + 4;
      ctx.beginPath();
      ctx.moveTo(sx, GY - 12);
      ctx.lineTo(sx + (s === 0 ? 8 : -8), GY - 22);
      ctx.lineTo(sx, GY - 32);
      ctx.lineTo(sx, GY - 24);
      ctx.lineTo(sx + (s === 0 ? -3 : 3), GY - 22);
      ctx.lineTo(sx, GY - 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Dash gates guide the eye: a glowing takeoff strip on the ground at the
  // sweet spot before the lip (with a bobbing bolt badge), the strip's
  // chevrons pointing into the pit, and chevrons flying across the gap at
  // dash height so the safe line reads before you commit.
  function drawDashGateMarks(o) {
    var x = o.x,
      w = o.w;
    var reach = dashRangePx();
    var win = Math.max(54, reach - w - 16);
    var sx0 = x - win;
    if (x > world.w + 40 || x + w + 60 < -40) return;
    var pulse = 0.5 + 0.5 * Math.sin(anim * 7);
    ctx.save();
    // Sweet-spot strip on the ground before the lip.
    var sg = ctx.createLinearGradient(sx0, 0, x, 0);
    sg.addColorStop(0, "rgba(159,232,255,0)");
    sg.addColorStop(0.25, "rgba(159,232,255," + (0.5 + pulse * 0.25) + ")");
    sg.addColorStop(1, "rgba(255,255,255," + (0.8 + pulse * 0.2) + ")");
    ctx.strokeStyle = sg;
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sx0 + 6, GY + 8);
    ctx.lineTo(x - 4, GY + 8);
    ctx.stroke();
    // Chevrons on the strip pointing right, into the pit.
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4.5;
    ctx.lineJoin = "round";
    for (var c = 0; c < 3; c++) {
      var cx = sx0 + win * (0.36 + c * 0.24);
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(anim * 8 - c * 0.9);
      ctx.beginPath();
      ctx.moveTo(cx - 5, GY + 2);
      ctx.lineTo(cx + 3, GY + 9);
      ctx.lineTo(cx - 5, GY + 16);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Bolt badge bobbing above the strip: "dash from here".
    var bx = sx0 + win * 0.5;
    var by = GY - 48 + Math.sin(anim * 4) * 3;
    ctx.fillStyle = "rgba(43,35,64,0.22)";
    ctx.beginPath();
    ctx.arc(bx + 2, by + 4, 17, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, 17, 0, TAU);
    ctx.fillStyle = "#9fe8ff";
    ctx.fill();
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + 2, by - 11);
    ctx.lineTo(bx - 8, by + 2);
    ctx.lineTo(bx - 1, by + 2);
    ctx.lineTo(bx - 3, by + 11);
    ctx.lineTo(bx + 8, by - 2);
    ctx.lineTo(bx + 1, by - 2);
    ctx.closePath();
    ctx.fillStyle = "#2b2340";
    ctx.fill();
    // Chevrons streaming across the gap at dash line height.
    ctx.lineCap = "round";
    for (var g = 0; g < 5; g++) {
      var t = (anim * 1.6 + g / 5) % 1;
      var gx = x + 16 + (w - 32) * t;
      var a = Math.sin(t * Math.PI);
      ctx.strokeStyle = "rgba(159,232,255," + (0.35 + a * 0.55) + ")";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(gx - 8, GY - 30);
      ctx.lineTo(gx + 4, GY - 18);
      ctx.lineTo(gx - 8, GY - 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tutorial signifiers: a bobbing action bubble over every tutorial obstacle
  // and a pulsing ring around its footprint, so the hazard and the move it
  // asks for are readable well before you reach it.
  function drawTutorialSigns() {
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      if (o.pat !== "tutorial" || !o.hint) continue;
      if (o.x + o.w < -90 || o.x > world.w + 90) continue;
      var cx = o.x + o.w * 0.5;
      var topY = o.type === "pit" ? GY : o.y;
      var isDash = o.hint === "dash";
      // Expanding attention rings on the ground around the hazard.
      var rx = clamp(o.w * 0.72, 40, 120);
      for (var rr = 0; rr < 2; rr++) {
        var k = (rr + ((anim * 0.9 + i * 0.3) % 1)) / 2;
        ctx.save();
        ctx.strokeStyle = isDash
          ? "rgba(56,198,244," + 0.75 * (1 - k) + ")"
          : "rgba(255,93,111," + 0.75 * (1 - k) + ")";
        ctx.lineWidth = 5 - rr * 2;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          topY - 4,
          rx * (0.75 + k * 0.55),
          13 * (0.75 + k * 0.55),
          0,
          0,
          TAU,
        );
        ctx.stroke();
        ctx.restore();
      }
      // Action bubble: icon over the obstacle with a pointer.
      var col = isDash
        ? "#9fe8ff"
        : o.hint === "flip"
          ? "#c9b6ff"
          : o.hint === "hold"
            ? "#ffd66b"
            : "#ffb07a";
      var by =
        topY - Math.max(o.h || 48, 44) - 46 + Math.sin(anim * 3.2 + i) * 3;
      var br = 21;
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.fillStyle = "rgba(43,35,64,0.25)";
      ctx.beginPath();
      ctx.arc(cx + 2, by + 4, br, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 9, by + br - 4);
      ctx.lineTo(cx, by + br + 13);
      ctx.lineTo(cx + 9, by + br - 4);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, by, br, 0, TAU);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
      // Icon glyph, drawn so it never depends on a font.
      ctx.fillStyle = "#2b2340";
      ctx.strokeStyle = "#2b2340";
      if (isDash) {
        ctx.beginPath();
        ctx.moveTo(cx + 2, by - 12);
        ctx.lineTo(cx - 8, by + 1);
        ctx.lineTo(cx - 1, by + 1);
        ctx.lineTo(cx - 3, by + 12);
        ctx.lineTo(cx + 8, by - 2);
        ctx.lineTo(cx + 1, by - 2);
        ctx.closePath();
        ctx.fill();
      } else if (o.hint === "flip") {
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(cx, by, 8, -Math.PI * 0.35, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 1, by - 13);
        ctx.lineTo(cx + 8, by - 4);
        ctx.lineTo(cx - 2, by - 3);
        ctx.closePath();
        ctx.fill();
      } else if (o.hint === "hold") {
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(cx - 7, by + 1);
        ctx.lineTo(cx, by - 6);
        ctx.lineTo(cx + 7, by + 1);
        ctx.moveTo(cx - 7, by + 9);
        ctx.lineTo(cx, by + 2);
        ctx.lineTo(cx + 7, by + 9);
        ctx.stroke();
      } else {
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(cx, by + 9);
        ctx.lineTo(cx, by - 8);
        ctx.moveTo(cx - 7, by - 1);
        ctx.lineTo(cx, by - 9);
        ctx.lineTo(cx + 7, by - 1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPad(pad) {
    var cx = pad.x + pad.w / 2;
    var squash = pad.hit > 0 ? Math.sin((pad.hit / 0.28) * Math.PI) : 0;
    ctx.save();
    ctx.translate(cx, GY);
    // Friendly teal glow so helpers read clearly.
    var glow = ctx.createRadialGradient(0, -8, 2, 0, -8, 54);
    glow.addColorStop(0, "rgba(120,240,210,0.55)");
    glow.addColorStop(1, "rgba(120,240,210,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -8, 52 + Math.sin(anim * 6) * 4, 0, TAU);
    ctx.fill();
    // Spring base.
    ctx.fillStyle = "#2b2340";
    roundRectPath(-pad.w / 2 + 4, -10, pad.w - 8, 10, 5);
    ctx.fill();
    // Spring coils.
    ctx.strokeStyle = "#ffd34d";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (var c = 0; c < 4; c++) {
      var yy = -12 - c * 3.2 + squash * 7;
      ctx.moveTo(-22, yy);
      ctx.lineTo(-11, yy - 2.5);
      ctx.lineTo(0, yy);
      ctx.lineTo(11, yy - 2.5);
      ctx.lineTo(22, yy);
    }
    ctx.stroke();
    // Bouncy top cushion.
    ctx.save();
    ctx.translate(0, -26 + squash * 8);
    ctx.scale(1 + squash * 0.16, 1 - squash * 0.2);
    ctx.fillStyle = "#38d6b0";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4;
    roundRectPath(-pad.w / 2, -9, pad.w, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.beginPath();
    ctx.arc(-pad.w * 0.28, -3, 4, 0, TAU);
    ctx.fill();
    // Up arrows bobbing on the cushion.
    var bob = Math.sin(anim * 7) * 2;
    ctx.fillStyle = "#2b2340";
    for (var a = -1; a <= 1; a += 2) {
      ctx.beginPath();
      ctx.moveTo(a * 18, -2 + bob);
      ctx.lineTo(a * 18 - 6, 4 + bob);
      ctx.lineTo(a * 18 + 6, 4 + bob);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawSaw(saw) {
    var cx = saw.x + saw.r,
      cy = saw.y + saw.r;
    var rr = saw.r;
    var rot = anim * 9 + saw.x * 0.02;
    if (saw.slideAmp) {
      // Patrol rail behind the saw so its sliding path reads at a glance.
      ctx.save();
      var rx0 = saw.baseX - saw.slideAmp - 6;
      var rx1 = saw.baseX + saw.w + saw.slideAmp + 6;
      var ry = cy;
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(rx0, ry);
      ctx.lineTo(rx1, ry);
      ctx.stroke();
      ctx.strokeStyle = "#ffd66b";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx0, ry);
      ctx.lineTo(rx1, ry);
      ctx.stroke();
      for (var re = 0; re < 2; re++) {
        var ex = re ? rx1 : rx0;
        ctx.fillStyle = "#2b2340";
        ctx.beginPath();
        ctx.arc(ex, ry, 10, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#fffaf2";
        ctx.beginPath();
        ctx.arc(ex, ry, 4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(cx, cy);
    // Danger glow.
    ctx.fillStyle = "rgba(255,93,111,0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, rr + 12 + Math.sin(anim * 8) * 2, 0, TAU);
    ctx.fill();
    ctx.rotate(rot);
    // Toothed blade.
    var teeth = 10;
    ctx.beginPath();
    for (var i = 0; i < teeth * 2; i++) {
      var ang = (i * Math.PI) / teeth;
      var rad = i % 2 === 0 ? rr : rr * 0.74;
      ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = "#ff7a7a";
    ctx.fill();
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.stroke();
    // Inner hub.
    ctx.beginPath();
    ctx.arc(0, 0, rr * 0.42, 0, TAU);
    ctx.fillStyle = "#fff6e6";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, rr * 0.14, 0, TAU);
    ctx.fillStyle = "#2b2340";
    ctx.fill();
    ctx.rotate(-rot * 1.6);
    ctx.strokeStyle = "rgba(43,35,64,0.4)";
    ctx.lineWidth = 3;
    for (var sp = 0; sp < 4; sp++) {
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.62, sp * 1.57, sp * 1.57 + 0.5);
      ctx.stroke();
    }
    ctx.restore();
    // Occasional flying sparks from the blade edge.
    var spark = (anim * 2 + saw.x * 0.01) % 1;
    if (spark < 0.3) {
      var sa = anim * 5 + saw.x;
      var sx = cx + Math.cos(sa) * (rr + 6 + spark * 30);
      var sy = cy + Math.sin(sa) * (rr + 6 + spark * 30) - spark * 16;
      ctx.save();
      ctx.globalAlpha = 1 - spark / 0.3;
      ctx.translate(sx, sy);
      drawDoodleStar(5, "#fff1a8", "rgba(255,255,255,0)");
      ctx.restore();
    }
  }

  function drawPickup(p) {
    var bob = Math.sin(p.age * 3) * 5;
    if (p.kind === "levelstar") {
      // Big golden milestone star with rays and a halo.
      var sy = p.y + Math.sin(p.age * 2.4) * 7;
      ctx.save();
      var halo = ctx.createRadialGradient(p.x, sy, 3, p.x, sy, 58);
      halo.addColorStop(0, "rgba(255,224,102,0.75)");
      halo.addColorStop(1, "rgba(255,224,102,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, sy, 58, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 8]);
      ctx.lineDashOffset = -anim * 34;
      ctx.beginPath();
      ctx.arc(p.x, sy, 34, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(p.x, sy);
      ctx.rotate(anim * 1.6);
      drawDoodleStar(31, "#ffe066", "#2b2340");
      ctx.rotate(-anim * 1.6);
      // Smiling face.
      ctx.fillStyle = "#2b2340";
      ctx.beginPath();
      ctx.arc(-8, -2, 3.5, 0, TAU);
      ctx.arc(8, -2, 3.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 5, 6, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (p.kind === "pineapple") {
      var pulse = 0.5 + Math.sin(p.age * 5) * 0.5;
      var g = ctx.createRadialGradient(
        p.x,
        p.y + bob,
        6,
        p.x,
        p.y + bob,
        44 + pulse * 6,
      );
      g.addColorStop(0, "rgba(255, 224, 138, 0.58)");
      g.addColorStop(1, "rgba(255, 224, 138, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, 54, 0, TAU);
      ctx.fill();
      // Slowly turning dashed halo.
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 9]);
      ctx.lineDashOffset = -anim * 30;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, 36 + pulse * 3, 0, TAU);
      ctx.stroke();
      ctx.restore();
      drawSprite(
        "pineapple",
        p.x,
        p.y + bob,
        60,
        false,
        1,
        Math.sin(anim * 3 + p.age) * 0.08,
      );
    } else if (p.kind === "fly") {
      var wob = Math.sin(p.age * 9) * 0.14;
      var fy = p.y + Math.sin(p.age * 2.4) * 6;
      // soft cyan glow so the fly reads as friendly
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#c9f1ff";
      ctx.beginPath();
      ctx.arc(p.x, fy, 27 + Math.sin(p.age * 6) * 2, 0, TAU);
      ctx.fill();
      ctx.restore();
      drawFlyFriend(p.x, fy, 52, wob, 1);
      // Tiny happy sparkles drifting off the wings.
      ctx.save();
      ctx.globalAlpha = 0.7;
      var sp = (p.age * 2.2) % 1;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x - 18 - sp * 8, fy - 12 - sp * 14, 3.5 * (1 - sp), 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (
      p.kind === "wing" ||
      p.kind === "feather" ||
      p.kind === "ammo" ||
      p.kind === "heart" ||
      p.kind === "buddy" ||
      p.kind === "gem" ||
      p.kind === "dashcell"
    ) {
      var iy = p.y + bob;
      var ip = 0.5 + 0.5 * Math.sin(p.age * 4.2);
      var ig = ctx.createRadialGradient(p.x, iy, 3, p.x, iy, 42 + ip * 5);
      ig.addColorStop(0, "rgba(255,255,255,0.78)");
      ig.addColorStop(0.5, "rgba(255,236,170,0.34)");
      ig.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(p.x, iy, 46 + ip * 5, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 7]);
      ctx.lineDashOffset = -anim * 28;
      ctx.beginPath();
      ctx.arc(p.x, iy, 27 + ip * 2.5, 0, TAU);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(p.x, iy);
      if (p.kind === "wing") {
        ctx.rotate(Math.sin(anim * 8) * 0.16);
        ctx.scale(
          1 + Math.sin(anim * 16) * 0.12,
          1 - Math.sin(anim * 16) * 0.08,
        );
        ctx.fillStyle = "#fff3c4";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3.5;
        ctx.lineJoin = "round";
        for (var ws = -1; ws <= 1; ws += 2) {
          ctx.save();
          ctx.scale(ws, 1);
          ctx.beginPath();
          ctx.moveTo(8, 4);
          ctx.quadraticCurveTo(26, -16, 34, -8);
          ctx.quadraticCurveTo(38, 4, 26, 12);
          ctx.quadraticCurveTo(18, 16, 8, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(12, 8);
          ctx.quadraticCurveTo(24, 8, 30, 0);
          ctx.strokeStyle = "#ffb84d";
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = "#2b2340";
        ctx.beginPath();
        ctx.arc(0, 4, 5, 0, TAU);
        ctx.fill();
      } else if (p.kind === "feather") {
        ctx.rotate(0.6 + Math.sin(anim * 5) * 0.12);
        ctx.fillStyle = "#bfe6ff";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3.5;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(0, -26);
        ctx.quadraticCurveTo(16, -10, 10, 10);
        ctx.quadraticCurveTo(4, 20, 0, 24);
        ctx.quadraticCurveTo(-8, 14, -10, 0);
        ctx.quadraticCurveTo(-10, -14, 0, -26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(0, 22);
        ctx.stroke();
        ctx.lineWidth = 2;
        for (var fb = -10; fb < 14; fb += 8) {
          ctx.beginPath();
          ctx.moveTo(0, fb);
          ctx.lineTo(7, fb + 4);
          ctx.moveTo(0, fb);
          ctx.lineTo(-7, fb + 4);
          ctx.stroke();
        }
      } else if (p.kind === "ammo") {
        ctx.fillStyle = "#86b07e";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 4, 15, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#b6d8ad";
        ctx.beginPath();
        ctx.arc(-5, -1, 4.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#2b2340";
        roundRectPath(-5, -20, 10, 9, 3);
        ctx.fill();
        ctx.strokeStyle = "#ff8a4c";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(3, -20);
        ctx.quadraticCurveTo(14, -27, 15, -18);
        ctx.stroke();
        // Fuse spark flickers at the top of the grenade.
        var ember = 0.5 + 0.5 * Math.sin(anim * 18 + p.age * 5);
        ctx.fillStyle = "rgba(255,200,90," + (0.5 + ember * 0.5) + ")";
        ctx.beginPath();
        ctx.arc(
          16 + Math.sin(anim * 22) * 2,
          -21 + Math.cos(anim * 17) * 2,
          3 + ember * 2.5,
          0,
          TAU,
        );
        ctx.fill();
      } else if (p.kind === "heart") {
        // Lub-dub heartbeat: two quick pulses per beat.
        var hbT = (anim * 1.4) % 1;
        var beat =
          Math.pow(Math.max(0, Math.sin(hbT * Math.PI * 2)), 6) +
          0.5 * Math.pow(Math.max(0, Math.sin((hbT - 0.22) * Math.PI * 2)), 6);
        ctx.save();
        ctx.scale(1 + beat * 0.14, 1 + beat * 0.14);
        drawHeart(0, 0, 20, true);
        ctx.restore();
        ctx.save();
        ctx.translate(16, -16);
        ctx.rotate(anim * 2);
        drawDoodleStar(6, "#ffe08a", "#2b2340");
        ctx.restore();
      } else if (p.kind === "gem") {
        // Jackpot gem: faceted cyan diamond that twinkle-spins on its axis.
        var gemSpin = 0.6 + 0.4 * Math.abs(Math.cos(p.age * 2.8));
        ctx.save();
        ctx.rotate(Math.sin(anim * 3) * 0.12);
        ctx.scale(gemSpin, 1);
        var gg = ctx.createLinearGradient(0, -28, 0, 26);
        gg.addColorStop(0, "#e6fcff");
        gg.addColorStop(0.45, "#7fe7ff");
        gg.addColorStop(1, "#3f9fe0");
        ctx.fillStyle = gg;
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3.5;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-18, -10);
        ctx.lineTo(0, -28);
        ctx.lineTo(18, -10);
        ctx.lineTo(0, 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-18, -10);
        ctx.lineTo(18, -10);
        ctx.moveTo(0, -28);
        ctx.lineTo(0, 28);
        ctx.strokeStyle = "rgba(43,35,64,0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath();
        ctx.moveTo(-9, -10);
        ctx.lineTo(-2, -21);
        ctx.lineTo(1, -10);
        ctx.closePath();
        ctx.fill();
        // Glint sweep across the facet.
        var glint = (p.age * 1.6) % 1;
        ctx.globalAlpha = Math.max(0, Math.sin(glint * Math.PI)) * 0.85;
        drawDoodleStar(
          7 + Math.sin(glint * Math.PI) * 4,
          "#ffffff",
          "rgba(255,255,255,0)",
        );
        ctx.globalAlpha = 1;
        ctx.restore();
        // Two tiny stars orbiting the gem.
        for (var gs = 0; gs < 2; gs++) {
          var ga = anim * 2.2 + gs * Math.PI;
          ctx.save();
          ctx.translate(Math.cos(ga) * 31, Math.sin(ga) * 10 - 4);
          ctx.rotate(anim * 3 + gs);
          drawDoodleStar(4.5 + gs, "#e6fcff", "rgba(43,35,64,0.25)");
          ctx.restore();
        }
      } else if (p.kind === "dashcell") {
        // Dash cell: battery disc with a lightning bolt and crackling arcs.
        ctx.save();
        ctx.rotate(Math.sin(anim * 9 + p.age) * 0.08);
        ctx.fillStyle = "#d9f4ff";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#3d9be8";
        var zj = Math.sin(anim * 30) * 1.5;
        ctx.beginPath();
        ctx.moveTo(3 + zj, -15);
        ctx.lineTo(-9 + zj, 3);
        ctx.lineTo(-1 + zj, 3);
        ctx.lineTo(-4 + zj, 15);
        ctx.lineTo(9 + zj, -4);
        ctx.lineTo(1 + zj, -4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Crackling arcs hopping around the disc.
        ctx.strokeStyle = "rgba(61,155,232,0.9)";
        ctx.lineWidth = 2;
        for (var da = 0; da < 2; da++) {
          var daA = anim * 4 + da * Math.PI + p.age;
          var dr = 27 + Math.sin(anim * 14 + da) * 4;
          var dx0 = Math.cos(daA) * dr;
          var dy0 = Math.sin(daA) * dr;
          ctx.beginPath();
          ctx.moveTo(dx0, dy0);
          ctx.lineTo(
            dx0 + Math.cos(daA + 1.2) * 7,
            dy0 + Math.sin(daA + 1.2) * 7,
          );
          ctx.lineTo(
            dx0 + Math.cos(daA + 0.5) * 12,
            dy0 + Math.sin(daA + 0.5) * 12,
          );
          ctx.stroke();
        }
        ctx.restore();
      } else {
        drawFlyFriend(
          Math.sin(anim * 9) * 6,
          Math.sin(anim * 2.4) * 4,
          54,
          Math.sin(anim * 9) * 0.12,
          1,
        );
        ctx.fillStyle = "#ffe08a";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(22, -22, 8, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#2b2340";
        ctx.font = "900 12px Fredoka, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u2726", 22, -21);
      }
      ctx.restore();
    } else {
      var key = p.kind;
      if (!images[key]) key = "pickup";
      var gy = p.y + bob;
      var gp = 0.5 + 0.5 * Math.sin(p.age * 4.2);
      // Bright collectible halo so treats read as pickups on every theme.
      var cg = ctx.createRadialGradient(p.x, gy, 3, p.x, gy, 38 + gp * 5);
      cg.addColorStop(0, "rgba(255,255,255,0.72)");
      cg.addColorStop(0.5, "rgba(255,236,170,0.34)");
      cg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(p.x, gy, 44 + gp * 5, 0, TAU);
      ctx.fill();
      // White dashed collector ring.
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 7]);
      ctx.lineDashOffset = -anim * 28;
      ctx.beginPath();
      ctx.arc(p.x, gy, 25 + gp * 2.5, 0, TAU);
      ctx.stroke();
      ctx.restore();
      drawSprite(
        key,
        p.x,
        gy,
        currentLevel().pickupSize + 4,
        false,
        1,
        Math.sin(p.age * 2) * 0.1,
      );
      // Two twinkling sparkles mark it as collectible.
      var tw = 0.5 + 0.5 * Math.sin(p.age * 4 + 1);
      ctx.save();
      ctx.globalAlpha = tw * 0.9;
      ctx.translate(p.x + 17, gy - 17);
      ctx.rotate(p.age);
      drawDoodleStar(5 + tw * 2, "#ffffff", "rgba(255,255,255,0)");
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = (1 - tw) * 0.7;
      ctx.translate(p.x - 16, gy + 13);
      ctx.rotate(-p.age * 0.8);
      drawDoodleStar(3.5 + (1 - tw) * 2, "#fff8d0", "rgba(255,255,255,0)");
      ctx.restore();
    }
  }

  function drawTrail() {
    var style = cust.trailStyle || "rainbow";
    // Low-FX trail: a single pass of every other bead, no ribbons or glows.
    if (lowFx) {
      ctx.save();
      for (var lfi = 0; lfi < trail.length; lfi += 2) {
        var tlf = trail[lfi];
        var alf = 1 - tlf.age / tlf.life;
        if (alf <= 0) continue;
        ctx.globalAlpha = alf * 0.8;
        ctx.fillStyle =
          style === "rainbow"
            ? "hsl(" + tlf.hue + ", 95%, 68%)"
            : lfi % 2
              ? cust.trailColor2 || "#8fd9ff"
              : cust.trailColor || "#ff8fd0";
        ctx.beginPath();
        ctx.arc(tlf.x, tlf.y, tlf.r * (0.5 + 0.5 * alf), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (style === "rainbow") {
      // Flowing neon ribbon connecting the trail beads.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (var li = 1; li < trail.length; li++) {
        var a0 = trail[li - 1];
        var a1 = trail[li];
        var la = Math.min(1 - a0.age / a0.life, 1 - a1.age / a1.life);
        if (la <= 0) continue;
        ctx.globalAlpha = la * 0.26;
        ctx.strokeStyle = "hsl(" + a1.hue + ", 95%, 68%)";
        ctx.lineWidth = a1.r * (0.75 + 0.55 * la) + Math.min(levelIdx, 5) * 0.4;
        ctx.beginPath();
        ctx.moveTo(a0.x, a0.y);
        ctx.lineTo(a1.x, a1.y);
        ctx.stroke();
      }
      ctx.restore();
      // Three passes: wide glow, coloured ribbon, bright core.
      for (var pass = 0; pass < 3; pass++) {
        ctx.save();
        if (pass === 0) ctx.globalCompositeOperation = "lighter";
        for (var i = 0; i < trail.length; i++) {
          var t = trail[i];
          var a = 1 - t.age / t.life;
          if (a <= 0) continue;
          var rad = t.r * (0.4 + 0.6 * a);
          if (pass === 0) {
            ctx.globalAlpha = a * 0.22;
            ctx.fillStyle = "hsl(" + t.hue + ", 95%, 68%)";
            rad *= 1.9 + Math.min(levelIdx, 5) * 0.18;
          } else if (pass === 1) {
            ctx.globalAlpha = a * 0.62;
            ctx.fillStyle = "hsl(" + t.hue + ", 95%, 72%)";
          } else {
            ctx.globalAlpha = a * 0.5;
            ctx.fillStyle = "#ffffff";
            rad *= 0.36;
          }
          ctx.beginPath();
          ctx.arc(t.x, t.y, rad, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    } else {
      var cA = cust.trailColor || "#ff8fd0";
      var cB = cust.trailColor2 || "#8fd9ff";
      ctx.save();
      for (var j = 0; j < trail.length; j++) {
        var tr = trail[j];
        var al = 1 - tr.age / tr.life;
        if (al <= 0) continue;
        var rr = tr.r * (0.45 + 0.75 * al);
        var col = j % 2 ? cB : cA;
        ctx.save();
        ctx.translate(tr.x, tr.y);
        ctx.globalAlpha = al;
        if (style === "stars") {
          ctx.rotate(tr.hue + tr.age * 5);
          drawDoodleStar(rr * 1.05, col, "rgba(43,35,64,0.32)");
        } else if (style === "hearts") {
          heroHeartPath(ctx, 0, 0, rr * 0.85);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.strokeStyle = "rgba(43,35,64,0.32)";
          ctx.lineWidth = 3;
          ctx.stroke();
        } else if (style === "bubbles") {
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = colorCss(col, 0.16);
          ctx.beginPath();
          ctx.arc(0, 0, rr * 0.9, 0, TAU);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = colorCss(col, 0.9);
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, rr * 0.9, 0, TAU);
          ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255,0.85)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, rr * 0.56, Math.PI * 1.05, Math.PI * 1.4);
          ctx.stroke();
        } else {
          // Sparks: glowing four-point glints.
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = colorCss(col, 0.28 * al);
          ctx.beginPath();
          ctx.arc(0, 0, rr * 1.5, 0, TAU);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          ctx.rotate(tr.hue + tr.age * 3);
          drawDoodleStar(rr * 0.95, col, "rgba(43,35,64,0.25)");
        }
        ctx.restore();
      }
      ctx.restore();
    }
    // Bright head sparkle at the hero.
    if (phase === "playing") {
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.fillStyle =
        cust.trailStyle === "rainbow" ? "#ffffff" : cust.trailColor;
      ctx.beginPath();
      ctx.arc(hero.x - 8, hero.y + 2, 5 + Math.sin(anim * 20) * 1.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTrailFly(f, i) {
    drawFlyFriend(f.x, f.y, 32, Math.sin(anim * 16 + i) * 0.15, 1);
  }

  function drawGuardian() {
    if (guardian.active) {
      var gx = hero.x - 46 + Math.sin(anim * 3.1) * 8;
      var gy = hero.y - 54 + Math.sin(anim * 4.2) * 7;
      ctx.save();
      ctx.strokeStyle = "rgba(255,224,138,0.85)";
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 6]);
      ctx.lineDashOffset = -anim * 26;
      ctx.beginPath();
      ctx.arc(gx, gy, 24, 0, TAU);
      ctx.stroke();
      ctx.restore();
      drawFlyFriend(gx, gy, 40, Math.sin(anim * 18) * 0.15, 1);
      // Tiny golden heart showing this fly friend is guarding you.
      ctx.save();
      ctx.translate(gx + 16, gy - 14);
      drawHeart(0, 0, 5.5, true);
      ctx.restore();
      // Name tag so every fly friend is known by name.
      ctx.save();
      ctx.font = "bold 14px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "rgba(43,35,64,0.85)";
      ctx.lineWidth = 4;
      ctx.strokeText(guardian.name, gx, gy - 30);
      ctx.fillStyle = "#fff3c4";
      ctx.fillText(guardian.name, gx, gy - 30);
      ctx.restore();
    }
    if (guardian.flee > 0) {
      var a = clamp(guardian.flee / 1.25, 0, 1);
      drawFlyFriend(
        guardian.fx,
        guardian.fy,
        40,
        Math.sin(anim * 18) * 0.25,
        a,
      );
    }
  }

  // Finish approach: checkered run-in strips on the ground and, while the
  // arch is still off-screen, a pulsing edge beacon with a flag and chevrons
  // pointing the way, so the portal never pops out of nowhere.
  function drawFinishApproach() {
    if (raceActive || endlessActive || tutorialActive) return;
    if (phase !== "playing" || !gateShown) return;
    var gx = finishGateX();
    ctx.save();
    for (var k = 1; k <= 6; k++) {
      var mx = gx - k * 400;
      if (mx < -220 || mx > world.w + 60) continue;
      // Checkered run-in strip on the ground.
      for (var c = 0; c < 5; c++) {
        ctx.fillStyle = (c + k) % 2 ? "#2b2340" : "#fffaf2";
        ctx.fillRect(mx + c * 34, GY + 8, 34, 12);
      }
      ctx.strokeStyle = "rgba(43,35,64,0.4)";
      ctx.lineWidth = 2;
      ctx.strokeRect(mx, GY + 8, 170, 12);
      // Pulsing chevrons pointing toward the portal.
      var chA = 0.35 + 0.3 * Math.sin(anim * 4 - k * 0.7);
      ctx.globalAlpha = chA;
      ctx.fillStyle = css(PAL.accent);
      for (var a = 0; a < 2; a++) {
        var ax = mx + 186 + a * 24;
        ctx.beginPath();
        ctx.moveTo(ax, GY - 26);
        ctx.lineTo(ax + 14, GY - 14);
        ctx.lineTo(ax, GY - 2);
        ctx.lineTo(ax + 9, GY - 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Off-screen arch: right-edge beacon.
    if (gx > world.w - 30) {
      var near = clamp(1 - (gx - world.w) / 1400, 0, 1);
      var bx = world.w - 66;
      var by = 214;
      // Soft glow pillar growing as the finish gets closer.
      var bg = ctx.createLinearGradient(world.w - 150, 0, world.w, 0);
      bg.addColorStop(0, "rgba(255,224,138,0)");
      bg.addColorStop(
        1,
        "rgba(255,224,138," +
          (0.14 + near * 0.24 + 0.06 * Math.sin(anim * 5)) +
          ")",
      );
      ctx.fillStyle = bg;
      ctx.fillRect(world.w - 150, 0, 150, GY);
      ctx.translate(bx, by);
      var bsc = 0.9 + near * 0.3;
      ctx.scale(bsc, bsc);
      // Bouncing chevrons leading in from the left.
      ctx.fillStyle = css(PAL.accent);
      for (var q = 0; q < 3; q++) {
        var ph = (anim * 2.2 + q * 0.33) % 1;
        ctx.globalAlpha = 0.85 * (1 - ph);
        var cxq = -84 + ph * 46;
        ctx.beginPath();
        ctx.moveTo(cxq - 12, -20);
        ctx.lineTo(cxq + 10, 0);
        ctx.lineTo(cxq - 12, 20);
        ctx.lineTo(cxq - 3, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Checkered-flag disc.
      ctx.fillStyle = "#fffaf2";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2b2340";
      ctx.fillRect(-19, -16, 5, 36);
      for (var fx2 = 0; fx2 < 3; fx2++) {
        for (var fy2 = 0; fy2 < 3; fy2++) {
          ctx.fillStyle = (fx2 + fy2) % 2 ? "#2b2340" : "#ffffff";
          ctx.fillRect(-14 + fx2 * 10, -14 + fy2 * 10, 10, 10);
        }
      }
    }
    ctx.restore();
  }

  function drawFinishGate() {
    var gx = finishGateX();
    if (gx > world.w + 320 || gx < -340) return;
    var baseY = GY + 6;
    var fx = finishFxTimer > 0 ? 1 - finishFxTimer / finishFxTotal : 0;
    var pulse = 0.5 + 0.5 * Math.sin(anim * 3.4);
    var halfW = 88;
    var h = 300;
    var cx = gx;
    var py = baseY - 158;
    ctx.save();
    // Ground glow.
    ctx.save();
    ctx.globalAlpha = 0.55 + pulse * 0.15;
    ctx.fillStyle = css(PAL.accent);
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 2, 130 + fx * 60, 20 + fx * 8, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Giant aura.
    var auraR = 230 + pulse * 12 + fx * 150;
    var aura = ctx.createRadialGradient(cx, py, 12, cx, py, auraR);
    aura.addColorStop(0, css(PAL.sun, 0.55 + fx * 0.25));
    aura.addColorStop(0.42, css(PAL.accent, 0.34 + fx * 0.2));
    aura.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, py, auraR, 0, TAU);
    ctx.fill();
    // Light column rising into the sky so the portal reads from far away.
    var beamW = 120 + pulse * 26;
    var beam = ctx.createLinearGradient(cx - beamW, 0, cx + beamW, 0);
    beam.addColorStop(0, "rgba(255,255,255,0)");
    beam.addColorStop(0.5, css(PAL.sun, 0.16 + pulse * 0.07 + fx * 0.18));
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = beam;
    ctx.fillRect(cx - beamW, 0, beamW * 2, baseY - 24);
    // Rotating rays behind the arch.
    ctx.save();
    ctx.translate(cx, py);
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < 14; i++) {
      var ang = anim * 0.55 + (i * TAU) / 14;
      var len = 165 + 34 * Math.sin(anim * 2.1 + i * 1.7) + fx * 220;
      ctx.save();
      ctx.rotate(ang);
      ctx.globalAlpha = 0.08 + pulse * 0.05 + fx * 0.14;
      ctx.fillStyle = css(PAL.track[i % PAL.track.length]);
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(len, -11);
      ctx.lineTo(len + 26, 0);
      ctx.lineTo(len, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // Pedestal.
    ctx.fillStyle = "#2b2340";
    roundRectPath(cx - halfW - 34, baseY - 16, (halfW + 34) * 2, 26, 13);
    ctx.fill();
    ctx.fillStyle = css(PAL.track[3] || PAL.core);
    roundRectPath(cx - halfW - 24, baseY - 24, (halfW + 24) * 2, 20, 10);
    ctx.fill();
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4;
    ctx.stroke();
    // Arch strokes: ink outline, cream body, moving accent dashes.
    var archPath = function () {
      ctx.beginPath();
      ctx.moveTo(cx - halfW, baseY - 8);
      ctx.lineTo(cx - halfW, baseY - h + halfW);
      ctx.arc(cx, baseY - h + halfW, halfW, Math.PI, 0);
      ctx.lineTo(cx + halfW, baseY - 8);
    };
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 54;
    ctx.strokeStyle = "#2b2340";
    archPath();
    ctx.stroke();
    ctx.lineWidth = 40;
    ctx.strokeStyle = "#fffaf2";
    archPath();
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.strokeStyle = css(PAL.accent);
    ctx.setLineDash([20, 22]);
    ctx.lineDashOffset = -anim * 44;
    archPath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Portal opening.
    var prx = 62 + fx * 10;
    var pry = 106 + fx * 16;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, py, prx, pry, 0, 0, TAU);
    ctx.clip();
    var pg = ctx.createRadialGradient(cx, py, 4, cx, py, pry * 1.1);
    pg.addColorStop(0, "#ffffff");
    pg.addColorStop(0.22, css(PAL.track[4] || PAL.sun));
    pg.addColorStop(0.52, css(PAL.track[0]));
    pg.addColorStop(0.8, css(PAL.track[2]));
    pg.addColorStop(1, "#2b2340");
    ctx.fillStyle = pg;
    ctx.fillRect(cx - prx, py - pry, prx * 2, pry * 2);
    ctx.save();
    ctx.translate(cx, py);
    ctx.globalCompositeOperation = "lighter";
    var spin = anim * (1.4 + fx * 2.4);
    for (var a = 0; a < 5; a++) {
      ctx.save();
      ctx.rotate(spin + (a * TAU) / 5);
      ctx.strokeStyle = css(PAL.track[(a + 1) % PAL.track.length]);
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (var s = 0; s <= 10; s++) {
        var tt = s / 10;
        var rr = 6 + tt * prx * 1.25;
        var aa = tt * 2.4;
        var sx = Math.cos(aa) * rr * 0.62;
        var sy = Math.sin(aa) * rr * 1.55;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    for (var st = 0; st < 7; st++) {
      var sa = anim * (0.9 + (st % 3) * 0.25) + st * 1.7;
      var sx2 = cx + Math.cos(sa) * prx * 0.62;
      var sy2 = py + Math.sin(sa * 1.25) * pry * 0.72;
      var tw = 0.5 + 0.5 * Math.sin(anim * 5 + st * 2.1);
      ctx.save();
      ctx.translate(sx2, sy2);
      drawDoodleStar(
        (3.5 + tw * 4) * (1 + fx * 0.4),
        "#ffffff",
        "rgba(43,35,64,0.15)",
      );
      ctx.restore();
    }
    ctx.restore();
    // Portal rim.
    ctx.save();
    ctx.lineWidth = 8;
    ctx.strokeStyle = css(PAL.accent);
    ctx.beginPath();
    ctx.ellipse(cx, py, prx + 4, pry + 4, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#2b2340";
    ctx.stroke();
    ctx.restore();
    // Crest star.
    ctx.save();
    ctx.translate(cx, baseY - h - 6);
    ctx.rotate(Math.sin(anim * 2) * 0.12);
    var crestR = 26 + pulse * 4 + fx * 10;
    ctx.beginPath();
    ctx.arc(0, 4, crestR + 10, 0, TAU);
    ctx.fillStyle = css(PAL.accent, 0.45 + pulse * 0.25);
    ctx.fill();
    drawDoodleStar(crestR, css(PAL.sun), "#2b2340");
    ctx.restore();
    // Side orbs.
    for (var side = -1; side <= 1; side += 2) {
      var ox2 = cx + side * (halfW + 30);
      var oy2 = baseY - 38;
      var orb = 0.5 + 0.5 * Math.sin(anim * 4 + side);
      ctx.beginPath();
      ctx.arc(ox2, oy2, 11 + orb * 2, 0, TAU);
      ctx.fillStyle = css(PAL.sun);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#2b2340";
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawFinishSpectacle() {
    if (finishFxTimer <= 0) return;
    var cx = finishGateX();
    var cy = GY - 155;
    var t = clamp(1 - finishFxTimer / finishFxTotal, 0, 1);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < 18; i++) {
      var ang = anim * 1.6 + (i * TAU) / 18;
      var len = 360 + 160 * Math.sin(anim * 3 + i) + t * 300;
      ctx.save();
      ctx.rotate(ang);
      ctx.globalAlpha =
        (0.1 + 0.25 * (1 - t * 0.5)) * (0.6 + 0.4 * Math.sin(anim * 5 + i * 2));
      ctx.fillStyle = css(PAL.track[i % PAL.track.length]);
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(len, -18);
      ctx.lineTo(len + 40, 0);
      ctx.lineTo(len, 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    for (var k = 0; k < 3; k++) {
      var rr = 40 + ((t + k * 0.28) % 1) * 520;
      ctx.globalAlpha = clamp(1 - rr / 560, 0, 1) * 0.7;
      ctx.strokeStyle = k % 2 ? "#ffffff" : css(PAL.sun);
      ctx.lineWidth = 10 * (1 - rr / 620) + 2;
      ctx.beginPath();
      ctx.ellipse(0, 10, rr * 0.9, rr * 0.55, 0, 0, TAU);
      ctx.stroke();
    }
    var gr = ctx.createRadialGradient(0, 0, 10, 0, 0, 240);
    gr.addColorStop(
      0,
      "rgba(255,255,255," + (0.5 + 0.3 * Math.sin(anim * 12)) + ")",
    );
    gr.addColorStop(0.4, css(PAL.sun, 0.35));
    gr.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, 240, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* 9b. WILD SCENERY — water, rails, gravity portals, bars, walls, bombs,
   * enemies, grenades, explosions and helper friends. */
  function drawWaterZone(ob, front) {
    var x = ob.x,
      w = ob.w,
      top = ob.y,
      bottom = GY + 96;
    if (x + w < -40 || x > world.w + 40) return;
    ctx.save();
    if (front) {
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = "#4bb8e8";
      ctx.fillRect(x, top + 6, w, bottom - top - 6);
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = "#e6f8ff";
      ctx.lineWidth = 3;
      for (var s2 = 0; s2 < 4; s2++) {
        var yy = top + 44 + s2 * 48 + Math.sin(anim * 2 + s2) * 6;
        ctx.beginPath();
        ctx.moveTo(x + 20, yy);
        ctx.lineTo(x + w - 20, yy - 8);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    var g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, "rgba(143,220,255,0.55)");
    g.addColorStop(0.5, "rgba(86,190,240,0.62)");
    g.addColorStop(1, "rgba(48,140,210,0.72)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, top);
    var steps = Math.max(4, Math.round(w / 26));
    for (var i = 0; i <= steps; i++) {
      var wx = x + (w * i) / steps;
      ctx.lineTo(wx, top + Math.sin(anim * 4 + wx * 0.045) * 4);
    }
    ctx.lineTo(x + w, bottom);
    ctx.lineTo(x, bottom);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(220,246,255,0.85)";
    ctx.fillRect(x - 4, top, 8, bottom - top);
    ctx.fillRect(x + w - 4, top, 8, bottom - top);
    for (var b = 0; b < Math.min(18, Math.round(w / 34)); b++) {
      var bx = x + ((b * 137 + 40) % Math.max(1, w));
      var ph = (anim * (0.25 + (b % 5) * 0.07) + b * 0.37) % 1;
      var by = bottom - ph * (bottom - top - 12);
      ctx.globalAlpha = 0.55 * (1 - ph * 0.5);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(bx + Math.sin(anim * 3 + b) * 6, by, 3 + (b % 3) * 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRail(ob) {
    if (ob.x + ob.w < -40 || ob.x > world.w + 40) return;
    ctx.save();
    ctx.fillStyle = "rgba(43,35,64,0.16)";
    roundRectPath(ob.x, ob.y + 14, ob.w, 18, 8);
    ctx.fill();
    ctx.fillStyle = css(PAL.core);
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 5;
    roundRectPath(ob.x, ob.y, ob.w, ob.h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = css(PAL.accent, 0.75);
    for (var bx = ob.x + 26; bx < ob.x + ob.w - 14; bx += 72) {
      ctx.beginPath();
      ctx.arc(bx, ob.y + ob.h / 2, 4, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(43,35,64,0.4)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (var zx = ob.x + 8; zx < ob.x + ob.w - 26; zx += 18) {
      ctx.lineTo(zx + 9, ob.y + ob.h - 3);
      ctx.lineTo(zx + 18, ob.y + ob.h - 9);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawGravPortal(ob) {
    if (ob.x + ob.w < -60 || ob.x > world.w + 60) return;
    var cx = ob.x + ob.w / 2;
    var toCeil = ob.dir < 0;
    var colA = toCeil ? "#9fe8ff" : "#ffb3c7";
    var colB = toCeil ? "#5ec6f2" : "#ff7fa3";
    ctx.save();
    var g = ctx.createLinearGradient(ob.x - 18, 0, ob.x + ob.w + 18, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(
      0.5,
      toCeil ? "rgba(159,232,255,0.5)" : "rgba(255,179,199,0.5)",
    );
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(ob.x - 18, ob.y, ob.w + 36, ob.h);
    for (var k = 0; k < 6; k++) {
      var ry = ob.y + 30 + ((ob.h - 60) * (k + 0.5)) / 6;
      var wob = Math.sin(anim * 5 + k * 0.9) * 4;
      ctx.strokeStyle = k % 2 ? colA : colB;
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(cx, ry, 15 + wob * 0.4, 9, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = toCeil ? "rgba(159,232,255,0.5)" : "rgba(255,179,199,0.5)";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 5;
    roundRectPath(ob.x, ob.y, ob.w, ob.h, 19);
    ctx.fill();
    ctx.stroke();
    var bob = Math.sin(anim * 6) * 5;
    ctx.fillStyle = "#2b2340";
    for (var a = 0; a < 3; a++) {
      var ay = ob.y + ob.h / 2 + (a - 1) * 54 + (toCeil ? bob : -bob);
      ctx.save();
      ctx.translate(cx, ay);
      if (toCeil) ctx.rotate(Math.PI);
      ctx.beginPath();
      ctx.moveTo(-13, -7);
      ctx.lineTo(0, 8);
      ctx.lineTo(13, -7);
      ctx.lineTo(13, 6);
      ctx.lineTo(0, 21);
      ctx.lineTo(-13, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSlideBar(ob) {
    if (ob.x + ob.w < -40 || ob.x > world.w + 40) return;
    var x = ob.x,
      w = ob.w,
      bottom = ob.y + ob.h;
    // Low striped beam at the bottom; the rest of the hit box is a thin
    // hanging truss up to the top of the screen so the gap under reads clearly.
    var beamH = 78;
    var beamTop = bottom - beamH;
    var pulse = 0.5 + 0.5 * Math.sin(anim * 6);
    ctx.save();
    // hanging truss (visual only)
    ctx.strokeStyle = "rgba(43,35,64,0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 14, ob.y);
    ctx.lineTo(x + 14, beamTop);
    ctx.moveTo(x + w - 14, ob.y);
    ctx.lineTo(x + w - 14, beamTop);
    ctx.stroke();
    ctx.strokeStyle = "rgba(43,35,64,0.24)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    var trussStep = 52;
    for (var tx = x + 14; tx < x + w - 14; tx += trussStep) {
      ctx.moveTo(tx, beamTop - 8);
      ctx.lineTo(Math.min(x + w - 14, tx + trussStep * 0.5), ob.y + 6);
      ctx.lineTo(Math.min(x + w - 14, tx + trussStep), beamTop - 8);
    }
    ctx.stroke();
    // little suspension brackets
    ctx.fillStyle = "rgba(255,250,242,0.85)";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4;
    for (var bx = x + 14; bx <= x + w - 14; bx += Math.max(1, w - 28)) {
      ctx.beginPath();
      ctx.arc(bx, beamTop + 6, 9, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    // striped beam
    ctx.fillStyle = "#ffd66b";
    roundRectPath(x, beamTop, w, beamH, 14);
    ctx.fill();
    ctx.save();
    roundRectPath(x, beamTop, w, beamH, 14);
    ctx.clip();
    ctx.fillStyle = "#2b2340";
    for (var sx = x - beamH; sx < x + w + beamH; sx += 56) {
      ctx.beginPath();
      ctx.moveTo(sx, bottom);
      ctx.lineTo(sx + 26, bottom);
      ctx.lineTo(sx + 26 + beamH, beamTop);
      ctx.lineTo(sx + beamH, beamTop);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#2b2340";
    roundRectPath(x, beamTop, w, beamH, 14);
    ctx.stroke();
    // warning lip with pulsing down chevrons
    ctx.fillStyle = "#ff5d6f";
    roundRectPath(x, bottom - 24, w, 24, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    for (var cx = x + 32; cx < x + w - 22; cx += 66) {
      ctx.save();
      ctx.translate(cx, bottom - 14 + pulse * 4);
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(0, 6);
      ctx.lineTo(10, -4);
      ctx.lineTo(10, 2);
      ctx.lineTo(0, 12);
      ctx.lineTo(-10, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // "duck" badge hanging on the beam
    var badgeX = x + 34;
    var badgeY = beamTop - 30 + Math.sin(anim * 6) * 3;
    ctx.fillStyle = "#fffaf2";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 17, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#9fe8ff";
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 11, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#2b2340";
    ctx.beginPath();
    ctx.moveTo(badgeX - 8, badgeY - 2);
    ctx.lineTo(badgeX, badgeY + 6);
    ctx.lineTo(badgeX + 8, badgeY - 2);
    ctx.lineTo(badgeX + 8, badgeY - 8);
    ctx.lineTo(badgeX, badgeY);
    ctx.lineTo(badgeX - 8, badgeY - 8);
    ctx.closePath();
    ctx.fill();
    // slide lane glow on the ground under the bar
    ctx.fillStyle = "rgba(159,232,255," + (0.3 + pulse * 0.22) + ")";
    roundRectPath(x, GY - 8, w, 8, 4);
    ctx.fill();
    ctx.restore();
  }

  function drawWall(ob) {
    if (ob.hp <= 0 || ob.x + ob.w < -60 || ob.x > world.w + 60) return;
    ctx.save();
    var x = ob.x,
      w = ob.w,
      y = ob.y,
      h = ob.h;
    ctx.fillStyle = "#b7a9ef";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 5;
    roundRectPath(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    roundRectPath(x, y, w, h, 12);
    ctx.clip();
    ctx.strokeStyle = "rgba(43,35,64,0.35)";
    ctx.lineWidth = 3;
    for (var row = 0; row < 6; row++) {
      var ry = y + 40 + row * 52;
      ctx.beginPath();
      ctx.moveTo(x, ry);
      ctx.lineTo(x + w, ry);
      ctx.stroke();
      var bx = x + (row % 2 ? 23 : 0);
      ctx.beginPath();
      ctx.moveTo(bx, ry - 52);
      ctx.lineTo(bx, ry + (row === 5 ? 52 : 0));
      ctx.stroke();
    }
    ctx.fillStyle = "#ffd66b";
    ctx.fillRect(x, y + h - 54, w, 54);
    ctx.fillStyle = "#2b2340";
    for (var sx = x - 54; sx < x + w + 54; sx += 38) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + 16, y + h);
      ctx.lineTo(sx + 16 + 54, y + h - 54);
      ctx.lineTo(sx + 54, y + h - 54);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y + 130);
    ctx.lineTo(x + w * 0.28, y + 100);
    ctx.lineTo(x + w * 0.36, y + 62);
    ctx.moveTo(x + w * 0.5, y + 130);
    ctx.lineTo(x + w * 0.78, y + 104);
    ctx.lineTo(x + w * 0.62, y + 70);
    ctx.moveTo(x + w * 0.5, y + 130);
    ctx.lineTo(x + w * 0.5, y + 176);
    ctx.stroke();
    ctx.restore();
    // grenade hint badge
    var hp = 0.5 + 0.5 * Math.sin(anim * 7);
    ctx.save();
    ctx.translate(x + w / 2, y + 128);
    ctx.scale(1 + hp * 0.08, 1 + hp * 0.08);
    ctx.fillStyle = "#fffaf2";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2b2340";
    ctx.beginPath();
    ctx.arc(0, 3, 11, 0, TAU);
    ctx.fill();
    ctx.fillRect(-3, -13, 6, 6);
    ctx.strokeStyle = "#ff8a4c";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(2, -12);
    ctx.quadraticCurveTo(12, -20, 14, -12);
    ctx.stroke();
    ctx.fillStyle = hp > 0.5 ? "#ffd66b" : "#ff8a4c";
    ctx.beginPath();
    ctx.arc(15, -11, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawBomb(ob) {
    if (ob.x + ob.w < -60 || ob.x > world.w + 60) return;
    var cx = ob.x + ob.w / 2;
    var cy = ob.y + ob.h / 2;
    ctx.save();
    if (ob.boom > 0) {
      var k = 1 - ob.boom / 0.42;
      ctx.globalAlpha = Math.max(0, 1 - k);
      var gr = ctx.createRadialGradient(
        cx,
        cy,
        4,
        cx,
        cy,
        BOMB_BLAST * (0.5 + k * 0.6),
      );
      gr.addColorStop(0, "rgba(255,240,190,0.95)");
      gr.addColorStop(0.45, "rgba(255,150,90,0.7)");
      gr.addColorStop(1, "rgba(255,120,80,0)");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(cx, cy, BOMB_BLAST * (0.5 + k * 0.6), 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }
    var armed = ob.fuse >= 0;
    var beat = armed ? 0.5 + 0.5 * Math.sin(anim * 26) : 0;
    if (armed) {
      ctx.strokeStyle = "rgba(255,93,111," + (0.25 + beat * 0.4) + ")";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 9]);
      ctx.beginPath();
      ctx.arc(cx, GY - 30, BOMB_BLAST, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    var g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 46 + beat * 8);
    g.addColorStop(0, "rgba(255,93,111," + (0.22 + beat * 0.35) + ")");
    g.addColorStop(1, "rgba(255,93,111,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#2f2a4a";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 24, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5a5486";
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 6, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#2b2340";
    roundRectPath(cx - 8, cy - 30, 16, 12, 4);
    ctx.fill();
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy - 30);
    ctx.quadraticCurveTo(cx + 18, cy - 42, cx + 12, cy - 50);
    ctx.stroke();
    ctx.fillStyle = armed ? "#ff8a4c" : "#ffe08a";
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 51, armed ? 5 + beat * 3 : 3.5, 0, TAU);
    ctx.fill();
    if (armed) {
      var f = clamp(ob.fuse / BOMB_FUSE, 0, 1);
      ctx.strokeStyle = "rgba(43,35,64,0.35)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 32, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "#ff5d6f";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 32, -Math.PI / 2, -Math.PI / 2 + f * TAU);
      ctx.stroke();
      ctx.fillStyle = "#ff5d6f";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy - 42 - beat * 4, 11, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 15px Fredoka, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", cx, cy - 41 - beat * 4);
    }
    ctx.restore();
  }

  function drawEnemy(ob) {
    if (ob.alive === false || ob.x + ob.w < -60 || ob.x > world.w + 60) return;
    var cx = ob.x + ob.w / 2;
    var cy = ob.y + ob.h / 2;
    ctx.save();
    if (ob.kind === "roller") {
      // A little rolling bounce and dust trail behind the wheel.
      var rollBounce = Math.abs(Math.sin(anim * 13 + (ob.phase || 0))) * 3.5;
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = "#2b2340";
      ctx.beginPath();
      ctx.ellipse(cx + 22, GY + 3, 26 + rollBounce * 2, 5.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 3;
      for (var rl = 0; rl < 2; rl++) {
        var rlx = cx + 26 + rl * 12 + ((anim * 90 + rl * 14) % 18);
        ctx.beginPath();
        ctx.moveTo(rlx, cy - 6 + rl * 12);
        ctx.lineTo(rlx + 12, cy - 6 + rl * 12);
        ctx.stroke();
      }
      ctx.translate(cx, cy + 2 - rollBounce);
      ctx.save();
      ctx.rotate(ob.spin || 0);
      ctx.fillStyle = "#2b2340";
      for (var k = 0; k < 8; k++) {
        var a = (k / 8) * TAU;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 22, Math.sin(a) * 22, 6, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      var g = ctx.createRadialGradient(-6, -8, 3, 0, 0, 24);
      g.addColorStop(0, "#ff9a8a");
      g.addColorStop(1, "#d9445e");
      ctx.fillStyle = g;
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2b2340";
      ctx.beginPath();
      ctx.arc(-7, -2, 4.5, 0, TAU);
      ctx.arc(7, -2, 4.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, -12);
      ctx.lineTo(-3, -7);
      ctx.moveTo(14, -12);
      ctx.lineTo(3, -7);
      ctx.stroke();
    } else if (ob.kind === "hopper") {
      // Stretch tall in the air, squash flat as it springs off the ground,
      // with a soft shadow shrinking underneath.
      var hopH = clamp((GY - 21 - cy) / 62, 0, 1);
      var hopVel = Math.cos((ob.hopT || 0) * 3.4 + (ob.phase || 0));
      var squashH = hopH <= 0.02 ? 0.14 * Math.max(0, -hopVel) : 0;
      var sxH = 1 + 0.12 * hopH - squashH;
      var syH = 1 - 0.14 * hopH + squashH * 1.6;
      ctx.save();
      ctx.globalAlpha = 0.2 * (1 - hopH * 0.6);
      ctx.fillStyle = "#2b2340";
      ctx.beginPath();
      ctx.ellipse(
        cx,
        GY + 4,
        24 * (1 - hopH * 0.45),
        6 * (1 - hopH * 0.45),
        0,
        0,
        TAU,
      );
      ctx.fill();
      ctx.restore();
      var baseY = GY - 8;
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 4;
      ctx.beginPath();
      var coils = 5;
      var span = Math.max(10, baseY - (cy + 16));
      for (var c = 0; c <= coils; c++) {
        var yy = baseY - (span * c) / coils;
        ctx.lineTo(cx + (c % 2 ? -12 : 12), yy);
      }
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sxH, syH);
      var g2 = ctx.createRadialGradient(-6, -8, 3, 0, 0, 26);
      g2.addColorStop(0, "#b8ffd9");
      g2.addColorStop(1, "#43c98e");
      ctx.fillStyle = g2;
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 23, 20, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      // Blinking eyes.
      var hopBlink = (anim * 0.9 + (ob.phase || 0)) % 2.6 < 0.12;
      ctx.fillStyle = "#2b2340";
      if (hopBlink) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#2b2340";
        ctx.beginPath();
        ctx.moveTo(-11, -2);
        ctx.lineTo(-3, -2);
        ctx.moveTo(3, -2);
        ctx.lineTo(11, -2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-7, -2, 4, 0, TAU);
        ctx.arc(7, -2, 4, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 4, 6, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.restore();
    } else {
      var dy = cy + (ob.bob || 0);
      // A sweeping scan cone under the drone: its tracking beam.
      var scan = Math.sin(anim * 2.2 + (ob.phase || 0));
      ctx.save();
      ctx.globalAlpha = 0.14 + 0.05 * Math.sin(anim * 6 + (ob.phase || 0));
      ctx.fillStyle = "#9fe8ff";
      ctx.beginPath();
      ctx.moveTo(cx, dy + 16);
      ctx.lineTo(cx - 54 + scan * 52, dy + 128);
      ctx.lineTo(cx + 54 + scan * 52, dy + 128);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      var glow = ctx.createRadialGradient(cx, dy, 4, cx, dy, 40);
      glow.addColorStop(0, "rgba(159,232,255,0.45)");
      glow.addColorStop(1, "rgba(159,232,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, dy, 40, 0, TAU);
      ctx.fill();
      // Blinking red tracker light on the antenna.
      ctx.fillStyle =
        "rgba(255,93,111," + (0.45 + 0.55 * Math.abs(Math.sin(anim * 7))) + ")";
      ctx.beginPath();
      ctx.arc(cx, dy - 34, 4.5, 0, TAU);
      ctx.fill();
      var pr = Math.abs(Math.cos(anim * 34)) * 24;
      ctx.fillStyle = "#9fe8ff";
      roundRectPath(cx - pr, dy - 30, pr * 2 || 6, 6, 3);
      ctx.fill();
      ctx.fillStyle = "#2b2340";
      roundRectPath(cx - 5, dy - 26, 10, 10, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, dy, 21, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#9fe8ff";
      roundRectPath(cx - 11, dy - 4, 22, 9, 4);
      ctx.fill();
      ctx.fillStyle = "#2b2340";
      ctx.beginPath();
      ctx.arc(cx - 4, dy + 0.5, 3, 0, TAU);
      ctx.arc(cx + 4, dy + 0.5, 3, 0, TAU);
      ctx.fill();
      ctx.fillStyle =
        "rgba(159,232,255," + (0.5 + 0.4 * Math.sin(anim * 16)) + ")";
      ctx.beginPath();
      ctx.arc(cx, dy + 16, 5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGrenades() {
    for (var e = 0; e < explosions.length; e++) {
      var ex = explosions[e];
      var k = ex.age / ex.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k) * 0.85;
      var rr = ex.r * (0.35 + k * 0.95);
      var gr = ctx.createRadialGradient(ex.x, ex.y, 4, ex.x, ex.y, rr);
      gr.addColorStop(0, "rgba(255,246,200,0.95)");
      gr.addColorStop(0.5, "rgba(255,176,90,0.65)");
      gr.addColorStop(1, "rgba(255,120,80,0)");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, rr, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = ex.col || "#ffbe55";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, rr, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    for (var i = 0; i < grenades.length; i++) {
      var g = grenades[i];
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.spin);
      ctx.fillStyle = "#5d7a5a";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#86b07e";
      ctx.beginPath();
      ctx.arc(-4, -4, 3.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#2b2340";
      roundRectPath(-4, -18, 8, 7, 2);
      ctx.fill();
      ctx.fillStyle = "#ffd66b";
      ctx.beginPath();
      ctx.arc(0, -18, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHeroBubble() {
    if (bubble <= 0 || phase === "title" || finishFxTimer > 0) return;
    ctx.save();
    var r = 54 + Math.sin(anim * 5) * 3;
    var g = ctx.createRadialGradient(
      hero.x - 14,
      hero.y - 16,
      4,
      hero.x,
      hero.y,
      r,
    );
    g.addColorStop(0, "rgba(255,255,255,0.34)");
    g.addColorStop(0.65, "rgba(191,230,255,0.16)");
    g.addColorStop(1, "rgba(159,232,255,0.42)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(hero.x, hero.y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.ellipse(hero.x - 18, hero.y - 22, 9, 5, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawBuddies() {
    if (buddy.bomber > 0) {
      var byX = hero.x + 82 + Math.sin(anim * 5) * 10;
      var by = hero.y - 62 + Math.cos(anim * 4.4) * 10;
      drawFlyFriend(byX, by, 54, Math.sin(anim * 9) * 0.12, 1);
      ctx.save();
      ctx.translate(byX + 14, by + 12 + Math.sin(anim * 7) * 3);
      ctx.fillStyle = "#86b07e";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd66b";
      ctx.beginPath();
      ctx.arc(0, -10, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = "rgba(43,35,64,0.35)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(byX - 28, by - 24, 9, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "#ffd08a";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(
        byX - 28,
        by - 24,
        9,
        -Math.PI / 2,
        -Math.PI / 2 + (buddy.bomber / 8) * TAU,
      );
      ctx.stroke();
      ctx.restore();
    }
    if (buddy.magnet > 0) {
      var my = hero.y + 20 + Math.sin(anim * 6 + 1) * 8;
      var mx = hero.x - 64 + Math.sin(anim * 5) * 8;
      drawFlyFriend(mx, my, 46, Math.sin(anim * 9) * 0.12, 1);
      ctx.save();
      ctx.translate(mx - 12, my + 12);
      ctx.strokeStyle = "#ffe08a";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, 10, Math.PI, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Comic impact burst around the hero on a hit: jagged spikes, a shock ring
  // and rotating stars, all fading out over HURT_FX_MAX.
  function drawHurtFx() {
    var e = 1 - clamp(hurtFx / HURT_FX_MAX, 0, 1);
    var fade = clamp(1 - e, 0, 1) * clamp(1 - e, 0, 1);
    var cx = hero.x;
    var cy = hero.y;
    ctx.save();
    ctx.translate(cx, cy);
    var spikes = 9;
    for (var i = 0; i < spikes; i++) {
      var a = (i / spikes) * TAU + 0.35;
      var r0 = 44 + e * 74;
      var r1 =
        r0 +
        (i % 2 ? 24 : 44) *
          (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, e * 1.3 + 0.12)));
      var w = 0.12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - w) * r0, Math.sin(a - w) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a + w) * r0, Math.sin(a + w) * r0);
      ctx.closePath();
      ctx.fillStyle =
        i % 2
          ? "rgba(255,209,102," + fade + ")"
          : "rgba(255,93,111," + fade + ")";
      ctx.fill();
      ctx.strokeStyle = "rgba(43,35,64," + 0.75 * fade + ")";
      ctx.lineWidth = 3.5;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    for (var s = 0; s < 4; s++) {
      var sa = e * 3.2 + s * (TAU / 4);
      var sr = 84 + e * 32;
      drawHeroStarShape(
        ctx,
        Math.cos(sa) * sr,
        Math.sin(sa) * sr * 0.8,
        11 * (1 - e * 0.5),
        "rgba(255,241,168," + fade + ")",
        sa * 1.6,
      );
    }
    ctx.strokeStyle = "rgba(255,255,255," + 0.85 * fade + ")";
    ctx.lineWidth = 7 * (1 - e * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, 40 + e * 130, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawHeroShadow() {
    if (finishFxTimer > 0) return;
    var surface = GY;
    if (hero.grounded && hero.support) surface = hero.support.y;
    var height = clamp((surface - (hero.y + R.heroHalfHeight)) / 180, 0, 1);
    var runPulse = hero.grounded ? 1 + Math.sin(anim * 20) * 0.08 : 1;
    var sc = (1 - height * 0.45) * runPulse;
    ctx.save();
    ctx.globalAlpha = 0.22 * (1 - height * 0.5);
    ctx.fillStyle = "#2b2340";
    ctx.beginPath();
    ctx.ellipse(hero.x, surface + 4, 32 * sc, 8 * sc, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawHero() {
    var blink = invuln > 0 && Math.floor(invuln * 10) % 2 === 0;
    var jfh = juiceFactor();
    var dashAmt =
      dashTimer > 0 ? 0.55 + 0.45 * clamp(dashTimer / DASH_DUR, 0, 1) : 0;
    // Radiant aura behind Pandacorn, louder with juice.
    ctx.save();
    var auraR = 58 + jfh * 5 + Math.sin(anim * 6) * 4;
    if (lowFx) {
      ctx.fillStyle = colorCss(cust.aura, 0.18);
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, auraR * 0.85, 0, TAU);
      ctx.fill();
    } else {
      var aura = ctx.createRadialGradient(
        hero.x,
        hero.y,
        8,
        hero.x,
        hero.y,
        auraR,
      );
      aura.addColorStop(0, colorCss(cust.aura, 0.24 + jfh * 0.025));
      aura.addColorStop(0.55, "rgba(255,255,255,0.12)");
      aura.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, auraR, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // Dash flame cone, trailing chevrons and an electric zigzag behind hero.
    if (dashAmt > 0) {
      ctx.save();
      var fx = hero.x - 18;
      var fy = hero.y - 2;
      var fg = ctx.createLinearGradient(fx - 150, 0, fx + 30, 0);
      fg.addColorStop(0, "rgba(56,170,238,0)");
      fg.addColorStop(0.5, "rgba(56,170,238," + 0.36 * dashAmt + ")");
      fg.addColorStop(1, "rgba(150,228,255," + 0.62 * dashAmt + ")");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(fx - 140 - 20 * Math.sin(anim * 40), fy);
      ctx.lineTo(fx + 18, fy - 34);
      ctx.lineTo(fx + 30, fy);
      ctx.lineTo(fx + 18, fy + 34);
      ctx.closePath();
      ctx.fill();
      ctx.lineJoin = "round";
      for (var dc = 0; dc < 3; dc++) {
        var cx2 = hero.x - 58 - dc * 30 - ((anim * 260) % 26);
        ctx.globalAlpha = dashAmt * (1 - dc * 0.26);
        ctx.strokeStyle = "#1f9fd8";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(cx2 + 16, fy - 20);
        ctx.lineTo(cx2 - 4, fy);
        ctx.lineTo(cx2 + 16, fy + 20);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx2 + 16, fy - 20);
        ctx.lineTo(cx2 - 4, fy);
        ctx.lineTo(cx2 + 16, fy + 20);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#1f9fd8";
      ctx.lineWidth = 6;
      ctx.beginPath();
      var zx = hero.x - 26;
      var zy = fy - 24;
      ctx.moveTo(zx, zy);
      for (var zi = 0; zi < 5; zi++) {
        zx -= 13;
        zy += (zi % 2 ? -10 : 12) + Math.sin(anim * 50 + zi) * 3;
        ctx.lineTo(zx, zy);
      }
      ctx.stroke();
      ctx.strokeStyle = "#eafaff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    // Flip swoosh arcs during a double-jump.
    if (hero.flip > 0) {
      ctx.save();
      ctx.translate(hero.x, hero.y);
      ctx.rotate(anim * 17);
      ctx.lineCap = "round";
      ctx.strokeStyle = css(PAL.accent, 0.55);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 43, 0.1, 1.35);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 2.05, 3.2);
      ctx.stroke();
      ctx.restore();
    }
    // Running bounce, breathing squash and air tilt. On the title screen the
    // hero idles with a slow float instead of a run cycle.
    var titleIdle = phase === "title";
    var bob = titleIdle
      ? Math.sin(anim * 2.6) * 4
      : hero.grounded
        ? Math.abs(Math.sin(anim * 10)) * 4.2
        : 0;
    var runBreath = titleIdle
      ? Math.sin(anim * 2.6) * 0.03
      : hero.grounded
        ? Math.sin(anim * 20) * 0.022
        : 0;
    // Stretch tall while rising, flatten wide while falling.
    var airStretch =
      !titleIdle && !hero.grounded && finishFxTimer <= 0 && dashTimer <= 0
        ? clamp(-hero.vy / 1500, -1, 1)
        : 0;
    var size = R.heroSize;
    if (finishFxTimer > 0) {
      var ft = clamp(1 - finishFxTimer / finishFxTotal, 0, 1);
      var fe = ft * ft * (3 - 2 * ft);
      var gx = finishGateX();
      var fx = hero.x + (gx - hero.x) * fe;
      var arc = -Math.sin(fe * Math.PI) * 80 - 18 * fe;
      ctx.translate(fx, hero.y - bob + arc);
      ctx.rotate(fe * Math.PI * 2.3);
      var fsc = 1 - 0.62 * fe * fe;
      ctx.scale(hero.sx * fsc, hero.sy * fsc);
      ctx.globalAlpha *= clamp(1 - Math.max(0, (fe - 0.72) / 0.28), 0, 1);
    } else {
      ctx.translate(hero.x, hero.y - bob);
      var raceWobble = raceStun > 0 ? Math.sin(anim * 26) * 0.22 : 0;
      var painWobble =
        hurtFx > 0
          ? Math.sin(anim * 44) * 0.14 * clamp(hurtFx / HURT_FX_MAX, 0, 1)
          : 0;
      var tilt = titleIdle
        ? Math.sin(anim * 2.6 + 0.6) * 0.05
        : hero.grounded
          ? Math.sin(anim * 10) * 0.055 + 0.025 + raceWobble + painWobble
          : hero.rot + painWobble;
      if (gravityDir < 0) ctx.rotate(Math.PI - tilt);
      else ctx.rotate(tilt);
      // Slide squash: flatter and slightly longer, feet stay planted.
      if (hero.slide > 0.01) {
        ctx.translate(0, R.heroHalfHeight * 0.42 * hero.slide);
        ctx.rotate(-0.07 * hero.slide);
      }
      // Dash lunge: lean into the rush and stretch forward.
      if (dashTimer > 0) {
        ctx.rotate(0.14);
        ctx.translate(6, 0);
      }
      // Wing flight: little feathered wings behind the hero.
      if (hero.flight > 0) {
        var flap = Math.sin(anim * 24) * 0.45;
        ctx.save();
        for (var wS = -1; wS <= 1; wS += 2) {
          ctx.save();
          ctx.scale(wS, 1);
          ctx.translate(size * 0.1, -size * 0.04);
          ctx.rotate(0.2 + flap * 0.5);
          ctx.fillStyle = "#fff3c4";
          ctx.strokeStyle = "#2b2340";
          ctx.lineWidth = 4;
          ctx.lineJoin = "round";
          for (var fI = 0; fI < 3; fI++) {
            ctx.save();
            ctx.rotate(-0.28 + fI * 0.26 + flap * 0.2);
            ctx.beginPath();
            ctx.ellipse(size * 0.2, 0, size * 0.2, size * 0.075, 0, 0, TAU);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.scale(
        hero.sx *
          (1 + runBreath) *
          (1 + 0.32 * hero.slide) *
          (1 + 0.34 * dashAmt) *
          (1 - 0.09 * airStretch),
        hero.sy *
          (1 - runBreath) *
          (1 - 0.42 * hero.slide) *
          (1 - 0.18 * dashAmt) *
          (1 + 0.13 * airStretch),
      );
    }
    drawCustomHeroArt(ctx, size, cust, anim, {
      run:
        hero.grounded &&
        phase === "playing" &&
        finishFxTimer <= 0 &&
        dashTimer <= 0,
      air: finishFxTimer > 0 || (!hero.grounded && phase !== "title"),
      vy: finishFxTimer > 0 ? -120 : titleIdle ? 0 : hero.vy,
      pain: hurtFx > 0 ? clamp(hurtFx / 0.36, 0, 1) : 0,
    });
    if (perkOn(5) && cust.accessory === "none") {
      // Champion Crown perk.
      var crownY = -size * 0.5 + Math.sin(anim * 5) * 2;
      ctx.save();
      ctx.translate(0, crownY);
      ctx.rotate(-0.08);
      ctx.scale(0.72, 0.72);
      ctx.lineJoin = "round";
      ctx.fillStyle = "#ffd34d";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-15, 6);
      ctx.lineTo(-18, -10);
      ctx.lineTo(-6, -3);
      ctx.lineTo(0, -15);
      ctx.lineTo(6, -3);
      ctx.lineTo(18, -10);
      ctx.lineTo(15, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff7fa8";
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#8fd9ff";
      ctx.beginPath();
      ctx.arc(-10, 1, 2.6, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(10, 1, 2.6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Little orbiting aura sparkles around the hero (skipped in low-FX).
    if (!lowFx) {
      ctx.save();
      var spk = 0.55 + 0.45 * Math.sin(anim * 5);
      ctx.globalAlpha = 0.55 * spk;
      for (var hs = 0; hs < 3; hs++) {
        var hsa = anim * 1.4 + (hs * TAU) / 3;
        var hsr = 46 + Math.sin(anim * 3 + hs) * 5;
        ctx.save();
        ctx.translate(
          hero.x + Math.cos(hsa) * hsr,
          hero.y - 6 + Math.sin(hsa) * hsr * 0.72,
        );
        ctx.rotate(anim * 2 + hs);
        drawDoodleStar(6.5, cust.aura, "rgba(43,35,64,0.25)");
        ctx.restore();
      }
      ctx.restore();
    }

    if (hero.gliding && phase === "playing") {
      // Soft feathery wings while Unicorn Glide is active.
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      var wing = Math.sin(anim * 12) * 4;
      ctx.beginPath();
      ctx.arc(
        hero.x - 36,
        hero.y + 4,
        18,
        Math.PI * 0.45,
        Math.PI * 1.35 + wing * 0.03,
      );
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(
        hero.x + 36,
        hero.y + 4,
        18,
        -Math.PI * 0.35,
        Math.PI * 0.55 - wing * 0.03,
      );
      ctx.stroke();
      ctx.restore();
    }

    if (shield > 0 && phase === "playing") {
      ctx.save();
      var pulse = 1 + Math.sin(anim * 9) * 0.05;
      ctx.lineWidth = 5;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -anim * 70;
      ctx.strokeStyle = "hsl(" + ((anim * 160) % 360) + ", 90%, 64%)";
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, 60 * pulse, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = "#ffe08a";
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, 58, 0, TAU);
      ctx.fill();
      // Three little stars orbiting the shield.
      for (var s = 0; s < 3; s++) {
        var sa = anim * 3 + s * (TAU / 3);
        ctx.globalAlpha = 0.95;
        ctx.save();
        ctx.translate(hero.x + Math.cos(sa) * 60, hero.y + Math.sin(sa) * 60);
        ctx.rotate(anim * 4 + s);
        drawDoodleStar(7, s % 2 ? "#ffe08a" : "#ffffff", "rgba(43,35,64,0.35)");
        ctx.restore();
      }
      ctx.restore();
    }
  }

  /* The one place a character's look is drawn, centred on (0, 0) and about
   * `size` across, on any 2D context `g`. The game and the studio's close-ups
   * both call it, so keep drawCharacter and renderSlots when rewriting. */
  function drawCharacter(g, key, size) {
    if (images[key]) {
      var img = images[key];
      var iw = img.naturalWidth || img.width || size;
      var ih = img.naturalHeight || img.height || size;
      var ar = iw / ih;
      var dw, dh;
      if (ar >= 1) {
        dw = size;
        dh = size / ar;
      } else {
        dh = size;
        dw = size * ar;
      }
      g.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    } else {
      fallbackShape(g, key, size);
    }
  }

  function fallbackShape(g, key, size) {
    var colors = {
      hero: "#e85d3d",
      pickup: "#ffc94d",
      fly: "#7fd8ea",
      pineapple: "#ffcf4d",
      block: "#fff1d2",
    };
    g.fillStyle = colors[key] || "#cccccc";
    g.strokeStyle = "#2b1b12";
    g.lineWidth = Math.max(3, size * 0.05);
    g.beginPath();
    g.arc(0, 0, size * 0.42, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.beginPath();
    g.arc(-size * 0.12, -size * 0.12, size * 0.12, 0, TAU);
    g.fill();
  }

  function drawSprite(key, x, y, size, flip, alpha, rot) {
    ctx.save();
    if (alpha) ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (flip) ctx.scale(-1, 1);
    drawCharacter(ctx, key, size);
    ctx.restore();
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      if (lowFx && i % 2 === 1) continue;
      var p = particles[i];
      var a = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      if (p.shape === "ring") {
        var prog = p.age / p.life;
        var rr = lerp(p.r0 || 6, p.r1 || 80, 1 - (1 - prog) * (1 - prog));
        ctx.save();
        ctx.globalAlpha = Math.max(0, a * 0.95);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, (p.lw || 6) * (0.35 + a * 0.65));
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, TAU);
        ctx.stroke();
        ctx.restore();
      } else if (p.shape === "star") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        drawDoodleStar(p.r * 1.9, p.color, "rgba(43,35,64,0.35)");
        ctx.restore();
      } else if (p.shape === "card") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        var cw = p.r * 2.2,
          ch = p.r * 1.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 3);
        else ctx.rect(-cw / 2, -ch / 2, cw, ch);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.fillRect(-cw * 0.28, -ch * 0.14, cw * 0.56, ch * 0.28);
        ctx.restore();
      } else if (p.shape === "note") {
        drawNote(p.x, p.y, p.r * 2.4, p.color, p.rot || 0);
      } else if (p.shape === "petal") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.45, p.r * 0.78, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath();
        ctx.ellipse(-p.r * 0.3, -p.r * 0.15, p.r * 0.55, p.r * 0.28, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else if (p.shape === "leaf") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot || 0) + Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(-p.r * 1.5, 0);
        ctx.quadraticCurveTo(0, -p.r * 1.1, p.r * 1.5, 0);
        ctx.quadraticCurveTo(0, p.r * 1.1, -p.r * 1.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-p.r * 1.2, 0);
        ctx.lineTo(p.r * 1.2, 0);
        ctx.stroke();
        ctx.restore();
      } else if (p.shape === "spark") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, a * 0.35);
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 1.7, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = Math.max(0, a);
        drawDoodleStar(p.r * 1.25, p.color, "rgba(255,255,255,0)");
        ctx.restore();
      } else if (p.shape === "heart") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        heroHeartPath(ctx, 0, 0, p.r * 0.95);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = "rgba(43,35,64,0.28)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (p.shape === "diamond") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot || 0) + Math.PI / 4);
        ctx.beginPath();
        ctx.rect(-p.r * 0.85, -p.r * 0.85, p.r * 1.7, p.r * 1.7);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.fillRect(-p.r * 0.55, -p.r * 0.55, p.r * 0.7, p.r * 0.7);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters() {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (var i = 0; i < floaters.length; i++) {
      var f = floaters[i];
      var a = 1 - f.age / f.life;
      var pop = 1 + Math.max(0, 1 - f.age / 0.16) * 0.55;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.translate(f.x, f.y);
      ctx.scale(pop, pop);
      ctx.font = "bold 28px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      ctx.strokeStyle = "rgba(43,35,64,0.85)";
      ctx.lineWidth = 7;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
  }

  function drawHUD() {
    if (phase === "title" || finishFxTimer > 0) return;
    var cssW = canvas.width / dpr,
      cssH = canvas.height / dpr;
    var s = clamp(Math.min(cssW, cssH) / 520, 0.85, 1.5);
    var pad = 16 * s;
    var fontSize = Math.round(22 * s);
    var hudNarrow = device.portrait || device.phone || cssW < 620;

    ctx.save();
    if (hudShake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * hudShake * 14,
        (Math.random() - 0.5) * hudShake * 8,
      );
    }
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font =
      "bold " +
      fontSize +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";

    // Hearts (race and endless: solo levels have no lives, hits throw you
    // back) + score.
    var showHearts = raceActive || endlessActive;
    var hx = pad + (showHearts ? fontSize * 0.55 : 0);
    var hy = pad + fontSize * 0.5;
    if (showHearts) {
      for (var i = 0; i < maxHearts; i++) {
        var beat = i < hearts ? 1 + Math.sin(anim * 5 + i) * 0.05 : 1;
        var jig =
          heartJiggle > 0
            ? Math.sin(anim * 52 + i * 1.7) * heartJiggle * 3.5
            : 0;
        var hpop = 1;
        if (heartJiggle > 0 && i === hearts)
          hpop = 1 + Math.sin(heartJiggle * Math.PI) * 0.28;
        drawHeart(
          hx + jig,
          hy + jig * 0.3,
          fontSize * 0.55 * beat * hpop,
          i < hearts,
        );
        hx += fontSize * 1.15;
      }
    }
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(43,35,64,0.8)";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.save();
    ctx.translate(hx + 8, hy);
    var spop = 1 + scorePop * 0.28;
    ctx.scale(spop, spop);
    var scoreText = T("score") + " " + N(Math.round(shownScore));
    ctx.strokeText(scoreText, 0, 1);
    ctx.fillStyle = scorePop > 0.1 ? "#fff3a8" : "#ffffff";
    ctx.fillText(scoreText, 0, 0);
    ctx.restore();
    if (combo >= 5 && comboTimer > 0 && !hudNarrow) {
      ctx.save();
      ctx.font =
        "bold " +
        Math.round(fontSize * 0.7) +
        "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      var ctxt =
        T("combo") +
        " " +
        N(combo) +
        "  x" +
        N(1 + Math.min(4, Math.floor(combo / 5)));
      ctx.strokeStyle = "rgba(43,35,64,0.85)";
      ctx.lineWidth = 5;
      ctx.strokeText(ctxt, hx + 8, hy + fontSize * 0.95);
      ctx.fillStyle = "#ffe066";
      ctx.fillText(ctxt, hx + 8, hy + fontSize * 0.95);
      ctx.restore();
    }
    // Three golden stars collected in this level (endless has none).
    var starX = hx + 8 + ctx.measureText(scoreText).width * 1.28 + 14 * s;
    if (!endlessActive) {
      for (var si = 0; si < 3; si++) {
        var gotStar = si < levelStarsCollected;
        ctx.save();
        ctx.translate(starX + si * 27 * s, hy);
        ctx.rotate(gotStar ? Math.sin(anim * 4 + si) * 0.15 : 0);
        drawDoodleStar(
          (gotStar ? 11 : 9) * s,
          gotStar ? "#ffe066" : "rgba(255,255,255,0.28)",
          "#2b2340",
        );
        ctx.restore();
      }
    }

    // Dash charges: two lightning bolts (more with upgrades in endless). While
    // a charge refills, its bolt gets a ring that fills as the cooldown ticks.
    if (!raceActive) {
      var dx0 = endlessActive ? starX - 14 * s : starX + 3 * 27 * s + 12 * s;
      var boltGap = 30 * s;
      var ringR = 14 * s;
      for (var di = 0; di < dashMax; di++) {
        var ready = di < dashCharges;
        var blinking = dashTimer > 0 && di === dashCharges;
        var charging =
          !ready && !blinking && di === dashCharges && dashRecharge > 0;
        var fill = charging
          ? clamp(1 - dashRecharge / dashRechargeTime(), 0, 1)
          : 0;
        ctx.save();
        ctx.translate(dx0 + di * boltGap, hy);
        if (charging) {
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, TAU);
          ctx.strokeStyle = "rgba(43,35,64,0.35)";
          ctx.lineWidth = 3.2 * s;
          ctx.stroke();
          if (fill > 0.001) {
            ctx.beginPath();
            ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + fill * TAU);
            ctx.strokeStyle = "#9fe8ff";
            ctx.lineWidth = 3.6 * s;
            ctx.lineCap = "round";
            ctx.stroke();
          }
        }
        var dpulse = ready ? 1 + Math.sin(anim * 6 + di) * 0.08 : 1;
        ctx.scale(dpulse, dpulse);
        drawLightning(
          0,
          0,
          9 * s,
          ready || blinking
            ? "#9fe8ff"
            : charging
              ? "rgba(255,255,255,0.55)"
              : "rgba(255,255,255,0.3)",
          "#2b2340",
        );
        ctx.restore();
      }
      // Grenade charges: little green bombs with a recharge ring, drawn after
      // the dash bolts.
      var gx0 = dx0 + dashMax * boltGap + 4 * s;
      var gGap = 30 * s;
      for (var gi = 0; gi < grenadeMax; gi++) {
        var gReady = gi < grenadeCharges;
        var gCharging = !gReady && gi === grenadeCharges && grenadeRecharge > 0;
        var gFill = gCharging
          ? clamp(1 - grenadeRecharge / grenadeRechargeTime(), 0, 1)
          : 0;
        ctx.save();
        ctx.translate(gx0 + gi * gGap, hy);
        if (gCharging) {
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, TAU);
          ctx.strokeStyle = "rgba(43,35,64,0.35)";
          ctx.lineWidth = 3.2 * s;
          ctx.stroke();
          if (gFill > 0.001) {
            ctx.beginPath();
            ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + gFill * TAU);
            ctx.strokeStyle = "#ffd66b";
            ctx.lineWidth = 3.6 * s;
            ctx.lineCap = "round";
            ctx.stroke();
          }
        }
        var gpulse = gReady ? 1 + Math.sin(anim * 5.4 + gi) * 0.07 : 1;
        ctx.scale(gpulse, gpulse);
        ctx.fillStyle = gReady ? "#86b07e" : "rgba(255,255,255,0.34)";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 2.5 * s, 9.5 * s, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = gReady ? "#2b2340" : "rgba(43,35,64,0.4)";
        roundRectPath(-3.6 * s, -12 * s, 7.2 * s, 6 * s, 2 * s);
        ctx.fill();
        ctx.fillStyle = gReady ? "#ffd66b" : "rgba(255,255,255,0.5)";
        ctx.beginPath();
        ctx.arc(0, -13.5 * s, 2.4 * s, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    // Timer (right): counts down in levels, up in endless. The last ten
    // seconds turn red and pulse, with a fast blink under three seconds.
    ctx.textAlign = "right";
    var tx = cssW - pad;
    var timeText = N(endlessActive ? fmtClock(elapsed) : fmtTime(time));
    hudTimerUrgent =
      !endlessActive && phase === "playing" && time > 0 && time <= 10;
    if (hudTimerUrgent) {
      var urgentFast = time <= 3;
      var urgentPulse = 0.5 + 0.5 * Math.sin(anim * (urgentFast ? 18 : 11));
      ctx.save();
      ctx.translate(tx, hy);
      var ts = 1 + 0.055 * urgentPulse;
      ctx.scale(ts, ts);
      ctx.strokeStyle = "rgba(70,8,20,0.92)";
      ctx.lineWidth = 6;
      ctx.strokeText(timeText, 0, 1);
      ctx.fillStyle = urgentFast
        ? Math.floor(anim * 8) % 2
          ? "#ffc2ca"
          : "#ff2440"
        : "#ff3b52";
      ctx.fillText(timeText, 0, 0);
      ctx.restore();
      ctx.textAlign = "right";
    } else {
      ctx.strokeStyle = "rgba(43,35,64,0.8)";
      ctx.lineWidth = 5;
      ctx.strokeText(timeText, tx, hy + 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(timeText, tx, hy);
    }

    // Endless: tier pill under the timer, then the shield pill below it.
    var pillY = hy + fontSize * 1.15;
    ctx.font =
      "bold " +
      Math.round(fontSize * 0.72) +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    ctx.strokeStyle = "rgba(43,35,64,0.8)";
    ctx.lineWidth = 5;
    if (endlessActive && endless) {
      var tierText = T("endlessTier") + " " + N(endless.tier + 1);
      ctx.strokeText(tierText, tx, pillY);
      ctx.fillStyle = "#ffe9a8";
      ctx.fillText(tierText, tx, pillY);
      pillY = hy + fontSize * 2.05;
    }
    // Status pills under the timer: shield, wings, friends, bubble.
    if (phase === "playing") {
      var pillStep = fontSize * 0.92;
      if (shield > 0) {
        ctx.strokeText(T("shieldTime", { n: Math.ceil(shield) }), tx, pillY);
        ctx.fillStyle = "#ffe08a";
        ctx.fillText(T("shieldTime", { n: Math.ceil(shield) }), tx, pillY);
        pillY += pillStep;
      }
      if (hero.flight > 0) {
        var wText = T("wingTime", { n: Math.ceil(hero.flight) });
        ctx.strokeText(wText, tx, pillY);
        ctx.fillStyle = "#fff3c4";
        ctx.fillText(wText, tx, pillY);
        pillY += pillStep;
      }
      if (buddy.bomber > 0) {
        var bText = T("bomberTime", { n: Math.ceil(buddy.bomber) });
        ctx.strokeText(bText, tx, pillY);
        ctx.fillStyle = "#ffd08a";
        ctx.fillText(bText, tx, pillY);
        pillY += pillStep;
      }
      if (buddy.magnet > 0) {
        var mText = T("magnetTime", { n: Math.ceil(buddy.magnet) });
        ctx.strokeText(mText, tx, pillY);
        ctx.fillStyle = "#ffe08a";
        ctx.fillText(mText, tx, pillY);
        pillY += pillStep;
      }
      if (bubble > 0) {
        var bbText = T("bubbleOn");
        ctx.strokeText(bbText, tx, pillY);
        ctx.fillStyle = "#bfe6ff";
        ctx.fillText(bbText, tx, pillY);
      }
    }
    ctx.fillStyle = "#ffffff";
    ctx.font =
      "bold " +
      fontSize +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";

    // Progress bar: below the top row on narrow or portrait screens. On wide
    // screens it sits in the middle, shifted clear of the left HUD cluster and
    // the timer so dash bolts and the bar never overlap.
    var bh = (hudNarrow ? 10 : 12) * s;
    var bw = hudNarrow
      ? Math.max(120, cssW - pad * 2)
      : clamp(cssW * 0.3, 140, 380);
    var bx = (cssW - bw) / 2;
    if (!hudNarrow) {
      var timeW = ctx.measureText(timeText).width;
      var leftHudEnd = raceActive
        ? starX + 3 * 27 * s
        : dx0 + dashMax * boltGap + (grenadeMax - 1) * 30 * s + 22 * s;
      var minBx = leftHudEnd + 14 * s;
      var maxRight = cssW - pad - timeW - 14 * s;
      if (bx < minBx) bx = minBx;
      if (bx + bw > maxRight) bw = Math.max(80 * s, maxRight - bx);
    }
    var barY = hudNarrow ? hy + fontSize * 1.25 : hy;
    var by = barY - bh / 2;
    var hudLayout = { narrow: hudNarrow, barY: barY, barH: bh };
    // First-sight mechanic tip: a dark pill under the HUD naming the move.
    if (hintToast && phase === "playing") {
      var hAlpha =
        clamp(hintToast.t / 0.35, 0, 1) *
        clamp((3.4 - hintToast.t) / 0.2, 0, 1);
      var hText = T("hint_" + hintToast.key);
      var hFp = Math.round(16 * s);
      ctx.save();
      ctx.font =
        "bold " + hFp + "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      var hMaxW = cssW - 40 * s;
      var hTw = ctx.measureText(hText).width;
      if (hTw > hMaxW) {
        hFp = Math.max(11, Math.round(hFp * (hMaxW / hTw)));
        ctx.font =
          "bold " +
          hFp +
          "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
        hTw = ctx.measureText(hText).width;
      }
      var hPadX = 18 * s;
      var hPw = hTw + hPadX * 2;
      var hPh = hFp + 16 * s;
      var hPx = (cssW - hPw) / 2;
      var hPy = hudNarrow ? barY + 132 * s : 112 * s;
      ctx.globalAlpha = hAlpha;
      ctx.fillStyle = "#2b2340";
      roundRectPath(hPx, hPy, hPw, hPh, hPh / 2);
      ctx.fill();
      ctx.strokeStyle = "#ffe08a";
      ctx.lineWidth = 3.5 * s;
      ctx.stroke();
      ctx.fillStyle = "#ffe9a8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(hText, cssW / 2, hPy + hPh / 2 + 1);
      ctx.restore();
    }
    var progress = phase === "title" ? 0 : courseProgress();
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.strokeStyle = "rgba(43,35,64,0.75)";
    ctx.lineWidth = 4;
    roundRectPath(bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.stroke();
    if (progress > 0) {
      ctx.save();
      roundRectPath(bx, by, Math.max(bh, bw * progress), bh, bh / 2);
      ctx.clip();
      var grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, css(PAL.accent));
      grad.addColorStop(1, css(PAL.sun));
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, bw, bh);
      ctx.restore();
    }
    // Section dividers on the bar.
    var secs = currentLevel().sections || [];
    ctx.strokeStyle = "rgba(43,35,64,0.55)";
    ctx.lineWidth = 2.5;
    for (var sk = 1; sk < secs.length; sk++) {
      var sxk = bx + bw * secs[sk].at;
      ctx.beginPath();
      ctx.moveTo(sxk, by + 2);
      ctx.lineTo(sxk, by + bh - 2);
      ctx.stroke();
    }
    // Little marker on the bar with a beat pulse.
    var mx = bx + bw * progress;
    var mPulse = 1 + beatFlash * 0.18;
    ctx.save();
    ctx.globalAlpha = 0.25 * beatFlash;
    ctx.fillStyle = css(PAL.accent);
    ctx.beginPath();
    ctx.arc(mx, barY, 15 * s * mPulse, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(mx, barY, 9 * s * mPulse, 0, TAU);
    ctx.fillStyle = "#fffaf2";
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#2b2340";
    ctx.stroke();

    if (raceActive || endlessRace) {
      var raceMarks = getRaceStandings();
      for (var rm = 0; rm < raceMarks.length; rm++) {
        var rmp = raceMarks[rm];
        if (rmp.isMe) continue;
        var rmx = bx + bw * clamp(rmp.progress, 0, 1);
        ctx.beginPath();
        ctx.arc(rmx, barY, 5.5 * s, 0, TAU);
        ctx.fillStyle = (rmp.look && rmp.look.aura) || "#ffe08a";
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#2b2340";
        ctx.stroke();
      }
    }

    // Animated level ribbon: unrolls, bounces in, then lifts away.
    if (bannerTimer > 0 && bannerText && phase === "playing") {
      var bIn = clamp(bannerElapsed / 0.34, 0, 1);
      var bOut = clamp(bannerTimer / 0.4, 0, 1);
      var c1 = 1.70158,
        c3 = c1 + 1;
      var bBack = 1 + c3 * Math.pow(bIn - 1, 3) + c1 * Math.pow(bIn - 1, 2);
      var bSlide = (1 - bBack) * -26 * s;
      ctx.save();
      var bannerFontPx = Math.round(22 * s);
      ctx.font =
        "bold " +
        bannerFontPx +
        "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      var tw = ctx.measureText(bannerText).width;
      var rw = tw + 86 * s;
      var maxBannerW = cssW - 24 * s;
      if (rw > maxBannerW) {
        var bScale = Math.max(0.65, (maxBannerW - 86 * s) / Math.max(1, tw));
        bannerFontPx = Math.max(14, Math.round(bannerFontPx * bScale));
        ctx.font =
          "bold " +
          bannerFontPx +
          "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
        tw = ctx.measureText(bannerText).width;
        rw = tw + 86 * s;
      }
      var rh = 42 * s;
      var bannerCenterY = hudNarrow ? barY + 96 * s : hy + 54 * s;
      ctx.globalAlpha = Math.min(1, bOut * 1.4);
      ctx.translate(cssW / 2, bannerCenterY + bSlide);
      ctx.rotate(Math.sin(bannerElapsed * 11) * 0.016 * (1 - bIn) * bOut);
      ctx.scale(
        lerp(0.72, 1, clamp(bBack, 0, 1.08)),
        lerp(0.62, 1, clamp(bIn * 1.25, 0, 1)) * (0.88 + 0.12 * bOut),
      );
      var brx = -rw / 2,
        bry = -rh / 2;
      ctx.lineJoin = "round";
      // Swallow-tail ribbon ends behind the pill.
      ctx.fillStyle = css(PAL.accent);
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3.5;
      for (var bs = -1; bs <= 1; bs += 2) {
        ctx.save();
        ctx.scale(bs, 1);
        ctx.beginPath();
        ctx.moveTo(rw / 2 - 14 * s, -rh * 0.1);
        ctx.lineTo(rw / 2 + 22 * s, -rh * 0.24);
        ctx.lineTo(rw / 2 + 13 * s, 0);
        ctx.lineTo(rw / 2 + 22 * s, rh * 0.24);
        ctx.lineTo(rw / 2 - 14 * s, rh * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Pill body.
      ctx.fillStyle = "rgba(255,250,242,0.96)";
      roundRectPath(brx, bry, rw, rh, rh / 2);
      ctx.fill();
      ctx.stroke();
      // Traveling glossy sheen.
      ctx.save();
      roundRectPath(brx, bry, rw, rh, rh / 2);
      ctx.clip();
      var sheen = ((bannerElapsed * 1.4) % 1.4) - 0.2;
      ctx.globalAlpha = 0.42 * bOut;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(brx + rw * sheen, bry);
      ctx.lineTo(brx + rw * sheen + 26 * s, bry);
      ctx.lineTo(brx + rw * sheen - 4 * s, bry + rh);
      ctx.lineTo(brx + rw * sheen - 30 * s, bry + rh);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Side dots and tiny sparkles.
      ctx.fillStyle = css(PAL.accent);
      for (var bd = -1; bd <= 1; bd += 2) {
        ctx.beginPath();
        ctx.arc(bd * (rw / 2 - 19 * s), 0, 5 * s, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(bd * (rw / 2 - 31 * s), 0, 3 * s, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "#2b2340";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bannerText, 0, 1.5);
      ctx.restore();
    }

    if (raceActive || endlessRace)
      drawRaceHUD(cssW, cssH, s, pad, fontSize, hudLayout);

    // Endless: a small badge pill per upgrade stack, bottom-left (clear of the
    // right-hand touch controls).
    if (endlessActive && endless && phase !== "title") {
      var badges = [];
      for (var ui = 0; ui < ENDLESS_UPGRADES.length; ui++) {
        var uspec = ENDLESS_UPGRADES[ui];
        var stacks = endlessUp(uspec.id);
        if (stacks > 0) badges.push(uspec.icon + "\u00d7" + N(stacks));
      }
      if (badges.length) {
        ctx.save();
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.font =
          "bold " +
          Math.round(15 * s) +
          "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
        var btxt = badges.join("   ");
        var btw = ctx.measureText(btxt).width;
        var bpx = pad - 8 * s;
        var bppw = Math.min(cssW - pad * 2, btw + 26 * s);
        var bpY = cssH - pad - 12 * s;
        var bpPh = 28 * s;
        ctx.fillStyle = "rgba(255,250,242,0.92)";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 3;
        roundRectPath(bpx, bpY - bpPh / 2, bppw, bpPh, bpPh / 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#2b2340";
        ctx.fillText(btxt, bpx + 13 * s, bpY + 1);
        ctx.restore();
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
      }
    }

    drawTutorialCoach(cssW, cssH, s);
    ctx.textAlign = "left";
    ctx.restore();
  }

  function drawTutorialCoach(cssW, cssH, s) {
    if (!tutorialActive || phase !== "playing" || paused) return;
    var beats = TUTORIAL.beats;
    if (!beats.length || tutorialStep < 0) return;
    var step = clamp(tutorialStep, 0, beats.length - 1);
    var beat = beats[step];
    var hudNarrow = device.portrait || device.phone || cssW < 620;
    var fontSize = Math.round(22 * s);
    var pad = 16 * s;
    var hy = pad + fontSize * 0.5;
    var barY = hudNarrow ? hy + fontSize * 1.25 : hy;
    var text = tutorialPromptText(beat);
    var done = !!tutorialDoneFlags[step];
    var pop = tutorialStepPop;
    var fontPx = Math.round((hudNarrow ? 17 : 21) * s);
    var fontCss =
      "bold " +
      fontPx +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.font = fontCss;
    var tw = ctx.measureText(text).width;
    var maxTw = cssW - 170 * s;
    if (tw > maxTw) {
      fontPx = Math.max(11, Math.round((fontPx * maxTw) / tw));
      fontCss =
        "bold " +
        fontPx +
        "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      ctx.font = fontCss;
      tw = ctx.measureText(text).width;
    }
    var pillH = (hudNarrow ? 44 : 52) * s;
    var iconR = (hudNarrow ? 15 : 18) * s;
    var pillW = Math.min(cssW - 20 * s, tw + iconR * 2 + 72 * s);
    var pillX = cssW / 2 - pillW / 2;
    // Below the top HUD row and below the level ribbon.
    var pillY = hudNarrow ? barY + 96 * s + 34 * s : hy + 92 * s;
    var cx = cssW / 2;
    var cy = pillY + pillH / 2;
    // Small pop whenever a beat starts or completes.
    var scale = 1 + pop * 0.07;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = "rgba(43,35,64,0.28)";
    roundRectPath(pillX, pillY + 4 * s, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,250,242,0.97)";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4 * s;
    roundRectPath(pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.stroke();
    // Icon disc.
    var ix = pillX + 12 * s + iconR;
    ctx.beginPath();
    ctx.arc(ix, cy, iconR, 0, TAU);
    ctx.fillStyle = css(PAL.accent);
    ctx.fill();
    ctx.lineWidth = 3 * s;
    ctx.strokeStyle = "#2b2340";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font =
      "bold " +
      Math.round(iconR * 1.25) +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(beat.icon, ix, cy + 1);
    // Prompt text.
    ctx.fillStyle = "#2b2340";
    ctx.font = fontCss;
    var textL = ix + iconR + 12 * s;
    var textR = pillX + pillW - (done ? 34 * s : 16 * s);
    ctx.fillText(text, textL + (textR - textL) / 2, cy + 1.5 * s);
    if (done) {
      ctx.fillStyle = "#2f9e6b";
      ctx.font =
        "bold " +
        Math.round(19 * s) +
        "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      ctx.fillText("\u2713", pillX + pillW - 24 * s, cy + 1);
    }
    // Beat dots under the pill: green = done, white = current, dim = ahead.
    var dotsY = pillY + pillH + 14 * s;
    var dotR = 5 * s;
    var dotGap = 16 * s;
    var total = beats.length;
    var dx0 = cssW / 2 - ((total - 1) * dotGap) / 2;
    for (var i = 0; i < total; i++) {
      var dx = dx0 + i * dotGap;
      ctx.beginPath();
      ctx.arc(dx, dotsY, i === step ? dotR * 1.3 : dotR, 0, TAU);
      ctx.lineWidth = 2.5 * s;
      ctx.strokeStyle = "rgba(43,35,64,0.85)";
      if (tutorialDoneFlags[i]) ctx.fillStyle = "#2f9e6b";
      else if (i === step) ctx.fillStyle = "#ffffff";
      else ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function roundRectPath(x, y, w, h, r) {
    // Negative width/height or radius made arcTo throw IndexSizeError in the
    // browser (the frame stopped after painting the sky). Normalise instead.
    if (w < 0) {
      x += w;
      w = -w;
    }
    if (h < 0) {
      y += h;
      h = -h;
    }
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawHeart(x, y, r, full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = full ? "#ff5d8f" : "rgba(255,255,255,0.35)";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = Math.max(2, r * 0.2);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.35);
    ctx.bezierCurveTo(r * 1.1, -r * 0.6, r * 0.6, -r * 1.15, 0, -r * 0.4);
    ctx.bezierCurveTo(-r * 0.6, -r * 1.15, -r * 1.1, -r * 0.6, 0, r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawLightning(x, y, r, fill, stroke) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1.5, r * 0.18);
    ctx.beginPath();
    ctx.moveTo(r * 0.25, -r);
    ctx.lineTo(-r * 0.45, r * 0.12);
    ctx.lineTo(-r * 0.02, r * 0.12);
    ctx.lineTo(-r * 0.2, r);
    ctx.lineTo(r * 0.5, -r * 0.12);
    ctx.lineTo(r * 0.02, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function fmtTime(t) {
    var total = Math.max(0, Math.ceil(t));
    var m = Math.floor(total / 60);
    var sec = total - m * 60;
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }
  function fmtClock(t) {
    var total = Math.max(0, Math.floor(t));
    var m = Math.floor(total / 60);
    var sec = total - m * 60;
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }

  function fitFont(text, size, maxWidth, weight) {
    var s = size;
    var w = weight || "normal";
    ctx.font =
      w +
      " " +
      Math.round(s) +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    while (s > 8 && ctx.measureText(text).width > maxWidth) {
      s -= 1;
      ctx.font =
        w +
        " " +
        Math.round(s) +
        "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    }
  }

  function drawPerkIcon(x, y, r, icon) {
    if (icon === "heart") {
      drawHeart(x, y, r * 0.85, true);
    } else if (icon === "crown") {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#ffd34d";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      var u = r / 18;
      ctx.beginPath();
      ctx.moveTo(-15 * u, 8 * u);
      ctx.lineTo(-18 * u, -10 * u);
      ctx.lineTo(-6 * u, -3 * u);
      ctx.lineTo(0, -15 * u);
      ctx.lineTo(6 * u, -3 * u);
      ctx.lineTo(18 * u, -10 * u);
      ctx.lineTo(15 * u, 8 * u);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (icon === "bomb") {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#86b07e";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, r * 0.16, r * 0.72, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2b2340";
      roundRectPath(-r * 0.26, -r * 0.82, r * 0.52, r * 0.42, r * 0.14);
      ctx.fill();
      ctx.fillStyle = "#ffd66b";
      ctx.beginPath();
      ctx.arc(0, -r * 0.94, r * 0.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (icon === "wing") {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#fff3c4";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, r * 0.5);
      ctx.quadraticCurveTo(-r * 0.6, -r * 0.8, r * 0.9, -r * 0.6);
      ctx.quadraticCurveTo(r * 0.5, r * 0.2, -r * 0.1, r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (images[icon]) {
      var sz = r * 2.5;
      ctx.drawImage(images[icon], x - sz / 2, y - sz / 2, sz, sz);
    } else {
      drawDoodleStar(r, "#ffd66b", "#2b2340");
    }
  }

  function drawTutorialComplete(cssW, cssH, s, maxW, enterEase, enter) {
    ctx.fillStyle = "rgba(43,32,64," + 0.52 * enterEase + ")";
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.save();
    ctx.globalAlpha = enterEase;
    var sc = 0.9 + 0.1 * enterEase + Math.sin(enter * Math.PI) * 0.025;
    ctx.translate(cssW / 2, cssH / 2);
    ctx.scale(sc, sc);
    ctx.translate(-cssW / 2, -cssH / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 10 * s;
    ctx.fillStyle = "#ffe08a";
    var heading = T("tutDone");
    fitFont(heading, 46 * s, maxW, "bold");
    ctx.strokeText(heading, cssW / 2, cssH * 0.26);
    ctx.fillText(heading, cssW / 2, cssH * 0.26);
    ctx.lineWidth = 5;
    ctx.fillStyle = "#ffffff";
    var sub = T("tutDoneSub");
    fitFont(sub, 22 * s, maxW, "bold");
    ctx.strokeText(sub, cssW / 2, cssH * 0.36);
    ctx.fillText(sub, cssW / 2, cssH * 0.36);
    // One big pill button: start Level 1.
    var label = T("tutStartLevel");
    var fontPx = Math.round(26 * s);
    ctx.font =
      "bold " +
      fontPx +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    var tw = ctx.measureText(label).width;
    var bw = Math.max(220 * s, tw + 96 * s);
    var bh = 62 * s;
    var by = cssH * 0.56;
    var pulse = 1 + Math.sin(anim * 3.6) * 0.022 * enterEase;
    ctx.save();
    ctx.translate(cssW / 2, by);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "rgba(43,35,64,0.30)";
    roundRectPath(-bw / 2, -bh / 2 + 6 * s, bw, bh, bh / 2);
    ctx.fill();
    var pg = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
    pg.addColorStop(0, "#ffe08a");
    pg.addColorStop(1, "#ffb3d9");
    ctx.fillStyle = pg;
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4.5 * s;
    roundRectPath(-bw / 2, -bh / 2, bw, bh, bh / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2b2340";
    ctx.font =
      "bold " +
      fontPx +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(label, 0, 1.5 * s);
    ctx.restore();
    ctx.restore();
    ctx.textAlign = "left";
  }

  // A ranked score table inside a cream card: rank disc, score, then
  // distance, tier and time. Used by the title scoreboard and the run-over
  // screen.
  function clipBoardText(text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    var t = text;
    while (t.length > 1 && ctx.measureText(t + "\u2026").width > maxW)
      t = t.slice(0, -1);
    return t + "\u2026";
  }
  // Rows: rank disc, player name + detail (distance, tier, time), score.
  function drawEndlessTable(cssW, cssH, s, y0, y1, rows, highlightIdx) {
    var pw = Math.min(cssW - 40 * s, 570 * s);
    var px = cssW / 2 - pw / 2;
    // The card hugs its rows (centred in the y0..y1 band) instead of leaving
    // a tall empty frame when the board holds only a few runs.
    var padY = 12 * s;
    var rowH = 50 * s;
    var cardH = rows.length
      ? Math.min(y1 - y0, rows.length * rowH + padY * 2)
      : Math.min(y1 - y0, 92 * s);
    var cardY = y0 + (y1 - y0 - cardH) / 2;
    ctx.save();
    ctx.fillStyle = "rgba(255,250,242,0.96)";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 4.5;
    roundRectPath(px, cardY, pw, cardH, 22 * s);
    ctx.fill();
    ctx.stroke();
    if (!rows.length) {
      ctx.fillStyle = "#4a3f63";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      fitFont(T("endlessEmpty"), 17 * s, pw - 32 * s, "bold");
      ctx.fillText(T("endlessEmpty"), cssW / 2, cardY + cardH / 2);
      ctx.restore();
      return;
    }
    var n = rows.length;
    if (n * rowH > cardH - padY * 2) rowH = (cardH - padY * 2) / n;
    var startY = cardY + (cardH - rowH * n) / 2 + rowH / 2;
    var fontFam = "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    for (var i = 0; i < n; i++) {
      var r = rows[i];
      var ry = startY + i * rowH;
      if (i === highlightIdx) {
        ctx.fillStyle = "rgba(255,224,138,0.6)";
        roundRectPath(
          px + 8 * s,
          ry - rowH / 2 + 2 * s,
          pw - 16 * s,
          rowH - 4 * s,
          12 * s,
        );
        ctx.fill();
      }
      var rx = px + 26 * s;
      ctx.beginPath();
      ctx.arc(rx, ry, Math.min(12 * s, rowH * 0.32), 0, TAU);
      ctx.fillStyle =
        i === 0
          ? "#ffd66b"
          : i === 1
            ? "#d8dbe8"
            : i === 2
              ? "#f0b27a"
              : "rgba(43,35,64,0.14)";
      ctx.fill();
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#2b2340";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold " + Math.round(Math.min(13 * s, rowH * 0.34)) + fontFam;
      ctx.fillText(N(i + 1), rx, ry + 1);
      // Name over detail, left column beside the rank disc, with a source
      // badge after the name: GLOBAL, DEVICE, or both.
      var nameX = px + 48 * s;
      var scoreRoom = 76 * s;
      var nameMax = pw - 48 * s - scoreRoom - 14 * s;
      var badgeFont = Math.round(Math.min(10 * s, rowH * 0.22));
      var badgeH = badgeFont + 7 * s;
      var badgePad = 5 * s;
      var badgeGap = 4 * s;
      var badgeY = ry - rowH * 0.17;
      var badges = [];
      if (r.world)
        badges.push({ text: T("endlessBoardGlobal"), fill: "#bfe9ff" });
      if (r.device)
        badges.push({ text: T("endlessBoardDevice"), fill: "#ffe3ad" });
      ctx.font = "bold " + badgeFont + fontFam;
      var badgeTotal = 0;
      for (var bi = 0; bi < badges.length; bi++) {
        badges[bi].w = ctx.measureText(badges[bi].text).width + badgePad * 2;
        if (bi) badgeTotal += badgeGap;
        badgeTotal += badges[bi].w;
      }
      var nameW = Math.max(
        28 * s,
        nameMax - badgeTotal - (badges.length ? 6 * s : 0),
      );
      ctx.textAlign = "left";
      ctx.font = "bold " + Math.round(Math.min(16 * s, rowH * 0.36)) + fontFam;
      ctx.fillStyle = "#2b2340";
      var shownName = clipBoardText(r.name || heroDisplayName(), nameW);
      var nameDrawnW = ctx.measureText(shownName).width;
      ctx.fillText(shownName, nameX, badgeY);
      var badgeX = nameX + nameDrawnW + 6 * s;
      for (var bj = 0; bj < badges.length; bj++) {
        var bd = badges[bj];
        ctx.fillStyle = bd.fill;
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 1.5 * s;
        roundRectPath(badgeX, badgeY - badgeH / 2, bd.w, badgeH, badgeH / 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#2b2340";
        ctx.textAlign = "center";
        ctx.font = "bold " + badgeFont + fontFam;
        ctx.fillText(bd.text, badgeX + bd.w / 2, badgeY + 1);
        badgeX += bd.w + badgeGap;
      }
      ctx.textAlign = "left";
      ctx.font = "bold " + Math.round(Math.min(12 * s, rowH * 0.26)) + fontFam;
      ctx.fillStyle = "#5b4f78";
      var detail =
        N(r.m) +
        " m  \u00b7  " +
        T("endlessTier") +
        " " +
        N(r.tier) +
        "  \u00b7  " +
        N(fmtClock(r.t));
      ctx.fillText(clipBoardText(detail, nameMax), nameX, ry + rowH * 0.21);
      // Score, right aligned.
      ctx.textAlign = "right";
      ctx.font = "bold " + Math.round(Math.min(21 * s, rowH * 0.48)) + fontFam;
      ctx.fillStyle = "#2b2340";
      ctx.fillText(N(r.score), px + pw - 16 * s, ry + 1);
    }
    ctx.restore();
  }

  function drawScoresOverlay(cssW, cssH, s, enterEase) {
    ctx.fillStyle = "rgba(43,32,64," + 0.55 * enterEase + ")";
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.save();
    ctx.globalAlpha = enterEase;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 10 * s;
    ctx.fillStyle = "#ffe08a";
    var head = T("endlessBoardTitle");
    fitFont(head, 38 * s, cssW - 36 * s, "bold");
    ctx.strokeText(head, cssW / 2, cssH * 0.115);
    ctx.fillText(head, cssW / 2, cssH * 0.115);
    // Where the board comes from: world players, or this device when offline.
    var note = "";
    if (globalStatus === "ok")
      note = T("endlessGlobalLine", { n: N(endlessTotal) });
    else if (globalStatus === "off") note = T("endlessOffline");
    if (note) {
      ctx.font =
        "bold " +
        Math.round(15 * s) +
        "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(43,35,64,0.85)";
      ctx.fillStyle = "#d6f0ff";
      fitFont(note, 15 * s, cssW - 36 * s, "bold");
      ctx.strokeText(note, cssW / 2, cssH * 0.168);
      ctx.fillText(note, cssW / 2, cssH * 0.168);
    }
    var rows = endlessBoardRows(8);
    drawEndlessTable(cssW, cssH, s, cssH * 0.2, cssH * 0.83, rows, -1);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(43,35,64,0.8)";
    ctx.lineWidth = 6;
    var hint = T("endlessClose");
    fitFont(hint, 17 * s, cssW - 36 * s, "bold");
    ctx.strokeText(hint, cssW / 2, cssH * 0.89);
    ctx.fillText(hint, cssW / 2, cssH * 0.89);
    ctx.restore();
    ctx.textAlign = "left";
  }

  function drawEndlessOverOverlay(cssW, cssH, s, enterEase, enter) {
    ctx.fillStyle = "rgba(43,32,64," + 0.58 * enterEase + ")";
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.save();
    ctx.globalAlpha = enterEase;
    var scale = 0.9 + 0.1 * enterEase + Math.sin(enter * Math.PI) * 0.02;
    ctx.translate(cssW / 2, cssH / 2);
    ctx.scale(scale, scale);
    ctx.translate(-cssW / 2, -cssH / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    var run = endlessLast || {
      name: heroDisplayName(),
      score: Math.round(score),
      m: Math.round(dist / 10),
      t: elapsed,
      tier: endlessTierOf(elapsed) + 1,
      best: false,
      rank: 0,
    };
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 10 * s;
    ctx.fillStyle = "#ffb3c7";
    var head = T("endlessOver");
    fitFont(head, 46 * s, cssW - 36 * s, "bold");
    ctx.strokeText(head, cssW / 2, cssH * 0.105);
    ctx.fillText(head, cssW / 2, cssH * 0.105);

    ctx.lineWidth = 6;
    ctx.fillStyle = "#ffe08a";
    var big = T("score") + " " + N(run.score);
    fitFont(big, 33 * s, cssW - 40 * s, "bold");
    ctx.strokeText(big, cssW / 2, cssH * 0.18);
    ctx.fillText(big, cssW / 2, cssH * 0.18);

    ctx.fillStyle = "#ffffff";
    var statLine =
      N(run.m) +
      " m  \u00b7  " +
      T("endlessTier") +
      " " +
      N(run.tier) +
      "  \u00b7  " +
      T("endlessTime") +
      " " +
      N(fmtClock(run.t));
    fitFont(statLine, 19 * s, cssW - 40 * s, "bold");
    ctx.strokeText(statLine, cssW / 2, cssH * 0.228);
    ctx.fillText(statLine, cssW / 2, cssH * 0.228);

    var best = endlessTop.length ? endlessTop[0].score : run.score;
    ctx.fillStyle = run.best ? "#ffe066" : "#c9f1ff";
    var bestLine = run.best
      ? T("endlessNewBest")
      : T("endlessBest") + " " + N(best);
    if (run.rank > 0)
      bestLine += "  \u00b7  " + T("endlessRank", { n: N(run.rank) });
    fitFont(bestLine, 18 * s, cssW - 40 * s, "bold");
    ctx.strokeText(bestLine, cssW / 2, cssH * 0.266);
    ctx.fillText(bestLine, cssW / 2, cssH * 0.266);

    // The world board when the server answered (the run is on it if it placed);
    // otherwise the runs saved on this device.
    var board = endlessBoardRows(0);
    var rows = board.slice(0, 5);
    var hi = -1;
    for (var i = 0; i < rows.length; i++) {
      if (
        rows[i].score === run.score &&
        rows[i].m === run.m &&
        rows[i].t === run.t &&
        (!rows[i].name || rows[i].name === run.name)
      ) {
        hi = i;
        break;
      }
    }
    drawEndlessTable(cssW, cssH, s, cssH * 0.3, cssH * 0.75, rows, hi);

    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 6;
    ctx.fillStyle = "#ffe9a8";
    var hint =
      globalStatus === "off"
        ? T("endlessAgain") + "  \u00b7  " + T("endlessOffline")
        : T("endlessAgain");
    fitFont(hint, 17 * s, cssW - 36 * s, "bold");
    ctx.strokeText(hint, cssW / 2, cssH * 0.835);
    ctx.fillText(hint, cssW / 2, cssH * 0.835);
    ctx.restore();
    ctx.textAlign = "left";
  }

  function drawOverlay() {
    if ((raceActive || endlessRace) && (phase === "won" || phase === "lost"))
      return;
    var cssW = canvas.width / dpr,
      cssH = canvas.height / dpr;
    var s = clamp(Math.min(cssW, cssH) / 520, 0.85, 1.6);
    var maxW = cssW - 28;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    var enter = clamp(overlayEnter, 0, 1);
    var enterEase = 1 - Math.pow(1 - enter, 3);
    var popScale = 0.92 + 0.08 * enterEase;

    if (phase === "title") {
      if (scoresOpen) {
        drawScoresOverlay(cssW, cssH, s, enterEase);
        return;
      }
      var lv = currentLevel();
      ctx.fillStyle = "rgba(43,32,64," + 0.38 * enterEase + ")";
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.save();
      ctx.globalAlpha = enterEase;
      ctx.translate(cssW / 2, cssH / 2);
      ctx.scale(popScale, popScale);
      ctx.translate(-cssW / 2, -cssH / 2);

      var compactTitle = device.compact;
      var gameTitle = displayTitle();
      var freshTut = titleOffersTutorial();
      var lvDisplayName = freshTut ? T("tutorial") : levelNameOf(lv);
      var accent = css(PAL.accent);
      var titleY = compactTitle
        ? cssH * (device.portrait ? 0.13 : 0.12)
        : cssH * 0.125;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      // Logo gently floats and rocks on the title screen.
      var logoBob = Math.sin(anim * 1.9) * 4.5 * s;
      var logoRock = Math.sin(anim * 1.3 + 0.5) * 0.018;
      ctx.save();
      ctx.translate(cssW / 2, titleY + logoBob);
      ctx.rotate(logoRock);
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = (compactTitle ? 10 : 12) * s;
      ctx.fillStyle = "#ffe08a";
      fitFont(gameTitle, (compactTitle ? 44 : 56) * s, maxW, "bold");
      // Soft gold back-glow that breathes with the float.
      ctx.save();
      ctx.globalAlpha = 0.28 + 0.12 * Math.sin(anim * 3.8);
      ctx.fillStyle = "#fff3c4";
      ctx.fillText(gameTitle, 0, 3 * s);
      ctx.restore();
      ctx.strokeText(gameTitle, 0, 0);
      ctx.fillText(gameTitle, 0, 0);
      ctx.restore();

      // Accent underline bar, tinted by the selected level's theme; it
      // stretches softly in time with the logo float.
      var ulW =
        Math.min(cssW * 0.28, 190 * s) * (1 + 0.06 * Math.sin(anim * 2.2));
      var ulY = titleY + logoBob + (compactTitle ? 27 : 35) * s;
      ctx.fillStyle = accent;
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 3.5 * s;
      roundRectPath(cssW / 2 - ulW / 2, ulY - 3 * s, ulW, 6 * s, 3 * s);
      ctx.fill();
      ctx.stroke();

      // Level name subtitle.
      var nameY = ulY + (compactTitle ? 22 : 24) * s;
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(43,35,64,0.85)";
      ctx.fillStyle = "#ffffff";
      fitFont(lvDisplayName, (compactTitle ? 27 : 32) * s, maxW, "bold");
      ctx.strokeText(lvDisplayName, cssW / 2, nameY);
      ctx.fillText(lvDisplayName, cssW / 2, nameY);

      // --- Level selector card: one grouped unit instead of scattered text ---
      var cardW = Math.min(cssW - 36 * s, 560 * s);
      var cardH = (compactTitle ? 108 : 138) * s;
      var cardX = cssW / 2 - cardW / 2;
      var cardY = nameY + (compactTitle ? 22 : 26) * s;
      ctx.fillStyle = "rgba(43,35,64,0.30)";
      roundRectPath(cardX, cardY + 7 * s, cardW, cardH, 22 * s);
      ctx.fill();
      ctx.fillStyle = "rgba(255,250,242,0.96)";
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 5 * s;
      roundRectPath(cardX, cardY, cardW, cardH, 22 * s);
      ctx.fill();
      ctx.stroke();

      // Level pips, windowed so 500 levels stay readable.
      var pipGap = (compactTitle ? 40 : 48) * s;
      var pipY = cardY + cardH * 0.63;
      // Level count line.
      var countText = T("levelPick", {
        n: N(pickedLevel + 1),
        total: N(LEVELS.length),
      });
      ctx.fillStyle = "#2b2340";
      ctx.lineWidth = 3.5;
      fitFont(countText, (compactTitle ? 16 : 20) * s, cardW - 24 * s, "bold");
      var countY = cardY + (compactTitle ? 21 : 26) * s;
      ctx.fillText(countText, cssW / 2, countY);
      // A sliding window of up to nine pips centred on the selection. Pips
      // outside the level range (before 1 or after the last) are skipped so
      // the row never spills past the card.
      var winHalf = compactTitle ? 3 : 4;
      for (
        var i = Math.max(0, pickedLevel - winHalf);
        i <= Math.min(LEVELS.length - 1, pickedLevel + winHalf);
        i++
      ) {
        var px = cssW / 2 + (i - pickedLevel) * pipGap;
        var unlocked = i <= cleared;
        var selected = i === pickedLevel;
        var pr = (selected ? 17 : 13) * s;
        var py = selected
          ? pipY - Math.abs(Math.sin(anim * 2.4)) * 3.5 * s
          : pipY;
        if (selected) {
          // Selected pip hops slightly and its ring breathes.
          var ringR = pr + (6 + Math.sin(anim * 4.8) * 2.2) * s;
          ctx.beginPath();
          ctx.arc(px, py, ringR, 0, TAU);
          ctx.fillStyle = "rgba(255,255,255,0.9)";
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = "#2b2340";
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TAU);
        if (unlocked) {
          ctx.fillStyle = css(paletteForLevel(i).accent);
          ctx.fill();
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = "#2b2340";
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font =
            "bold " +
            Math.round(16 * s) +
            "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
          ctx.fillText(String(i + 1), px, py + 1);
        } else {
          ctx.fillStyle = "rgba(43,35,64,0.10)";
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = "rgba(43,35,64,0.55)";
          ctx.stroke();
          ctx.save();
          ctx.translate(px, py);
          ctx.strokeStyle = "rgba(43,35,64,0.8)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, -3 * s, 4.5 * s, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = "rgba(43,35,64,0.8)";
          ctx.fillRect(-5.5 * s, -3 * s, 11 * s, 9 * s);
          ctx.restore();
        }
      }

      // Visual side arrows, just outside the pip row and inside the card.
      for (var ar = -1; ar <= 1; ar += 2) {
        var arrowOff = Math.min(cardW / 2 - 34 * s, winHalf * pipGap + 44 * s);
        var arrowNudge = Math.sin(anim * 3.2) * 3 * s * ar;
        var ax = cssW / 2 + ar * arrowOff + arrowNudge;
        var arrowY = cardY + cardH * 0.63;
        ctx.save();
        ctx.beginPath();
        ctx.arc(ax, arrowY, 19 * s, 0, TAU);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "#2b2340";
        ctx.stroke();
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        if (ar < 0) {
          ctx.moveTo(ax + 4 * s, arrowY - 7 * s);
          ctx.lineTo(ax - 4 * s, arrowY);
          ctx.lineTo(ax + 4 * s, arrowY + 7 * s);
          ctx.moveTo(ax + 9 * s, arrowY - 7 * s);
          ctx.lineTo(ax + 1 * s, arrowY);
          ctx.lineTo(ax + 9 * s, arrowY + 7 * s);
        } else {
          ctx.moveTo(ax - 4 * s, arrowY - 7 * s);
          ctx.lineTo(ax + 4 * s, arrowY);
          ctx.lineTo(ax - 4 * s, arrowY + 7 * s);
          ctx.moveTo(ax - 9 * s, arrowY - 7 * s);
          ctx.lineTo(ax - 1 * s, arrowY);
          ctx.lineTo(ax - 9 * s, arrowY + 7 * s);
        }
        ctx.stroke();
        ctx.restore();
      }

      // One prominent play button under the card.
      var playY = cardY + cardH + (compactTitle ? 24 : 42) * s;
      var pillText = freshTut ? "\u25b6 " + T("tutorial") : T("btnPlay");
      var pillFont = Math.round((compactTitle ? 22 : 26) * s);
      ctx.font =
        "bold " +
        pillFont +
        "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      var pillTw = ctx.measureText(pillText).width;
      var btnW = Math.max(180 * s, pillTw + 84 * s);
      var btnH = (compactTitle ? 52 : 62) * s;
      var pillPulse = 1 + Math.sin(anim * 3.6) * 0.022 * enterEase;
      ctx.save();
      ctx.translate(cssW / 2, playY);
      ctx.scale(pillPulse, pillPulse);
      ctx.fillStyle = "rgba(43,35,64,0.30)";
      roundRectPath(-btnW / 2, -btnH / 2 + 6 * s, btnW, btnH, btnH / 2);
      ctx.fill();
      var pg = ctx.createLinearGradient(0, -btnH / 2, 0, btnH / 2);
      pg.addColorStop(0, "#ffe08a");
      pg.addColorStop(1, "#ffb3d9");
      ctx.fillStyle = pg;
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 4.5 * s;
      roundRectPath(-btnW / 2, -btnH / 2, btnW, btnH, btnH / 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2b2340";
      ctx.font =
        "bold " +
        pillFont +
        "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pillText, 0, 1.5 * s);
      ctx.restore();
      if (!freshTut) {
        // Small input hint under the Play button.
        var hintText = titleStartHint();
        var hintFont = Math.round(15 * s);
        ctx.font =
          "bold " +
          hintFont +
          "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(255,250,242,0.92)";
        ctx.strokeText(hintText, cssW / 2, playY + btnH / 2 + 19 * s);
        ctx.fillStyle = "#2b2340";
        ctx.fillText(hintText, cssW / 2, playY + btnH / 2 + 19 * s);
      }

      ctx.restore();
      ctx.textAlign = "left";
    } else if (phase === "won") {
      if (tutorialComplete) {
        drawTutorialComplete(cssW, cssH, s, maxW, enterEase, enter);
        return;
      }
      var wonLv = LEVELS[levelIdx];
      var isFinal = !customActive && levelIdx === LEVELS.length - 1;
      ctx.fillStyle = "rgba(43,32,64," + 0.52 * enterEase + ")";
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.save();
      ctx.globalAlpha = enterEase;
      var wonScale = 0.9 + 0.1 * enterEase + Math.sin(enter * Math.PI) * 0.025;
      ctx.translate(cssW / 2, cssH / 2);
      ctx.scale(wonScale, wonScale);
      ctx.translate(-cssW / 2, -cssH / 2);
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 10 * s;
      var heading = customActive
        ? T("creatorCleared")
        : isFinal
          ? T("finalHeading", { name: heroDisplayName() })
          : T("levelComplete", { n: levelIdx + 1 });
      ctx.fillStyle = "#ffe08a";
      fitFont(heading, 48 * s, maxW, "bold");
      ctx.strokeText(heading, cssW / 2, cssH * 0.17);
      ctx.fillText(heading, cssW / 2, cssH * 0.17);

      ctx.lineWidth = 6;
      ctx.fillStyle = "#ffffff";
      var parts = [
        T("score") + " " + N(score),
        T("stars") + " " + N(levelStarsCollected) + "/" + N(3),
      ];
      var scoreLine = parts.join("  \u00b7  ");
      fitFont(scoreLine, 22 * s, maxW, "bold");
      ctx.strokeText(scoreLine, cssW / 2, cssH * 0.265);
      ctx.fillText(scoreLine, cssW / 2, cssH * 0.265);
      if (trailFlies.length) {
        var friendNames = [];
        for (var fn = 0; fn < trailFlies.length && fn < 5; fn++) {
          if (trailFlies[fn].name) friendNames.push(trailFlies[fn].name);
        }
        if (friendNames.length) {
          ctx.fillStyle = "#c9f1ff";
          ctx.lineWidth = 5;
          var namesLine =
            T("flyingWith", { names: friendNames.join(", ") }) +
            (trailFlies.length > 5 ? " " + T("moreFriends") : "");
          fitFont(namesLine, 17 * s, maxW, "bold");
          ctx.strokeText(namesLine, cssW / 2, cssH * 0.325);
          ctx.fillText(namesLine, cssW / 2, cssH * 0.325);
        }
      }

      // New perk card, or next level line on a replay.
      if (customActive) {
        ctx.fillStyle = "#ffe9a8";
        var customNext = T("creatorAgain");
        fitFont(customNext, 24 * s, maxW, "bold");
        ctx.strokeText(customNext, cssW / 2, cssH * 0.46);
        ctx.fillText(customNext, cssW / 2, cssH * 0.46);
      } else if (newlyUnlocked >= 0 && newlyUnlocked < PERKS.length) {
        var perk = PERKS[newlyUnlocked];
        var cardW = Math.min(cssW - 44 * s, 580 * s);
        var cardH = 108 * s;
        var cardX = cssW / 2 - cardW / 2;
        var cardY = cssH * 0.36;
        ctx.fillStyle = "rgba(255,250,242,0.96)";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 4;
        roundRectPath(cardX, cardY, cardW, cardH, 22 * s);
        ctx.fill();
        ctx.stroke();
        // Icon disc.
        ctx.beginPath();
        ctx.arc(cardX + 58 * s, cardY + cardH / 2, 32 * s, 0, TAU);
        ctx.fillStyle = css(wonLv.palette.track[0]);
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "#2b2340";
        ctx.stroke();
        drawPerkIcon(cardX + 58 * s, cardY + cardH / 2, 22 * s, perk.icon);
        ctx.textAlign = "left";
        ctx.fillStyle = css(wonLv.palette.accent);
        var newPerkLabel = T("newPerk");
        fitFont(newPerkLabel, 14 * s, cardW - 120 * s, "bold");
        ctx.fillText(newPerkLabel, cardX + 106 * s, cardY + 26 * s);
        ctx.fillStyle = "#2b2340";
        var perkTitle = perkNameAt(newlyUnlocked);
        fitFont(perkTitle, 26 * s, cardW - 122 * s, "bold");
        ctx.fillText(perkTitle, cardX + 106 * s, cardY + 52 * s);
        ctx.fillStyle = "#4a3f63";
        var perkText = perkDescAt(newlyUnlocked);
        fitFont(perkText, 17 * s, cardW - 122 * s, "bold");
        ctx.fillText(perkText, cardX + 106 * s, cardY + 82 * s);
        ctx.textAlign = "center";
      } else {
        ctx.fillStyle = "#ffe9a8";
        var nextLine = isFinal
          ? T("finalClear", { n: LEVELS.length })
          : T("nextLevel", {
              n: levelIdx + 2,
              name: levelNameOf(LEVELS[levelIdx + 1]),
            });
        fitFont(nextLine, 24 * s, maxW, "bold");
        ctx.strokeText(nextLine, cssW / 2, cssH * 0.46);
        ctx.fillText(nextLine, cssW / 2, cssH * 0.46);
      }

      if (isFinal) {
        ctx.fillStyle = "#ffffff";
        var nextPrompt = T("finalReplay");
        fitFont(nextPrompt, 22 * s, maxW, "bold");
        ctx.save();
        ctx.translate(cssW / 2, cssH * 0.66);
        var promptPulse = 1 + Math.sin(anim * 4) * 0.025 * enterEase;
        ctx.scale(promptPulse, promptPulse);
        ctx.strokeText(nextPrompt, 0, 0);
        ctx.fillText(nextPrompt, 0, 0);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(cssW / 2, cssH * 0.63 - Math.sin(anim * 4) * 5 * s);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#2b2340";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-11 * s, -14 * s);
        ctx.lineTo(15 * s, 0);
        ctx.lineTo(-11 * s, 14 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (
        inputState.keyboard &&
        inputState.last !== "touch" &&
        inputState.last !== "gamepad"
      ) {
        ctx.fillStyle = "#d6f0ff";
        var replayLine = T("pressReplay");
        fitFont(replayLine, 17 * s, maxW);
        ctx.strokeText(replayLine, cssW / 2, cssH * 0.74);
        ctx.fillText(replayLine, cssW / 2, cssH * 0.74);
      }
      ctx.restore();
      ctx.textAlign = "left";
    } else if (phase === "lost") {
      if (endlessActive) {
        drawEndlessOverOverlay(cssW, cssH, s, enterEase, enter);
        return;
      }
      var lostLv = LEVELS[levelIdx];
      ctx.fillStyle = "rgba(43,32,64," + 0.52 * enterEase + ")";
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.save();
      ctx.globalAlpha = enterEase;
      var lostScale = 0.9 + 0.1 * enterEase + Math.sin(enter * Math.PI) * 0.02;
      ctx.translate(cssW / 2, cssH / 2);
      ctx.scale(lostScale, lostScale);
      ctx.translate(-cssW / 2, -cssH / 2);
      ctx.strokeStyle = "#2b2340";
      ctx.lineWidth = 10 * s;
      ctx.fillStyle = "#ffb3c7";
      var lostHeading = T(lostByTime ? "lostTime" : "lostHeading");
      fitFont(lostHeading, 50 * s, maxW, "bold");
      ctx.strokeText(lostHeading, cssW / 2, cssH * 0.3);
      ctx.fillText(lostHeading, cssW / 2, cssH * 0.3);

      ctx.fillStyle = "#ffe9a8";
      var levelLine = T("levelLine", {
        n: levelIdx + 1,
        name: levelNameOf(lostLv),
      });
      fitFont(levelLine, 26 * s, maxW, "bold");
      ctx.strokeText(levelLine, cssW / 2, cssH * 0.42);
      ctx.fillText(levelLine, cssW / 2, cssH * 0.42);

      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = 6;
      var lostScore =
        T("score") +
        " " +
        N(score) +
        "  \u00b7  " +
        T("stars") +
        " " +
        N(levelStarsCollected) +
        "/" +
        N(3);
      fitFont(lostScore, 28 * s, maxW, "bold");
      ctx.strokeText(lostScore, cssW / 2, cssH * 0.52);
      ctx.fillText(lostScore, cssW / 2, cssH * 0.52);

      ctx.fillStyle = "#ffe9a8";
      var retryLine = retryHint();
      fitFont(retryLine, 22 * s, maxW, "bold");
      ctx.save();
      ctx.translate(cssW / 2, cssH * 0.66);
      var retryPulse = 1 + Math.sin(anim * 4) * 0.025 * enterEase;
      ctx.scale(retryPulse, retryPulse);
      ctx.strokeText(retryLine, 0, 0);
      ctx.fillText(retryLine, 0, 0);
      ctx.restore();
      ctx.restore();
      ctx.textAlign = "left";
    } else if (paused) {
      ctx.fillStyle = "rgba(43,32,64," + 0.45 * enterEase + ")";
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.save();
      ctx.globalAlpha = enterEase;
      ctx.translate(cssW / 2, cssH / 2);
      ctx.scale(0.92 + 0.08 * enterEase, 0.92 + 0.08 * enterEase);
      ctx.translate(-cssW / 2, -cssH / 2);
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(43,35,64,0.85)";
      ctx.fillStyle = "#ffffff";
      var pausedText = T("paused");
      fitFont(pausedText, 46 * s, maxW, "bold");
      ctx.strokeText(pausedText, cssW / 2, cssH * 0.46);
      ctx.fillText(pausedText, cssW / 2, cssH * 0.46);
      ctx.lineWidth = 5;
      ctx.fillStyle = "#ffe9a8";
      var resumeText = resumeHint();
      fitFont(resumeText, 20 * s, maxW);
      ctx.strokeText(resumeText, cssW / 2, cssH * 0.58);
      ctx.fillText(resumeText, cssW / 2, cssH * 0.58);
      // Menu hint under the resume line.
      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = 4;
      var menuText = T("pauseMenuHint");
      fitFont(menuText, 16 * s, maxW);
      ctx.strokeText(menuText, cssW / 2, cssH * 0.655);
      ctx.fillText(menuText, cssW / 2, cssH * 0.655);
      ctx.restore();
      ctx.textAlign = "left";
    }
  }
  /* 9b. ONLINE RACE — WebSocket rooms, shared course seed, live ghosts. */
  function heroLook() {
    return {
      fur: cust.fur,
      fur2: cust.fur2,
      patch: cust.patch,
      earColor: cust.earColor,
      cheek: cust.cheek,
      eyeColor: cust.eyeColor,
      hornColor: cust.hornColor,
      accessoryColor: cust.accessoryColor,
      aura: cust.aura,
      maneColor: cust.maneColor,
      earStyle: cust.earStyle,
      hornStyle: cust.hornStyle,
      pattern: cust.pattern,
      accessory: cust.accessory,
      maneStyle: cust.maneStyle,
      trailStyle: cust.trailStyle,
      trailColor: cust.trailColor,
      trailColor2: cust.trailColor2,
    };
  }
  function raceErrorText(code) {
    if (code === "not_host") return T("raceErrorNotHost");
    if (code === "not_found") return T("raceErrorNotFound");
    if (code === "in_progress") return T("raceErrorInProgress");
    if (code === "full") return T("raceErrorFull");
    if (code === "bad_code") return T("raceErrorBadCode");
    return T("raceErrorConn");
  }
  function raceSend(obj) {
    if (raceNet.ws && raceNet.open && raceNet.ws.readyState === 1) {
      try {
        raceNet.ws.send(JSON.stringify(obj));
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  }
  function raceSendState() {
    if (!raceNet.open || !(raceActive || endlessRace) || phase !== "playing")
      return;
    raceSend({
      type: "state",
      progress: endlessRace
        ? round(Math.min(1, elapsed / 120))
        : round(currentProgress()),
      score: round(score),
      stars: levelStarsCollected,
      hearts: hearts,
      state: {
        x: round(hero.x),
        y: round(hero.y),
        rot: round(hero.rot),
        flip: round(hero.flip),
        sx: round(hero.sx),
        sy: round(hero.sy),
        grounded: !!hero.grounded,
        stun: round(raceStun),
      },
    });
  }
  function raceEnsureSocket() {
    if (raceNet.ws && raceNet.open && raceNet.ws.readyState === 1)
      return Promise.resolve(true);
    if (raceNet.connecting) return raceNet.connecting;
    raceNet.connecting = new Promise(function (resolve) {
      var proto = window.location.protocol === "https:" ? "wss://" : "ws://";
      var host = window.location.host || "127.0.0.1:8777";
      // When hosted under /pandacorn/ (studio.b3z.tech) the race socket goes
      // through the same-host Pages Function proxy at /pandacorn/ws.
      var wsPath = "/ws";
      if (
        typeof window.location.pathname === "string" &&
        window.location.pathname.indexOf("/pandacorn/") === 0
      )
        wsPath = "/pandacorn/ws";
      var ws;
      try {
        ws = new WebSocket(proto + host + wsPath);
      } catch (e) {
        raceNet.connecting = null;
        raceNet.error = T("raceOffline");
        resolve(false);
        return;
      }
      raceNet.ws = ws;
      var settled = false;
      function finish(ok) {
        if (settled) return;
        settled = true;
        raceNet.connecting = null;
        resolve(ok);
      }
      ws.onopen = function () {
        if (raceNet.ws !== ws) return;
        raceNet.open = true;
        raceNet.error = "";
        finish(true);
      };
      ws.onmessage = function (ev) {
        if (raceNet.ws !== ws) return;
        try {
          raceHandleMessage(JSON.parse(ev.data));
        } catch (e) {
          /* ignore malformed message */
        }
      };
      ws.onerror = function () {
        finish(false);
      };
      ws.onclose = function () {
        var wasCurrent = raceNet.ws === ws;
        if (wasCurrent) {
          raceNet.open = false;
          raceNet.ws = null;
        }
        finish(false);
        if (!wasCurrent) return;
        if (raceNet.pending && !raceNet.startFired) {
          raceNet.pending = null;
          raceStopCountdown();
          raceNet.error = T("raceErrorConn");
          openRaceMenu();
        } else if (racePanelOpen) {
          if (!raceNet.error) raceNet.error = T("raceErrorConn");
          renderRacePanel();
        }
      };
      setTimeout(function () {
        if (!raceNet.open) {
          finish(false);
          if (raceNet.ws === ws) {
            try {
              ws.close();
            } catch (e) {
              /* ignore */
            }
            raceNet.ws = null;
          }
        }
      }, 5000);
    });
    return raceNet.connecting;
  }
  function raceUpdateOffset(t) {
    if (typeof t !== "number" || !isFinite(t)) return;
    var raw = t - Date.now();
    if (!raceNet.offsetSet) {
      raceNet.offset = raw;
      raceNet.offsetSet = true;
    } else {
      raceNet.offset = raceNet.offset * 0.75 + raw * 0.25;
    }
  }
  function raceFindLook(id) {
    var roster = raceNet.roster || [];
    for (var i = 0; i < roster.length; i++) {
      if (roster[i].id === id) return roster[i];
    }
    return null;
  }
  function raceHandleMessage(msg) {
    if (!msg || typeof msg !== "object") return;
    raceUpdateOffset(msg.t);
    if (msg.type === "hello") return;
    if (msg.type === "joined") {
      raceNet.playerId = msg.playerId;
      raceNet.room = msg.room;
      raceNet.roster = (msg.room && msg.room.players) || [];
      raceNet.results = null;
      raceNet.error = "";
      raceNet.notice = "";
      openRaceLobby();
      return;
    }
    if (msg.type === "room") {
      raceNet.room = msg.room;
      raceNet.roster = (msg.room && msg.room.players) || [];
      var st = msg.room && msg.room.status;
      if (st === "lobby") {
        if (raceActive || raceLocalFinished || endlessRace) {
          raceActive = false;
          endlessRace = false;
          endlessActive = false;
          raceLocalFinished = false;
          raceStun = 0;
          raceNet.results = null;
          if (phase !== "title") {
            phase = "title";
            paused = false;
            emitPhase();
          }
        }
        if (msg.room)
          pickedLevel = clamp(
            Number(msg.room.level) || 0,
            0,
            LEVELS.length - 1,
          );
        if (racePanelView !== "lobby" || !racePanelOpen) openRaceLobby();
        else renderRacePanel();
      } else if (st === "results") {
        if (racePanelOpen && racePanelView === "results") renderRacePanel();
      } else if (racePanelOpen && racePanelView === "lobby") {
        renderRacePanel();
      }
      return;
    }
    if (msg.type === "countdown") {
      raceNet.room = msg.room || raceNet.room;
      raceNet.roster = (msg.room && msg.room.players) || raceNet.roster || [];
      raceNet.pending = {
        level: clamp(Number(msg.level) || 0, 0, LEVELS.length - 1),
        mode: msg.mode || (msg.room && msg.room.mode) || "level",
        seed: Number(msg.seed) || 1,
        startAt: Number(msg.startAt) || 0,
        duration: Number(msg.duration) || 90,
        localStart: 0,
      };
      raceNet.startFired = false;
      raceNet.results = null;
      raceNet.snapshot = [];
      raceNet.error = "";
      raceNet.notice = "";
      raceGhosts = {};
      raceActive = false;
      endlessRace = false;
      raceLocalFinished = false;
      raceStun = 0;
      raceTrack = 0;
      pickedLevel = raceNet.pending.level;
      if (phase !== "title") {
        phase = "title";
        paused = false;
        emitPhase();
      }
      closeRacePanel();
      raceBeginCountdown();
      return;
    }
    if (msg.type === "go") {
      if (!raceNet.pending) {
        raceNet.pending = {
          level: clamp(Number(msg.level) || 0, 0, LEVELS.length - 1),
          mode: msg.mode || "level",
          seed: Number(msg.seed) || 1,
          startAt: Number(msg.startAt) || 0,
          duration: 120,
          localStart: 0,
        };
        raceNet.startFired = false;
        raceBeginCountdown();
      }
      return;
    }
    if (msg.type === "race") {
      raceNet.snapshot = msg.players || [];
      if (racePanelOpen && racePanelView === "results" && !raceNet.results) {
        var rnow = Date.now();
        if (rnow - (raceNet.lastPanelRender || 0) > 280) {
          raceNet.lastPanelRender = rnow;
          renderRacePanel();
        }
      }
      return;
    }
    if (msg.type === "dash") {
      if (msg.id !== raceNet.playerId) racePeerDash();
      return;
    }
    if (msg.type === "results") {
      raceNet.results = msg.results || [];
      if (msg.room) {
        raceNet.room = msg.room;
        raceNet.roster = msg.room.players || raceNet.roster || [];
      }
      if (finishFxTimer > 0 && raceActive) return;
      if (
        (raceActive || endlessRace) &&
        phase === "playing" &&
        !raceLocalFinished
      ) {
        raceLocalFinished = true;
        raceFinishTime = elapsed;
        raceStun = 0;
        phase = "won";
        paused = false;
        jumpHeld = false;
        musicStop();
        emitPhase();
      }
      openRaceResultsPanel();
      return;
    }
    if (msg.type === "left") {
      raceResetClient();
      closeRacePanel();
      return;
    }
    if (msg.type === "error") {
      raceNet.notice = "";
      raceNet.error = raceErrorText(msg.code);
      if (racePanelOpen) renderRacePanel();
      return;
    }
  }
  function raceResetClient() {
    raceStopCountdown();
    endlessRace = false;
    raceNet.room = null;
    raceNet.roster = [];
    raceNet.snapshot = [];
    raceNet.results = null;
    raceNet.pending = null;
    raceNet.startFired = false;
    raceNet.playerId = null;
    raceNet.error = "";
    raceNet.notice = "";
    raceNet.code = "";
    raceGhosts = {};
  }
  function raceBeginCountdown() {
    raceStopCountdown();
    if (!raceNet.pending) return;
    var startAt = raceNet.pending.startAt;
    var localStart = startAt - raceNet.offset;
    if (!isFinite(localStart)) localStart = Date.now() + 3600;
    var now = Date.now();
    if (localStart - now > 8000) localStart = now + 3600;
    raceNet.pending.localStart = localStart;
    raceNet.countdownLabel = "";
    if (raceUI && raceUI.countdown) {
      raceUI.countdown.hidden = false;
    }
    raceCountdownTick();
    raceNet.countdownTimer = setInterval(raceCountdownTick, 45);
  }
  function raceStopCountdown() {
    if (raceNet.countdownTimer) {
      clearInterval(raceNet.countdownTimer);
      raceNet.countdownTimer = null;
    }
    if (raceUI && raceUI.countdown) raceUI.countdown.hidden = true;
  }
  function raceSetCountdownLabel(text, sub) {
    if (!raceUI || !raceUI.countdown) return;
    if (raceUI.cdNum) raceUI.cdNum.textContent = text;
    if (raceUI.cdSub) raceUI.cdSub.textContent = sub || "";
  }
  function raceCountdownTick() {
    var p = raceNet.pending;
    if (!p || !raceUI || !raceUI.countdown) return;
    var remaining = p.localStart - Date.now();
    if (remaining > 0) {
      var num = Math.min(3, Math.ceil(remaining / 1000));
      var label = N(num);
      if (raceNet.countdownLabel !== label) {
        raceNet.countdownLabel = label;
        raceSetCountdownLabel(label, "");
        if (raceUI.cdNum) {
          raceUI.cdNum.classList.remove("pd-cd-pop");
          void raceUI.cdNum.offsetWidth;
          raceUI.cdNum.classList.add("pd-cd-pop");
        }
      }
    } else {
      if (!raceNet.startFired) {
        raceNet.startFired = true;
        var lvl = clamp(Math.round(p.level), 0, LEVELS.length - 1);
        raceSetCountdownLabel(T("raceGo"), "");
        if (raceUI.cdNum) {
          raceUI.cdNum.classList.remove("pd-cd-pop");
          void raceUI.cdNum.offsetWidth;
          raceUI.cdNum.classList.add("pd-cd-pop");
        }
        if (p.mode === "endless") {
          startMultiEndless();
        } else {
          startLevel(lvl, { race: true, seed: p.seed });
        }
        raceNet.lastSend = 0;
      }
      if (remaining < -750) {
        raceStopCountdown();
        raceNet.pending = null;
      }
    }
  }
  function getRaceStandings() {
    var map = {};
    var order = [];
    var roster = raceNet.roster || [];
    for (var i = 0; i < roster.length; i++) {
      var r = roster[i];
      var e = {
        id: r.id,
        name: r.name || "Racer",
        look: r.look || {},
        slot: Number(r.slot) || 0,
        isMe: r.id === raceNet.playerId,
        progress: 0,
        score: 0,
        stars: 0,
        hearts: 0,
        finished: false,
        finishTime: null,
      };
      map[r.id] = e;
      order.push(e);
    }
    var snap = raceNet.snapshot || [];
    for (var j = 0; j < snap.length; j++) {
      var sp = snap[j];
      var se = map[sp.id];
      if (!se) {
        var prof = raceFindLook(sp.id) || {};
        se = {
          id: sp.id,
          name: prof.name || "Racer",
          look: prof.look || {},
          slot: Number(prof.slot) || 0,
          isMe: sp.id === raceNet.playerId,
          progress: 0,
          score: 0,
          stars: 0,
          hearts: 0,
          finished: false,
          finishTime: null,
        };
        map[sp.id] = se;
        order.push(se);
      }
      se.progress = Number(sp.progress) || 0;
      se.score = Number(sp.score) || 0;
      se.stars = Number(sp.stars) || 0;
      se.hearts = Number(sp.hearts) || 0;
      se.finished = !!sp.finished;
      se.finishTime = sp.finishTime;
    }
    var me = raceNet.playerId != null ? map[raceNet.playerId] : null;
    var inFlow = raceActive || endlessRace || raceLocalFinished;
    if (!me && inFlow) {
      me = {
        id: raceNet.playerId != null ? raceNet.playerId : "me",
        name: heroDisplayName(),
        look: heroLook(),
        slot: 0,
        isMe: true,
        progress: 0,
        score: 0,
        stars: 0,
        hearts: 0,
        finished: false,
        finishTime: null,
      };
      map[me.id] = me;
      order.push(me);
    }
    if (me) {
      me.name = heroDisplayName();
      me.look = heroLook();
      me.isMe = true;
      if (inFlow) {
        me.progress = raceLocalFinished
          ? 1
          : endlessRace
            ? Math.min(1, elapsed / 120)
            : currentProgress();
        me.score = Math.round(score);
        me.stars = levelStarsCollected;
        me.hearts = hearts;
        if (raceLocalFinished) {
          me.finished = true;
          me.finishTime = raceFinishTime;
        }
      }
    }
    var endlessRoom = raceNet.room && raceNet.room.mode === "endless";
    order.sort(function (a, b) {
      if (endlessRoom) {
        if (b.score !== a.score) return b.score - a.score;
        return (a.slot || 0) - (b.slot || 0);
      }
      if (a.finished && b.finished) {
        var at = a.finishTime == null ? 1e9 : a.finishTime;
        var bt = b.finishTime == null ? 1e9 : b.finishTime;
        if (at !== bt) return at - bt;
      } else if (a.finished !== b.finished) {
        return a.finished ? -1 : 1;
      }
      if (b.progress !== a.progress) return b.progress - a.progress;
      return (a.slot || 0) - (b.slot || 0);
    });
    for (var k = 0; k < order.length; k++) order[k].rank = k + 1;
    return order;
  }
  // Screen-space offset of a rival from the local hero.
  // In level races this is the REAL course distance between them
  // ((oppProgress - myProgress) * raceTrack): a dash moves the hero 600-900px
  // past rivals, and rivals stay anchored to the scrolling course instead of
  // appearing to dash along. Endless races compare score-time progress, so
  // they keep the compressed tanh mapping.
  function raceOpponentOffsetPx(oppProgress, myProgress) {
    var delta = (oppProgress || 0) - (myProgress || 0);
    if (endlessRace) return Math.tanh(delta * 7) * 330;
    var track = raceTrack > 0 ? raceTrack : 1;
    return clamp(delta * track, -1800, 1800);
  }
  window.__raceOpponentOffsetPx = raceOpponentOffsetPx;
  function drawOpponents() {
    if (!(raceActive || endlessRace) || !raceNet.open) return;
    var myP = raceLocalFinished
      ? 1
      : endlessRace
        ? Math.min(1, elapsed / 120)
        : currentProgress();
    for (var id in raceGhosts) {
      var g = raceGhosts[id];
      if (!g || g.finished) continue;
      var lane = (((g.slot || 0) % 3) - 1) * 16;
      // Rivals leave the screen naturally when they fall far behind or pull
      // far ahead. Never pin them to a screen edge: clipping them at the edge
      // made a fallen-back rival ride along at the edge as if pushed forward.
      var sx = hero.x + raceOpponentOffsetPx(g.progress, myP) + lane;
      if (sx < -R.heroSize * 0.8 || sx > world.w + R.heroSize * 0.8) continue;
      var look = {};
      for (var ck in cust) look[ck] = cust[ck];
      for (var lk in g.look) look[lk] = g.look[lk];
      var bob = g.grounded ? Math.abs(Math.sin(anim * 10 + g.slot)) * 3.4 : 0;
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = "#2b2340";
      ctx.beginPath();
      ctx.ellipse(sx, GY + 4, 28, 7, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(sx, g.y - bob);
      var rot = g.rot || 0;
      if (g.stun > 0) rot += Math.sin(anim * 26 + g.slot) * 0.24;
      ctx.rotate(g.grounded ? Math.sin(anim * 10 + g.slot) * 0.045 : rot);
      ctx.scale(g.sx || 1, g.sy || 1);
      drawCustomHeroArt(ctx, R.heroSize, look, anim, {
        run: g.progress > 0,
        air: !g.grounded,
        vy: 0,
      });
      ctx.restore();
      var label = g.name || "Racer";
      ctx.save();
      ctx.font = "bold 14px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      var tw = ctx.measureText(label).width + 20;
      var lx = sx;
      var ly = clamp(g.y - R.heroSize * 0.68 - 14, 42, GY + 24);
      ctx.fillStyle = "rgba(43,35,64,0.78)";
      roundRectPath(lx - tw / 2, ly - 11, tw, 22, 11);
      ctx.fill();
      ctx.fillStyle =
        look.aura && String(look.aura).charAt(0) === "#"
          ? look.aura
          : "#ffe08a";
      ctx.fillText(label, lx, ly + 1);
      ctx.restore();
    }
  }
  function drawRaceHUD(cssW, cssH, s, pad, fontSize, layout) {
    var standings = getRaceStandings();
    if (!standings.length) return;
    var me = null;
    for (var i = 0; i < standings.length; i++) {
      if (standings[i].isMe) me = standings[i];
    }
    var rank = me ? me.rank : 1;
    ctx.save();
    var bw = 78 * s;
    var bh = 34 * s;
    var bx = pad;
    var by =
      layout && layout.narrow
        ? layout.barY + layout.barH / 2 + 26 * s
        : pad + fontSize * 1.72;
    ctx.fillStyle = "rgba(255,250,242,0.95)";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 3.5;
    roundRectPath(bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rank === 1 ? "#e59300" : css(PAL.accent);
    ctx.font =
      "bold " +
      Math.round(20 * s) +
      "px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("#" + N(rank), bx + bw / 2, by + bh / 2 + 1);
    ctx.restore();
  }

  /* Race UI panel + countdown */
  function raceLevelOptions(selected) {
    var out = "";
    for (var i = 0; i < LEVELS.length; i++) {
      out +=
        '<option value="' +
        i +
        '"' +
        (i === selected ? " selected" : "") +
        ">" +
        escapeAttr(N(i + 1) + " \u00b7 " + levelNameOf(LEVELS[i])) +
        "</option>";
    }
    return out;
  }
  function raceRosterRowsHtml(players) {
    if (!players || !players.length)
      return (
        '<div class="pd-rp-empty">' + escapeAttr(T("raceNoPlayers")) + "</div>"
      );
    var out = '<div class="pd-rp-players">';
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      var aura =
        p.look && p.look.aura && String(p.look.aura).charAt(0) === "#"
          ? p.look.aura
          : "#ffe08a";
      var isMeRow = p.id === raceNet.playerId;
      out += '<div class="pd-rp-player' + (isMeRow ? " is-me" : "") + '">';
      out +=
        '<span class="pd-rp-dot" style="background:' +
        escapeAttr(aura) +
        '"></span>';
      out +=
        '<span class="pd-rp-pname">' +
        escapeAttr(p.name || "Racer") +
        "</span>";
      if (p.isHost)
        out +=
          '<span class="pd-rp-crown" aria-hidden="true">\ud83d\udc51</span>';
      if (p.isBot)
        out +=
          '<span class="pd-rp-botmark" aria-hidden="true">\ud83e\udd16</span>';
      out += "</div>";
    }
    out += "</div>";
    return out;
  }
  function raceResultsRowsHtml(rows, finalized, endlessMode) {
    if (!rows || !rows.length)
      return (
        '<div class="pd-rp-empty">' + escapeAttr(T("raceNoPlayers")) + "</div>"
      );
    var out = '<div class="pd-rp-results">';
    for (var i = 0; i < rows.length; i++) {
      var p = rows[i];
      var isMe = p.isMe || p.id === raceNet.playerId;
      var medal =
        p.rank === 1
          ? "\ud83e\udd47"
          : p.rank === 2
            ? "\ud83e\udd48"
            : p.rank === 3
              ? "\ud83e\udd49"
              : "#" + N(p.rank);
      var right;
      if (endlessMode) {
        right = "\u2605 " + N(Math.round(p.score || 0));
      } else if (p.finished && p.finishTime != null) {
        right = N(fmtTime(p.finishTime));
      } else if (finalized) {
        right = "\u2014";
      } else {
        right = N(Math.round(clamp(p.progress || 0, 0, 1) * 100)) + "%";
      }
      out +=
        '<div class="pd-rp-resultrow' +
        (isMe ? " is-me" : "") +
        '"><span class="pd-rp-medal">' +
        medal +
        '</span><span class="pd-rp-pname">' +
        (p.isBot ? "\ud83e\udd16 " : "") +
        escapeAttr(p.name || "Racer") +
        '</span><span class="pd-rp-rtime">' +
        escapeAttr(right) +
        "</span></div>";
    }
    out += "</div>";
    return out;
  }
  function renderRacePanel() {
    if (!raceUI || !raceUI.panel) return;
    var panel = raceUI.panel;
    panel.dir = curLang() === "fa" ? "rtl" : "ltr";
    var html = "";
    var errHtml = raceNet.error
      ? '<div class="pd-rp-error">' + escapeAttr(raceNet.error) + "</div>"
      : "";
    var noticeHtml = raceNet.notice
      ? '<div class="pd-rp-notice">' + escapeAttr(raceNet.notice) + "</div>"
      : "";
    if (racePanelView === "lobby" && raceNet.room) {
      var room = raceNet.room;
      var isHost =
        raceNet.playerId === room.host || raceNet.playerId === undefined;
      var lvlIdx = clamp(Number(room.level) || 0, 0, LEVELS.length - 1);
      var roster = raceNet.roster || [];
      var botCount = 0;
      for (var bi = 0; bi < roster.length; bi++) {
        if (roster[bi].isBot) botCount++;
      }
      html +=
        '<div class="pd-rp-codebox" aria-label="' +
        escapeAttr(T("raceRoomCode")) +
        '"><strong id="pd-race-codetext">' +
        escapeAttr(String(room.code || "")) +
        '</strong><button type="button" class="pd-iconbtn pd-rp-copy" data-race-action="copy" aria-label="' +
        escapeAttr(T("raceCopy")) +
        '">\u29c9</button></div>';
      if (errHtml) html += errHtml;
      if (noticeHtml) html += noticeHtml;
      var roomMode = room.mode === "endless" ? "endless" : "level";
      if (isHost) {
        html +=
          '<div class="pd-rp-modes">' +
          '<button type="button" class="pd-btn pd-rp-modebtn' +
          (roomMode === "level" ? " is-on" : "") +
          '" data-race-action="mode_level">\ud83c\udfc1 ' +
          escapeAttr(T("raceModeLevel")) +
          "</button>" +
          '<button type="button" class="pd-btn pd-rp-modebtn' +
          (roomMode === "endless" ? " is-on" : "") +
          '" data-race-action="mode_endless">\u221e ' +
          escapeAttr(T("raceModeEndless")) +
          "</button></div>";
        if (roomMode === "level") {
          html +=
            '<select id="pd-race-level" class="pd-rp-input pd-rp-course" aria-label="' +
            escapeAttr(T("raceLevel")) +
            '">' +
            raceLevelOptions(lvlIdx) +
            "</select>";
        }
      } else if (roomMode === "endless") {
        html +=
          '<div class="pd-rp-course-text">\u221e ' +
          escapeAttr(T("raceModeEndless")) +
          "</div>";
      } else {
        html +=
          '<div class="pd-rp-course-text">' +
          escapeAttr(N(lvlIdx + 1) + " \u00b7 " + levelNameOf(LEVELS[lvlIdx])) +
          "</div>";
      }
      html += raceRosterRowsHtml(roster);
      html += '<div class="pd-rp-foot">';
      if (isHost) {
        html +=
          '<button type="button" class="pd-btn pd-primary pd-rp-startbtn" data-race-action="start">' +
          escapeAttr(T("raceStart")) +
          "</button>";
        if (botCount < 2 && roster.length < 8) {
          html +=
            '<button type="button" class="pd-btn pd-rp-addbot" data-race-action="add_bot">' +
            escapeAttr(T("raceAddBot")) +
            "</button>";
        }
      }
      html +=
        '<button type="button" class="pd-btn pd-rp-leavebtn" data-race-action="leave">' +
        escapeAttr(T("raceLeave")) +
        "</button>";
      html += "</div>";
    } else if (racePanelView === "results") {
      var results = raceNet.results;
      var rows = results
        ? results.map(function (p) {
            return {
              id: p.id,
              name: p.name,
              rank: p.rank,
              score: p.score,
              stars: p.stars,
              progress: p.progress,
              finished: p.finished,
              finishTime: p.finishTime,
              isBot: !!p.isBot,
              isMe: p.id === raceNet.playerId,
            };
          })
        : getRaceStandings();
      var isHostR = raceNet.playerId === (raceNet.room && raceNet.room.host);
      html +=
        '<div class="pd-rp-head"><div class="pd-rp-title">\ud83c\udfc6 ' +
        escapeAttr(T("raceResultsTitle")) +
        "</div></div>";
      if (!results)
        html +=
          '<div class="pd-rp-waitline">' +
          escapeAttr(T("raceWaitingResults")) +
          "</div>";
      html += errHtml + noticeHtml;
      html += raceResultsRowsHtml(
        rows,
        !!results,
        raceNet.room && raceNet.room.mode === "endless",
      );
      html += '<div class="pd-rp-foot">';
      if (isHostR && results) {
        html +=
          '<button type="button" class="pd-btn pd-primary pd-rp-startbtn" data-race-action="play_again">' +
          escapeAttr(T("racePlayAgain")) +
          "</button>";
        html +=
          '<button type="button" class="pd-btn" data-race-action="lobby">' +
          escapeAttr(T("raceBackLobby")) +
          "</button>";
      }
      html +=
        '<button type="button" class="pd-btn pd-rp-leavebtn" data-race-action="leave">' +
        escapeAttr(T("raceLeave")) +
        "</button>";
      html += "</div>";
    } else {
      var nm = raceNet.name || heroDisplayName();
      html +=
        '<div class="pd-rp-head"><div class="pd-rp-title">\ud83c\udfc1 ' +
        escapeAttr(T("raceTitle")) +
        '</div><button type="button" class="pd-iconbtn pd-rp-xbtn" data-race-action="close" aria-label="' +
        escapeAttr(T("raceClose")) +
        '">\u2715</button></div>';
      html += errHtml + noticeHtml;
      html +=
        '<input id="pd-race-name" class="pd-rp-input pd-rp-name" maxlength="16" placeholder="' +
        escapeAttr(T("raceNamePlaceholder")) +
        '" aria-label="' +
        escapeAttr(T("raceNameLabel")) +
        '" value="' +
        escapeAttr(nm) +
        '">';
      html +=
        '<button type="button" class="pd-btn pd-rp-botbtn" data-race-action="bot">' +
        escapeAttr(T("raceBot")) +
        "</button>";
      html +=
        '<div class="pd-rp-online-row">' +
        '<button type="button" class="pd-btn pd-rp-quick" data-race-action="quick">' +
        escapeAttr(T("raceQuick")) +
        "</button>" +
        '<button type="button" class="pd-btn pd-rp-create" data-race-action="create">' +
        escapeAttr(T("raceCreate")) +
        "</button></div>";
      html +=
        '<div class="pd-rp-joinrow"><input id="pd-race-code" class="pd-rp-input pd-rp-codeinput" maxlength="5" placeholder="' +
        escapeAttr(T("raceCodePlaceholder")) +
        '" aria-label="' +
        escapeAttr(T("raceCodePlaceholder")) +
        '" value="' +
        escapeAttr(raceNet.code || "") +
        '"><button type="button" class="pd-btn" data-race-action="join">' +
        escapeAttr(T("raceJoin")) +
        "</button></div>";
    }
    panel.innerHTML = html;
  }
  function raceUpdateChrome() {
    if (!raceUI) return;
    raceUI.fab.textContent = T("raceButton");
    raceUI.fab.setAttribute("aria-label", T("raceTitle"));
    if (racePanelOpen) renderRacePanel();
  }
  function refreshRaceUI() {
    raceUpdateChrome();
    if (raceUI && raceUI.countdown) {
      raceUI.countdown.dir = curLang() === "fa" ? "rtl" : "ltr";
    }
  }
  function syncRaceChrome() {
    if (!raceUI) return;
    var show =
      phase === "title" &&
      !designOpen &&
      !racePanelOpen &&
      !(raceNet.pending && !raceNet.startFired);
    var disp = show ? "flex" : "none";
    if (raceUI.fab.style.display !== disp) raceUI.fab.style.display = disp;
  }
  function openRaceMenu() {
    if (designOpen) closeDesign();
    racePanelOpen = true;
    racePanelView = "menu";
    if (!raceNet.name || raceNet.name === (raceNet.heroNameSeen || "")) {
      raceNet.name = heroDisplayName();
    }
    raceNet.heroNameSeen = heroDisplayName();
    if (raceUI) {
      raceUI.root.hidden = false;
      renderRacePanel();
    }
    syncRaceChrome();
    syncDesignChrome();
  }
  function openRaceLobby() {
    if (designOpen) closeDesign();
    racePanelOpen = true;
    racePanelView = "lobby";
    if (!raceNet.room) {
      openRaceMenu();
      return;
    }
    if (raceUI) {
      raceUI.root.hidden = false;
      renderRacePanel();
    }
    syncRaceChrome();
    syncDesignChrome();
  }
  function openRaceResultsPanel() {
    if (designOpen) closeDesign();
    racePanelOpen = true;
    racePanelView = "results";
    if (raceUI) {
      raceUI.root.hidden = false;
      renderRacePanel();
    }
    syncRaceChrome();
    syncDesignChrome();
  }
  function closeRacePanel() {
    racePanelOpen = false;
    if (raceUI && raceUI.root) raceUI.root.hidden = true;
    syncRaceChrome();
    syncDesignChrome();
  }
  function raceReadInputs() {
    if (!raceUI || !raceUI.panel) return;
    var ni = raceUI.panel.querySelector("#pd-race-name");
    if (ni) {
      var v = String(ni.value || "")
        .trim()
        .slice(0, 16);
      raceNet.name = v || heroDisplayName();
    }
    var ci = raceUI.panel.querySelector("#pd-race-code");
    if (ci)
      raceNet.code = String(ci.value || "")
        .trim()
        .toUpperCase();
  }
  function raceDoConnect(type, extra) {
    raceReadInputs();
    raceNet.error = "";
    raceNet.notice = T("raceConnecting");
    renderRacePanel();
    raceEnsureSocket().then(function (ok) {
      if (!ok) {
        raceNet.notice = "";
        raceNet.error = T("raceOffline");
        if (racePanelOpen) renderRacePanel();
        return;
      }
      raceNet.notice = "";
      var payload = {
        type: type,
        name: raceNet.name || heroDisplayName(),
        look: heroLook(),
      };
      if (extra) {
        for (var k in extra) payload[k] = extra[k];
      }
      if (!raceSend(payload)) {
        raceNet.error = T("raceOffline");
        if (racePanelOpen) renderRacePanel();
      }
    });
  }
  function raceDoQuick() {
    raceDoConnect("quick", { level: pickedLevel });
  }
  function raceDoBot() {
    var lvl = phase === "title" ? pickedLevel : 0;
    raceDoConnect("bot_race", {
      level: lvl,
      duration: LEVELS[lvl].duration,
      botName: T("raceBotName"),
    });
  }
  function raceDoAddBot() {
    if (!raceNet.room || raceNet.room.status !== "lobby") return;
    raceSend({ type: "add_bot", botName: T("raceBotName") });
  }
  function raceDoCreate() {
    var lvl = phase === "title" ? pickedLevel : 0;
    raceDoConnect("create", { level: lvl });
  }
  function raceDoJoin() {
    raceReadInputs();
    var code = String(raceNet.code || "").replace(/[^A-Z]/g, "");
    if (code.length < 4) {
      raceNet.error = T("raceErrorBadCode");
      renderRacePanel();
      return;
    }
    raceNet.code = code;
    raceDoConnect("join", { code: code });
  }
  function raceDoStart() {
    if (!raceNet.room || raceNet.room.status !== "lobby") return;
    var lvl = clamp(Number(raceNet.room.level) || 0, 0, LEVELS.length - 1);
    var dur = raceNet.room.mode === "endless" ? 120 : LEVELS[lvl].duration;
    raceSend({ type: "start", duration: dur });
  }
  function raceDoPlayAgain() {
    if (!raceNet.room) return;
    var lvl = clamp(Number(raceNet.room.level) || 0, 0, LEVELS.length - 1);
    var dur = raceNet.room.mode === "endless" ? 120 : LEVELS[lvl].duration;
    raceSend({ type: "play_again", duration: dur });
  }
  function raceDoSetMode(mode) {
    if (!raceNet.room || raceNet.room.status !== "lobby") return;
    raceSend({
      type: "set_mode",
      mode: mode === "endless" ? "endless" : "level",
    });
  }
  function raceDoLobby() {
    raceSend({ type: "to_lobby" });
  }
  function raceCopyCode() {
    var code =
      raceNet.room && raceNet.room.code ? String(raceNet.room.code) : "";
    if (!code) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code);
      }
    } catch (e) {
      /* ignore */
    }
    raceNet.notice = T("raceCopied");
    renderRacePanel();
  }
  function raceLeaveRoom() {
    if (raceNet.room) raceSend({ type: "leave" });
    raceResetClient();
    raceNet.room = null;
    if (raceActive || raceLocalFinished || endlessRace) {
      raceActive = false;
      endlessRace = false;
      endlessActive = false;
      raceLocalFinished = false;
      raceStun = 0;
      raceTrack = 0;
      if (phase === "won" || phase === "lost") {
        phase = "title";
        paused = false;
        emitPhase();
      }
    }
    racePanelView = "menu";
    closeRacePanel();
  }
  function racePanelAction(action) {
    if (action === "close") {
      raceNet.error = "";
      raceNet.notice = "";
      closeRacePanel();
    } else if (action === "bot") raceDoBot();
    else if (action === "add_bot") raceDoAddBot();
    else if (action === "quick") raceDoQuick();
    else if (action === "create") raceDoCreate();
    else if (action === "join") raceDoJoin();
    else if (action === "copy") raceCopyCode();
    else if (action === "start") raceDoStart();
    else if (action === "play_again") raceDoPlayAgain();
    else if (action === "lobby") raceDoLobby();
    else if (action === "mode_level") raceDoSetMode("level");
    else if (action === "mode_endless") raceDoSetMode("endless");
    else if (action === "leave") raceLeaveRoom();
  }
  function initRaceUI() {
    raceUI = null;
    try {
      if (typeof document === "undefined" || !document.body) return;
      if (typeof document.body.appendChild !== "function") return;
      var style = document.createElement("style");
      style.textContent = [
        ".pd-racebtn{position:fixed;right:22px;bottom:88px;z-index:45;display:none;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;border:4px solid #2b2340;background:linear-gradient(135deg,#9ee8c4,#8fd9ff);color:#2b2340;font:800 19px/1 Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;cursor:pointer;box-shadow:0 5px 0 #2b2340;touch-action:manipulation;animation:pdRaceBtnPulse 2.8s ease-in-out infinite}",
        ".pd-racebtn:active{transform:translateY(3px);box-shadow:0 2px 0 #2b2340}",
        "@keyframes pdRaceBtnPulse{0%,100%{box-shadow:0 5px 0 #2b2340}50%{box-shadow:0 7px 0 #2b2340,0 0 0 7px rgba(158,232,196,.28)}}",
        ".pd-race{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(43,32,64,.46);font-family:Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif}",
        ".pd-race[hidden]{display:none!important}",
        ".pd-racepanel{width:min(390px,94vw);max-height:92vh;overflow-y:auto;background:rgba(255,250,242,.98);border:5px solid #2b2340;border-radius:26px;box-shadow:0 10px 0 rgba(43,35,64,.25);padding:14px 16px 16px;color:#2b2340;animation:pdRaceIn .28s cubic-bezier(.2,.9,.25,1.08) both}",
        "@keyframes pdRaceIn{from{opacity:0;transform:translateY(22px) scale(.96)}to{opacity:1;transform:none}}",
        ".pd-rp-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}",
        ".pd-rp-title{font-weight:900;font-size:22px;letter-spacing:.2px}",
        ".pd-rp-input{font:800 15px system-ui,'Segoe UI',Tahoma,sans-serif;color:#2b2340;border:2.5px solid #2b2340;border-radius:12px;background:#fff;padding:9px 11px;box-sizing:border-box;width:100%}",
        ".pd-rp-name{margin-bottom:8px}",
        ".pd-rp-wide{width:100%;margin-bottom:8px}",
        ".pd-rp-joinrow{display:flex;gap:8px;margin-bottom:8px;align-items:stretch}",
        ".pd-rp-joinrow .pd-rp-input{flex:1;min-width:0}",
        ".pd-rp-joinrow .pd-btn{flex:none;padding:9px 16px}",
        ".pd-rp-codeinput{text-transform:uppercase;letter-spacing:3px}",
        ".pd-rp-codebox{display:flex;align-items:center;justify-content:center;gap:12px;padding:8px 12px;border:3px solid #2b2340;border-radius:16px;background:#fff7ea;margin:2px 0 10px}",
        ".pd-rp-codebox strong{font:900 34px/1 ui-monospace,Consolas,monospace;letter-spacing:7px;color:#2b2340}",
        ".pd-rp-copy{flex:none;padding:6px 10px!important;font-size:16px!important;line-height:1!important;box-shadow:0 2px 0 #2b2340!important}",
        ".pd-rp-xbtn{padding:4px 11px!important;font-size:16px!important;line-height:1.1!important}",
        ".pd-rp-error{margin:8px 0;padding:8px 10px;border:2.5px solid #2b2340;border-radius:12px;background:#ffe1e7;color:#8e1f3c;font-weight:800;font-size:13px}",
        ".pd-rp-notice{margin:6px 0;padding:6px 10px;border:2.5px solid #2b2340;border-radius:12px;background:#dff7ea;color:#1c5f43;font-weight:800;font-size:13px;text-align:center}",
        ".pd-rp-course{margin-bottom:10px}",
        ".pd-rp-modes{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 8px}",
        ".pd-rp-modes .pd-btn{margin:0;padding:8px 6px;font-size:14px;min-height:40px}",
        ".pd-rp-modebtn{background:#fff7ea!important}",
        ".pd-rp-modebtn.is-on{background:#ffe08a!important}",
        ".pd-rp-course-text{font-weight:900;font-size:17px;text-align:center;margin:2px 0 10px;color:#2b2340}",
        ".pd-rp-players{display:flex;flex-direction:column;gap:2px;margin:2px 0 4px}",
        ".pd-rp-player{display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:11px;font-weight:800;font-size:15px;color:#2b2340}",
        ".pd-rp-player:nth-child(even){background:#fff7ea}",
        ".pd-rp-player.is-me{background:#fff1c9}",
        ".pd-rp-dot{width:11px;height:11px;border-radius:50%;border:2px solid #2b2340;flex:none}",
        ".pd-rp-pname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".pd-rp-crown{font-size:14px;line-height:1}",
        ".pd-rp-foot{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center}",
        ".pd-rp-foot .pd-btn{flex:1;min-width:80px}",
        ".pd-rp-waitline{font-size:14px;font-weight:800;color:#5a4a72;text-align:center;margin:4px 0 8px}",
        ".pd-rp-results{display:flex;flex-direction:column;gap:2px;margin:2px 0 6px}",
        ".pd-rp-resultrow{display:flex;align-items:center;gap:8px;padding:8px 7px;border-radius:11px;font-weight:800;font-size:15px}",
        ".pd-rp-resultrow:nth-child(even){background:#fff7ea}",
        ".pd-rp-resultrow.is-me{background:#fff1c9}",
        ".pd-rp-medal{font-size:18px;min-width:26px;text-align:center}",
        ".pd-rp-rtime{font:900 15px ui-monospace,Consolas,monospace;white-space:nowrap}",
        ".pd-rp-empty{font-size:14px;font-weight:800;color:#8a7f92;padding:8px 0;text-align:center}",
        ".pd-countdown{position:fixed;inset:0;z-index:70;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;background:radial-gradient(circle at center,rgba(43,32,64,.34),rgba(43,32,64,.12))}",
        ".pd-countdown[hidden]{display:none!important}",
        ".pd-cd-num{font-weight:900;font-size:min(30vw,230px);line-height:1;color:#ffe08a;-webkit-text-stroke:12px #2b2340;paint-order:stroke fill;text-shadow:0 10px 0 rgba(43,35,64,.35)}",
        ".pd-cd-num.pd-cd-pop{animation:pdCdPop .55s cubic-bezier(.2,1.5,.4,1) both}",
        ".pd-cd-sub{display:none}",
        "@keyframes pdCdPop{0%{transform:scale(.45);opacity:.2}60%{transform:scale(1.12);opacity:1}100%{transform:scale(1);opacity:1}}",
        "@media (max-width:760px){.pd-racebtn{right:12px;bottom:66px;font-size:16px;padding:10px 16px}.pd-rp-title{font-size:20px}.pd-racepanel{padding:12px 12px 14px}}",
        ".pd-racepanel{width:min(356px,94vw);padding:12px 14px 14px}",
        ".pd-rp-head{margin-bottom:8px}",
        ".pd-rp-title{font-size:20px}",
        ".pd-rp-name{margin-bottom:8px;padding:7px 10px!important;font-size:14px!important;background:#fff7ea!important}",
        ".pd-rp-botbtn{width:100%;margin:0 0 8px;min-height:58px;font-size:21px!important;font-weight:900!important;background:linear-gradient(135deg,#ffe08a,#ffb07a)!important;box-shadow:0 5px 0 #2b2340!important}",
        ".pd-rp-online-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}",
        ".pd-rp-online-row .pd-btn{width:100%;margin:0;min-height:44px;font-size:15px}",
        ".pd-rp-quick{background:#c9f1ff!important}",
        ".pd-rp-create{background:#ffe1ef!important}",
        ".pd-rp-joinrow{margin-bottom:0}",
        ".pd-rp-codebox{margin:0 0 10px}",
        ".pd-rp-foot{gap:7px}",
        ".pd-rp-foot .pd-btn{min-width:0;padding:10px 10px;font-size:14px}",
        ".pd-rp-startbtn{flex:1.7!important;background:linear-gradient(135deg,#ffe08a,#ffb07a)!important;font-weight:900!important;box-shadow:0 4px 0 #2b2340!important}",
        ".pd-rp-addbot{background:#d9ccff!important}",
        ".pd-rp-leavebtn{background:#fff7ea!important}",
        ".pd-rp-botmark{font-size:15px;line-height:1}",
        ".pd-btn:focus-visible,.pd-iconbtn:focus-visible,.pd-rp-input:focus-visible,.pd-racebtn:focus-visible{outline:3px solid #8f5bff;outline-offset:2px}",
        "@media (prefers-reduced-motion:reduce){.pd-racebtn{animation:none}.pd-racepanel{animation:none}}",
      ].join("\n");
      (document.head || document.documentElement).appendChild(style);
      var fab = document.createElement("button");
      fab.type = "button";
      fab.className = "pd-racebtn";
      fab.textContent = T("raceButton");
      document.body.appendChild(fab);
      var root = document.createElement("div");
      root.id = "pd-race";
      root.className = "pd-race";
      root.hidden = true;
      var panel = document.createElement("div");
      panel.className = "pd-racepanel";
      root.appendChild(panel);
      document.body.appendChild(root);
      var cd = document.createElement("div");
      cd.className = "pd-countdown";
      cd.hidden = true;
      var numEl = document.createElement("div");
      numEl.className = "pd-cd-num";
      var subEl = document.createElement("div");
      subEl.className = "pd-cd-sub";
      cd.appendChild(numEl);
      cd.appendChild(subEl);
      document.body.appendChild(cd);
      raceNet.name = heroDisplayName();
      raceNet.heroNameSeen = raceNet.name;
      raceUI = {
        fab: fab,
        root: root,
        panel: panel,
        countdown: cd,
        cdNum: numEl,
        cdSub: subEl,
      };
      fab.addEventListener("click", function () {
        openRaceMenu();
      });
      panel.addEventListener("click", function (e) {
        var t = e.target;
        while (
          t &&
          t !== panel &&
          !(t.getAttribute && t.getAttribute("data-race-action"))
        ) {
          t = t.parentNode;
        }
        if (t && t !== panel && t.getAttribute) {
          racePanelAction(t.getAttribute("data-race-action"));
        }
      });
      panel.addEventListener("input", function (e) {
        var t = e.target;
        if (!t || !t.id) return;
        if (t.id === "pd-race-name")
          raceNet.name = String(t.value || "").slice(0, 16);
        else if (t.id === "pd-race-code")
          raceNet.code = String(t.value || "").toUpperCase();
      });
      panel.addEventListener("change", function (e) {
        var t = e.target;
        if (t && t.id === "pd-race-level") {
          raceSend({ type: "set_level", level: parseInt(t.value, 10) || 0 });
        }
      });
      panel.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && e.target && e.target.id === "pd-race-code") {
          e.preventDefault();
          e.stopPropagation();
          raceDoJoin();
        }
      });
      refreshRaceUI();
      syncRaceChrome();
    } catch (e) {
      raceUI = null;
    }
  }

  function initTouchUI() {
    deviceUI = null;
    try {
      if (typeof document === "undefined" || !document.body) return;
      var style = document.createElement("style");
      style.textContent = [
        ".pd-panel,.pd-racepanel{box-sizing:border-box}",
        ".pd-touchctl{position:fixed;right:14px;bottom:14px;z-index:46;display:none;gap:8px;align-items:center}",
        ".pd-abilityctl{position:fixed;left:12px;top:50%;bottom:auto;transform:translateY(-50%);z-index:46;display:none;flex-direction:column;gap:10px;align-items:center}",
        ".dev-phone .pd-abilityctl{left:8px;top:50%;bottom:auto;gap:8px}",
        ".pd-touchbtn{width:48px;height:48px;border-radius:50%;border:3px solid #2b2340;background:rgba(255,250,242,.94);color:#2b2340;font:800 20px/1 Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;box-shadow:0 3px 0 #2b2340;cursor:pointer;touch-action:manipulation;display:flex;align-items:center;justify-content:center;padding:0}",
        ".pd-touchbtn:active{transform:translateY(2px);box-shadow:0 1px 0 #2b2340}",
        ".pd-dashbtn{position:relative;background:#fffaf2;opacity:1;width:68px;height:68px;font-size:32px}",
        ".pd-dashbtn::before{content:'';position:absolute;inset:-6px;border-radius:50%;z-index:-1;background:conic-gradient(#38c6f4 calc(var(--dash-fill,1) * 1turn),rgba(43,35,64,.22) 0)}",
        ".pd-dashbtn:disabled{opacity:1;color:rgba(43,35,64,.35);box-shadow:none}",
        ".pd-grenbtn{position:relative;background:#fffaf2;width:54px;height:54px;font-size:26px}",
        ".pd-grenbtn::before{content:'';position:absolute;inset:-5px;border-radius:50%;z-index:-1;background:conic-gradient(#ffd66b calc(var(--gren-fill,1) * 1turn),rgba(43,35,64,.22) 0)}",
        ".pd-grenbtn:disabled{color:rgba(43,35,64,.35);box-shadow:none}",
        ".pd-slidebtn{background:#fffaf2;font-size:22px}",
        ".pd-slidebtn.is-on{background:#9fe8ff}",
        ".pd-dashbtn.is-hint{animation:pdDashHint .7s ease-in-out infinite alternate}",
        "@keyframes pdDashHint{from{box-shadow:0 3px 0 #2b2340}to{box-shadow:0 3px 0 #2b2340,0 0 0 7px rgba(56,198,244,.5);transform:scale(1.14)}}",
        ".pd-bigdash{position:fixed;left:22px;top:50%;transform:translateY(-50%);z-index:47;display:none;width:124px;height:124px;border-radius:50%;border:6px solid #2b2340;background:radial-gradient(circle at 34% 28%,#ffffff 0%,#c9f1ff 42%,#7ad9f7 100%);color:#2b2340;align-items:center;justify-content:center;padding:0;cursor:pointer;touch-action:manipulation;box-shadow:0 8px 0 #2b2340,0 0 0 10px rgba(159,232,255,.5);animation:pdBigDash .62s ease-in-out infinite alternate}",
        ".pd-bigdash svg{width:62%;height:62%;display:block;pointer-events:none}",
        ".pd-bigdash:active{box-shadow:0 4px 0 #2b2340,0 0 0 10px rgba(159,232,255,.5)}",
        "@keyframes pdBigDash{from{box-shadow:0 8px 0 #2b2340,0 0 0 6px rgba(159,232,255,.45);transform:translateY(-50%) scale(1)}to{box-shadow:0 8px 0 #2b2340,0 0 0 18px rgba(159,232,255,.3),0 0 0 32px rgba(159,232,255,.12);transform:translateY(-50%) scale(1.07)}}",
        ".dev-phone .pd-bigdash{left:12px;width:104px;height:104px;border-width:5px}",
        "@media (prefers-reduced-motion:reduce){.pd-bigdash{animation:none}}",
        ".dev-phone .pd-fab{right:12px;bottom:12px;font-size:15px;padding:10px 15px}",
        ".dev-phone .pd-racebtn{right:12px;bottom:62px;font-size:15px;padding:10px 15px}",
        ".dev-phone .pd-lang{right:10px;top:10px}",
        ".dev-phone .pd-lang .pd-langbtn{font-size:13px;padding:8px 12px;min-width:0}",
        ".dev-phone .pd-langbtn{font-size:11px;padding:5px 8px}",
        ".dev-phone .pd-panel{font-size:13px}",
        ".dev-tablet .pd-fab,.dev-tablet .pd-racebtn{font-size:21px;padding:14px 22px}",
        ".dev-tablet .pd-racebtn{bottom:94px}",
        ".dev-tablet .pd-lang{right:20px;top:20px}",
        ".dev-tablet .pd-lang .pd-langbtn{font-size:17px;padding:11px 18px}",
        ".dev-tablet .pd-langbtn{font-size:15px;padding:8px 14px}",
        ".dev-phone.ar-portrait .pd-panel{top:auto;left:8px;right:8px;bottom:8px;width:auto;height:62vh;border-radius:22px}",
        ".dev-phone.ar-landscape .pd-panel{top:6px;bottom:6px;left:auto;right:6px;width:min(420px,62vw);height:auto;border-radius:20px}",
        ".dev-phone.ar-portrait .pd-race{align-items:flex-end;padding:8px}",
        ".dev-phone.ar-portrait .pd-racepanel{width:100%;max-height:78vh;padding:12px 14px;border-radius:22px}",
        ".dev-phone.ar-landscape .pd-racepanel{width:min(420px,68vw);max-height:94vh;padding:10px 14px 12px}",
        ".dev-tablet.ar-portrait .pd-panel{width:min(440px,76vw)}",
        ".dev-tablet .pd-racepanel{width:min(460px,70vw)}",
        ".in-touch .pd-btn,.in-touch .pd-iconbtn,.in-touch .pd-chip,.in-touch .pd-langbtn,.in-touch .pd-tab,.in-touch .pd-touchbtn{min-height:42px;touch-action:manipulation}",
        ".in-touch .pd-rp-input,.in-touch .pd-row input[type=text],.in-touch .pd-row select,.in-touch .pd-row textarea{font-size:16px}",
        ".in-touch .pd-range input[type=range]{height:28px}",
        "@media (max-height:480px){.dev-phone .pd-rp-title{font-size:19px}.dev-phone .pd-rp-input{padding:7px 10px}.dev-phone .pd-btn{padding:7px 8px}.dev-phone .pd-rp-foot{margin-top:8px}.dev-phone .pd-rp-head{margin-bottom:6px}.dev-phone .pd-rp-name,.dev-phone .pd-rp-wide,.dev-phone .pd-rp-joinrow{margin-bottom:6px}}",
      ].join("\n");
      (document.head || document.documentElement).appendChild(style);
      var root = document.createElement("div");
      root.className = "pd-touchctl";
      root.style.display = "none";
      var pauseBtn = document.createElement("button");
      pauseBtn.type = "button";
      pauseBtn.className = "pd-touchbtn";
      pauseBtn.textContent = "\u23f8";
      var musicBtn = document.createElement("button");
      musicBtn.type = "button";
      musicBtn.className = "pd-touchbtn";
      musicBtn.textContent = "\ud83d\udd0a";
      var dashBtn = document.createElement("button");
      dashBtn.type = "button";
      dashBtn.className = "pd-touchbtn pd-dashbtn";
      dashBtn.textContent = "\u26a1";
      var fullscreenBtn = document.createElement("button");
      fullscreenBtn.type = "button";
      fullscreenBtn.className = "pd-touchbtn pd-fsbtn";
      fullscreenBtn.textContent = "\u26f6";
      var homeBtn = document.createElement("button");
      homeBtn.type = "button";
      homeBtn.className = "pd-touchbtn pd-homebtn";
      homeBtn.textContent = "\ud83c\udfe0";
      var slideBtn = document.createElement("button");
      slideBtn.type = "button";
      slideBtn.className = "pd-touchbtn pd-slidebtn";
      slideBtn.textContent = "\u2b07\ufe0f";
      var grenBtn = document.createElement("button");
      grenBtn.type = "button";
      grenBtn.className = "pd-touchbtn pd-grenbtn";
      grenBtn.textContent = "\ud83d\udca3";
      // Ability buttons (slide, grenade, dash) sit on the LEFT under the left
      // thumb; utility buttons (pause, music, home) stay on the right.
      var abilityRoot = document.createElement("div");
      abilityRoot.className = "pd-abilityctl";
      abilityRoot.style.display = "none";
      abilityRoot.appendChild(slideBtn);
      abilityRoot.appendChild(grenBtn);
      abilityRoot.appendChild(dashBtn);
      root.appendChild(pauseBtn);
      root.appendChild(musicBtn);
      root.appendChild(fullscreenBtn);
      root.appendChild(homeBtn);
      document.body.appendChild(abilityRoot);
      document.body.appendChild(root);
      // Big obvious dash button shown on the right during the tutorial's
      // dash beat (works by tap or click for any input type).
      var bigDash = document.createElement("button");
      bigDash.type = "button";
      bigDash.className = "pd-bigdash";
      bigDash.setAttribute("aria-label", T("dashAria"));
      bigDash.innerHTML =
        '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M27.5 3.5 L10.5 27.5 H21.5 L18.5 44.5 L38.5 19.5 H26.5 Z" fill="#2b2340" stroke="#2b2340" stroke-width="2.5" stroke-linejoin="round"/></svg>';
      bigDash.addEventListener("click", function () {
        tryDash();
        syncTouchControls();
      });
      document.body.appendChild(bigDash);
      pauseBtn.addEventListener("click", function () {
        if (phase === "playing" && !raceActive) paused = !paused;
        syncTouchControls();
      });
      musicBtn.addEventListener("click", function () {
        ensureAudio();
        muted = !muted;
        syncTouchControls();
      });
      dashBtn.addEventListener("click", function () {
        tryDash();
        syncTouchControls();
      });
      homeBtn.addEventListener("click", function () {
        goToTitle();
      });
      fullscreenBtn.addEventListener("click", function () {
        toggleGameFullscreen();
      });
      slideBtn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        try {
          if (slideBtn.setPointerCapture)
            slideBtn.setPointerCapture(e.pointerId);
        } catch (err) {
          /* ignore */
        }
        slideInput = true;
        syncTouchControls();
      });
      var endSlide = function () {
        slideInput = false;
        syncTouchControls();
      };
      slideBtn.addEventListener("pointerup", endSlide);
      slideBtn.addEventListener("pointercancel", endSlide);
      slideBtn.addEventListener("lostpointercapture", endSlide);
      slideBtn.addEventListener("click", function (e) {
        e.preventDefault();
      });
      grenBtn.addEventListener("click", function () {
        tryGrenade();
        syncTouchControls();
      });
      deviceUI = {
        root: root,
        abilityRoot: abilityRoot,
        pause: pauseBtn,
        music: musicBtn,
        fullscreen: fullscreenBtn,
        dash: dashBtn,
        home: homeBtn,
        bigDash: bigDash,
        slide: slideBtn,
        grenade: grenBtn,
      };
      syncTouchControls();
    } catch (e) {
      deviceUI = null;
    }
  }
  function isGameFullscreen() {
    try {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    } catch (e) {
      return false;
    }
  }
  function requestGameFullscreen() {
    try {
      if (isGameFullscreen()) return;
      var el = document.documentElement || document.body;
      if (!el) return;
      var fn = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!fn) return;
      var p = fn.call(el);
      if (p && p.catch) p.catch(function () {});
      // On touch devices lock landscape while fullscreen when supported.
      try {
        if (
          inputState.touch &&
          typeof screen !== "undefined" &&
          screen.orientation &&
          screen.orientation.lock
        ) {
          var q = screen.orientation.lock("landscape");
          if (q && q.catch) q.catch(function () {});
        }
      } catch (e) {
        /* ignore */
      }
    } catch (e) {
      /* ignore */
    }
  }
  function exitGameFullscreen() {
    try {
      var ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex && isGameFullscreen()) {
        var p = ex.call(document);
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {
      /* ignore */
    }
  }
  function toggleGameFullscreen() {
    if (isGameFullscreen()) exitGameFullscreen();
    else requestGameFullscreen();
    refreshFullscreenUI();
  }
  function refreshFullscreenUI() {
    var fsOn = isGameFullscreen();
    if (titleUI && titleUI.modesFs) {
      var txt = (fsOn ? "\u2922 " : "\u26f6 ") + T(fsOn ? "exitFullscreen" : "fullscreen");
      if (titleUI.modesFs.textContent !== txt) titleUI.modesFs.textContent = txt;
      titleUI.modesFs.setAttribute("aria-label", T(fsOn ? "exitFullscreen" : "fullscreen"));
    }
    if (deviceUI && deviceUI.fullscreen) {
      var ico = fsOn ? "\u2922" : "\u26f6";
      if (deviceUI.fullscreen.textContent !== ico)
        deviceUI.fullscreen.textContent = ico;
      deviceUI.fullscreen.setAttribute(
        "aria-label",
        T(fsOn ? "exitFullscreen" : "fullscreen"),
      );
    }
  }
  function syncTouchControls() {
    if (!deviceUI) return;
    var show =
      inputState.touch &&
      phase === "playing" &&
      !designOpen &&
      !racePanelOpen &&
      finishFxTimer <= 0 &&
      !(raceNet.pending && !raceNet.startFired);
    // Tutorial dash beat: a big obvious dash button replaces the ability
    // column so the two never stack on top of each other.
    var bigShow =
      tutorialActive &&
      phase === "playing" &&
      !paused &&
      tutorialStep === 3 &&
      finishFxTimer <= 0 &&
      !designOpen &&
      !racePanelOpen;
    var disp = show ? "flex" : "none";
    if (deviceUI.root.style.display !== disp)
      deviceUI.root.style.display = disp;
    var abilityDisp = show && !bigShow ? "flex" : "none";
    if (
      deviceUI.abilityRoot &&
      deviceUI.abilityRoot.style.display !== abilityDisp
    )
      deviceUI.abilityRoot.style.display = abilityDisp;
    // Races cannot be paused, so the pause button is hidden there while the
    // movement buttons (slide, grenade, dash) stay available.
    var pauseDisp = raceActive ? "none" : "flex";
    if (deviceUI.pause.style.display !== pauseDisp)
      deviceUI.pause.style.display = pauseDisp;
    if (show) {
      var pt = paused ? "\u25b6" : "\u23f8";
      if (deviceUI.pause.textContent !== pt) deviceUI.pause.textContent = pt;
      var mt = muted ? "\ud83d\udd07" : "\ud83d\udd0a";
      if (deviceUI.music.textContent !== mt) deviceUI.music.textContent = mt;
      var fsOnNow = isGameFullscreen();
      var fsIco = fsOnNow ? "\u2922" : "\u26f6";
      if (deviceUI.fullscreen && deviceUI.fullscreen.textContent !== fsIco)
        deviceUI.fullscreen.textContent = fsIco;
      // Dash button: its ring fills as the next charge recharges, and the
      // button stays visible (dimmed) while it is charging.
      var dashReady = dashCharges > 0 && dashTimer <= 0;
      var fill =
        dashCharges >= dashMax
          ? 1
          : clamp(1 - dashRecharge / dashRechargeTime(), 0, 1);
      deviceUI.dash.style.setProperty("--dash-fill", String(fill));
      if (deviceUI.dash.disabled === dashReady)
        deviceUI.dash.disabled = !dashReady;
      // Tutorial dash beat: let the touch dash button pulse as a pointer.
      var dashHint = tutorialActive && tutorialStep === 3 && dashReady;
      if (deviceUI.dash.classList.contains("is-hint") !== dashHint)
        deviceUI.dash.classList.toggle("is-hint", dashHint);
      // Grenade button: ring fills while a charge recharges, disabled at zero.
      if (deviceUI.grenade) {
        var gReadyT = grenadeCharges > 0;
        var gFillT =
          grenadeCharges >= grenadeMax
            ? 1
            : clamp(1 - grenadeRecharge / grenadeRechargeTime(), 0, 1);
        deviceUI.grenade.style.setProperty("--gren-fill", String(gFillT));
        if (deviceUI.grenade.disabled === gReadyT)
          deviceUI.grenade.disabled = !gReadyT;
      }
      if (
        deviceUI.slide &&
        deviceUI.slide.classList.contains("is-on") !== slideInput
      )
        deviceUI.slide.classList.toggle("is-on", slideInput);
    }
    // Big dash button: for every input type (tap it, click it, or the key).
    var bigDisp = bigShow ? "flex" : "none";
    if (deviceUI.bigDash.style.display !== bigDisp)
      deviceUI.bigDash.style.display = bigDisp;
    deviceUI.pause.setAttribute("aria-label", T("pauseAria"));
    deviceUI.music.setAttribute("aria-label", T("musicAria"));
    deviceUI.dash.setAttribute("aria-label", T("dashAria"));
    deviceUI.home.setAttribute("aria-label", T("menuAria"));
    if (deviceUI.grenade)
      deviceUI.grenade.setAttribute("aria-label", T("grenadeAria"));
    if (deviceUI.slide)
      deviceUI.slide.setAttribute("aria-label", T("slideAria"));
  }

  /* Title chrome: a three-button dock (Modes, Customize, Scores) and the
   * Modes card holding Endless, Race, Tutorial, Creator and reset progress. */
  var titleUI = null;
  var resetArmedUntil = 0;
  var modesOpen = false;
  function openModes() {
    if (phase !== "title" || designOpen || racePanelOpen) return;
    modesOpen = true;
    if (titleUI && titleUI.modes) titleUI.modes.hidden = false;
    syncDesignChrome();
  }
  function closeModes() {
    if (!modesOpen) return;
    modesOpen = false;
    if (titleUI && titleUI.modes) titleUI.modes.hidden = true;
    syncDesignChrome();
  }
  function initTitleChrome() {
    titleUI = null;
    try {
      if (typeof document === "undefined" || !document.body) return;
      if (typeof document.body.appendChild !== "function") return;
      var style = document.createElement("style");
      style.textContent = [
        // Main menu chrome is kept minimal: one dock with three equal buttons
        // (Modes, Customize, Scores). The secondary play modes live together
        // in one Modes card (Endless, Race, Tutorial, Creator) plus progress
        // reset. Language and identity live in Customize.
        ".pd-titlebar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:45;display:none;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:10px 12px;width:max-content;max-width:calc(100vw - 20px);box-sizing:border-box;border:4px solid #2b2340;border-radius:26px;background:rgba(255,250,242,.96);box-shadow:0 8px 0 rgba(43,35,64,.28)}",
        ".pd-titlebar .pd-tutbtn,.pd-titlebar .pd-fab{position:static!important;right:auto!important;left:auto!important;top:auto!important;bottom:auto!important;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 18px!important;border-radius:999px;border:3px solid #2b2340!important;background:#fff!important;color:#2b2340!important;font:800 16px/1 Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif!important;cursor:pointer;box-shadow:0 3px 0 #2b2340!important;touch-action:manipulation;animation:none!important;white-space:nowrap;transform:none;transition:transform .12s ease,box-shadow .12s ease,background .14s ease}",
        ".pd-titlebar .pd-tutbtn:hover,.pd-titlebar .pd-fab:hover{background:#fff1c9!important;transform:translateY(-2px);box-shadow:0 5px 0 #2b2340!important}",
        ".pd-titlebar .pd-tutbtn:active,.pd-titlebar .pd-fab:active{transform:translateY(1px);box-shadow:0 1px 0 #2b2340!important}",
        // Race now launches from the Modes card; its old floating button stays hidden.
        ".pd-racebtn{display:none!important}",
        // Modes card overlay.
        ".pd-modes{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(43,32,64,.46);font-family:Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif}",
        ".pd-modes[hidden]{display:none!important}",
        ".pd-modescard{width:min(430px,94vw);max-height:92vh;overflow-y:auto;background:rgba(255,250,242,.98);border:5px solid #2b2340;border-radius:26px;box-shadow:0 10px 0 rgba(43,35,64,.25);padding:14px 16px 16px;color:#2b2340;animation:pdModesIn .24s cubic-bezier(.2,.9,.25,1.08) both}",
        "@keyframes pdModesIn{from{opacity:0;transform:translateY(18px) scale(.97)}to{opacity:1;transform:none}}",
        ".pd-modesgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px}",
        ".pd-modetile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;padding:16px 10px 13px;border:3px solid #2b2340;border-radius:20px;background:#fff;color:#2b2340;font:800 17px/1.15 Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;cursor:pointer;box-shadow:0 4px 0 #2b2340;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease,background .14s ease}",
        ".pd-modetile:hover{background:#fff1c9;transform:translateY(-2px);box-shadow:0 6px 0 #2b2340}",
        ".pd-modetile:active{transform:translateY(1px);box-shadow:0 1px 0 #2b2340}",
        ".pd-modeico{font-size:32px;line-height:1;font-weight:400}",
        ".pd-modename{text-align:center}",
        ".pd-modesfoot{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:12px}",
        ".pd-modesbuild{font:700 11px/1 Fredoka,Vazirmatn,system-ui,sans-serif;color:rgba(43,35,64,.55);letter-spacing:.3px}",
        ".pd-resetbtn{padding:7px 12px;border-radius:999px;border:2.5px solid rgba(43,35,64,.75);background:rgba(255,250,242,.9);color:#2b2340;font:800 12px/1 Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;cursor:pointer;box-shadow:0 2px 0 rgba(43,35,64,.55);touch-action:manipulation}",
        ".pd-resetbtn.is-armed{background:#ffd6dc;border-color:#a3223f;color:#8e1f3c}",
        ".pd-resetbtn[hidden]{display:none!important}",
        ".pd-tutbtn:focus-visible,.pd-fab:focus-visible,.pd-modetile:focus-visible,.pd-iconbtn:focus-visible,.pd-resetbtn:focus-visible{outline:3px solid #8f5bff;outline-offset:2px}",
        "@media (max-width:760px){.pd-titlebar{bottom:10px;gap:6px;padding:8px 10px;border-radius:22px}.pd-titlebar .pd-tutbtn,.pd-titlebar .pd-fab{font-size:14px!important;padding:8px 13px!important}}",
        ".dev-phone .pd-titlebar .pd-tutbtn,.dev-phone .pd-titlebar .pd-fab{font-size:13px!important;padding:7px 11px!important}",
        ".dev-tablet .pd-titlebar .pd-tutbtn,.dev-tablet .pd-titlebar .pd-fab{font-size:18px!important;padding:12px 20px!important}",
        "@media (max-height:520px){.pd-titlebar{bottom:8px;gap:4px;padding:6px 8px;border-radius:20px;border-width:3px}.pd-titlebar .pd-tutbtn,.pd-titlebar .pd-fab{font-size:13px!important;padding:6px 11px!important}}",
      ].join("\n");
      (document.head || document.documentElement).appendChild(style);
      var bar = document.createElement("div");
      bar.className = "pd-titlebar";
      var modesBtn = document.createElement("button");
      modesBtn.type = "button";
      modesBtn.className = "pd-tutbtn pd-modesbtn";
      modesBtn.addEventListener("click", function () {
        ensureAudio();
        openModes();
      });
      var scoresBtn = document.createElement("button");
      scoresBtn.type = "button";
      scoresBtn.className = "pd-tutbtn pd-scorebtn";
      scoresBtn.addEventListener("click", function () {
        ensureAudio();
        openScoresBoard();
      });
      // Detached buttons kept only so refreshTitleChrome's text updates stay
      // harmless; the visible entry points are the Modes card and Customize.
      var endlessBtn = document.createElement("button");
      var tut = document.createElement("button");
      var creatorBtn = document.createElement("button");
      var reset = document.createElement("button");
      reset.type = "button";
      reset.className = "pd-resetbtn";
      reset.addEventListener("click", function () {
        if (resetArmedUntil > Date.now()) {
          resetArmedUntil = 0;
          resetProgress();
          sfx.sushi();
          refreshTitleChrome(true);
          return;
        }
        resetArmedUntil = Date.now() + 3500;
        refreshTitleChrome(true);
      });
      scoresBtn.title = T("endlessScores") + " (B)";
      // Three-button dock: Modes, Customize (the design module's button),
      // Scores. Customize keeps its own show/hide logic.
      bar.appendChild(modesBtn);
      if (designUI && designUI.fab) bar.appendChild(designUI.fab);
      bar.appendChild(scoresBtn);
      // Modes card: the one place for every secondary play mode.
      var modesRoot = document.createElement("div");
      modesRoot.id = "pd-modes";
      modesRoot.className = "pd-modes";
      modesRoot.hidden = true;
      var modesCard = document.createElement("div");
      modesCard.className = "pd-modescard";
      modesCard.setAttribute("role", "dialog");
      modesCard.setAttribute("aria-modal", "true");
      modesCard.innerHTML =
        '<div class="pd-rp-head"><div class="pd-rp-title" data-modes-title></div><button type="button" class="pd-iconbtn" data-modes-close></button></div>' +
        '<div class="pd-modesgrid">' +
        '<button type="button" class="pd-modetile" data-mode="endless"><span class="pd-modeico">\u221e</span><span class="pd-modename" data-mode-name></span></button>' +
        '<button type="button" class="pd-modetile" data-mode="race"><span class="pd-modeico">\ud83c\udfc1</span><span class="pd-modename" data-mode-name></span></button>' +
        '<button type="button" class="pd-modetile" data-mode="tutorial"><span class="pd-modeico">\u25b6</span><span class="pd-modename" data-mode-name></span></button>' +
        '<button type="button" class="pd-modetile" data-mode="creator"><span class="pd-modeico">\u270e</span><span class="pd-modename" data-mode-name></span></button>' +
        "</div>" +
        '<div class="pd-modesfoot"></div>';
      modesCard.querySelector(".pd-modesfoot").appendChild(reset);
      // Build stamp: lets anyone confirm which deployed build they are on.
      var modesFs = document.createElement("button");
      modesFs.type = "button";
      modesFs.className = "pd-resetbtn pd-modesfs";
      modesFs.addEventListener("click", function () {
        toggleGameFullscreen();
      });
      modesCard.querySelector(".pd-modesfoot").appendChild(modesFs);
      var buildTag = document.createElement("div");
      buildTag.className = "pd-modesbuild";
      buildTag.textContent = "Build " + BUILD_ID;
      modesCard.querySelector(".pd-modesfoot").appendChild(buildTag);
      modesRoot.appendChild(modesCard);
      var modesTitle = modesCard.querySelector("[data-modes-title]");
      var modesClose = modesCard.querySelector("[data-modes-close]");
      var modeTiles = modesCard.querySelectorAll("[data-mode]");
      for (var mti = 0; mti < modeTiles.length; mti++) {
        modeTiles[mti].addEventListener("click", function (e) {
          var m = e.currentTarget.getAttribute("data-mode");
          closeModes();
          ensureAudio();
          if (m === "endless") startEndless();
          else if (m === "race") openRaceMenu();
          else if (m === "tutorial") startTutorial();
          else if (m === "creator") openCreator();
        });
      }
      modesClose.addEventListener("click", function () {
        closeModes();
      });
      modesRoot.addEventListener("click", function (e) {
        if (e.target === modesRoot) closeModes();
      });
      document.addEventListener("keydown", function (e) {
        if (modesOpen && (e.key === "Escape" || e.key === "Esc")) {
          e.preventDefault();
          closeModes();
        }
      });
      document.body.appendChild(bar);
      document.body.appendChild(modesRoot);
      titleUI = {
        bar: bar,
        modesBtn: modesBtn,
        modes: modesRoot,
        modesTitle: modesTitle,
        modesClose: modesClose,
        modeTiles: modeTiles,
        endless: endlessBtn,
        tut: tut,
        scores: scoresBtn,
        creator: creatorBtn,
        reset: reset,
        modesFs: modesFs,
      };
      refreshTitleChrome(true);
    } catch (e) {
      titleUI = null;
    }
  }
  function refreshTitleChrome(force) {
    if (!titleUI) return;
    if (modesOpen && phase !== "title") {
      modesOpen = false;
      if (titleUI.modes) titleUI.modes.hidden = true;
    }
    var show = titleMenuVisible();
    var disp = show ? "flex" : "none";
    if (force || titleUI.bar.style.display !== disp)
      titleUI.bar.style.display = disp;
    var modesText = "\ud83c\udfae " + T("modes");
    if (
      titleUI.modesBtn &&
      (force || titleUI.modesBtn.textContent !== modesText)
    )
      titleUI.modesBtn.textContent = modesText;
    if (titleUI.modesTitle) {
      var mTitle = "\ud83c\udfae " + T("modes");
      if (force || titleUI.modesTitle.textContent !== mTitle)
        titleUI.modesTitle.textContent = mTitle;
    }
    if (titleUI.modesClose) {
      var mClose = T("done");
      if (force || titleUI.modesClose.textContent !== mClose)
        titleUI.modesClose.textContent = mClose;
    }
    if (titleUI.modeTiles) {
      var modeLabels = {
        endless: T("endless"),
        race: T("raceTitle"),
        tutorial: T("tutorial"),
        creator: T("creator"),
      };
      for (var mti = 0; mti < titleUI.modeTiles.length; mti++) {
        var tile = titleUI.modeTiles[mti];
        var nameEl = tile.querySelector("[data-mode-name]");
        var mName = modeLabels[tile.getAttribute("data-mode")] || "";
        if (nameEl && (force || nameEl.textContent !== mName))
          nameEl.textContent = mName;
      }
    }
    var creatorText = "\u270e " + T("creator");
    if (
      titleUI.creator &&
      (force || titleUI.creator.textContent !== creatorText)
    )
      titleUI.creator.textContent = creatorText;
    var endlessText = "\u221e " + T("endless");
    if (force || titleUI.endless.textContent !== endlessText)
      titleUI.endless.textContent = endlessText;
    var scoresText = "\u2605 " + T("endlessScores");
    if (force || titleUI.scores.textContent !== scoresText)
      titleUI.scores.textContent = scoresText;
    var tutText = "\u25b6 " + T("tutorial");
    if (force || titleUI.tut.textContent !== tutText)
      titleUI.tut.textContent = tutText;
    var hasProgress = cleared > 0 || tutorialDone || endlessTop.length > 0;
    refreshFullscreenUI();
    var armed = resetArmedUntil > Date.now();
    if (
      armed === false &&
      resetArmedUntil !== 0 &&
      resetArmedUntil < Date.now()
    )
      resetArmedUntil = 0;
    if (force || titleUI.reset.hidden === hasProgress)
      titleUI.reset.hidden = !hasProgress;
    var resetText = armed ? T("resetArmed") : T("resetProgress");
    if (force || titleUI.reset.textContent !== resetText)
      titleUI.reset.textContent = resetText;
    if (force || titleUI.reset.classList.contains("is-armed") !== armed)
      titleUI.reset.classList.toggle("is-armed", armed);
  }

  // Step render quality down when fps stays below 42, and back up when it is
  // comfortably high (56+) for a while. Hysteresis prevents flapping.
  function adjustQuality() {
    if (fps <= 0) return;
    if (fps < 42) {
      slowWindows++;
      fastWindows = 0;
      if (slowWindows >= 2) {
        slowWindows = 0;
        if (renderQ > 0.66) {
          renderQ = renderQ > 0.8 ? 0.8 : 0.65;
          lowFx = true;
          applyCanvasScale();
        } else if (!lowFx) {
          lowFx = true;
        }
      }
    } else if (fps >= 56) {
      fastWindows++;
      slowWindows = 0;
      if (fastWindows >= 8) {
        fastWindows = 0;
        if (renderQ < 1) {
          renderQ = renderQ < 0.75 ? 0.8 : 1;
          applyCanvasScale();
        } else if (lowFx && fps >= 58) {
          lowFx = false;
        }
      }
    } else {
      slowWindows = 0;
      fastWindows = 0;
    }
  }
  function applyCanvasScale() {
    baseDpr = Math.min(2, window.devicePixelRatio || 1);
    dpr = Math.max(0.6, baseDpr * renderQ);
    canvas.width = Math.round(lastCssW * dpr);
    canvas.height = Math.round(lastCssH * dpr);
    canvas.style.width = lastCssW + "px";
    canvas.style.height = lastCssH + "px";
  }
  window.__forceQuality = function (q, lf) {
    if (typeof q === "number") renderQ = clamp(q, 0.5, 1);
    if (typeof lf === "boolean") lowFx = lf;
    applyCanvasScale();
    return {
      renderQ: renderQ,
      lowFx: lowFx,
      w: canvas.width,
      h: canvas.height,
    };
  };

  /* 10. MAIN LOOP */
  function frame(now) {
    requestAnimationFrame(frame);
    pollGamepad();
    if (!lastTime) lastTime = now;
    var dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    fpsFrames++;
    fpsAccum += dt;
    if (fpsAccum >= 0.5) {
      fps = Math.round(fpsFrames / fpsAccum);
      fpsFrames = 0;
      fpsAccum = 0;
      adjustQuality();
    }
    var key = phase + (paused && phase === "playing" ? "-paused" : "");
    if (key !== overlayKey) {
      overlayKey = key;
      overlayEnter = 0;
    }
    overlayEnter = Math.min(4, overlayEnter + dt);
    if (!paused) {
      var udt = dt;
      if (slowmo > 0) {
        slowmo = Math.max(0, slowmo - dt);
        udt = dt * 0.42;
      }
      update(udt);
    }
    if (deviceUI) syncTouchControls();
    // Menu music: once audio exists (after the first tap or key), the title
    // screen and the race lobby play the menu track.
    if (
      phase === "title" &&
      audio &&
      !music.playing &&
      !designOpen &&
      !racePanelOpen
    ) {
      musicStart();
    }
    if (
      (raceActive || endlessRace) &&
      phase === "playing" &&
      !raceLocalFinished &&
      raceNet.open
    ) {
      var stateNow = Date.now();
      if (stateNow - raceNet.lastSend >= 50) {
        raceNet.lastSend = stateNow;
        raceSendState();
      }
    }
    updateHintToast(dt);
    if (!window.__headless) render();
  }

  /* 11. INTROSPECTION + HOST MESSAGES */
  function emitPhase() {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            source: "dsh-game-studio",
            type: "state",
            phase: phase,
            score: score,
          },
          "*",
        );
      }
    } catch (e) {
      /* ignore */
    }
  }

  var CHARACTERS = [
    "hero",
    "pickup",
    "fly",
    "pineapple",
    "block",
    "slice",
    "wand",
    "star",
    "die",
    "sax",
  ];
  function renderSlots(size) {
    size = size || 256;
    var out = {};
    CHARACTERS.forEach(function (key) {
      if (!SLOTS[key] || SLOTS[key].custom || loading[key]) return;
      var c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      var g = c.getContext("2d");
      g.translate(size / 2, size / 2);
      drawCharacter(g, key, size * 0.86);
      out[key] = c.toDataURL("image/png");
    });
    return out;
  }
  window.__renderSlots = renderSlots;
  var rendersPosted = false;
  function imageSettled() {
    if (rendersPosted) return;
    for (var key in loading) if (loading[key]) return;
    rendersPosted = true;
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            source: "dsh-game-studio",
            type: "renders",
            renders: renderSlots(256),
          },
          "*",
        );
      }
    } catch (e) {
      postError("character renders failed: " + ((e && e.message) || e));
    }
  }

  function round(v) {
    if (typeof v !== "number") return v;
    if (isNaN(v)) return 0;
    var r = Math.round(v * 100) / 100;
    return r === 0 ? 0 : r;
  }

  window.__gameState = function () {
    var obs = [];
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      obs.push({
        x: round(o.x + o.w / 2),
        x0: round(o.x),
        w: round(o.w),
        y: round(o.y + o.h / 2),
        y0: round(o.y),
        h: round(o.h),
        type: o.type,
        pat: o.pat || "",
        kind: o.kind || "",
        gate: o.gate ? 1 : 0,
        hp: o.hp || 0,
        fuse: o.fuse === undefined ? -1 : o.fuse,
        dir: o.dir || 0,
        ceil: o.ceil ? 1 : 0,
        crumble: o.crumble ? 1 : 0,
        slideAmp: o.slideAmp || 0,
      });
    }
    var secNow = sectionFor(currentLevel(), currentProgress());
    return {
      phase: phase,
      hint: hintToast ? hintToast.key : "",
      gravityDir: gravityDir,
      slide: hero.slide,
      sliding: hero.sliding,
      swim: hero.swim,
      flight: hero.flight,
      bubble: bubble,
      buddy: { magnet: buddy.magnet, bomber: buddy.bomber },
      grenadeCharges: grenadeCharges,
      grenadeMax: grenadeMax,
      grenadesInAir: grenades.length,
      stats: {
        grenades: stats.grenades,
        wallsBlasted: stats.wallsBlasted,
        bombsBlasted: stats.bombsBlasted,
        enemiesBlasted: stats.enemiesBlasted,
        slideFrames: stats.slideFrames,
        swimFrames: stats.swimFrames,
        flightFrames: stats.flightFrames,
        flippedFrames: stats.flippedFrames,
        crumbles: stats.crumbles || 0,
        patterns: stats.patterns,
      },
      designOpen: designOpen,
      heroName: heroDisplayName(),
      customTitle: displayTitle(),
      worldTheme: cust.worldCustom ? "custom" : "level",
      customFlyNames: flyNames(),
      level: phase === "title" ? pickedLevel + 1 : levelIdx + 1,
      format: activeFormat().id,
      lang: curLang(),
      levelName: levelNameOf(currentLevel()),
      cleared: cleared,
      section: secNow.index + 1,
      sectionName: sectionNameOf(secNow.section),
      stars: levelStarsCollected,
      bestStars: bestStars[levelIdx] || 0,
      lastHazard: lastHazard,
      time: round(time),
      score: round(score),
      hearts: round(hearts),
      maxHearts: round(maxHearts),
      shield: round(shield),
      guardian: guardian.active,
      dashCharges: dashCharges,
      dashTimer: round(dashTimer * 100) / 100,
      dashRecharge: round(dashRecharge * 100) / 100,
      knockback: round(knockbackLeft),
      dist: round(dist),
      flyNames: trailFlies.map(function (f) {
        return f.name || "";
      }),
      hero: { x: round(hero.x), y: round(hero.y) },
      pickups: pickups.map(function (p) {
        return { x: round(p.x), y: round(p.y), kind: p.kind };
      }),
      enemies: obs,
      flyFriends: trailFlies.length,
      heroVy: round(hero.vy),
      grounded: hero.grounded,
      jumpsUsed: hero.jumpsUsed,
      world: { w: round(world.w), h: round(world.h) },
      build: BUILD_ID,
      fps: round(fps),
      lowFx: lowFx,
      renderQ: round(renderQ * 100) / 100,
      flash: round(flash * 100) / 100,
      hurtFx: round(hurtFx * 100) / 100,
      timerUrgent: hudTimerUrgent,
      painSfx: painSfxCount,
      hitFx: hitFxSeq,
      lastHitKind: lastHitKind,
      music: { playing: music.playing, muted: muted, step: music.step },
      finishFx: { active: finishFxTimer > 0, timer: round(finishFxTimer) },
      gate: {
        shown: gateShown,
        remaining: round(gateRemaining),
        x: round(finishGateX()),
      },
      tutorial: {
        active: tutorialActive,
        done: tutorialDone,
        complete: tutorialComplete,
        step: tutorialStep,
        steps: tutorialDoneFlags.slice(),
        dist: round(dist),
        offer: titleOffersTutorial(),
      },
      race: {
        active: raceActive,
        track: round(raceTrack),
        progress: round(currentProgress()),
        finished: raceLocalFinished,
        finishTime: round(raceFinishTime),
        stun: round(raceStun),
        panelOpen: racePanelOpen,
        view: racePanelView,
      },
      elapsed: round(elapsed),
      endless: endlessActive
        ? {
            active: true,
            tier: endless ? endless.tier : 0,
            grants: endless ? endless.grants : 0,
            upgrades: endless ? cloneEndlessUpgrades(endless.upgrades) : {},
            dashMax: dashMax,
            speed: round(speed),
            difficulty: round(endlessDifficulty()),
            best: endlessTop.length ? endlessTop[0].score : 0,
            top: endlessTop.length,
            last: endlessLast ? cloneEndlessRun(endlessLast) : null,
            globalStatus: globalStatus,
            globalTotal: endlessTotal,
          }
        : null,
      scoresOpen: scoresOpen,
      endlessTop: endlessTop.slice(),
      globalTop: globalTop.slice(),
      boardRows: endlessBoardRows(0),
      globalStatus: globalStatus,
      globalTotal: endlessTotal,
    };
  };
  function cloneEndlessUpgrades(u) {
    return {
      dash: u.dash || 0,
      charge: u.charge || 0,
      shield: u.shield || 0,
      heart: u.heart || 0,
      bounce: u.bounce || 0,
      glide: u.glide || 0,
      magnet: u.magnet || 0,
      grenade: u.grenade || 0,
    };
  }
  function cloneEndlessRun(r) {
    return {
      name: r.name || "",
      score: r.score,
      m: r.m,
      t: r.t,
      tier: r.tier,
      best: !!r.best,
      rank: r.rank || 0,
    };
  }

  window.__customState = function () {
    return cloneCustom(cust);
  };
  window.__setCustom = function (patch) {
    setCustomPatch(patch);
  };
  window.__savedCharacters = {
    list: function () {
      var out = [];
      for (var i = 0; i < savedChars.length; i++) {
        out.push({
          name: savedChars[i].name,
          look: snapshotCharacter(savedChars[i].look),
        });
      }
      return out;
    },
    save: function (name) {
      return saveCharacterAs(name);
    },
    load: function (i) {
      return loadCharacterAt(i);
    },
    remove: function (i) {
      return deleteCharacterAt(i);
    },
    species: function (key) {
      applySpecies(key);
      return cloneCustom(cust);
    },
    reload: function () {
      loadSavedChars();
      return savedChars.length;
    },
  };
  window.__setLanguage = function (lang) {
    setLanguage(lang);
  };
  window.__openDesign = function () {
    openDesign();
  };
  window.__closeDesign = function () {
    closeDesign();
  };
  window.__startTutorial = function () {
    startTutorial();
  };
  window.__startEndless = function () {
    startEndless();
  };
  window.__endlessOver = function () {
    if (phase === "playing" && endlessActive) endlessGameOver();
  };
  window.__resetProgress = function () {
    resetProgress();
    return { cleared: cleared, tutorialDone: tutorialDone };
  };
  window.__raceState = function () {
    return {
      active: raceActive,
      phase: phase,
      playerId: raceNet.playerId,
      room: raceNet.room,
      roster: raceNet.roster,
      snapshot: raceNet.snapshot,
      results: raceNet.results,
      pending: raceNet.pending,
      startFired: raceNet.startFired,
      panelOpen: racePanelOpen,
      view: racePanelView,
      error: raceNet.error,
      notice: raceNet.notice,
      ghosts: Object.keys(raceGhosts).length,
      stun: round(raceStun),
    };
  };
  window.__startRaceRun = function (level, seed) {
    startLevel(level, { race: true, seed: seed || 1 });
    return raceTrack;
  };
  window.__raceComms = {
    net: raceNet,
    handle: raceHandleMessage,
  };
  window.__deviceState = function () {
    var d = {};
    for (var k in device) d[k] = device[k];
    var inp = {};
    for (var ik in inputState) inp[ik] = inputState[ik];
    var classes = [];
    try {
      if (
        typeof document !== "undefined" &&
        document.documentElement &&
        document.documentElement.classList
      )
        classes = Array.prototype.slice.call(
          document.documentElement.classList,
        );
    } catch (e) {
      /* ignore */
    }
    return {
      device: d,
      inputs: inp,
      world: { w: world.w, h: world.h },
      css: {
        w: window.innerWidth || 0,
        h: window.innerHeight || 0,
      },
      classes: classes,
    };
  };

  // Test hook: force a solo knockback (used by tools/test-gate-jump.js).
  window.__knockback = function (px) {
    if (phase === "playing") startKnockback(px || KNOCKBACK_PX, "#ff5d6f");
  };
  // Test hook: set the level clock directly (used by tools/test-feel.js).
  window.__setTime = function (t) {
    time = Math.max(0, Number(t) || 0);
    hudTimerUrgent =
      !endlessActive && !tutorialActive && time > 0 && time <= 10;
    return time;
  };
  // Test hooks: a quiet arena where a test places exact layouts.
  window.__quiet = function () {
    nextChunkDist = Infinity;
    obstacles.length = 0;
    pickups.length = 0;
    props.length = 0;
    return true;
  };
  window.__placeLayout = function (layout, at, patName) {
    materializeLayout(layout, hero.x + (at || 600), patName || "test");
    return true;
  };
  window.__placePattern = function (name, at) {
    var pat = PATTERN_MAP[name];
    if (!pat) return -1;
    var layout = pat.build();
    materializeLayout(layout, hero.x + (at || 500), name);
    return layout.w || 0;
  };
  // Place the hero anywhere with a starting vertical speed (test hook).
  window.__placeHero = function (x, y, vy) {
    hero.x = x;
    hero.y = y;
    hero.vy = vy || 0;
    hero.grounded = false;
    hero.support = null;
    hero.coyote = 0;
    return true;
  };
  // Level creator hooks for tests.
  window.__editor = {
    open: openCreator,
    close: closeCreator,
    tool: function (id) {
      editor.tool = id;
    },
    place: function (col) {
      return editorPlace(col);
    },
    erase: function (col) {
      editorErase(col);
    },
    name: function (n) {
      editor.name = String(n || "").slice(0, 20);
    },
    save: editorSaveLevel,
    play: startCustomPlay,
    pieces: function () {
      return editor.pieces.slice();
    },
    saved: function () {
      return customLevels.slice();
    },
    state: function () {
      return {
        open: editorOpen,
        tool: editor.tool,
        pieces: editor.pieces.slice(),
        saved: customLevels.length,
      };
    },
  };

  // Playtest autopilot: called about 10 times a second. It times jumps, flips,
  // dashes, slides, strokes, wing flaps and grenades from the real game state
  // using the same functions a player uses. Players never trigger it.
  window.__autoplay = function () {
    if (phase !== "playing" || paused) return;
    if (dashTimer > 0) return;
    var gdir = gravityDir >= 0 ? 1 : -1;
    jumpHeld = false;
    var hw = R.heroHalfWidth;
    var hh = R.heroHalfHeight;
    var i, ob;
    // Depth above the frame's floor (0 on the floor or ceiling line, larger
    // higher up). Works the same in flipped gravity.
    function dep(y) {
      return gdir > 0 ? GY - y : y - CEIL_Y;
    }
    var reach = dashRangePx();

    // Grenades: blast the nearest wall or enemy ahead when it comes in range.
    if (!hero.swim && grenadeCharges > 0) {
      for (i = 0; i < obstacles.length; i++) {
        ob = obstacles[i];
        if (ob.type !== "wall" || ob.hp <= 0 || ob.dead) continue;
        if (ob.x + ob.w < hero.x) continue;
        var dxG = ob.x + ob.w * 0.5 - hero.x;
        if (dxG > 44 && dxG <= speed * 2.9) {
          tryGrenade();
          return;
        }
      }
    }
    // Fuse bombs: escape the blast with a dash (a knockback would leave the
    // hero inside the radius).
    if (dashCharges > 0) {
      for (i = 0; i < obstacles.length; i++) {
        ob = obstacles[i];
        if (ob.type !== "bomb" || ob.boom || ob.fuse < 0) continue;
        var futureX = ob.x - speed * ob.fuse;
        if (Math.abs(futureX - hero.x) < BOMB_BLAST * 1.25 + 50) {
          tryDash();
          return;
        }
      }
    }
    // Dash gates: only a dash crosses them. A ground dash starts from the
    // sweet spot before the lip; in the air, dash as soon as one dash still
    // reaches past the far lip.
    if (gdir > 0) {
      var gate = null;
      for (i = 0; i < obstacles.length; i++) {
        ob = obstacles[i];
        if (ob.type !== "pit" || !ob.gate) continue;
        if (ob.x + ob.w < hero.x - 8) continue;
        if (ob.x > hero.x + reach + 80) continue;
        gate = ob;
        break;
      }
      if (gate && dashCharges > 0) {
        var farLip = gate.x + gate.w + 20 - hero.x;
        if (!hero.grounded) {
          if (farLip <= reach - 4) {
            tryDash();
            return;
          }
        } else if (farLip <= reach && gate.x - hero.x >= -8) {
          tryDash();
          return;
        }
      }
    }
    // Swimming: tap to stay near the surface, above the floor hazards.
    if (hero.swim) {
      var swimAim = GY - WATER_SURFACE + 52;
      if (hero.y > swimAim) tryJump();
      return;
    }
    // Slide bars: hold slide from just before the bar until it is behind.
    var slideBar = null;
    for (i = 0; i < obstacles.length; i++) {
      ob = obstacles[i];
      if (ob.type !== "bar" || ob.dead) continue;
      if (ob.x + ob.w < hero.x - 24) continue;
      if (ob.x > hero.x + speed * 0.5) continue;
      slideBar = ob;
      break;
    }
    if (slideBar && gdir > 0) {
      slideInput = true;
      return;
    } else {
      slideInput = false;
    }
    // Wing flight: follow the treat path and dodge hazards up or down.
    if (hero.flight > 0) {
      var aim = GY - 250;
      var bestP = 1e9;
      for (i = 0; i < pickups.length; i++) {
        var pk = pickups[i];
        if (pk.kind === "levelstar") continue;
        if (pk.x < hero.x - 10 || pk.x > hero.x + speed * 1.5) continue;
        if (pk.x < bestP) {
          bestP = pk.x;
          aim = pk.y;
        }
      }
      var dangerAim = null;
      for (i = 0; i < obstacles.length; i++) {
        ob = obstacles[i];
        if (ob.dead) continue;
        if (
          ob.type !== "saw" &&
          ob.type !== "enemy" &&
          ob.type !== "block" &&
          ob.type !== "wall"
        )
          continue;
        if (ob.x + ob.w < hero.x - 10) continue;
        if (ob.x > hero.x + speed * 0.42 + 60) continue;
        var ocy =
          ob.type === "enemy" && ob.kind === "drone"
            ? ob.y + (ob.bob || 0)
            : ob.y;
        var oc = ocy + ob.h * 0.5;
        if (ob.type === "wall" || Math.abs(hero.y - oc) < 110) {
          // Saw below the hero: climb over it. Saw above: sink under it.
          if (oc > hero.y)
            dangerAim = Math.min(aim, Math.max(CEIL_Y + 46, ocy - 62));
          else dangerAim = Math.max(aim, Math.min(GY - 76, ocy + ob.h + 70));
          break;
        }
      }
      if (dangerAim !== null) aim = dangerAim;
      if (hero.y > aim + 8) {
        pressJump();
        jumpHeld = true;
      } else if (!hero.grounded && hero.y < aim - 14 && hero.vy < 0) {
        jumpHeld = false;
      }
      return;
    }

    if (hero.grounded) {
      var feetD = dep(hero.y + hh * gdir);
      var nearestBlock = null;
      var blockGap = Infinity;
      var hazGap = Infinity;
      var support = hero.support;
      var platRight = support ? support.x + support.w : hero.x + hw;
      var surfOf = function (b) {
        return gdir > 0 ? b.y : b.y + b.h;
      };
      if (support) {
        var sSurf = surfOf(support);
        var grew = true;
        while (grew) {
          grew = false;
          for (i = 0; i < obstacles.length; i++) {
            var pb = obstacles[i];
            if (pb.type !== "block" || pb.dead) continue;
            if (Math.abs(surfOf(pb) - sSurf) > 1) continue;
            if (pb.x <= platRight + 1 && pb.x + pb.w > platRight + 1) {
              platRight = pb.x + pb.w;
              grew = true;
            }
          }
        }
      }
      for (i = 0; i < obstacles.length; i++) {
        ob = obstacles[i];
        if (ob.dead) continue;
        if (ob.x + ob.w < hero.x - 14) continue;
        if (ob.x > hero.x + speed * 0.95 + 80) continue;
        if (
          ob.type === "pad" ||
          ob.type === "bomb" ||
          ob.type === "water" ||
          ob.type === "rail" ||
          ob.type === "grav" ||
          ob.type === "bar"
        )
          continue;
        if (ob.type === "pit" && ob.gate) continue;
        if (gate && ob.x > gate.x) continue;
        var gapToLeft =
          ob.x -
          (hero.x + hw) -
          (ob.type === "saw" && ob.slideAmp ? ob.slideAmp : 0);
        if (ob.type === "block") {
          if (hero.support === ob) continue;
          var bsurf = gdir > 0 ? ob.y : ob.y + ob.h;
          var bmin = dep(gdir > 0 ? ob.y + ob.h : ob.y);
          if (bmin > feetD + 46) continue; // entirely above our head
          var bsurfD = dep(bsurf);
          var rise0 = bsurfD - feetD;
          if (rise0 <= 2 && hero.support && ob.x <= platRight + 1) continue;
          if (rise0 < -2) {
            if (!hero.support || ob.x <= platRight + 1 || rise0 < -160)
              continue;
          }
          if (gapToLeft < blockGap) {
            blockGap = gapToLeft;
            nearestBlock = { ob: ob, rise: rise0 };
          }
        } else if (ob.type === "spike") {
          var tipD = gdir > 0 ? dep(ob.y) : dep(ob.y + ob.h);
          if (feetD >= tipD - 4) continue; // we stand above its tip
          if (gapToLeft < hazGap) hazGap = gapToLeft;
        } else if (ob.type === "saw" || ob.type === "enemy") {
          // A hopper bounces: jump it wherever it is in the bounce (its arc is
          // lower than a full jump and it may drop while we approach).
          if (ob.type === "enemy" && ob.kind === "hopper") {
            if (gapToLeft < hazGap) hazGap = gapToLeft;
            continue;
          }
          var ey0 =
            ob.type === "enemy" && ob.kind === "drone"
              ? ob.y + (ob.bob || 0)
              : ob.y;
          var hDmin = dep(ey0 + ob.h);
          var hDmax = dep(ey0);
          if (hDmin >= feetD + 46 || hDmax <= feetD) continue;
          var gUse =
            ob.type === "enemy" && ob.kind === "roller"
              ? gapToLeft / 1.55
              : gapToLeft;
          if (gUse < hazGap) hazGap = gUse;
        } else if (ob.type === "pit") {
          if (feetD > 8) continue; // standing on a deck above the pit
          if (gapToLeft < hazGap) hazGap = gapToLeft;
        }
      }
      var look = speed * 0.21 + 30;
      if (nearestBlock && blockGap <= hazGap) {
        var nb = nearestBlock.ob;
        var rise = nearestBlock.rise;
        if (rise > 132) {
          // Too tall for a plain jump: jump at the face and let the air logic
          // flip over it.
          if (blockGap <= look) tryJump();
          return;
        }
        // Plain jump: jump at the moment the landing spot falls on the deck.
        var vy0 = -R.jumpVelocity;
        var h0 = 0;
        var tLand = 0;
        var fdt = 1 / 60;
        for (var fj = 0; fj < 90; fj++) {
          var gmul0 = vy0 < 0 ? JUMP_GRAV_UP : JUMP_GRAV_DOWN;
          if (Math.abs(vy0) < JUMP_APEX_BAND) gmul0 = JUMP_APEX_GRAV;
          vy0 += R.gravity * gmul0 * fdt;
          h0 -= vy0 * fdt;
          tLand += fdt;
          if (vy0 > 0 && h0 <= rise) break;
        }
        var landX = hero.x + tLand * speed;
        var shallow = Math.max(48, nb.w * 0.6);
        if (landX >= nb.x + 10 && landX <= nb.x + shallow) tryJump();
        else if (blockGap <= look) tryJump();
        return;
      }
      if (hazGap <= look) tryJump();
      return;
    }

    if (hero.jumpsUsed >= 2) return;
    // Air: predict the arc in the gravity frame (depth above the floor).
    var feetD2 = dep(hero.y + hh * gdir);
    var vD = -hero.vy * gdir; // positive = rising away from the floor
    var lead = hw * 0.82;
    var ARC_STEP = 1 / 120;
    function arcAdvance(z, v, stp) {
      var gm = v > 0 ? JUMP_GRAV_UP : JUMP_GRAV_DOWN;
      if (Math.abs(v) < JUMP_APEX_BAND) gm = JUMP_APEX_GRAV;
      v -= R.gravity * gm * stp;
      if (v < -1500) v = -1500;
      z += v * stp;
      return [z, v];
    }
    function arcAtD(t) {
      var z = feetD2,
        v = vD,
        rem = t;
      while (rem > 0) {
        var stp = Math.min(ARC_STEP, rem);
        var r = arcAdvance(z, v, stp);
        z = r[0];
        v = r[1];
        rem -= stp;
      }
      return z;
    }
    function landTimeToD(targetD) {
      var z = feetD2,
        v = vD,
        t = 0;
      if (feetD2 <= targetD && v < 0) return 0;
      while (t < 1.4) {
        var r = arcAdvance(z, v, ARC_STEP);
        z = r[0];
        v = r[1];
        t += ARC_STEP;
        if (v < 0 && z <= targetD) return t;
      }
      return Infinity;
    }
    // Where the arc lands: on a block surface if one is in reach, else floor.
    var landT = landTimeToD(0);
    var landBlock = null;
    var landBlockSurfD = 0;
    for (i = 0; i < obstacles.length; i++) {
      ob = obstacles[i];
      if (ob.type !== "block" || ob.dead || hero.support === ob) continue;
      if (ob.x + ob.w < hero.x - 12) continue;
      if (ob.x > hero.x + speed * 0.9) continue;
      var tsurf = dep(gdir > 0 ? ob.y : ob.y + ob.h);
      var tB = landTimeToD(tsurf);
      if (!isFinite(tB) || tB >= landT) continue;
      var lxB = hero.x + tB * speed;
      if (lxB >= ob.x - hw + 4 && lxB <= ob.x + ob.w + hw - 4) {
        landT = tB;
        landBlock = ob;
        landBlockSurfD = tsurf;
      }
    }
    var dangerBlock = false;
    var dangerOther =
      !landBlock &&
      gdir > 0 &&
      isFinite(landT) &&
      overPit(hero.x + landT * speed);
    for (i = 0; i < obstacles.length; i++) {
      ob = obstacles[i];
      if (ob.dead) continue;
      if (ob.x + ob.w < hero.x - 12) continue;
      if (ob.x > hero.x + speed * 0.7) continue;
      if (
        ob.type === "pad" ||
        ob.type === "pit" ||
        ob.type === "water" ||
        ob.type === "rail" ||
        ob.type === "grav" ||
        ob.type === "bar" ||
        ob.type === "bomb"
      )
        continue;
      if (ob === landBlock) continue;
      // Every block of the deck we are about to land on is friendly.
      if (
        landBlock &&
        ob.type === "block" &&
        Math.abs(dep(gdir > 0 ? ob.y : ob.y + ob.h) - landBlockSurfD) < 1
      )
        continue;
      var sawPad = ob.type === "saw" && ob.slideAmp ? ob.slideAmp : 0;
      var tEnter = Math.max(0, (ob.x - sawPad - 4 - (hero.x + lead)) / speed);
      if (tEnter >= landT - 0.005 || tEnter > 0.6) continue;
      var tExit = Math.max(
        0,
        (ob.x + ob.w + sawPad + 4 - (hero.x - lead)) / speed,
      );
      if (ob.type === "block") {
        var sDep = dep(gdir > 0 ? ob.y : ob.y + ob.h);
        if (arcAtD(tEnter) < sDep - 6) dangerBlock = true;
        continue;
      }
      var topD;
      if (ob.type === "spike") topD = gdir > 0 ? dep(ob.y) : dep(ob.y + ob.h);
      else if (ob.type === "enemy") {
        var ey1 = ob.kind === "drone" ? ob.y + (ob.bob || 0) : ob.y;
        topD = dep(ey1);
      } else topD = dep(ob.y);
      if (arcAtD(tEnter) < topD + 6 || arcAtD(tExit) < topD + 6)
        dangerOther = true;
    }
    // Hit a block face now; for spikes, saws, enemies and pits wait until near
    // the apex so the double jump extends the arc instead of cutting it short.
    if (dangerBlock) tryJump();
    else if (dangerOther && vD <= 60) tryJump();
  };

  window.addEventListener("error", function (e) {
    postError(e && e.message ? e.message : "Unknown error");
  });
  window.addEventListener("unhandledrejection", function (e) {
    var m =
      e && e.reason && e.reason.message
        ? e.reason.message
        : String(e && e.reason);
    postError(m);
  });
  function postError(message) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            source: "dsh-game-studio",
            type: "error",
            message: String(message).slice(0, 300),
          },
          "*",
        );
      }
    } catch (e) {
      /* ignore */
    }
  }

  /* 12. RESIZE / BOOT */
  function resize() {
    var cssW = window.innerWidth || canvas.clientWidth || 1280;
    var cssH = window.innerHeight || canvas.clientHeight || 720;
    lastCssW = cssW;
    lastCssH = cssH;
    baseDpr = Math.min(2, window.devicePixelRatio || 1);
    dpr = Math.max(0.6, baseDpr * renderQ);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";

    updateDeviceProfile(cssW, cssH);
    var oldW = world.w,
      oldH = world.h,
      oldGY = GY;
    var landscape = cssW >= cssH;
    var aspect = cssW / cssH;
    // Keep the play field landscape in both orientations: a portrait screen
    // letterboxes the same wide world instead of stretching it tall, so the
    // road, timing and jump arcs never change or get cropped.
    world.h = 720;
    // Wide monitors (21:9, 32:9) get a wider world so the ground and sky
    // always reach both screen edges instead of showing side bars.
    world.w = Math.round(clamp(720 * Math.max(aspect, 0.75), 960, 3600));
    GY = world.h - 120;

    if (GY !== oldGY) {
      var dy = GY - oldGY;
      for (var i = 0; i < obstacles.length; i++) obstacles[i].y += dy;
      for (var j = 0; j < pickups.length; j++) pickups[j].y += dy;
      for (var k = 0; k < trailFlies.length; k++) trailFlies[k].y += dy;
      hero.y += dy;
      if (hero.grounded && !hero.support) hero.y = GY - R.heroHalfHeight;
      keepInBounds();
    }
    if (world.w !== oldW || world.h !== oldH) {
      keepInBounds();
      buildBackground();
    }

    fitScale = Math.min(cssW / world.w, cssH / world.h);
    ox = (cssW - world.w * fitScale) / 2;
    oy = (cssH - world.h * fitScale) / 2;
    applyDeviceClasses();
    syncTouchControls();
  }

  function keepInBounds() {
    hero.x = clamp(hero.x, R.heroHalfWidth, world.w - R.heroHalfWidth);
    hero.y = clamp(hero.y, R.heroHalfHeight, world.h - R.heroHalfHeight);
  }

  /* Pointer / touch: any tap jumps. */
  canvas.addEventListener("pointerdown", function (e) {
    ensureAudio();
    if (canvas.focus) canvas.focus();
    if (finishFxTimer > 0) return;
    if (editorOpen) {
      editorCanvasPointer(e);
      return;
    }
    if (designOpen || racePanelOpen || modesOpen) return;
    if (raceNet.pending && !raceNet.startFired) return;
    if (raceActive && (phase === "won" || phase === "lost")) return;
    if (phase === "title") {
      if (scoresOpen) {
        scoresOpen = false;
        return;
      }
      var cw = window.innerWidth || 1280;
      var maxPick = Math.min(LEVELS.length - 1, cleared);
      if (e.clientX < cw * 0.18 && pickedLevel > 0) {
        pickedLevel--;
        sfx.sushi();
        return;
      }
      if (e.clientX > cw * 0.82 && pickedLevel < maxPick) {
        pickedLevel++;
        sfx.sushi();
        return;
      }
      startFromTitle();
      return;
    }
    if (phase === "won") {
      if (restartGuard > 0) return;
      advanceFromWon();
      return;
    }
    if (phase === "lost") {
      if (restartGuard > 0) return;
      retryAfterLost();
      return;
    }
    if (paused) {
      paused = false;
      return;
    }
    if (phase === "playing") {
      // Left/tap jumps; right-click dashes for mouse-only players.
      if (e.button === 2) tryDash();
      else pressJump();
      e.preventDefault();
    }
  });
  function releasePointer(e) {
    if (e && e.button === 2) return;
    releaseJump();
  }
  canvas.addEventListener("pointermove", function (e) {
    if (!editorOpen) return;
    var rect = canvas.getBoundingClientRect();
    var cssW = canvas.width / dpr;
    var stageW = cssW - Math.min(360, cssW * 0.4);
    var mx = e.clientX - rect.left;
    if (mx > stageW) {
      editor._hoverCol = null;
      return;
    }
    var wx = editor.scrollX + mx / EDITOR_ZOOM;
    var col = Math.floor((wx - CREATOR_START) / CREATOR_CELL);
    editor._hoverCol = col >= 0 && col < CREATOR_COLS ? col : null;
  });
  canvas.addEventListener(
    "wheel",
    function (e) {
      if (editorWheel(e)) e.preventDefault();
    },
    { passive: false },
  );
  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("pointerleave", releasePointer);
  canvas.addEventListener("contextmenu", function (e) {
    e.preventDefault();
  });

  window.addEventListener("blur", function () {
    keys = Object.create(null);
    jumpHeld = false;
    if (phase === "playing" && !raceActive && finishFxTimer <= 0 && !shotMode)
      paused = true;
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      keys = Object.create(null);
      jumpHeld = false;
      if (phase === "playing" && !raceActive && finishFxTimer <= 0 && !shotMode)
        paused = true;
    }
  });

  /* 10c. LEVEL CREATOR — place pieces on a 72-column track, save levels and
   * play them at a fixed 380 px/s speed. Saved levels live in the same
   * localStorage record as progress. */
  var CREATOR_COLS = 72;
  var CREATOR_CELL = 64;
  var CREATOR_SPEED = 380;
  var CREATOR_START = 520; // world px from the hero start to column 0
  var EDITOR_ZOOM = 0.62;
  var customLevels = [];
  var customActive = false;
  var customLevelObj = null;
  var editorOpen = false;
  var editor = {
    pieces: [],
    tool: "spike",
    name: "My Level",
    scrollX: 0,
    ui: null,
  };
  var CREATOR_TOOLS = [
    { id: "spike", icon: "\u25b2", span: 1, label: "Spike" },
    { id: "block", icon: "\u25a0", span: 1, label: "Block" },
    { id: "tall", icon: "\u25ae", span: 1, label: "Tall" },
    { id: "crumble", icon: "\u25e7", span: 4, label: "Crumble deck" },
    { id: "saw", icon: "\u2699", span: 1, label: "Saw" },
    { id: "pad", icon: "\u23d7", span: 2, label: "Pad" },
    { id: "pit", icon: "\u25ad", span: 2, label: "Pit" },
    { id: "gate", icon: "\u26a1", span: 11, label: "Dash gate" },
    { id: "slideBar", icon: "\u2b07", span: 6, label: "Slide bar" },
    { id: "bomb", icon: "\ud83d\udca3", span: 2, label: "Bomb" },
    { id: "wall", icon: "\ud83e\uddf1", span: 2, label: "Wall" },
    { id: "roller", icon: "\ud83d\udd34", span: 2, label: "Roller" },
    { id: "hopper", icon: "\ud83d\udfe2", span: 2, label: "Hopper" },
    { id: "drone", icon: "\ud83d\udef8", span: 2, label: "Drone" },
    { id: "grav", icon: "\ud83d\udd04", span: 10, label: "Gravity" },
    { id: "water", icon: "\ud83c\udf0a", span: 10, label: "Water" },
    { id: "wing", icon: "\u2708", span: 19, label: "Wings" },
    { id: "treat", icon: "\ud83c\udf6d", span: 1, label: "Treat" },
    { id: "feather", icon: "\ud83e\udeb6", span: 1, label: "Feather" },
    { id: "ammo", icon: "\ud83d\udce6", span: 1, label: "Grenade" },
    { id: "erase", icon: "\u274c", span: 1, label: "Erase" },
  ];
  function creatorToolDef(id) {
    for (var i = 0; i < CREATOR_TOOLS.length; i++)
      if (CREATOR_TOOLS[i].id === id) return CREATOR_TOOLS[i];
    return CREATOR_TOOLS[0];
  }
  // Layout of each placeable piece, relative to the piece's first column.
  // Uses the same layout keys the pattern spawner understands.
  function creatorPieceLayout(type) {
    var C = CREATOR_CELL;
    var tk = function (dx, dy, kind) {
      return { dx: dx, dy: dy, kind: kind || "sushi" };
    };
    var trow = function (n, x0, x1, dy) {
      var out = [];
      for (var i = 0; i < n; i++)
        out.push(tk(x0 + ((x1 - x0) * i) / Math.max(1, n - 1), dy));
      return out;
    };
    if (type === "spike")
      return {
        w: 64,
        spikes: [{ dx: 8, w: 48, h: 44 }],
        pickups: [tk(32, 122)],
      };
    if (type === "block")
      return {
        w: 64,
        blocks: [{ dx: 0, above: 0, h: 64 }],
        pickups: [tk(32, 118)],
      };
    if (type === "tall")
      return {
        w: 64,
        blocks: [{ dx: 0, above: 0, h: 128 }],
        pickups: [tk(32, 184)],
      };
    if (type === "crumble") {
      var cb = [];
      for (var ci = 0; ci < 4; ci++)
        cb.push({ dx: ci * 64, above: 0, h: 64, crumble: 1 });
      return {
        w: 256,
        blocks: cb,
        pickups: [tk(64, 116), tk(192, 116)],
      };
    }
    if (type === "saw")
      return {
        w: 64,
        saws: [{ dx: 0, above: 40, r: 32 }],
        pickups: [tk(32, 156)],
      };
    if (type === "pad")
      return {
        w: 128,
        pads: [{ dx: 26, w: 76 }],
        pickups: [tk(64, 190), tk(104, 234)],
      };
    if (type === "pit")
      return { w: 128, pits: [{ dx: 4, w: 120 }], pickups: [tk(64, 122)] };
    if (type === "gate") {
      var gW = Math.round(GATE_W * CREATOR_SPEED);
      return {
        w: 11 * C,
        pits: [{ dx: 10, w: gW, gate: 1 }],
        pickups: trow(6, 10 + 40, 10 + gW - 40, 58),
      };
    }
    if (type === "slideBar")
      return {
        w: 6 * C,
        bars: [{ dx: 12, w: 360 }],
        pickups: trow(6, 52, 332, 36),
      };
    if (type === "bomb")
      return { w: 128, bombs: [{ dx: 38 }], pickups: [tk(10, 76)] };
    if (type === "wall")
      return { w: 128, walls: [{ dx: 32, hp: 1 }], pickups: [tk(12, 76)] };
    if (type === "roller")
      return {
        w: 128,
        enemies: [{ dx: 40, kind: "roller" }],
        pickups: [tk(86, 134)],
      };
    if (type === "hopper")
      return {
        w: 128,
        enemies: [{ dx: 44, kind: "hopper" }],
        pickups: [tk(92, 134)],
      };
    if (type === "drone")
      return {
        w: 128,
        enemies: [{ dx: 40, kind: "drone" }],
        pickups: [tk(64, 70)],
      };
    if (type === "grav")
      return {
        w: 10 * C,
        spikes: [{ dx: 300, w: 48, h: 46, ceil: true }],
        gravs: [
          { dx: 0, dir: -1 },
          { dx: 622, dir: 1 },
        ],
        rails: [{ dx: 0, w: 660 }],
        pickups: [tk(140, 420), tk(450, 420), tk(560, 420)],
      };
    if (type === "water")
      return {
        w: 10 * C,
        spikes: [
          { dx: 220, w: 48, h: 60 },
          { dx: 430, w: 48, h: 64 },
        ],
        waters: [{ dx: 0, w: 640 }],
        pickups: trow(5, 80, 560, 124),
      };
    if (type === "wing") {
      var span = 19 * C;
      var path = [
        [0.45, 150],
        [0.9, 230],
        [1.35, 300],
        [1.8, 320],
        [2.25, 280],
        [2.7, 200],
        [3.05, 110],
      ];
      var wp = [tk(16, 70, "wing")];
      for (var wi = 0; wi < path.length; wi++)
        wp.push(tk(16 + Math.round(CREATOR_SPEED * path[wi][0]), path[wi][1]));
      return {
        w: span,
        saws: [
          { dx: 470, above: 84, r: 32 },
          { dx: 780, above: 452, r: 32 },
        ],
        pickups: wp,
      };
    }
    if (type === "feather") return { w: 64, pickups: [tk(32, 70, "feather")] };
    if (type === "ammo") return { w: 64, pickups: [tk(32, 70, "ammo")] };
    return { w: 64, pickups: [tk(32, 70, "sushi")] }; // treat
  }
  function editorReloadPieces() {
    editor.pieces = [];
    editor.pieces.sort(function (a, b) {
      return a.col - b.col;
    });
  }
  function editorOccupied(col, span) {
    for (var i = 0; i < editor.pieces.length; i++) {
      var p = editor.pieces[i];
      var sp = creatorToolDef(p.type).span;
      if (col < p.col + sp && p.col < col + span) return true;
    }
    return false;
  }
  function editorPlace(col) {
    if (editor.tool === "erase") {
      editorErase(col);
      return true;
    }
    var span = creatorToolDef(editor.tool).span;
    if (col < 0 || col + span > CREATOR_COLS) return false;
    if (editorOccupied(col, span)) return false;
    editor.pieces.push({ col: col, type: editor.tool });
    editor.pieces.sort(function (a, b) {
      return a.col - b.col;
    });
    return true;
  }
  function editorErase(col) {
    for (var i = editor.pieces.length - 1; i >= 0; i--) {
      var p = editor.pieces[i];
      var sp = creatorToolDef(p.type).span;
      if (col >= p.col && col < p.col + sp) editor.pieces.splice(i, 1);
    }
  }
  function editorMaxScroll(stageW) {
    var total = CREATOR_START + CREATOR_COLS * CREATOR_CELL + 260;
    return Math.max(0, total - stageW / EDITOR_ZOOM);
  }
  function openCreator() {
    if (editorOpen || phase !== "title") return;
    if (designOpen) closeDesign();
    editorOpen = true;
    editor.scrollX = 0;
    obstacles.length = 0;
    pickups.length = 0;
    props.length = 0;
    particles.length = 0;
    floaters.length = 0;
    trail.length = 0;
    trailFlies.length = 0;
    if (editor.ui) editor.ui.root.hidden = false;
    renderEditorPanel();
    musicStop();
  }
  function closeCreator() {
    if (!editorOpen) return;
    editorOpen = false;
    if (editor.ui) editor.ui.root.hidden = true;
    syncDesignChrome();
  }
  function renderEditorPanel() {
    if (!editor.ui) return;
    var html = "";
    html +=
      '<div class="pd-ed-head"><div class="pd-ed-title">\u270e ' +
      escapeAttr(T("creatorTitle")) +
      '</div><button type="button" class="pd-ed-btn" data-ed="done">' +
      escapeAttr(T("done")) +
      "</button></div>";
    html +=
      '<input id="pd-ed-name" class="pd-ed-name" maxlength="20" aria-label="' +
      escapeAttr(T("creatorName")) +
      '" value="' +
      escapeAttr(
        editor.name === "My Level"
          ? T("myLevelDefault")
          : editor.name || T("myLevelDefault"),
      ) +
      '">';
    html += '<div class="pd-ed-tools">';
    for (var i = 0; i < CREATOR_TOOLS.length; i++) {
      var tl = CREATOR_TOOLS[i];
      var tlLabel = T("creatorTool_" + tl.id);
      html +=
        '<button type="button" class="pd-ed-tool' +
        (editor.tool === tl.id ? " is-on" : "") +
        '" data-tool="' +
        tl.id +
        '" title="' +
        escapeAttr(tlLabel) +
        '" aria-pressed="' +
        (editor.tool === tl.id ? "true" : "false") +
        '"><span class="ic">' +
        tl.icon +
        "</span>" +
        escapeAttr(tlLabel) +
        "</button>";
    }
    html += "</div>";
    html +=
      '<div class="pd-ed-hint">' + escapeAttr(T("creatorHint")) + "</div>";
    html += '<div class="pd-ed-saved">';
    if (!customLevels.length) {
      html +=
        '<div class="pd-ed-empty">' + escapeAttr(T("creatorEmpty")) + "</div>";
    } else {
      for (var s = customLevels.length - 1; s >= 0; s--) {
        var cl = customLevels[s] || {};
        html +=
          '<div class="pd-ed-srow"><span class="pd-ed-sname">' +
          escapeAttr(
            cl.name === "My Level" || !cl.name
              ? T("myLevelDefault")
              : String(cl.name),
          ) +
          " \u00b7 " +
          N((cl.pieces || []).length) +
          '</span><button type="button" class="pd-ed-btn pd-ed-sbtn" data-loadplay="' +
          s +
          '">\u25b6</button><button type="button" class="pd-ed-btn pd-ed-sbtn" data-loaddel="' +
          s +
          '">\ud83d\uddd1</button></div>';
      }
    }
    html += "</div>";
    html += '<div class="pd-ed-foot">';
    html +=
      '<button type="button" class="pd-ed-btn" data-ed="panl" aria-label="' +
      escapeAttr(T("creatorPan")) +
      '">\u25c0</button>' +
      '<button type="button" class="pd-ed-btn" data-ed="panr" aria-label="' +
      escapeAttr(T("creatorPan")) +
      '">\u25b6</button>' +
      '<button type="button" class="pd-ed-btn" data-ed="clear">' +
      escapeAttr(T("creatorClear")) +
      "</button>" +
      '<button type="button" class="pd-ed-btn" data-ed="save">' +
      escapeAttr(T("creatorSave")) +
      "</button>" +
      '<button type="button" class="pd-ed-btn is-primary" data-ed="play">\u25b6 ' +
      escapeAttr(T("creatorPlay")) +
      "</button>";
    html += "</div>";
    editor.ui.panel.innerHTML = html;
    editor.ui.panel.dir = curLang() === "fa" ? "rtl" : "ltr";
  }
  function editorSaveLevel() {
    var nm =
      String(editor.name || "")
        .trim()
        .slice(0, 20) || "My Level";
    editor.name = nm;
    var rec = {
      name: nm,
      pieces: editor.pieces.map(function (p) {
        return { col: p.col, type: p.type };
      }),
    };
    var replaced = false;
    for (var i = 0; i < customLevels.length; i++) {
      if (customLevels[i] && customLevels[i].name === nm) {
        customLevels[i] = rec;
        replaced = true;
        break;
      }
    }
    if (!replaced) customLevels.push(rec);
    if (customLevels.length > 24) customLevels.shift();
    saveProgress();
    sfx.sushi();
  }
  function editorLoadLevel(idx) {
    var rec = customLevels[idx];
    if (!rec) return;
    editor.name = String(rec.name || "My Level");
    editor.pieces = (rec.pieces || []).map(function (p) {
      return { col: Number(p.col) || 0, type: String(p.type || "spike") };
    });
    editor.scrollX = 0;
    renderEditorPanel();
  }
  function editorDeleteLevel(idx) {
    if (!customLevels[idx]) return;
    customLevels.splice(idx, 1);
    saveProgress();
    renderEditorPanel();
  }
  function editorPlayPieces(pieces, name) {
    editor.pieces = (pieces || []).map(function (p) {
      return { col: Number(p.col) || 0, type: String(p.type || "spike") };
    });
    editor.name = name || editor.name || "My Level";
    editorOpen = false;
    if (editor.ui) editor.ui.root.hidden = true;
    startCustomPlay();
  }
  function customLevelFromPieces(name) {
    return {
      name: name || "My Level",
      theme: "pineapple",
      duration:
        Math.round(
          (CREATOR_START + CREATOR_COLS * CREATOR_CELL + 560) / CREATOR_SPEED,
        ) + 1,
      speedStart: CREATOR_SPEED,
      speedEnd: CREATOR_SPEED,
      gapStart: 1,
      gapEnd: 1,
      pickup: "slice",
      pickupSize: 52,
      propKinds: ["flower", "lollipop"],
      sections: [{ at: 0, name: "Creator", patterns: ["block"] }],
      starAt: [],
      music: THEMES[0].music,
      palette: THEMES[0].palette,
    };
  }
  function startCustomPlay() {
    ensureAudio();
    if (designOpen) closeDesign();
    var pieces = editor.pieces.slice();
    pieces.sort(function (a, b) {
      return a.col - b.col;
    });
    customLevelObj = customLevelFromPieces(editor.name || "My Level");
    startLevel(0);
    tutorialActive = false;
    endlessActive = false;
    endlessRace = false;
    raceActive = false;
    customActive = true;
    phase = "playing";
    speed = CREATOR_SPEED;
    trackLen = CREATOR_START + CREATOR_COLS * CREATOR_CELL + 540;
    time = customLevelObj.duration + 2;
    elapsed = 0;
    dist = 0;
    nextChunkDist = Infinity;
    gateShown = false;
    gateRemaining = 0;
    obstacles.length = 0;
    pickups.length = 0;
    props.length = 0;
    hero.x = 280;
    hero.y = GY - R.heroHalfHeight;
    hero.vy = 0;
    hero.grounded = true;
    hero.support = null;
    hero.rot = 0;
    hero.jumpsUsed = 0;
    bannerText = T("creatorPlayBanner") + " \u00b7 " + customLevelObj.name;
    bannerSub = "";
    bannerTimer = 2.2;
    bannerElapsed = 0;
    var baseX = hero.x + CREATOR_START;
    for (var i = 0; i < pieces.length; i++) {
      var lay = creatorPieceLayout(pieces[i].type);
      materializeLayout(
        lay,
        baseX + pieces[i].col * CREATOR_CELL,
        "creator-" + pieces[i].type,
      );
    }
    musicStart();
    emitPhase();
  }
  // Editor previews are built once per piece list and cached. Rebuilding them
  // every frame re-rolled pickup ages and enemy phases, so every treat and
  // enemy jittered at 60 Hz in the creator.
  function editorPreviewSig() {
    var out = [];
    for (var i = 0; i < editor.pieces.length; i++)
      out.push(editor.pieces[i].col + ":" + editor.pieces[i].type);
    return out.join("|");
  }
  function editorBuildPreview(pieces) {
    var savedObs = obstacles;
    var savedPick = pickups;
    obstacles = [];
    pickups = [];
    for (var i = 0; i < pieces.length; i++) {
      var p = pieces[i];
      var lay = creatorPieceLayout(p.type);
      materializeLayout(
        lay,
        CREATOR_START + p.col * CREATOR_CELL,
        "creator-" + p.type,
      );
    }
    var built = { obstacles: obstacles, pickups: pickups };
    obstacles = savedObs;
    pickups = savedPick;
    // Stable phases: preview enemies keep one pose instead of re-rolling it.
    for (var e = 0; e < built.obstacles.length; e++) {
      var ob = built.obstacles[e];
      if (ob.type === "enemy") ob.phase = 0.6 + ((ob.x * 0.013) % 2.4);
      if (ob.type === "saw") ob.slidePhase = 0;
      if (ob.type === "pickup") ob.age = 0;
    }
    for (var k = 0; k < built.pickups.length; k++)
      built.pickups[k].age = k * 0.7;
    return built;
  }
  function editorPreview() {
    var sig = editorPreviewSig();
    if (!editor._preview || editor._preview.sig !== sig) {
      var built = editorBuildPreview(editor.pieces);
      built.sig = sig;
      editor._preview = built;
    }
    return editor._preview;
  }
  // Draw materialized preview obstacles in the same layer order the game uses.
  function drawEditorPreviewObstacles(obs, pk) {
    var i;
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "water") drawWaterZone(obs[i], false);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "rail") drawRail(obs[i]);
    for (i = 0; i < obs.length; i++) if (obs[i].type === "pit") drawPit(obs[i]);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "block") drawBlock(obs[i]);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "spike") drawSpike(obs[i]);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "bar") drawSlideBar(obs[i]);
    for (i = 0; i < obs.length; i++) if (obs[i].type === "pad") drawPad(obs[i]);
    for (i = 0; i < obs.length; i++) if (obs[i].type === "saw") drawSaw(obs[i]);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "pit" && obs[i].gate) drawDashGateMarks(obs[i]);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "wall") drawWall(obs[i]);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "grav") drawGravPortal(obs[i]);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "bomb") drawBomb(obs[i]);
    for (i = 0; i < obs.length; i++)
      if (obs[i].type === "enemy") drawEnemy(obs[i]);
    for (i = 0; i < pk.length; i++) {
      // Smooth, shared animation clock for pickups: no per-frame re-rolls.
      pk[i].age = anim + pk[i].age;
      drawPickup(pk[i]);
      pk[i].age = pk[i].age - anim;
    }
  }
  function drawEditorScene() {
    var cssW = canvas.width / dpr;
    var cssH = canvas.height / dpr;
    var panelW = Math.min(360, cssW * 0.4);
    var stageW = cssW - panelW;
    var zoom = EDITOR_ZOOM;
    var pal = THEMES[0].palette;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var sky = ctx.createLinearGradient(0, 0, 0, cssH);
    sky.addColorStop(0, css(pal.sky[0]));
    sky.addColorStop(0.6, css(pal.sky[1]));
    sky.addColorStop(1, css(pal.sky[2]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, cssW, cssH);
    var offY = (cssH - 720 * zoom) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, stageW, cssH);
    ctx.clip();
    ctx.translate(0, offY);
    ctx.scale(zoom, zoom);
    ctx.translate(-editor.scrollX, 0);
    var viewL = editor.scrollX;
    var viewR = editor.scrollX + stageW / zoom;
    // Ground strip.
    ctx.fillStyle = css(pal.ground);
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 5;
    ctx.fillRect(viewL - 20, GY, viewR - viewL + 40, 720 - GY);
    ctx.beginPath();
    ctx.moveTo(viewL - 20, GY);
    ctx.lineTo(viewR + 20, GY);
    ctx.stroke();
    // Column grid + ruler.
    var c0 = Math.max(
      0,
      Math.floor((viewL - CREATOR_START) / CREATOR_CELL) - 1,
    );
    var c1 = Math.min(
      CREATOR_COLS + 1,
      Math.ceil((viewR - CREATOR_START) / CREATOR_CELL) + 1,
    );
    ctx.save();
    ctx.font = "bold 22px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (var c = c0; c <= c1; c++) {
      var gx = CREATOR_START + c * CREATOR_CELL;
      ctx.strokeStyle =
        c % 8 === 0 ? "rgba(43,35,64,0.4)" : "rgba(43,35,64,0.14)";
      ctx.lineWidth = c % 8 === 0 ? 3 : 2;
      ctx.setLineDash(c % 8 === 0 ? [] : [7, 9]);
      ctx.beginPath();
      ctx.moveTo(gx, 210);
      ctx.lineTo(gx, GY);
      ctx.stroke();
      ctx.setLineDash([]);
      if (c % 4 === 0 && c < CREATOR_COLS) {
        ctx.fillStyle = "rgba(43,35,64,0.5)";
        ctx.fillText(String(c), gx, 192);
      }
      if (c % 2 === 0 && c < CREATOR_COLS) {
        ctx.fillStyle = "rgba(43,35,64,0.05)";
        ctx.fillRect(gx, 210, CREATOR_CELL, GY - 210);
      }
    }
    ctx.restore();
    // Start flag and finish arch.
    var flagX = CREATOR_START - 24;
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(flagX, GY);
    ctx.lineTo(flagX, GY - 170);
    ctx.stroke();
    ctx.fillStyle = css(pal.accent);
    ctx.beginPath();
    ctx.moveTo(flagX, GY - 170);
    ctx.lineTo(flagX + 78, GY - 146);
    ctx.lineTo(flagX, GY - 122);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    var endX = CREATOR_START + CREATOR_COLS * CREATOR_CELL;
    ctx.fillStyle = "rgba(159,232,255,0.35)";
    ctx.strokeStyle = "#2b2340";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(endX + 40, GY - 130, 44, 150, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2b2340";
    ctx.font = "bold 26px Fredoka, Vazirmatn, 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(T("creatorFinish"), endX + 40, GY - 130);
    // Hero preview standing at the start.
    var savedHeroX = hero.x;
    var savedHeroY = hero.y;
    hero.x = CREATOR_START - 120;
    hero.y = GY - R.heroHalfHeight;
    drawHeroShadow();
    drawHero();
    hero.x = savedHeroX;
    hero.y = savedHeroY;
    // Pieces preview (cached per piece list; see editorPreview()).
    var prev = editorPreview();
    drawEditorPreviewObstacles(prev.obstacles, prev.pickups);
    // Placement cursor: span highlight plus a translucent ghost of the real
    // piece the click will place.
    if (editor._hoverCol != null && editor.tool !== "erase") {
      var span = creatorToolDef(editor.tool).span;
      var ok =
        !editorOccupied(editor._hoverCol, span) &&
        editor._hoverCol + span <= CREATOR_COLS;
      var hx = CREATOR_START + editor._hoverCol * CREATOR_CELL;
      ctx.fillStyle = ok ? "rgba(158,232,196,0.22)" : "rgba(255,93,111,0.07)";
      ctx.strokeStyle = ok ? "#43c98e" : "rgba(255,93,111,0.6)";
      ctx.lineWidth = 4;
      roundRectPath(hx + 3, 214, span * CREATOR_CELL - 6, GY - 218, 14);
      ctx.fill();
      ctx.stroke();
      if (ok) {
        var ghost = editorBuildPreview([
          { col: editor._hoverCol, type: editor.tool },
        ]);
        ctx.save();
        ctx.globalAlpha = 0.58;
        drawEditorPreviewObstacles(ghost.obstacles, ghost.pickups);
        ctx.restore();
      }
    } else if (editor._hoverCol != null && editor.tool === "erase") {
      var ex = CREATOR_START + editor._hoverCol * CREATOR_CELL;
      ctx.strokeStyle = "#ff5d6f";
      ctx.lineWidth = 4;
      roundRectPath(ex + 3, 214, CREATOR_CELL - 6, GY - 218, 14);
      ctx.stroke();
    }
    ctx.restore();
    // Thin scrollbar strip at the bottom of the stage.
    var totalW = CREATOR_START + CREATOR_COLS * CREATOR_CELL + 260;
    var viewW = stageW / zoom;
    var trackW = stageW - 24;
    var thumbW = Math.max(28, (trackW * viewW) / totalW);
    var thumbX =
      12 + ((trackW - thumbW) * editor.scrollX) / Math.max(1, totalW - viewW);
    ctx.fillStyle = "rgba(43,35,64,0.18)";
    roundRectPath(12, cssH - 20, trackW, 10, 5);
    ctx.fill();
    ctx.fillStyle = "#2b2340";
    roundRectPath(thumbX, cssH - 20, thumbW, 10, 5);
    ctx.fill();
    ctx.restore();
  }
  function editorCanvasPointer(ev) {
    if (!editorOpen) return false;
    var rect = canvas.getBoundingClientRect();
    var cssW = canvas.width / dpr;
    var cssH = canvas.height / dpr;
    var panelW = Math.min(360, cssW * 0.4);
    var stageW = cssW - panelW;
    var mx = ev.clientX - rect.left;
    var my = ev.clientY - rect.top;
    if (mx > stageW || my > cssH - 26) return true;
    var zoom = EDITOR_ZOOM;
    var offY = (cssH - 720 * zoom) / 2;
    var wx = editor.scrollX + mx / zoom;
    var col = Math.floor((wx - CREATOR_START) / CREATOR_CELL);
    editor._hoverCol = col >= 0 && col < CREATOR_COLS ? col : null;
    var wy = (my - offY) / zoom;
    if (wy < 150 || wy > GY + 40) return true;
    if (col < 0 || col >= CREATOR_COLS) return true;
    if (editorPlace(col)) {
      renderEditorPanel();
    }
    return true;
  }
  function editorWheel(ev) {
    if (!editorOpen) return false;
    ev.preventDefault();
    var cssW = canvas.width / dpr;
    var panelW = Math.min(360, cssW * 0.4);
    var stageW = cssW - panelW;
    var delta =
      Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
    editor.scrollX = clamp(
      editor.scrollX + delta * 0.9,
      0,
      editorMaxScroll(stageW),
    );
    return true;
  }
  function editorPanelClick(target) {
    if (!target || !target.closest) return;
    var toolBtn = target.closest("[data-tool]");
    if (toolBtn) {
      editor.tool = toolBtn.getAttribute("data-tool");
      sfx.sushi();
      renderEditorPanel();
      return;
    }
    var loadPlay = target.closest("[data-loadplay]");
    if (loadPlay) {
      var lp = customLevels[Number(loadPlay.getAttribute("data-loadplay"))];
      if (lp) editorPlayPieces(lp.pieces, lp.name);
      return;
    }
    var loadDel = target.closest("[data-loaddel]");
    if (loadDel) {
      editorDeleteLevel(Number(loadDel.getAttribute("data-loaddel")));
      return;
    }
    var edBtn = target.closest("[data-ed]");
    if (!edBtn) return;
    var act = edBtn.getAttribute("data-ed");
    var cssW = canvas.width / dpr;
    var stageW = cssW - Math.min(360, cssW * 0.4);
    if (act === "done") closeCreator();
    else if (act === "panl") {
      editor.scrollX = clamp(
        editor.scrollX - 6 * CREATOR_CELL,
        0,
        editorMaxScroll(stageW),
      );
    } else if (act === "panr") {
      editor.scrollX = clamp(
        editor.scrollX + 6 * CREATOR_CELL,
        0,
        editorMaxScroll(stageW),
      );
    } else if (act === "clear") {
      editor.pieces = [];
      renderEditorPanel();
    } else if (act === "save") {
      editorSaveLevel();
      renderEditorPanel();
    } else if (act === "play") {
      editorPlayPieces(editor.pieces, editor.name);
    }
  }
  function initEditorUI() {
    editor.ui = null;
    try {
      if (typeof document === "undefined" || !document.body) return;
      if (typeof document.body.appendChild !== "function") return;
      var style = document.createElement("style");
      style.textContent = [
        ".pd-ed{position:fixed;top:10px;right:10px;bottom:10px;z-index:55;width:min(360px,40vw);background:#fffaf2;border:4px solid #2b2340;border-radius:22px;box-shadow:0 6px 0 rgba(43,35,64,.25);display:flex;flex-direction:column;padding:10px;box-sizing:border-box;font-family:Fredoka,Vazirmatn,system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;color:#2b2340}",
        ".pd-ed[hidden]{display:none!important}",
        ".pd-ed-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}",
        ".pd-ed-title{font-weight:900;font-size:18px}",
        ".pd-ed-name{width:100%;box-sizing:border-box;font:800 14px Fredoka,Vazirmatn,system-ui,sans-serif;padding:6px 9px;border:2.5px solid #2b2340;border-radius:11px;margin-bottom:6px;background:#fff;color:#2b2340}",
        ".pd-ed-tools{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;padding:1px 0}",
        ".pd-ed-tool{display:flex;flex-direction:column;align-items:center;gap:1px;padding:4px 2px;border:2.5px solid #2b2340;border-radius:11px;background:#fff7ea;font:800 10px Fredoka,Vazirmatn,system-ui,sans-serif;cursor:pointer;color:#2b2340;touch-action:manipulation}",
        ".pd-ed-tool .ic{font-size:16px;line-height:1.05}",
        ".pd-ed-tool.is-on{background:#ffe08a;box-shadow:inset 0 0 0 2.5px #2b2340}",
        ".pd-ed-hint{font-size:11px;font-weight:700;color:#6b5f86;margin:5px 0}",
        ".pd-ed-saved{margin-top:2px;border-top:2.5px dashed rgba(43,35,64,.2);padding-top:6px;overflow-y:auto;flex:1;min-height:34px}",
        ".pd-ed-empty{font-size:12px;font-weight:800;color:#8a7f92;padding:6px 0;text-align:center}",
        ".pd-ed-srow{display:flex;align-items:center;gap:6px;margin-bottom:5px;font:800 13px Fredoka,Vazirmatn,system-ui,sans-serif}",
        ".pd-ed-sname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".pd-ed-foot{display:flex;gap:5px;margin-top:6px;flex-wrap:wrap}",
        ".pd-ed-btn{flex:none;padding:7px 10px;border-radius:11px;border:2.5px solid #2b2340;background:#fff7ea;color:#2b2340;font:900 13px Fredoka,Vazirmatn,system-ui,sans-serif;cursor:pointer;box-shadow:0 3px 0 #2b2340;touch-action:manipulation}",
        ".pd-ed-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #2b2340}",
        ".pd-ed-btn.is-primary{background:linear-gradient(135deg,#9ee8c4,#8fd9ff);flex:1}",
        ".pd-ed-foot .pd-ed-btn{flex:1;padding:9px 6px}",
        ".pd-ed-sbtn{flex:none!important;padding:5px 8px!important;font-size:12px!important;box-shadow:0 2px 0 #2b2340!important}",
        ".dev-phone .pd-ed{left:8px;right:8px;top:auto;bottom:8px;width:auto;height:56vh}",
        ".dev-phone .pd-ed-tool{font-size:10px;padding:5px 1px}",
      ].join("\n");
      (document.head || document.documentElement).appendChild(style);
      var root = document.createElement("div");
      root.className = "pd-ed";
      root.hidden = true;
      var panel = document.createElement("div");
      panel.style.cssText =
        "display:flex;flex-direction:column;height:100%;min-height:0";
      root.appendChild(panel);
      panel.addEventListener("click", function (e) {
        editorPanelClick(e.target);
      });
      panel.addEventListener("input", function (e) {
        if (e.target && e.target.id === "pd-ed-name")
          editor.name = String(e.target.value || "").slice(0, 20);
      });
      panel.addEventListener("keydown", function (e) {
        if (e.target && e.target.id === "pd-ed-name") e.stopPropagation();
      });
      document.body.appendChild(root);
      editor.ui = { root: root, panel: panel };
      renderEditorPanel();
    } catch (e) {
      editor.ui = null;
    }
  }

  // Visual QA scenes (?shot=bar|wall|bomb|grav|water|wing|enemies): a frozen
  // frame with the new mechanics laid out on the stage.
  function startShotScene(name) {
    shotMode = true;
    startLevel(0);
    nextChunkDist = Infinity;
    obstacles.length = 0;
    pickups.length = 0;
    props.length = 0;
    bannerTimer = 0;
    speed = 380;
    var bx = hero.x;
    function place(layout, dx, pat) {
      materializeLayout(layout, bx + dx, pat || "shot");
    }
    var i, e;
    if (name === "bar") {
      place(
        {
          bars: [{ dx: 0, w: 360 }],
          pickups: [
            { dx: 40, dy: 36, kind: "sushi" },
            { dx: 160, dy: 36, kind: "sushi" },
            { dx: 280, dy: 36, kind: "sushi" },
          ],
        },
        250,
        "slideBar",
      );
      hero.slide = 1;
      hero.sliding = true;
      hero.x = 462;
    } else if (name === "wall") {
      place(
        {
          walls: [{ dx: 0, hp: 1 }],
          pickups: [{ dx: -90, dy: 76, kind: "sushi" }],
        },
        560,
        "wallSingle",
      );
      grenades.push({
        sx: 0,
        sy: 0,
        tx: 0,
        ty: 0,
        x: 420,
        y: 400,
        t: 0,
        dur: 1,
        arc: 0,
        spin: 0.5,
        byHero: true,
      });
      grenadeCharges = 1;
      grenadeRecharge = 1.4;
      hero.sx = 1.16;
      hero.sy = 0.88;
    } else if (name === "bomb") {
      place(
        {
          bombs: [{ dx: 0 }],
          pickups: [{ dx: -70, dy: 76, kind: "sushi" }],
        },
        460,
        "bombSingle",
      );
      for (i = 0; i < obstacles.length; i++)
        if (obstacles[i].type === "bomb") obstacles[i].fuse = 0.5;
    } else if (name === "grav") {
      place(
        {
          blocks: [
            { dx: 300, ceil: 1, above: 0, h: 64 },
            { dx: 364, ceil: 1, above: 0, h: 64 },
            { dx: 428, ceil: 1, above: 0, h: 64 },
          ],
          spikes: [{ dx: 720, w: 48, h: 46, ceil: true }],
          gravs: [
            { dx: 40, dir: -1 },
            { dx: 1000, dir: 1 },
          ],
          rails: [{ dx: 40, w: 998 }],
          pickups: [
            { dx: 180, dy: 420, kind: "sushi" },
            { dx: 530, dy: 350, kind: "sushi" },
          ],
        },
        0,
        "gravityRun",
      );
      gravityDir = -1;
      hero.grounded = false;
      hero.support = null;
      hero.x = 175;
      hero.y = CEIL_Y + R.heroHalfHeight;
    } else if (name === "water") {
      place(
        {
          waters: [{ dx: 0, w: 1150 }],
          spikes: [
            { dx: 200, w: 48, h: 64 },
            { dx: 520, w: 48, h: 66 },
            { dx: 840, w: 48, h: 64 },
          ],
          pickups: [
            { dx: 120, dy: 124, kind: "sushi" },
            { dx: 240, dy: 124, kind: "sushi" },
            { dx: 360, dy: 124, kind: "sushi" },
            { dx: 480, dy: 124, kind: "sushi" },
            { dx: 600, dy: 124, kind: "sushi" },
          ],
        },
        30,
        "waterSwim",
      );
      hero.swim = true;
      hero.grounded = false;
      hero.x = 175;
      hero.y = GY - WATER_SURFACE + 52;
    } else if (name === "wing") {
      place(
        {
          saws: [
            { dx: 460, above: 100, r: 32 },
            { dx: 760, above: 380, r: 32 },
          ],
          pickups: [
            { dx: 40, dy: 70, kind: "wing" },
            { dx: 180, dy: 150, kind: "sushi" },
            { dx: 300, dy: 220, kind: "sushi" },
            { dx: 420, dy: 280, kind: "sushi" },
            { dx: 540, dy: 280, kind: "sushi" },
          ],
        },
        120,
        "wingRun",
      );
      hero.flight = 3.0;
      hero.grounded = false;
      hero.x = 175;
      hero.y = 300;
      buddy.bomber = 6;
      buddy.bomberTick = 0.6;
    } else if (name === "enemies") {
      place(
        {
          enemies: [
            { dx: 0, kind: "roller" },
            { dx: 230, kind: "drone" },
            { dx: 470, kind: "hopper" },
            { dx: 700, kind: "roller" },
          ],
          pickups: [
            { dx: 110, dy: 70, kind: "wing" },
            { dx: 560, dy: 76, kind: "buddy" },
            { dx: 640, dy: 76, kind: "ammo" },
          ],
        },
        150,
        "enemies",
      );
      for (i = 0; i < obstacles.length; i++) {
        e = obstacles[i];
        if (e.type === "enemy" && e.kind === "drone") e.y = GY - 200;
        if (e.type === "enemy" && e.kind === "hopper") e.y = e.baseY - 40;
      }
      bubble = 1;
      buddy.magnet = 6;
    } else if (name === "crumble") {
      place(
        {
          blocks: [
            { dx: 0, above: 0, h: 64, crumble: 1 },
            { dx: 64, above: 0, h: 64, crumble: 1 },
            { dx: 128, above: 0, h: 64, crumble: 1 },
            { dx: 292, above: 0, h: 64, crumble: 1 },
            { dx: 356, above: 0, h: 64, crumble: 1 },
            { dx: 420, above: 0, h: 64, crumble: 1 },
          ],
          spikes: [
            { dx: 245, w: 48, h: 44 },
            { dx: 538, w: 48, h: 44 },
          ],
          pickups: [
            { dx: 96, dy: 116, kind: "sushi" },
            { dx: 356, dy: 116, kind: "sushi" },
          ],
        },
        330,
        "crumbleBridge",
      );
      for (i = 0; i < obstacles.length; i++) {
        if (obstacles[i].type === "block" && obstacles[i].crumble) {
          armCrumbleDeck(obstacles[i]);
          if (obstacles[i].x < 900) {
            obstacles[i].crumbleT = 0.27;
          } else {
            obstacles[i].crumbleT = 0;
          }
        }
      }
    } else if (name === "patrol") {
      place(
        {
          saws: [
            {
              dx: 60,
              above: 44,
              r: 28,
              slideAmp: 60,
              slidePeriod: 1.5,
              slidePhase: 0.5,
            },
            {
              dx: 420,
              above: 44,
              r: 28,
              slideAmp: 56,
              slidePeriod: 1.65,
              slidePhase: 2.1,
            },
            {
              dx: 780,
              above: 44,
              r: 28,
              slideAmp: 72,
              slidePeriod: 1.8,
              slidePhase: 3.4,
            },
          ],
          blocks: [],
          spikes: [],
          pickups: [
            { dx: 30, dy: 112, kind: "sushi" },
            { dx: 88, dy: 150, kind: "sushi" },
            { dx: 142, dy: 112, kind: "sushi" },
            { dx: 392, dy: 112, kind: "gem" },
            { dx: 448, dy: 150, kind: "gem" },
            { dx: 504, dy: 112, kind: "sushi" },
            { dx: 752, dy: 112, kind: "sushi" },
            { dx: 808, dy: 150, kind: "dashcell" },
            { dx: 864, dy: 112, kind: "sushi" },
          ],
        },
        250,
        "sawPatrol",
      );
    } else if (name === "hint") {
      hintToast = { key: "slide", t: 2.3 };
      place(
        {
          bars: [{ dx: 0, w: 350 }],
          pickups: [
            { dx: 40, dy: 36, kind: "sushi" },
            { dx: 170, dy: 36, kind: "sushi" },
            { dx: 300, dy: 36, kind: "sushi" },
          ],
        },
        400,
        "slideBar",
      );
      hero.slide = 1;
      hero.sliding = true;
      hero.x = 470;
    } else if (name === "dash") {
      place(
        {
          pits: [{ dx: 330, w: 560, gate: 1 }],
          pickups: [
            { dx: 360, dy: 110, kind: "gem" },
            { dx: 470, dy: 110, kind: "gem" },
            { dx: 580, dy: 110, kind: "gem" },
            { dx: 690, dy: 110, kind: "gem" },
            { dx: 800, dy: 110, kind: "gem" },
          ],
        },
        60,
        "dashGate",
      );
      dashTimer = DASH_DUR * 0.8;
      invuln = 1;
      for (i = 0; i < 7; i++) {
        dashTrail.push({
          x: hero.x - i * 14,
          y: hero.y,
          age: i * 0.035,
          life: 0.3,
          sx: 1.35,
          sy: 0.84,
        });
      }
      for (i = 0; i < 26; i++) {
        dashStreaks.push({
          x: hero.x + rand(-260, 60),
          y: hero.y + rand(-70, 70),
          len: rand(130, 300),
          w: rand(2, 5.5),
          life: 0.3,
          age: rand(0, 0.1),
          col: i % 3 ? "#2bb3f0" : "#ffffff",
        });
      }
    } else if (name === "finish_far" || name === "finish_near") {
      gateShown = true;
      gateRemaining = name === "finish_far" ? 2100 : 760;
      trackLen = dist + gateRemaining;
      phase = "playing";
    }
  }

  // Fullscreen changes: resize the canvas and refresh the toggle icons.
  try {
    document.addEventListener("fullscreenchange", function () {
      try {
        resize();
      } catch (e) {
        /* ignore */
      }
      refreshFullscreenUI();
      syncTouchControls();
    });
    document.addEventListener("webkitfullscreenchange", function () {
      try {
        resize();
      } catch (e) {
        /* ignore */
      }
      refreshFullscreenUI();
      syncTouchControls();
    });
  } catch (e) {
    /* ignore */
  }

  // Boot
  try {
    if (typeof console !== "undefined" && console.info)
      console.info("Pandacorn Dash build " + BUILD_ID);
  } catch (e) {
    /* ignore */
  }
  loadProgress();
  loadCustom();
  loadSavedChars();
  // Warm the embedded display fonts so canvas text uses them right away.
  try {
    if (document.fonts && document.fonts.load) {
      document.fonts.load("700 20px Fredoka");
      document.fonts.load("700 20px Vazirmatn", "\u0627");
    }
  } catch (e) {
    /* ignore */
  }
  initDeviceDetection();
  initDesignUI();
  initRaceUI();
  initTouchUI();
  initTitleChrome();
  initEditorUI();
  pickedLevel = Math.min(LEVELS.length - 1, cleared);
  loadImage("hero", ASSETS.hero);
  loadImage("pickup", ASSETS.pickup);
  loadImage("fly", ASSETS.fly);
  loadImage("pineapple", ASSETS.pineapple);
  loadImage("block", ASSETS.block);
  loadImage("background", ASSETS.background);
  loadImage("slice", ASSETS.slice);
  loadImage("wand", ASSETS.wand);
  loadImage("star", ASSETS.star);
  loadImage("die", ASSETS.die);
  loadImage("sax", ASSETS.sax);
  imageSettled();
  resize();
  hero.x = 280;
  hero.y = GY - R.heroHalfHeight;
  window.addEventListener("resize", resize);
  requestAnimationFrame(frame);
  try {
    var shotM = ((window.location && window.location.search) || "").match(
      /[?&]shot=([\w-]+)/,
    );
    if (shotM)
      setTimeout(function () {
        startShotScene(shotM[1]);
      }, 60);
  } catch (err) {
    /* ignore */
  }
})();
