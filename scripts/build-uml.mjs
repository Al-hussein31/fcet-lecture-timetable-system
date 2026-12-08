import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const diagramDir = join(root, 'docs/diagrams/uml/src');
const metadataPath = join(root, 'docs/diagrams/uml/diagrams.json');
const outputPath = join(root, 'docs/diagrams/uml/fcet-uml.drawio');
const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'));

const maxWidth = 1400;
const maxHeight = 1000;
const bands = ['Structural', 'Behavioural', 'Interaction'];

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

function checkLayout(records, name, width, height) {
  const problems = [];
  const vertices = new Map();
  const vertexRecords = records.filter(({ attrs }) => attrs.vertex === '1');
  const byId = new Map(records.map((record) => [record.attrs.id, record]));
  const edgePaths = new Map();

  function vertexBox(record) {
    const { id, parent } = record.attrs;
    if (vertices.has(id)) return vertices.get(id);
    const g = geometry(record);
    const box = {
      id, x: Number(g.x ?? 0), y: Number(g.y ?? 0),
      width: Number(g.width), height: Number(g.height),
    };
    const parentRecord = byId.get(parent);
    if (parentRecord?.attrs.vertex === '1') {
      const parentBox = vertexBox(parentRecord);
      box.x += parentBox.x;
      box.y += parentBox.y;
    }
    if (![box.x, box.y, box.width, box.height].every(Number.isFinite)
        || box.width <= 0 || box.height <= 0) {
      throw new Error(name + ': invalid vertex geometry for ' + id);
    }
    vertices.set(id, box);
    return box;
  }

  for (const record of vertexRecords) {
    if (byId.get(record.attrs.parent)?.attrs.edge !== '1') vertexBox(record);
  }
  for (const { raw, attrs } of records.filter(({ attrs }) => attrs.edge === '1')) {
    const { id, source, target } = attrs;
    const style = Object.fromEntries((attrs.style ?? '').split(';').filter((s) => s.includes('='))
      .map((s) => s.split('=')));
    const endpoint = (vertex, side) => {
      const box = vertices.get(vertex);
      const x = Number(style[side + 'X']);
      const y = Number(style[side + 'Y']);
      if (!box || !(x >= 0 && x <= 1 && y >= 0 && y <= 1)
          || style[side + 'Perimeter'] !== '0' || style.noEdgeStyle !== '1') {
        throw new Error(name + ': ' + id + ' needs fixed endpoints and routing');
      }
      return { x: box.x + x * box.width, y: box.y + y * box.height };
    };
    const waypoints = raw.match(/<Array\s+as="points">([\s\S]*?)<\/Array>/)?.[1] ?? '';
    const points = [...waypoints.matchAll(/<mxPoint\b[^>]*\/>/g)].map(([point]) => {
      const { x, y } = attributes(point);
      if (!Number.isFinite(Number(x)) || !Number.isFinite(Number(y))) {
        throw new Error(name + ': invalid waypoint on ' + id);
      }
      return { x: Number(x), y: Number(y) };
    });
    edgePaths.set(id, [endpoint(source, 'exit'), ...points, endpoint(target, 'entry')]);
    if (attrs.value) throw new Error(name + ': give edge ' + id + ' a positioned label');
  }

  const labels = [];
  const obstacles = [];
  for (const record of vertexRecords) {
    const { id, parent, style } = record.attrs;
    if (record.attrs['data-check-container'] === '1' || /(?:^|;)opacity=0;/.test(style ?? '')) continue;
    const path = edgePaths.get(parent);
    const isLabel = path || record.attrs['data-check-label'] === '1';
    const box = path ? edgeLabelBox(record, path) : vertices.get(id);
    (isLabel ? labels : obstacles).push(box);
  }

  for (const box of [...vertices.values(), ...labels]) {
    if (!withinPage(box, width, height)
        || !withinPage({ x: box.x + box.width, y: box.y + box.height }, width, height)) {
      problems.push(box.id + ' is outside the diagram frame');
    }
  }
  for (const [id, path] of edgePaths) {
    if (path.some((point) => !withinPage(point, width, height))) problems.push(id + ' goes outside the diagram frame');
    const { source, target } = byId.get(id).attrs;
    const ends = new Set([source, target]);
    for (const end of [source, target]) {
      for (let parent = byId.get(end)?.attrs.parent; parent; parent = byId.get(parent)?.attrs.parent) {
        ends.add(parent);
      }
    }
    for (const box of [...obstacles, ...labels]) {
      if (!ends.has(box.id) && path.slice(1).some((point, index) => segmentCutsBox(path[index], point, box))) {
        problems.push(id + ' crosses ' + box.id);
      }
    }
  }

  for (const [index, first] of obstacles.entries()) {
    for (const second of obstacles.slice(index + 1)) {
      if (byId.get(first.id).attrs.parent === '1' && byId.get(second.id).attrs.parent === '1'
          && overlaps(first, second)) {
        problems.push(first.id + ' overlaps ' + second.id);
      }
    }
  }
  for (const [index, label] of labels.entries()) {
    for (const box of [...obstacles, ...labels.slice(index + 1)]) {
      if (overlaps(label, box)) problems.push(label.id + ' overlaps ' + box.id);
    }
  }
  return problems.map((problem) => name + ': ' + problem);
}

