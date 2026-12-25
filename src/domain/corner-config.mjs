import { referenceColors } from './catalog.mjs';

export class ConfigValidationError extends TypeError {
  constructor(message, field) {
    super(message); this.name = 'ConfigValidationError'; this.code = 'INVALID_CONFIG';
    this.field = field; this.status = 400;
  }
}

export const REFERENCE_MODULE_WIDTHS = Object.freeze({
  'offenes-fach': [38, 75], 'ohne-seitenwaende': [38, 75], 'mit-rueckwand': [38, 75],
  'ohne-rueckwand': [75], 'mit-klapptuer': [75], 'mit-klapptuer-oben': [75],
  'mit-doppelschublade': [75], 'mit-einzelschublade': [75], 'mit-tueren': [75],
  'abschliessbare-tueren': [75], 'mit-tuere-links': [38], 'mit-tuere-rechts': [38],
  'abschliessbar-rechts': [38],
});
export const isCornerDrawerOrFlap = type => ['mit-klapptuer', 'mit-klapptuer-oben', 'mit-doppelschublade', 'mit-einzelschublade'].includes(type);
export const isCornerFront = type => isCornerDrawerOrFlap(type)
  || ['mit-tueren', 'abschliessbare-tueren', 'mit-tuere-links', 'mit-tuere-rechts', 'abschliessbar-rechts'].includes(type);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = (message, field) => { throw new ConfigValidationError(message, field); };
/** Which arm the square corner field belongs to. By default a left turn hands it to the following arm. */
const fieldOwner = spec => spec.fieldArm ?? (spec.direction === 'left' ? 'b' : 'a');
const color = (value, field) => {
  if (!referenceColors.includes(value)) fail('Unbekannte oder fehlende Modulfarbe.', field);
  return value;
};

