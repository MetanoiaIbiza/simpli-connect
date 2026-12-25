// Cloudflare liefert feste Dateien nur am Stück. Safari spielt Filme aber erst, wenn der Server einzelne Abschnitte (Range) schickt: Das übernimmt dieser kleine Worker für die Logo-Filme.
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
    const data = await file.arrayBuffer(), size = data.byteLength, from = a ? +a : Math.max(0, size - b), to = a && b ? Math.min(+b, size - 1) : size - 1;
    if (from > to) { headers.set('Content-Range', `bytes */${size}`); headers.delete('Content-Length'); return new Response(null, { status: 416, headers }); }
    headers.set('Content-Range', `bytes ${from}-${to}/${size}`); headers.set('Content-Length', to - from + 1);
    return new Response(data.slice(from, to + 1), { status: 206, headers });
  }
};
