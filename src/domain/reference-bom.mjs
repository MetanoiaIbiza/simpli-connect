import {
  referenceColors, canonicalSku, getReferenceProduct,
  getSchubladenFrontArtNr, getEinzelschubladeArtNr, getKlapptuerArtNr, getTuerArtNr,
  getFlaechensetArtNr, getFlaechensetGlasArtNr, getLeiterArtNr,
} from './catalog.mjs';
import { ConfigValidationError, REFERENCE_MODULE_WIDTHS as MODULE_WIDTHS, parseCornerConfig, getCornerGeometry } from './corner-config.mjs';

export * from './catalog.mjs';
export { ConfigValidationError, parseCornerConfig, createCornerConfig, getCornerGeometry,
  toCornerChain, getCornerJointConfig, getCornerChainGeometry } from './corner-config.mjs';
const occupied = cell => Boolean(cell) && cell.type !== 'empty' && cell.type !== 'ghost';
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = (message, field) => { throw new ConfigValidationError(message, field); };
const money = value => Math.round((value + Number.EPSILON) * 100) / 100;

function topLook(cell, field) {
  if (!record(cell) || !referenceColors.includes(cell.color)) fail('Unbekannte oder fehlende Modulfarbe.', field);
  if (cell.material === 'glass' ? !['black', 'satin', 'clear'].includes(cell.glassFinish) : cell.material !== 'metal') fail('Ungültiges Material für den 20-cm-Aufsatz.', field);
  return { color: cell.color, material: cell.material, ...(cell.material === 'glass' ? { glassFinish: cell.glassFinish } : {}) };
}
/** Ein Aufsatz ist ein offenes Fach auf der Deckfläche darunter: Er braucht nur seine eigene Deckfläche. */
const topPanel = (cell, size) => cell.material === 'glass' ? getFlaechensetGlasArtNr(size, cell.glassFinish) : getFlaechensetArtNr(size, cell.color);

/**
 * Ergänzung der 3D-Website: ein 20-cm-Aufsatz je Spalte statt über die ganze Breite. top20 nennt je Spalte Farbe und Material, null heißt keiner.
 * Aus 40 wird dort die ganze Leiter 60, aus 80 die ganze 100, und zwar links und rechts der Spalte. Der Nachbar ist also gleich hoch oder niedriger.
 */
function parseTop20(input, grid) {
  const { top20, columns } = input;
  if (!Array.isArray(top20) || top20.length !== columns) fail('20-cm-Aufsätze je Spalte sind unvollständig.', 'top20');
  if (input.rowHeights.includes(20)) fail('20-cm-Aufsätze gibt es entweder je Spalte oder als ganze Reihe.', 'top20');
  const height = col => 40 * grid.filter(row => occupied(row[col])).length + (top20[col] ? 20 : 0);
  const ladders = Array.from({ length: columns + 1 }, (_, b) => Math.max(b ? height(b - 1) : 0, b < columns ? height(b) : 0));
  return top20.map((cell, col) => {
    if (cell === null) return null;
    const field = `top20.${col}`, look = topLook(cell, field);
    if (![60, 100].includes(height(col))) fail('Einen 20-cm-Aufsatz tragen nur Spalten mit 40 oder 80 cm Höhe.', field);
    if (ladders[col] !== height(col) || ladders[col + 1] !== height(col)) fail('Leitern mit 60 oder 100 cm stehen nie an einem höheren Nachbarn.', field);
    return look;
  });
}

/** Dasselbe für Eckmöbel: runs[i].columns[j].top20. Die Spalte braucht zwei eigene Leitern, am Eckfeld hängt der Flügel ohne eigene. */
function cornerTops(input, config, supports) {
  const tops = [], special = new Set();
  config.runs?.forEach((run, i) => run.columns.forEach((column, j) => {
    const cell = input.runs[i].columns[j].top20, field = `runs.${i}.columns.${j}.top20`, levels = column.cells.length, sides = [`${i}:${j}`, `${i}:${j + 1}`];
    if (cell === undefined || cell === null) return;
    tops.push({ width: column.width, cell: topLook(cell, field) });
    if (levels > 2) fail('Einen 20-cm-Aufsatz tragen nur Spalten mit 40 oder 80 cm Höhe.', field);
    if (sides.some(key => supports[key] !== levels)) fail('Leitern mit 60 oder 100 cm stehen nie an einem höheren Nachbarn.', field);
    sides.forEach(key => special.add(key));
  }));
  return { tops, special };
}

