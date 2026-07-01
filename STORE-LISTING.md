# Chrome Web Store — listing copy

Paste these directly into the Developer Dashboard fields. Everything here is
written to match exactly what the extension does — reviewers cross-check
this copy against your manifest permissions and your privacy policy, so
don't embellish it later without updating all three together.

---

## Store listing tab

**Extension name** (also set in `manifest.json` → `name`)
```
Ambient Cue — Time-Based Music Player
```

**Summary** (132 characters max — shown in search results)
```
Background music matched to the time of day, your activity, or job — from a track library you host and update yourself.
```

**Category**
```
Productivity
```
(Workflow & Planning is a reasonable secondary fit if you want to test which performs better later — the dashboard only allows one at a time.)

**Language**
```
English
```

**Detailed description**
```
Ambient Cue plays background music that matches the current time of day —
and, when you want more control, your activity or job — pulled from a
track catalog you host and update yourself.

HOW IT WORKS
• Auto mode reads the current hour and maps it to a time-of-day bucket
  you define (morning, afternoon, evening, night).
• Manual mode lets you pin the time-of-day, activity, or job directly,
  independent of the clock.
• Every track in your catalog carries tags. Ambient Cue scores tracks
  against the current context and plays the best match, avoiding
  immediate repeats.

YOUR LIBRARY, YOUR RULES
There's no bundled music service. You host a small JSON file listing your
own MP4/M4A track URLs and tags — on Vercel, GitHub, S3, or anywhere else
— and Ambient Cue re-checks it on a timer you control. Add a track, tag
it, and it shows up on the next sync. Nothing is uploaded, transcoded, or
routed through a third party.

FEATURES
• Day-arc clock showing your custom time-of-day ranges at a glance
• Auto-by-default playback with one-click Manual override
• Plays in the background — no need to keep the popup open
• Configurable sync interval and time-of-day boundaries
• Read-only library preview so you can confirm what's synced

Ambient Cue does not collect, sell, or transmit personal data. Full
details are in the privacy policy linked on this page.
```

**Screenshots** (1280×800, up to 5)
```
store-assets/final/screenshot-1-popup-1280x800.png
store-assets/final/screenshot-2-options-1280x800.png
store-assets/final/screenshot-3-manual-1280x800.png
```

**Small promo tile** (440×280, required for good placement)
```
store-assets/final/promo-tile-440x280.png
```

**Marquee promo tile** (1400×560, optional)
```
store-assets/final/marquee-1400x560.png
```

**Official URL / Homepage**
```
<your deployed landing page URL>/index.html
```

**Support URL**
```
<your deployed landing page URL>/index.html#faq  (or an email/support link of your choice)
```

---

## Privacy practices tab

**Single purpose description**
```
Ambient Cue plays background music selected to match the current time of
day, and optionally a user-chosen activity or job, using a track catalog
the user hosts and configures themselves.
```

**Permission justifications**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's catalog URL, time-of-day ranges, and playback preferences locally in the browser, so settings persist between sessions. |
| `alarms` | Schedules a periodic re-fetch of the user-provided track catalog JSON file, so new or updated tracks appear without a manual refresh. |
| `offscreen` | Hosts the audio element that plays background music. Playback must continue independent of the popup, and the Manifest V3 service worker cannot play audio directly. |
| Host permissions (`http://*/*`, `https://*/*`) | The extension fetches a track catalog and audio files from URLs the user supplies themselves, which can be hosted on any domain the user chooses, so broad host access is required to support arbitrary self-hosting. |

**Are you using remote code?**
```
No, I am not using remote code.
```
(All JS ships inside the extension package; only JSON data and audio files are fetched at runtime, never executed.)

**Data collection disclosure**

Answer **No** to every category (Personally identifiable information,
Health info, Financial info, Authentication info, Personal communications,
Location, Web history, User activity, Website content) — Ambient Cue
doesn't read page content or browsing activity; it only fetches the
catalog URL and track URLs the user explicitly configures.

Certify:
- [x] This extension does not collect or use user data, beyond what's needed for basic extension functionality (local preference storage).
- [x] I certify compliance with the Developer Program Policies, including the Limited Use requirements.

**Privacy policy URL**
```
<your deployed landing page URL>/privacy.html
```

---

## Distribution tab

- **Visibility**: Public (or Unlisted while testing)
- **Pricing**: Free
- **Regions**: All regions, unless you have a reason to restrict

---

## Package to upload

Zip the extension root (not the parent folder) so `manifest.json` sits at
the top level of the archive:
```
cd ambient-cue
zip -r ../ambient-cue-extension.zip . -x "store-assets/*" -x "landing/*" -x "README.md" -x "STORE-LISTING.md" -x "*.DS_Store"
```
Only the actual extension files should go in this zip — `store-assets/`
and `landing/` are marketing material for this listing, not part of the
extension itself.
