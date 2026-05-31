import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

async function loadMetadataHelpers() {
  const source = await readFile(new URL('../extension/script/artwork-metadata.js', import.meta.url), 'utf8');
  const context = { module: { exports: {} } };
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.module.exports;
}

test('extracts NGA artwork ID from artwork page URLs', async () => {
  const { extractArtworkId } = await loadMetadataHelpers();

  assert.equal(
    extractArtworkId('https://www.nga.gov/collection/art-object-page.225533.html'),
    '225533',
  );
});

test('extracts NGA artwork ID when URL has query parameters', async () => {
  const { extractArtworkId } = await loadMetadataHelpers();

  assert.equal(
    extractArtworkId('https://www.nga.gov/collection/art-object-page.225533.html?utm_source=test'),
    '225533',
  );
});

test('extracts NGA artwork ID from current artwork slug URLs', async () => {
  const { extractArtworkId } = await loadMetadataHelpers();

  assert.equal(
    extractArtworkId('https://www.nga.gov/artworks/53589-daybreak-time-rest?utm_source=new-tab'),
    '53589',
  );
});

test('uses original feed fields when metadata is unavailable', async () => {
  const { createArtworkDisplayModel } = await loadMetadataHelpers();
  const artwork = createArtworkDisplayModel({
    'block 2': 'https://example.test/feed-image.jpg',
    'block 2 link': 'https://www.nga.gov/collection/art-object-page.999.html',
    'block 3': 'Feed Title',
  });

  assert.equal(artwork.id, '999');
  assert.equal(artwork.imageUrl, 'https://example.test/feed-image.jpg');
  assert.equal(artwork.title, 'Feed Title');
  assert.equal(artwork.highResolutionUrl, '');
});

test('splits feed caption into title artist and year before enrichment', async () => {
  const { createArtworkDisplayModel } = await loadMetadataHelpers();
  const artwork = createArtworkDisplayModel({
    'block 2': 'https://example.test/feed-image.jpg',
    'block 2 link': 'https://www.nga.gov/artworks/52200-flowers-vase?utm_source=new-tab',
    'block 3': 'Flowers in a Vase, Odilon Redon, c. 1910',
  });

  assert.equal(artwork.title, 'Flowers in a Vase');
  assert.equal(artwork.creatorName, 'Odilon Redon');
  assert.equal(artwork.yearCreated, 'c. 1910');
});

test('merges indexed metadata with the selected feed entry', async () => {
  const { createArtworkDisplayModel } = await loadMetadataHelpers();
  const artwork = createArtworkDisplayModel(
    {
      'block 2': 'https://example.test/feed-image.jpg',
      'block 2 link': 'https://www.nga.gov/collection/art-object-page.225533.html',
      'block 3': 'Feed Title',
    },
    {
      title: 'The Manger',
      creatorName: 'Romare Bearden',
      highResolutionUrl: 'https://example.test/high.jpg',
    },
  );

  assert.equal(artwork.title, 'The Manger');
  assert.equal(artwork.creatorName, 'Romare Bearden');
  assert.equal(artwork.imageUrl, 'https://example.test/feed-image.jpg');
  assert.equal(artwork.highResolutionUrl, 'https://example.test/high.jpg');
});

test('keeps rendering fallback when metadata index fetch fails', async () => {
  const { enrichFeedEntry } = await loadMetadataHelpers();
  const artwork = await enrichFeedEntry(
    {
      'block 2': 'https://example.test/feed-image.jpg',
      'block 2 link': 'https://www.nga.gov/collection/art-object-page.225533.html',
      'block 3': 'Feed Title',
    },
    Promise.reject(new Error('network failed')),
  );

  assert.equal(artwork.title, 'Feed Title');
  assert.equal(artwork.imageUrl, 'https://example.test/feed-image.jpg');
});

test('builds readable safe download filenames', async () => {
  const {
    buildDownloadFilename,
    buildImageDownloadFilename,
    buildMetadataDownloadFilename,
  } = await loadMetadataHelpers();
  const artwork = { id: '225533', creatorName: 'Romare Bearden', title: 'The Manger: Study' };

  assert.equal(
    buildImageDownloadFilename(artwork),
    'Romare Bearden - The Manger Study - nga-225533.jpg',
  );
  assert.equal(buildDownloadFilename(artwork), 'Romare Bearden - The Manger Study - nga-225533.jpg');
  assert.equal(buildMetadataDownloadFilename(artwork), 'Romare Bearden - The Manger Study - nga-225533.txt');
});

test('builds artwork metadata text in the download format', async () => {
  const { buildArtworkMetadataText } = await loadMetadataHelpers();

  assert.equal(
    buildArtworkMetadataText({
      title: 'The Fence',
      yearCreated: '1872',
      creatorName: 'Camille Pissarro',
      creatorDescription: 'Artist, French, born St. Thomas, Virgin Islands, 1830 - 1903',
      medium: 'oil on canvas',
      artworkUrl: 'https://www.nga.gov/artworks/66429-fence',
      inscriptionsAndMarks: 'Inscriptions: lower left: C. Pissarro. 1872',
    }),
    [
      'Artwork Title: The Fence',
      'Artwork Year: 1872',
      'Artist Name: Camille Pissarro',
      'Artist Bio: Artist, French, born St. Thomas, Virgin Islands, 1830 - 1903',
      'Medium: oil on canvas',
      'Source: https://www.nga.gov/artworks/66429-fence',
      'Inscriptions & Marks: Inscriptions: lower left: C. Pissarro. 1872',
    ].join('\n'),
  );
});