/** Bottom row is grid[0]. Returns a detached, validated configuration. */
export function parseReferenceGridConfig(input) {
  if (!record(input)) fail('Referenzkonfiguration fehlt oder ist ungültig.', 'config');
  const { rows, columns } = input;
  if (!Number.isInteger(rows) || rows < 1 || rows > 10) fail('Erlaubt sind 1 bis 10 Ebenen.', 'rows');
  if (!Number.isInteger(columns) || columns < 1 || columns > 24) fail('Erlaubt sind 1 bis 24 Spalten.', 'columns');
  if (!['metal', 'glass'].includes(input.material)) fail('Material muss metal oder glass sein.', 'material');
  if (input.material === 'glass' && !['black', 'satin', 'clear'].includes(input.glassFinish)) fail('Glasausführung fehlt oder ist ungültig.', 'glassFinish');
  if (input.material === 'metal' && input.glassFinish !== undefined) fail('Metall darf keine Glasausführung enthalten.', 'glassFinish');
  if (!['black-plastic', 'casters', 'chrome-adjustable'].includes(input.footType)) fail('Unbekannte Fußausführung.', 'footType');
  if (!Array.isArray(input.columnWidths) || input.columnWidths.length !== columns || !input.columnWidths.every(width => width === 38 || width === 75)) fail('Spaltenbreiten müssen 38 oder 75 cm sein.', 'columnWidths');
  if (!Array.isArray(input.rowHeights) || input.rowHeights.length !== rows || !input.rowHeights.every(height => [20, 38, 40].includes(height))) fail('Fachhöhen müssen 20, 38 oder 40 cm sein.', 'rowHeights');
  const first20 = input.rowHeights.indexOf(20);
  if (first20 !== -1 && (first20 === 0 || input.rowHeights.slice(first20).some(height => height !== 20))) fail('20-cm-Aufsätze sind nur als zusammenhängende obere Reihen auf einem Standardaufbau möglich.', 'rowHeights');
  if (!Array.isArray(input.grid) || input.grid.length !== rows) fail('Rasterzeilen sind unvollständig.', 'grid');

  const grid = input.grid.map((row, rowIndex) => {
    if (!Array.isArray(row) || row.length !== columns) fail('Rasterspalten sind unvollständig.', `grid.${rowIndex}`);
    return row.map((cell, colIndex) => {
      const field = `grid.${rowIndex}.${colIndex}`;
      if (!record(cell)) fail('Ungültiges Modul.', field);
      if (cell.row !== rowIndex || cell.col !== colIndex) fail('Modulkoordinaten stimmen nicht überein.', field);
      if (cell.type !== 'empty' && cell.type !== 'ghost') {
        if (!Object.hasOwn(MODULE_WIDTHS, cell.type)) fail(`Unbekannter oder nicht mehr verfügbarer Modultyp: ${String(cell.type)}`, `${field}.type`);
        if (!MODULE_WIDTHS[cell.type].includes(input.columnWidths[colIndex])) fail('Modultyp passt nicht zur Spaltenbreite.', `${field}.type`);
      }
      if (!referenceColors.includes(cell.color)) fail('Unbekannte oder fehlende Modulfarbe.', `${field}.color`);
      if (cell.reverseFront !== undefined && typeof cell.reverseFront !== 'boolean') fail('Ungültige Frontorientierung.', `${field}.reverseFront`);
      if (cell.material !== undefined && !['metal', 'glass'].includes(cell.material)) fail('Ungültiges Modulmaterial.', `${field}.material`);
      const material = cell.material ?? input.material;
      const glassFinish = cell.glassFinish ?? (material === input.material ? input.glassFinish : undefined);
      if (material === 'glass' && !['black', 'satin', 'clear'].includes(glassFinish)) fail('Glasausführung fehlt oder ist ungültig.', `${field}.glassFinish`);
      if (material === 'metal' && cell.glassFinish !== undefined) fail('Metall darf keine Glasausführung enthalten.', `${field}.glassFinish`);
      if (occupied(cell)) {
        if (input.rowHeights[rowIndex] === 20 && cell.type !== 'offenes-fach') fail('20-cm-Aufsätze bleiben offen: keine Funktionen, Seiten- oder Rückwände.', `${field}.type`);
        if (material === 'glass' && !['offenes-fach', 'ohne-seitenwaende', 'ohne-rueckwand', 'mit-rueckwand'].includes(cell.type)) fail('Glasmodule können keine Türen, Klappen oder Schubladen enthalten.', `${field}.type`);
      }
      return { id: `cell-${rowIndex}-${colIndex}`, row: rowIndex, col: colIndex, type: cell.type, color: cell.color,
        ...(cell.reverseFront ? { reverseFront: true } : {}), ...(cell.material !== undefined ? { material: cell.material } : {}),
        ...(cell.glassFinish !== undefined ? { glassFinish: cell.glassFinish } : {}) };
    });
  });
  for (let row = 1; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      if (occupied(grid[row][col]) && !occupied(grid[row - 1][col])) fail('Das Modul benötigt Unterstützung direkt darunter.', `grid.${row}.${col}`);
    }
  }
  const top20 = input.top20 === undefined ? undefined : parseTop20(input, grid);
  return {
    ...(top20 ? { top20 } : {}),
    columns, rows, columnWidths: [...input.columnWidths], rowHeights: [...input.rowHeights], grid,
    material: input.material, ...(input.material === 'glass' ? { glassFinish: input.glassFinish } : {}), footType: input.footType,
  };
}
export const parseConfiguration = input => input?.layout === 'corner' ? parseCornerConfig(input) : parseReferenceGridConfig(input);
export const validateConfig = parseConfiguration;

