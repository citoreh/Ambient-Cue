/**
 * background.js
 * MV3 service worker. Owns all state and decision-making:
 *  - fetches/caches the remote track catalog
 *  - resolves the current context (time of day / activity / job)
 *  - picks tracks and drives the offscreen document that actually plays audio
 *  - talks to popup.js / options.js over chrome.runtime messaging
 */

importScripts("common.js");

const OFFSCREEN_URL = "offscreen.html";
const CATALOG_ALARM = "ambient-cue-catalog-refresh";

// ---------- storage helpers ----------

async function getStored(key, fallback) {
  const result = await chrome.storage.local.get(key);
  return result[key] !== undefined ? result[key] : fallback;
}

async function setStored(key, value) {
  await chrome.storage.local.set({ [key]: value });
}

async function getPrefs() {
  return getStored(STORAGE_KEYS.PREFS, DEFAULT_PREFS);
}

async function getTimeRanges() {
  return getStored(STORAGE_KEYS.TIME_RANGES, DEFAULT_TIME_RANGES);
}

async function getCatalog() {
  return getStored(STORAGE_KEYS.CATALOG, { tracks: [], fetchedAt: null, error: null });
}

async function getPlayerState() {
  return getStored(STORAGE_KEYS.PLAYER_STATE, DEFAULT_PLAYER_STATE);
}

// ---------- offscreen document management ----------

async function ensureOffscreenDocument() {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"]
  });
  if (existing.length > 0) return;

  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: ["AUDIO_PLAYBACK"],
    justification: "Plays the current ambient background-music track."
  });
}

async function sendToOffscreen(message) {
  await ensureOffscreenDocument();
  return chrome.runtime.sendMessage({ target: "offscreen", ...message });
}

// ---------- catalog sync ----------

async function refreshCatalog() {
  const url = await getStored(STORAGE_KEYS.CATALOG_URL, "");
  if (!url) {
    await setStored(STORAGE_KEYS.CATALOG, { tracks: [], fetchedAt: null, error: "No catalog URL set." });
    return { ok: false, error: "No catalog URL set." };
  }
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const tracks = Array.isArray(data.tracks) ? data.tracks : [];
    await setStored(STORAGE_KEYS.CATALOG, {
      tracks,
      fetchedAt: Date.now(),
      error: null
    });
    broadcastState();
    return { ok: true, count: tracks.length };
  } catch (err) {
    const catalog = await getCatalog();
    await setStored(STORAGE_KEYS.CATALOG, {
      ...catalog,
      error: String(err.message || err)
    });
    return { ok: false, error: String(err.message || err) };
  }
}

async function scheduleCatalogAlarm() {
  const prefs = await getPrefs();
  chrome.alarms.create(CATALOG_ALARM, {
    periodInMinutes: Math.max(5, prefs.refreshIntervalMin || 30)
  });
}

// ---------- playback control ----------

async function playContextualTrack({ forceNew = false } = {}) {
  const [catalog, prefs, ranges, state] = await Promise.all([
    getCatalog(),
    getPrefs(),
    getTimeRanges(),
    getPlayerState()
  ]);

  if (!catalog.tracks || catalog.tracks.length === 0) {
    return { ok: false, error: "Catalog is empty. Set a catalog URL in options and refresh." };
  }

  const context = resolveContext(prefs, ranges);

  let track;
  if (!forceNew && state.currentTrackId) {
    track = catalog.tracks.find((t) => t.id === state.currentTrackId);
  }
  if (!track) {
    track = selectTrack(catalog.tracks, context, state.recentIds || []);
  }
  if (!track) {
    return { ok: false, error: "No track matched the current context." };
  }

  const recentIds = [track.id, ...(state.recentIds || [])].filter((v, i, a) => a.indexOf(v) === i).slice(0, 5);

  await setStored(STORAGE_KEYS.PLAYER_STATE, {
    currentTrackId: track.id,
    playing: true,
    recentIds
  });

  await sendToOffscreen({ type: "PLAY", url: track.url, volume: prefs.volume });
  broadcastState();
  return { ok: true, track };
}

async function pausePlayback() {
  await sendToOffscreen({ type: "PAUSE" });
  const state = await getPlayerState();
  await setStored(STORAGE_KEYS.PLAYER_STATE, { ...state, playing: false });
  broadcastState();
}

async function resumePlayback() {
  const state = await getPlayerState();
  if (!state.currentTrackId) {
    return playContextualTrack();
  }
  await sendToOffscreen({ type: "RESUME" });
  await setStored(STORAGE_KEYS.PLAYER_STATE, { ...state, playing: true });
  broadcastState();
}

