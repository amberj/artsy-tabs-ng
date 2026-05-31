import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('loads CSV parser before DB manager on the new-tab page', async () => {
  const html = await readFile(new URL('../extension/new-tab.html', import.meta.url), 'utf8');

  const csvScriptIndex = html.indexOf('<script src="./script/csv.js" defer></script>');
  const dbManagerScriptIndex = html.indexOf('<script src="./script/db-manager.js" defer></script>');

  assert.notEqual(csvScriptIndex, -1);
  assert.notEqual(dbManagerScriptIndex, -1);
  assert.ok(csvScriptIndex < dbManagerScriptIndex);
});

test('defers new-tab scripts so artwork loading starts after parsing instead of blocking it', async () => {
  const html = await readFile(new URL('../extension/new-tab.html', import.meta.url), 'utf8');
  const scriptTags = html.match(/<script src="\.\/script\/[^"]+"><\/script>/g) || [];

  assert.equal(scriptTags.length, 0);
  assert.match(html, /<script src="\.\/script\/csv\.js" defer><\/script>/);
  assert.match(html, /<script src="\.\/script\/new-tab\.js" defer><\/script>/);
});

test('preconnects to the artwork image origin before running page scripts', async () => {
  const html = await readFile(new URL('../extension/new-tab.html', import.meta.url), 'utf8');

  const preconnectIndex = html.indexOf('<link rel="preconnect" href="https://api.nga.gov" />');
  const newTabScriptIndex = html.indexOf('<script src="./script/new-tab.js" defer></script>');

  assert.notEqual(preconnectIndex, -1);
  assert.notEqual(newTabScriptIndex, -1);
  assert.ok(preconnectIndex < newTabScriptIndex);
});

test('shows additional artwork info loading copy in the metadata panel', async () => {
  const html = await readFile(new URL('../extension/new-tab.html', import.meta.url), 'utf8');

  assert.match(html, /Loading additional info about artwork\.\.\./);
});

test('places additional artwork info loading copy after prefetched metadata', async () => {
  const html = await readFile(new URL('../extension/new-tab.html', import.meta.url), 'utf8');

  const titleIndex = html.indexOf('<h1 id="artwork-title"></h1>');
  const artistIndex = html.indexOf('<p id="artwork-creator" class="creator"></p>');
  const metadataListIndex = html.indexOf('<dl id="metadata-list"></dl>');
  const additionalLoadingIndex = html.indexOf('id="master-metadata-loading"');

  assert.notEqual(titleIndex, -1);
  assert.notEqual(artistIndex, -1);
  assert.notEqual(metadataListIndex, -1);
  assert.notEqual(additionalLoadingIndex, -1);
  assert.ok(titleIndex < artistIndex);
  assert.ok(artistIndex < metadataListIndex);
  assert.ok(metadataListIndex < additionalLoadingIndex);
});
