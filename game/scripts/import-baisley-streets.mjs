// Rebuild the two 500 m street cells that meet at the 153 Street crossing.
// Use the same requests and converters as the game's live NYC street source.
import { mkdir, writeFile } from 'node:fs/promises';
import { cellBounds, cellQuery, convertFeatures, convertRows, convertTrees, layerQuery, treeQuery } from '../dist/streetscape.js';

const output = new URL('../dist/baisley-pond/', import.meta.url);
await mkdir(output, { recursive: true });
async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}
for (const key of ['35,10', '36,10']) {
  const bounds = cellBounds(key, 500), surfaces = [];
  for (const kind of ['roadbed', 'sidewalk']) {
    const rows = await download(cellQuery(kind, bounds));
    if (!Array.isArray(rows) || !rows.length || rows.length === 8000) throw new Error('Incomplete ' + kind + ' survey for ' + key);
    surfaces.push(...convertRows(kind, rows));
  }
  for (const kind of ['median', 'plaza', 'parking']) {
    const layer = await download(layerQuery(kind, bounds));
    if (!Array.isArray(layer.features) || layer.exceededTransferLimit) throw new Error('Incomplete ' + kind + ' survey for ' + key);
    surfaces.push(...convertFeatures(kind, layer.features));
  }
  const census = await download(treeQuery(bounds));
  if (!Array.isArray(census) || !census.length || census.length === 4000) throw new Error('Incomplete tree census for ' + key);
  const trees = convertTrees(census);
  await writeFile(new URL(key.replace(',', '_') + '.json', output), JSON.stringify({ surfaces, trees }) + '\n');
}
