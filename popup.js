/**
 * popup.js
 */

const BUCKET_COLOR_VAR = {
  morning: "--accent-dawn",
  afternoon: "--accent-day",
  evening: "--accent-dusk",
  night: "--accent-night"
};

const svgNS = "http://www.w3.org/2000/svg";

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  // Handles wrap (e.g. 340deg -> 30deg) by normalizing sweep.
  let sweep = endAngle - startAngle;
  if (sweep < 0) sweep += 360;
  const end = startAngle + sweep;
  const start = polarToCartesian(cx, cy, r, startAngle);
  const stop = polarToCartesian(cx, cy, r, end);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${stop.x} ${stop.y}`;
}

function hourToAngle(hour, minute = 0) {
  return ((hour + minute / 60) / 24) * 360;
}

function renderArc(ranges, currentBucket) {
  const svg = document.getElementById("dayArc");
  svg.innerHTML = "";
  const cx = 100, cy = 100, r = 82;

  for (const [name, [start, end]] of Object.entries(ranges)) {
    const startAngle = hourToAngle(start);
    const endAngle = hourToAngle(end);
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", describeArc(cx, cy, r, startAngle, endAngle));
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", `var(${BUCKET_COLOR_VAR[name] || "--accent-dawn"})`);
    path.setAttribute("stroke-width", name === currentBucket ? "10" : "7");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("opacity", name === currentBucket ? "1" : "0.45");
    svg.appendChild(path);
  }

  const now = new Date();
  const dotAngle = hourToAngle(now.getHours(), now.getMinutes());
  const dot = polarToCartesian(cx, cy, r, dotAngle);
  const dotEl = document.createElementNS(svgNS, "circle");
  dotEl.setAttribute("cx", dot.x);
  dotEl.setAttribute("cy", dot.y);
  dotEl.setAttribute("r", 5);
  dotEl.setAttribute("fill", "var(--text)");
  svg.appendChild(dotEl);

  document.getElementById("clockTime").textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
  document.getElementById("clockBucket").textContent = currentBucket || "—";
}

function renderTagChips(track, context) {
  const wrap = document.getElementById("trackTags");
  wrap.innerHTML = "";
  if (!track || !track.tags) return;
  const wanted = new Set([context.timeOfDay, context.activity, context.job].filter(Boolean).map((v) => v.toLowerCase()));
  for (const tag of track.tags) {
    const chip = document.createElement("span");
    chip.className = "tag-chip" + (wanted.has(tag.toLowerCase()) ? " match" : "");
    chip.textContent = tag;
    wrap.appendChild(chip);
  }
}

function populateSelect(select, options, selected) {
  const currentVal = selected || "";
  const placeholder = select.options[0]; // keep "Auto"/"Any" first option
  select.innerHTML = "";
  select.appendChild(placeholder);
  for (const opt of options) {
    const el = document.createElement("option");
    el.value = opt;
    el.textContent = opt;
    select.appendChild(el);
  }
  select.value = currentVal;
}

function formatSyncStatus(catalog) {
  if (catalog.error) return `Sync error: ${catalog.error}`;
  if (!catalog.fetchedAt) return "No library connected";
  const mins = Math.round((Date.now() - catalog.fetchedAt) / 60000);
  const when = mins < 1 ? "just now" : mins < 60 ? `${mins}m ago` : `${Math.round(mins / 60)}h ago`;
  return `${catalog.count} track${catalog.count === 1 ? "" : "s"} · synced ${when}`;
}

let lastSnapshot = null;

function render(snapshot) {
  lastSnapshot = snapshot;
  const { prefs, ranges, context, playerState, currentTrack, catalog, tagOptions } = snapshot;

  renderArc(ranges, context.timeOfDay);

  document.getElementById("trackTitle").textContent = currentTrack ? currentTrack.title : "Nothing yet";
  renderTagChips(currentTrack, context);

  document.getElementById("iconPlay").style.display = playerState.playing ? "none" : "block";
  document.getElementById("iconPause").style.display = playerState.playing ? "block" : "none";

  document.getElementById("volume").value = prefs.volume;

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === prefs.mode);
  });
  document.getElementById("manualPanel").hidden = prefs.mode !== "manual";

  const opts = tagOptions.activities ? tagOptions : { activities: [], jobs: [], timesOfDay: [] };
  populateSelect(document.getElementById("selTime"), Object.keys(ranges), prefs.manualTimeOfDay);
  populateSelect(document.getElementById("selActivity"), opts.activities || [], prefs.manualActivity);
  populateSelect(document.getElementById("selJob"), opts.jobs || [], prefs.manualJob);

  document.getElementById("catalogStatus").textContent = formatSyncStatus(catalog);
}

async function refreshState() {
  const res = await chrome.runtime.sendMessage({ type: "GET_STATE" });
  if (res && res.ok) render(res.snapshot);
}

// ---------- wire up controls ----------

document.getElementById("openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());
document.getElementById("manageLink").addEventListener("click", () => chrome.runtime.openOptionsPage());

document.getElementById("playPause").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "PLAY_PAUSE" });
  refreshState();
});

document.getElementById("skip").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "NEXT" });
  refreshState();
});

document.getElementById("volume").addEventListener("input", (e) => {
  chrome.runtime.sendMessage({ type: "SET_VOLUME", volume: parseFloat(e.target.value) });
});

document.getElementById("modeToggle").addEventListener("click", async (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  await chrome.runtime.sendMessage({ type: "SET_MODE", mode: btn.dataset.mode });
  refreshState();
});

function wireManualSelect(id, key) {
  document.getElementById(id).addEventListener("change", async (e) => {
    await chrome.runtime.sendMessage({ type: "SET_MANUAL", [key]: e.target.value || null });
    refreshState();
  });
}
wireManualSelect("selTime", "timeOfDay");
wireManualSelect("selActivity", "activity");
wireManualSelect("selJob", "job");

chrome.runtime.onMessage.addListener((message) => {
  if (message.target === "popup" && message.type === "STATE") {
    render(message.snapshot);
  }
});

refreshState();
// Keep the clock + "now" dot moving while the popup is open.
setInterval(() => {
  if (lastSnapshot) renderArc(lastSnapshot.ranges, lastSnapshot.context.timeOfDay);
}, 30000);