const NO_SIDES = new Set(['offenes-fach', 'ohne-seitenwaende']);
const NO_BACK = new Set(['offenes-fach', 'ohne-rueckwand']);
const SINGLE_DOOR = new Set(['mit-tuere-links', 'mit-tuere-rechts', 'abschliessbar-rechts']);
const DOUBLE_DOOR = new Set(['mit-tueren', 'abschliessbare-tueren']);
const TWO_FUNCTION_WALLS = new Set(['mit-doppelschublade', 'mit-einzelschublade',
  'mit-klapptuer', 'mit-klapptuer-oben', ...DOUBLE_DOOR]);

export function hasFunctionWall(cell, side) {
  if (!occupied(cell)) return false;
  if (TWO_FUNCTION_WALLS.has(cell.type)) return true;
  if (cell.reverseFront) side = side === 'left' ? 'right' : 'left';
  // For the lock-right variant the hinge (and function wall) is on the left.
  return side === 'left' ? cell.type === 'mit-tuere-links' || cell.type === 'abschliessbar-rechts'
    : cell.type === 'mit-tuere-rechts';
}

function sideCoverCount(config, row, col, cell) {
  if (NO_SIDES.has(cell.type)) return 0;
  // Two facing stainless function walls replace the cover panels at their
  // shared ladder. Keep both function walls and all exposed outer covers.
  const leftCovered = hasFunctionWall(cell, 'left')
    && hasFunctionWall(config.grid[row][col - 1], 'right');
  const rightCovered = hasFunctionWall(cell, 'right')
    && hasFunctionWall(config.grid[row][col + 1], 'left');
  return 2 - Number(leftCovered) - Number(rightCovered);
}

/**
 * Website items retain the deployed SKU and price basis. Physical components
 * expand complete flap assemblies and gas-damper pairs for later JTL mapping.
 * No JTL identity, inventory availability, or JTL price is inferred here.
 */
