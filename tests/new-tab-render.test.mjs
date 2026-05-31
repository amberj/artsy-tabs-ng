import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

function createElement(options = {}) {
  return {
    addEventListener(event, callback) {
      if (event === 'load' && options.captureImageLoad) {
        options.captureImageLoad(callback);
        return;
      }
      if (event === 'load' && options.resolveImages !== false) {
        callback();
      }
    },
    append(...children) {
      this.children.push(...children);
    },
    children: [],
    disabled: false,
    firstChild: null,
    href: '',
    hidden: false,
    id: '',
    onclick: null,
    open: true,
    rel: '',
    removeAttribute() {},
    style: {},
    src: '',
    target: '',
    textContent: '',
  };
}

async function loadNewTabHelpers(options = {}) {
  const source = await readFile(new URL('../extension/script/new-tab.js', import.meta.url), 'utf8');
  const elements = new Map();
  const document = {
    addEventListener(event, callback, options) {
      windowEvents.push({ event, callback, options });
    },
    createElement(tagName) {
      return { ...createElement(options), tagName };
    },
    getElementById(id) {
      if (!elements.has(id)) {
        elements.set(id, createElement(options));
      }
      return elements.get(id);
    },
    querySelectorAll() {
      return [];
    },
    readyState: 'loading',
  };
  const windowEvents = [];
  const context = {
    Blob: options.Blob,
    URL: options.URL,
    buildArtworkMetadataText(artwork) {
      return options.buildArtworkMetadataText?.(artwork) || 'Artwork Title: The Manger';
    },
    buildDownloadFilename() {
      return 'artwork.jpg';
    },
    buildImageDownloadFilename() {
      return 'artwork.jpg';
    },
    buildMetadataDownloadFilename() {
      return 'artwork.txt';
    },
    chrome: undefined,
    createArtworkDisplayModel(entry) {
      return options.sheetArtwork || {
        imageUrl: entry['block 2'],
        title: entry['block 3'],
      };
    },
    document,
    enrichFeedEntry() {
      options.onEnrichFeedEntry?.();
      return Promise.resolve(options.enrichedArtwork || {
        creatorName: 'Romare Bearden',
        imageUrl: 'https://example.test/feed-image.jpg',
        title: 'The Manger',
        yearCreated: '1970',
      });
    },
    hasHighResolutionUrl() {
      return Boolean(options.highResolutionAvailable);
    },
    module: { exports: {} },
    window: {
      addEventListener(event, callback, options) {
        windowEvents.push({ event, callback, options });
      },
    },
  };
  if (options.chrome) {
    context.chrome = options.chrome;
  }
  vm.createContext(context);
  vm.runInContext(`${source}\nmodule.exports = { loadFeed, optimizeArtworkImageUrl, renderActions, renderMetadataList, renderSelectedEntry };`, context);
  return { ...context.module.exports, document, windowEvents };
}

test('refreshes and saves feed when local storage is empty', async () => {
  const { loadFeed } = await loadNewTabHelpers();
  let saved = false;
  const dbm = {
    load() {
      return Promise.resolve(undefined);
    },
    refresh() {
      return Promise.resolve({ feed: [{ title: 'The Manger' }] });
    },
    save() {
      saved = true;
      return Promise.resolve();
    },
  };

  const feed = await loadFeed(dbm);

  assert.deepEqual(feed, [{ title: 'The Manger' }]);
  assert.equal(saved, true);
});

test('shows sheet metadata while image is still loading', async () => {
  const { document, renderSelectedEntry } = await loadNewTabHelpers({
    resolveImages: false,
    sheetArtwork: {
      artworkUrl: 'https://www.nga.gov/artworks/52200-flowers-vase?utm_source=new-tab',
      creatorName: 'Odilon Redon',
      imageUrl: 'https://example.test/feed-image.jpg',
      title: 'Flowers in a Vase',
      yearCreated: 'c. 1910',
    },
  });

  renderSelectedEntry({
    'block 2': 'https://example.test/feed-image.jpg',
    'block 3': 'Flowers in a Vase, Odilon Redon, c. 1910',
  });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(document.getElementById('artwork-title').textContent, 'Flowers in a Vase');
  assert.equal(document.getElementById('artwork-creator').textContent, 'Odilon Redon');
  assert.equal(document.getElementById('sheet-metadata-loading').hidden, true);
  assert.equal(document.getElementById('sheet-metadata').hidden, false);
  assert.equal(document.getElementById('master-metadata-loading').hidden, false);
  assert.equal(document.getElementById('master-metadata').hidden, false);

  const metadataItems = document.getElementById('metadata-list').children;
  assert.equal(metadataItems[0].textContent, 'Year');
  assert.equal(metadataItems[1].textContent, 'c. 1910');
  assert.equal([...metadataItems].some(item => item.textContent === 'Source'), false);
  assert.equal([...metadataItems].some(item => item.textContent === 'Bio'), false);
  assert.equal([...metadataItems].some(item => item.textContent === 'Art Medium'), false);
  assert.equal([...metadataItems].some(item => item.textContent === 'Inscriptions and marks'), false);
});