/** Arms start at the joint. Cells are bottom-up; there are no empty or ghost cells. */
function parseLegacyCornerConfig(input) {
  if (!record(input) || input.layout !== 'corner' || input.version !== 1) fail('Ungültige Eckkonfiguration.', 'config');
  if (!['corner40', 'through-hole'].includes(input.variant)) fail('Unbekannte Eckvariante.', 'variant');
  if (!['left', 'right'].includes(input.direction)) fail('Unbekannte Eckrichtung.', 'direction');
  if (input.material !== 'metal') fail('Die Eckkonfiguration unterstützt Metallflächen.', 'material');
  if (input.footType !== 'black-plastic') fail('Eckkonfigurationen unterstützen ausschließlich schwarze Standardfüße.', 'footType');
  if (!record(input.arms)) fail('Beide Schenkel sind erforderlich.', 'arms');
  const arms = Object.fromEntries(['a', 'b'].map(arm => {
    const columns = input.arms[arm];
    if (!Array.isArray(columns) || columns.length < 1 || columns.length > 12) fail('Jeder Schenkel benötigt 1 bis 12 Spalten.', `arms.${arm}`);
    return [arm, Array.from(columns, (column, col) => {
      const field = `arms.${arm}.${col}`;
      if (!record(column) || ![38, 75].includes(column.width)) fail('Spaltenbreiten müssen 38 oder 75 cm sein.', `${field}.width`);
      if (!Array.isArray(column.cells) || column.cells.length < 1 || column.cells.length > 10) fail('Jede Spalte benötigt 1 bis 10 lückenlose Ebenen.', `${field}.cells`);
      return { width: column.width, ...(column.material === 'glass' ? { material: 'glass', glassFinish: column.glassFinish } : {}), cells: Array.from(column.cells, (cell, row) => {
        if (!record(cell) || !Object.hasOwn(REFERENCE_MODULE_WIDTHS, cell.type)
            || !REFERENCE_MODULE_WIDTHS[cell.type].includes(column.width)) fail('Modultyp passt nicht zur Spaltenbreite.', `${field}.cells.${row}.type`);
        const material = cell.material ?? column.material ?? 'metal';
        const finish = cell.glassFinish ?? column.glassFinish;
        if (!['metal', 'glass'].includes(material) || material === 'glass' && !['black', 'satin', 'clear'].includes(finish)) fail('Ungültiges Modulmaterial oder Glasausführung.', `${field}.cells.${row}.material`);
        if (cell.material === 'metal' && cell.glassFinish !== undefined) fail('Metall darf keine Glasausführung enthalten.', `${field}.cells.${row}.glassFinish`);
        if (material === 'glass' && isCornerFront(cell.type)) fail('Glasmodule können keine Funktionen enthalten.', `${field}.cells.${row}.type`);
        return { type: cell.type, color: color(cell.color, `${field}.cells.${row}.color`),
          ...(cell.material !== undefined ? { material: cell.material } : {}),
          ...(cell.glassFinish !== undefined ? { glassFinish: cell.glassFinish } : {}) };
      }) };
    })];
  }));
  // Check the entire joint columns, including saved/imported configurations.
  // Static panels do not obstruct handles; an opposite door front does.
  for (const arm of ['a', 'b']) {
    const drawerRow = arms[arm][0].cells.findIndex(cell => isCornerDrawerOrFlap(cell.type));
    if (drawerRow < 0) continue;
    const opposite = arm === 'a' ? 'b' : 'a';
    const frontRow = arms[opposite][0].cells.findIndex(cell => isCornerFront(cell.type));
    if (frontRow >= 0) fail('Schubladen und Klappen sind an der Ecke nur auf einem Schenkel möglich; der gegenüberliegende Schenkel muss auf allen Ebenen frei von Fronten und Griffen bleiben.', `arms.${opposite}.0.cells.${frontRow}.type`);
  }
  let cornerHeight, cornerColors, hostArm;
  if (input.variant === 'through-hole') {
    hostArm = input.hostArm ?? 'a';
    if (!['a', 'b'].includes(hostArm)) fail('Ungültiger tragender Schenkel am Durchgangsanschluss.', 'hostArm');
    const sideArm = hostArm === 'a' ? 'b' : 'a';
    if (arms[hostArm][0].width !== 75) fail('Der durchbohrte Anschluss benötigt zuerst ein 75-cm-Modul am tragenden Schenkel.', `arms.${hostArm}.0.width`);
    const drawerRow = arms[hostArm][0].cells.findIndex(cell => isCornerDrawerOrFlap(cell.type));
    if (drawerRow >= 0) fail('Schubladen und Klappen benötigen die volle Frontbreite. Der gegenüberliegende Schenkel muss den Durchgangsanschluss tragen.', `arms.${hostArm}.0.cells.${drawerRow}.type`);
    cornerHeight = arms[hostArm][0].cells.length;
    if (cornerHeight < arms[sideArm][0].cells.length) fail('Der tragende Schenkel darf am Anschluss nicht niedriger als der angeschlossene Schenkel sein.', `arms.${hostArm}.0.cells`);
    cornerColors = arms[hostArm][0].cells.map(cell => cell.color);
  } else {
    cornerHeight = input.cornerHeight;
    if (!Number.isInteger(cornerHeight) || cornerHeight < 1 || cornerHeight > 10) fail('Das Eckmodul benötigt 1 bis 10 Ebenen.', 'cornerHeight');
    if (input.fieldArm !== undefined && !['a', 'b'].includes(input.fieldArm)) fail('Ungültiger Schenkel am Eckfeld.', 'fieldArm');
    if (cornerHeight < Math.max(arms.a[0].cells.length, arms.b[0].cells.length)) fail('Das Eckmodul darf nicht niedriger als die beiden anschließenden Spalten sein.', 'cornerHeight');
    if (!Array.isArray(input.cornerColors) || input.cornerColors.length !== cornerHeight) fail('Für jede Eckebene ist eine Farbe erforderlich.', 'cornerColors');
    cornerColors = Array.from(input.cornerColors, (value, row) => color(value, `cornerColors.${row}`));
  }
  return { layout: 'corner', version: 1, variant: input.variant, direction: input.direction,
    material: 'metal', footType: input.footType, ...(hostArm ? { hostArm } : {}), ...(!hostArm && input.fieldArm ? { fieldArm: input.fieldArm } : {}), cornerHeight, cornerColors, arms };
}

