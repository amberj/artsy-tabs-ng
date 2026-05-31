import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REQUIRED_HEADERS = [
  'Art ID',
  'NGA.gov url of art',
  'High Resolution Image direct URL',
  'Title',
  'Year Created',
  'Creator Name',
  'Creator Description',
  'Inscriptions & Marks',
  'Artwork Medium',
];

const FIELD_MAP = {
  'NGA.gov url of art': 'artworkUrl',
  'High Resolution Image direct URL': 'highResolutionUrl',
  'Title': 'title',
  'Year Created': 'yearCreated',
  'Creator Name': 'creatorName',
  'Creator Description': 'creatorDescription',
  'Inscriptions & Marks': 'inscriptionsAndMarks',
  'Artwork Medium': 'medium',
};

export function parseCSV(text) {
  const rows = [];
  let i = 0;
  const end = text.length;
  const nlSet = new Set('\r\n');
  const endSet = new Set(',\r\n');

  const readCell = () => {
    let value = '';

    if (i < end && text[i] === '"') {
      i += 1;
      while (i < end) {
        if (text[i] === '"') {
          i += 1;
          if (text[i] === '"') {
            value += '"';
          } else {
            break;
          }
        } else {
          value += text[i];
        }
        i += 1;
      }
    } else {
      while (i < end && !endSet.has(text[i])) {
        value += text[i];
        i += 1;
      }
    }

    return value;
  };

  while (i < end) {
    while (i < end && nlSet.has(text[i])) {
      i += 1;
    }

    if (i >= end) {
      break;
    }

    const row = [readCell()];
    while (i < end && text[i] === ',') {
      i += 1;
      row.push(readCell());
    }
    rows.push(row);
  }

  return rows;
}

export function buildArtworkIndex(csvText) {
  const rows = parseCSV(csvText);
  const [headers, ...dataRows] = rows;

  if (!headers) {
    throw new Error('master.csv is empty');
  }

  const headerIndexes = new Map(headers.map((header, index) => [header, index]));
  const missingHeaders = REQUIRED_HEADERS.filter((header) => !headerIndexes.has(header));
  if (missingHeaders.length > 0) {
    throw new Error(`master.csv is missing required header(s): ${missingHeaders.join(', ')}`);
  }

  const index = {};
  for (const row of dataRows) {
    const id = (row[headerIndexes.get('Art ID')] || '').trim();
    if (!id) {
      continue;
    }

    const record = {};
    for (const [csvHeader, outputField] of Object.entries(FIELD_MAP)) {
      const value = (row[headerIndexes.get(csvHeader)] || '').trim();
      if (value) {
        record[outputField] = value;
      }
    }

    if (Object.keys(record).length > 0) {
      index[id] = record;
    }
  }

  return index;
}

export async function buildArtworkIndexFile(inputPath, outputPath) {
  const csvText = await readFile(inputPath, 'utf8');
  const index = buildArtworkIndex(csvText);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(index)}\n`);
  return index;
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  const inputPath = process.argv[2] || 'master.csv';
  const outputPath = process.argv[3] || 'extension/data/artworks-by-id.json';
  const index = await buildArtworkIndexFile(inputPath, outputPath);
  console.log(`Wrote ${Object.keys(index).length} artwork records to ${outputPath}`);
}