export function calculateReferenceBom(input) {
  if (input?.layout === 'corner') return calculateCornerBom(input);
  const config = parseReferenceGridConfig(input);
  const requirements = new Map();
  const activeCells = [];
  const columnTops = new Map();

  const add = (sku, pieces, label) => {
    if (!Number.isSafeInteger(pieces) || pieces < 0) throw new RangeError(`Ungültige Bedarfsmenge für ${sku}.`);
    if (!pieces) return;
    const product = getReferenceProduct(sku);
    const entry = requirements.get(product.artNr) ?? { product, pieces: 0, usage: new Map() };
    entry.pieces += pieces;
    entry.usage.set(label, (entry.usage.get(label) ?? 0) + pieces);
    requirements.set(product.artNr, entry);
  };
  config.grid.forEach((row, rowIndex) => row.forEach((cell, col) => {
    if (occupied(cell)) {
      activeCells.push({ row: rowIndex, col, cell });
      columnTops.set(col, rowIndex + 1);
    }
  }));

  let feet = 0;
  for (let boundary = 0; boundary <= config.columns; boundary++) {
    const levels = Math.max(columnTops.get(boundary - 1) ?? 0, columnTops.get(boundary) ?? 0);
    if (!levels) continue;
    feet += 2;
    const rows20 = config.rowHeights.slice(0, levels).filter(height => height === 20).length;
    const top20Count = rows20 + Number([boundary - 1, boundary].some(col => config.top20?.[col] && columnTops.get(col) === levels));
    const baseHeight = (levels - rows20) * 40;
    const replacesBase = top20Count > 0 && (baseHeight === 40 || baseHeight === 80);
    add(getLeiterArtNr(replacesBase ? baseHeight + 20 : Math.min(baseHeight, 200)).artNr, 1, 'Regalleitern');
    if (baseHeight > 200) add('SIM001A', (baseHeight - 200) / 40, 'Regalleiter-Erweiterungen');
    if (top20Count > Number(replacesBase)) add('SIM001B', top20Count - Number(replacesBase), 'Regalleiter-Erweiterungen 20 cm');
  }
  for (const [col, levels] of columnTops) add(config.columnWidths[col] === 38 ? 'SIM006' : 'SIM007', (levels + 1 + Number(Boolean(config.top20?.[col]))) * 2, 'Verbindungsstangen');

  for (const { row, col, cell } of activeCells) {
    const size = config.columnWidths[col] === 38 ? 40 : 80;
    const panelSku = getFlaechensetArtNr(size, cell.color);
    const material = cell.material ?? config.material;
    const finish = cell.glassFinish ?? config.glassFinish;
    const floorSku = material === 'glass' ? getFlaechensetGlasArtNr(size, finish) : panelSku;
    add(floorSku, occupied(config.grid[row - 1]?.[col]) ? 1 : 2, 'Böden und Deckflächen');
    if (!NO_BACK.has(cell.type)) add(material === 'glass' ? floorSku : panelSku, 1, 'Rückwände');
    add(material === 'glass' ? getFlaechensetGlasArtNr(40, finish) : getFlaechensetArtNr(40, cell.color), sideCoverCount(config, row, col, cell), 'Seitenwände');

    if (SINGLE_DOOR.has(cell.type) || DOUBLE_DOOR.has(cell.type)) {
      const doors = SINGLE_DOOR.has(cell.type) ? 1 : 2;
      add(getTuerArtNr(cell.color), doors, 'Türen');
      add('SIM023', doors, 'Montage für Türen');
    }
    if (cell.type.startsWith('abschliessbar')) add('SIM1000a', 1, 'Schlösser');
    if (cell.type === 'mit-doppelschublade' || cell.type === 'mit-einzelschublade') {
      const isDouble = cell.type === 'mit-doppelschublade';
      const bodies = isDouble ? 2 : 1;
      add('SIM018', bodies, 'Schubladenkorpusse');
      add(isDouble ? getSchubladenFrontArtNr(cell.color) : getEinzelschubladeArtNr(cell.color), bodies, isDouble ? 'Schubladenfronten 20 cm' : 'Schubladenfronten 40 cm');
      // Sales demand is independent of where the warehouse stores the walls.
      add('SIM023', 2, isDouble ? 'Montage für Doppelschubladen' : 'Montage für Einzelschubladen');
    }
    if (cell.type === 'mit-klapptuer' || cell.type === 'mit-klapptuer-oben') {
      add(getKlapptuerArtNr(cell.color), 1, 'Klapptür inklusive Front und Scharnier');
      add('SIM023', 2, 'Montage für Klappen');
      if (cell.type === 'mit-klapptuer-oben') add('SIM033', 2, 'Gasdruckdämpfer für obere Klappen');
    }
  }

  config.top20?.forEach((cell, col) => { if (cell) add(topPanel(cell, config.columnWidths[col] === 38 ? 40 : 80), 1, 'Böden und Deckflächen'); });

  // Black standard feet belong to each ladder, not to a separate sale or pick
  // position. Only explicitly selected replacement feet enter the BOM.
  if (config.footType !== 'black-plastic') {
    add(config.footType === 'casters' ? 'SIM029' : 'SIM030', feet, 'Füße an belegten Rahmenpositionen');
  }

  return finalizeReferenceBom(requirements);
}