export function parseCornerConfig(input) {
  return input?.version === 2 ? parseCornerChain(input) : parseLegacyCornerConfig(input);
}

/** Path order is start to end; a joint connects the preceding tail to the following head. */
export function toCornerChain(input) {
  const config = parseCornerConfig(input);
  if (config.version === 2) return config;
  const { variant, direction, hostArm, cornerHeight, cornerColors } = config;
  // Legacy direction rotated the entire CAD model; it never changed its physical ports.
  const turn = variant === 'corner40' || hostArm === 'b' ? 'right' : 'left';
  const orientation = ((variant === 'corner40' || hostArm === 'b' ? 1 : 2)
    + Number(direction === 'left') + Number(variant === 'through-hole' && hostArm === 'b')) % 4;
  return parseCornerChain({ layout: 'corner', version: 2, material: 'metal', footType: config.footType,
    orientation, facing: variant === 'through-hole' && hostArm !== 'b' ? 'left' : 'right',
    runs: [{ columns: [...config.arms.a].reverse().map(column => ({ ...column, reverseFront: true })) }, { columns: config.arms.b }],
    joints: [{ variant, direction: turn, ...(hostArm ? { hostArm } : {}), cornerHeight, cornerColors }] });
}

function jointInput(config, joint) {
  const spec = config.joints[joint];
  if (!spec) fail('Unbekannter Eckanschluss.', 'joint');
  return { ...spec, layout: 'corner', version: 1, material: 'metal', footType: config.footType,
    arms: { a: [config.runs[joint].columns.at(-1)], b: [config.runs[joint + 1].columns[0]] } };
}

export function getCornerJointConfig(input, joint = 0) {
  const config = input?.version === 2 ? parseCornerChain(input) : toCornerChain(input);
  return parseLegacyCornerConfig(jointInput(config, joint));
}