test('updates visible art title to metadata title only after enrichment', async () => {
  const { document, renderSelectedEntry } = await loadNewTabHelpers();

  await renderSelectedEntry({
    'block 2': 'https://example.test/feed-image.jpg',
    'block 3': 'The Manger, Romare Bearden, 1970',
  });

  assert.equal(document.getElementById('artwork-title').textContent, 'The Manger');
});

test('renders selected artwork without changing the image URL dimensions', async () => {
  const { document, renderSelectedEntry } = await loadNewTabHelpers();

  await renderSelectedEntry({
    'block 2': 'https://api.nga.gov/iiif/4171ed2f-ef73-40f5-a9db-4ff875c24a90/full/!1400,1400/0/default.jpg',
    'block 3': 'The Manger, Romare Bearden, 1970',
  });

  assert.equal(
    document.getElementById('artwork-image').src,
    'https://api.nga.gov/iiif/4171ed2f-ef73-40f5-a9db-4ff875c24a90/full/!1400,1400/0/default.jpg',
  );
});

test('renders artwork source as an external NGA link after inscriptions', async () => {
  const { document, renderMetadataList } = await loadNewTabHelpers();

  renderMetadataList({
    inscriptionsAndMarks: 'Inscriptions: lower right: Bearden',
    artworkUrl: 'https://www.nga.gov/artworks/66429-fence',
  });

  const children = document.getElementById('metadata-list').children;
  assert.equal(children[0].textContent, 'Inscriptions and marks');
  assert.equal(children[2].textContent, 'Source');

  const [link] = children[3].children;
  assert.equal(link.tagName, 'a');
  assert.equal(link.href, 'https://www.nga.gov/artworks/66429-fence');
  assert.equal(link.target, '_blank');
  assert.equal(link.rel, 'noopener');
  assert.equal(link.textContent, 'www.nga.gov/artworks/66429-fence');
});

test('waits for the artwork image to load before fetching metadata', async () => {
  let loadImage;
  let enrichmentStarted = false;
  const { renderSelectedEntry } = await loadNewTabHelpers({
    captureImageLoad(callback) {
      loadImage = callback;
    },
    onEnrichFeedEntry() {
      enrichmentStarted = true;
    },
  });

  const rendered = renderSelectedEntry({
    'block 2': 'https://example.test/feed-image.jpg',
    'block 3': 'The Manger, Romare Bearden, 1970',
  });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(enrichmentStarted, false);

  loadImage();
  await rendered;

  assert.equal(enrichmentStarted, true);
});

test('shows master metadata only after image load and enrichment finish', async () => {
  let loadImage;
  const { document, renderSelectedEntry } = await loadNewTabHelpers({
    captureImageLoad(callback) {
      loadImage = callback;
    },
    sheetArtwork: {
      creatorName: 'Romare Bearden',
      imageUrl: 'https://example.test/feed-image.jpg',
      title: 'The Fence',
      yearCreated: '1970',
    },
    enrichedArtwork: {
      artworkUrl: 'https://www.nga.gov/artworks/66429-fence',
      creatorDescription: 'Artist, American, 1911 - 1988',
      creatorName: 'Romare Bearden',
      imageUrl: 'https://example.test/feed-image.jpg',
      inscriptionsAndMarks: 'Inscriptions: lower right: Bearden',
      medium: 'oil on gessoed board',
      title: 'The Fence',
    },
  });

  const rendered = renderSelectedEntry({
    'block 2': 'https://example.test/feed-image.jpg',
    'block 3': 'The Fence, Romare Bearden, 1970',
  });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(document.getElementById('master-metadata-loading').hidden, false);
  assert.equal(document.getElementById('master-metadata').hidden, false);
  assert.equal(document.getElementById('artwork-creator').textContent, 'Romare Bearden');
  assert.equal(document.getElementById('metadata-list').children[0].textContent, 'Year');

  loadImage();
  await rendered;

  assert.equal(document.getElementById('master-metadata-loading').hidden, true);
  assert.equal(document.getElementById('master-metadata').hidden, false);
  assert.equal(
    [...document.getElementById('metadata-list').children].some(item => item.textContent === 'Bio'),
    true,
  );
  assert.equal(
    [...document.getElementById('metadata-list').children].some(item => item.textContent === 'Art Medium'),
    true,
  );
  assert.equal(
    [...document.getElementById('metadata-list').children].some(item => item.textContent === 'Inscriptions and marks'),
    true,
  );
  assert.equal(
    [...document.getElementById('metadata-list').children].some(item => item.textContent === 'Source'),
    true,
  );
});

