/**
 * common.js
 * Shared constants + pure helper functions.
 * Loaded via importScripts() in the service worker, and via <script> tags
 * in popup.html / options.html — so this must stay plain, non-module JS.
 */

const STORAGE_KEYS = {
  CATALOG_URL: "catalogUrl",
  CATALOG: "catalog",
  TIME_RANGES: "timeRanges",
  PREFS: "prefs",
  PLAYER_STATE: "playerState"
};

const DEFAULT_TIME_RANGES = {
  // [startHour, endHour), 24h clock. "night" wraps past midnight.
  morning: [5, 11],
  afternoon: [11, 17],
  evening: [17, 21],
  night: [21, 5]
};

const DEFAULT_PREFS = {
  mode: "auto", // "auto" | "manual"
  manualTimeOfDay: null,
  manualActivity: null,
  manualJob: null,
  volume: 0.7,
  refreshIntervalMin: 30
};

const DEFAULT_PLAYER_STATE = {
  currentTrackId: null,
  playing: false,
  recentIds: []
};

/** Which time-of-day bucket the given hour (0-23) falls into. */
function hourToTimeOfDay(hour, ranges) {
  for (const [name, [start, end]] of Object.entries(ranges)) {
    if (start < end) {
      if (hour >= start && hour < end) return name;
    } else {
      // wraps past midnight, e.g. night: [21, 5]
      if (hour >= start || hour < end) return name;
    }
  }
  return null;
}

function autoTimeOfDay(ranges) {
  const hour = new Date().getHours();
  return hourToTimeOfDay(hour, ranges);
}

/**
 * Resolve the active {timeOfDay, activity, job} context given current
 * prefs. In "manual" mode each field falls back to its auto value only if
 * the user hasn't set a manual value for that specific field.
 */
function resolveContext(prefs, ranges) {
  const auto = autoTimeOfDay(ranges);
  if (prefs.mode !== "manual") {
    return { timeOfDay: auto, activity: null, job: null };
  }
  return {
    timeOfDay: prefs.manualTimeOfDay || auto,
    activity: prefs.manualActivity || null,
    job: prefs.manualJob || null
  };
}

/**
 * Score a track against the current context by counting tag overlaps.
 * Tracks with a "default": true flag are always eligible as a fallback.
 */
function scoreTrack(track, context) {
  const wanted = [context.timeOfDay, context.activity, context.job].filter(Boolean);
  if (wanted.length === 0) return 0;
  const tags = (track.tags || []).map((t) => String(t).toLowerCase());
  let score = 0;
  for (const w of wanted) {
    if (tags.includes(String(w).toLowerCase())) score += 1;
  }
  return score;
}

/**
 * Pick the next track to play: highest tag-overlap score, avoiding the
 * most recently played tracks when a choice is available.
 */
function selectTrack(tracks, context, recentIds) {
  if (!tracks || tracks.length === 0) return null;

  const scored = tracks.map((t) => ({ track: t, score: scoreTrack(t, context) }));
  const maxScore = Math.max(...scored.map((s) => s.score));

  let pool;
  if (maxScore > 0) {
    pool = scored.filter((s) => s.score === maxScore).map((s) => s.track);
  } else {
    // Nothing matched — fall back to tracks explicitly marked default,
    // or the whole catalog if nothing is marked.
    const defaults = tracks.filter((t) => t.default);
    pool = defaults.length > 0 ? defaults : tracks;
  }

  const fresh = pool.filter((t) => !recentIds.includes(t.id));
  const finalPool = fresh.length > 0 ? fresh : pool;

  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

/** Collect unique tag values from a catalog, useful for populating dropdowns. */
function collectTags(tracks) {
  const set = new Set();
  for (const t of tracks || []) {
    for (const tag of t.tags || []) set.add(tag);
  }
  return Array.from(set).sort();
}

// UMD-ish export so this works both via importScripts (service worker,
// where these become globals automatically) and if ever bundled.
if (typeof module !== "undefined") {
  module.exports = {
    STORAGE_KEYS,
    DEFAULT_TIME_RANGES,
    DEFAULT_PREFS,
    DEFAULT_PLAYER_STATE,
    hourToTimeOfDay,
    autoTimeOfDay,
    resolveContext,
    scoreTrack,
    selectTrack,
    collectTags
  };
}
