/* SIMPLI CONNECT Logo-Intro mit unsichtbarem Übergang in die Seite.
   SimpliIntro.start({ base: 'intro/', logo: '#logo', ready, onReveal, onFlight, onEnd })
   Der Film läuft im Vollbild. Auf seinem letzten Bild übernehmen dessen Schichten: Die Kamera zieht zurück (Dolly-Zoom),
   das Studio löst sich auf und gibt die Seite frei, die Buchstaben fliegen ins Logo der Seite.
   Ohne Abhängigkeiten, eine Datei. Einmal je Besuch, überspringbar, Ton erst auf Wunsch. */
(() => {
  'use strict'
  const CUT = 462 / 30, FLY = 2.4, KEY = 'simpliIntro', NINE = 16 / 9
  const V = '?v=6'                       // mitzählen, wenn Filme oder Schichten neu sind, sonst zeigt der Browser noch die alten aus seinem Zwischenspeicher
  /* Kamera und Lage der Buchstaben im letzten Filmbild, geschrieben von blender/layers.py */
  const SHOT = /*SHOT*/{"quer": {"pos": [5.7008, -14.7999, 1.9507], "blick": [-6e-05, 0.99997, 0.00738], "oben": [0.0, -0.00738, 0.99997], "tan": 0.461538, "ueber": [1.35, 1.5], "fern": 14.6, "wort": [[[0.07517, 0.22496, 0.19987, 0.48582], [0.21628, 0.22496, 0.28212, 0.48582], [0.30095, 0.22496, 0.52971, 0.48582], [0.55339, 0.22495, 0.69905, 0.48582], [0.71789, 0.22495, 0.84017, 0.48582], [0.85497, 0.22495, 0.92485, 0.48582]], [[0.0747, 0.51467, 0.17211, 0.7734], [0.18772, 0.51467, 0.30933, 0.7734], [0.32899, 0.51467, 0.44655, 0.7734], [0.47026, 0.51467, 0.58625, 0.77341], [0.60834, 0.51467, 0.69927, 0.77341], [0.71812, 0.51467, 0.81229, 0.77341], [0.82791, 0.51467, 0.92531, 0.77341]]], "traeger": [0.07513, 0.48582, 0.92489, 0.51467]}, "hoch": {"pos": [5.7008, -19.5999, 2.1007], "blick": [-4e-05, 1.0, 0.00251], "oben": [0.0, -0.00251, 1.0], "tan": 0.625, "ueber": [1.5, 1.35], "fern": 19.4, "wort": [[[0.08034, 0.41773, 0.20127, 0.49933], [0.21974, 0.41773, 0.28313, 0.49933], [0.30338, 0.41772, 0.52935, 0.49933], [0.55314, 0.41772, 0.69663, 0.49933], [0.71687, 0.41772, 0.83603, 0.49933], [0.85332, 0.41772, 0.91967, 0.49933]], [[0.08023, 0.50834, 0.17389, 0.58914], [0.19177, 0.50834, 0.31037, 0.58914], [0.33121, 0.50834, 0.44685, 0.58914], [0.47064, 0.50834, 0.58513, 0.58914], [0.60775, 0.50834, 0.69668, 0.58914], [0.71693, 0.50834, 0.80823, 0.58914], [0.82612, 0.50834, 0.91978, 0.58914]]], "traeger": [0.08033, 0.49933, 0.91968, 0.50834]}}/*SHOT*/
  const CSS = `
.si-lock, .si-lock body { overflow: hidden }
.si { position: fixed; inset: 0; z-index: 2147483000; overflow: hidden; background: #040811; touch-action: manipulation; outline: none; user-select: none; -webkit-user-select: none }
.si video { position: absolute; left: 50%; top: 50%; max-width: none; display: block; pointer-events: none; transform: translate(-50%, -50%) scale(var(--s, 1)) }
.si video::-webkit-media-controls-start-playback-button { display: none !important; -webkit-appearance: none }
.si canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; opacity: 0; pointer-events: none }
.si-e { position: absolute; left: 0; right: 0; height: 0; pointer-events: none; background: linear-gradient(#040811 2px, #04081100) }
.si-e + .si-e { transform: scaleY(-1) }
.si button { position: absolute; bottom: calc(22px + env(safe-area-inset-bottom)); min-height: 44px; padding: 0 16px; display: flex; align-items: center; gap: 9px; border: 1px solid #ffffff2b; border-radius: 999px; background: #0a1120d9; color: #f3f2ee; font: 600 14px/1 Archivo, system-ui, sans-serif; letter-spacing: .01em; cursor: pointer; opacity: 0; animation: si-in .5s .5s ease forwards; transition: background .2s, border-color .2s }
.si button:hover { background: #17213a; border-color: #ffffff52 }
.si button:focus-visible { outline: 2px solid #eac443; outline-offset: 3px }
.si-snd { left: calc(22px + env(safe-area-inset-left)) }
.si-skip { right: calc(22px + env(safe-area-inset-right)) }
.si-snd svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round }
.si-skip i { width: 7px; height: 7px; border: solid currentColor; border-width: 1.8px 1.8px 0 0; transform: rotate(45deg); margin-left: -1px }
.si-fly button { animation: si-off .3s ease forwards; pointer-events: none }
.si-gone { pointer-events: none; opacity: 0; transition: opacity .55s ease }
.si-wait { position: absolute; left: 50%; bottom: calc(40px + env(safe-area-inset-bottom)); width: 8px; height: 8px; margin: 0 0 0 -4px; border-radius: 50%; background: #f6c01b; animation: si-beat 1.1s 1s ease-in-out infinite both }
@keyframes si-in { to { opacity: 1 } }
@keyframes si-off { from { opacity: 1 } to { opacity: 0 } }
@keyframes si-beat { 0%, 100% { opacity: 0; transform: scale(.6) } 50% { opacity: 1; transform: scale(1) } }
@media (max-width: 420px) { .si button { padding: 0 14px; font-size: 13px } }
@media (max-height: 480px) { .si-low button { opacity: 0 !important; animation: none; pointer-events: none } }`
  const ICON = {
    off: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
    on: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  }
  const q = new URLSearchParams(location.search), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k
  const ss = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }, s5 = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10) }
  const seen = () => { try { return sessionStorage.getItem(KEY) } catch { return null } }
  const mark = () => { try { sessionStorage.setItem(KEY, '1') } catch { /* privater Modus */ } }
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData
  const el = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e }
  /** Ein Fehler in der Seite darf das Intro nicht aufhalten, soll aber in der Konsole stehen */
  const call = (f, ...a) => { try { f?.(...a) } catch (e) { setTimeout(() => { throw e }) } }
  const settle = p => Promise.resolve(p).then(() => 0, () => 0)

  /** Soll das Intro bei diesem Aufruf laufen? ?intro=1 erzwingt es, ?intro=0 schaltet es ab. */
  const wanted = () => q.get('intro') === '0' ? false : q.has('intro') ? true : !seen() && !calm()
  /** AV1 nur, wenn das Gerät es in Hardware kann, sonst ruckelt es */
  const av1 = tall => navigator.mediaCapabilities?.decodingInfo({ type: 'file', video: { contentType: 'video/mp4; codecs="av01.0.08M.10"', width: tall ? 1080 : 1920, height: tall ? 1920 : 1080, bitrate: 4e6, framerate: 30 } }).then(r => r.supported && r.powerEfficient, () => false) ?? Promise.resolve(false)

  // ---------- Ziele: jeder Buchstabe im Logo der Seite ----------
  const pen = document.createElement('canvas').getContext('2d')
  function glyphs(e, n) {
    const t = e && [...e.childNodes].find(c => c.nodeType === 3 && c.data.trim()); if (!t) return null
    const st = getComputedStyle(e), at = t.data.search(/\S/), len = t.data.trim().length, out = []; pen.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
    const m = pen.measureText('H'), asc = m.fontBoundingBoxAscent ?? .9, desc = m.fontBoundingBoxDescent ?? .25, cap = m.actualBoundingBoxAscent ?? .7, r = document.createRange()
    for (let i = 0; i < n; i++) {
      const k = at + Math.min(len - 1, i); r.setStart(t, k); r.setEnd(t, k + 1); const b = r.getBoundingClientRect(); if (!b.width) return null
      const z = b.height / (asc + desc), fs = parseFloat(st.fontSize) * z, ls = (parseFloat(st.letterSpacing) || 0) * z, y = b.top + asc * z; out.push([b.left + .05 * fs, y - cap * z, Math.max(1, b.width - ls - .1 * fs), cap * z])
    }
    return out
  }
  function goals(logo) {
    if (!logo) return null
    const top = glyphs(logo.querySelector('b') ?? logo, 6); if (!top) return null
    let low = glyphs(logo.querySelector('i'), 7), ghost = false
    if (!low) { ghost = true; const a = top[0], z = top[5], w = z[0] + z[2] - a[0], h = a[3] * .5; low = Array.from({ length: 7 }, (_, i) => [a[0] + w * (i + .1) / 7, a[1] + a[3] * 1.5, w / 7 * .8, h]) }     // kleine Schirme zeigen nur SIMPLI
    return { rows: [top, low], ghost }
  }

  // ---------- Übergang: Studio als Raum, Buchstaben als fliegende Teile (WebGL2) ----------
  const VS = `#version 300 es
in vec3 p; uniform vec3 C, U, F; uniform vec2 T, S; uniform float d, m; out highp vec3 a;
void main() { vec3 r = cross(F, U), e = p - C; a = vec3(dot(e, r) / T.x, dot(e, U) / T.y, dot(e, F)); gl_Position = vec4(a.xy / m * S, 0., a.z + d); }`
  const FS = `#version 300 es
precision highp float; in vec3 a; uniform sampler2D t, t2; uniform vec2 O; uniform vec4 k; uniform vec2 px; out vec4 o;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() { vec3 b = a; if (b.y < -O.y * .995 * b.z) b.z = -b.y / (O.y * .995); vec2 u = b.xy / b.z / O; float g = h(gl_FragCoord.xy + k.z) - .5; u = vec2(.5 + .5 * u.x, .5 - .5 * u.y); vec3 c = mix(texture(t, u).rgb, texture(t2, u).rgb, k.w) + g * .016;
 vec2 q = (gl_FragCoord.xy / px - vec2(.5, .47)) * vec2(min(1., px.x / px.y), 1.); float v = 1. - smoothstep(0., .30, k.x * 1.3 - length(q) * .8 + g * .02); o = vec4(c * k.y, 1.) * v; }`
  const VL = `#version 300 es
in vec2 p; uniform vec4 B; uniform vec2 px; out highp vec2 s; void main() { s = mix(B.xy, B.zw, p); gl_Position = vec4(s.x / px.x * 2. - 1., 1. - s.y / px.y * 2., 0., 1.); }`
  const FL = `#version 300 es
precision highp float; in vec2 s; uniform sampler2D t; uniform vec4 R, A, Z; uniform vec3 a, z; uniform float f; out vec4 o;
void main() { vec4 c = vec4(0.); int n = a.z > .5 ? 10 : 1; for (int i = 0; i < n; i++) { float k = n > 1 ? (float(i) + .5) / float(n) : 1.; vec4 P = mix(A, Z, k); float r = mix(a.x, z.x, k), co = cos(r), si = sin(r); vec2 d = s - P.xy; d = vec2(co * d.x + si * d.y, -si * d.x + co * d.y) / P.zw + .5;
  if (all(greaterThan(d, vec2(0.))) && all(lessThan(d, vec2(1.)))) { vec4 q = textureLod(t, mix(R.xy, R.zw, d), z.y); c += vec4(q.rgb * q.a, q.a); } } o = c / float(n) * f; }`
  function stageGL(cv, shot, imgs) {
    const g = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) return null
    const prog = (v, f) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h) } g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); const u = {}; for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i--;) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n) } return { p, u } }
    const P1 = prog(VS, FS), P2 = prog(VL, FL), tex = imgs.map(im => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, w, g.CLAMP_TO_EDGE); return t })
    const buf = d => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); return b }, quad = (a, b, c, d) => [...a, ...b, ...c, ...a, ...c, ...d]
    const room = buf([...quad([-140, -80, 0], [150, -80, 0], [150, 13, 0], [-140, 13, 0]), ...quad([-140, 13, 0], [150, 13, 0], [150, 13, 90], [-140, 13, 90])]), unit = buf([0, 0, 1, 0, 0, 1, 1, 1])
    g.enableVertexAttribArray(0); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
    const tw = imgs[1].width ?? imgs[1].naturalWidth
    return {
      size(w, h) { const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (w * h))), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H } g.viewport(0, 0, W, H); this.d = d; this.w = w; this.h = h; g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT) },
      /** film: Größe des Films auf dem Schirm, back: Meter zurück, open: 0..1 wie weit das Studio offen ist, empty: 0..1 Spiegelung weg */
      room(film, back, open, dim, seed, empty) {
        const { u, p } = P1; g.useProgram(p); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, tex[2]); g.uniform1i(u.t2, 1); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex[0]); g.bindBuffer(g.ARRAY_BUFFER, room); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0); g.uniform3fv(u.C, shot.pos); g.uniform3fv(u.U, shot.oben); g.uniform3fv(u.F, shot.blick)
        g.uniform2f(u.T, shot.tx, shot.ty); g.uniform2f(u.S, film[0] / this.w, film[1] / this.h); g.uniform1f(u.d, back); g.uniform1f(u.m, shot.fern / (shot.fern + back)); g.uniform2fv(u.O, shot.ueber); g.uniform4f(u.k, open, dim, seed, empty); g.uniform2f(u.px, cv.width, cv.height); g.drawArrays(g.TRIANGLES, 0, 12)
      },
      /** a, z: Lage zu Beginn und Ende der Belichtung [Mitte x, y, Breite, Höhe, Drehung] in CSS-Pixeln */
      piece(box, a, z, alpha) {
        const { u, p } = P2, d = this.d, far = Math.hypot(a[0] - z[0], a[1] - z[1]) + Math.abs(a[2] - z[2]) > .6, r = s => Math.hypot(s[2], s[3]) / 2 + 2; g.useProgram(p); g.bindTexture(g.TEXTURE_2D, tex[1]); g.bindBuffer(g.ARRAY_BUFFER, unit); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
        g.uniform4f(u.B, Math.min(a[0] - r(a), z[0] - r(z)) * d, Math.min(a[1] - r(a), z[1] - r(z)) * d, Math.max(a[0] + r(a), z[0] + r(z)) * d, Math.max(a[1] + r(a), z[1] + r(z)) * d); g.uniform2f(u.px, cv.width, cv.height); g.uniform4fv(u.R, box)
        g.uniform4f(u.A, a[0] * d, a[1] * d, a[2] * d, a[3] * d); g.uniform4f(u.Z, z[0] * d, z[1] * d, z[2] * d, z[3] * d); g.uniform3f(u.a, a[4], 0, far ? 1 : 0); g.uniform3f(u.z, z[4], Math.max(0, Math.log2((box[2] - box[0]) * tw / Math.max(1, z[2] * d)) - .3), 0); g.uniform1f(u.f, alpha); g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
      },
      free() { g.getExtension('WEBGL_lose_context')?.loseContext() },
    }
  }
  const layer = async url => { const r = await fetch(url); if (!r.ok) throw Error(`${r.status} ${url}`); const b = await r.blob(); try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) } catch { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i } }
  /** Zeitplan der Buchstaben nach dem Filmende, passend zu sound.py: [Start, Ankunft] */
  const PLAN = [k => [.30 + .05 * k, 1.42 + .05 * k], k => [.38 + .05 * k, 1.50 + .05 * k]]

  let live = null
  function play(opt = {}) {
    if (live) return live
    const o = { base: 'intro/', src: null, logo: '#logo', ready: null, wait: 6000, hold: 15000, text: {}, ...opt }
    const T = { skip: 'Überspringen', on: 'Ton an', off: 'Ton aus', label: 'SIMPLI CONNECT Intro', ...o.text }
    const logo = typeof o.logo === 'string' ? document.querySelector(o.logo) : o.logo, was = logo?.style.opacity ?? ''
    let phase = 'film', rdy = !o.ready, revealed = false, tall = innerWidth < innerHeight, blocked = false, last = -1, still = 0, raf = 0, t0 = 0, held = 0, gl = null, want = null, low = false
    settle(o.ready).then(() => { rdy = true })
    const reveal = () => { if (!revealed) { revealed = true; call(o.onReveal) } }, urls = () => { const n = tall ? 'hoch' : 'quer', f = x => `${o.base}intro-${n}${x}${V}`; return { av1: f('.av1.mp4'), h264: f('.mp4'), poster: f('-start.webp'), studio: f('-studio.webp'), wort: f('-wort.webp'), leer: f('-leer.webp'), ...o.src?.[n] } }
    const back = document.activeElement
    if (!document.getElementById('si-css')) { const s = el('style'); s.id = 'si-css'; s.textContent = CSS; document.head.append(s) }
    const box = el('div', 'si'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', T.label); box.tabIndex = -1
    const v = el('video'); v.muted = v.defaultMuted = v.playsInline = v.autoplay = v.disablePictureInPicture = true; v.preload = 'auto'; v.tabIndex = -1; for (const a of ['muted', 'playsinline']) v.setAttribute(a, ''); v.setAttribute('aria-hidden', 'true')
    const cv = el('canvas'), up = el('div', 'si-e'), dn = el('div', 'si-e'), snd = el('button', 'si-snd'), skp = el('button', 'si-skip', `<span>${T.skip}</span><i aria-hidden="true"></i>`); snd.type = skp.type = 'button'; cv.setAttribute('aria-hidden', 'true')
    const paint = () => { const k = v.muted ? 'off' : 'on'; snd.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg><span>${v.muted ? T.on : T.off}</span>` }
    paint(); box.append(v, up, dn, cv, snd, skp)

    const go = () => { const p = v.play(); p?.then(() => { blocked = false }, e => { if (e.name === 'NotAllowedError') blocked = true }) }
    async function load(at = 0) {
      const u = urls(), n = tall, hw = await av1(tall); if (phase !== 'film' || n !== tall) return
      v.poster = at ? '' : u.poster; v.replaceChildren(); for (const [url, type] of [[hw && u.av1, 'video/mp4; codecs="av01.0.08M.10, mp4a.40.2"'], [u.h264, 'video/mp4; codecs="avc1.640028, mp4a.40.2"']]) if (url) { const s = el('source'); s.src = url; s.type = type; v.append(s) }
      v.lastElementChild.addEventListener('error', skip); v.load(); if (at) v.currentTime = at; go()
    }
    /* Schichten für den Übergang nebenher holen, sobald der Film läuft */
    async function layers() {
      if (want === tall) return; want = tall; const n = tall, u = urls(); gl?.free(); gl = null
      try { const im = await Promise.all([u.studio, u.wort, u.leer].map(layer)); if (n === tall && phase !== 'weg') { const s = SHOT[n ? 'hoch' : 'quer']; cv.im = im; cv.shot = { ...s, tx: n ? s.tan / NINE : s.tan, ty: n ? s.tan : s.tan / NINE } } } catch { cv.im = null }
    }
    const film = [0, 0]                                 // Größe des Films auf dem Schirm
    /* Bildausschnitt: während der Fahrt füllt der Film den Schirm, zum Schluss bleibt der ganze Schriftzug sichtbar.
       Was dann an Höhe fehlt, läuft oben und unten weich in den Hintergrund aus. */
    const fit = () => {
      const W = box.clientWidth, H = box.clientHeight, r = tall ? 1 / NINE : NINE, keep = tall ? .93 : .9, k = ss(phase === 'film' ? v.currentTime : 99, 8.15, 9.05), full = Math.max(W, H * r), w = Math.min(full, W / mix(.86, keep, k)), h = w / r, gap = (H - h) / 2
      film[0] = w; film[1] = h; v.style.width = `${full}px`; v.style.height = `${full / r}px`; v.style.setProperty('--s', (w / full).toFixed(5)); const e = gap > .5 ? Math.min(h * .14, gap * 1.6 + 8) : 0; for (const [d, s] of [[up, 'top'], [dn, 'bottom']]) { d.style[s] = `${gap - 1}px`; d.style.height = `${e}px` }
      if (k > 0 !== low) { low = !low; box.classList.toggle('si-low', low) }
    }
    const prepare = () => { if (gl || !cv.im) return; try { gl = stageGL(cv, cv.shot, cv.im); cv.im.forEach(i => i.close?.()) } catch (e) { console.warn('Intro-Übergang ohne Schichten:', e); gl = null } cv.im = null }

    // ---------- Flug ----------
    const pose = (b, g, j, k, t, W, H) => {
      const [s, e] = PLAN[j](k), x = clamp((t - s) / (e - s)), m = x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, c = [W / 2 + (b[0] + b[2] - 1) / 2 * film[0], H / 2 + (b[1] + b[3] - 1) / 2 * film[1], (b[2] - b[0]) * film[0], (b[3] - b[1]) * film[1]], lift = Math.sin(Math.PI * clamp((t - s + .16) / .5)) * (t < s + .34 ? 1 : 0)
      if (!g) return [c[0], c[1] - lift * H * .006, c[2], c[3], 0, clamp(1 - (t - .5) / .7)]
      const z = [g[0] + g[2] / 2, g[1] + g[3] / 2, g[2], g[3]], dx = z[0] - c[0], dy = z[1] - c[1], L = Math.hypot(dx, dy), bow = Math.sin(Math.PI * m) * L * (j ? .16 : -.12) * (1 - m * .4), f = i => c[i] * (z[i] / c[i]) ** m
      const fw = f(2), fh = f(3), wide = Math.hypot(fw, fh) / 2 + 4
      return [Math.max(c[0] + dx * m - dy / L * bow, mix(c[0], z[0], m) < wide ? 0 : wide), c[1] + dy * m + dx / L * bow, fw, fh, Math.sin(2 * Math.PI * m) * (j ? .16 : -.16), 1]
    }
    const fly = () => { phase = 'flug'; t0 = performance.now(); box.classList.add('si-fly'); box.querySelector('.si-wait')?.remove(); reveal(); removeEventListener('keydown', key, true); if (v.paused && !v.ended) go(); call(o.onFlight, 0) }
    const flight = now => {
      const t = (now - t0) / 1000, p = clamp(t / FLY), W = box.clientWidth, H = box.clientHeight; fit()
      if (gl) {
        const seen_ = ss(t, 0, .24), G = goals(logo), s = SHOT[tall ? 'hoch' : 'quer'], back_ = 30 * s5(t, .04, 1.7), open = ss(t, .55, 1.75), hand = ss(t, 2.04, 2.30); cv.style.opacity = seen_; if (seen_ === 1 && v.style.visibility !== 'hidden') { v.style.visibility = up.style.visibility = dn.style.visibility = 'hidden'; box.style.background = 'none' }
        gl.size(W, H); if (open < 1) gl.room(film, back_, open, 1 - .25 * open, Math.floor(now / 33) % 97, ss(t, .36, 1.05))
        const b = s.traeger, bar = 1 - ss(t, .16, .46); if (bar > 0) { const c = [W / 2 + (b[0] + b[2] - 1) / 2 * film[0], H / 2 + (b[1] + b[3] - 1) / 2 * film[1], (b[2] - b[0]) * film[0], (b[3] - b[1]) * film[1], 0]; gl.piece(b, c, c, bar) }
        for (const j of [1, 0]) for (let k = s.wort[j].length; k--;) { const g = G?.rows[j][k], A = pose(s.wort[j][k], g, j, k, t - .012, W, H), Z = pose(s.wort[j][k], g, j, k, t + .004, W, H), end = PLAN[j](k)[1], gone = j && G?.ghost ? 1 - ss(t, end - .30, end - .02) : 1; if (Z[5] > 0 && gone > 0 && hand < 1) gl.piece(s.wort[j][k], A, Z, Z[5] * gone * (1 - hand)) }
        if (logo) logo.style.opacity = ss(t, 1.98, 2.20)
      } else { const k = 1 - ss(p, .08, .5); box.style.background = 'none'; v.style.opacity = up.style.opacity = dn.style.opacity = k; if (logo) logo.style.opacity = ss(p, .5, .8) }
      call(o.onFlight, p); if (p === 1) leave(v.muted ? 0 : 500)
    }
    /** Schluss: Seite freigeben. Der Ton darf noch kurz ausklingen. */
    const leave = rest => {
      if (phase === 'weg') return; const inside = box.contains(document.activeElement); phase = 'weg'; cancelAnimationFrame(raf); clearInterval(tick); mark(); if (logo) logo.style.opacity = was; removeEventListener('keydown', key, true); document.documentElement.classList.remove('si-lock'); box.removeAttribute('aria-modal'); box.inert = true; box.style.pointerEvents = 'none'
      if (inside) { if (back?.isConnected && back !== document.body) back.focus({ preventScroll: true }); else document.activeElement?.blur?.() }
      cv.style.opacity = 0; gl?.free(); gl = null; live = null; call(o.onEnd); setTimeout(() => { v.pause(); box.remove(); v.replaceChildren(); v.removeAttribute('src'); v.load() }, rest)
    }
    /** Überspringen, Fehler, gesperrtes Abspielen: Film weich weg, die Seite fliegt zügig ein, sobald sie bereit ist */
    function skip() {
      if (phase !== 'film' && phase !== 'halt') return; phase = 'raus'; clearInterval(tick); cancelAnimationFrame(raf); mark(); reveal(); removeEventListener('keydown', key, true); document.documentElement.classList.remove('si-lock'); if (logo) logo.style.opacity = was; box.classList.add('si-gone')
      const s = performance.now(), a = v.muted ? 0 : 1; v.volume = .5; const fixed = v.volume !== .5; v.volume = a; if (fixed) v.muted = true                                   // iPhone: Lautstärke nicht regelbar, dann sofort stumm
      const fade = t => { const k = clamp((t - s) / 550); if (!fixed) v.volume = a * (1 - k); if (k < 1) requestAnimationFrame(fade); else v.pause() }; requestAnimationFrame(fade)
      settle(o.ready).then(() => { const b = performance.now(), run = t => { const p = clamp((t - b) / 800); call(o.onFlight, p); if (p < 1) requestAnimationFrame(run); else leave(0) }; requestAnimationFrame(run) })
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); skip() }
      if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === skp ? snd : skp).focus() }             // Fokus bleibt im Intro
    }
    const loop = now => {
      raf = requestAnimationFrame(loop)
      if (phase === 'flug') return flight(now)
      const t = v.currentTime; fit(); if (t > 2.5) layers(); if (t > CUT - 1.45) prepare(); if (t > CUT - 1) reveal()
      if (phase === 'film' && (t >= CUT - .02 || v.ended)) { if (rdy) { prepare(); return fly() } phase = 'halt'; held = now; v.pause(); box.append(el('div', 'si-wait')) }
      if (phase === 'halt' && (rdy || now - held > o.hold)) { prepare(); fly() }
    }
    /* Wächter: läuft der Film nicht weiter, geht es zur Seite. Ein Tab im Hintergrund zählt nicht. */
    const tick = setInterval(() => { if (document.hidden || phase !== 'film') return; if (v.currentTime !== last) { last = v.currentTime; still = 0; return } still += 500; if (v.paused && !blocked && v.readyState > 1) go(); if (still >= (blocked ? 1500 : o.wait)) skip() }, 500)
    v.addEventListener('error', () => { const a = v.querySelector('source[type*=av01]'), t = v.currentTime; if (phase !== 'film') return; if (!a) return skip(); a.remove(); v.load(); v.currentTime = t; go() })
    matchMedia('(orientation: portrait)').addEventListener?.('change', () => { const n = innerWidth < innerHeight; if (phase !== 'film' || n === tall || !box.isConnected) return; tall = n; cv.im = null; load(v.currentTime) })
    skp.addEventListener('click', skip); snd.addEventListener('click', () => { v.muted = !v.muted; v.volume = 1; still = 0; paint(); if (v.paused && phase === 'film') { blocked = false; go() } })
    addEventListener('keydown', key, true); document.documentElement.classList.add('si-lock'); if (logo) logo.style.opacity = 0
    ;(document.body ?? document.documentElement).append(box); fit(); raf = requestAnimationFrame(loop); box.focus({ preventScroll: true }); load()
    return live = { skip, box, video: v, get phase() { return phase } }
  }
  /** Beim Seitenstart aufrufen: spielt nur, wenn es passt, sonst folgen onReveal, onFlight(1) und onEnd, sobald die Seite bereit ist. */
  const start = (opt = {}) => { if (wanted()) return play(opt); const f = () => { call(opt.onReveal); call(opt.onFlight, 1); call(opt.onEnd) }; opt.ready ? settle(opt.ready).then(f) : f(); return null }
  window.SimpliIntro = { start, play, wanted }
})()