function withinPage({ x, y }, width, height) {
  return x >= 0 && x <= width && y >= 0 && y <= height;
}

// draw.io measures relative edge label x along the full path from -1 to 1.
function edgeLabelBox(record, path) {
  const g = geometry(record);
  const offset = attributes(record.raw.match(/<mxPoint\b[^>]*\bas="offset"[^>]*\/>/)?.[0] ?? '');
  const length = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const segments = path.slice(1).map((end, i) => ({ start: path[i], end, length: length(path[i], end) }))
    .filter((segment) => segment.length > 0);
  const total = segments.reduce((sum, segment) => sum + segment.length, 0);
  const relative = Number(g.x ?? 0);
  const width = Number(g.width);
  const height = Number(g.height);
  if (g.relative !== '1' || !(relative >= -1 && relative <= 1) || !total
      || !(width > 0 && height > 0)) {
    throw new Error('Invalid edge label geometry for ' + record.attrs.id);
  }
  let distance = (relative + 1) * total / 2;
  for (const segment of segments) {
    if (distance > segment.length && segment !== segments.at(-1)) {
      distance -= segment.length;
      continue;
    }
    const { start, end } = segment;
    const normal = Number(g.y ?? 0) / segment.length;
    const ratio = distance / segment.length;
    const x = start.x + (end.x - start.x) * ratio + (end.y - start.y) * normal;
    const y = start.y + (end.y - start.y) * ratio - (end.x - start.x) * normal;
    return {
      id: record.attrs.id, width, height,
      x: x + Number(offset.x ?? 0) - width / 2,
      y: y + Number(offset.y ?? 0) - height / 2,
    };
  }
}

// Clip the segment's parameter interval against both axes of the open rectangle.
function segmentCutsBox(start, end, box) {
  let enter = 0;
  let leave = 1;
  for (const [axis, extent] of [['x', 'width'], ['y', 'height']]) {
    const low = box[axis] + 0.001;
    const high = box[axis] + box[extent] - 0.001;
    const delta = end[axis] - start[axis];
    if (Math.abs(delta) < 0.000001) {
      if (start[axis] <= low || start[axis] >= high) return false;
    } else {
      const near = (low - start[axis]) / delta;
      const far = (high - start[axis]) / delta;
      enter = Math.max(enter, Math.min(near, far));
      leave = Math.min(leave, Math.max(near, far));
      if (enter >= leave) return false;
    }
  }
  return true;
}

