"""Baut die komplette Szene und speichert intro.blend.  python film.py"""
import sys, time; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from stage import *; from act import *; from cam import *; import json
def spark_mesh():
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1); me = bpy.data.meshes.new('funke'); bm.to_mesh(me); bm.free(); me.materials.append(MAT['spark']); return me
def sparks(n, t0, origin, speed, spread, frames, size=.006, life=.55, seed=3):
    r = random.Random(seed); me = sparks.me
    for k in range(n):
        o = bpy.data.objects.new('funke', me); C.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; p = Vector(origin(r)); a = r.random()*2*PI; e = spread[0]+(spread[1]-spread[0])*r.random(); s = speed*(.35+.9*r.random()); v = Vector((math.cos(a)*math.cos(e), -abs(math.sin(a))*math.cos(e)*.8, math.sin(e)))*s; L = life*(.5+.8*r.random()); q = size*(.4+.9*r.random())
        ms = []
        for f in frames:
            x = f/FPS-t0
            if x <= 0 or x > L: ms.append(T(*p) @ Sc(1e-5, 1e-5, 1e-5)); continue
            d = (1-math.exp(-3.2*x))/3.2; k2 = q*(1-(x/L)**2); ms.append(Matrix.Translation(p+v*d+Vector((0, 0, -2.4*x*x))) @ Sc(k2, k2, k2))
        bake(o, ms, frames); o.visible_shadow = False