function finalizeReferenceBom(requirements) {
  const items = [...requirements.values()].map(({ product, pieces, usage }) => {
    const quantity = product.artNr === 'SIM018' ? pieces / product.packSize : Math.ceil(pieces / product.packSize);
    const totalPieces = quantity * product.packSize;
    const includedComponents = (product.includedComponents ?? []).map(component => ({
      articleNo: component.articleNo, name: component.name, quantity: quantity * component.quantity,
      requiredPieces: quantity * component.quantity, provenance: 'Referenzkatalog: enthaltener Lieferumfang.',
    }));
    const horizontalPieces = usage.get('Böden und Deckflächen') ?? 0;
    if (product.category === 'flaechenset' && product.size === 80) includedComponents.push({
      name: 'Spreiznieten · 4 je 80er-Metallset, beigelegt',
      quantity: 2 * totalPieces, requiredPieces: 2 * horizontalPieces,
      provenance: 'Beiliegender Packinhalt laut Referenz; horizontaler Montagebedarf vom Auftraggeber am 17.09.2026 erklärt.',
    });
    if (product.category === 'flaechenset-glas') {
      includedComponents.push({ name: 'Glasecken · 4 je Fläche, beigelegt', quantity: 4 * totalPieces, requiredPieces: 4 * pieces, provenance: 'Original-Montageblatt 2; Referenz-BOM.' });
      if (product.size === 80) includedComponents.push({
        name: 'Glas-Tragstäbe · 2 je 80er-Glasset, beigelegt',
        quantity: totalPieces, requiredPieces: horizontalPieces,
        provenance: 'Vom Auftraggeber am 17.09.2026 bestätigt: 2 Tragstäbe je Glasset; 1 je horizontaler Glasfläche zwischen den gegenüberliegenden Mittellöchern der SIM007-Stangen.',
      });
    }
    if (product.category === 'klapptuer') includedComponents.push({ name: 'SIM025-Front und Scharnier SIM025-schan · enthalten', quantity, requiredPieces: pieces, provenance: 'Bestätigte Klapptür-Baugruppe.' });
    return {
      id: canonicalSku(product.artNr), websiteSku: product.artNr, canonicalSku: canonicalSku(product.artNr), jtlSku: null,
      name: product.name, quantity, pricePerUnit: product.price, total: money(product.price * quantity),
      packSize: product.packSize, totalPieces, requiredPieces: pieces,
      usage: [...usage].map(([label, quantity]) => ({ label, quantity })),
      ...(includedComponents.length ? { includedComponents } : {}),
      priceSource: product.priceSource, priceSourceLabel: product.priceSourceLabel,
      priceJtlSku: product.priceJtlSku, priceObservedAt: product.priceObservedAt,
      source: product.priceSource === 'jtl-selling-price-snapshot' ? 'jtl-snapshot' : 'reference',
    };
  });

  const packingPlan = calculatePackingPlan(items);
  const wallPlan = packingPlan.find(entry => entry.sku === 'SIM023');
  const wallItem = items.find(item => item.id === 'SIM023');
  if (wallItem && items.some(item => item.id === 'SIM018')) wallItem.usage.push(
    { label: 'Bereits in geschlossenen SIM018-Packungen', quantity: wallPlan.packagedQuantity },
    { label: 'Zusätzlich zu packen', quantity: wallPlan.looseQuantity },
  );
  const physicalComponents = expandPhysicalComponents(items, packingPlan);
  const priorPrices = items.filter(item => item.priceSource !== 'jtl-selling-price-snapshot');
  const warnings = priorPrices.length ? [`${priorPrices.length} Positionen verwenden dokumentierte Referenzpreise: ${priorPrices.map(item => item.id).join(', ')}.`] : [];
  const extension20 = items.some(item => item.id === 'SIM001B') && getReferenceProduct('SIM001B');
  if (Number.isInteger(extension20?.deliveryWeeks) && extension20.deliveryWeeks > 0) {
    warnings.push(`Das 20-cm-Aufbaumodul SIM001B hat eine Lieferzeit von ${extension20.deliveryWeeks} Wochen.`);
  }
  const corrections = wallPlan?.packagedQuantity ? [{
    code: 'FUNCTION_WALL_SEPARATE_SALE', sku: 'SIM023', quantity: wallPlan.packagedQuantity,
    required: wallPlan.requiredQuantity, packagedQuantity: wallPlan.packagedQuantity,
    amount: money(wallPlan.packagedQuantity * getReferenceProduct('SIM023').price),
    reason: 'SIM023 wird separat verkauft. Nur volle, geschlossene SIM018-Packungen liefern je zwei bereits gepackte Wände. Halbe Packungen werden neu bestückt; Verkaufsmenge und Preis bleiben unabhängig davon.',
  }] : [];
  return {
    items, totalPrice: money(items.reduce((sum, item) => sum + item.total, 0)), warnings,
    blocked: false, unresolvedRequirements: [], physicalComponents, packingPlan, corrections,
    mappingStatus: 'requires-explicit-jtl-mapping', priceSource: priorPrices.length ? 'mixed-reference-prices' : 'jtl-selling-price-snapshot',
  };
}