function replaceAttribute(cell, name, value) {
  const escaped = String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  return cell.replace(new RegExp('(\\s' + name + '=")[^"]*(")'), (_, before, after) => before + escaped + after);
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
  const arrayStart = cell.search(/<Array\s+as="points">/);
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

function readDiagram(diagram) {
  const xml = readFileSync(join(diagramDir, diagram.file), 'utf8');
  parseXml(xml, diagram.file);
  const records = collectRecords(xml, diagram.file);
  const model = attributes(xml.trimStart().match(/^<mxGraphModel\b[^>]*>/)?.[0] ?? '');
  const width = Number(model.pageWidth);
  const height = Number(model.pageHeight);
  if (!(width > 0 && width <= maxWidth && height > 0 && height <= maxHeight)
      || Number(model.pageScale) !== 1) {
    throw new Error(diagram.file + ': expected scale 1 and a frame within ' + maxWidth + ' × ' + maxHeight);
  }
  const frame = records.find(({ attrs }) => attrs.id === 'frame');
  if (!frame || Number(geometry(frame).width) !== width || Number(geometry(frame).height) !== height) {
    throw new Error(diagram.file + ': frame must match the page dimensions');
  }
  return { ...diagram, records, width, height };
}

function buildCanvas(diagrams) {
  const margin = 50;
  const diagramGap = 68;
  const bandGap = 68;
  const bandWidth = (category) => {
    const row = diagrams.filter((diagram) => diagram.category === category);
    return row.reduce((sum, diagram) => sum + diagram.width, 0) + diagramGap * (row.length - 1);
  };
  const width = 2 * margin + Math.max(...bands.map(bandWidth));
  const outputCells = [
    canvasLabel('canvas_title', 'FCET Lecture Timetable Management System: UML diagrams', margin, 24, width - 2 * margin, 46, 26, true),
  ];
  let y = 99;
  for (const category of bands) {
    const row = diagrams.filter((diagram) => diagram.category === category);
    outputCells.push(canvasLabel('band_' + category.toLowerCase(), category, margin, y, width - 2 * margin, 32, 20, true));
    y += 48;
    let x = margin;
    for (const diagram of row) {
      const prefix = 'd' + String(diagram.no).padStart(2, '0') + '_';
      for (const { raw, attrs } of diagram.records) {
        if (attrs.id !== '0' && attrs.id !== '1') outputCells.push(prefixedCell(raw, prefix, x, y));
      }
      x += diagram.width + diagramGap;
    }
    y += Math.max(...row.map((diagram) => diagram.height)) + bandGap;
  }
  const height = y - bandGap + margin;
  const model = '<mxGraphModel dx="' + width + '" dy="' + height + '" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="' + width + '" pageHeight="' + height + '" math="0" shadow="0">';
  const combined = model + '\n<root>\n<mxCell id="0"/>\n<mxCell id="1" parent="0"/>\n'
    + outputCells.join('\n') + '\n</root>\n</mxGraphModel>';
  parseXml(combined, 'combined canvas');
  collectRecords(combined, 'combined canvas');
  return combined;
}

if (metadata.length !== 9 || new Set(metadata.map(({ no }) => no)).size !== 9
    || metadata.some(({ category }) => !bands.includes(category))) {
  throw new Error('Expected 9 distinct UML diagrams in the Structural, Behavioural and Interaction bands');
}
const diagrams = metadata.map(readDiagram);
const problems = diagrams.flatMap(({ records, file, width, height }) => checkLayout(records, file, width, height));
const checking = process.argv.includes('--check');
if (checking && problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  const output = '<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="app.diagrams.net" version="24.7.17" type="device"><diagram id="fcet-uml" name="FCET UML diagrams">\n'
    + buildCanvas(diagrams) + '\n</diagram></mxfile>\n';
  if (checking) {
    if (readFileSync(outputPath, 'utf8') !== output) throw new Error('Combined canvas is stale. Run npm run uml.');
    console.log('Checked all 9 UML diagrams for size, vertex overlaps, edge paths and label overlaps, and verified the combined canvas.');
  } else {
    writeFileSync(outputPath, output);
    console.log('Wrote ' + outputPath);
  }
}
