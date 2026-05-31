---
title: "feat: Add ArtsyTabs metadata layout"
type: feat
status: active
date: 2026-05-12
origin: docs/brainstorms/2026-05-12-artsytabs-fork-requirements.md
---

# feat: Add ArtsyTabs Metadata Layout

## Overview

Create a minimal fork of the original ArtsyTabs Chrome extension in `extension/`, preserving the original Google Sheets random artwork feed while changing the new tab page into a two-column experience: full artwork on the left, metadata and actions on the right.

The plan keeps `original-source/ArtsyTabs-original` as an untouched reference copy and treats `extension/` as the loadable unpacked Chrome extension.

## Problem Frame

The original extension renders the main artwork with cover-style sizing, so some works are cropped in the new tab viewport. The fork must keep the random NGA artwork experience, make the entire image visible without body scrolling, and enrich the selected artwork with metadata from `master.csv` (see origin: `docs/brainstorms/2026-05-12-artsytabs-fork-requirements.md`).

## Requirements Trace

- R1. Show the selected artwork fully within the visible browser viewport without scrolling.
- R2. Position artwork on the left with metadata on the right.
- R3. Preserve image aspect ratio without cropping or stretching.
- R4. Show the metadata panel by default.
- R5. Show title, year created, creator name, creator description, inscriptions and marks, and medium when available.
- R6. Handle missing metadata without broken labels or placeholder text.
- R7. Keep long metadata readable without body-level page scrolling.
- R8. Provide an action to open the high-resolution image URL in a new tab.
- R9. Provide an action to download the high-resolution image.
- R10. Provide an attribution link to the NGA.gov artwork page.
- R11. Gracefully omit or disable high-resolution actions when no high-resolution URL exists.
- R12. Keep the original Google Sheets feed as the random artwork source.
- R13. Enrich selected artwork from `master.csv` by matching artwork ID.
- R14. If no `master.csv` match exists, still show the original feed artwork and omit unavailable enrichment.

## Scope Boundaries

- Do not change the curated Google Sheets random feed source.
- Do not implement search, favorites, history, slideshow, settings, analytics, or user accounts.
- Do not alter `original-source/ArtsyTabs-original`; use it as reference only.
- Do not add a build system unless implementation proves it is needed for verification.
- Mobile browser behavior is not a primary target.

## Context & Research

### Relevant Code and Patterns

- `original-source/ArtsyTabs-original/manifest.json` is a Manifest V3 Chrome extension with `chrome_url_overrides.newtab`, `alarms`, and `storage`.
- `original-source/ArtsyTabs-original/script/background.js` refreshes the original Google Sheet feed into `chrome.storage.local`.
- `original-source/ArtsyTabs-original/script/db-manager.js` parses the published Google Sheet CSV into feed entries and handles local storage.
- `original-source/ArtsyTabs-original/script/csv.js` provides a small CSV parser that can be reused for `master.csv`.
- `original-source/ArtsyTabs-original/script/new-tab.js` chooses a random feed entry and populates image/text blocks.
- `original-source/ArtsyTabs-original/css/style.css` currently uses a one-column grid and `background-size: cover` for `#block2`, which is the source of the cropping behavior.
- `original-source/ArtsyTabs-original/new-tab.html` references `./fonts/space-grotesk.css`, but the bundled font files only include DM Sans; the fork should use the bundled font consistently rather than copying that missing reference forward.
- `master.csv` is about 52 MB and 151,069 lines, with `Art ID` matching NGA object page IDs such as `225533`.

### Institutional Learnings

- No `docs/solutions/` knowledge base was present in this workspace, so there were no local institutional learnings to apply.

### External References

- Chrome downloads API documentation says the `chrome.downloads` API requires the `downloads` manifest permission: https://developer.chrome.com/docs/extensions/reference/api/downloads
- Chrome extension manifest documentation confirms Manifest V3 structure and manifest key behavior: https://developer.chrome.com/docs/extensions/mv3/manifest

## Key Technical Decisions

- Create `extension/` as the fork output: This preserves the original source as a stable comparison target and gives Chrome a clean unpacked-extension root.
- Reuse the existing CSV parser: `script/csv.js` already handles quoted CSV cells and is sufficient for both the Google Sheet feed and `master.csv`.
- Convert `master.csv` into a packaged indexed data file before runtime: Loading and parsing the full 52 MB CSV on every new tab would add avoidable startup and memory cost. A generated ID-keyed JSON index with only required fields is simpler for runtime lookup.
- Use an actual image element for the artwork area: `object-fit: contain` directly expresses the no-crop requirement better than a background image and supports clearer accessibility and visual verification.
- Use internal metadata-panel scrolling for long text: This satisfies the no body-level scrolling requirement while keeping inscriptions readable.
- Use `chrome.downloads.download` for download action: This gives a reliable extension-native download path, but requires adding `downloads` to `manifest.json`.

