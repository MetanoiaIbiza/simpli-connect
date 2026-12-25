import { catalogData } from './catalog-data.mjs';
import sellingPrices from '../../config/selling-prices.json' with { type: 'json' };

export const sellingPriceSnapshot = Object.freeze({ observedAt: sellingPrices.observedAt, ...sellingPrices.context });
function sellingPrice(product) {
  if (product.artNr === 'SIM-FOOT-STD') return {};
  const price = sellingPrices.articles[product.artNr];
  if (!price || !Number.isFinite(price.gross) || price.gross <= 0
    || price.taxRate !== 19 || Math.round((price.net * 1.19 + Number.EPSILON) * 100) / 100 !== price.gross) {
    throw new Error(`Missing validated JTL selling price: ${product.artNr}`);
  }
  const observedAt = price.observedAt ?? sellingPrices.observedAt;
  return { price: price.gross, priceSource: 'jtl-selling-price-snapshot',
    priceSourceLabel: 'Preis inkl. 19 % MwSt.',
    priceJtlSku: price.sku, priceObservedAt: observedAt };
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// User-confirmed catalogue errors, not missing warehouse articles. The imported
// source data is retained for provenance; these invented SKUs are never sold.
export const invalidReferenceSkus = Object.freeze(['SIM-MS-40', 'SIM-MS-80']);
export const referenceCatalog = freeze({
  ...catalogData,
  products: catalogData.products.filter(product => !invalidReferenceSkus.includes(product.artNr)).map(product => ({
    ...product,
    ...sellingPrice(product),
    // Descriptive hardware only: no standalone SKU, charge or delivery line.
    ...(product.category === 'leiter' ? { includedHardware: [{ name: 'Standardfüße schwarz', quantity: 2 }] } : {}),
    ...(product.category === 'flaechenset-glas' && product.size === 80
      ? { includedHardware: [{ name: 'Glas-Tragstab', quantity: 2 }] } : {}),
    ...(product.artNr === 'SIM-FOOT-STD' ? { includedOnly: true } : {}),
  })),
});
export const allProducts = referenceCatalog.products;
export const referenceColors = Object.freeze(['weiss', 'grau', 'blau', 'gruen', 'gelb', 'orange', 'rot']);
export const COLOR_SUFFIX = Object.freeze({ weiss: 'white', grau: 'grey', blau: 'blue', gruen: 'green', gelb: 'yellow', orange: 'orange', rot: 'red' });
export const COLOR_LABEL = Object.freeze({ weiss: 'Weiß', grau: 'Schwarzgrau', blau: 'Blau', gruen: 'Grün', gelb: 'Gelb', orange: 'Orange', rot: 'Rot' });

// Normalizes spelling only. This is not a declaration that a JTL article exists
// or that a warehouse unit may be substituted without an explicit mapping.
export const WEBSITE_TO_CANONICAL_SKU = Object.freeze({
  'SIM018-gray': 'SIM018-grey',
  'SIM025-gray': 'SIM025-grey',
});
export const CANONICAL_TO_WEBSITE_SKU = Object.freeze(Object.fromEntries(
  Object.entries(WEBSITE_TO_CANONICAL_SKU).map(([website, canonical]) => [canonical, website]),
));
export const canonicalSku = sku => Object.hasOwn(WEBSITE_TO_CANONICAL_SKU, sku) ? WEBSITE_TO_CANONICAL_SKU[sku] : sku;
export const websiteSku = sku => Object.hasOwn(CANONICAL_TO_WEBSITE_SKU, sku) ? CANONICAL_TO_WEBSITE_SKU[sku] : sku;

const bySku = new Map(allProducts.map(product => [product.artNr, product]));
if (bySku.size !== allProducts.length) throw new Error('Duplicate reference catalogue SKU.');

export function getReferenceProduct(sku) {
  const product = bySku.get(websiteSku(sku));
  if (!product) throw new RangeError(`Unbekannter Referenzartikel: ${sku}`);
  if (!Number.isFinite(product.price) || product.price <= 0) throw new RangeError(`Kein belegter Referenzpreis für ${sku}.`);
  return product;
}

function suffix(color) {
  if (!Object.hasOwn(COLOR_SUFFIX, color)) throw new RangeError(`Unbekannte Farbe: ${color}`);
  return COLOR_SUFFIX[color];
}

export function getSchubladenFrontArtNr(color) {
  const value = suffix(color);
  return value === 'white' || value === 'red'
    ? `SIM018-front-${value}`
    : `SIM018-${value === 'grey' ? 'gray' : value}`;
}
export function getEinzelschubladeArtNr(color) {
  const value = suffix(color);
  return `SIM025-${value === 'grey' ? 'gray' : value}`;
}
export const getKlapptuerArtNr = color => `SIM032-${suffix(color)}`;
export const getTuerArtNr = color => `SIM019-${suffix(color)}`;
export function getFlaechensetArtNr(size, color) {
  if (size !== 40 && size !== 80) throw new RangeError(`Unbekannte Flächengröße: ${size}`);
  return `${size === 40 ? 'SIM010' : 'SIM011'}-${suffix(color)}`;
}
export function getFlaechensetGlasArtNr(size, finish) {
  if (size !== 40 && size !== 80) throw new RangeError(`Unbekannte Flächengröße: ${size}`);
  const variants = { black: ['SIM012s', 'SIM013'], satin: ['SIM014', 'SIM015'], clear: ['SIM014K', 'SIM015K'] };
  if (!Object.hasOwn(variants, finish)) throw new RangeError(`Unbekannte Glasausführung: ${finish}`);
  return variants[finish][size === 40 ? 0 : 1];
}
export function getLeiterArtNr(height) {
  const result = allProducts.filter(product => product.category === 'leiter' && product.size >= height)
    .sort((a, b) => a.size - b.size)[0];
  if (!result) throw new RangeError(`Keine Leiter für ${height} cm hinterlegt.`);
  return result;
}
