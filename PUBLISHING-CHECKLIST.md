# Publishing checklist

## 1. One-time developer setup
- [ ] Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
- [ ] Sign in with the Google account you want to publish under
- [ ] Pay the one-time $5 registration fee (per account, not per extension — covers all future extensions)

## 2. Host the two pages this listing depends on
- [ ] Deploy `landing/` (self-contained: `index.html`, `privacy.html`, `assets/`) — e.g. `vercel deploy landing/`
- [ ] Confirm both URLs load publicly with no login:
  - `https://your-domain/index.html`
  - `https://your-domain/privacy.html`
- [ ] Fill those two URLs into `STORE-LISTING.md` wherever it says `<your deployed landing page URL>`

## 3. Package the extension
- [ ] From inside `ambient-cue/`, zip only the extension files (see the command at the bottom of `STORE-LISTING.md`) — `store-assets/` and `landing/` are marketing material, not part of the extension
- [ ] Sanity check: `manifest.json` should sit at the top level of the zip, not nested in a subfolder

## 4. Create the listing
- [ ] Dashboard → **New item** → upload the zip
- [ ] **Store listing** tab — paste in the fields from `STORE-LISTING.md`:
  - [ ] Summary
  - [ ] Detailed description
  - [ ] Category, language
  - [ ] Screenshots (`store-assets/final/screenshot-*.png`)
  - [ ] Small promo tile (`store-assets/final/promo-tile-440x280.png`)
  - [ ] Marquee tile (`store-assets/final/marquee-1400x560.png`), optional
  - [ ] Official URL / homepage → deployed landing page
- [ ] **Privacy practices** tab:
  - [ ] Single purpose description
  - [ ] Permission justifications (one per permission — copy from `STORE-LISTING.md`)
  - [ ] Remote code: "No, I am not using remote code"
  - [ ] Data collection: answer No to all categories, certify compliance
  - [ ] Privacy policy URL → deployed `privacy.html`
- [ ] **Distribution** tab: visibility, pricing (Free), regions

## 5. Before submitting — quick self-check
- [ ] Load the zip's contents unpacked in `chrome://extensions` one more time and click through Auto mode, Manual mode, Settings, and a track sync, to confirm nothing broke in packaging
- [ ] Manifest permissions, dashboard justifications, and `privacy.html` all describe the same set of permissions — this three-way match is the single most common rejection reason
- [ ] Screenshots show real UI (they do — they're rendered straight from `popup.css`/`options.css`), not just marketing graphics

## 6. Submit
- [ ] Click **Submit for review**
- [ ] Typical review time: under 24 hours for most extensions; broad host permissions (`<all_urls>`-equivalent, which this uses) commonly push that to 1–3 days
- [ ] You'll get an email when it's approved, rejected (with a reason), or needs more info

## 7. After approval
- [ ] Install from the live Web Store listing and do one more end-to-end test
- [ ] Add the Web Store link to the landing page's "Add to Chrome" buttons and the footer (currently placeholder `#` links — see `landing/index.html`)
- [ ] Watch the dashboard for user reviews and crash reports

## Updating later
- Any new permission requires a new justification and, likely, a fresh review pass
- Keep `privacy.html` in sync the moment `manifest.json` permissions change — mismatches between the two are the fastest way to get an update rejected