export function calculateCornerBom(input) {
  const config = parseCornerConfig(input), geometry = getCornerGeometry(config), requirements = new Map();
  const chain = config.version === 2;
  const columns = chain ? config.runs.flatMap(run => run.columns) : Object.values(config.arms).flat();
  const joints = chain ? geometry.joints : [{ joint: 0, config, jointPlanes: geometry.jointPlanes }];
  const add = (sku, pieces, label) => {
    if (!Number.isSafeInteger(pieces) || pieces < 0) throw new RangeError('Ungültiger Eckbedarf.');
    if (!pieces) return;
    const product = getReferenceProduct(sku), entry = requirements.get(product.artNr) ?? { product, pieces: 0, usage: new Map() };
    entry.pieces += pieces; entry.usage.set(label, (entry.usage.get(label) ?? 0) + pieces);
    requirements.set(product.artNr, entry);
  };
  const { tops, special } = cornerTops(input, config, geometry.supportHeights);
  for (const [key, levels] of Object.entries(geometry.supportHeights ?? geometry.ladderHeights)) {
    add(getLeiterArtNr(special.has(key) ? 40 * levels + 20 : Math.min(40 * levels, 200)).artNr, 1, 'Regalleitern');
    if (levels > 5) add('SIM001A', levels - 5, 'Regalleiter-Erweiterungen');
  }
  for (const { width, cell } of tops) {
    add(width === 38 ? 'SIM006' : 'SIM007', 2, 'Verbindungsstangen');
    add(topPanel(cell, width === 38 ? 40 : 80), 1, 'Böden und Deckflächen');
  }
  for (const column of columns) {
    add(column.width === 38 ? 'SIM006' : 'SIM007', 2 * (column.cells.length + 1), 'Verbindungsstangen');
  }
  for (const joint of joints) if (joint.config.variant === 'corner40') {
    add('SIM006', 2 * (joint.config.cornerHeight + 1), 'Verbindungsstangen');
    add('SIM101', joint.jointPlanes, 'Eckanschluss · je ein Innen- und Außenverbinder');
  }
  if (config.footType !== 'black-plastic') add(config.footType === 'casters' ? 'SIM029' : 'SIM030', geometry.feetCount, 'Füße an belegten Rahmenpositionen');
  // Reuse proven panel/function demand, but combine physical pieces BEFORE pack rounding.
  const grids = chain ? [...geometry.runGrids, ...geometry.cornerGrids] : [geometry.armGrids.a, geometry.armGrids.b, geometry.cornerGrid].filter(Boolean);
  for (const grid of grids) {
    for (const item of calculateReferenceBom(grid).items) {
      const product = getReferenceProduct(item.id);
      if (['leiter', 'stangenset'].includes(product.category) || ['SIM001A', 'SIM029', 'SIM030'].includes(item.id)) continue;
      for (const use of item.usage) {
        if (['Bereits in geschlossenen SIM018-Packungen', 'Zusätzlich zu packen'].includes(use.label)) continue;
        add(item.id, use.quantity, use.label);
      }
    }
  }
  const removePieces = (sku, pieces, label) => {
    const entry = requirements.get(getReferenceProduct(sku).artNr);
    if (!entry || (entry.usage.get(label) ?? 0) < pieces) throw new Error(`Fehlender Eckbedarf für ${sku}: ${label}`);
    entry.pieces -= pieces; entry.usage.set(label, entry.usage.get(label) - pieces);
    if (!entry.pieces) requirements.delete(entry.product.artNr);
  };
  // The inner connection stays open. Infill demand follows the same exposed
  // edges as the CAD assembly, before sales packs are rounded.
  for (const joint of joints) {
    const local = joint.config, hostArm = local.hostArm ?? 'a', sideArm = hostArm === 'a' ? 'b' : 'a';
    for (const arm of ['a', 'b']) local.arms[arm][0].cells.forEach((cell, row) => {
    if (!NO_SIDES.has(cell.type) && (local.variant === 'corner40' || arm === sideArm)) {
      const material = cell.material ?? local.arms[arm][0].material ?? 'metal';
      removePieces(material === 'glass' ? getFlaechensetGlasArtNr(40, cell.glassFinish ?? local.arms[arm][0].glassFinish) : getFlaechensetArtNr(40, cell.color), 1, 'Seitenwände');
    }
    if (local.variant === 'corner40' && !NO_BACK.has(cell.type)) {
      add(getFlaechensetArtNr(40, cell.color), 1, 'Rückwände am quadratischen Eckfeld');
    }
    if (local.variant === 'through-hole' && arm === hostArm && (!chain || local.direction === config.facing) // at an outer corner the side arm stands behind the host and covers no door
        && row < local.arms[sideArm][0].cells.length && DOUBLE_DOOR.has(cell.type)) {
      removePieces(getTuerArtNr(cell.color), 1, 'Türen');
      removePieces('SIM023', 1, 'Montage für Türen');
    }
  });
  }
  const bom = finalizeReferenceBom(requirements), manufacturingRequirements = [];
  const connector = bom.items.find(item => item.id === 'SIM101');
  if (connector) connector.includedComponents = ['Innenverbinder', 'Außenverbinder'].map(name => ({
    name, quantity: connector.quantity, requiredPieces: connector.quantity,
    provenance: 'Auftraggeber: ein Eckverbinderartikel enthält einen Innen- und einen Außenverbinder.',
  }));
  for (const joint of joints) if (joint.config.variant === 'through-hole') {
    const local = joint.config, hostArm = local.hostArm ?? 'a', sideArm = hostArm === 'a' ? 'b' : 'a';
    const count = joint.jointPlanes, suffix = chain ? `-joint-${joint.joint}` : '';
    manufacturingRequirements.push(
      { id: `corner-80-through-drilling${suffix}`, kind: 'machining', name: 'Durchgangsbohrung an 80er-Stange',
        quantity: count, unit: 'Stück', baseSku: 'SIM007', replacesStandardPieces: true,
        specification: { ...(chain ? { joint: joint.joint } : {}), connection: `host-${hostArm}-to-arm-${sideArm}`, direction: local.direction, planes: Array.from({ length: count }, (_, i) => i),
          note: 'Bearbeitung der vorhandenen Basisstangen; Bohrmaß und Fertigungsfreigabe sind vor Ausführung zu bestätigen.' },
        price: null, jtlSku: null },
      { id: `corner-outer-connector${suffix}`, kind: 'part', name: 'Einzelner Außenverbinder für Durchgangsanschluss', quantity: count, unit: 'Stück', price: null, jtlSku: null },
      { id: `corner-normal-connector${suffix}`, kind: 'part', name: 'Normalverbinder für Durchgangsanschluss', quantity: count, unit: 'Stück', price: null, jtlSku: null },
    );
  }
  if (manufacturingRequirements.length) {
    const count = geometry.drilledRailPieces;
    const rods = bom.items.find(item => item.id === 'SIM007');
    rods.manufacturingPieces = count;
    rods.standardPieces = rods.totalPieces - count;
    const physical = bom.physicalComponents.find(item => item.sku === 'SIM007');
    physical.manufacturingPieces = count; physical.standardPieces = physical.physicalPieces - count;
    bom.warnings.push('Durchgangsanschluss: Basisstangen sind enthalten; Bearbeitung und Einzelverbinder benötigen ein geprüftes Angebot. Der Teilpreis ist kein vollständiger Möbelpreis.');
  }
  return { ...bom, config, geometry, pricingComplete: !manufacturingRequirements.length,
    knownSubtotal: bom.totalPrice, totalPrice: manufacturingRequirements.length ? null : bom.totalPrice,
    quoteOnly: Boolean(manufacturingRequirements.length), manufacturingRequirements,
    unresolvedRequirements: manufacturingRequirements, packingComplete: !manufacturingRequirements.length };
}