## Open Questions

### Resolved During Planning

- Right-panel overflow behavior: Use internal scrolling in the metadata panel, with stable viewport height and no body-level scroll.
- Download behavior: Use `chrome.downloads.download` from a user click and add the `downloads` permission.
- Metadata packaging: Generate a compact `extension/data/artworks-by-id.json` from `master.csv` and fetch it from the extension page at runtime.

### Deferred to Implementation

- Exact generated JSON size: Confirm after generation, then keep only the required fields and omit rows that have no useful enrichment if size is excessive.
- Exact filename used for downloads: Derive a readable filename from title/creator when available, with a safe fallback based on artwork ID.

## Output Structure

    extension/
      css/style.css
      data/artworks-by-id.json
      fonts/
      script/artwork-metadata.js
      script/background.js
      script/csv.js
      script/db-manager.js
      script/new-tab.js
      script/sheet-url.js
      script/utils.js
      dots.svg
      icon48.png
      icon128.png
      logo.svg
      manifest.json
      new-tab.html
    scripts/
      build-artwork-index.mjs
    tests/
      artwork-index.test.mjs
      artwork-metadata.test.mjs
      manual-extension-verification.md

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

```mermaid
flowchart LR
  Sheet[Google Sheet feed] --> Storage[chrome.storage.local]
  Storage --> Pick[Random feed entry]
  CSV[master.csv] --> Build[build-artwork-index.mjs]
  Build --> Index[data/artworks-by-id.json]
  Pick --> ID[Extract NGA artwork ID]
  ID --> Lookup[Lookup enrichment by ID]
  Lookup --> Page[New tab two-column UI]
  Pick --> Page
  Page --> Open[Open high-res URL]
  Page --> Download[chrome.downloads.download]
  Page --> NGA[NGA attribution link]
```

## Implementation Units

- [x] **Unit 1: Fork Extension Scaffold**

**Goal:** Create a clean loadable fork under `extension/` while preserving the original source directory.

**Requirements:** R12

**Dependencies:** None

**Files:**
- Create: `extension/manifest.json`
- Create: `extension/new-tab.html`
- Create: `extension/css/style.css`
- Create: `extension/script/background.js`
- Create: `extension/script/csv.js`
- Create: `extension/script/db-manager.js`
- Create: `extension/script/new-tab.js`
- Create: `extension/script/sheet-url.js`
- Create: `extension/script/utils.js`
- Create: `extension/fonts/dm-sans.css`
- Create: `extension/fonts/dm-sans.ttf`
- Create: `extension/dots.svg`
- Create: `extension/icon48.png`
- Create: `extension/icon128.png`
- Create: `extension/logo.svg`
- Test: `tests/manual-extension-verification.md`

**Approach:**
- Copy the original extension assets and scripts into `extension/` as the fork baseline.
- Keep relative paths unchanged where possible so the first forked version remains behaviorally equivalent.
- Remove Web Store-only metadata if it interferes with local unpacked loading, and correct the missing font stylesheet reference to use bundled DM Sans.
- Avoid cosmetic changes unrelated to the fork behavior.

**Patterns to follow:**
- Mirror `original-source/ArtsyTabs-original` structure.

**Test scenarios:**
- Happy path: Load `extension/` as an unpacked extension in Chrome -> the new tab override is registered and the page loads without missing local assets.
- Integration: Install or reload the extension -> `background.js` still refreshes the Google Sheet feed into local storage.

**Verification:**
- The forked extension can be loaded from `extension/` and still displays random artwork using the existing feed before feature changes are layered in.

- [x] **Unit 2: Build Metadata Index**

**Goal:** Convert `master.csv` into a compact packaged lookup file keyed by NGA artwork ID.

**Requirements:** R5, R6, R8, R10, R11, R13, R14

**Dependencies:** Unit 1

**Files:**
- Create: `scripts/build-artwork-index.mjs`
- Create: `extension/data/artworks-by-id.json`
- Create: `tests/artwork-index.test.mjs`
- Modify: `README.md`

**Approach:**
- Parse `master.csv` with a CSV-aware parser rather than ad hoc splitting, preserving quoted commas in fields like inscriptions.
- Keep only fields needed by the requirements: artwork page URL, high-resolution image URL, title, year, creator name, creator description, inscriptions and marks, and medium.
- Key output by stringified `Art ID` to match IDs extracted from NGA URLs.
- Treat blank high-resolution URLs as valid rows with unavailable high-resolution actions rather than failed rows.
- Document how to regenerate the index in `README.md`.

