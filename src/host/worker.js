// Cloudflare liefert feste Dateien nur am Stück. Safari spielt Filme aber erst, wenn der Server einzelne Abschnitte (Range) schickt: Das übernimmt dieser kleine Worker für alle Filme. Welche Adressen er bekommt, steht in wrangler.jsonc.
export default {
  async fetch(request, env) {
    const { origin, pathname, search } = new URL(request.url); if (/^\/konfigurator\/?$/.test(pathname)) return new Response(null, { status: 302, headers: { Location: `${origin}/${search}`, 'X-Robots-Tag': 'noindex, nofollow' } }); // Adresse des früheren Konfigurators. Der Entwurf steht im Link hinter dem #, den Teil nimmt der Browser von selbst mit.
    const ask = new Headers(request.headers); ask.delete('Range'); ask.delete('If-Range');
    const file = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers: ask })), headers = new Headers(file.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    if (file.status !== 200) { if (file.status !== 304) headers.delete('Cache-Control'); return new Response(file.body, { status: file.status, headers }); }
    headers.set('Accept-Ranges', 'bytes');
    const [, a, b] = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '') || [], same = request.headers.get('If-Range');
    if (request.method !== 'GET' || !(a || b) || (same && same !== headers.get('ETag'))) return new Response(file.body, { headers });
    const span = size => a ? [+a, b ? Math.min(+b, size - 1) : size - 1] : [Math.max(0, size - b), size - 1], all = +headers.get('Content-Length'), [first, last] = span(all);
    if (all && !first && last === all - 1) { headers.set('Content-Range', `bytes 0-${last}/${all}`); return new Response(file.body, { status: 206, headers }); } // Vom Anfang bis zum Ende, so fragt fast jeder Browser zuerst: Der Film läuft einfach durch, ohne Rechenzeit und ohne Speicher.
    const data = await file.arrayBuffer(), size = data.byteLength, [from, to] = span(size);
    if (from > to) { headers.set('Content-Range', `bytes */${size}`); headers.delete('Content-Length'); return new Response(null, { status: 416, headers }); }
    headers.set('Content-Range', `bytes ${from}-${to}/${size}`); headers.set('Content-Length', to - from + 1);
    return new Response(new Uint8Array(data, from, to - from + 1), { status: 206, headers });
  }
};
