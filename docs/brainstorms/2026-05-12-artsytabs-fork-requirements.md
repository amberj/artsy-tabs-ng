---
date: 2026-05-12
topic: artsytabs-fork
---

# ArtsyTabs Fork Requirements

## Problem Frame

The current ArtsyTabs Chrome extension shows a random National Gallery of Art image on the new tab page, but large source images can appear cropped because the main artwork area uses cover-style rendering. The fork should keep the original extension's random-art experience and data feed, while making each artwork fully visible and adding useful NGA metadata beside it.

## Requirements

**Artwork Display**
- R1. The new tab page must show the selected artwork fully within the visible browser viewport without requiring scrolling, regardless of the artwork's original dimensions or orientation.
- R2. The artwork must be positioned on the left side of the page, with layout space reserved for metadata on the right.
- R3. The image presentation must preserve the artwork's aspect ratio and avoid cropping, stretching, or zooming that hides part of the work.

**Metadata Panel**
- R4. The metadata panel must be visible by default on the right side of the new tab page.
- R5. The panel must show these fields when available: title, year created, creator name, creator description, inscriptions and marks, and medium.
- R6. Missing metadata fields must be omitted or shown in a clearly empty-safe way, without broken labels, placeholder implementation text, or layout collapse.
- R7. Long metadata values, especially inscriptions and creator descriptions, must remain readable without causing the page itself to scroll.

**Actions and Attribution**
- R8. The panel must include an action to open the high-resolution image URL in a new tab.
- R9. The panel must include an action to download the high-resolution image.
- R10. The panel must include an attribution link to the NGA.gov artwork page.
- R11. If a high-resolution image URL is unavailable, high-resolution actions must be omitted or disabled without blocking the attribution link or metadata display.

**Data Behavior**
- R12. The fork must keep the original Google Sheets based artwork feed intact as the source for random artwork selection.
- R13. The fork must enrich the selected artwork with fields from `master.csv` by matching the NGA artwork ID from the original feed's artwork page URL to `Art ID` in `master.csv`.
- R14. When no matching `master.csv` row exists, the new tab page must still show the artwork using the original feed data and gracefully omit unavailable enrichment.

## Success Criteria

- A random artwork opens in a new tab with the entire image visible in one viewport on common desktop Chrome window sizes.
- The right-side panel presents the requested metadata and actions for artworks whose IDs exist in `master.csv`.
- Existing random selection behavior and NGA source links continue to work.
- The page has no body-level scrolling in the normal desktop new-tab experience.
- Missing or partial metadata, including a missing high-resolution image URL, does not break rendering or block the artwork from appearing.

## Scope Boundaries

- Do not replace the original artwork feed or change the curated random selection source.
- Do not build a search, favorites, history, slideshow, or settings page.
- Do not add user accounts, analytics, or network services beyond the extension's existing data needs.
- Do not require the user to manually maintain metadata in the original Google Sheet.
- Mobile browser behavior is not a primary target because this is a Chrome new tab extension.

## Key Decisions

- Metadata visible by default: The fork is meant to improve the immediate new-tab experience, so the artwork and its context should appear together without requiring a reveal step.
- Preserve the original feed: This minimizes fork risk and keeps the curated ArtsyTabs behavior intact.
- Enrich from `master.csv`: The local CSV contains the required high-resolution URL and metadata fields keyed by NGA artwork ID, and a sample original feed item with artwork page `225533` matches `Art ID` `225533` in `master.csv`.

## Dependencies / Assumptions

- The original extension lives in `original-source/ArtsyTabs-original`.
- `master.csv` includes these columns: `Art ID`, `NGA.gov url of art`, `High Resolution Image direct URL`, `Title`, `Year Created`, `Creator Name`, `Creator Description`, `Inscriptions & Marks`, and `Artwork Medium`.
- Original feed rows include NGA artwork page URLs that can be used to derive artwork IDs, such as `https://www.nga.gov/collection/art-object-page.225533.html`.

## Outstanding Questions

### Resolve Before Planning

- None.

### Deferred to Planning

- [Affects R7][Technical] Decide the exact right-panel overflow behavior for long metadata: internal scrolling, line clamping with expansion, or another viewport-safe pattern.
- [Affects R9][Technical] Confirm the best Chrome extension-compatible download behavior for NGA image URLs.
- [Affects R13][Technical] Decide how to package or index `master.csv` so lookup is fast enough for every new tab without unnecessary memory or startup cost.

## Next Steps

-> `/ce:plan` for structured implementation planning