**Execution note:** Add characterization checks for representative CSV rows before relying on the generated index.

**Patterns to follow:**
- `original-source/ArtsyTabs-original/script/csv.js` for CSV parsing behavior.

**Test scenarios:**
- Happy path: Input row for `225533` -> generated JSON contains title `The Manger`, creator `Romare Bearden`, NGA URL, and high-resolution URL.
- Edge case: Input row with a quoted comma in inscriptions -> generated JSON preserves the full field value.
- Edge case: Input row with blank high-resolution URL -> generated JSON keeps metadata and has no usable high-resolution URL.
- Error path: `master.csv` missing a required header -> generation fails clearly instead of producing a malformed index.

**Verification:**
- `extension/data/artworks-by-id.json` exists, is valid JSON, and contains entries for feed IDs verified from the original Google Sheet.

- [x] **Unit 3: Enrich Feed Entry at Runtime**

**Goal:** Load the packaged metadata index in the new tab page and merge enrichment with the selected original feed entry.

**Requirements:** R5, R6, R8, R10, R11, R13, R14

**Dependencies:** Unit 2

**Files:**
- Create: `extension/script/artwork-metadata.js`
- Create: `tests/artwork-metadata.test.mjs`
- Modify: `extension/new-tab.html`
- Modify: `extension/script/new-tab.js`

**Approach:**
- Extract the artwork ID from the original feed's artwork page URL, including URLs with query strings.
- Fetch the packaged JSON index once per new tab load from the extension origin.
- Merge original feed fields with indexed metadata without changing the random selection source.
- Use original feed image and link data as fallback when enrichment is unavailable.
- Keep missing-field handling centralized so the UI layer can render only available fields.

**Patterns to follow:**
- Existing async loading in `extension/script/new-tab.js`.
- Existing feed/local-storage behavior in `extension/script/db-manager.js`.

**Test scenarios:**
- Happy path: Feed entry link `https://www.nga.gov/collection/art-object-page.225533.html` -> ID `225533` is extracted and matching metadata is returned.
- Edge case: Feed entry link includes UTM query parameters -> ID extraction still returns the numeric artwork ID.
- Edge case: No matching metadata row -> enrichment returns a fallback display model using original feed data.
- Error path: Metadata index fetch fails -> artwork still renders from the original feed and metadata panel omits unavailable enrichment.
- Integration: Random entry selected from `chrome.storage.local` -> selected entry is enriched before UI render.

**Verification:**
- New tab rendering does not depend on a successful metadata lookup, and enriched fields appear for known IDs.

- [x] **Unit 4: Implement Two-Column New Tab UI**

**Goal:** Replace the original one-column artwork layout with a no-crop artwork area on the left and visible metadata panel on the right.

**Requirements:** R1, R2, R3, R4, R5, R6, R7, R10, R14

**Dependencies:** Unit 3

**Files:**
- Modify: `extension/new-tab.html`
- Modify: `extension/css/style.css`
- Modify: `extension/script/new-tab.js`
- Test: `tests/manual-extension-verification.md`

**Approach:**
- Replace block-based generated layout assumptions with semantic artwork and metadata regions.
- Render artwork with an image element using contain-style sizing so the entire work is visible.
- Constrain the page to the viewport with no body-level scroll; allow the metadata panel content area to scroll internally when values are long.
- Render labels only for fields with available values.
- Keep NGA attribution visible as the canonical artwork-page link.
- Preserve the existing feed-error popup path for cases where no feed is available.

**Patterns to follow:**
- Existing `setVisible` and image-load waiting pattern in `extension/script/new-tab.js`, simplified where appropriate.
- Existing font and asset loading from `extension/css/style.css`.

**Test scenarios:**
- Happy path: Known enriched artwork -> image appears fully on left, metadata appears on right by default.
- Edge case: Portrait, landscape, and square image URLs -> all are fully visible without cropping.
- Edge case: Very long inscriptions -> metadata panel scrolls internally and body does not scroll.
- Edge case: Missing creator description or inscriptions -> no broken empty label is shown.
- Error path: Feed unavailable -> existing feed-error popup remains visible and no partial UI appears behind it.

**Verification:**
- Browser inspection at common desktop viewport sizes shows no body scroll and no cropped artwork.

- [x] **Unit 5: Add High-Resolution Actions**

**Goal:** Add open and download actions for high-resolution image URLs, while degrading gracefully when the URL is unavailable.

**Requirements:** R8, R9, R10, R11

**Dependencies:** Unit 3, Unit 4

**Files:**
- Modify: `extension/manifest.json`
- Modify: `extension/script/new-tab.js`
- Modify: `extension/css/style.css`
- Test: `tests/manual-extension-verification.md`

