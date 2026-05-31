const METADATA_INDEX_PATH = './data/artworks-by-id.json';

function extractArtworkId(url) {
  const value = String(url || '');
  const match = value.match(/art-object-page\.(\d+)\.html(?:[?#].*)?$/)
    || value.match(/\/artworks\/(\d+)(?:[/-][^?#]*)?(?:[?#].*)?$/);
  return match ? match[1] : null;
}

function firstPresent(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

function hasHighResolutionUrl(artwork) {
  return Boolean(artwork && artwork.highResolutionUrl);
}

function buildDownloadBaseName(artwork) {
  const parts = [
    artwork.creatorName,
    artwork.title,
    artwork.id && `nga-${artwork.id}`,
  ].filter(Boolean);

  return (parts.join(' - ') || 'nga-artwork')
    .replace(/[/\\?%*:|"<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

function buildImageDownloadFilename(artwork) {
  const baseName = buildDownloadBaseName(artwork);

  return `${baseName || 'nga-artwork'}.jpg`;
}

function buildDownloadFilename(artwork) {
  return buildImageDownloadFilename(artwork);
}

function buildMetadataDownloadFilename(artwork) {
  const baseName = buildDownloadBaseName(artwork);

  return `${baseName || 'nga-artwork'}.txt`;
}

function buildArtworkMetadataText(artwork) {
  const fields = [
    ['Artwork Title', artwork.title],
    ['Artwork Year', artwork.yearCreated],
    ['Artist Name', artwork.creatorName],
    ['Artist Bio', artwork.creatorDescription],
    ['Medium', artwork.medium],
    ['Source', artwork.artworkUrl],
    ['Inscriptions & Marks', artwork.inscriptionsAndMarks],
  ];

  return fields
    .map(([label, value]) => `${label}: ${value || ''}`)
    .join('\n');
}

function normalizeIndexedMetadata(id, indexedMetadata = {}) {
  if (Array.isArray(indexedMetadata)) {
    return {
      id,
      artworkUrl: indexedMetadata[0],
      highResolutionUrl: indexedMetadata[1],
      title: indexedMetadata[2],
      yearCreated: indexedMetadata[3],
      creatorName: indexedMetadata[4],
      creatorDescription: indexedMetadata[5],
      inscriptionsAndMarks: indexedMetadata[6],
      medium: indexedMetadata[7],
    };
  }

  return { id, ...indexedMetadata };
}

function parseFeedCaption(caption) {
  const value = firstPresent(caption);
  const parts = value.split(',').map(part => part.trim()).filter(Boolean);

  if (parts.length < 3) {
    return { title: value };
  }

  return {
    title: parts.slice(0, -2).join(', '),
    creatorName: parts[parts.length - 2],
    yearCreated: parts[parts.length - 1],
  };
}

function createArtworkDisplayModel(feedEntry, indexedMetadata) {
  const sourceArtworkUrl = firstPresent(
    feedEntry['block 2 link'],
    feedEntry['block 1 link'],
    feedEntry['block 3 link'],
  );
  const id = extractArtworkId(sourceArtworkUrl);
  const metadata = normalizeIndexedMetadata(id, indexedMetadata || {});
  const artworkUrl = firstPresent(metadata.artworkUrl, sourceArtworkUrl);
  const imageUrl = firstPresent(feedEntry['block 2'], feedEntry['background image'], feedEntry['block 1']);
  const feedCaption = parseFeedCaption(feedEntry['block 3']);

  return {
    id,
    imageUrl,
    artworkUrl,
    highResolutionUrl: firstPresent(metadata.highResolutionUrl),
    title: firstPresent(metadata.title, feedCaption.title),
    yearCreated: firstPresent(metadata.yearCreated, feedCaption.yearCreated),
    creatorName: firstPresent(metadata.creatorName, feedCaption.creatorName),
    creatorDescription: firstPresent(metadata.creatorDescription),
    inscriptionsAndMarks: firstPresent(metadata.inscriptionsAndMarks),
    medium: firstPresent(metadata.medium),
  };
}

async function loadMetadataIndex(path = METADATA_INDEX_PATH) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Unable to load artwork metadata index: ${response.status}`);
  }
  return response.json();
}

async function enrichFeedEntry(feedEntry, metadataIndexPromise = loadMetadataIndex()) {
  const sourceArtworkUrl = firstPresent(
    feedEntry['block 2 link'],
    feedEntry['block 1 link'],
    feedEntry['block 3 link'],
  );
  const id = extractArtworkId(sourceArtworkUrl);
  let indexedMetadata;

  try {
    const metadataIndex = await metadataIndexPromise;
    indexedMetadata = id ? metadataIndex[id] : undefined;
  } catch (err) {
    indexedMetadata = undefined;
  }

  return createArtworkDisplayModel(feedEntry, indexedMetadata);
}

if (typeof module !== 'undefined') {
  module.exports = {
    buildArtworkMetadataText,
    buildDownloadFilename,
    buildImageDownloadFilename,
    buildMetadataDownloadFilename,
    createArtworkDisplayModel,
    enrichFeedEntry,
    extractArtworkId,
    firstPresent,
    hasHighResolutionUrl,
    normalizeIndexedMetadata,
    parseFeedCaption,
  };
}