async function nextTrack() {
  return playContextualTrack({ forceNew: true });
}

async function setVolume(volume) {
  const prefs = await getPrefs();
  await setStored(STORAGE_KEYS.PREFS, { ...prefs, volume });
  await sendToOffscreen({ type: "SET_VOLUME", volume });
}

// ---------- state broadcasting to popup ----------

async function buildStateSnapshot() {
  const [catalog, prefs, ranges, playerState] = await Promise.all([
    getCatalog(),
    getPrefs(),
    getTimeRanges(),
    getPlayerState()
  ]);
  const context = resolveContext(prefs, ranges);
  const currentTrack = catalog.tracks.find((t) => t.id === playerState.currentTrackId) || null;
  return {
    catalog: { count: catalog.tracks.length, fetchedAt: catalog.fetchedAt, error: catalog.error },
    prefs,
    ranges,
    context,
    playerState,
    currentTrack,
    tagOptions: uniqueTagsByKind(catalog.tracks)
  };
}

// Best-effort split of the flat tag pool into activity/job/time buckets by
// comparing against the known time-of-day bucket names; anything else is
// offered under both activity + job pickers since the catalog doesn't
// separate them structurally.
function uniqueTagsByKind(tracks) {
  const all = collectTags(tracks);
  const timeNames = new Set(Object.keys(DEFAULT_TIME_RANGES));
  const rest = all.filter((t) => !timeNames.has(t.toLowerCase()));
  return { activities: rest, jobs: rest, timesOfDay: all.filter((t) => timeNames.has(t.toLowerCase())) };
}

async function broadcastState() {
  const snapshot = await buildStateSnapshot();
  chrome.runtime.sendMessage({ target: "popup", type: "STATE", snapshot }).catch(() => {
    // popup not open — fine to ignore
  });
}

// ---------- message routing ----------

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true; // keep channel open for async response
});

async function handleMessage(message) {
  if (!message || !message.type) return { ok: false, error: "No message type." };

  switch (message.type) {
    case "GET_STATE":
      return { ok: true, snapshot: await buildStateSnapshot() };

    case "PLAY_PAUSE": {
      const state = await getPlayerState();
      if (state.playing) await pausePlayback();
      else await resumePlayback();
      return { ok: true };
    }

    case "NEXT":
      return nextTrack();

    case "SET_MODE": {
      const prefs = await getPrefs();
      await setStored(STORAGE_KEYS.PREFS, { ...prefs, mode: message.mode });
      broadcastState();
      return { ok: true };
    }

    case "SET_MANUAL": {
      const prefs = await getPrefs();
      await setStored(STORAGE_KEYS.PREFS, {
        ...prefs,
        manualTimeOfDay: message.timeOfDay ?? prefs.manualTimeOfDay,
        manualActivity: message.activity ?? prefs.manualActivity,
        manualJob: message.job ?? prefs.manualJob
      });
      broadcastState();
      return { ok: true };
    }

    case "SET_VOLUME":
      await setVolume(message.volume);
      return { ok: true };

    case "SET_CATALOG_URL":
      await setStored(STORAGE_KEYS.CATALOG_URL, message.url);
      return refreshCatalog();

    case "REFRESH_CATALOG":
      return refreshCatalog();

    case "SET_TIME_RANGES":
      await setStored(STORAGE_KEYS.TIME_RANGES, message.ranges);
      broadcastState();
      return { ok: true };

    case "SET_REFRESH_INTERVAL": {
      const prefs = await getPrefs();
      await setStored(STORAGE_KEYS.PREFS, { ...prefs, refreshIntervalMin: message.minutes });
      await scheduleCatalogAlarm();
      return { ok: true };
    }

    case "TRACK_ENDED":
      return nextTrack();

    case "TRACK_ERROR":
      // Skip a bad URL rather than getting stuck.
      return nextTrack();

    default:
      return { ok: false, error: `Unknown message type: ${message.type}` };
  }
}

// ---------- lifecycle ----------

chrome.runtime.onInstalled.addListener(async () => {
  const url = await getStored(STORAGE_KEYS.CATALOG_URL, "");
  if (url) await refreshCatalog();
  await scheduleCatalogAlarm();
});

chrome.runtime.onStartup.addListener(async () => {
  await scheduleCatalogAlarm();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === CATALOG_ALARM) refreshCatalog();
});
