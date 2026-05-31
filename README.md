# artsy-tabs-2.0
Chrome extension that shows artwork from the National Gallery of Art's in New Tab page.

A fork of [NGA.gov's ArtsyTabs](https://chromewebstore.google.com/detail/artsytabs/moomampnjdnadponhcegnlaophmdcmnm) Chrome extension, which fixes some issues and shows some additional data about each artwork shown in new tab.

## Local extension

The loadable unpacked extension lives in `extension/`. The original source is preserved in `original-source/ArtsyTabs-original/` for reference.

To run it locally:

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click **Load unpacked**.
4. Select this repo's `extension/` directory.
5. Open a new tab.

The extension keeps the original Google Sheets feed as the random artwork source. The selected feed entry is enriched at render time from `extension/data/artworks-by-id.json`.

## Regenerating artwork metadata

Regenerate the packaged NGA metadata index after updating `master.csv`:

```bash
node scripts/build-artwork-index.mjs master.csv extension/data/artworks-by-id.json
```

Run the local tests:

```bash
node --test tests/artwork-index.test.mjs tests/artwork-metadata.test.mjs
```