HEBEL_AB = 190; GRAU = [float(x) for x in os.environ.get('GRAU', '70,130').split(',')]
def main(out):
    t_ = time.time(); s = setup(HERE+'/parts-hi.blend'); stage(); NF = int(END*FPS)+1; frames = list(range(0, NF+1)); s.frame_start, s.frame_end = 0, NF; tt = [f/FPS for f in frames]; count = 0
    # SIMPLI
    WEISE = os.environ.get('FARBWEISE', 'buchstabe'); FS = simpli_farben(LET, WEISE)                 # buchstabe, modul oder alles (auch CONNECT bunt)
    for i, (ch, x0, cells) in enumerate(LET):
        e = empty('S%d' % i); bake(e, [letter(i, t) for t in tt], frames)
        if i == 5 and TURM:                                                                      # letztes I = Funktionsturm in Grün
            zufall = rnd.getstate(); alt = cells
            cells = [(r, 28, 30) if TURM == '80' else (r, 28.5, 29.5) for r in range(4)]
            for p in layout(cells, open_top=4, turm=True): make(p, e, 0, 'gruen'); count += 1
            for r, a, b in cells:
                O = T(X((a+b)/2), 0, Y0+r*P+P/2)
                for n, f, kd, k in turm_fach(TURM_ART[r], b-a): o = make(Part(n, O, 'turm', (r, a, b)), e, 0, 'gruen'); bake(o, [O @ f(turm_v(r, k, t)) for t in tt], frames); count += 1
            rnd.setstate(zufall); layout(alt, open_top=4)                                       # Zufallszahlen verbrauchen wie ohne Turm: alle anderen Teile fliegen unverändert
            continue
        for p in layout(cells, open_top=4 if i == 5 else None):
            o = make(p, e, 0, FS.get((i, p.cell), 'weiss')); count += 1
            if p.front:
                r, a, b = p.cell; u = (a+b)/2; vs = [flap_simpli(i, r, u, t, p.seed) for t in tt]; right = p.front == 'door' and False
                bake(o, [p.m @ ((flap_pose(v) if p.front == 'flap' else door_pose(v*.9)) if v > 1e-4 else I4) for v in vs], frames)
    # Held
    H = [hero(t) for t in tt]; e = empty('Held'); bake(e, [h[0] for h in H], frames)
    for p in layout([(0, -1, 1)], split=True):
        o = make(p, e, 2, 'gelb'); b = birth(p, 0); base = p.mesh == 'base'; ms = []
        if p.kind == 'screw': o.data = MESH['screwlong']
        for t, h in zip(tt, H):
            m = fly(p.m, b, t, p.pivot) if t < 2.2 else p.m
            if p.front: v = h[1] if t > BORN else .9*(1-s5(t, BORN-.30, BORN)); m = m @ flap_pose(v) if v > 1e-4 else m
            if base and t >= T0-1e-6: m = p.m @ Sc(1e-5, 1e-5, 1e-5)
            ms.append(m)
        bake(o, ms, frames)
    if TURM:                                                                                     # Funktionswände und Schubkästen im Turm hellgrau wie in der Vorlage; eigenes Material, damit die Bilder davor gleich bleiben
        MAT['satin'] = mat('satin', (.80, .81, .83, 1), .5, .45)[0]
        MAT['blech'] = mat('blech', (.60, .59, .57, 1), .15, .42)[0]
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.parent and o.parent.name == 'S5']:
            for sl in o.material_slots:
                if sl.material == MAT['steel']: sl.link = 'OBJECT'; sl.material = MAT['blech']
                elif sl.material == MAT['chrome'] and o.data.name.split('.')[0] in ('tuer', 'tuers', 'tube40x'): sl.link = 'OBJECT'; sl.material = MAT['satin']       # senkrechte Griffe spiegeln sonst nur das dunkle Studio
    if TURM:                                                                                     # weiches Licht von vorn, nur solange der Turm sich zeigt
        o = area('Turmlicht', (X(29)+.5, -4.6, 2.7), (X(29), 0, 1.0), 1.5, 1.5, 0, (1, .97, .93), 95); o.light_linking.receiver_collection = bpy.data.collections['ohneBoden']; o.visible_glossy = False      # sonst blitzt sein Spiegelbild auf den bewegten Klappen
        for t, e_ in ((T0+.10, 0), (S0+.15, 1), (S0+3.50, 1), (JUMP, 0)): o.data.energy = 48*e_; o.data.keyframe_insert('energy', frame=t*FPS)
    if WEISE == 'buchstabe':                                                                     # der schwarzgraue Buchstabe ist so hell wie der Hintergrund: eigenes Licht, sobald die Welle durch ist
        i = JE_BUCHSTABE.index('schwarzgrau'); g = bpy.data.collections.new('grau'); [g.objects.link(o) for o in bpy.data.objects if o.type == 'MESH' and o.parent and o.parent.name == 'S%d' % i]
        for name, loc, sx, sy, en in (('Graulicht', (CEN[i]-1.2, -5.2, 3.4), 3., 2.2, GRAU[0]), ('Graukante', (CEN[i]-3.4, -1.6, 2.6), 1., 3., GRAU[1])):
            o = area(name, loc, (CEN[i], 0, 1.6), sx, sy, 0, (1, .98, .95)); o.light_linking.receiver_collection = g
            for t, e_ in ((T0+.10, 0), (T0+.55, 1)): o.data.energy = en*e_; o.data.keyframe_insert('energy', frame=t*FPS)
    if TURM:                                                                                     # Hebel im Helden, erst da, wenn die Klappe wieder zu ist (vorher bleibt jedes Bild gleich)
        for s_ in (-1, 1):
            O = T(s_*.38, 0, Y0+P/2)
            for n, f in hebel(False, s_ > 0): o = make(Part(n, O, 'turm'), e, 2, 'gelb'); bake(o, [O @ f(h[1]) @ (I4 if fr >= HEBEL_AB else Sc(1e-5, 1e-5, 1e-5)) for h, fr in zip(H, frames)], frames)
    # leuchtender Punkt in der Lücke
    import bmesh
    for name, r0, r1 in (('dot', 0, .042), ('ring', .078, .086)):
        bm = bmesh.new(); n = 48
        if r0: a = [bm.verts.new((r0*math.cos(k*2*PI/n), 0, r0*math.sin(k*2*PI/n))) for k in range(n)]; b = [bm.verts.new((r1*math.cos(k*2*PI/n), 0, r1*math.sin(k*2*PI/n))) for k in range(n)]; [bm.faces.new((a[k], a[(k+1) % n], b[(k+1) % n], b[k])) for k in range(n)]
        else: bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=r1)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(MAT[name]); o = bpy.data.objects.new(name, me); s.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; ms = []
        for t in tt:
            x = t-DOT; k = 1e-5 if x <= 0 else (1+.9*math.exp(-9*x)*math.sin(x*22))*ss(x, 0, .10); k *= 1+(.10 if r0 else .05)*math.sin(x*7.5); k *= 1-ss(t, T0-.20, T0-.06); k = max(k, 1e-5); ms.append(T(X(29), -D+.02, Y0+4.5*P) @ Sc(k, k, k))
        bake(o, ms, frames)
    # CONNECT und Träger
    L, _ = place(CONNECT); rnd.seed(5); FC = simpli_farben(L, seed=9, held=False) if WEISE == 'alles' else {}
    ends = lambda b, t: b[0]
    def fly_in(p, li, beam=False):
        o = make(p, None, 1, FC.get((li, p.cell), 'weiss')); b = assemble(p, beam); sd = p.seed
        if p.front: bake(o, [fly(p.m, b, t) @ (flap_pose(v) if p.front == 'flap' else door_pose(v*.9)) if (v := flap_connect(t, sd, p.m.translation.x/X(30))) > 1e-4 else fly(p.m, b, t) for t in tt], frames)
        else: bake(o, [fly(p.m, b, t) for t in tt], frames)
    for li, (ch, x0, cells) in enumerate(L):
        for p in layout(cells, stack=5): fly_in(p, li); count += 1
    bs = sorted({b for _, _, cs in L for q in cs for b in q[1:]})
    for i, b in enumerate(bs):
        li = b/30*6
        fly_in(Part('leiter20', T(X(b), 0, Y0+5*P+LOW/2), 'ladder'), li, True)
        if i:
            a = bs[i-1]; tag = '80' if b-a == 2 else '40'
            for lv in (0, 1):
                for sd in (-1, 1): fly_in(Part('rail'+tag, T(X((a+b)/2), sd*D, Y0+5*P+lv*LOW), 'rail'), li, True)
    # Verfolger: weiches Licht, das dem Helden folgt, blendet nach dem Einrasten aus
    v = area('Verfolger', (0, 0, 0), (0, 1, -1), .9, .9, 100, (1, .95, .86)); v.rotation_mode = 'QUATERNION'; hs = [Vector(hero_smooth(t)) for t in tt]; off = Vector((-1.5, -3.0, 3.4)); q = (Vector((0, 0, .1))-off).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    bake(v, [Matrix.Translation(h+off) @ q for h in hs], frames); curves(v.data, {('energy', 0): [150*(1-ss(t, T0+.1, T0+.7)) for t in tt]}, frames)
    hof = bpy.data.objects['Hof'].data; curves(hof, {('energy', 0): [hof.energy*(1+.9*ss(t, T0, T0+.5)-.25*ss(t, LANDED, END)) for t in tt]}, frames)
    sparks.me = spark_mesh(); sparks(46, T0, lambda r: (X(28)+r.random()*X(2), -D, Y0+4*P+(.0 if r.random() < .6 else P)), 2.6, (-.3, 1.2), frames)
    for i in range(6): sparks(16, LANDED+(5-i)*LAG, lambda r, i=i: (CEN[i]+(r.random()-.5)*SIMPLI[i][1]*U, -D, BASE), 2.4, (-.1, .9), frames, size=.011, seed=20+i)
    sparks(9, 1.10, lambda r: tuple(node+(.012, 0, 0)), .55, (-.6, 1.), frames, size=.0011, life=.35, seed=9)
    curves(WAVE['tree'], {('nodes["welle"].outputs[0].default_value', 0): [min(wave_r(t), 40) if t < T0+3 else 40 for t in tt]}, frames)
    bake_camera('Quer', False, frames); bake_camera('Hoch', True, frames); s.camera = bpy.data.objects['Quer']
    json.dump(dict(fps=FPS, frames=NF+1, end=END, t0=T0, events=EV), open(HERE+'/events.json', 'w'), indent=1)
    render(1920, 1080, 96); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('Teile', count, 'Objekte', len(bpy.data.objects), 'Bilder', NF+1, round(time.time()-t_, 1), 's', os.path.getsize(out)//1024, 'KB')
if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else HERE+'/intro.blend')
