import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const diagramDir = join(root, 'docs/diagrams/uml/src');
const metadataPath = join(root, 'docs/diagrams/uml/diagrams.json');
const outputPath = join(root, 'docs/diagrams/uml/fcet-uml.drawio');
const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'));

const placements = {
  1: { x: 50, y: 150 },
  2: { x: 1720, y: 150 },
  3: { x: 3070, y: 150 },
  4: { x: 4890, y: 150 },
  5: { x: 50, y: 1420 },
  6: { x: 2880, y: 1420 },
  7: { x: 4920, y: 1420 },
  8: { x: 50, y: 3140 },
  9: { x: 3880, y: 3140 },
};

function attributes(tag) {
  const result = {};
  for (const match of tag.matchAll(/([\w:-]+)="([^"]*)"/g)) result[match[1]] = match[2];
  return result;
}

function cells(xml) {
  return [...xml.matchAll(/<mxCell\b[^>]*\/>|<mxCell\b[^>]*>[\s\S]*?<\/mxCell>/g)]
    .map((match) => match[0]);
}

function tagOf(cell) {
  return cell.match(/^<mxCell\b[^>]*>/)?.[0] ?? cell;
}

function parseXml(xml, name) {
  const stack = [];
  const tokens = [...xml.matchAll(/<[^>]+>/g)].map((match) => match[0]);
  for (const token of tokens) {
    if (token.startsWith('<?') || token.startsWith('<!')) continue;
    const closing = token.startsWith('</');
    const tagName = token.match(/^<\/?([\w:-]+)/)?.[1];
    if (!tagName) throw new Error(name + ': malformed XML tag ' + token);
    if (closing) {
      const open = stack.pop();
      if (open !== tagName) throw new Error(name + ': closing ' + tagName + ' does not match ' + open);
    } else if (!token.endsWith('/>')) {
      stack.push(tagName);
    }
  }
  if (stack.length) throw new Error(name + ': unclosed XML tag ' + stack.at(-1));
  if (!xml.trim().startsWith('<mxGraphModel') || !xml.trim().endsWith('</mxGraphModel>')) {
    throw new Error(name + ': expected a complete mxGraphModel document');
  }
}

function collectRecords(xml, name) {
  const all = cells(xml).map((raw) => ({ raw, attrs: attributes(tagOf(raw)) }));
  const ids = new Set();
  for (const cell of all) {
    if (!cell.attrs.id) throw new Error(name + ': mxCell has no id');
    if (ids.has(cell.attrs.id)) throw new Error(name + ': duplicate cell id ' + cell.attrs.id);
    ids.add(cell.attrs.id);
  }
  for (const cell of all) {
    if (cell.attrs.edge !== '1') continue;
    if (!cell.attrs.source || !cell.attrs.target) {
      throw new Error(name + ': edge ' + cell.attrs.id + ' must have source and target');
    }
    if (!ids.has(cell.attrs.source) || !ids.has(cell.attrs.target)) {
      throw new Error(name + ': edge ' + cell.attrs.id + ' points to a missing cell');
    }
  }
  return all;
}

function geometry(cell) {
  const match = cell.raw.match(/<mxGeometry\b([^>]*)>/);
  return match ? attributes(match[0]) : {};
}

function overlaps(a, b) {
  return Number(a.x) < Number(b.x) + Number(b.width)
    && Number(a.x) + Number(a.width) > Number(b.x)
    && Number(a.y) < Number(b.y) + Number(b.height)
    && Number(a.y) + Number(a.height) > Number(b.y);
}

function checkOverlaps(records, name) {
  const vertices = records.filter((cell) =>
    cell.attrs.vertex === '1'
    && cell.attrs.parent === '1'
    && cell.attrs['data-check-ignore'] !== '1'
  ).map((cell) => ({ id: cell.attrs.id, ...geometry(cell) }));

  for (let i = 0; i < vertices.length; i += 1) {
    const a = vertices[i];
    if (![a.x, a.y, a.width, a.height].every((value) => Number.isFinite(Number(value)))) continue;
    for (let j = i + 1; j < vertices.length; j += 1) {
      const b = vertices[j];
      if (![b.x, b.y, b.width, b.height].every((value) => Number.isFinite(Number(value)))) continue;
      if (overlaps(a, b)) throw new Error(name + ': top-level vertices overlap: ' + a.id + ' and ' + b.id);
    }
  }
}

function replaceAttribute(cell, name, value) {
  const escaped = String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  return cell.replace(new RegExp('(\\s' + name + '=")[^"]*(")'), '$1' + escaped + '$2');
}

function shiftGeometryAttribute(cell, attribute, amount) {
  const geometryStart = cell.indexOf('<mxGeometry');
  if (geometryStart < 0) return cell;
  const geometryEnd = cell.indexOf('>', geometryStart);
  if (geometryEnd < 0) return cell;
  const startTag = cell.slice(geometryStart, geometryEnd + 1);
  const values = attributes(startTag);
  if (values[attribute] === undefined) return cell;
  const shifted = Number(values[attribute]) + amount;
  const nextTag = replaceAttribute(startTag, attribute, shifted);
  return cell.slice(0, geometryStart) + nextTag + cell.slice(geometryEnd + 1);
}

