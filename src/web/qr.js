// QR-Code als Bild aus waagerechten Streifen, immer dunkel auf hell
import { encode } from 'uqr'; import { T } from './i18n.js';
export function qr(text) {
  const { data, size } = encode(text, { ecc: 'M', border: 3 }); let p = '';
  data.forEach((row, y) => { for (let x = 0; x < size; x++) if (row[x]) { let n = 1; while (row[x + n]) n++; p += `M${x} ${y}h${n}v1h-${n}z`; x += n; } });
  return `<svg class="qr" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="${T('QR-Code, der dieses Möbel auf dem Handy öffnet')}"><path fill="#fff" d="M0 0h${size}v${size}H0z"/><path fill="#111" d="${p}"/></svg>`;
}