/** Credit only whole unopened packs, after aggregating all corpus quantities. */
export function calculatePackingPlan(items) {
  let requiredQuantity = 0;
  let corpusQuantity = 0;
  for (const item of items) {
    if (canonicalSku(item.id) === 'SIM023') requiredQuantity += item.quantity;
    if (canonicalSku(item.id) === 'SIM018') corpusQuantity += item.quantity;
  }
  if (!requiredQuantity && !corpusQuantity) return [];
  const wall = getReferenceProduct('SIM018').packagedComponents.find(component => component.articleNo === 'SIM023');
  // An opened half pack can be repacked, so it carries no fixed wall credit.
  // Sum first: two separately ordered halves may ship as one closed full pack.
  const packagedAvailableQuantity = Math.floor(corpusQuantity) * wall.quantity;
  const packagedQuantity = Math.min(requiredQuantity, packagedAvailableQuantity);
  return [{ sku: 'SIM023', requiredQuantity, packagedWithSku: 'SIM018', packagedAvailableQuantity,
    packagedQuantity, looseQuantity: requiredQuantity - packagedQuantity,
    retainQuantity: packagedAvailableQuantity - packagedQuantity }];
}

// Also used for the complete cart: expand its aggregated sale lines once so
// separate configurations and individual parts share the same pack allocation.
export function expandPhysicalComponents(items, packingPlan) {
  const components = new Map();
  function add(sku, quantity, unit, packSize, source, includedQuantity = 0) {
    const key = `${sku}|${unit}`;
    const entry = components.get(key) ?? {
      sku, canonicalSku: canonicalSku(sku), jtlSku: null, quantity: 0, unit, packSize,
      physicalPieces: 0, includedQuantity: 0, additionalQuantity: 0, websiteSources: [],
    };
    entry.quantity += quantity;
    entry.physicalPieces += quantity * packSize;
    entry.includedQuantity += includedQuantity;
    entry.additionalQuantity += quantity - includedQuantity;
    entry.websiteSources.push(source);
    components.set(key, entry);
  }
  for (const item of items) {
    const product = getReferenceProduct(item.id);
    const source = { sku: item.websiteSku ?? item.id, quantity: item.quantity };
    if (product.category === 'klapptuer') {
      add(canonicalSku(getEinzelschubladeArtNr(product.color)), item.quantity, 'piece', 1, { ...source, relation: 'included-in-flap' }, item.quantity);
      add('SIM025-schan', item.quantity, 'hinge-set', 1, { ...source, relation: 'included-in-flap' }, item.quantity);
    } else if (item.id === 'SIM033') {
      if (item.quantity % 2 !== 0) throw new RangeError('Gasdruckdämpfer müssen paarweise zugeordnet werden.');
      add('SIM025-gasspring', item.quantity / 2, 'pair', 2, { ...source, relation: 'two-individual-dampers-per-set' });
    } else {
      const packSize = item.packSize ?? product.packSize ?? 1;
      const unit = item.id === 'SIM018' ? 'two-body-set' : packSize > 1 ? 'pack' : 'piece';
      add(canonicalSku(item.id), item.quantity, unit, packSize, { ...source, relation: 'ordered' });
    }
    for (const included of product.includedComponents ?? []) {
      add(canonicalSku(included.articleNo), item.quantity * included.quantity, 'piece', 1,
        { ...source, relation: 'included', piecesPerWebsiteUnit: included.quantity }, item.quantity * included.quantity);
    }
  }
  for (const plan of packingPlan) {
    const component = components.get(`${plan.sku}|piece`);
    if (!component) continue;
    // These are allocations of the ordered pieces, not extra delivered pieces.
    component.packagedQuantity = plan.packagedQuantity;
    component.looseQuantity = plan.looseQuantity;
    component.includedQuantity = plan.packagedQuantity;
    component.additionalQuantity = plan.looseQuantity;
    component.packagedWithSku = plan.packagedWithSku;
  }
  return [...components.values()];
}
