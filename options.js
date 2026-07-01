/**
 * options.js
 */

const BUCKET_COLOR_VAR = {
  morning: "--accent-dawn",
  afternoon: "--accent-day",
  evening: "--accent-dusk",
  night: "--accent-night"
};

function formatSyncStatus(catalog) {
  if (catalog.error) return `Sync error: ${catalog.error}`;
  if (!catalog.fetchedAt) return "Not connected";
  const mins = Math.round((Date.now() - catalog.fetchedAt) / 60000);
  const when = mins < 1 ? "just now" : mins < 60 ? `${mins}m ago` : `${Math.round(mins / 60)}h ago`;
  return `${catalog.count} track${catalog.count === 1 ? "" : "s"} · last synced ${when}`;
}

function renderRangeRows(ranges) {
  const wrap = document.getElementById("rangeRows");
  wrap.innerHTML = "";
  for (const [name, [start, end]] of Object.entries(ranges)) {
    const row = document.createElement("div");
    row.className = "range-row";
    row.innerHTML = `
      <span class="swatch" style="background:var(${BUCKET_COLOR_VAR[name] || "--accent-dawn"})"></span>
      <span class="name">${name}</span>
      <input type="number" min="0" max="23" data-bucket="${name}" data-edge="start" value="${start}" />
      <span class="to">to</span>
      <input type="number" min="0" max="23" data-bucket="${name}" data-edge="end" value="${end}" />
    `;
    wrap.appendChild(row);
  }
}

function readRangeRows() {
  const ranges = {};
  document.querySelectorAll("#rangeRows .range-row").forEach((row) => {
    const inputs = row.querySelectorAll("input");
    const bucket = inputs[0].dataset.bucket;
    ranges[bucket] = [parseInt(inputs[0].value, 10), parseInt(inputs[1].value, 10)];
  });
  return ranges;
}

function renderTrackTable(tracks) {
  const body = document.getElementById("trackTableBody");
  body.innerHTML = "";
  if (!tracks || tracks.length === 0) {
    body.innerHTML = `<tr class="empty-row"><td colspan="3">No tracks synced yet.</td></tr>`;
    return;
  }
  for (const t of tracks) {
    const tr = document.createElement("tr");
    const tagsHtml = (t.tags || []).map((tag) => `<span class="mini-tag">${escapeHtml(tag)}</span>`).join("");
    tr.innerHTML = `
      <td>${escapeHtml(t.title || t.id || "Untitled")}</td>
      <td>${tagsHtml}</td>
      <td><a href="${escapeHtml(t.url)}" target="_blank" rel="noopener">${truncate(t.url, 40)}</a></td>
    `;
    body.appendChild(tr);
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function truncate(str, n) {
  if (!str) return "";
  return str.length > n ? str.slice(0, n - 1) + "…" : str;
}

async function loadAll() {
  const res = await chrome.runtime.sendMessage({ type: "GET_STATE" });
  if (!res || !res.ok) return;
  const { catalog, ranges, prefs } = res.snapshot;

  const url = await chrome.storage.local.get("catalogUrl");
  document.getElementById("catalogUrl").value = url.catalogUrl || "";
  document.getElementById("catalogStatus").textContent = formatSyncStatus(catalog);
  document.getElementById("refreshInterval").value = prefs.refreshIntervalMin;

  renderRangeRows(ranges);

  const fullCatalog = await chrome.storage.local.get("catalog");
  renderTrackTable((fullCatalog.catalog || {}).tracks || []);
}

document.getElementById("saveCatalogUrl").addEventListener("click", async () => {
  const url = document.getElementById("catalogUrl").value.trim();
  document.getElementById("catalogStatus").textContent = "Syncing…";
  const res = await chrome.runtime.sendMessage({ type: "SET_CATALOG_URL", url });
  await loadAll();
  if (res && !res.ok) {
    document.getElementById("catalogStatus").textContent = `Sync error: ${res.error}`;
  }
});

document.getElementById("refreshNow").addEventListener("click", async () => {
  document.getElementById("catalogStatus").textContent = "Syncing…";
  await chrome.runtime.sendMessage({ type: "REFRESH_CATALOG" });
  await loadAll();
});

document.getElementById("saveRanges").addEventListener("click", async () => {
  const ranges = readRangeRows();
  await chrome.runtime.sendMessage({ type: "SET_TIME_RANGES", ranges });
  const btn = document.getElementById("saveRanges");
  const original = btn.textContent;
  btn.textContent = "Saved";
  setTimeout(() => (btn.textContent = original), 1200);
});

document.getElementById("saveInterval").addEventListener("click", async () => {
  const minutes = parseInt(document.getElementById("refreshInterval").value, 10) || 30;
  await chrome.runtime.sendMessage({ type: "SET_REFRESH_INTERVAL", minutes });
  const btn = document.getElementById("saveInterval");
  const original = btn.textContent;
  btn.textContent = "Saved";
  setTimeout(() => (btn.textContent = original), 1200);
});

loadAll();
