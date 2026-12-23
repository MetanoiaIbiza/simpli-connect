/* SIMPLI CONNECT Logo-Intro.
   SimpliIntro.play({ base: 'intro/', onReveal, onEnd }) legt den Film über die Seite und blendet ihn am Ende weich weg.
   Ohne Abhängigkeiten. Einmal je Besuch, überspringbar, Ton erst auf Wunsch. */
(() => {
  'use strict'
  const KEY = 'simpliIntro', RATIO = 16 / 9
  const q = new URLSearchParams(location.search)
  const seen = () => { try { return sessionStorage.getItem(KEY) } catch { return null } }
  const mark = () => { try { sessionStorage.setItem(KEY, '1') } catch { /* privater Modus */ } }
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData
  const ICON = {
    off: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
    on: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  }
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`

  /** Soll das Intro bei diesem Aufruf laufen? ?intro=1 erzwingt es, ?intro=0 schaltet es ab. */
  const wanted = () => q.get('intro') === '0' ? false : q.has('intro') ? true : !seen() && !calm()

  function play(opt = {}) {
    const o = { base: 'intro/', src: null, fade: 700, wait: 6000, text: {}, ...opt }
    const T = { skip: 'Überspringen', on: 'Ton an', off: 'Ton aus', label: 'SIMPLI CONNECT Intro', ...o.text }
    const reveal = () => { if (!revealed) { revealed = true; o.onReveal?.() } }
    let revealed = false, done = false, timer = 0
    const tall = innerWidth / innerHeight < 1
    const set = o.src?.[tall ? 'hoch' : 'quer'] ?? {
      av1: `${o.base}intro-${tall ? 'hoch' : 'quer'}.av1.mp4`, h264: `${o.base}intro-${tall ? 'hoch' : 'quer'}.mp4`, poster: `${o.base}intro-${tall ? 'hoch' : 'quer'}-start.webp`,
    }
    const back = document.activeElement
    const box = document.createElement('div')
    box.className = 'si'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', T.label); box.tabIndex = -1
    const v = document.createElement('video')
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.tabIndex = -1
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true')
    if (set.poster) v.poster = set.poster
    for (const [url, type] of [[set.av1, 'video/mp4; codecs="av01.0.08M.10, mp4a.40.2"'], [set.h264, 'video/mp4; codecs="avc1.640028, mp4a.40.2"']]) {
      if (!url) continue
      const s = document.createElement('source'); s.src = url; s.type = type; v.append(s)
    }
    const snd = document.createElement('button'); snd.type = 'button'; snd.className = 'si-snd'
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'si-skip'; skip.innerHTML = `<span>${T.skip}</span><i aria-hidden="true"></i>`
    const paint = () => { snd.innerHTML = `${svg(v.muted ? 'off' : 'on')}<span>${v.muted ? T.on : T.off}</span>` }
    paint(); box.append(v, snd, skip)

    /* Bildausschnitt: während der Fahrt füllt der Film den Bildschirm, zum Schluss bleibt der ganze Schriftzug sichtbar.
       Was dann an Höhe fehlt, läuft oben und unten weich in den Hintergrund aus. */
    const r = tall ? 1 / RATIO : RATIO, WIDE = [8.15, 9.05], keep = tall ? .93 : .9
    let raf = 0
    const fit = () => {
      const W = box.clientWidth, H = box.clientHeight, x = Math.min(1, Math.max(0, (v.currentTime - WIDE[0]) / (WIDE[1] - WIDE[0]))), k = x * x * (3 - 2 * x)
      const full = Math.max(W, H * r), w = Math.min(full, W / (.86 + (keep - .86) * k)), h = full / r
      v.style.width = `${full}px`; v.style.height = `${h}px`; v.style.setProperty('--s', (w / full).toFixed(5)); v.style.setProperty('--e', `${Math.min(14, Math.max(0, H / (w / r) - 1) * 80).toFixed(2)}%`)
    }
    const loop = () => { if (!done) { fit(); raf = requestAnimationFrame(loop) } }
    const end = () => {
      if (done) return
      done = true; clearTimeout(timer); cancelAnimationFrame(raf); mark(); reveal(); box.classList.add('si-out'); document.documentElement.classList.remove('si-lock')
      const a = v.muted ? 0 : v.volume, t0 = performance.now()
      const step = t => { const k = Math.min(1, (t - t0) / o.fade); v.volume = a * (1 - k); if (k < 1) requestAnimationFrame(step); else { v.pause(); removeEventListener('keydown', key, true); box.remove(); if (back?.isConnected) back.focus?.({ preventScroll: true }); o.onEnd?.() } }
      requestAnimationFrame(step)
    }
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end() }
      if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === skip ? snd : skip).focus() }        // Fokus bleibt im Intro
    }
    skip.addEventListener('click', end)
    snd.addEventListener('click', () => { v.muted = !v.muted; v.volume = 1; paint(); if (v.paused && !done) v.play().catch(end) })
    v.addEventListener('ended', end)
    v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime > v.duration - .9) reveal() })
    v.addEventListener('playing', () => { clearTimeout(timer); box.classList.add('si-run') })
    v.addEventListener('waiting', () => { clearTimeout(timer); timer = setTimeout(end, o.wait) })                 // hängt das Netz, geht es zur Seite
    v.addEventListener('error', end); v.lastElementChild?.addEventListener('error', end)
    addEventListener('keydown', key, true)
    document.documentElement.classList.add('si-lock'); document.body.append(box); loop(); box.focus({ preventScroll: true })
    timer = setTimeout(end, o.wait); v.play()?.catch(() => { /* Autoplay gesperrt: Zeitgeber beendet */ if (!done) { clearTimeout(timer); timer = setTimeout(end, 1200) } })
    return { end, box, video: v }
  }
  /** Beim Seitenstart aufrufen: spielt nur, wenn es passt, sonst direkt onReveal und onEnd. */
  const start = (opt = {}) => { if (wanted()) return play(opt); opt.onReveal?.(); opt.onEnd?.(); return null }
  window.SimpliIntro = { start, play, wanted }
})()