function shiftEdgePoints(cell, dx, dy) {
  const arrayStart = cell.indexOf('<Array as="points">');
  if (arrayStart < 0) return cell;
  const arrayEnd = cell.indexOf('</Array>', arrayStart);
  if (arrayEnd < 0) return cell;
  let points = cell.slice(arrayStart, arrayEnd);
  for (const point of [...points.matchAll(/<mxPoint\b[^>]*\/>/g)].reverse()) {
    let rawPoint = point[0];
    const values = attributes(rawPoint);
    if (values.x !== undefined) rawPoint = replaceAttribute(rawPoint, 'x', Number(values.x) + dx);
    if (values.y !== undefined) rawPoint = replaceAttribute(rawPoint, 'y', Number(values.y) + dy);
    points = points.slice(0, point.index) + rawPoint + points.slice(point.index + point[0].length);
  }
  return cell.slice(0, arrayStart) + points + cell.slice(arrayEnd);
}

function prefixedCell(cell, prefix, dx, dy) {
  const cellAttrs = attributes(tagOf(cell));
  let updated = replaceAttribute(cell, 'id', prefix + cellAttrs.id);
  if (cellAttrs.parent && cellAttrs.parent !== '0' && cellAttrs.parent !== '1') {
    updated = replaceAttribute(updated, 'parent', prefix + cellAttrs.parent);
  }
  for (const attr of ['source', 'target']) {
    const value = cellAttrs[attr];
    if (value) updated = replaceAttribute(updated, attr, prefix + value);
  }
  if (cellAttrs.parent === '1') {
    if (cellAttrs.vertex === '1') {
      updated = shiftGeometryAttribute(updated, 'x', dx);
      updated = shiftGeometryAttribute(updated, 'y', dy);
    } else if (cellAttrs.edge === '1') {
      updated = shiftEdgePoints(updated, dx, dy);
    }
  }
  return updated;
}

function canvasCell(id, value, style, x, y, width, height, extra = '') {
  const ignored = extra.includes('data-check-ignore=') ? '' : ' data-check-ignore="1"';
  return '<mxCell id="' + id + '" value="' + value + '" style="' + style + '" vertex="1" parent="1"' + ignored + extra + '>'
    + '<mxGeometry x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" as="geometry"/>'
    + '</mxCell>';
}

function canvasLabel(id, label, x, y, width, height, size, bold = false) {
  const style = 'text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;whiteSpace=wrap;'
    + 'fontFamily=Helvetica;fontSize=' + size + ';fontColor=#182847;' + (bold ? 'fontStyle=1;' : '');
  return canvasCell(id, label, style, x, y, width, height);
}

function buildCanvas() {
  const outputCells = [];
  outputCells.push(canvasLabel('canvas_title', 'FCET Lecture Timetable Management System: UML diagrams', 50, 22, 6600, 62, 26, true));
  outputCells.push(canvasLabel('band_structural', 'Structural', 50, 104, 6600, 34, 19, true));
  outputCells.push(canvasLabel('band_behavioural', 'Behavioural', 50, 1374, 6600, 34, 19, true));
  outputCells.push(canvasLabel('band_interaction', 'Interaction', 50, 3094, 6600, 34, 19, true));

  for (const diagram of metadata) {
    const file = join(diagramDir, diagram.file);
    const xml = readFileSync(file, 'utf8');
    parseXml(xml, diagram.file);
    const records = collectRecords(xml, diagram.file);
    checkOverlaps(records, diagram.file);
    const model = xml.match(/^<mxGraphModel\b([^>]*)>/)?.[0];
    if (!model) throw new Error(diagram.file + ': mxGraphModel header was not found');
    const modelAttrs = attributes(model);
    const width = Number(modelAttrs.pageWidth);
    const height = Number(modelAttrs.pageHeight);
    if (!width || !height) throw new Error(diagram.file + ': pageWidth and pageHeight are required');
    const place = placements[diagram.no];
    if (!place) throw new Error('No canvas placement for diagram ' + diagram.no);
    const prefix = 'd' + String(diagram.no).padStart(2, '0') + '_';
    for (const record of records) {
      if (record.attrs.id === '0' || record.attrs.id === '1') continue;
      outputCells.push(prefixedCell(record.raw, prefix, place.x, place.y));
    }
  }

  const combined = '<mxGraphModel dx="6700" dy="4350" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="6700" pageHeight="4350" math="0" shadow="0">'
    + '<root><mxCell id="0"/><mxCell id="1" parent="0"/>'
    + outputCells.join('')
    + '</root></mxGraphModel>';
  parseXml(combined, 'combined canvas');
  const combinedRecords = collectRecords(combined, 'combined canvas');
  checkOverlaps(combinedRecords, 'combined canvas');
  return combined;
}

const sourceFiles = metadata.map((diagram) => diagram.file);
if (metadata.length !== 9) throw new Error('Expected exactly 9 UML diagrams');
for (const diagram of metadata) {
  const file = join(diagramDir, diagram.file);
  const xml = readFileSync(file, 'utf8');
  parseXml(xml, diagram.file);
  const records = collectRecords(xml, diagram.file);
  checkOverlaps(records, diagram.file);
}
const result = buildCanvas();

if (process.argv.includes('--check')) {
  console.log('Checked ' + sourceFiles.length + ' UML XML files, unique IDs, edge endpoints, and top-level vertex overlap.');
} else {
  writeFileSync(outputPath, '<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="app.diagrams.net" modified="' + new Date().toISOString() + '" agent="Codex" version="24.7.17" type="device"><diagram id="fcet-uml" name="FCET UML diagrams">'
    + result + '</diagram></mxfile>\n');
  console.log('Wrote ' + outputPath);
}
