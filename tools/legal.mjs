// Schreibt die sechs Rechtstexte aus src/web/legal.js als eigene Seiten: site/impressum/, site/datenschutz/ und so weiter. Ohne JavaScript und ohne 3D, damit sie auf jedem Gerät aufgehen.
// Gebaut wie die große Seite: oben eine Stange, links das schmale Fach mit den sechs Titeln, rechts der Text, unten die schwarzen Füße auf dem Boden. Immer hell, damit man gut lesen und drucken kann.
// Neben /versand/ liegt die amtliche Mitteilung der EU zur Gewährleistung, Byte für Byte wie von der Kommission veröffentlicht:
// https://commission.europa.eu/publications/practical-guidelines-and-high-resolution-vector-files-eu-notice-and-label-product-guarantees_en
import { mkdirSync, writeFileSync } from 'node:fs'; import { LEGAL, WORDS, legal } from '../src/web/legal.js';

const css = `@font-face{font-family:Archivo;src:url(../spiele/schrift/archivo.woff2) format("woff2");font-weight:100 900;font-stretch:62% 125%;font-display:swap}
*{box-sizing:border-box}html{color-scheme:light;-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{--rod:linear-gradient(#f6f7f9,#c4c8ce 36%,#757a82 78%,#52575e);--post:linear-gradient(90deg,#8d9299,#f6f7f9 34%,#c4c8ce 58%,#575c63);--foot:linear-gradient(90deg,#26282d,#0a0b0d 55%,#191b1f);--mu:#57554c;--m:clamp(18px,5vw,80px);display:grid;grid-template-rows:auto 1fr auto;min-height:100vh;margin:0;background:#eeece7;color:#15140f;font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:inherit;text-underline-offset:3px}a:focus-visible,summary:focus-visible{outline:2.5px solid #15140f;outline-offset:3px}
header{position:relative;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 24px;padding:10px var(--m) 4px;font-size:15px;font-weight:600}header a{display:flex;align-items:center;gap:11px;min-height:44px;text-decoration:none}header a:hover{text-decoration:underline}header .back::before{content:"";width:7px;height:7px;border:solid;border-width:0 0 1.8px 1.8px;transform:rotate(45deg)}
header::before,footer::before{content:"";position:absolute;inset:0 0 auto;height:6px;background:var(--rod)}
.fach{display:grid;grid-template-columns:minmax(210px,1fr) minmax(0,3fr);padding:0 var(--m)}nav{grid-area:1/1;padding:clamp(30px,6vh,66px) 28px 40px 0}nav a{display:flex;align-items:center;min-height:38px;font-size:15px;font-weight:600;text-decoration:none}nav a:hover{text-decoration:underline}nav a[aria-current]{text-decoration:underline;text-decoration-thickness:2.5px;text-underline-offset:6px}
main{grid-area:1/2;position:relative;padding:clamp(22px,5vh,54px) 0 clamp(44px,9vh,100px) clamp(28px,5vw,84px)}main::before{content:"";position:absolute;left:0;top:0;bottom:0;width:6px;background:var(--post)}
h1,h2,h3{font-family:Archivo,sans-serif;font-stretch:125%;line-height:1.14;text-wrap:balance}h1{margin:0 0 .7em;font-size:clamp(27px,4.4vw,54px);font-weight:800;letter-spacing:-.022em}h2,h3{margin:2.1em 0 .45em;font-size:clamp(18px,1.7vw,22px);font-weight:750;letter-spacing:-.01em}h1+h2,.title+h3{margin-top:0}.title+.note+h3{margin-top:1.3em}
p,ul,ol,address,.form,details{max-width:68ch;margin:.75em 0}address{font-style:normal}ul,ol{padding-left:1.25em}li+li{margin-top:.35em}.note{color:var(--mu)}
.gap{padding:.6em .9em;background:#ffeb85;border-radius:3px}.form{padding:.4em 1.2em;border:1px solid #bdb9ae;border-radius:3px;background:#faf9f6}.form p{margin:1em 0}
figure{width:min(100%,595px);margin:1.2em 0;background:#fff;border:1px solid #cfccc3}figure img{display:block;width:100%;height:auto}summary{min-height:44px;padding:.55em 0;font-weight:600;cursor:pointer}
section{margin-top:clamp(56px,10vh,110px);padding-top:clamp(26px,5vh,54px);border-top:2px solid #15140f}.title{margin:0 0 .7em;font-size:clamp(23px,3.2vw,38px);font-weight:800;letter-spacing:-.02em}
footer{position:relative;min-height:112px;padding:44px var(--m) 28px;background:linear-gradient(rgba(0,0,0,.22),transparent 60px),#d3d0c7;font-size:14px;color:#45433c}footer::after{content:"";position:absolute;left:0;right:0;top:6px;height:17px;background:var(--foot) 0 0/16px 100% no-repeat,var(--foot) 33.33% 0/16px 100% no-repeat,var(--foot) 66.66% 0/16px 100% no-repeat,var(--foot) 100% 0/16px 100% no-repeat}
@media (max-width:819px){.fach{display:block}nav{padding:14px 0 34px;border-top:2px solid #15140f;columns:2}nav a{min-height:44px}main{padding:18px 0 46px}main::before{display:none}h1{hyphens:manual}}
@media print{header,nav,footer{display:none}.fach{display:block;padding:0}main::before{display:none}main{padding:0}}`;

/** Der deutsche Text zuerst, er ist der verbindliche. Der englische folgt auf derselben Seite. */
export const page = q => `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>${q.name[0]} | SIMPLI Connect</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#eeece7">
<style>${css}</style>
</head>
<body>
<header><a class="back" href="../">${WORDS.back[0]}</a><a href="#en" lang="en">${WORDS.english[1]}</a></header>
<div class="fach">
<main>
<h1>${q.name[0]}</h1>
${legal(q.id, 0, { level: 2 })}
<section id="en" lang="en">
<h2 class="title">${q.name[1]}</h2>
<p class="note">${WORDS.binding[1]}</p>
${legal(q.id, 1, { level: 3, notice: null })}
</section>
</main>
<nav aria-label="${WORDS.all[0]}">${LEGAL.map(e => `<a href="../${e.id}/"${e === q ? ' aria-current="page"' : ''}>${e.name[0]}</a>`).join('')}</nav>
</div>
<footer>SIMPLI Connect</footer>
</body>
</html>
`;
export function pages(out = 'site') { for (const q of LEGAL) { mkdirSync(`${out}/${q.id}`, { recursive: true }); writeFileSync(`${out}/${q.id}/index.html`, page(q)); } return LEGAL.length; }