function parseCornerChain(input) {
  if (!record(input) || input.layout !== 'corner' || input.version !== 2) fail('Ungültige Eckkonfiguration.', 'config');
  if (input.material !== 'metal') fail('Der Eckanschluss benötigt Metallflächen.', 'material');
  if (input.footType !== 'black-plastic') fail('Eckkonfigurationen unterstützen ausschließlich schwarze Standardfüße.', 'footType');
  if (!Array.isArray(input.runs) || input.runs.length < 2 || input.runs.length > 12) fail('Erlaubt sind 2 bis 12 zusammenhängende Schenkel.', 'runs');
  if (!Array.isArray(input.joints) || input.joints.length !== input.runs.length - 1) fail('Zwischen jeweils zwei Schenkeln ist genau ein Eckanschluss erforderlich.', 'joints');
  const orientation = input.orientation ?? 0;
  if (!Number.isInteger(orientation) || orientation < 0 || orientation > 3) fail('Ungültige Gesamtausrichtung.', 'orientation');
  const facing = input.facing ?? 'right';
  if (!['left', 'right'].includes(facing)) fail('Ungültige Frontausrichtung.', 'facing');
  const runs = Array.from(input.runs, (run, index) => {
    if (!record(run) || !Array.isArray(run.columns) || !run.columns.length || run.columns.length > 12) fail('Jeder Schenkel benötigt 1 bis 12 Spalten.', `runs.${index}.columns`);
    // Reuse the established cell, width, colour and support validator.
    const parsed = parseLegacyCornerConfig({ ...createCornerConfig(), cornerHeight: 10,
      cornerColors: Array(10).fill('weiss'), arms: { a: run.columns, b: [{ width: 75, cells: [{ type: 'offenes-fach', color: 'weiss' }] }] } });
    return { columns: parsed.arms.a.map((column, col) => {
      const original = run.columns[col], field = `runs.${index}.columns.${col}`;
      if (original.reverseFront !== undefined && typeof original.reverseFront !== 'boolean') fail('Ungültige Frontorientierung.', `${field}.reverseFront`);
      if (original.reverseFront) column.reverseFront = true;
      if (original.material === undefined || original.material === 'metal') {
        if (original.glassFinish !== undefined) fail('Metall darf keine Glasausführung enthalten.', `${field}.glassFinish`);
        return column;
      }
      if (original.material !== 'glass' || !['black', 'satin', 'clear'].includes(original.glassFinish)) fail('Ungültige erhaltene Glasfläche.', `${field}.material`);
      return { ...column, material: 'glass', glassFinish: original.glassFinish };
    }) };
  });
  const config = { layout: 'corner', version: 2, material: 'metal', footType: input.footType, orientation, facing, runs, joints: input.joints };
  config.joints = Array.from(input.joints, (spec, joint) => {
    if (!record(spec)) fail('Ungültiger Eckanschluss.', `joints.${joint}`);
    let parsed;
    try { parsed = parseLegacyCornerConfig(jointInput(config, joint)); }
    catch (error) { if (error instanceof ConfigValidationError) error.field = `joints.${joint}.${error.field}`; throw error; }
    const { variant, direction, hostArm, fieldArm, cornerHeight, cornerColors } = parsed;
    return { variant, direction, ...(hostArm ? { hostArm } : {}), ...(fieldArm ? { fieldArm } : {}), cornerHeight, cornerColors };
  });
  const geometry = chainGeometry(config);
  const footprints = [...geometry.columns, ...geometry.joints.flatMap(joint => joint.corner ? [joint.corner] : [])];
  // ponytail: at most 144 columns and 11 joints; a bounded pair scan is clearer than a spatial index.
  for (let i = 0; i < footprints.length; i++) for (let j = i + 1; j < footprints.length; j++) {
    const first = footprints[i], second = footprints[j], a = first.bounds, b = second.bounds;
    const dx = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX), dz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
    const isColumn = value => value.run !== undefined;
    const same = (column, target) => column.run === target.run && column.col === target.col;
    const adjacent = isColumn(first) && isColumn(second) && first.run === second.run && Math.abs(first.col - second.col) === 1
      || geometry.joints.some(joint => {
        if (isColumn(first) && isColumn(second)) return same(first, joint.arms.a) && same(second, joint.arms.b) || same(second, joint.arms.a) && same(first, joint.arms.b);
        const corner = isColumn(first) ? second : first, column = isColumn(first) ? first : second;
        return corner.joint === joint.joint && (same(column, joint.arms.a) || same(column, joint.arms.b));
      });
    if (dx > 1e-7 && dz > 1e-7 || !adjacent && (dx > 1e-7 && dz >= -1e-7 || dz > 1e-7 && dx >= -1e-7)) {
      fail('Dieser Eckverlauf überschneidet vorhandene Regalfelder. Bitte den Schenkel verlängern oder anders abbiegen.', 'joints');
    }
  }
  return config;
}

const addPoint = (a, b, scale = 1) => [a[0] + b[0] * scale, a[1] + b[1] * scale];
function rectangle(start, direction, width, extra = {}) {
  const center = addPoint(start, direction, width / 200), length = width / 100;
  const halfX = Math.abs(direction[0]) * length / 2 + Math.abs(direction[1]) * .19;
  const halfZ = Math.abs(direction[1]) * length / 2 + Math.abs(direction[0]) * .19;
  return { ...extra, width, start: [...start], direction: [...direction], center,
    rotation: -Math.atan2(direction[1], direction[0]),
    bounds: { minX: center[0] - halfX, maxX: center[0] + halfX, minZ: center[1] - halfZ, maxZ: center[1] + halfZ } };
}