**Approach:**
- Add the `downloads` permission to `manifest.json` for extension-native download behavior.
- Open the high-resolution URL in a new tab from the open action.
- Trigger `chrome.downloads.download` from the download action when a high-resolution URL is available.
- Hide or disable high-resolution actions when the selected artwork has no high-resolution URL.
- Keep the attribution link available independently of high-resolution actions.

**Patterns to follow:**
- Existing `window.open` link behavior in `original-source/ArtsyTabs-original/script/new-tab.js`.
- Chrome downloads API permission model from official Chrome extension docs.

**Test scenarios:**
- Happy path: Artwork has high-resolution URL -> open action opens that URL in a new tab.
- Happy path: Artwork has high-resolution URL -> download action starts a browser download from that URL.
- Edge case: Artwork has no high-resolution URL -> open/download controls are hidden or disabled, and attribution remains usable.
- Error path: `chrome.downloads.download` reports an error -> UI does not crash and the artwork page remains usable.

**Verification:**
- Chrome extension permissions include `downloads`, and actions behave correctly from real click events in the new tab page.

- [x] **Unit 6: End-to-End Verification and Packaging Notes**

**Goal:** Verify the fork as a Chrome extension and document how to load and regenerate data.

**Requirements:** All requirements and success criteria

**Dependencies:** Units 1-5

**Files:**
- Modify: `README.md`
- Modify: `tests/manual-extension-verification.md`

**Approach:**
- Document loading `extension/` as an unpacked Chrome extension.
- Document metadata index regeneration.
- Verify representative artworks: known match with high-resolution URL, known match without high-resolution URL, and no-match fallback if a fixture or forced entry is practical.
- Verify visual behavior in desktop-sized Chrome windows, including no body scroll and full image visibility.

**Patterns to follow:**
- Existing short README style, expanded only enough for local use.

**Test scenarios:**
- Integration: Load extension and open a new tab -> random artwork appears with the new layout.
- Integration: Force or simulate a known ID like `225533` -> metadata and actions appear.
- Integration: Force or simulate a row with blank high-resolution URL -> metadata and attribution appear, high-resolution actions are omitted or disabled.
- Visual: Resize desktop Chrome window -> artwork remains fully visible and metadata panel remains usable.

**Verification:**
- README gives enough local instructions for another engineer to load the fork and regenerate metadata.

## System-Wide Impact

- **Interaction graph:** `background.js` continues to own feed refresh; `new-tab.js` owns random selection, metadata enrichment, and rendering.
- **Error propagation:** Feed failure should use the existing feed-error popup. Metadata lookup failure should degrade the metadata panel only and must not block artwork rendering.
- **State lifecycle risks:** The metadata index is packaged static data, not stored in `chrome.storage.local`, avoiding stale writes or cross-tab mutation.
- **API surface parity:** The extension remains a Chrome new tab override. The only new browser API surface is `chrome.downloads`.
- **Integration coverage:** Manual extension loading is required because filesystem HTML rendering cannot exercise Chrome extension APIs or the new tab override.
- **Unchanged invariants:** The original Google Sheet URL and random entry selection remain the source of displayed artworks.

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| `master.csv` is large enough to hurt runtime startup if loaded directly | Generate a compact ID-keyed JSON file with only required fields |
| Some feed IDs may not exist in `master.csv` | Fallback rendering from original feed data, with missing enrichment omitted |
| Some `master.csv` rows lack high-resolution URLs | Omit or disable high-resolution actions independently from attribution and metadata |
| Chrome download behavior requires an added permission | Add `downloads` permission and verify from a real user click in Chrome |
| Long inscriptions can force page scrolling | Constrain layout to viewport and scroll only the metadata panel content |

## Documentation / Operational Notes

- Update `README.md` with local unpacked-extension loading instructions.
- Update `README.md` with metadata index regeneration instructions.
- Note that `original-source/ArtsyTabs-original` is the reference copy and `extension/` is the fork.

## Sources & References

- **Origin document:** [docs/brainstorms/2026-05-12-artsytabs-fork-requirements.md](../brainstorms/2026-05-12-artsytabs-fork-requirements.md)
- Related code: `original-source/ArtsyTabs-original/manifest.json`
- Related code: `original-source/ArtsyTabs-original/script/new-tab.js`
- Related code: `original-source/ArtsyTabs-original/script/db-manager.js`
- Related code: `original-source/ArtsyTabs-original/script/csv.js`
- Data source: `master.csv`
- External docs: https://developer.chrome.com/docs/extensions/reference/api/downloads
- External docs: https://developer.chrome.com/docs/extensions/mv3/manifest
