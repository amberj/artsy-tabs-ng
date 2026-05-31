# Manual Extension Verification

Use Chrome because filesystem loading does not exercise extension storage, service workers, downloads, or the new tab override.

## Load

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click **Load unpacked** and select `extension/`.
4. Confirm the extension loads without missing local asset errors.
5. Open a new tab.

## Feed and Layout

- Confirm random artwork still comes from the original Google Sheets feed after the background service worker refreshes storage.
- Confirm the artwork is on the left and the metadata panel is visible on the right by default.
- Confirm the full artwork is visible without cropping or stretching.
- Confirm the page body does not scroll at desktop viewport sizes.
- Confirm long inscriptions scroll inside the metadata panel rather than scrolling the page.
- Confirm missing metadata fields do not render empty labels or placeholder text.
- Confirm feed failure shows the existing `Nothing to see here...` popup.

## Metadata

- For `https://www.nga.gov/collection/art-object-page.225533.html`, confirm the panel shows `The Manger` at the top, an `Artist` heading above `Romare Bearden`, `Bio` above `Artist, American, 1911 - 1988`, `Year` above `1945`, `Art Medium` above `oil on gessoed board`, and `Inscriptions: upper left: Bearden`.
- Confirm an artwork without a matching `master.csv` row still renders the original feed image and omits unavailable enrichment.
- Confirm an artwork with blank high-resolution URL still shows metadata and NGA attribution while omitting high-resolution actions.
- Confirm the right sidebar footer shows `Artwork images courtesy of NGA.gov open-access collection.` and `ArtsyTabs NG - Made with` a heart icon `by Amber Jain`.

## Actions

- Confirm there is no `NGA.gov` action button.
- Confirm `Open image` opens the high-resolution image URL in a new tab when present.
- Confirm `Download` starts a browser download when a high-resolution image URL is present.
- Confirm download API errors do not break the page.
