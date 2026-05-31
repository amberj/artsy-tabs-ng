/*
  Copyright 2020 Google LLC

  Licensed under the Apache License, Version 2.0 (the "License");
  you may not use this file except in compliance with the License.
  You may obtain a copy of the License at

    https://www.apache.org/licenses/LICENSE-2.0

  Unless required by applicable law or agreed to in writing, software
  distributed under the License is distributed on an "AS IS" BASIS,
  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
  See the License for the specific language governing permissions and
  limitations under the License.
*/


function setVisible(selector, show) {
  for (const el of document.querySelectorAll(selector)) {
    el.style.visibility = show ? 'visible' : 'hidden';
  }
}


function setHidden(id, hidden) {
  document.getElementById(id).hidden = hidden;
}


function optimizeArtworkImageUrl(src) {
  return String(src || '');
}


function waitForImage(img, src) {
  return new Promise((resolve, reject) => {
    img.addEventListener('load', resolve, {once: true});
    img.addEventListener('error', resolve, {once: true});
    img.decoding = 'async';
    img.fetchPriority = 'high';
    img.src = optimizeArtworkImageUrl(src);
  });
}


function removeChildren(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}


function renderText(id, value, options = {}) {
  const el = document.getElementById(id);
  el.textContent = value || '';
  if (!options.keepVisible) {
    el.hidden = !value;
  }
}


function renderMetadataList(artwork) {
  const list = document.getElementById('metadata-list');
  removeChildren(list);

  const fields = [
    {label: 'Year', value: artwork.yearCreated},
    {label: 'Bio', value: artwork.creatorDescription},
    {label: 'Art Medium', value: artwork.medium},
    {label: 'Inscriptions and marks', value: artwork.inscriptionsAndMarks},
    {
      label: 'Source',
      value: artwork.artworkUrl,
      render(description, value) {
        const link = document.createElement('a');
        link.href = value;
        link.rel = 'noopener';
        link.target = '_blank';
        link.textContent = value.replace(/^https?:\/\//, '');
        description.append(link);
      },
    },
  ];

  for (const field of fields) {
    const {label, value} = field;
    if (!value) {
      continue;
    }
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    if (field.render) {
      field.render(description, value);
    } else {
      description.textContent = value;
    }
    list.append(term, description);
  }
}


async function renderArtworkImage(artwork) {
  const img = document.getElementById('artwork-image');
  img.removeAttribute('src');
  img.alt = [artwork.title, artwork.creatorName].filter(Boolean).join(', ');

  if (artwork.imageUrl) {
    await waitForImage(img, artwork.imageUrl);
  }
}


function canDownloadMetadata() {
  return (
    typeof chrome !== 'undefined' &&
    chrome.downloads &&
    typeof URL !== 'undefined' &&
    typeof Blob !== 'undefined'
  );
}


function downloadArtworkImage(artwork) {
  if (!artwork.highResolutionUrl || typeof chrome === 'undefined' || !chrome.downloads) {
    return;
  }

  chrome.downloads.download({
    url: artwork.highResolutionUrl,
    filename: buildImageDownloadFilename(artwork),
    saveAs: false,
  }, () => {
    if (chrome.runtime.lastError) {
      console.warn(chrome.runtime.lastError.message);
    }
  });
}


function downloadArtworkMetadata(artwork) {
  if (!canDownloadMetadata()) {
    return;
  }

  const metadataBlob = new Blob([buildArtworkMetadataText(artwork)], {
    type: 'text/plain;charset=utf-8',
  });
  const metadataUrl = URL.createObjectURL(metadataBlob);

  chrome.downloads.download({
    url: metadataUrl,
    filename: buildMetadataDownloadFilename(artwork),
    saveAs: false,
  }, () => {
    URL.revokeObjectURL(metadataUrl);
    if (chrome.runtime.lastError) {
      console.warn(chrome.runtime.lastError.message);
    }
  });
}


function closeDownloadMenu() {
  document.getElementById('download-menu').open = false;
}


function renderActions(artwork) {
  const actionBar = document.getElementById('action-bar');
  const openButton = document.getElementById('open-high-resolution');
  const downloadMenu = document.getElementById('download-menu');
  const downloadBothButton = document.getElementById('download-artwork-and-metadata');
  const downloadImageButton = document.getElementById('download-artwork-image');
  const downloadMetadataButton = document.getElementById('download-artwork-metadata');
  const highResolutionAvailable = hasHighResolutionUrl(artwork);

  actionBar.hidden = false;
  openButton.hidden = !highResolutionAvailable;
  downloadMenu.hidden = false;
  downloadBothButton.disabled = !highResolutionAvailable;
  downloadImageButton.disabled = !highResolutionAvailable;

  openButton.onclick = () => {
    if (artwork.highResolutionUrl) {
      window.open(artwork.highResolutionUrl, '_blank', 'noopener');
    }
  };

  downloadBothButton.onclick = () => {
    downloadArtworkImage(artwork);
    downloadArtworkMetadata(artwork);
    closeDownloadMenu();
  };

  downloadImageButton.onclick = () => {
    downloadArtworkImage(artwork);
    closeDownloadMenu();
  };

  downloadMetadataButton.onclick = () => {
    downloadArtworkMetadata(artwork);
    closeDownloadMenu();
  };
}


function renderSheetMetadata(artwork) {
  renderText('artwork-title', artwork.title, {keepVisible: true});
}


function renderMasterMetadata(artwork) {
  renderText('artwork-creator', artwork.creatorName);
  document.getElementById('artist-section').hidden = !artwork.creatorName;
  renderMetadataList(artwork);
  renderActions(artwork);
}


async function renderSelectedEntry(entry) {
  const sheetArtwork = createArtworkDisplayModel(entry);

  setHidden('image-loading', false);
  const imageLoaded = renderArtworkImage(sheetArtwork);

  renderSheetMetadata(sheetArtwork);
  renderText('artwork-creator', sheetArtwork.creatorName);
  document.getElementById('artist-section').hidden = !sheetArtwork.creatorName;
  renderMetadataList({
    yearCreated: sheetArtwork.yearCreated,
  });
  setHidden('sheet-metadata-loading', true);
  setHidden('sheet-metadata', false);
  setHidden('master-metadata-loading', false);
  setHidden('master-metadata', false);

  await imageLoaded;
  setHidden('image-loading', true);

  const artwork = await enrichFeedEntry(entry);
  renderSheetMetadata(artwork);
  renderMasterMetadata(artwork);
  setHidden('master-metadata-loading', true);
  setHidden('master-metadata', false);
}


async function loadFeed(dbm) {
  let feed = await dbm.load();
  if (feed && feed.length) {
    return feed;
  }

  const sheet = await dbm.refresh();
  if (sheet && sheet.feed && sheet.feed.length) {
    await dbm.save();
    return sheet.feed;
  }

  return null;
}


async function main() {
  setVisible('#display', true);

  const dbm = new DBManager(SHEET_URL);
  const feed = await loadFeed(dbm);
  if (feed) {
    const entry = feed[Math.floor(Math.random() * feed.length)];
    await renderSelectedEntry(entry);
  } else {
    setVisible('#display', false);
    setVisible('#feed-error', true);
  }
}


if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main, {once: true});
} else {
  main();
}