function chainGeometry(config) {
  const columns = [], joints = [], supportHeights = new Map(), cornerGrids = [];
  const heading = [[1, 0], [0, -1], [-1, 0], [0, 1]][config.orientation ?? 0];
  let point = [0, 0], direction = [...heading];
  config.runs.forEach((run, index) => {
    const heights = run.columns.map(column => column.cells.length);
    boundaries(heights).forEach((height, boundary) => supportHeights.set(`${index}:${boundary}`, height));
    run.columns.forEach((column, col) => {
      columns.push(rectangle(point, direction, column.width, { ...column, run: index, col }));
      point = addPoint(point, direction, column.width / 100);
    });
    if (index === config.joints.length) return;
    const local = parseLegacyCornerConfig(jointInput(config, index));
    const outgoing = local.direction === 'right' ? [-direction[1], direction[0]] : [direction[1], -direction[0]];
    const entry = { joint: index, config: local, point: [...point], incoming: [...direction], outgoing,
      arms: { a: { run: index, col: run.columns.length - 1 }, b: { run: index + 1, col: 0 } },
      jointPlanes: (local.variant === 'corner40' ? local.arms[fieldOwner(local) === 'b' ? 'a' : 'b'][0]
        : local.arms[local.hostArm === 'a' ? 'b' : 'a'][0]).cells.length + 1 };
    if (local.variant === 'corner40') {
      entry.corner = rectangle(point, direction, 38, { joint: index, cells: local.cornerColors.map(color => ({ type: 'offenes-fach', color })) });
      point = addPoint(entry.corner.center, outgoing, .19);
      if (local.direction === 'left') entry.corner = rectangle(addPoint(entry.corner.center, outgoing, -.19), outgoing, 38,
        { joint: index, cells: entry.corner.cells });
      cornerGrids.push(flatGrid([{ width: 38, cells: entry.corner.cells }], config.footType));
    } else {
      const sign = local.hostArm === 'a' ? -1 : 1;
      point = addPoint(addPoint(point, direction, sign * .19), outgoing, -sign * .19);
    }
    entry.nextStart = [...point]; joints.push(entry); direction = outgoing;
  });
  for (const joint of joints) {
    const spec = joint.config, before = joint.arms.a, after = joint.arms.b;
    if (spec.variant === 'corner40') {
      const left = fieldOwner(spec) === 'b';
      supportHeights.set(left ? `${after.run}:0` : `${before.run}:${before.col + 1}`, spec.cornerHeight);
      supportHeights.set(`corner:${joint.joint}`, spec.cornerHeight);
      supportHeights.delete(left ? `${before.run}:${before.col + 1}` : `${after.run}:0`);
    } else supportHeights.delete(spec.hostArm === 'a' ? `${after.run}:0` : `${before.run}:${before.col + 1}`);
  }
  const drilledRails = new Map();
  for (const joint of joints.filter(joint => joint.config.variant === 'through-hole')) {
    const host = joint.arms[joint.config.hostArm], column = columns.find(column => column.run === host.run && column.col === host.col);
    const towardSide = joint.config.hostArm === 'a' ? joint.outgoing : joint.incoming.map(value => -value);
    const side = Math.round(-column.direction[1] * towardSide[0] + column.direction[0] * towardSide[1]);
    for (let level = 0; level < joint.jointPlanes; level++) {
      const key = `${host.run}:${host.col}:${side}:${level}`;
      const rail = drilledRails.get(key) ?? { ...host, side, level, joints: [] };
      if (rail.joints.length) fail('Zwei Eckanschlüsse benötigen dieselbe bearbeitete Stange. Bitte zuerst ein gerades Feld ergänzen.', 'joints');
      rail.joints.push(joint.joint); drilledRails.set(key, rail);
    }
  }
  const ladderHeights = [...supportHeights.values()];
  return { columns, joints, endpoints: {
    start: { point: [0, 0], direction: heading.map(value => -value), run: 0, col: 0 },
    end: { point: [...point], direction: [...direction], run: config.runs.length - 1, col: config.runs.at(-1).columns.length - 1 },
  }, ladderHeights, feetCount: ladderHeights.length * 2, supportHeights: Object.fromEntries(supportHeights),
    runGrids: config.runs.map(run => flatGrid(run.columns, config.footType)), cornerGrids,
    jointPlanes: joints.reduce((sum, joint) => sum + joint.jointPlanes, 0),
    drilledRails: [...drilledRails.values()], drilledRailPieces: drilledRails.size };
}