test('preserves NGA IIIF image URLs exactly', async () => {
  const { optimizeArtworkImageUrl } = await loadNewTabHelpers();

  assert.equal(
    optimizeArtworkImageUrl('https://api.nga.gov/iiif/4171ed2f-ef73-40f5-a9db-4ff875c24a90/full/!1400,1400/0/default.jpg'),
    'https://api.nga.gov/iiif/4171ed2f-ef73-40f5-a9db-4ff875c24a90/full/!1400,1400/0/default.jpg',
  );
  assert.equal(
    optimizeArtworkImageUrl('https://example.test/feed-image.jpg'),
    'https://example.test/feed-image.jpg',
  );
});

test('download both menu option starts image and metadata downloads', async () => {
  const downloadCalls = [];
  const revokedUrls = [];
  class TestBlob {
    constructor(parts, options) {
      this.parts = parts;
      this.options = options;
    }
  }
  const { document, renderActions } = await loadNewTabHelpers({
    Blob: TestBlob,
    URL: {
      createObjectURL(blob) {
        assert.equal(blob.parts.length, 1);
        assert.equal(blob.parts[0], 'Artwork Title: The Fence');
        assert.equal(blob.options.type, 'text/plain;charset=utf-8');
        return 'blob:metadata';
      },
      revokeObjectURL(url) {
        revokedUrls.push(url);
      },
    },
    buildArtworkMetadataText() {
      return 'Artwork Title: The Fence';
    },
    chrome: {
      downloads: {
        download(options, callback) {
          downloadCalls.push(options);
          callback();
        },
      },
      runtime: {},
    },
    highResolutionAvailable: true,
  });

  renderActions({
    highResolutionUrl: 'https://example.test/full.jpg',
    title: 'The Fence',
  });
  document.getElementById('download-artwork-and-metadata').onclick();

  assert.deepEqual(JSON.parse(JSON.stringify(downloadCalls)), [
    {
      url: 'https://example.test/full.jpg',
      filename: 'artwork.jpg',
      saveAs: false,
    },
    {
      url: 'blob:metadata',
      filename: 'artwork.txt',
      saveAs: false,
    },
  ]);
  assert.deepEqual(revokedUrls, ['blob:metadata']);
  assert.equal(document.getElementById('download-menu').open, false);
});

test('download image menu option starts only the image download', async () => {
  const downloadCalls = [];
  const { document, renderActions } = await loadNewTabHelpers({
    chrome: {
      downloads: {
        download(options, callback) {
          downloadCalls.push(options);
          callback();
        },
      },
      runtime: {},
    },
    highResolutionAvailable: true,
  });

  renderActions({
    highResolutionUrl: 'https://example.test/full.jpg',
    title: 'The Fence',
  });
  document.getElementById('download-artwork-image').onclick();

  assert.deepEqual(JSON.parse(JSON.stringify(downloadCalls)), [
    {
      url: 'https://example.test/full.jpg',
      filename: 'artwork.jpg',
      saveAs: false,
    },
  ]);
  assert.equal(document.getElementById('download-menu').open, false);
});

test('download metadata menu option starts only the metadata download', async () => {
  const downloadCalls = [];
  const revokedUrls = [];
  class TestBlob {
    constructor(parts, options) {
      this.parts = parts;
      this.options = options;
    }
  }
  const { document, renderActions } = await loadNewTabHelpers({
    Blob: TestBlob,
    URL: {
      createObjectURL(blob) {
        assert.equal(blob.parts[0], 'Artwork Title: The Fence');
        return 'blob:metadata';
      },
      revokeObjectURL(url) {
        revokedUrls.push(url);
      },
    },
    buildArtworkMetadataText() {
      return 'Artwork Title: The Fence';
    },
    chrome: {
      downloads: {
        download(options, callback) {
          downloadCalls.push(options);
          callback();
        },
      },
      runtime: {},
    },
  });

  renderActions({ title: 'The Fence' });
  document.getElementById('download-artwork-metadata').onclick();

  assert.deepEqual(JSON.parse(JSON.stringify(downloadCalls)), [
    {
      url: 'blob:metadata',
      filename: 'artwork.txt',
      saveAs: false,
    },
  ]);
  assert.deepEqual(revokedUrls, ['blob:metadata']);
  assert.equal(document.getElementById('download-menu').open, false);
});

test('keeps image-only download options disabled when high-resolution URL is unavailable', async () => {
  const { document, renderActions } = await loadNewTabHelpers();

  renderActions({ title: 'No image' });

  assert.equal(document.getElementById('action-bar').hidden, false);
  assert.equal(document.getElementById('open-high-resolution').hidden, true);
  assert.equal(document.getElementById('download-menu').hidden, false);
  assert.equal(document.getElementById('download-artwork-and-metadata').disabled, true);
  assert.equal(document.getElementById('download-artwork-image').disabled, true);
  assert.equal(document.getElementById('download-artwork-metadata').disabled, false);
});

test('starts artwork loading as soon as the document is ready', async () => {
  const { windowEvents } = await loadNewTabHelpers();

  assert.deepEqual(
    windowEvents.map(({ event, options }) => ({ event, once: options && options.once })),
    [{ event: 'DOMContentLoaded', once: true }],
  );
});
