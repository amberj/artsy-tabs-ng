import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { buildArtworkIndex } from '../scripts/build-artwork-index.mjs';

test('builds representative metadata for artwork 225533', async () => {
  const csvText = await readFile(new URL('../master.csv', import.meta.url), 'utf8');
  const index = buildArtworkIndex(csvText);

  assert.equal(index['225533'].title, 'The Manger');
  assert.equal(index['225533'].creatorName, 'Romare Bearden');
  assert.equal(index['225533'].artworkUrl, 'https://www.nga.gov/collection/art-object-page.225533.html');
  assert.equal(
    index['225533'].highResolutionUrl,
    'https://api.nga.gov/iiif/4171ed2f-ef73-40f5-a9db-4ff875c24a90/full/full/0/default.jpg',
  );
});

test('preserves quoted commas in fields', () => {
  const csvText = [
    'Art ID,NGA.gov url of art,High Resolution Image direct URL,Title,Year Created,Creator Name,Creator Description,Inscriptions & Marks,Artwork Medium',
    '1,https://example.test/art,https://example.test/image.jpg,Title,1900,Creator,Description,"signed lower left, dated 1900",oil on canvas',
  ].join('\n');

  const index = buildArtworkIndex(csvText);

  assert.equal(index['1'].inscriptionsAndMarks, 'signed lower left, dated 1900');
});

test('keeps metadata when high-resolution URL is blank', () => {
  const csvText = [
    'Art ID,NGA.gov url of art,High Resolution Image direct URL,Title,Year Created,Creator Name,Creator Description,Inscriptions & Marks,Artwork Medium',
    '2,https://example.test/art,,Title,1900,Creator,Description,,oil on canvas',
  ].join('\n');

  const index = buildArtworkIndex(csvText);

  assert.equal(index['2'].title, 'Title');
  assert.equal(index['2'].highResolutionUrl, undefined);
});

test('fails clearly when a required header is missing', () => {
  const csvText = [
    'Art ID,NGA.gov url of art,Title',
    '1,https://example.test/art,Title',
  ].join('\n');

  assert.throws(
    () => buildArtworkIndex(csvText),
    /missing required header\(s\): High Resolution Image direct URL/,
  );
});