/** Shared metre coordinates for validation, CAD assembly, picking and the 2D plan. */
export function getCornerChainGeometry(input) {
  return chainGeometry(input?.version === 2 ? parseCornerChain(input) : toCornerChain(input));
}

export function createCornerConfig(variant = 'corner40') {
  return parseCornerConfig({ layout: 'corner', version: 1, variant, direction: 'right', material: 'metal',
    footType: 'black-plastic', cornerHeight: 1, cornerColors: ['weiss'],
    arms: { a: [{ width: 75, cells: [{ type: 'offenes-fach', color: 'weiss' }] }],
      b: [{ width: 75, cells: [{ type: 'offenes-fach', color: 'weiss' }] }] } });
}

function flatGrid(columns, footType) {
  const rows = Math.max(...columns.map(column => column.cells.length));
  return { columns: columns.length, rows, columnWidths: columns.map(column => column.width),
    rowHeights: Array(rows).fill(38), material: 'metal', footType,
    grid: Array.from({ length: rows }, (_, row) => columns.map((column, col) => ({
      id: `cell-${row}-${col}`, row, col, type: column.cells[row]?.type ?? 'empty',
      color: column.cells[row]?.color ?? 'weiss',
      ...(column.reverseFront ? { reverseFront: true } : {}),
      ...((column.cells[row]?.material ?? column.material) !== undefined ? { material: column.cells[row]?.material ?? column.material } : {}),
      ...((column.cells[row]?.material ?? column.material) === 'glass' ? { glassFinish: column.cells[row]?.glassFinish ?? column.glassFinish } : {}),
    }))) };
}
const boundaries = heights => Array.from({ length: heights.length + 1 }, (_, i) => Math.max(heights[i - 1] ?? 0, heights[i] ?? 0));

/** Abstract support counts, not physical manufacturing coordinates or load approval. */
export function getCornerGeometry(input) {
  const config = parseCornerConfig(input);
  if (config.version === 2) return chainGeometry(config);
  const a = config.arms.a.map(column => column.cells.length), b = config.arms.b.map(column => column.cells.length);
  const hostArm = config.hostArm ?? 'a', sideArm = hostArm === 'a' ? 'b' : 'a';
  const hostHeights = hostArm === 'a' ? a : b, sideHeights = sideArm === 'a' ? a : b;
  // The side arm uses the existing pair of posts at the joint; it adds no start ladder.
  const ladderHeights = config.variant === 'corner40'
    ? [...boundaries([config.cornerHeight, ...a]), ...boundaries(b).slice(1)]
    : [...boundaries(hostHeights), ...boundaries(sideHeights).slice(1)];
  const jointPlanes = (config.variant === 'corner40' ? b[0] : sideHeights[0]) + 1;
  return { hostArm, sideArm, ladderHeights, feetCount: ladderHeights.length * 2, jointPlanes,
    drilledRailPieces: config.variant === 'through-hole' ? jointPlanes : 0,
    armGrids: { a: flatGrid(config.arms.a, config.footType), b: flatGrid(config.arms.b, config.footType) },
    cornerGrid: config.variant === 'corner40' ? flatGrid([{ width: 38,
      cells: config.cornerColors.map(value => ({ type: 'offenes-fach', color: value })) }], config.footType) : null };
}
