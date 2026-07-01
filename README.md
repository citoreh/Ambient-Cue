# Ambient Cue

A Chrome extension that plays background music matched to the time of day,
and optionally your activity or job — pulled from a track catalog you host
and update yourself.

## How it works

- **Catalog**: a JSON file you host anywhere (Vercel, GitHub raw, a plain
  static bucket). It lists your tracks, each with a `url` (MP4/M4A audio)
  and a list of `tags`. See `catalog.sample.json` for the shape.
- **Context**: the extension computes the current time-of-day bucket
  (morning / afternoon / evening / night, ranges you can edit) and, in
  Manual mode, whatever activity/job you've picked in the popup.
- **Selection**: on each track change it scores every track by how many of
  its tags overlap the current context, and picks randomly among the
  highest-scoring tracks (avoiding immediate repeats). If nothing matches,
  it falls back to tracks marked `"default": true`, or the whole catalog.
- **Playback**: happens in a hidden offscreen document, so music keeps
  playing while the popup is closed and while you browse.
- **Sync**: the catalog re-fetches on a timer (default every 30 minutes,
  configurable in Settings) — add or edit tracks in your hosted JSON file
  and they'll show up on the next sync, no extension update needed.

## Load it in Chrome

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select this folder
4. Click the Ambient Cue icon, then the gear icon to open Settings
5. Paste the URL of your hosted catalog JSON and click **Save & sync**

## Catalog JSON shape

```json
{
  "tracks": [
    {
      "id": "morning-01",
      "title": "Track title",
      "url": "https://your-host.example.com/audio/morning-01.mp4",
      "tags": ["morning", "coding", "developer"],
      "default": false
    }
  ]
}
```

- `id` — stable unique string. Keep it stable across edits so "currently
  playing" survives a re-sync.
- `tags` — free-form strings. The four time-of-day bucket names
  (`morning`, `afternoon`, `evening`, `night` by default) double as tags;
  everything else is offered as both an Activity and a Job option in the
  popup's Manual mode, since the catalog doesn't separate those two
  structurally — tag a track `developer` or `deep-work`, whichever reads
  more naturally for you, and it'll appear in both dropdowns.
- `default: true` — marks a track as a fallback if nothing else matches.

## Notes on hosting

- The JSON and every track URL need to be reachable over plain HTTPS with
  no login — the extension can't authenticate to fetch them.
- CORS: most static hosts (Vercel, GitHub Pages, S3/Cloudflare R2 with
  public read) work fine as-is. If you see sync errors, check the response
  headers on the JSON file first.
- `.mp4` files with AAC audio play fine in Chrome's `<audio>` element —
  no video track needed, audio-only MP4 is fine.

## Files

| File | Role |
|---|---|
| `manifest.json` | Extension manifest (MV3) |
| `background.js` | Service worker — state, catalog sync, track selection |
| `offscreen.html` / `offscreen.js` | Hidden document that actually plays audio |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup — now playing, transport, mode toggle |
| `options.html` / `options.css` / `options.js` | Settings page — catalog URL, time ranges, library preview |
| `common.js` | Shared constants + selection logic, used by both the worker and the UI |
| `catalog.sample.json` | Example catalog to copy as a starting point |

## Extending later

- Want activity/job to be tagged separately instead of sharing one pool?
  Split `tags` in the schema into `tags`, `activities`, `jobs` and update
  `scoreTrack()` / `uniqueTagsByKind()` in `common.js` + `background.js`
  accordingly — the rest of the app doesn't need to change.
- Want auto-detected activity (e.g. from the active tab's domain) instead
  of manual selection? That would live in `background.js`, reading
  `chrome.tabs` (needs the `tabs` permission) and feeding a guessed
  activity into `resolveContext()`.
