// Bühne: Licht, Materialien, Spiegelboden, Kamera, Nachbearbeitung
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { readParts, mirrored, SMALL, mat } from './parts.js'; import { CASTS, CAST, boxes } from './cast.js'; import { studio } from './studio.js'; import { planes } from './place.js'; import { createRooms, RAY_AT, softShadows } from './rooms.js'; import { createRays, GLANZ } from './strahlen.js'; import { PANELS } from './studiolicht.js'; import { createKlein, KLEIN } from './klein.js'; import { createRaster, RASTER_AT } from './raster.js'; import { blech, BLECH, FRONTS, FUGE_V } from './blech.js'; import { createFlug } from './flug.js';
import { createRuhe } from './ruhe.js'; import { LIFT, Y0, createEngine, palette } from './engine.js';

export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** So viel größer als echt zeigt das Karussell einen Fuß */
export const FOOT = 4.4;
const FSQ = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export async function createStage(canvas, engine, assets, tier) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.info.autoReset = false;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), carScene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 60), carCam = new THREE.PerspectiveCamera(32, 1, .1, 60), flyCam = new THREE.PerspectiveCamera(32, 1, .1, 60); // flyCam: wie cam, nur ohne Standort, für das Modul am Finger
  cam.layers.enable(1); // Ebene 1: Lichtzeichnung am Boden, sie fehlt im Spiegelbild

  // ---------- Umgebung: Fotostudio aus Lichtflächen, zweimal (Nacht, Tag) ----------
  let pm = new THREE.PMREMGenerator(R);
  /** Zuerst steht hier ein leeres Bild in der Größe des Lichts. Damit lassen sich alle Programme der Bühne schon bestellen, während die Karte noch das übersetzt, mit dem dieses Licht gerechnet wird:
   *  Windows braucht dafür beim ersten Besuch über eine halbe Sekunde, und so lange wartete sonst alles andere. Das Licht selbst entsteht in prepare(). */
  const env = { ready: false }, shine = () => { env.night = studio(pm, false); env.day = studio(pm, true); env.ready = true; }; env.night = env.day = new THREE.WebGLRenderTarget(768, 1024).texture; env.day.mapping = THREE.CubeUVReflectionMapping;
  /** Holt das Handy den Grafikspeicher zurück (App gewechselt, Speicher knapp), entsteht das Licht danach neu */
  canvas.addEventListener('webglcontextrestored', () => { pm = new THREE.PMREMGenerator(R); shine(); shotAsk = false; lightPhoto(); rooms.reset(); rays.reset(); raster.reset(); ruhe.reset(); kept.clear(); kleinAsk = built = null; moving = false; if (prep > 2) rooms.g.visible ? prep = 4 : order(); else if (prep) prep = 1; });
  scene.environment = carScene.environment = env.night;

  // ---------- Bauteile ----------
  const geo = readParts(assets.parts); geo.plater = mirrored(geo.plate);
  const ao = await new THREE.TextureLoader().loadAsync(assets.ao); ao.flipY = false; ao.colorSpace = THREE.NoColorSpace; ao.anisotropy = 4;
  /** Lichtstreifen, der über das Möbel fährt: Lage entlang der Diagonale, Breite, Stärke */
  const sheen = { value: new THREE.Vector3(9, .16, 0) }, noSheen = { value: new THREE.Vector3(9, 1, 0) };
  /** Stehende Lichtwände des Studios, die sich im Lack spiegeln und beim Drehen über die Flächen wandern: Stärke */
  const gloss = { value: 0 }, off0 = { value: 0 };
  /** Hervorgehobene Teilesorte beim Zerlegen: Alles, was nicht leuchtet, tritt zurück */
  const mark = { value: 0, fog: 0, pale: { value: new THREE.Vector3() }, ink: { value: new THREE.Vector4(.10, .10, .11, 0) } }; // Hervorheben: value blendet alle anderen Teile aus. Ins Dunkle, oder bei Tag mit fog 1 in die helle Wand, dann steht dünnes Chrom dunkel davor
  /** Startlicht: Vor einem breiten Möbel reicht die Studioleuchte nicht bis nach vorn, ein abhebendes Modul wäre dort plötzlich dunkel. Bis es im Licht steht, scheint die Lampe des Karussells weiter darauf. x: bis zu diesem Abstand zur Kamera ganz, y: ab hier nicht mehr, z: Stärke */
  const dawn = { value: new THREE.Vector3(0, .001, 0) };
  /** Gebackener Schatten, Einrast-Glanz und Glasdeckkraft je Instanz.
   *  still: Karussell. haze: Farbe und Anteil des Hintergrunds, vis: Deckkraft, sink: Boden und Stärke des Spiegelbilds */
  const tmo = { value: 0 }; // 1: Im Hauptbild stehen gestauchte Helligkeiten. So mitteln sich auch grelle Kanten auf Chrom glatt, statt zu zacken. Entzerrt wird erst bei der Ausgabe
  const below = { value: 0 }, tubes = { value: 0 }; // tubes: im Spiegelbild des Bodens zeigen die Rohre die Leuchten des Studios
  const patch = (m, glass, still, lack, pipe) => { if (still) m.userData = { haze: { value: new THREE.Vector4() }, vis: { value: 1 }, sink: { value: new THREE.Vector2() } }; m.onBeforeCompile = s => {
    s.uniforms.aoT = { value: ao }; s.uniforms.sheen = still ? noSheen : sheen; s.uniforms.gloss = gloss; s.uniforms.mark = still ? off0 : mark; s.uniforms.pale = mark.pale; s.uniforms.ink = mark.ink; s.uniforms.under = below; if (!still) s.uniforms.dawn = dawn; if (pipe) { Object.assign(s.uniforms, rays.panels.U); s.uniforms.tubes = tubes; }
    s.vertexShader = 'attribute vec4 aExt; varying vec4 vExt; centroid varying vec3 vAo; varying float vDg, vLo;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 vExt=aExt; vAo=vec3(uv, normal.y); { vec4 wq=vec4(position,1.);
 #ifdef USE_INSTANCING
 wq=instanceMatrix*wq;
 #endif
 wq=modelMatrix*wq; vDg=dot(wq.xyz,vec3(1.,.42,.55)); vLo=abs(wq.y); }`);
    s.fragmentShader = (still ? '' : 'uniform vec3 dawn; ') + 'float sq(float x){ return x*x; } float strip(vec2 r,float a,float w,float s){ vec2 h=vec2(sin(a),cos(a)); float f=dot(r,h); return f<=.02?0.:smoothstep(w+s,w-s*.3,abs(r.x*h.y-r.y*h.x)/f); } uniform sampler2D aoT; uniform vec3 sheen; uniform float gloss; uniform float mark; uniform vec3 pale; uniform vec4 ink; varying vec4 vExt; centroid varying vec3 vAo; varying float vDg, vLo; uniform float under;\n' + s.fragmentShader
      .replace('#include <aomap_fragment>', `float kA=mix(vExt.y,vExt.x,step(.5,vAo.z)); float aoV=max(mix(1.,texture2D(aoT,vAo.xy).r,kA),0.); aoV=pow(aoV,1.-.55*ryW*smoothstep(.02,.16,aoV)); // mit verfolgtem Licht bleibt nur der Rest in feinen Ritzen, das Innere der Rohre bleibt schwarz
        /* Im Schatten bleibt der Lack bei seinem Farbton, nur etwas satter, so wie Licht zwischen lackierten Blechen hin und her geht */
        float mx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)); vec3 hue=diffuseColor.rgb/max(mx,.05), aoc=pow(vec3(max(aoV,.02)),1.15-.55*mix(vec3(mx),diffuseColor.rgb,.5))*mix(vec3(1.),hue*hue*.30+.85,clamp((1.-aoV)*1.3,0.,1.)*.7); reflectedLight.indirectDiffuse*=aoc; reflectedLight.indirectSpecular*=aoV*aoV; reflectedLight.directDiffuse*=mix(vec3(1.),aoc,.6)*smoothstep(0.,.04,aoV); reflectedLight.directSpecular*=aoV;`)
      .replace('#include <opaque_fragment>', `${m.defines.KLEIN ? klein.code.body : ''}float fr=sq(1.-saturate(dot(normal,normalize(vViewPosition)))); outgoingLight+=vExt.z*(.10+.9*fr)*(diffuseColor.rgb*.5+.5)*${glass ? '.5' : '.55'};${still ? '' : '\n        if(dawn.z>0.) outgoingLight+=max(diffuseColor.rgb*vec3(1.,.92,.79)*((1.-metalness)*dawn.z*(1.-smoothstep(dawn.x,dawn.y,vViewPosition.z))*max(dot(normal,vec3(-.298,.596,.745)),0.))-reflectedLight.directDiffuse,0.);'}
        { float sd=(vDg-sheen.x)/sheen.y, sb=exp(-sd*sd)+.35*exp(-sq((sd-2.6)/.5)); outgoingLight+=sb*sheen.z*(1.-.6*ryW)*(.35+.65*fr)*(diffuseColor.rgb*.75+.25)*aoV; }
        if(gloss*(1.-ryW)>.001){ vec3 vw=normalize(vViewPosition), rw=inverseTransformDirection(reflect(-vw,normal),viewMatrix); vec2 q=rw.xz; float el=rw.y/max(length(q),.05), n5=1.-saturate(dot(normal,vw)); n5=sq(sq(n5))*n5;
          float s=strip(q,.50,.035,.11)+.4*strip(q,.80,.008,.05)+.9*strip(q,1.45,.06,.14)+.8*strip(q,-.62,.035,.12)+.7*strip(q,-1.5,.07,.16)+.45*strip(q,-2.62,.09,.20)+.45*strip(q,2.5,.09,.20);
          outgoingLight+=gloss*(1.-ryW)*(1.-metalness)*(.04+.50*n5)*s*mix(.42,1.,smoothstep(-.38,.04,el))*smoothstep(-.9,-.5,el)*smoothstep(.7,.25,el)*aoV*aoV*vec3(1.,.985,.96); }
        outgoingLight*=1.-under*step(vAo.z,-.5)*smoothstep(.16,.10,vLo); // im Spiegelbild des Bodens: Unter dem Möbel ist es dunkel
        ${pipe ? 'if(tubes>.001){ const vec3 fl=vec3(1.,-1.,1.); vec3 o=vW*fl, d=reflect(normalize(vW-cameraPosition)*fl,inverseTransformDirection(nonPerturbedNormal,viewMatrix)*fl); float up=inverseTransformDirection(nonPerturbedNormal,viewMatrix).y; vec3 hl=panels(o,d,.09,true)*mix(10.,.5,min(up*up*4.,1.))*smoothstep(.05,.10,vLo); outgoingLight=mix(outgoingLight,diffuseColor.rgb*(tentAt(d,true)*1.3+hl/(1.+hl*.16))*aoV,tubes); }' : ''}
        if(mark>.001){ float lit=smoothstep(.02,.16,vExt.z); outgoingLight=mix(mix(outgoingLight,ink.rgb*(.22+dot(outgoingLight,vec3(.3,.6,.1))),ink.a*lit*metalness*min(1.,mark*1.4)),pale,mark*(1.-lit)); }
        ${glass ? 'diffuseColor.a=clamp(vExt.w+fr*.25+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.3)),0.,1.);' : ''}\n#include <opaque_fragment>`);
    if (still) { Object.assign(s.uniforms, m.userData); s.uniforms.tmo = tmo; s.vertexShader = 'varying float vLow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLow=position.y;');
      s.fragmentShader = 'uniform float tmo; uniform vec4 haze; uniform float vis; uniform vec2 sink; varying float vLow;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,haze.rgb,haze.a); if(tmo>.5){ vec3 c=max(gl_FragColor.rgb,0.); gl_FragColor.rgb=c/(1.+max(c.r,max(c.g,c.b))); } { float o=vis; if(sink.y>0.) o*=sink.y*exp(-max(vLow-sink.x,0.)*6.5); ${glass ? 'gl_FragColor.a*=o;' : 'gl_FragColor=vec4(gl_FragColor.rgb*o,o);'} }`); }
    rooms.sunny(s, still || glass ? 0 : 1); if (lack) { Object.assign(s.uniforms, rays.panels.U, m.userData.blech || BARE); s.uniforms.slip = slip; s.uniforms.tall = tall; s.vertexShader = 'uniform float slip,tall; varying vec3 vLoc,vIns;\n' + FUGE_V + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vIns=vec3(0.); mat4 mI=modelMatrix;\n#ifdef USE_INSTANCING\n vIns=instanceMatrix[3].xyz-vec3(0.,0.,slip); mI=mI*instanceMatrix;\n#endif\n vBx=vec4(mI[0].xyz,normal.z); vLoc=transformed=spread(position,-(viewMatrix*(mI*vec4(position,1.))).z*2./(projectionMatrix[1][1]*tall));\n'); s.fragmentShader = 'varying vec3 vLoc,vIns;' + PANELS + BLECH + GRIT + PEEL + s.fragmentShader.replace('/*KORN*/', LACK).replace('#include <opaque_fragment>', 'outgoingLight*=seam(vLoc);\n#include <opaque_fragment>'); }
    if (pipe) s.fragmentShader = 'uniform float tubes;' + PANELS + s.fragmentShader; if (m.defines.KLEIN) { Object.assign(s.uniforms, rays.panels.U, m.userData.klein); s.fragmentShader = klein.code.head + s.fragmentShader; for (const [f, c] of [['vertexShader', 'normal_pars_vertex'], ['fragmentShader', 'normal_pars_fragment']]) s[f] = s[f].replace(`#include <${c}>`, THREE.ShaderChunk[c].replace('varying vec3 vNormal', 'varying vec3 vNm; centroid varying vec3 vNormal')); s.vertexShader = s.vertexShader.replace('#include <normal_vertex>', '#include <normal_vertex>\n vNm=vNormal;'); /* an Kanten die Fläche selbst ansehen, nicht die Luft daneben */ }
  }; m.customProgramCacheKey = () => (lack ? 'l' : pipe ? 'c' : glass ? 'g' : 'p') + (still ? 's' : ''); return m; };
  const GRIT = `vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx)*2.-1.; }
      vec3 grit(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h33(i),h33(i+vec3(1,0,0)),f.x),mix(h33(i+vec3(0,1,0)),h33(i+vec3(1,1,0)),f.x),f.y),mix(mix(h33(i+vec3(0,0,1)),h33(i+vec3(1,0,1)),f.x),mix(h33(i+vec3(0,1,1)),h33(i+vec3(1,1,1)),f.x),f.y),f.z); }\n`;
  /** Pulverlack: feines Korn, Struktur wie Orangenhaut, leichte Welligkeit und ein Hauch Wischspuren. Jedes Blech sitzt um Bruchteile eines Grads anders, darum bricht der Glanz an den Fugen. Zu sehen sind sie nur dort, wo sich eine Leuchte spiegelt, so wie auf echtem Lack. Was kleiner als ein Bildpunkt ist, mittelt sich weg. Ohne verfolgtes Licht bliebe davon nichts übrig, darum rechnet es dann auch nichts. */
  /** Gefälle einer weichen, glatten Höhe: gibt Lack die sanften Wellen echter Orangenhaut statt eines Mosaiks */
  const PEEL = `float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z)*2.-1.; }
    vec3 peel(vec3 x){ vec3 i=floor(x), w=fract(x), u=w*w*w*(w*(w*6.-15.)+10.), v=30.*w*w*(w*(w-2.)+1.); float a=h31(i), b=h31(i+vec3(1.,0.,0.)), c=h31(i+vec3(0.,1.,0.)), d=h31(i+vec3(1.,1.,0.)), e=h31(i+vec3(0.,0.,1.)), f=h31(i+vec3(1.,0.,1.)), g=h31(i+vec3(0.,1.,1.)), h=h31(i+1.);
      float k1=b-a, k2=c-a, k3=e-a, k4=a-b-c+d, k5=a-c-e+g, k6=a-b-e+f, k7=-a+b+c-d+e-f-g+h; return v*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y); }
    const mat3 PT=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);\n`;
  const LACK = `if(rayK>0.){ float fw=length(fwidth(vLoc)); vec3 kn=grit(vLoc*1100.)*.006*exp(-sq(fw*1100.)*3.)+peel(PT*vLoc*200.)*PT*.0068*exp(-sq(fw*200.)*3.)+(peel(PT*vLoc.zxy*330.)*PT).yzx*.0031*exp(-sq(fw*330.)*3.)+grit(vLoc*95.)*.0015+grit(vLoc*47.)*.0016+sin(vIns*vec3(7.1,9.3,5.7)+vIns.zxy*5.)*.005; vec3 wn=inverseTransformDirection(nonPerturbedNormal,viewMatrix), wv=normalize(cameraPosition-vW), ws=grit(vLoc*4.3)+grit(vLoc*17.)*.5; const vec3 lu=vec3(.3,.55,.15);
        if(atelier>.5){ float a=dot(panels(vW,reflect(-wv,wn),${(GLANZ * GLANZ * 1.35).toFixed(4)},false),lu), b=dot(panels(vW,reflect(-wv,normalize(wn+kn)),${(GLANZ * GLANZ * 1.35).toFixed(4)}-.004*ws.y,false),lu); rS*=clamp((b+.10)/(a+.10),.5,2.); }
        else rS*=1.+dot(kn,vec3(2.2));
        rS*=1.+.03*ws.x; rE*=1.+dot(kn,vec3(.4,.7,.3));
        { vec2 q; vec3 X,Y; if(atelier>.5&&barNear(vLoc,wn,q,X,Y)){ float a=.02+dot(tentAt(wn,false),lu), b=a*barDim(q); for(int i=0;i<6;i++) if(aK[i].y>0.){ float e=dot(aC[i],lu)*lampE(i,vW,wn); if(e>.0005){ a+=e; b+=e*barLamp(i,vW,q,X,Y,wn); } } rE*=1.-b/a; } } /* Schatten des Griffs, siehe blech.js */
        { float g=log2(max(fw,1e-5)*.9), z=exp2(-floor(g)); vec3 a=grit(vLoc*z), b=grit(vLoc*z*.5); float t=dot(mix(a,b,fract(g)),vec3(.6))*smoothstep(.15,.75,abs(dot(wn,wv))); rE*=1.+t*.05; rS*=1.+t*.17; } /* feinstes Korn des Pulverlacks: immer ein bis zwei Bildpunkte groß und fest auf dem Blech, darum wirkt es aus jeder Entfernung wie auf einem Foto */ }`;
  const BARE = blech(geo, ''); let rooms = null;
  /** Gegossener Stahl: feines Korn, das im Licht glitzert */
  const grain = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = 'varying vec3 vLoc;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLoc=position;');
    s.fragmentShader = `varying vec3 vLoc; ${GRIT}\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float w=length(fwidth(vLoc))*5200.; normal=normalize(normal+grit(vLoc*5200.)*.52/(1.+w*w*.5)+grit(vLoc*1500.)*.17); }'); }; m.customProgramCacheKey = () => 'k'; return m; };
  /** Pulverlack und Chrom der Farbmuster im Material-Ring (ring.js). Eine Leuchte wandert über das Blech, lamp: Richtung, Lage, Breite, Stärke. Aus der Nähe (lens 0 bis 1) kommt die feine Struktur dazu, in den Maßen von LACK, nur ohne die großen Wellen: Man sieht sie dort, wo sich die Leuchte spiegelt. Das Chromrohr (metal 1) spiegelt helle und dunkle Wände. Die schmalen Kanten des Blechs bleiben in seiner Farbe, sonst flimmern sie weiß. Auf Glas liegt nur der Lichtstreif, satiniert (metal 1) breit und matt. vivid 1: so satte Farben, wie sie das fertige Bild sonst nur bei Tag bekommt (outP), für das eigene Foto bei Nacht. */
  const coat = (m, U, glass) => { patch(m, glass, true); const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vLoc;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLoc=position;');
    s.fragmentShader = `varying vec3 vLoc; uniform mat3 normalMatrix; uniform float lens,metal,vivid; uniform vec4 lamp; float relief; ${GRIT}${PEEL}` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      relief=0.; if(${glass ? 'false' : 'lens>.001&&metal<.5'}){ float fw=length(fwidth(vLoc)); vec3 kn=grit(vLoc*1100.)*.0085*exp(-sq(fw*1100.)*2.)+peel(PT*vLoc*200.)*PT*.0024*exp(-sq(fw*200.)*3.)+(peel(PT*vLoc.zxy*330.)*PT).yzx*.0036*exp(-sq(fw*330.)*3.), kv=normalMatrix*kn; kv*=length(kn)/max(length(kv),1e-6)*lens; relief=dot(kv,vec3(-.55,.80,0.)); normal=normalize(normal+kv); }`)
      .replace('#include <opaque_fragment>', glass ? `{ vec3 w=normalize(vViewPosition), q=reflect(-w,normal); float x=(q.x*cos(lamp.x)+q.y*sin(lamp.x)-lamp.y)/(lamp.z*(1.+1.6*metal)); outgoingLight+=lamp.w*(.055-.03*metal)*(exp(-x*x)+.5*exp(-sq((x-2.6)/.4))*(1.-metal))*vec3(1.,.99,.97)/max(diffuseColor.a,.15); }\n#include <opaque_fragment>` : `{ vec3 w=normalize(vViewPosition), q=reflect(-w,normal); float n5=1.-saturate(dot(normal,w)), x=(q.x*cos(lamp.x)+q.y*sin(lamp.x)-lamp.y)/lamp.z; n5=sq(sq(n5))*n5; if(metal<.5){ outgoingLight=max(mix(vec3(dot(outgoingLight,vec3(.2126,.7152,.0722))),outgoingLight,1.+.1*vivid),0.)*(1.+relief*5.)+lamp.w*(.04+.5*n5)*exp(-x*x)*vec3(1.,.985,.96); vec3 gn=normalize(cross(dFdx(vLoc),dFdy(vLoc))); outgoingLight=mix(min(outgoingLight,diffuseColor.rgb*1.15+.02),outgoingLight,smoothstep(.6,.95,abs(gn.z))); } else { float a=abs(q.x); outgoingLight*=mix(1.,1.-.55*exp(-sq((a-.27)/.12))+.9*exp(-sq((a-.60)/.10))-.5*exp(-sq((a-.86)/.07)),.55+.45*lens); } outgoingLight=min(outgoingLight,vec3(1.9)); }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => glass ? 'wg' : 'w'; return m; };
  const M = {
    paint: patch(new THREE.MeshStandardMaterial({ roughness: .40, metalness: 0, envMapIntensity: .92 }), false, false, true),
    chrome: patch(new THREE.MeshStandardMaterial({ color: '#d9dbdf', roughness: .17, metalness: 1, envMapIntensity: 1.15 }), false, false, false, true),
    steel: patch(new THREE.MeshStandardMaterial({ color: '#b2b6bd', roughness: .46, metalness: .30, envMapIntensity: .95, side: THREE.DoubleSide })),
    // Profil direkt hinter der Front: hochkant gesehen rundet die Tiefe ungenau, darum je steiler, desto weiter nach hinten
    inlay: patch(new THREE.MeshStandardMaterial({ color: '#b2b6bd', roughness: .46, metalness: .30, envMapIntensity: .95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 })),
    cast: grain(patch(new THREE.MeshStandardMaterial({ color: '#8d8f92', roughness: .50, metalness: .72, envMapIntensity: 1.1 }))),
    foot: patch(new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: .6 })),
    messing: patch(new THREE.MeshStandardMaterial({ color: '#e0bf79', roughness: .30, metalness: 1, envMapIntensity: 1.1 })), // die Klemmschrauben der Funktionswand
    glass: patch(new THREE.MeshStandardMaterial({ roughness: .07, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.3, side: THREE.DoubleSide }), true),
  };
  /** Fronten tragen denselben Lack, kennen aber ihren Griff und ihre Fuge */
  const sheet = Object.fromEntries(FRONTS.map(n => { const m = patch(M.paint.clone(), false, false, true); m.userData.blech = blech(geo, n); return [n, m]; })), wearing = n => sheet[n] || M[mat(n)];
  const furniture = new THREE.Group(), flips = [furniture]; scene.add(furniture); // flips: was sich im Boden spiegelt
  /** Jedes Teil, entlang seiner Bewegung gestreckt; die Farbe ist die Verwischung in Bildkoordinaten */
  /** Eine Quelle (der Kern oder von Hand gestellte Teile) als Instanzen: gemeinsame Formen, eigene Puffer. trail: mit Geschwindigkeit je Teil, damit die Strahlen und die Kantenglättung mitwandern, skip: Teile, die man nicht sieht */
  function kit(src, parent, { trail = false, skip = [] } = {}) {
    const list = src.meshes.map(({ name, matrix, color, ext, vel }) => {
      const g = new THREE.BufferGeometry(); const s = geo[name]; for (const a of ['position','normal','uv']) g.setAttribute(a, s.attributes[a]); g.setIndex(s.index);
      const e = new THREE.InstancedBufferAttribute(ext, 4); e.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aExt', e);
      const m = new THREE.InstancedMesh(g, wearing(name), 0); m.instanceMatrix = new THREE.InstancedBufferAttribute(matrix, 16); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (mat(name) === 'paint' || mat(name) === 'glass') { m.instanceColor = new THREE.InstancedBufferAttribute(color, 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      m.frustumCulled = false; m.castShadow = mat(name) !== 'glass' && !SMALL.has(name); m.userData.small = SMALL.has(name); m.userData.name = name; m.userData.skip = skip.includes(name); m.receiveShadow = true; if (mat(name) === 'glass') m.renderOrder = 5;
      m.count = 0; parent.add(m); if (!trail) return m;
      const v = new THREE.InstancedBufferAttribute(vel, 3); v.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aVel', v);
      return m;
    });
    return { g: parent, list, sync() { for (let k = 0; k < list.length; k++) {
      const m = list[k], n = m.userData.skip ? 0 : src.count[k]; m.count = n; m.visible = n > 0; if (!n) continue;
      for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aExt, m.geometry.attributes.aVel]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    } } };
  }
  const own = kit(engine, furniture, { trail: true }), inst = own.list;
  /** Einzelmodule fürs Karussell schreiben in dieselben Puffer wie das Möbel. Danach stehen dort fremde Teile, bis das Möbel neu gezeichnet ist. */
  let stale = false; const thumb = (...a) => { stale = true; return engine.x.thumb(...a); };
  /** Der Startpunkt eines neuen Modules bleibt im Bild stehen, auch wenn die Kamera beim Anbauen schwenkt oder zurückfährt. Einmal je Bild, nach der Kamera */
  const camWas = new THREE.Matrix4(), camBy = new THREE.Matrix4(), cp = new THREE.Vector3(), cq = new THREE.Quaternion(), cs = new THREE.Vector3();
  function carry(on) {
    dawn.value.z = on ? .65 : 0; if (on) { camBy.copy(camWas).invert().premultiply(cam.matrixWorld).decompose(cp, cq, cs); engine.io.set([cp.x, cp.y, cp.z, cq.x, cq.y, cq.z, cq.w]); if (engine.x.carry()) stale = true; } camWas.copy(cam.matrixWorld);
  }
  /** Ein Modul hebt ab. from: so weit reicht es von der Kamera aus, b: Umriss des Möbels */
  function rise(from, b) { let n = 99; for (let i = 0; i < 8; i++) n = Math.min(n, -cp.set(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]).applyMatrix4(cam.matrixWorldInverse).z); const free = from > 0 && n > from + .2; dawn.value.x = free ? from : 0; dawn.value.y = free ? Math.max(from + .2, from + (n - from) * .7) : .001; }
  function sync() { if (stale) { stale = false; engine.x.update(0, 0); } own.sync(); }
  /** Karussell-Modul: alle Teile zu wenigen Meshes verschmolzen */
  const cache = new Map();
  function moduleGeometry(type, wide, m) {
    const id = [type, wide, m].join(); if (cache.has(id)) return cache.get(id); // wide: 1 = 80er, dazu 2 = Eckstück (mit 8 für eine Außenecke, mit 16 ohne Eckfeld) oder 4 = nur 20 cm hoch
    const X = new THREE.Matrix4(), grab = which => { const n = thumb(type, wide, 0, m, which, 0), by = {};
    engine.meshes.forEach(({ name, k, matrix, color, ext }) => { for (let i = 0; i < engine.count[k]; i++) {
      const g = new THREE.BufferGeometry(), s = geo[name], n = s.attributes.position.count; for (const a of ['position','normal','uv']) g.setAttribute(a, s.attributes[a].clone()); g.setIndex(s.index.clone());
      g.applyMatrix4(X.fromArray(matrix, i * 16)); const e = new Float32Array(n * 4); for (let j = 0; j < n; j++) e.set(ext.subarray(i * 4, i * 4 + 4), j * 4); g.setAttribute('aExt', new THREE.BufferAttribute(e, 4));
      const key = mat(name); (by[key] ??= []).push(g); if (key === 'glass') by.tint = [...color.subarray(i * 3, i * 3 + 3)];
    } });
    const out = { n, tint: by.tint, parts: klein.note(engine.meshes, engine.count, q => !SMALL.has(q) && mat(q) !== 'glass') }; for (const k of Object.keys(M)) if (by[k]) out[k] = mergeGeometries(by[k]); return out; };
    const body = grab(1); body.fronts = Array.from({ length: body.n }, (_, i) => { const f = grab(2 + i), at = frontMatrix(type, wide, m, i, 0).clone().invert(); f.poses = Array.from({ length: 10 }, (_, k) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(); frontMatrix(type, wide, m, i, k / 9).clone().multiply(at).decompose(p, q, new THREE.Vector3()); return { p, q }; }); return f; }); cache.set(id, body); return body;
  }

  /** Ein einzelner Fuß fürs Karussell, FOOT-fach vergrößert, mit dem Ende des Leiterrohrs darüber, damit man sieht, wo er sitzt */
  function footGeometry(kind) {
    const id = 'f' + kind; if (cache.has(id)) return cache.get(id); const end = Y0 - .0316 + LIFT[kind], high = end + .045, by = {}; // Unterkante des Rohrs, Höhe des Bilds
    const add = (key, s, y = 0) => { const g = new THREE.BufferGeometry(), n = s.attributes.position.count, e = new Float32Array(n * 4); for (let i = 3; i < e.length; i += 4) e[i] = 1; for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, s.attributes[a].clone()); g.setIndex(s.index.clone()); g.setAttribute('aExt', new THREE.BufferAttribute(e, 4)); g.translate(0, y - high / 2, 0).scale(FOOT, FOOT, FOOT); (by[key] ??= []).push(g); };
    if (kind) for (const n of kind === 1 ? ['teller_c', 'teller_b'] : ['rolle_c', 'rolle_b', 'bremse_b']) add(mat(n), geo[n]); else add('foot', geo.foot, Y0);
    add('steel', new THREE.CylinderGeometry(.0095, .0095, .045, 40, 1, true), end + .0225); add('steel', new THREE.RingGeometry(.0080, .0095, 40).rotateX(-Math.PI / 2), high); add('foot', new THREE.CircleGeometry(.0081, 40).rotateX(-Math.PI / 2), high - .0004);
    const out = { n: 0, fronts: [], mid: high / 2 }; for (const k of Object.keys(by)) out[k] = mergeGeometries(by[k]); cache.set(id, out); return out;
  }

  /** Ein Farbmuster für den Material-Ring: die linke Leiter eines 40er Fachs mit ihrer Seitenwand, freigestellt und mit der Außenseite nach vorn gedreht. m: 0 Lack, 1 bis 3 Glas */
  const LONE = new Set(['base', 'seg40', 'cap', 'plug', 'head', 'foot', 'side', 'gside', 'clipG']);
  function sampleGeometry(m) {
    const id = 's' + m; if (cache.has(id)) return cache.get(id); const X = new THREE.Matrix4(), by = {}; let tint = null; thumb(4, 0, 0, m, 1, 0);
    engine.meshes.forEach(({ name, k, matrix, color, ext }) => { if (LONE.has(name)) for (let i = 0; i < engine.count[k]; i++) { if (matrix[i * 16 + 12] > -.1) continue; // nur die linke Leiter
      const g = new THREE.BufferGeometry(), s = geo[name], n = s.attributes.position.count, e = new Float32Array(n * 4); for (let j = 3; j < e.length; j += 4) e[j] = ext[i * 4 + 3]; for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, s.attributes[a].clone()); g.setIndex(s.index.clone());
      g.applyMatrix4(X.fromArray(matrix, i * 16)).translate(.19, 0, 0).rotateY(Math.PI / 2); g.setAttribute('aExt', new THREE.BufferAttribute(e, 4)); const key = mat(name); (by[key] ??= []).push(g); if (key === 'glass') tint = [...color.subarray(i * 3, i * 3 + 3)];
    } });
    const out = { n: 0, fronts: [], tint }; for (const k of Object.keys(M)) if (by[k]) out[k] = mergeGeometries(by[k]); cache.set(id, out); return out;
  }

  /** Dasselbe Modul für das Hologramm: alle Flächen in einem Stück, Drahtkanten der großen Teile, n Punkte auf der Oberfläche */
  const WIRE = { tube80: 1, tube80d: 1, tube40: 1, seg40: .55, shelf80: .30, shelf40: .30, back80: .12, back40: .12, side: .30, front: .85, fhalf: .85, door: .85, gshelf80: .30, gshelf40: .30, gback80: .12, gback40: .12, gside: .30, hfront: 1, hhalf: 1, hdoor: 1 }, BOX = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  function holoGeometry(type, wide, m, n) {
    const id = 'h' + [type, wide, m].join(); if (cache.has(id)) return cache.get(id); thumb(type, wide, 0, m, 0, 0);
    const X = new THREE.Matrix4(), list = [], big = [], A = [], B = [], s = [], q = Array.from({ length: 8 }, () => new THREE.Vector3());
    engine.meshes.forEach(({ name, k, matrix }) => { const t = geo[name]; for (let i = 0; i < engine.count[k]; i++) { X.fromArray(matrix, i * 16); const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal']) g.setAttribute(a, t.attributes[a].clone()); g.setIndex(t.index.clone()); g.applyMatrix4(X); list.push(g); big.push(mat(name) === 'chrome' ? 3 : 1);
      const w = WIRE[name]; if (!w) continue; if (!t.boundingBox) t.computeBoundingBox(); const { min, max } = t.boundingBox; q.forEach((v, j) => v.set(j & 1 ? max.x : min.x, j & 2 ? max.y : min.y, j & 4 ? max.z : min.z).applyMatrix4(X)); for (const [a, b] of BOX) if (q[a].distanceTo(q[b]) > .02) { const [u, v] = q[a].y > q[b].y + .01 ? [b, a] : [a, b]; A.push(...q[u].toArray()); B.push(...q[v].toArray()); s.push(Math.random(), w); } } });
    const area = [], P = [], U = new THREE.Vector3(), V = new THREE.Vector3(), O = new THREE.Vector3(); let sum = 0; list.forEach((g, j) => { const a = g.attributes.position.array, x = g.index.array; for (let i = 0; i < x.length; i += 3) { O.fromArray(a, x[i] * 3); U.fromArray(a, x[i + 1] * 3).sub(O); V.fromArray(a, x[i + 2] * 3).sub(O); sum += U.cross(V).length() * big[j]; area.push(sum); P.push(j, i); } });
    const pts = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const t = (i + Math.random()) / n * sum; let lo = 0, hi = area.length - 1; while (lo < hi) { const c = lo + hi >> 1; area[c] < t ? lo = c + 1 : hi = c; } const g = list[P[lo * 2]], a = g.attributes.position.array, x = g.index.array, k = P[lo * 2 + 1]; let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } for (let c = 0; c < 3; c++) pts[i * 3 + c] = a[x[k] * 3 + c] * (1 - u - v) + a[x[k + 1] * 3 + c] * u + a[x[k + 2] * 3 + c] * v; }
    for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; for (let c = 0; c < 3; c++) [pts[i * 3 + c], pts[j * 3 + c]] = [pts[j * 3 + c], pts[i * 3 + c]]; } // gemischt, damit die Punkte beim Blättern quer durchs Modul fließen
    const at = (a, k) => new THREE.InstancedBufferAttribute(new Float32Array(a), k), out = { body: mergeGeometries(list), points: pts, A: at(A, 3), B: at(B, 3), s: at(s, 2) }; cache.set(id, out); return out;
  }

  /** Lage einer Front im Karussellmodul, v weit geöffnet */
  const FM = new THREE.Matrix4();
  function frontMatrix(type, wide, m, i, v) { thumb(type, wide, 0, m, 2 + i, v); const q = engine.meshes.find(e => engine.count[e.k]); return FM.fromArray(q.matrix, 0); }

  // ---------- Licht ----------
  softShadows(!!tier); const key = new THREE.SpotLight('#fffaf2', 60, 0, .62, .8, 1.6); key.castShadow = true; key.shadow.mapSize.setScalar(tier ? 2048 : 1024); key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 5;
  key.shadow.camera.near = 1; key.shadow.camera.far = 14; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#bcd0ff', 1.1); scene.add(rim, rim.target);
  const lampL = new THREE.SpotLight('#ffb766', 0, 7, 1.18, .55, 1.6); scene.add(lampL, lampL.target); // Kegel unter dem Schirm, ohne Schatten
  const ck = new THREE.DirectionalLight('#fff6e6', 2.1); ck.position.set(-2, 4, 5); carScene.add(ck);

  /** Schein auf der Rückwand des Fotostudios. u: Bildpunkt, w: Unschärfe */
  const GLOW = 'vec3 glow(vec2 u,vec2 c,float hz,float asp,float w){ vec2 e=vec2((u.x-c.x)*max(asp,.62)/.58,(u.y-hz-.17)/.45); float q=dot(e,e)/w; return (vec3(.088,.092,.099)*exp(-q)+vec3(.0056,.0064,.0078)*exp(-q*.22)*clamp(1.-.45*e.x,.15,1.7)+vec3(.0036,.0040,.0047))/mix(1.,w,.5); }\n  /* bei Tag: helle Wand, vom Hauptlicht oben beschienen, zum Boden und zum Rand hin dunkler */\n  vec3 wallD_(vec2 u,vec2 c,float hz,float asp){ vec2 e=vec2((u.x-c.x-.06)*max(asp,.62)/.85,(u.y-hz-.30)/.75); return vec3(.80,.79,.765)*(.60+.40*exp(-dot(e,e)))*mix(.86,1.,smoothstep(-.02,.26,u.y-hz)); }\n';
  // ---------- Spiegelboden mit weichem Kontaktschatten ----------
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...o });
  const mirror = rt(4, 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4, resolveDepthBuffer: false });
  const AREAS = 12, area = { value: Array.from({ length: AREAS }, () => new THREE.Vector4(0, 0, .8, .2)) }, areas = { value: 1 }, mode = { value: 0 }, room = { value: 0 }, bgA = { value: new THREE.Color() }, bgB = { value: new THREE.Color() }, bgT = { value: new THREE.Color() }, res = { value: new THREE.Vector2(1, 1) }, /* so viele Bildpunkte ist das Bild hoch, das gerade entsteht */ tall = { value: 1 };
  const floorU = { tM: { value: mirror.texture }, area, areas, mode, res: { value: new THREE.Vector2(1, 1) } /* doppelt so groß wie das Spiegelbild */, lift: { value: 0 }, glowC: { value: new THREE.Color() }, shot: { value: 0 }, guide: { value: new THREE.Vector4(0, 0, .6, -1) }, mid: { value: new THREE.Vector2() }, solid: { value: 1 }, edge: { value: new THREE.Vector2(-2, -1) }, wl: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 0, 1e3)) }, foot: { value: 0 }, cT: { value: null }, cV: { value: 0 }, foc: { value: 1.87 }, skC: { value: new THREE.Vector2(.5, .6) }, skH: { value: .4 }, skA: { value: 1 } };
  /** Der Scan des Betons kommt nach, wenn die Seite steht. Bis dahin ist der Boden glatt, dann blendet die Zeichnung ein. */
  let paved = 0; const pave = () => { if (floorU.cT.value || paved > performance.now()) return; paved = Infinity; const i = new Image(); i.crossOrigin = 'anonymous'; i.src = (globalThis.ZIMMER || {})['studio-boden.webp'] || (globalThis.ZIMMER_BASE || 'zimmer/') + 'studio-boden.webp'; i.decode().then(() => { const t = new THREE.Texture(i); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = tier ? 8 : 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; floorU.cT.value = t; floorU.cV.value = .001; }).catch(() => { paved = performance.now() + 4000; }); }; // schon entpackt auf die Grafikkarte, sonst ruckt es. Klappt es nicht, kommt nach vier Sekunden der nächste Versuch
  const WD = 'uniform vec3 wl[3]; float wallD(vec2 p){ return min(min(wl[0].z-dot(wl[0].xy,p),wl[1].z-dot(wl[1].xy,p)),wl[2].z-dot(wl[2].xy,p)); }\n';
  /** Am Handy rechnet der Boden das Licht der Leuchten nur an den Ecken eines Netzes, das in der Mitte fein und außen grob ist */
  const net = new THREE.PlaneGeometry(40, 40, ...(tier ? [1, 1] : [72, 72])).rotateX(-Math.PI / 2); if (!tier) { const a = net.attributes.position; for (let i = 0; i < a.count; i++) for (const k of [0, 2]) { const q = a.array[i * 3 + k] / 20; a.array[i * 3 + k] = q * (.18 + .82 * q * q) * 20; } }
  const floor = new THREE.Mesh(net, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: floorU, defines: tier ? {} : { LEICHT: 1 }, vertexShader: PANELS + 'varying vec3 w,vE; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; vE=vec3(0.);\n#ifdef LEICHT\n vE=panelE(w,vec3(0.,1.,0.));\n#endif\n gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: WD + GLOW + RAY_AT + PANELS + RASTER_AT + `uniform sampler2D cT; uniform vec2 skC; uniform float foc,skH,skA,cV; uniform sampler2D tM; uniform vec4 area[${AREAS}]; uniform int areas; uniform float mode,lift,shot,solid,foot; uniform vec2 res,mid,edge; uniform vec3 glowC; uniform vec4 guide; varying vec3 w,vE;
      float sq(float x){ return x*x; } float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float bx(vec4 b){ vec2 q=abs(w.xz-b.xy)-b.zw; return length(max(q,0.))+min(max(q.x,q.y),0.); }
      void main(){ vec2 uv=gl_FragCoord.xy/res; float d=1e3; for(int i=0;i<${AREAS};i++){ if(i>=areas) break; d=min(d,bx(area[i])); }
        float near=smoothstep(1.5,0.,d), rough=mix(.0022,.011,smoothstep(0.,.9,d))*(1.+shot*1.6); vec3 c=vec3(0.); float a0=hash(gl_FragCoord.xy)*6.28, lod=log2(max(rough*res.x*.3,1.)); bool all_=max(rayK,rK)>.999&&shot<.5; // all_: nur das Fotostudio ist zu sehen. Erst scharf am Fuß, dann immer weicher
        if(!all_) for(int i=0;i<10;i++){ float f=float(i)+.5, r=sqrt(f/10.), a=f*2.4+a0; c+=textureLod(tM,uv+vec2(cos(a),sin(a)*1.6)*r*rough,lod+r*.7).rgb; } c/=10.;
        vec4 studio=vec4(0.); float ky=0.; if(max(rayK,rK)>0.&&shot<.5){ // Fotostudio: versiegelter Beton aus einem Scan. Er spiegelt matt, je weiter das Möbel weg ist, desto weicher
          vec3 vv=cameraPosition-w; float far=length(vv); vv/=far; vec2 p=w.xz*.42, p2=mat2(.8,.6,-.6,.8)*w.xz*.11+.37; float t1=texture2D(cT,p).g-.5, t2=texture2D(cT,p2).g-.5, t3=texture2D(cT,w.zx*1.9+.13).g-.5, t=(t1*.46+t2*.60+t3*.20)*cV, dx=0., dy=0., rk=clamp(.28-t*.42,.16,.42);
#ifndef LEICHT
          dx=(texture2D(cT,p+vec2(.0016,0.)).g-.5-t1)*cV; dy=(texture2D(cT,p+vec2(0.,.0016)).g-.5-t1)*cV;
#endif
          vec3 a,b,n=normalize(vec3(-dx*.05,1.,-dy*.05)); const vec3 l=vec3(.3,.55,.15); float k=rayK>0.?rayAt(vec3(0.,1.,0.),1./gl_FragCoord.w,a,b)*smoothstep(1.6,1.,d)/rayK:0.; vec3 open=
#ifdef LEICHT
          vE
#else
          panelE(w,n)
#endif
          +tent[2]*.8, keep=vec3(1.); if(rayK>0.) keep=mix(vec3(1.),clamp(a/max(b,vec3(1e-3)),0.,1.4),k); if(rK>0.) keep=mix(rasterAt(w.xz)*mix(1.,.40,smoothstep(.03,-.12,d)*(1.-lift)),keep,rayK); /* die Karte ist gröber als der Spalt unter dem Möbel */
          float way=max(d,0.)+.03, r=min(way*rk*rk*1.7/(far+way)*foc,.12); vec4 m=vec4(0.); float lod2=log2(max(r*res.y*.5*.26*(14./TAPS),1.)); vec2 wide=vec2(clamp(vv.y*1.15,.22,1.)*res.y/res.x,mix(2.1,1.,vv.y))*r; if(d<4.2) for(int i=0;i<int(TAPS);i++){ float f=(float(i)+a0/6.28)*2./TAPS-1., y=(f<0.?-1.:1.)*(1.-sqrt(1.-abs(f))), x=(fract(float(i)*.618034+a0*1.7)*2.-1.)*(1.-abs(y)); m+=textureLod(tM,uv+n.xz*.10+vec2(x,y)*wide,lod2); } m/=TAPS; // je flacher der Blick, desto länger zieht sich das Spiegelbild nach unten
          float gl=exp(-max(d,0.)*2.4), F=.045+(.80-rk-.045)*pow(1.-clamp(vv.y,0.,1.),5.); vec3 rx=viewMatrix[0].x*vec3(0.,0.,-1.)+viewMatrix[2].x*vec3(1.,0.,0.); float back=dot(w.xz-area[0].xy,rx.xz)-area[0].w-1.9; /* so weit hinter dem Möbel steht die Rückwand, immer quer zum Blick */ vec3 col=beton*mix(vec3(.95,.985,1.04)*max(.92+t*1.05,.25),vec3(1.,.985,.96)*(.64+t*.40),mode)*open*mix(keep,keep*sqrt(max(keep,0.)),mode)*mix(1.,mix(.45,.86,mode),smoothstep(-2.,.0,back))+F*clamp(1.+t*.7*(1.-mode),.45,1.5)*(mix(vec3(dot(m.rgb,l)),m.rgb,.80)*1.6*smoothstep(4.2,.4,d)*smoothstep(-.10,.02,d)+mix(glow(vec2(uv.x,2.*skH-uv.y),skC,skH,skA,1.7)*1.4,wallD_(vec2(uv.x,2.*skH-uv.y),skC,skH,skA),mode)*(1.-m.a)+(gl>.01?min(panels(w,reflect(-vv,n),rk*rk*1.8,false),vec3(6.))*dot(keep,l)*.25*gl:vec3(0.))); float out_=exp(-dot(w.xz-area[0].xy,w.xz-area[0].xy)*.014/(1.+area[0].z*area[0].z*.25)); out_*=1.-smoothstep(-.02,.02,back); studio=vec4(col,1.)*out_; ky=max(rayK,rK); if(all_){ gl_FragColor=studio; return; } }
        float V=1.-saturate(normalize(cameraPosition-w).y); float refl=mix(.34,.12,mode)*mix(.55,1.6,V*V)*near;
        float sh=exp(-max(d,0.)*mix(9.,5.5,mode))*mix(.75,.42,mode)*(1.-lift*.8)+smoothstep(.55,0.,d)*.12*(1.-lift*.5);
        if(rK>0.&&shot<.5) sh=mix(sh,clamp(1.-dot(rasterAt(w.xz),vec3(.3,.55,.15)),0.,1.)*mix(.88,.60,mode),rK);
        if(rayK>0.&&shot<.5){ vec3 a,b; const vec3 l=vec3(.3,.55,.15); float k=rayAt(vec3(0.,1.,0.),1./gl_FragCoord.w,a,b)*smoothstep(1.6,1.,d); sh=mix(sh,clamp(1.-dot(a,l)/max(dot(b,l),1e-3),0.,1.)*mix(.88,.60,mode),k); }
        // verfolgter Schatten: Licht mit Möbel im Verhältnis zu Licht ohne
        if(shot>.5){ // auf dem Foto: Kontaktschatten, ein Hauch Spiegelung, beim Schieben Raster und Ring
          vec2 p=w.xz-mid; float r=length(p); sh=mix(exp(-max(d,0.)*9.)*.36+smoothstep(.5,0.,d)*.12,.9,smoothstep(.02,-.09,d))*(1.-lift*.8)*solid; vec3 o=c*mix(.05,.34,V*V*V*V)*near*smoothstep(-.10,.0,d); vec2 g=p/.25, fg=fwidth(g), a=abs(fract(g-.5)-.5)/fg; float lines=(1.-min(min(a.x,a.y),1.))*(1.-smoothstep(.18,.6,max(fg.x,fg.y)));
          float fade=exp(-r*r*.42)*smoothstep(-.02,.05,d), wave=exp(-sq((r-guide.w)/.16))*smoothstep(3.6,1.2,r); float ga=lines*(guide.x*fade*.55+wave*.9), ring=(1.-min(abs(r-guide.z)/fwidth(r)/1.4,1.))*guide.y; ga=max(ga,ring*.95);
          float wd=wallD(w.xz), fw=fwidth(wd)+1e-5, in1=smoothstep(0.,fw*1.5,wd), line=(1.-smoothstep(.8,2.2,wd/fw))*foot*exp(-r*r*.10); // an der Wand ist der Boden zu Ende
          ga=max(ga,line)*smoothstep(edge.x,edge.y,gl_FragCoord.y); vec3 k=mix(vec3(1.),vec3(1.,.72,.12),max(max(ring,wave),line)); gl_FragColor=vec4(o*(1.-ga)+k*ga,clamp(sh+(1.-sh)*ga,0.,1.))*in1; return; }
        sh*=solid; vec2 gl=w.xz-area[0].xy; gl.x=max(0.,abs(gl.x)-max(0.,area[0].z-1.6)); vec3 pool=glowC*exp(-dot(gl,gl)*.34);
        gl_FragColor=mix(vec4(c*refl+pool*(1.-sh), clamp(sh,0.,.92)),studio,ky); }`.replaceAll('TAPS', tier ? '14.' : '8.').replaceAll('saturate(', 'clamp1(').replace('float hash', 'float clamp1(float x){return clamp(x,0.,1.);} float hash') }));
  floor.renderOrder = -5; scene.add(floor);
  // ---------- Schatten im Foto ----------
  const cast = { bx: { value: Array.from({ length: CASTS }, () => new THREE.Vector4()) }, by: { value: new Array(CASTS).fill(0) }, sun: { value: new THREE.Vector3(-.4, .75, .5) }, wide: { value: .2 }, dark: { value: 0 } };
  const castM = (u, frag) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...cast, ...u }, vertexShader: 'varying vec3 wP; void main(){ wP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(wP,1.); }', fragmentShader: CAST + frag });
  // Boden: Ohne erkannte Wand steht hinter dem Möbel meist trotzdem eine, dort läuft der Schatten aus
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), castM({ area, areas, wl: floorU.wl }, WD + `uniform vec4 area[${AREAS}]; uniform int areas; float bd(vec4 b){ vec2 q=abs(wP.xz-b.xy)-b.zw; return length(max(q,0.)); }
    void main(){ float d=1e3; for(int i=0;i<${AREAS};i++){ if(i>=areas) break; d=min(d,bd(area[i])); } float k=(wl[0].z>900.?smoothstep(-.34,-.18,wP.z):1.)*smoothstep(0.,.01,wallD(wP.xz))*exp(-d*1.5); if(k<.004) discard; gl_FragColor=vec4(0.,0.,0.,dark*k*shadow(wP)); }`)); shade.renderOrder = -6; shade.visible = false; scene.add(shade);
  // Wände: dazu nimmt der Korpus der Wand ringsum Licht weg, je näher er steht, desto mehr
  const RECTS = 8, wallG = new THREE.Group(); wallG.visible = false; scene.add(wallG);
  const wallS = [0, 1, 2].map(() => { const u = { rc: { value: Array.from({ length: RECTS }, () => new THREE.Vector4(0, 0, 0, 9)) }, tg: { value: new THREE.Vector2(1, 0) }, ao: { value: 0 }, end: { value: new THREE.Vector3() } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), castM(u, `uniform vec4 rc[${RECTS}]; uniform vec2 tg; uniform float ao; uniform vec3 end; float sn(float e,float z,float o){ return e/sqrt(e*e+z*z+o*o); }
      void main(){ float q=dot(wP.xz,tg), occ=0.; for(int i=0;i<${RECTS};i++){ vec4 r=rc[i]; if(r.w>8.) continue; float e0=r.x-q, e1=r.y-q, h=r.z-wP.y, f=r.w+.38, ox=max(max(e0,-e1),0.), oy=max(-h,0.), U=.5*(sn(e1,e1<0.?f:r.w,oy)-sn(e0,e0>0.?f:r.w,oy)), V=.5+.5*sn(h,h<0.?f:r.w,ox); occ=max(occ,U*V); }
        gl_FragColor=vec4(0.,0.,0.,(1.-(1.-dark*shadow(wP)*exp(-max(rc[0].w-.02,0.)*1.2))*(1.-min(occ,.5)*ao))*smoothstep(end.z,end.z-.7,abs(q-end.x))*smoothstep(end.y,end.y-.7,wP.y)); }`)); m.renderOrder = -6; m.frustumCulled = false; m.userData = { u, now: [] }; wallG.add(m); return m; });
  function setSolids(list) {
    solids = list; const out = boxes(list);
    cast.bx.value.forEach((v, i) => { const b = out[i]; if (b) v.set(b[0], b[1], b[2], b[3]); cast.by.value[i] = b ? b[4] : 0; });
    const tone = b => { const c = [0, 0, 0]; let n = 0; for (const q of list) if (q[5] && q[0] > b[0] - .02 && q[1] < b[1] + .02 && q[2] > b[2] - .02 && q[3] < b[3] + .02) { q[5].forEach((v, i) => { c[i] += v; }); n++; } return c.map(v => v / Math.max(1, n)); }; rooms.solids(out.slice(0, CASTS).map(b => [...b, tone(b)]), list);
  }
  let solids = []; // Umrisse der Spalten: [x0, x1, z0, z1, Höhe]
  /** Wände des Fotos im Maß des Möbels: Boden dort enden lassen, Schatten auf die Wand legen */
  function setWalls(list, hx, hz, k, dt) {
    wallS.forEach((m, i) => { const p = list[i], on = p && p[2] < 900, w = floorU.wl.value[i]; if (!on) { w.set(0, 0, 1e3); m.visible = false; return; } const [nx, nz, c] = p; w.set(nx, nz, c); const tx = -nz, tz = nx, { u, now } = m.userData; u.tg.value.set(tx, tz);
      const cols = solids.map(([x0, x1, z0, z1, y]) => { let s0 = 1e9, s1 = -1e9, g = 1e9; for (const x of [x0, x1]) for (const z of [z0, z1]) { const s = x * tx + z * tz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); g = Math.min(g, c - nx * x - nz * z); } return [s0, s1, y, Math.max(.004, g)]; }).sort((a, b) => a[0] - b[0]);
      // gleich nahe Spalten zu Flächen verbinden: je Höhe ein durchgehendes Rechteck über alle, die mindestens so hoch sind
      const rects = []; for (const g of [...new Set(cols.map(q => Math.round(q[3] * 20)))].sort((a, b) => a - b)) { const row = cols.filter(q => Math.round(q[3] * 20) === g); for (const y of [...new Set(row.map(q => q[2]))]) { let r = null; for (const q of row) if (q[2] >= y - .001) { if (r && q[0] < r[1] + .02) r[1] = Math.max(r[1], q[1]); else rects.push(r = [q[0], q[1], y, q[3]]); } } }
      const near = Math.min(...cols.map(q => q[3])); m.visible = near < 1.3 && rects.length > 0; if (!m.visible) { now.length = 0; return; } let a = 1e9, b = -1e9, top = 0; const first = !now.length;
      for (let j = 0; j < RECTS; j++) { const t = rects[j], o = now[j] ||= t ? [t[0], t[1], first ? t[2] : 0] : [0, 0, 0], q = u.rc.value[j]; if (t) { for (let n = 0; n < 3; n++) o[n] = damp(o[n], t[n], 9 * k, dt); a = Math.min(a, t[0], o[0]); b = Math.max(b, t[1], o[1]); top = Math.max(top, t[2]); } else { const h = (o[0] + o[1]) / 2; o[0] = damp(o[0], h, 14 * k, dt); o[1] = damp(o[1], h, 14 * k, dt); } q.set(o[0], o[1], o[2], t ? t[3] : 9); }
      const s = (a + b) / 2, W = b - a + 2.6; m.position.set(nx * c + tx * s, 0, nz * c + tz * s); m.rotation.y = Math.atan2(-nx, -nz); m.scale.set(W, top + 1.2, 1); u.end.value.set(s, top + 1.2, W / 2); });
  }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: bgA, b: bgB, c: floorU.skC, hz: floorU.skH, day: mode, asp: floorU.skA, tint: bgT, film: { value: 0 } }, vertexShader: FSQ,
    fragmentShader: GLOW + 'uniform vec3 a,b,tint; uniform vec2 c; uniform float asp,hz,day,film; varying vec2 vUv; void main(){ vec2 S=vec2(max(asp,.62),1.), d=(vUv-c)*S*vec2(1.,1.25); vec3 k=mix(b,a,smoothstep(.80,.0,length(d)));\n      vec2 o=vec2(.02,1.12), r=normalize((c-o)*S), q=(vUv-o)*S; float al=dot(q,r), sd=length(q-r*al)/(.03+al*.30); k+=tint*exp(-sd*sd*1.7)*smoothstep(1.25,.15,al)*(1.-day); k*=mix(mix(.34,1.,smoothstep(-.05,.10,vUv.y-hz)),1.,day);\n      k=mix(k,mix(glow(vUv,c,hz,asp,1.)*mix(.88,1.,smoothstep(-.20,.03,vUv.y-hz)),wallD_(vUv,c,hz,asp),day),film); gl_FragColor=vec4(k,1.); }' }));
  sky.frustumCulled = false; const skyScene = new THREE.Scene(); skyScene.add(sky);

  // ---------- Hilfslinien: Vorschau und Auswahl ----------
  const accent = new THREE.Color('#ffcf3f');
  const cage = o => { const g = new THREE.Group(), b = new THREE.BoxGeometry(1, 1, 1); g.add(new THREE.LineSegments(new THREE.EdgesGeometry(b), new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: o })), new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: o * .10, depthWrite: false }))); g.visible = false; g.renderOrder = 9; scene.add(g); return g; };
  const ghost = cage(.9), select = cage(.95); select.children[1].material.opacity = .02;

  /** Alle freien Landeplätze zeigen, solange ein Modul am Finger hängt */
  const pads = Array.from({ length: 26 }, () => cage(.34)); pads.forEach(p => { p.children[1].material.opacity = .035; });
  const zones = l => pads.forEach((p, i) => { const b = l[i]; p.visible = !!b; if (b) { p.position.set(b.x, b.y, b.z); p.rotation.y = b.turn & 1 ? -Math.PI / 2 : 0; p.scale.set(b.w - .02, b.h - .02, .36); } });

  // ---------- Funken ----------
  const SN = 420, sp = new Float32Array(SN * 3), sv = new Float32Array(SN * 3), sl = new Float32Array(SN), sg = new THREE.BufferGeometry(); let si = 0;
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('life', new THREE.BufferAttribute(sl, 1));
  const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: 'attribute float life; varying float l; uniform float px; void main(){ l=life; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=px*(.5+life)*4.287*projectionMatrix[1][1]/-p.z; }',
    fragmentShader: 'varying float l; void main(){ if(l<=0.) discard; float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),3.)*l; gl_FragColor=vec4(vec3(1.,.78,.32)*a*3.5,a); }' })); sparks.frustumCulled = false; sparks.renderOrder = 8; scene.add(sparks);
  const DN = 110, dp = new Float32Array(DN * 3), dg = new THREE.BufferGeometry(); for (let i = 0; i < DN; i++) dp.set([(Math.random() - .5) * 4.6, Math.random() * 2.4, (Math.random() - .5) * 3.4], i * 3); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: sparks.material.uniforms.px, time: { value: 0 }, col: bgT }, vertexShader: `float sq(float x){ return x*x; } uniform float px,time; varying float f; void main(){ float s=fract(position.x*7.3+position.z*3.1)*6.28; vec3 q=position; q.y=mod(q.y+time*(.010+.014*fract(s)),2.4); q.x+=sin(time*.13+s)*.16; q.z+=cos(time*.11+s*2.)*.16;
      vec4 p=modelViewMatrix*vec4(q,1.); float dz=-p.z; f=(.35+.65*fract(s*1.7))*(.6+.4*sin(time*.7+s*3.))*smoothstep(.0,.25,q.y)*smoothstep(2.4,1.9,q.y)*smoothstep(.4,1.4,dz)*exp(-sq(q.x*.42+(q.y-1.)*.35)); gl_Position=projectionMatrix*p; gl_PointSize=min(px*(5.+7.*fract(s*3.1))*.268*projectionMatrix[1][1]/max(dz,.3),px*9.); }`,
    fragmentShader: 'uniform vec3 col; varying float f; void main(){ float a=smoothstep(1.,.1,length(gl_PointCoord-.5)*2.); gl_FragColor=vec4((vec3(.5,.46,.38)+col*4.)*a*f*.42,0.); }' })); dust.frustumCulled = false; dust.renderOrder = 7; scene.add(dust);
  function spark(x, y, z, n, f) { for (let i = 0; i < n; i++) { const j = si++ % SN, a = Math.random() * 6.28, u = Math.random() * 2 - 1, s = f * (.25 + Math.random()); sp.set([x, y, z], j * 3); sv.set([Math.cos(a) * s * (1 - u * u), u * s + .25, Math.sin(a) * s * .6 + .15], j * 3); sl[j] = .7 + Math.random() * .4; } }
  function stepSparks(dt) { let any = false; for (let j = 0; j < SN; j++) if (sl[j] > 0) { any = true; sl[j] -= dt * 1.9; for (let k = 0; k < 3; k++) { sp[j * 3 + k] += sv[j * 3 + k] * dt; sv[j * 3 + k] *= 1 - 2.2 * dt; } sv[j * 3 + 1] -= 1.4 * dt; } sparks.visible = any; if (any) { sg.attributes.position.needsUpdate = sg.attributes.life.needsUpdate = true; } }

  // ---------- Bildkette: Szene, Unschärfe hinten im Karussell, Lichtschein, Ausgabe ----------
  const main = rt(4, 4, { samples: 4, resolveDepthBuffer: false /* die Tiefe liest danach niemand, und sie aufzulösen kostet die Karte jedes Mal einen ganzen Rechengang */ }), soft = rt(4, 4), haze = rt(4, 4, { depthBuffer: false }), bloom = rt(4, 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  /** In main zeichnen, ohne die vier Proben je Bildpunkt gleich zu einem Bild zu verrechnen: three täte das nach jedem Durchgang, gebraucht wird es nur, bevor jemand main.texture liest. Nicht für Szenen mit Schattenkarte */
  const quiet = (o, c) => { main.samples = 0; R.render(o, c); main.samples = 4; };
  /** Möbel, Boden und Hintergrund belegen auf langsameren Karten nur die Ecke unten links von main (low Bildpunkte, feinheit.js). aaP rechnet daraus über mehrere Bilder wieder die volle Auflösung */
  const low = { value: new THREE.Vector2(1, 1) }, part = { value: new THREE.Vector2(1, 1) }; let wide1 = 1, high1 = 1;
  const corner = k => { wide1 = k < 1 ? Math.round(canvas.width * k) : canvas.width; high1 = k < 1 ? Math.round(canvas.height * k) : canvas.height; low.value.set(wide1, high1); part.value.set(wide1 / canvas.width, high1 / canvas.height); main.viewport.set(0, 0, wide1, high1); };
  /** Das Spiegelbild im Boden wird mit gröber: Dort ist ohnehin alles weich */
  let fineWas = 1; const mirrorFit = k => { mirror.setSize(Math.max(2, canvas.width * k >> 1), Math.max(2, canvas.height * k >> 1)); floorU.res.value.set(mirror.width * 2, mirror.height * 2); };
  /** Zeichnen und nur die benutzte Ecke verrechnen */
  const inCorner = (o, c) => { const { width: w, height: h } = main; main.width = wide1; main.height = high1; R.render(o, c); main.width = w; main.height = h; };
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), pass = (u, f, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: FSQ, fragmentShader: 'varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false, ...o })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.u = u; return s; };
  /** Programme vorab und nebeneinander übersetzen lassen und danach behalten. o: Teile oder Durchgänge, c: Kamera, t: Ziel (null ist die Leinwand), from: Szene, aus der Licht und Umgebung kommen.
   *  Ohne das übersetzt die Grafikkarte jedes erst beim ersten Zeichnen, eins nach dem anderen, und so lange steht das Bild. Gibt eine Frage zurück: Sind sie fertig? fine(): Hat die Karte alle angenommen? */
  const kept = new Set(), make = (o, c, t = main, from = null) => { const old = R.getRenderTarget(), l = new Set(); R.setRenderTarget(t); for (const q of [].concat(o)) for (const m of R.compile(q, c, from)) for (const p of R.properties.get(m).programs?.values() || []) l.add(p); R.setRenderTarget(old);
    for (const p of l) if (!kept.has(p)) { kept.add(p); p.usedTimes++; } const f = () => [...l].every(p => p.isReady()); f.fine = () => [...l].every(p => R.getContext().getProgramParameter(p.program, R.getContext().LINK_STATUS)); return f; };
  rooms = createRooms({ R, scene, key, lampL, rim, res, mirror, rt, pass, quadCam, make, geo, tier, plots: { area, areas, mode, lift: floorU.lift, solid: floorU.solid } }); flips.push(rooms.g); Object.assign(floorU, rooms.rays);
  const rays = createRays({ R, scene, inst, furniture, floor, rooms, key, env, rt, pass, quadCam, geo, M, patch, make, main, res, boxes: { area, areas }, tier }); Object.assign(floorU, rays.panels.U); const klein = Object.assign(createKlein({ form: rays.form, panels: rays.panels }), { code: KLEIN(GLANZ) });
  /** Dasselbe Licht ohne Strahlen, für Geräte, denen das Verfolgen zu viel ist: im Voraus gerechnet, sobald jemand ein Modul antippt. spare: zweiter Kern, der das fertige Möbel schon kennt */
  const spare = await createEngine(assets.wasm); palette(spare); const raster = createRaster({ inst, form: rays.form, geo, res, wearing, engine, spare, make, ao, sheen: sheen.value, mark, dawn, grit: GRIT + PEEL, gloss: GLANZ, panels: rays.panels, ...(tier ? { cells: 9e4, sheet: 3e4 } : {}) }); Object.assign(floorU, raster.F); let rasK = 0;
  /** Licht der kleinen Module: Es wird im Hintergrund übersetzt */
  let kleinAsk = null; const warmKlein = () => { const u = klein.uniforms(); kleinAsk = make([M.paint, M.steel].map(m => { const k = patch(m.clone(), false, true); k.defines.KLEIN = 1; k.userData.klein = { ...u, kK: { value: 0 } }; return new THREE.Mesh(inst[0].geometry, k); }), carCam, main, carScene); };
  // Hintere Module im Karussell: erst klein weichzeichnen (softP), dann über das Bild legen (overP, mit verfolgtem Licht gleich in unP)
  const softP = pass({ t: { value: soft.texture }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; void main(){ vec4 c=vec4(0.); for(int i=0;i<16;i++){ float f=float(i)+.5,r=sqrt(f/16.)*3.,a=f*2.4; c+=min(texture2D(t,vUv+vec2(cos(a),sin(a))*r*px),1.6); } gl_FragColor=c/16.; }');
  const overP = pass({ t: { value: haze.texture } }, 'uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,vUv); }', { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  // Tiefenschärfe der Bauansicht: Der Boden vor und hinter dem Möbel wird weich, das Möbel selbst bleibt scharf. Das Ergebnis liegt in deep, daraus glättet aaP die Kanten
  // sharpT: wie unscharf jede Stelle ist. Rund um das Möbel zählt die schärfste Nachbarstelle, sonst liefe seine Farbe in den Hintergrund
  const sharpT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), sharpP = pass({ g: { value: null }, sharp: { value: new THREE.Vector2(1, 9) } }, `uniform sampler2D g; uniform vec2 sharp; void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(g,0)-1; float c=1.; for(int i=0;i<9;i++){ float z=texelFetch(g,clamp(p+ivec2(i%3-1,i/3-1),ivec2(0),m),0).w; if(z>0.) c=min(c,max(max(sharp.x-z,z-sharp.y),0.)/z); } gl_FragColor=vec4(c); }`);
  const dofP = pass({ t: { value: main.texture }, g: { value: sharpT.texture }, amt: { value: 0 }, low, part }, `uniform sampler2D t,g; uniform vec2 low,part; uniform float amt;
    void main(){ float r=texture2D(g,vUv).r*amt; vec3 o=texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb; if(r<.7){ gl_FragColor=vec4(o,1.); return; } vec3 s=min(o,vec3(4.)); float w=1.; const float N=${tier ? '26.' : '14.'};
      for(float i=0.;i<N;i++){ float u=sqrt((i+.5)/N)*r, a=i*2.39996; vec2 p=vUv+vec2(cos(a),sin(a))*u/low; float k=smoothstep(u-1.4,u+.6,texture2D(g,p).r*amt+.4); s+=min(texture2D(t,part.x<1.?min(p,1.-.5/low)*part:p).rgb,vec3(4.))*k; w+=k; } gl_FragColor=vec4(mix(o,s/w,min(1.,(r-.7)*1.6)),1.); }`);
  let deep = null;
  // Kanten: Jedes Bild ist um einen Bruchteil eines Bildpunkts versetzt, das Ergebnis der letzten Bilder wandert mit Kamera und Teilen mit. So werden Chromkanten glatt, und nichts flimmert
  let acc = [rt(4, 4, { depthBuffer: false }), rt(4, 4, { depthBuffer: false })], accOn = false, tickA = 0; const accV = new THREE.Matrix4();
  const flug = createFlug({ R, rt, furniture, inst });
  let litWas = -1; const slip = { value: 0 }, aaP = pass({ t: { value: main.texture }, h: { value: null }, g: { value: null }, m: { value: null }, eC: { value: null }, eB: { value: null }, eX: { value: null }, eY: { value: null }, pV: { value: new THREE.Matrix4() }, on: { value: 0 }, calm: { value: 0 }, cap: { value: 99 }, res, low, part, jit: { value: new THREE.Vector2() }, f: { value: flug.map.texture }, up: { value: 0 } }, `uniform sampler2D f; uniform float up; uniform vec2 low,part,jit; uniform float calm,cap; uniform sampler2D t,h,g,m; uniform vec3 eC,eB,eX,eY; uniform mat4 pV; uniform float on; uniform vec2 res;
    vec3 T(vec3 c){ c=clamp(c,0.,6.); return c/(1.+max(c.r,max(c.g,c.b))); }
    vec4 past(vec2 u){ vec2 p=u*res, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2, a=(c-1.)/res, b=(c+w2/w)/res, d=(c+2.)/res;
      vec4 s=texture2D(h,vec2(b.x,a.y))*w.x*w0.y+texture2D(h,vec2(a.x,b.y))*w0.x*w.y+texture2D(h,b)*w.x*w.y+texture2D(h,vec2(d.x,b.y))*w3.x*w.y+texture2D(h,vec2(b.x,d.y))*w.x*w3.y; return s/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y); }
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy), M=ivec2(low)-1; vec3 c, lo, hi, a, b, soft=vec3(0.); float seen=1., keep=1., air=0.;
      if(up>.5){ vec2 e=.75/low; air=smoothstep(0.,.25,max(max(texture2D(f,vUv+e).r,texture2D(f,vUv-e).r),max(texture2D(f,vUv+vec2(e.x,-e.y)).r,texture2D(f,vUv+vec2(-e.x,e.y)).r))); } // hier fliegt etwas (flug.js)
      if(part.x<1.){ // gröber gezeichnet: Jeder Bildpunkt nimmt, was ihm am nächsten liegt. Je näher, desto mehr zählt es (seen)
        vec2 q=gl_FragCoord.xy*part-jit; ivec2 P=ivec2(floor(q)); vec2 d=q-vec2(P)-.5; float W=0., V=0., wide=mix(.9,1.1*part.x*part.x,air); c=a=b=vec3(0.); lo=vec3(9.); hi=vec3(-9.); keep=.55;
        for(int i=0;i<9;i++){ ivec2 o=ivec2(i%3-1,i/3-1); vec3 s=T(texelFetch(t,clamp(P+o,ivec2(0),M),0).rgb); vec2 e=(vec2(o)-d)/part; float w=exp(-2.29*dot(e,e)); c+=s*w; W+=w; w=exp(-wide*dot(e,e)); soft+=s*w; V+=w; lo=min(lo,s); hi=max(hi,s); a+=s; b+=s*s; } c/=W; soft/=V; d/=part; seen=max(exp(-2.29*dot(d,d)),.04); }
      else { c=T(texelFetch(t,p,0).rgb); lo=c; hi=c; a=c; b=c*c; for(int i=0;i<9;i++){ if(i==4) continue; vec3 q=T(texelFetch(t,clamp(p+ivec2(i%3-1,i/3-1),ivec2(0),M),0).rgb); lo=min(lo,q); hi=max(hi,q); a+=q; b+=q*q; } }
      if(on<.5){ gl_FragColor=vec4(c,1.); return; } ivec2 G=textureSize(g,0), o=ivec2(vUv*vec2(G)), k=o; float z=1e3; for(int i=0;i<9;i++){ ivec2 q=clamp(o+ivec2(i%3-1,i/3-1),ivec2(0),G-1); float w=texelFetch(g,q,0).w; if(w>0.&&w<z){ z=w; k=q; } }
      vec3 v=vec3(0.); if(z<9e2) v=texelFetch(m,k,0).xyz; else z=60.; vec4 q=pV*vec4(eC+(eB+vUv.x*eX+vUv.y*eY)*z-v,1.); vec2 u=q.xy/q.w*.5+.5; float way=length((u-vUv)*res); bool still=way<.03; if(part.x<1.){ float go=max(air,smoothstep(.4,2.5,way)); c=mix(c,soft,go); seen=mix(seen,keep,go); } /* in Bewegung zählen wenige alte Bilder: weicher nehmen und alle Bildpunkte gleich, sonst bekommen helle Rohre Stufen und Punkte */ float fly=0.; if(dot(v,v)>1e-8){ vec4 r=pV*vec4(eC+(eB+vUv.x*eX+vUv.y*eY)*z,1.); fly=mix(.12,1.,smoothstep(.15,1.2,length((r.xy/r.w-q.xy/q.w)*.5*res))); } if(q.w<=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.){ gl_FragColor=vec4(c,1.); return; }
      vec4 H=still?texelFetch(h,p,0):past(u); float n=H.a; vec3 x;
      if(still){ vec3 e=(hi-lo)*.35+.012+calm*.3; x=clamp(H.rgb,lo-e,hi+e); n=min(n,40.+calm*40.); } else { a/=9.; vec3 e=sqrt(max(b/9.-a*a,0.))*1.25+.002; x=clamp(H.rgb,max(lo,a-e),min(hi,a+e)); n=min(n,fly>0.?mix(9.,.5,fly):9.); /* fliegende Teile: Dünne Rohre lösen sich in alten Bildern auf. Schweben sie nur, bleiben sie ruhig */ }
      n=min(mix(n,min(n,.3),air),cap)*keep*(1.-.7*smoothstep(.03,.25,length(x-H.rgb))); gl_FragColor=vec4(mix(x,c,seen/(n+seen)),(n+seen)/keep); }`);
  const unP = pass({ t: { value: null }, s: { value: haze.texture }, car: { value: 0 } }, 'uniform sampler2D t,s; uniform float car; void main(){ vec3 c=max(texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb,0.); if(car>.5){ vec4 k=texture2D(s,vUv); c=c*(1.-k.a)+k.rgb; } gl_FragColor=vec4(c,1.); }'), UN = 'uniform float tmo; vec3 un(vec3 c){ return tmo>.5?c/max(1.-max(c.r,max(c.g,c.b)),.1):c; }\n';
  const uk = { value: new THREE.Vector2(1, 1) }; // Anteil der Leinwand, der benutzt wird: im Shop ein Bild in Kachelgröße
  const brightP = pass({ t: { value: main.texture }, uk, tmo }, UN + 'uniform sampler2D t; uniform vec2 uk; vec3 hot(vec2 u){ vec3 c=min(un(texture2D(t,u*uk).rgb),vec3(6.)); float l=max(c.r,max(c.g,c.b)); return c*smoothstep(.95,2.2,l); } void main(){ vec2 e=vec2(dFdx(vUv.x),dFdy(vUv.y))*.25; /* vier Stellen je Bildpunkt: sonst trifft er dünne Rohre nur hier und da, und es funkelt fleckig */ gl_FragColor=vec4((hot(vUv+e)+hot(vUv-e)+hot(vUv+vec2(e.x,-e.y))+hot(vUv+vec2(-e.x,e.y)))*.25,1.); }');
  const outP = pass({ t: { value: main.texture }, b: { value: bloom.texture }, lm: rooms.U.lm, room, ev: { value: 1 }, day: mode, time: { value: 0 }, amt: { value: .5 }, zoom: { value: 0 }, dip: { value: 1 }, tP: { value: null }, pr: { value: new THREE.Vector4(0, 0, 1, 1) }, shot: { value: 0 }, scan: { value: 2 }, soft: { value: 1 }, px: { value: 1 }, uk, tmo, film: { value: 0 } }, UN + `uniform float film; uniform sampler2D t,b,tP; uniform vec2 uk; uniform sampler2D lm; uniform float day,time,amt,zoom,dip,shot,scan,soft,room,ev; uniform vec4 pr; uniform float px;
    vec3 toLin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
    vec3 toS(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
    vec3 neutral(vec3 c){ float s=.8-.04,d=.05; /* heller Lack bleicht kaum aus, sonst wird Orange zu Lachs (üblich ist .15) */ float x=min(c.r,min(c.g,c.b)); float o=x*.35; c-=min(o,.02); float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float q=1.-s; float n=1.-q*q/(p+q-s); c*=n/p; float g=1.-1./(d*(p-n)+1.); return mix(c,vec3(n),g); }
    /* Kamera der Bauansicht: Gesättigtes Gelb kippt im Halbschatten nicht ins Grüne, Creme bleibt Creme. Danach eine Filmkurve mit tiefem Schwarz und weichem Weiß */
    vec3 kino(vec3 c){ float g=max(min(c.r,c.g)-c.b,0.); c.g-=.32*g*g/max(max(c.r,c.g),1e-4); c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(1.16)); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+(film>0.?0.:time))*43758.5453); } // in der Bauansicht steht das feine Korn still, sonst flimmert es
    void main(){ vec2 d=vUv-.5; vec3 c;
      if(shot>.5){ // Foto unverändert, das Möbel darüber; außerhalb läuft das Foto weich und dunkel weiter
        vec4 F=texture2D(t,vUv); vec3 g=vec3(0.); for(int i=1;i<5;i++) g+=textureLod(b,vUv,float(i)).rgb*(.34-.04*float(i)); vec2 q=(vUv-pr.xy)/pr.zw, e=min(q,1.-q)/fwidth(vUv)*pr.zw; float in_=clamp(e.x+.5,0.,1.)*smoothstep(0.,soft,e.y/px); vec3 P=texture2D(tP,q).rgb;
        if(in_<1.){ vec3 o=vec3(0.); vec2 m=clamp(q,vec2(.03),vec2(.97)); for(int i=0;i<12;i++){ float f=float(i)+.5,r=sqrt(f/12.)*.09,a=f*2.4; o+=textureLod(tP,clamp(m+vec2(cos(a),sin(a))*r,0.,1.),5.).rgb; } o=o/12.*mix(.34,.80,day)+day*.14; P=mix(o,P,in_); }
        float bar=(1.-q.y-scan)/.045, below=smoothstep(0.,.05,min(1.-q.y,1.)-scan); vec3 B=toLin(P); B=mix(B,vec3(dot(B,vec3(.3,.59,.11)))*.30,below*.85); B+=vec3(1.,.74,.22)*exp(-bar*bar)*.55*in_*step(scan,1.3); c=(B*(1.-F.a)+neutral(max(F.rgb+g*amt,0.)))*dip; gl_FragColor=vec4(toS(c)+(h(gl_FragCoord.xy)-.5)*.006,1.); return; }
      vec2 at=vUv; if(room>.5) at+=d*(dot(d,d)-.5)*.02; /* im Zimmer biegt die Linse zum Rand hin ganz leicht */ at*=uk; if(zoom>.003){ vec2 o=d*zoom*.012; c=vec3(un(texture2D(t,at+o).rgb).r,un(texture2D(t,at).rgb).g,un(texture2D(t,at-o).rgb).b); } else c=un(texture2D(t,at).rgb);
      vec3 g=vec3(0.); for(int i=1;i<6;i++) g+=textureLod(b,at,float(i)).rgb*(.34-.04*float(i)); c+=g*amt; c*=dip;
      if(room>.5){ // Weißabgleich wie in einer Kamera: Er richtet sich nach dem Licht auf Wand und Boden. Sonne bleibt warm, Schatten werden neutral
        vec3 m=vec3(1e-4); for(int i=0;i<4;i++){ float f=.375*(float(i)+.5)/4.; m+=textureLod(lm,vec2(.375+f,.22),0.).rgb+.5*textureLod(lm,vec2(f,.22),0.).rgb; } c*=mix(vec3(1.),dot(m,vec3(.2126,.7152,.0722))/m,mix(.42,.80,day))*ev; }
      c*=1.-dot(d,d)*mix(mix(.55,.95,film),.12,day); c=max(c,0.); { float k=film*(1.-day); c=k>.002?mix(neutral(c),kino(c),k):neutral(c); } c=toS(max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.+(room>.5?.02:.10)*day),0.)); if(room>.5) c=mix(c,c*c*(3.-2.*c),.24); /* bei Tag bleicht das helle Licht den Lack aus */ float y=dot(c,vec3(.3,.59,.11)); gl_FragColor=vec4(c+(h(gl_FragCoord.xy)+h(gl_FragCoord.yx+7.3)-1.)*(film>0.&&room<.5?.007+.012*y*(1.-y):.008+.030*room*y*(1.-y)),1.); }`); // Bildrauschen wie auf einem Sensor: in den Mitteltönen am stärksten

  /** Verlauf hinter dem Karussell, damit die Module auch vor einem hellen Foto gut stehen */
  const scrimP = pass({ y: { value: new THREE.Vector3(0, .1, 0) }, c: { value: new THREE.Color() } }, 'uniform vec3 y,c; void main(){ float a=smoothstep(y.y,y.x,vUv.y)*y.z; gl_FragColor=vec4(c*a,a); }', { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });

  // ---------- Größe, Kamera ----------
  let W = 1, H = 1, dpr = 1;
  const view = { yaw: -.47, pitch: .20, zoom: 1, tyaw: -.47, tpitch: .20, tzoom: 1, sweep: 0, gx: 0, gy: 0, swing: 5, fov: 30, near: 1, min: 0, hold: false, flat: 0, cut: null, dist: 4, base: 1, grip: false, tx: 0, ty: .4, tz: 0, cx: 0, cy: 0, first: true };
  const ruhe = createRuhe({ R, outP, pass, quadCam, engine, cam, carCam, carScene });
  let resized = true;
  function resize(w, h, ratio) { if (w === W && h === H && ratio === dpr) return; W = w; H = h; dpr = ratio; resized = true; cam.aspect = carCam.aspect = w / h; }
  /** Erst unmittelbar vor dem Zeichnen: Eine neue Größe leert die Leinwand, sie bliebe sonst bis zum nächsten Bild leer */
  function fit() {
    if (!resized) return; resized = false; const w = W, h = H; R.setPixelRatio(1); R.setSize(Math.round(w * dpr), Math.round(h * dpr), false); const pw = canvas.width, ph = canvas.height;
    main.setSize(pw, ph); mirrorFit(fineWas = 1); bloom.setSize(Math.max(2, pw >> 2), Math.max(2, ph >> 2)); [soft, haze].forEach(t => t.setSize(Math.max(2, Math.round(w / 3)), Math.max(2, Math.round(h / 3))));
    softP.u.px.value.set(3 / w, 3 / h); res.value.set(pw, tall.value = ph); sparks.material.uniforms.px.value = dpr; sky.material.uniforms.asp.value = w / h;
  }
  const v = new THREE.Vector3(), rgt = new THREE.Vector3(), up = new THREE.Vector3(), fw = new THREE.Vector3();
  const axes = (yaw, pitch) => { fw.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); rgt.set(Math.cos(yaw), 0, -Math.sin(yaw)); up.crossVectors(fw, rgt); };
  /** Abstand, aus dem die Hülle b genau in den Anteil hw × hh des Bildes passt */
  function reach(b, P0, P1, hw, hh, need) { const mx = (b[0] + b[3]) / 2, my = (b[1] + b[4]) / 2, mz = (b[2] + b[5]) / 2; for (let i = 0; i < 8; i++) { v.set(b[i & 1 ? 3 : 0] - mx, b[i & 2 ? 4 : 1] - my, b[i & 4 ? 5 : 2] - mz); const z = v.dot(fw); need = Math.max(need, Math.abs(v.dot(rgt)) * P0 / hw + z, Math.abs(v.dot(up)) * P1 / hh + z); } return need; }
  const lens = (c, fov, cx, cy, near = .1, far = 60) => { c.fov = fov; c.near = near; c.far = far; c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -cx; c.projectionMatrix.elements[9] = -cy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); };
  /** Tiefenbereich der Kamera: Ein 18 m breites Möbel steht am Handy über 70 m entfernt, davor ist nichts, was fein aufgelöst sein müsste */
  const depth = (d, b) => { const r = Math.hypot(b[3] - b[0], b[4], b[5] - b[2]) / 2; return [Math.max(.1, (d - r - 8) * .3), Math.max(60, d + r + 30)]; };
  /** Studiolicht nach der Größe des Möbels, vor der Grundreihe */
  function beam(b) {
    const hx = (b[0] + b[3]) / 2, z = b[10] || 0, span = Math.max(b[4], b[3] - b[0], (b[6] || 0) * 1.3); key.position.set(hx - 1.6 - span * .5, 3.2 + b[4] * .8, 3.6 + span * .6 + z); key.target.position.set(hx, b[4] * .42, z); key.target.updateMatrixWorld(); rim.position.set(hx + 4, 3, z - 3); rim.target.position.set(hx, .4, z); rim.target.updateMatrixWorld();
    const kd = key.position.distanceTo(key.target.position); key.angle = Math.min(1.1, Math.atan((span * .75 + .9) / kd)); key.userData.d = kd; studioLight(kd, span);
  }
  const strong = day => { key.intensity = (day ? 19 : 24) * Math.pow(key.userData.d, key.decay) / 7.42; scene.environmentIntensity = 1; rim.intensity = 1.1; key.color.set('#fffaf2'); };
  let plots = [[-.8, .8, -.19, .19]];
  /** Standflächen der Reihen für den Kontaktschatten, die Grundreihe zuerst: Sie wächst weich, die Flügel stehen gleich richtig */
  function stand(list, k, dt) { areas.value = Math.min(AREAS, list.length); list.slice(0, AREAS).forEach(([x0, x1, z0, z1], i) => { const v = area.value[i], x = (x0 + x1) / 2, w = (x1 - x0) / 2, z = (z0 + z1) / 2; v.set(i ? x : damp(v.x, x, 6 * k, dt), i ? z : damp(v.y, z, 6 * k, dt), i ? w : damp(v.z, w, 6 * k, dt), (z1 - z0) / 2); }); }
  /** Das ganze Möbel rückt um dz, und die Kamera geht mit */
  const move = dz => { view.tz += dz; area.value.forEach(q => { q.y += dz; }); rays.move(dz); raster.move(dz); slip.value += dz; camWas.elements[14] += dz; accV.multiply(new THREE.Matrix4().makeTranslation(0, 0, -dz)); };
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };
  /** Kamera so weit weg, dass die Hülle b genau in die freie Fläche rect (px) passt */
  function frame(b, rect, dt, hull = b, snap = false) {
    const k = view.first || snap ? 1e3 : view.grip ? 4 : 1;
    view.yaw = damp(view.yaw, view.tyaw + view.sweep + view.gx, 9 * k, dt); view.pitch = damp(view.pitch, Math.max(.015 * (1 - view.flat), view.tpitch + view.gy), 9 * k, dt); view.zoom = damp(view.zoom, view.tzoom, 8 * k, dt);
    const cx = ((rect.x + rect.w / 2) / W) * 2 - 1, cy = 1 - ((rect.y + rect.h / 2) / H) * 2; view.cx = damp(view.cx, cx, view.swing * k, dt); view.cy = damp(view.cy, cy, view.swing * k, dt);
    const fov = view.fov, P1 = 1 / Math.tan(fov * Math.PI / 360), P0 = P1 / (W / H), least = 1.2 * P1 / 3.732, hold = view.hold ? 1e3 : k; // hold: Dolly-Zoom, der Abstand folgt dem Objektiv ohne Verzug
    axes(view.yaw, view.pitch);
    const mx = (b[0] + b[3]) / 2, my = (b[1] + b[4]) / 2, tz = b[7] || 0, hw = rect.w / W, need = reach(b, P0, P1, hw, rect.h / H, view.min ? view.min / 2 * P0 / hw : least);
    view.dist = damp(view.dist, need / view.zoom / view.near, 4.2 * hold, dt); view.tx = damp(view.tx, mx, 4.2 * k, dt); view.ty = damp(view.ty, my, 4.2 * k, dt); view.tz = damp(view.tz, tz, 4.2 * k, dt); view.first = false;
    v.set(view.tx, view.ty, view.tz); cam.position.copy(fw).multiplyScalar(view.dist).add(v); cam.position.y = Math.max(.06, cam.position.y); cam.lookAt(v);
    const [n, f] = depth(view.dist, hull), cut = view.cut === null || view.flat < .9 ? n : n + (Math.max(n, view.dist - view.cut) - n) * Math.min(1, (view.flat - .9) * 10.1); lens(cam, fov, view.cx, view.cy, cut, f); lens(flyCam, fov, view.cx, view.cy, n, f); lens(carCam, 30, view.cx, view.cy); view.base = need / P1;
    cam.updateMatrixWorld(); carCam.updateMatrixWorld();
    sky.material.uniforms.c.value.set((view.cx + 1) / 2, (view.cy + 1) / 2 + .05); dust.position.set((hull[0] + hull[3]) / 2, 0, hull[10] || 0); dust.scale.x = Math.max(1, (hull[3] - hull[0]) / 4);
    // Licht, Schatten und Raum richten sich nach dem ganzen Möbel, nicht nach dem Bildausschnitt
    b = hullB = hull; stand(plots, k, dt);
    { const rise = Math.tan(view.pitch) * P1 * .42, line = view.flat * Math.max(0, 1 - view.pitch * 3); sky.material.uniforms.hz.value = (1 + view.cy + rise + (-view.ty * P1 / view.dist - rise) * line) / 2; } // genau von vorn: Der Boden ist nur noch eine Linie
    if (inside() && rooms.style) { rooms.layout(b, H > W * 1.05, dt, k); rooms.lamps(b, dayV > .5, now); rooms.peek(cam, dt); return; }
    beam(b);
  }
  let now = 0, hullB = null; /** Hauptlicht wieder wie im Studio */
  /** d: Abstand, span: Größe des Möbels. Über 6 m rückt das Licht so weit weg, dass Schattenkarte und Abfall mitwachsen müssen, sonst liegt ein Ende im Dunkeln. */
  function studioLight(d, span) { rooms.U.sunOn.value = 0; key.shadow.bias = -.0004; key.penumbra = .8; key.decay = 1.6 * Math.min(1, 6 / span); key.shadow.radius = 5; lampL.intensity = 0; const e = key.shadow.camera, near = Math.max(1, (d / 9.4) ** 2), far = Math.max(14, d + span * .6 + 1); if (e.near !== near || e.far !== far) { e.near = near; e.far = far; e.updateProjectionMatrix(); } }

  // ---------- Dein Zimmer: das Foto als Bühne ----------
  let shot = null, leave = false, shotV = 0, shotEnv = null, shotTex = null, shotAsk = false;
  /** Das Licht aus dem Foto steht als Kasten rund um die Kamera und wird so groß abgebildet wie das Licht der Bühne. Dann passen alle Programme schon.
   *  Eine kleinere Umgebung bräuchte für jedes Teil ein eigenes, und das übersetzt Windows erst, wenn das Möbel im Foto auftaucht: Zwei Sekunden lang steht dann alles. */
  const shotSky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ name: 'Fotolicht', side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { t: { value: null } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: '#include <common>\nuniform sampler2D t; varying vec3 d; void main(){ gl_FragColor=vec4(texture2D(t,equirectUv(normalize(d))).rgb,1.); }' })), shotRoom = new THREE.Scene(); shotRoom.add(shotSky);
  /** Gleich kommt ein Foto: die wenigen Programme bestellen, die es nur dort gibt. Bis es ausgesucht und gelesen ist, sind sie fertig. */
  function expectPhoto() { if (shotAsk || R.getContext().isContextLost()) return; shotAsk = true; make(shotRoom, cam); make([shade, wallG], cam, main, scene); make(scrimP, quadCam); }
  /** p: { canvas, w, h, f, pitch, roll, light } aus photo.js, null räumt es wieder weg */
  function setPhoto(p) {
    if (!p) { leave = true; return; } leave = false; shotTex?.dispose(); shotTex = new THREE.CanvasTexture(p.canvas); shotTex.generateMipmaps = true; shotTex.minFilter = THREE.LinearMipmapLinearFilter; shotTex.anisotropy = 4; outP.u.tP.value = shotTex; shot = p; lightPhoto();
  }
  function lightPhoto() { if (!shot) return; expectPhoto(); const l = shot.light, t = new THREE.DataTexture(Uint16Array.from(l.env, v => THREE.DataUtils.toHalfFloat(v)), l.EW, l.EH, THREE.RGBAFormat, THREE.HalfFloatType) /* halbe Zahlen: Ganze kann nicht jedes Handy glätten, dort blieb das Licht aus dem Foto schwarz */; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; shotSky.material.uniforms.t.value = t; shotEnv?.dispose(); shotEnv = pm.fromScene(shotRoom, 0, .1, 10); t.dispose(); }
  const VX = new THREE.Vector3(), VY = new THREE.Vector3(), VZ = new THREE.Vector3(), VF = new THREE.Vector3(), VR = new THREE.Vector3(), Vm = new THREE.Matrix4();
  /** Kamera genau dorthin, wo das Handy beim Foto war.
   *  q: Standort des Möbels in Kamerahöhen { u: seitlich, d: Abstand, turn: Drehung, px, pz: Drehpunkt im Möbel, h: Kamerahöhe in m }, r: Lage des Fotos in px */
  function framePhoto(q, r, hull, rect, dt) {
    const { pitch: a, roll: b, f, w } = shot, ct = Math.cos(a), st = Math.sin(a), cr = Math.cos(b), sr = Math.sin(b), c = Math.cos(q.turn), s = Math.sin(q.turn), fs = f * r.w / w, cx = r.x + r.w / 2, cy = r.y + r.h / 2, n = .1;
    VR.set(cr, -sr, 0); VF.set(sr * st, cr * st, -ct); VY.set(sr * ct, cr * ct, st); VX.copy(VR).multiplyScalar(c).addScaledVector(VF, s); VZ.copy(VR).multiplyScalar(s).addScaledVector(VF, -c);
    v.copy(VY).multiplyScalar(-q.h).addScaledVector(VR, q.u * q.h).addScaledVector(VF, q.d * q.h); view.dist = Math.max(.4, -v.z); v.addScaledVector(VX, -q.px).addScaledVector(VZ, -q.pz);
    Vm.makeBasis(VX, VY, VZ).setPosition(v).invert().decompose(cam.position, cam.quaternion, cam.scale); cam.updateMatrixWorld();
    for (const k of [cam, flyCam]) { k.projectionMatrix.makePerspective(-cx / fs * n, (W - cx) / fs * n, cy / fs * n, (cy - H) / fs * n, n, Math.max(60, view.dist + hull[3] - hull[0])); k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); }
    view.cx = damp(view.cx, ((rect.x + rect.w / 2) / W) * 2 - 1, 9, dt); view.cy = damp(view.cy, 1 - ((rect.y + rect.h / 2) / H) * 2, 9, dt); carCam.fov = 30; carCam.updateProjectionMatrix(); carCam.projectionMatrix.elements[8] = -view.cx; carCam.projectionMatrix.elements[9] = -view.cy; carCam.projectionMatrixInverse.copy(carCam.projectionMatrix).invert(); carCam.updateMatrixWorld(); view.first = true;
    outP.u.soft.value = r.soft || 1; { const y = (H - r.y - r.h) * dpr; floorU.edge.value.set(y, y + (r.soft || 1) * dpr); } outP.u.px.value = dpr; outP.u.pr.value.set(r.x / W, 1 - (r.y + r.h) / H, r.w / W, r.h / H); stand(plots, 1, dt); const hx = (hull[0] + hull[3]) / 2, hz = (hull[6] || 0) / 2; floorU.mid.value.set(hx, hz); setWalls(planes(q, shot.room), hx, hz, dt > .5 ? 1e3 : 1, dt);
    // Hauptlicht kommt von der hellen Seite des Zimmers, schräg von vorn oben
    const l = shot.light, span = Math.max(hull[4], (hull[3] - hull[0]), (hull[6] || 0) * 1.3), D = 3 + span * .9, sx = l.side || -.35; v.set(sx, 1.25, 1.05).normalize().multiplyScalar(D).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -q.turn); cast.sun.value.copy(v).normalize();
    studioLight(D, span); key.target.position.set(hx, hull[4] * .35, hz); key.position.copy(key.target.position).add(v); key.target.updateMatrixWorld(); key.angle = Math.min(1.1, Math.atan((span * .75 + .7) / D)); key.userData.d = D; scene.environmentRotation.y = -q.turn;
  }
  const NIGHT = { a: new THREE.Color('#25303f'), b: new THREE.Color('#080a10'), g: new THREE.Color('#0a0c10') }, DAY = { a: new THREE.Color('#f6f5f1'), b: new THREE.Color('#d3d2cc'), g: new THREE.Color('#000') };
  const WHITE = new THREE.Color(1, 1, 1), tintA = new THREE.Color(), hazeC = new THREE.Color(); let dayV = 0, roomV = 0, primed = false;
  const mirrorCam = new THREE.PerspectiveCamera();
  const tintN = new THREE.Color();
  let want = 'nordic', swapT = 1, prep = 0, since = 0, busy = 0, seen = 0, lag = 0, built = null, waits = false, moving = false;
  /** Raumstil wechseln: kurz abblenden, im Dunkeln umziehen, wieder aufblenden */
  function setStyle(id) { if (id === want) return; want = id; if (rooms.g.visible || prep) prep = 0, warm(); }
  /** Zimmer im Leerlauf herrichten: Dateien holen (1), Stück für Stück einrichten (2), Programme übersetzen (3), fertig (4). Erst dann geht es hinein, bis dahin bleibt das bisherige Bild. */
  function warm() { if (prep || R.getContext().isContextLost()) return; prep = 1; rooms.load(want); asIn(() => rays.ask(true, cam)); }
  /** Mit dem Licht des Zimmers übersetzen, auch wenn gerade ein eigenes Foto offen ist */
  const asIn = f => { const e = scene.environment; scene.environment = env.day; const r = f(); scene.environment = e; return r; };
  /** Programme bestellen, und was vom Bild an Zeit bleibt, geht in die Lichtkörper der Einrichtung. Zusammen höchstens ms je Bild. busy: bis dahin gab es noch etwas zu tun, ab dann wartet es nur noch auf die Grafikkarte */
  const order = () => { prep = 3; since = busy = performance.now(); const ask = rooms.compile(cam, main, () => rays.marks(true, cam)); built = ms => { const t = performance.now(), ok = asIn(() => ask(ms)), rest = ms + t - performance.now(), fed = rest > 0 && rays.gather(rest); if (ok === null || !fed) busy = performance.now(); return fed && ok; }; }, inside = () => roomV > .5 && (prep === 4 || rooms.g.visible);
  /** Einrichten, höchstens ms lang, mindestens ein Schritt. Gibt zurück, ob noch etwas fehlt */
  const steps = ms => { const t = performance.now(); let more; do more = rooms.work(); while (more === true && performance.now() - t < ms); return more; };
  /** Ein Schritt je Bild, und mehrere, wenn schon jemand wartet (ms: so lange höchstens). Steht man schon im Zimmer, zieht es in render() um, im Dunkeln. Kommen die Fotos eines Stils erst später, wird er noch einmal eingerichtet. */
  function furnishOn(ms) {
    const here = rooms.g.visible, ago = t => performance.now() - t; if (built && (built(Math.max(12, ms)) && (ago(since) > 1500 || asIn(() => rays.ask(true, cam))()) || ago(busy) > (here ? 4e3 : 8e3) || ago(since) > 3e4)) built = null; if (prep === 3 && !built) prep = 4;
    if (here) { if (prep === 1 && rooms.style === want && !rooms.fuller()) prep = built ? 3 : 4; return; } // doch wieder der Stil, der schon steht
    if (prep === 1 && rooms.ready(want) || prep === 4 && roomV < .01 && rooms.fuller()) { prep = 2; if (rooms.style !== want || rooms.fuller()) rooms.wear(want); } else if (prep === 2 && !steps(ms)) order();
  }
  /** Farbstimmung von Hintergrund und Boden. t: 0 Nacht bis 1 Tag, tint: Farbe des Möbels */
  function mood(t, tint) {
    bgA.value.lerpColors(NIGHT.a, DAY.a, t); bgB.value.lerpColors(NIGHT.b, DAY.b, t); tintN.setRGB(...tint); { const l = Math.max(tintN.r, tintN.g, tintN.b, .02); tintN.multiplyScalar(1 / l).lerp(WHITE, .52); }
    bgA.value.lerp(tintA.copy(tintN).multiplyScalar(.035), .30 * (1 - t)); bgT.value.copy(tintN).multiplyScalar(.012); floorU.glowC.value.copy(tintN).multiplyScalar(.0125 * (1 - t));
  }
  // ---------- Ein einzelnes Bild, etwa für den Shop ----------
  const snapCam = new THREE.PerspectiveCamera(30, 1, .1, 60), P30 = 1 / Math.tan(Math.PI / 12), lights = new Set([key, key.target, rim, rim.target, lampL, lampL.target]);
  /** Zeichnet die Teile q (aus kit) wie auf der Bühne, mit Licht, Schatten und Spiegelboden, unten links in die Leinwand. Das Bild muss im selben Schritt herauskopiert werden.
   *  b: Hülle, w × h: Bildpunkte, o: { yaw, pitch, rect: freie Fläche im Bild, min: so viele Meter sind mindestens zu sehen, day, tint, plots: Standflächen der Reihen } */
  function shoot(q, b, w, h, o) {
    if (R.getContext().isContextLost()) return false; smeared = true; fit(); mirrorFit(1); const P0 = P30 * h / w, r = o.rect, hw = r.w / w, cx = (r.x + r.w / 2) / w * 2 - 1, cy = 1 - (r.y + r.h / 2) / h * 2, day = o.day ? 1 : 0, u = sky.material.uniforms, was = scene.children.map(c => c.visible), glint = sheen.value.z, feet = area.value.map(q => q.clone()), rows = areas.value, seen = m => { m.visible = m.count > 0; };
    axes(o.yaw, o.pitch); const far = reach(b, P0, P30, hw, r.h / h, (o.min || 0) / 2 * P0 / hw); v.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, b[7] || 0); snapCam.position.copy(fw).multiplyScalar(far).add(v); snapCam.position.y = Math.max(.06, snapCam.position.y); snapCam.lookAt(v); snapCam.aspect = w / h; lens(snapCam, 30, cx, cy, ...depth(far, b)); snapCam.updateMatrixWorld();
    scene.children.forEach(c => { c.visible = lights.has(c) || c === q.g; }); q.g.visible = true; q.list.forEach(seen); stand(o.plots || [[b[0], b[3], -.19, .19]], 1e3, 1); beam(b); strong(day); mood(day, o.tint); mode.value = day; outP.u.film.value = 0; room.value = floorU.shot.value = outP.u.shot.value = floorU.lift.value = sheen.value.z = 0; floorU.solid.value = 1;
    u.c.value.set((cx + 1) / 2, (cy + 1) / 2 + .05); u.hz.value = (1 + cy + Math.tan(o.pitch) * P30 * .42) / 2; u.asp.value = w / h; scene.environment = day ? env.day : env.night; scene.environmentRotation.y = 0; gloss.value = day ? 2.3 : 4.4;
    const part = (t, n) => t.viewport.set(0, 0, Math.max(1, w >> n), Math.max(1, h >> n)), whole = t => t.viewport.set(0, 0, t.width, t.height), flip = y => { q.g.scale.y = y; q.g.updateMatrixWorld(true); };
    tall.value = h; R.info.reset(); main.viewport.set(0, 0, 1, 1); R.setClearColor(0, 1); R.setRenderTarget(main); R.render(scene, snapCam); // ein Punkt genügt für die Schattenkarte
    R.shadowMap.autoUpdate = false; q.list.forEach(m => { if (m.userData.small) m.visible = false; }); flip(-1); part(mirror, 1); R.setRenderTarget(mirror); R.clear(); R.render(scene, snapCam); q.list.forEach(seen); flip(1);
    floor.visible = true; part(main, 0); R.setRenderTarget(main); R.clear(); quiet(skyScene, quadCam); R.render(scene, snapCam); R.shadowMap.autoUpdate = true;
    uk.value.set(w / canvas.width, h / canvas.height); part(bloom, 2); brightP.u.t.value = outP.u.t.value = main.texture; R.setRenderTarget(bloom); R.clear(); R.render(brightP, quadCam);
    outP.u.time.value = outP.u.zoom.value = 0; outP.u.dip.value = 1; outP.u.amt.value = day ? .18 : .55; R.setRenderTarget(null); R.setViewport(0, 0, w, h); R.render(outP, quadCam);
    R.setViewport(0, 0, canvas.width, canvas.height); tall.value = canvas.height; uk.value.set(1, 1); [main, mirror, bloom].forEach(whole); u.asp.value = W / H; sheen.value.z = glint; area.value = feet; areas.value = rows; scene.children.forEach((c, i) => { c.visible = was[i]; }); q.g.visible = false; return true;
  }
  /** Die Schattenkarte zeichnet mit eigenen Programmen. Welches sie braucht, hängt davon ab, welche Teile gerade aufeinander folgen: viele auf einmal mit oder ohne eigene Farbe, einzelne mit oder ohne Bild, eine Seite oder beide.
   *  Fehlt eins, übersetzt es die Karte mitten im Bild, und solange sie noch am Zimmer arbeitet, steht alles bis zu einer Drittelsekunde. Deshalb gleich alle. */
  const casters = () => { const all = new THREE.Group(), q = inst[0].geometry, map = new THREE.Texture(); for (const side of [THREE.BackSide, THREE.DoubleSide]) for (const [many, own, pic] of [[1, 1], [1], [], [0, 0, 1]]) { const m = new THREE.MeshDepthMaterial({ side, map: pic ? map : null }), o = many ? new THREE.InstancedMesh(q, m, 1) : new THREE.Mesh(q, m); if (own) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); all.add(o); } return all; };
  /** Die beiden Programme, die aus den Lichtflächen das Licht der Bühne rechnen, so wie three sie gleich benutzt */
  const askLight = () => { pm._setSize(256); pm._allocateTargets(); return make([pm._blurMaterial, pm._ggxMaterial].map(m => new THREE.Mesh(pm._lodMeshes[0].geometry, m)), quadCam, pm._pingPongRenderTarget); };
  /** Vor dem ersten Bild: alle Programme der Bühne auf einmal bestellen. Wartet, bis das erste Bild ohne Stocken kommt, höchstens 8 Sekunden, und mit light auf das verfolgte Licht noch kurz dazu. Dauert das länger, blendet es später ein. */
  async function prepare(day, light = true) {
    if (R.getContext().isContextLost()) return; fit(); const t = performance.now(), dress = () => { scene.environment = carScene.environment = day ? env.day : env.night; }, until = (f, ms) => new Promise(ok => { const go = () => R.getContext().isContextLost() || f() || performance.now() - t > ms ? ok() : setTimeout(go, 16); go(); });
    const first = !tier || rays.off, glow = () => raster.step({ day, dt: .016, idle: true }); if (first && light) glow(); // Licht und Schatten rechnet der Helfer, während die Karte übersetzt
    dress(); const sun = env.ready || askLight(), l = [make(scene.children.filter(o => !o.isLight && o !== rooms.g && o !== shade && o !== wallG), cam, main, scene), make(casters(), cam, main, scene), make(carScene, carCam), make([skyScene, overP, brightP, sharpP, dofP, aaP, unP], quadCam), make(softP, quadCam, haze), make([outP, ruhe.copyP], quadCam, null), make(ruhe.sumP, quadCam, ruhe.sum), make(flug.probe(), cam, flug.map)], lit = first ? raster.ask(cam, main, scene) : rays.ask(false, cam); // Handys bauen immer mit dem vorausgerechneten Licht: Es ist flüssig, rauscht nicht und schont den Akku
    if (!rays.off || first) warmKlein(); if (!env.ready) { await until(sun, 8000); if (!env.ready && !R.getContext().isContextLost()) shine(); dress(); } await until(() => l.every(f => f()), 8000); if (!light) return; const from = performance.now() - t; await until(lit, from + 1500); if (first) await until(() => { glow(); return raster.loaded || raster.refused; }, from + 2500);
  }
  /** Kein neues Bild, das letzte bleibt stehen. Haben Vorschaubilder darüber gezeichnet, wird es schwarz */
  let smeared = false; const hold = () => { rays.hold(); if (smeared) { smeared = false; R.setRenderTarget(null); R.setClearColor(0, 1); R.clear(); } };
  /** @param s {day, room, lift, dt, time, zoom, car, shutter, tint} */
  function render(s) {
    if (R.getContext().isContextLost()) return; fit(); shotV = damp(shotV, s.photo && shot && !leave ? 1 : 0, 6.5, s.dt); if (leave && shotV < .5) { shot = null; leave = false; } const ph = shotV > .5 && !!shot; floorU.shot.value = outP.u.shot.value = ph ? 1 : 0; shade.visible = ph;
    dayV = damp(dayV, s.day ? 1 : 0, 6, s.dt); if (s.room && !s.photo) warm(); { const t = performance.now(), gap = Math.min(1e3, lag, lag = t - seen); /* das kürzere der letzten beiden Bilder: Nach einer Pause, etwa im Shop, ist nur eins lang, das Gerät aber nicht langsam */ seen = t; furnishOn(s.room && !s.photo ? Math.max(24, gap / 2) : gap / 8); rays.idle(performance.now() - t); } /* Je langsamer das Gerät, desto größer die Schritte. Wartet jemand, bekommt das Zimmer so viel Zeit wie die Bühne */ waits = !!s.room && !s.photo && (prep < 4 || rooms.g.visible && rooms.style !== want); roomV = damp(roomV, s.room && (s.photo || prep === 4 || rooms.g.visible) ? 1 : 0, 6, s.dt); mode.value = dayV; now = s.time; const rm = inside() && !ph; room.value = rm ? 1 : 0; if (rm && !rooms.g.visible) rooms.first(); rooms.g.visible = rm;
    if (moving && !rm) { moving = false; prep = 1; } // mitten im Umzug hinausgegangen: draußen weitermachen
    if (rm && !s.car) { // Standbild zum Speichern: zeigt das alte Zimmer, oder das neue, wenn der Umzug schon läuft. Es wartet nicht und bleibt hell
      if (moving) { rooms.work(true); moving = false; order(); } if (rooms.style && hullB && !rooms.laid) { rooms.layout(hullB, H > W * 1.05, 1); rooms.lamps(hullB, dayV > .5, now); rooms.peek(cam, 1); } swapT = 1;
    } else if (rm && (moving || (rooms.style !== want || rooms.fuller()) && rooms.ready(want))) { // Umzug: abblenden, ein letztes dunkles Bild, dann Stück für Stück einrichten
      if (!moving && swapT > .5) swapT = swapT >= 1 ? 0 : 1 - swapT; if (!moving && swapT < .5) swapT = Math.min(.5, swapT + s.dt / .66); else { if (!moving) { moving = true; built = null; rooms.wear(want); } if (!steps(24)) { moving = false; order(); } return hold(); }
    } else if (rm && built) return hold(); else swapT = Math.min(1, swapT + s.dt / .66); // Bis alles übersetzt ist, bleibt das dunkle Bild stehen, die Seite läuft weiter
    rooms.rest(s.rest && s.lift < .02 && !s.hollow); floorU.lift.value = s.lift;
    mood(dayV, s.tint); if (rm && rooms.laid) { rooms.tone(bgA.value, dayV > .5); bgB.value.copy(bgA.value).multiplyScalar(.8); bgT.value.setScalar(0); } dust.material.uniforms.time.value = s.time; dust.visible = dayV < .5 && !s.room && !ph;
    { const k = dayV * mark.fog; mark.pale.value.set(.66, .655, .635).multiplyScalar(k); mark.ink.value.w = .9 * k; }
    const studioE = dayV > .5 ? env.day : env.night; carScene.environment = studioE; scene.environment = ph ? shotEnv.texture : studioE; if (!ph) scene.environmentRotation.y = 0; hazeC.copy(bgB.value).lerp(bgA.value, .4).multiplyScalar(dayV);
    if (rm) { rooms.air(s.lift > .5); if (s.rest) rooms.land(); if (rooms.laid) { if (!primed) { primed = true; R.setRenderTarget(main); R.render(scene, cam); } rooms.light(!rays.off); scene.environment = rooms.mirrorWorld(pm, hullB) || env.day; carScene.environment = scene.environment; } scene.environmentIntensity = 1; }
    else strong(dayV > .5);
    // Ohne Fluchten spiegelt jede Fläche überall dasselbe. Von oben wäre das der ganze Deckenstrahler, von vorn die Lichtwand: beide zurücknehmen, sonst verblassen die Farben.
    const straight = rm || ph ? 0 : view.flat, down = straight * Math.min(1, Math.max(0, (view.pitch - .6) / .8)), shine = rm || ph ? 0 : 4.4 - 2.1 * dayV; if (down) { scene.environmentIntensity = 1 - .52 * down; key.intensity *= 1 - .12 * down; }
    if (ph) { const l = shot.light; scene.environmentIntensity = 1.12 * l.wall / l.fill; key.intensity = .78 * l.wall * Math.PI * Math.pow(key.userData.d, key.decay); key.color.setRGB(...l.tint); rim.intensity = 0; furniture.visible = !s.hide; floorU.solid.value = (s.solid ?? 1) * (1 - (s.hollow || 0)); cast.dark.value = (.24 + .16 * Math.min(1, Math.abs(l.side))) * floorU.solid.value; wallS.forEach(m => { m.userData.u.ao.value = .85 * floorU.solid.value; }); } else { furniture.visible = true; floorU.solid.value = 1 - (s.hollow || 0); }
    if (s.guide) { floorU.guide.value.set(s.guide.grid, s.guide.ring, s.guide.r, s.guide.wave); floorU.foot.value = Math.min(1, s.guide.foot || 0); } outP.u.scan.value = s.scan ?? 2;
    { const k = outP.u.film.value * (1 - dayV); carScene.environmentIntensity = 1 - .35 * k; ck.intensity = 2.1 - 1.2 * k; } gloss.value = shine * (1 - .85 * straight); R.info.reset();
    if (!primed) { primed = true; R.setRenderTarget(main); R.render(scene, cam); } // Schatten einmal vorab
    // Spiegelung: Kamera unter den Boden klappen
    floor.visible = false; const dv = dust.visible, zv = pads.map(p => p.visible); dust.visible = false; pads.forEach(p => { p.visible = false; }); shade.visible = wallG.visible = false; const under = on => { if (!rm) return; const q = on ? -1 : 1; rooms.U.flip.value = q; rooms.face[0].visible = !on; for (const l of [key, lampL]) { l.position.y = Math.abs(l.position.y) * q; l.target.position.y *= -1; l.updateMatrixWorld(); l.target.updateMatrixWorld(); } }; under(true); const gv = ghost.visible, sv = select.visible; ghost.visible = select.visible = false;
    mirrorCam.projectionMatrix.copy(cam.projectionMatrix); mirrorCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mirrorCam.matrixAutoUpdate = false;
    inst.forEach(m => { if (m.userData.small) m.visible = false; }); for (const g of flips) { g.scale.y = -1; g.updateMatrixWorld(true); } mirrorCam.matrixWorld.copy(cam.matrixWorld); mirrorCam.matrixWorldInverse.copy(cam.matrixWorldInverse); mirrorCam.matrixWorldAutoUpdate = false;
    R.shadowMap.autoUpdate = false; mirrorFit(rm || ph || rays.off ? 1 : fineWas); R.setRenderTarget(mirror); R.setClearColor(0, 0); R.clear(); below.value = rm || ph ? 0 : 1; tubes.value = rm || ph ? 0 : outP.u.film.value; R.render(scene, mirrorCam); below.value = tubes.value = 0; R.setClearColor(0, 1); under(false);
    inst.forEach(m => { m.visible = m.count > 0; }); for (const g of flips) { g.scale.y = 1; g.updateMatrixWorld(true); } floor.visible = !rm; /* das Zimmer hat seinen eigenen Boden */ shade.visible = wallG.visible = ph; ghost.visible = gv; select.visible = sv; dust.visible = dv; pads.forEach((p, i) => { p.visible = zv[i]; });
    R.shadowMap.autoUpdate = true;
    const slow = s.shutter > 0 ? s.shutter * 34 : 1, traced = rays.step(cam, { ok: !ph && !!hullB && (rm ? rooms.laid : tier || raster.refused), room: rm, day: dayV > .5, style: rm ? rooms.style : '', env: studioE, hull: hullB, rest: s.rest && s.lift < .02, dt: s.dt, slow, yaw: view.yaw, pitch: view.pitch, dayV }), rk = traced ? rooms.rays.rayK.value : 0, still = !rm && !ph && !!hullB && (!tier || rays.off || rays.level < 1); if (still) raster.ask(cam, main, scene)(); rasK = still && raster.step({ day: dayV > .5, dayV, hull: hullB, yaw: view.yaw, pitch: view.pitch, dt: s.dt, lift: s.lift, traced }) && rk < 1 ? 1 : 0; raster.F.rK.value = rasK; const film = rm ? 0 : Math.max(rk, rasK); floorU.foc.value = cam.projectionMatrix.elements[5] / 2; outP.u.film.value = klein.film = film; if (film > 0) { pave(); if (s.car) { if (!kleinAsk) warmKlein(); klein.ready ||= kleinAsk() && kleinAsk.fine(); rays.idle(klein.work(3)); } if (floorU.cV.value) floorU.cV.value = Math.min(1, floorU.cV.value + Math.min(s.dt, .05) * 2.5); } if (traced) rays.wear(true, rm); if (rasK) raster.wear(true);
    ruhe.begin({ ok: s.rest && s.lift < .02 && !(s.hollow > .002) && !ph && swapT >= 1 && s.dt > 0, box: hullB, dayV, own: traced, stir: roomV * 3 + shotV * 3 + sheen.value.z * (3 + sheen.value.x) * .012 /* der Glanzstreifen ist weich, er darf ein paar Bilder nachhängen. So sind die Kanten gleich nach dem Aufsetzen glatt */ + mark.value + (s.scrim || []).reduce((a, b) => a + b, 0) + (s.tint || []).reduce((a, b, i) => a + b * (1 + i * .3), 0), hues: s.car?.play });
    const fine = fineWas = traced && !rm ? rays.fine : 1, px = sparks.material.uniforms.px; corner(fine); px.value = dpr * fine; if (traced) rays.share(wide1, high1);
    R.setRenderTarget(main); if (ph) R.setClearColor(0, 0); R.clear(); sky.material.uniforms.film.value = film; if (!ph) quiet(skyScene, quadCam); sky.material.uniforms.film.value = 0; const pj = cam.projectionMatrix.elements, j8 = pj[8], j9 = pj[9]; if (traced) { tickA = tickA % (fine < 1 ? 32 : 16) + 1; const jx = halton(tickA, 2) - .5, jy = halton(tickA, 3) - .5; aaP.u.jit.value.set(jx, jy); pj[8] += jx * 2 / wide1; pj[9] += jy * 2 / high1; } if (fine < 1) inCorner(scene, cam); else R.render(scene, cam); pj[8] = j8; pj[9] = j9; main.viewport.set(0, 0, canvas.width, canvas.height); px.value = dpr; if (traced) rays.wear(false); if (rasK) raster.wear(false); rooms.rays.rayK.value = raster.F.rK.value = 0; // Karussell, Spiegelboden und Shop-Bilder rechnen ohne Strahlen
    let full = main; if (traced && !rm && rk > .02 && !R.extensions.has('WEBGL_multisampled_render_to_texture')) { // Schärfe auf das Möbel: vorn ganz, hinten läuft sie sanft aus
      const [x0, x1, top, front] = rays.panels.hull, e = cam.matrixWorld.elements, c = cam.position, z = e[8] * (c.x - (x0 + x1) / 2) + e[9] * (c.y - top / 2) + e[10] * (c.z - (front - .19) / 2), d = Math.abs(e[8]) * (x1 - x0) / 2 + Math.abs(e[9]) * top / 2 + Math.abs(e[10]) * (front + .19) / 2;
      dofP.u.amt.value = .012 * low.value.y * film * (1 - view.flat) * (1 - .4 * dayV); if (dofP.u.amt.value > .7) { const g = rays.depth, { width: gw, height: gh } = g.image; if (sharpT.width !== gw || sharpT.height !== gh) sharpT.setSize(gw, gh); sharpP.u.g.value = g; sharpP.u.sharp.value.set(z - d, z + d * .3); R.setRenderTarget(sharpT); R.render(sharpP, quadCam); deep ||= rt(4, 4, { depthBuffer: false }); if (deep.width !== canvas.width || deep.height !== canvas.height) deep.setSize(canvas.width, canvas.height); deep.viewport.set(0, 0, wide1, high1); R.setRenderTarget(full = deep); R.render(dofP, quadCam); } }
    if (traced) { // Kanten glätten, bevor das Karussell dazukommt
      const u = aaP.u, U = rays.U, vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); acc.forEach(t => { if (t.width !== canvas.width || t.height !== canvas.height) { t.setSize(canvas.width, canvas.height); accOn = false; } });
      u.t.value = full.texture; u.h.value = acc[1].texture; u.g.value = rays.depth; u.m.value = rays.drift; u.eC.value = U.eC.value; u.eB.value = U.eB.value; u.eX.value = U.eX.value; u.eY.value = U.eY.value; u.pV.value.copy(accV); u.up.value = !s.rest && flug.step(cam, wide1, high1, rays.depth, s.dt * slow) ? 1 : 0; u.on.value = accOn ? 1 : 0; { const lit = film + 2 * dayV, turn = Math.abs(lit - litWas) > 4e-4 || rm && !rays.age; litWas = lit; u.cap.value = turn ? 2 : 99; u.calm.value = !turn && s.rest && s.lift < .02 && !(rm && rays.age < 16) ? 1 : 0; } // solange sich das Licht ändert (es blendet ein, Einrichtung kommt dazu, Tag und Nacht wechseln), zählen nur die letzten Bilder: kein Nachbild, und nichts zittert
      /* steht alles, bleiben auch Glanzlinien stehen, die schmaler als ein Bildpunkt sind */ R.setRenderTarget(acc[0]); R.render(aaP, quadCam); unP.u.t.value = acc[0].texture; tmo.value = 1; acc.reverse(); accV.copy(vp); accOn = true; } else accOn = false;
    gloss.value = shine; if (s.car) { s.car.show('soft'); R.setRenderTarget(soft); R.setClearColor(0, 0); R.clear(); R.render(carScene, carCam); R.setClearColor(0, 1); R.setRenderTarget(haze); R.render(softP, quadCam); } // Karussell: hinten weich, vorne scharf
    R.setRenderTarget(main); if (traced) { unP.u.car.value = s.car ? 1 : 0; if (s.car) quiet(unP, quadCam); else R.render(unP, quadCam); }
    if (ph && s.scrim) { scrimP.u.y.value.set(s.scrim[0], s.scrim[1], s.scrim[2]); scrimP.u.c.value.copy(dayV > .5 ? DAY.b : NIGHT.b); if (s.car) quiet(scrimP, quadCam); else R.render(scrimP, quadCam); }
    if (s.car) { R.shadowMap.autoUpdate = false; if (!traced) quiet(overP, quadCam); R.clearDepth(); const held = s.car.show('held'); s.car.show('sharp'); if (held) { quiet(carScene, carCam); s.car.show('held'); } R.render(carScene, held ? flyCam : carCam); R.shadowMap.autoUpdate = true; }
    ruhe.back(); R.setRenderTarget(bloom); R.render(brightP, quadCam); outP.u.time.value = s.time % 10; outP.u.ev.value = rm ? rooms.ev : 1; outP.u.zoom.value = s.zoom; outP.u.dip.value = (1 - Math.exp(-Math.pow((roomV - .5) / .17, 2)) * (ph ? 0 : .94)) * (1 - Math.exp(-Math.pow((shotV - .5) / .17, 2)) * .96) * (rm && !rooms.laid ? 0 : 1 - Math.exp(-Math.pow((swapT - .5) / .19, 2)) * .985); outP.u.amt.value = ph ? .16 : rm ? (dayV > .5 ? .14 : .22) : (dayV > .5 ? .18 : .55) * (1 - .6 * down) * (1 - .72 * film); ruhe.end(); tmo.value = 0; smeared = false;
  }
  const project = (x, y, z) => { v.set(x, y, z).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }; };
  const ray = (px, py) => { const o = cam.position, d = new THREE.Vector3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(o).normalize(); return [o.x, o.y, o.z, d.x, d.y, d.z]; };
  return { geo, kit, shoot, fit, carry, rise, prepare, rooms, rays, raster, klein, ruhe, setStyle, warm, get waits() { return waits; }, set solids(v) { setSolids(v); }, set plots(v) { plots = v; }, move, THREE, R, scene, carScene, cam, carCam, flyCam, flips, res, M, setPhoto, expectPhoto, framePhoto, get photoOn() { return shotV > .5 && !!shot; }, view, ghost, select, zones, sheen: sheen.value, sync, moduleGeometry, footGeometry, sampleGeometry, coat, holoGeometry, frontMatrix, haze: hazeC, mark, resize, frame, render, project, ray, spark, stepSparks, patch, get size() { return { W, H, dpr }; }, get noon() { return env.day; },
    /** Bildpunkte je Meter in der Mitte des Möbels, wenn es ganz zu sehen ist */ get base() { return H / 2 / view.base; }, get centre() { return { x: (view.cx + 1) / 2 * W, y: (1 - view.cy) / 2 * H }; },
    /** Zeichnet das Modul am Finger durch eine eigene Kamera: Objektiv oder Entfernung passen nicht zum Karussell */ get own() { return shotV > .5 && !!shot || Math.abs(cam.fov - 30) > .2 || view.dist > 40; } };
}
