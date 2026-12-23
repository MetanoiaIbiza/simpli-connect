// SIMPLI Connect: Baukern in C++, läuft als WebAssembly im Browser.
//
// Aus dem Raster (Spalten, Ebenen, Modultypen) entstehen echte Bauteile: Leitern,
// Rohre, Flächen, Funktionswände, Fronten. Benachbarte Module teilen sich Leiter,
// Rohre und Boden. Beim Umbau vergleicht der Kern alten und neuen Aufbau:
// was passt, bleibt; was woanders gebraucht wird, wandert; der Rest fliegt ein
// oder aus. Jeden Frame schreibt er alle Matrizen direkt in den Speicher, aus dem
// die Grafikkarte liest.
//
// Bauen: tools/build-engine.sh (clang, ohne Emscripten, ohne Laufzeitbibliothek)

#define EXPORT(n) extern "C" __attribute__((export_name(#n), visibility("default")))
typedef unsigned char u8;

// ---------- Mathematik ----------
static const float PI = 3.14159265f;
static inline float absf(float x) { return __builtin_fabsf(x); }
static inline float sqrtf_(float x) { return __builtin_sqrtf(x); }
static inline float minf(float a, float b) { return a < b ? a : b; }
static inline float maxf(float a, float b) { return a > b ? a : b; }
static inline float clamp01(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static float sinf_(float x) {
  x -= __builtin_floorf(x / (2 * PI) + .5f) * 2 * PI;
  if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
  float y = x * x;
  return x * (1 + y * (-1.f / 6 + y * (1.f / 120 + y * (-1.f / 5040 + y / 362880))));
}
static inline float cosf_(float x) { return sinf_(x + PI / 2); }
static float expneg(float x) { float y = 1 + x / 16; y *= y; y *= y; y *= y; y *= y; return 1 / y; } // e^-x
static inline float smooth(float x) { x = clamp01(x); return x * x * x * (x * (6 * x - 15) + 10); }
struct V3 { float x, y, z; };
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline float len(V3 a) { return sqrtf_(a.x * a.x + a.y * a.y + a.z * a.z); }
static inline V3 mix(V3 a, V3 b, float t) { return a + (b - a) * t; }
struct Q { float x, y, z, w; };
static inline Q mul(Q a, Q b) {
  return {a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
          a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z};
}
static Q axis(V3 n, float a) { float l = len(n), s = sinf_(a / 2) / (l > 1e-6f ? l : 1); return {n.x * s, n.y * s, n.z * s, cosf_(a / 2)}; }
static V3 rot(Q q, V3 v) {
  V3 u{q.x, q.y, q.z}; float d = 2 * (u.x * v.x + u.y * v.y + u.z * v.z), k = q.w * q.w - (u.x * u.x + u.y * u.y + u.z * u.z);
  V3 c{u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x};
  return u * d + v * k + c * (2 * q.w);
}
static Q nlerp(Q a, Q b, float t) {
  float d = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w, s = d < 0 ? -1.f : 1.f;
  Q r{a.x + (b.x * s - a.x) * t, a.y + (b.y * s - a.y) * t, a.z + (b.z * s - a.z) * t, a.w + (b.w * s - a.w) * t};
  float l = 1 / sqrtf_(r.x * r.x + r.y * r.y + r.z * r.z + r.w * r.w);
  return {r.x * l, r.y * l, r.z * l, r.w * l};
}
static const Q QI{0, 0, 0, 1}, QZ{0, 0, 1, 0}; // Einheit, halbe Drehung um die Tiefenachse
static unsigned seed = 7;
static float rnd() { seed = seed * 1664525u + 1013904223u; return (seed >> 8) * (1.f / 16777216.f); }
static float rs() { return rnd() * 2 - 1; }

// ---------- Bauteile ----------
// Reihenfolge = Namen in src/web/engine.js
enum Mesh { SHELF80, BACK80, SHELF40, BACK40, SIDE, FRONT, FHALF, DOOR,
            GSHELF80, GBACK80, GSHELF40, GBACK40, GSIDE,
            TUBE80, TUBE40, SEG40, SEG20, BASE, CAP, CLIPS80, CLIPS40, HFRONT, HHALF, HDOOR, HINGE, DAMPER,
            WALL, BODY, BHALF, FOOT, MESHES };
enum PartType { P_BASE, P_SEG40, P_SEG20, P_CAP, P_TUBE80, P_TUBE40, P_SHELF80, P_SHELF40, P_BACK80, P_BACK40, P_SIDE,
                P_WALL, P_WALLH, P_FLAP, P_FLAPUP, P_DRAWH, P_DRAWF, P_DOOR, P_TYPES };
//                         Leiter----------  Rohre  Flächen Rückw. Seite Wand  Fronten
static const u8 ORDER[] = {1, 1, 1, 1,       0, 0,  2, 2,   3, 3,  4,    5, 5, 6, 6, 6, 6, 6};
// Modultypen des Originalrechners
enum CellType { EMPTY, OPEN_BARE, OPEN_BACK, OPEN_SIDES, OPEN_FULL, FLAP, FLAPUP, DRAW2, DRAW1, DOORS, DOOR_L, DOOR_R };

static const float W80 = .77f, W40 = .40f, WC = .37f, PZ = .185f, Y0 = .045f, FZ = PZ + .002f;
static const int MAXC = 16, MAXR = 10, MAXP = 3200, MAXI = 700;

struct Cell { u8 type, color, mat; };               // mat: 0 Metall, 1 satiniert, 2 klar, 3 schwarz
struct Slot { u8 type, color, mat, row, col, sub, ao, wing, narrow; V3 p; Q q; };
enum State { REST, FLY, LEAVE };
struct Part {
  bool alive; u8 type, color, mat, row, col, sub, ao, wing, narrow, state, group;
  V3 home; Q hq;
  V3 rgb; float cdelay;
  float t, tc, ts, td; V3 p0, p1; Q q0, q1; float s0;
  V3 off, vel; float glow, seedv, hk;
  V3 cp; Q cq; float cs;                            // aktuelle Lage
  V3 pp; bool seen;                                 // Lage im letzten Bild, für die Bewegungsunschärfe
};
struct Grid { int cols, rows; float w[MAXC], h[MAXR]; Cell c[MAXR][MAXC]; float x0; int corner = -1; };

static Grid G;
static Part parts[MAXP]; static int nparts;
static Slot slots[MAXP]; static int nslots;
static float mtx[MESHES][MAXI][16], col[MESHES][MAXI][3], ext[MESHES][MAXI][4], velm[MESHES][MAXI][3]; static int cnt[MESHES];
static V3 curV; static float topSpeed;
static float palette[8][3];
static float events[256][5]; static int nevents;
static float openT[MAXR][MAXC], openV[MAXR][MAXC];
static float explodeT, explodeV, hoverT, hoverV, clockT;
static float io[64];                                 // Austausch mit JavaScript

static bool wallAt(const Cell &c, int side) {         // 0 links, 1 rechts
  if (c.type >= FLAP && c.type <= DOORS) return true;
  return side == 0 ? c.type == DOOR_L : c.type == DOOR_R;
}
static const Cell *at(const Grid &g, int r, int c) { return r >= 0 && c >= 0 && r < g.rows && c < g.cols && g.c[r][c].type ? &g.c[r][c] : 0; }
static int top(const Grid &g, int c) { int n = 0; if (c >= 0 && c < g.cols) for (int r = 0; r < g.rows; r++) if (g.c[r][c].type) n = r + 1; return n; }
static float levelY(const Grid &g, int r) { float y = Y0; for (int i = 0; i < r; i++) y += g.h[i]; return y; }
static float colX(const Grid &g, int c) { float x = g.x0; for (int i = 0; i < c; i++) x += g.w[i]; return x; }

// Eckmöbel: Spalten hinter dem Eckfeld laufen um 90 Grad gedreht nach vorn.
static const Q QW{0, -.70710678f, 0, .70710678f}, QWI{0, .70710678f, 0, .70710678f};
static bool wing(const Grid &g, int c) { return g.corner >= 0 && c > g.corner; }
static V3 turn(V3 v) { return {-v.z, v.y, v.x}; }
static V3 toWorld(const Grid &g, V3 p) { float xs = colX(g, g.corner + 1); return {xs - WC / 2 - p.z, p.y, PZ + (p.x - xs)}; }
static void bend(const Grid &g, int from) {
  for (int i = from; i < nslots; i++) { Slot &s = slots[i]; s.p = toWorld(g, s.p); s.q = mul(QW, s.q); s.wing = 1; }
}

static void slot(u8 t, V3 p, Q q, int r, int c, const Cell *cell = 0, int sub = 0, int ao = 0) {
  if (nslots < MAXP) slots[nslots++] = {t, cell ? cell->color : (u8)0, cell ? cell->mat : (u8)0, (u8)r, (u8)c, (u8)sub, (u8)ao, 0, 0, p, q};
}

/** Raster nach Bauteilen. Stückzahlen entsprechen der Original-Stückliste (Test: tests/engine.test.mjs). */
static void layout(const Grid &g) {
  nslots = 0;
  for (int b = 0; b <= g.cols; b++) {                // eine Leiter je Naht, geteilt mit dem Nachbarn
    int a = top(g, b - 1), d = top(g, b), n = a > d ? a : d; if (!n) continue;
    float x = colX(g, b); int from = nslots;
    slot(P_BASE, {x, Y0, 0}, QI, 0, b);
    for (int r = 0; r < n; r++) slot(g.h[r] < .3f ? P_SEG20 : P_SEG40, {x, levelY(g, r), 0}, QI, r, b);
    slot(P_CAP, {x, levelY(g, n), 0}, QI, n, b);
    if (g.corner >= 0 && b > g.corner + 1) bend(g, from);
  }
  for (int c = 0; c < g.cols; c++) {
    int n = top(g, c), from = nslots; if (!n) continue;
    bool wide = g.w[c] > .5f; float xl = colX(g, c), xr = xl + g.w[c], x = (xl + xr) / 2;
    for (int r = 0; r <= n; r++) for (int s = -1; s <= 1; s += 2) slot(wide ? P_TUBE80 : P_TUBE40, {x, levelY(g, r), s * PZ}, QI, r, c, 0, s > 0);
    for (int r = 0; r < n; r++) {
      const Cell *k = at(g, r, c); if (!k) continue;
      float y = levelY(g, r), h = g.h[r], ym = y + h / 2;
      if (!at(g, r - 1, c)) slot(wide ? P_SHELF80 : P_SHELF40, {x, y, 0}, QI, r, c, k, 0, 1);
      slot(wide ? P_SHELF80 : P_SHELF40, {x, y + h, 0}, QI, r, c, k, 1, at(g, r + 1, c) ? 3 : 2);
      if (k->type != OPEN_BARE && k->type != OPEN_SIDES) slot(wide ? P_BACK80 : P_BACK40, {x, ym, -PZ}, QI, r, c, k);
      if (k->type != OPEN_BARE && k->type != OPEN_BACK) {
        const Cell *l = at(g, r, c - 1), *rr = at(g, r, c + 1);
        bool cl = g.corner >= 0 && c == g.corner + 1, cr = g.corner >= 0 && c == g.corner - 1; // zur Ecke hin offen
        if (!cl && !(wallAt(*k, 0) && l && wallAt(*l, 1))) slot(P_SIDE, {xl + .005f, ym, 0}, QI, r, c, k, 0);
        if (!cr && !(wallAt(*k, 1) && rr && wallAt(*rr, 0))) slot(P_SIDE, {xr - .005f, ym, 0}, QZ, r, c, k, 1);
      }
      bool hinge = k->type == FLAP;
      if (wallAt(*k, 0)) slot(hinge ? P_WALLH : P_WALL, {xl + .013f, ym, 0}, QI, r, c, k, 0);
      if (wallAt(*k, 1)) slot(hinge ? P_WALLH : P_WALL, {xr - .013f, ym, 0}, QZ, r, c, k, 1);
      if (k->type == FLAP) slot(P_FLAP, {x, ym, FZ}, QI, r, c, k);
      if (k->type == FLAPUP) slot(P_FLAPUP, {x, ym, FZ}, QZ, r, c, k);
      if (k->type == DRAW1) slot(P_DRAWF, {x, ym, FZ}, QI, r, c, k);
      if (k->type == DRAW2) for (int s = 0; s < 2; s++) slot(P_DRAWH, {x, ym + (s ? .0965f : -.0965f), FZ}, QI, r, c, k, s);
      if (k->type == DOORS) for (int s = 0; s < 2; s++) slot(P_DOOR, {x + (s ? .1865f : -.1865f), ym, FZ}, s ? QZ : QI, r, c, k, s);
      if (k->type == DOOR_L) slot(P_DOOR, {x, ym, FZ}, QI, r, c, k, 0);
      if (k->type == DOOR_R) slot(P_DOOR, {x, ym, FZ}, QZ, r, c, k, 1);
      if (c == g.corner) {                           // Eckfeld: Rückwände nur, wo der Nachbar eine hat
        const Cell *a = at(g, r, c - 1), *b = at(g, r, c + 1); auto back = [](const Cell *n) { return n && n->type != OPEN_BARE && n->type != OPEN_SIDES; };
        if (back(a)) slot(P_BACK40, {x, ym, -PZ}, QI, r, c, k);
        if (back(b)) { slot(P_BACK40, {xr - WC / 2, ym, -PZ}, QI, r, c, k, 1); bend(g, nslots - 1); }
      }
    }
    if (c == g.corner) for (int i = from; i < nslots; i++) slots[i].narrow = 1;
    if (wing(g, c)) bend(g, from);
  }
}

static V3 center(const Grid &g) { int n = 0; for (int c = 0; c < g.cols; c++) { int t = top(g, c); if (t > n) n = t; } float xe = colX(g, g.corner >= 0 ? g.corner + 1 : g.cols), zl = g.corner >= 0 ? colX(g, g.cols) - xe : 0; return {(g.x0 + xe) / 2, levelY(g, n) / 2, zl / 2}; }

/** Richtung, in die ein Teil beim Zerlegen ausweicht (wie in den Referenzfilmen). */
static V3 outwardLocal(const Part &p) {
  float sx = p.sub ? 1.f : -1.f;
  switch (p.type) {
    case P_FLAP: case P_FLAPUP: case P_DRAWH: case P_DRAWF: case P_DOOR: return {0, 0, 1};
    case P_BACK80: case P_BACK40: return {0, .05f, -.85f};
    case P_SIDE: return {sx * .55f, 0, .10f};
    case P_WALL: case P_WALLH: return {sx * .16f, .0f, .34f};
    case P_SHELF80: case P_SHELF40: return {0, p.ao == 2 ? .42f : p.ao == 1 ? -.05f : .10f, .12f};
    case P_TUBE80: case P_TUBE40: return {0, .06f, p.sub ? .22f : -.22f};
    default: return {0, 0, 0};
  }
}
static V3 outward(const Part &p) { V3 o = outwardLocal(p); return p.wing ? turn(o) : o; }
static V3 paint(int c) { return {palette[c & 7][0], palette[c & 7][1], palette[c & 7][2]}; }
static void ev(int kind, V3 p, float a) { if (nevents < 256) { float *e = events[nevents++]; e[0] = kind; e[1] = p.x; e[2] = p.y; e[3] = p.z; e[4] = a; } }

static void launch(Part &p, V3 from, Q fq, float s, V3 cloud, Q cloudq, float tc, float ts, float td) {
  p.state = FLY; p.t = 0; p.p0 = from; p.q0 = fq; p.s0 = s; p.p1 = cloud; p.q1 = cloudq; p.tc = tc; p.ts = ts; p.td = td;
  p.off = p.vel = {0, 0, 0};
}

EXPORT(mem_io) float *mem_io() { return io; }
EXPORT(mem_mtx) float *mem_mtx(int k) { return mtx[k][0]; }
EXPORT(mem_col) float *mem_col(int k) { return col[k][0]; }
EXPORT(mem_ext) float *mem_ext(int k) { return ext[k][0]; }
EXPORT(mem_vel) float *mem_vel(int k) { return velm[k][0]; }
EXPORT(mem_cnt) int *mem_cnt() { return cnt; }
/** Schnellstes Teil im letzten Schritt, in Metern je Sekunde. */
EXPORT(max_speed) float max_speed() { return topSpeed; }
EXPORT(mem_events) float *mem_events() { return events[0]; }
EXPORT(max_instances) int max_instances() { return MAXI; }
EXPORT(set_palette) void set_palette(int i, float r, float g, float b) { palette[i][0] = r; palette[i][1] = g; palette[i][2] = b; }

EXPORT(grid_begin) void grid_begin(int cols, int rows, float x0) {
  G.cols = cols; G.rows = rows; G.x0 = x0; G.corner = -1;
  for (int r = 0; r < MAXR; r++) for (int c = 0; c < MAXC; c++) G.c[r][c] = {0, 0, 0};
}
EXPORT(grid_col) void grid_col(int c, int wide) { G.w[c] = wide ? W80 : W40; }
/** Spalte c ist das Eckfeld; alles dahinter läuft um die Ecke. */
EXPORT(grid_corner) void grid_corner(int c) { G.corner = c; G.w[c] = WC; }
EXPORT(grid_row) void grid_row(int r, int low) { G.h[r] = low ? .20f : .40f; }
EXPORT(grid_cell) void grid_cell(int r, int c, int type, int color, int mat) { G.c[r][c] = {(u8)type, (u8)color, (u8)mat}; }

/** Spalten rücken zusammen oder machen Platz: Teile rechts von x verschieben, sichtbar bleibt es stetig. */
EXPORT(shift_right_of) void shift_right_of(float x, float dx) {
  for (int i = 0; i < nparts; i++) if (parts[i].alive && parts[i].home.x > x) { parts[i].home.x += dx; parts[i].off.x -= dx; parts[i].p1.x += dx; }
}

/**
 * Neuen Aufbau übernehmen. mode 0: Modul (r,c) kommt aus dem Karussell, Lage in io[0..7] = Position, Drehung, Größe.
 * mode 1: Auftritt, alle Teile kommen aus dem Raum. mode 2: zügiger Umbau (Zurück, Laden).  mode 3: sofort.
 */
EXPORT(rebuild) void rebuild(int mode, int mr, int mc) {
  layout(G);
  static bool used[MAXP]; static short match[MAXP];
  for (int i = 0; i < nslots; i++) match[i] = -1;
  for (int i = 0; i < nparts; i++) used[i] = !parts[i].alive || parts[i].state == LEAVE;
  auto fits = [](const Part &p, const Slot &s) { return p.type == s.type && (p.mat > 0) == (s.mat > 0); };
  for (int i = 0; i < nslots; i++) for (int j = 0; j < nparts; j++)
    if (!used[j] && fits(parts[j], slots[i]) && len(parts[j].home - slots[i].p) < .003f && absf(parts[j].hq.x * slots[i].q.x + parts[j].hq.y * slots[i].q.y + parts[j].hq.z * slots[i].q.z + parts[j].hq.w * slots[i].q.w) > .99f) { match[i] = j; used[j] = true; break; }
  if (mode != 3) for (int i = 0; i < nslots; i++) if (match[i] < 0) { // Wanderteile: gleiche Sorte, kürzester Weg
    float best = 1.7f; int b = -1;
    for (int j = 0; j < nparts; j++) if (!used[j] && fits(parts[j], slots[i])) { float d = len(parts[j].home - slots[i].p); if (d < best) { best = d; b = j; } }
    if (b >= 0) { match[i] = b; used[b] = true; parts[b].group = 200; }
  }
  V3 cc{0, 0, 0}, O{io[0], io[1], io[2]}; Q oq{io[3], io[4], io[5], io[6]}; float os = io[7];
  if (mode == 0) { cc = {colX(G, mc) + G.w[mc] / 2, levelY(G, mr) + G.h[mr] / 2, 0}; if (wing(G, mc)) { cc = toWorld(G, cc); oq = mul(oq, QWI); } }
  V3 mid = center(G);
  for (int j = 0; j < nparts; j++) if (parts[j].alive && !used[j]) { // Ausflug
    Part &p = parts[j]; V3 o = outward(p); V3 d = o * 1.1f + (p.home - mid) * .5f + V3{rs() * .1f, .25f + rnd() * .3f, .1f};
    p.state = LEAVE; p.t = -rnd() * .08f; p.p0 = p.cp; p.q0 = p.cq; p.s0 = p.cs; p.p1 = p.cp + d; p.q1 = mul(axis({rs(), rs(), rs()}, 1.2f), p.cq);
  }
  float jitter[MAXC + 2]; V3 jv[MAXC + 2]; for (int b = 0; b < MAXC + 2; b++) { jitter[b] = rnd(); jv[b] = {rs(), rnd(), rs()}; }
  int free = 0;
  for (int i = 0; i < nslots; i++) {
    Slot &s = slots[i]; bool ladder = s.type <= P_CAP; float ord = ORDER[s.type];
    if (match[i] >= 0) {
      Part &p = parts[match[i]]; bool travel = p.group == 200; p.group = 0;
      p.color = s.color; p.mat = s.mat; p.row = s.row; p.col = s.col; p.sub = s.sub; p.ao = s.ao; p.wing = s.wing; p.narrow = s.narrow;
      if (travel) {
        p.home = s.p; p.hq = s.q; float up = ladder ? .55f : .06f;
        V3 m = mix(p.cp, s.p, .5f) + V3{0, up, ladder ? 0 : (s.type == P_BACK80 || s.type == P_BACK40 ? -.5f : .42f)};
        launch(p, p.cp, p.cq, p.cs, m, mul(axis({rs(), rs(), rs()}, ladder ? 0 : .5f), s.q), .45f, mode == 0 ? .75f + ord * .13f : .40f + ord * .05f, .45f);
      } else { p.home = s.p; p.hq = s.q; }
      continue;
    }
    while (free < MAXP && parts[free].alive) free++;
    if (free >= MAXP) break;
    Part &p = parts[free]; if (free >= nparts) nparts = free + 1;
    p = Part(); p.alive = true; p.type = s.type; p.color = s.color; p.mat = s.mat; p.row = s.row; p.col = s.col; p.sub = s.sub; p.ao = s.ao; p.wing = s.wing; p.narrow = s.narrow;
    p.home = s.p; p.hq = s.q; p.rgb = paint(s.color); p.seedv = rnd(); p.cs = 1; p.cp = s.p; p.cq = s.q;
    float j = ladder ? jitter[s.col] : p.seedv; V3 o = outward(p);
    V3 jj = ladder ? jv[s.col] : V3{rs(), rs(), rs()};
    V3 ref = mode == 0 ? cc : mid;
    V3 rel = s.p - ref; if (ladder) { rel.y = 0; o = {rel.x > 0 ? .30f : -.30f, .04f, 0}; if (p.wing) o = {0, .04f, rel.z > 0 ? .30f : -.30f}; }
    V3 cloud = s.p + V3{rel.x * .45f, rel.y * .45f, rel.z * .45f} + o * .56f + jj * .025f + V3{0, .10f, 0};
    Q cq = mul(axis(jj, (ladder ? .05f : ord < 1 ? .05f : .16f) * (.5f + j)), s.q);
    if (mode == 3) { p.state = REST; continue; }
    if (mode == 0) {
      V3 local = s.p - cc;
      launch(p, O + rot(oq, local) * os, mul(oq, s.q), os, cloud, cq, .58f + j * .16f, .92f + ord * .15f + j * .07f, .40f);
    } else {
      // Einflug von außerhalb des Bildes, waagerecht nach der Seite des Bauteils
      float far = mode == 1 ? 3.4f : 1.2f, sd = rel.x + (j - .5f) * .5f > 0 ? 1.f : -1.f;
      V3 from = cloud + V3{sd * far * (ord < 1 ? 1.2f : 1) * (.8f + .4f * j), .12f + jj.y * .25f + (ladder ? .5f : 0), (jj.z * .3f + .15f) * far * .5f};
      Q fq = mul(axis({jj.x * .4f, 1, jj.z * .3f}, sd * (ladder ? .25f : .7f)), s.q);
      if (mode == 1) launch(p, from, fq, 1.f, cloud, cq, .65f + ord * .16f + j * .22f, 1.40f + ord * .20f + j * .12f + s.row * .05f, .5f);
      else launch(p, from, fq, .3f, cloud, cq, .40f + j * .1f, .42f + ord * .07f + j * .05f, .34f);
    }
  }
  if (mode == 0) for (int i = 0; i < nparts; i++) if (parts[i].alive && parts[i].state == REST) { // Das Möbel macht Platz
    V3 d = parts[i].home - cc; float l = len(d) + .15f, f = .55f / (l * l + .35f); V3 o = outward(parts[i]);
    parts[i].vel = parts[i].vel + V3{d.x / l, d.y / l * .5f, d.z / l} * f + o * (f * .5f);
  }
}

EXPORT(set_targets) void set_targets(float explode, float hover) { explodeT = explode; hoverT = hover; }
EXPORT(jump_hover) void jump_hover(float v) { hoverT = hoverV = v; for (int i = 0; i < nparts; i++) parts[i].hk = v; }
EXPORT(set_open) void set_open(int r, int c, float v) { openT[r][c] = v; }
EXPORT(clear_open) void clear_open() { for (auto &r : openT) for (float &v : r) v = 0; }
/** Beim Einfügen links wandern die Klappenstellungen mit. */
EXPORT(shift_open) void shift_open(int from, int by) {
  for (int r = 0; r < MAXR; r++) {
    float t[MAXC], v[MAXC]; for (int c = 0; c < MAXC; c++) t[c] = v[c] = 0;
    for (int c = 0; c < MAXC; c++) { int d = c >= from ? c + by : c; if (by < 0 && c >= from && c < from - by) continue; if (d >= 0 && d < MAXC) { t[d] = openT[r][c]; v[d] = openV[r][c]; } }
    for (int c = 0; c < MAXC; c++) { openT[r][c] = t[c]; openV[r][c] = v[c]; }
  }
}

static bool isFront(u8 t) { return t >= P_FLAP; }
static void put(int k, V3 p, Q q, V3 s, V3 rgb, float a, float b, float glow, float alpha) {
  if (cnt[k] >= MAXI) return; int i = cnt[k]++; float *m = mtx[k][i];
  float xx = q.x * q.x, yy = q.y * q.y, zz = q.z * q.z, xy = q.x * q.y, xz = q.x * q.z, yz = q.y * q.z, wx = q.w * q.x, wy = q.w * q.y, wz = q.w * q.z;
  m[0] = (1 - 2 * (yy + zz)) * s.x; m[1] = 2 * (xy + wz) * s.x; m[2] = 2 * (xz - wy) * s.x; m[3] = 0;
  m[4] = 2 * (xy - wz) * s.y; m[5] = (1 - 2 * (xx + zz)) * s.y; m[6] = 2 * (yz + wx) * s.y; m[7] = 0;
  m[8] = 2 * (xz + wy) * s.z; m[9] = 2 * (yz - wx) * s.z; m[10] = (1 - 2 * (xx + yy)) * s.z; m[11] = 0;
  m[12] = p.x; m[13] = p.y; m[14] = p.z; m[15] = 1;
  col[k][i][0] = rgb.x; col[k][i][1] = rgb.y; col[k][i][2] = rgb.z;
  ext[k][i][0] = a; ext[k][i][1] = b; ext[k][i][2] = glow; ext[k][i][3] = alpha;
  velm[k][i][0] = curV.x; velm[k][i][1] = curV.y; velm[k][i][2] = curV.z;
}
static const V3 WHITE{1, 1, 1};
static void draw(const Part &p, float shade) { // Teil auf seine Meshes verteilen
  V3 s{p.cs * (p.narrow && p.type > P_CAP ? WC / W40 : 1), p.cs, p.cs}; bool glass = p.mat > 0; V3 tint = p.mat == 3 ? V3{.012f, .013f, .016f} : p.mat == 1 ? V3{.80f, .88f, .87f} : V3{.62f, .74f, .74f};
  float al = p.mat == 3 ? .86f : p.mat == 1 ? .62f : .20f, g = p.glow, up = 1, dn = 1;
  auto one = [&](int k, V3 rgb, float a = 1) { put(k, p.cp, p.cq, s, rgb, up * shade, dn * shade, g, a); };
  switch (p.type) {
    case P_BASE: one(BASE, WHITE); one(FOOT, WHITE); break;
    case P_SEG40: one(SEG40, WHITE); break;
    case P_SEG20: one(SEG20, WHITE); break;
    case P_CAP: one(CAP, WHITE); break;
    case P_TUBE80: one(TUBE80, WHITE); break;
    case P_TUBE40: one(TUBE40, WHITE); break;
    case P_SHELF80: case P_SHELF40: {
      bool w = p.type == P_SHELF80; up = p.ao & 1; dn = (p.ao & 2) ? 1 : 0;
      if (glass) { one(w ? GSHELF80 : GSHELF40, tint, al); one(w ? CLIPS80 : CLIPS40, WHITE); } else one(w ? SHELF80 : SHELF40, p.rgb); break; }
    case P_BACK80: one(glass ? GBACK80 : BACK80, glass ? tint : p.rgb, al); break;
    case P_BACK40: one(glass ? GBACK40 : BACK40, glass ? tint : p.rgb, al); break;
    case P_SIDE: one(glass ? GSIDE : SIDE, glass ? tint : p.rgb, al); break;
    case P_WALLH: { V3 h = p.cp; if (p.sub) h = h + rot(p.cq, {0, .30f * p.cs, 0}); put(HINGE, h, p.cq, s, WHITE, 1, 1, g, 1); }
      [[fallthrough]];
    case P_WALL: one(WALL, WHITE); break;
    case P_FLAP: case P_FLAPUP: one(FRONT, p.rgb); one(HFRONT, WHITE); break;
    case P_DRAWF: one(FRONT, p.rgb); one(HFRONT, WHITE); one(BODY, WHITE); break;
    case P_DRAWH: one(FHALF, p.rgb); one(HHALF, WHITE); one(BHALF, WHITE); break;
    case P_DOOR: one(DOOR, p.rgb); one(HDOOR, WHITE); break;
  }
}

/** Front öffnen: v = 0 zu, 1 offen. Dreht um das Scharnier oder zieht auf der Schiene. */
static void openPose(const Part &p, float v, V3 &pos, Q &q, Q *turned = 0) {
  auto W = [&](V3 a) { return p.wing ? turn(a) : a; }; const float hh = .1875f;
  if (p.type == P_FLAP) { Q t = axis(W({1, 0, 0}), v * 1.535f); V3 piv = W({0, -hh, -.004f}); pos = pos + piv + rot(t, piv * -1.f); q = mul(t, q); }
  if (p.type == P_FLAPUP) { Q t = axis(W({1, 0, 0}), v * -1.80f); V3 piv = W({0, hh, -.004f}); pos = pos + piv + rot(t, piv * -1.f); q = mul(t, q); if (turned) *turned = t; }
  if (p.type == P_DRAWF) pos = pos + W({0, 0, v * .285f});
  if (p.type == P_DRAWH) pos = pos + W({0, 0, v * (p.sub ? .27f : .15f)});
  if (p.type == P_DOOR) { float s = p.sub ? 1.f : -1.f, hw = .1845f; Q t = axis({0, 1, 0}, s * v * 1.75f); V3 piv = W({s * hw, 0, 0}); pos = pos + piv + rot(t, piv * -1.f); q = mul(t, q); }
}
/** Geschwindigkeit dieses Teils für die Bewegungsunschärfe merken. */
static void track(Part &p, float dt) {
  curV = p.seen && dt > 1e-5f ? (p.cp - p.pp) * (1 / dt) : V3{0, 0, 0}; p.pp = p.cp; p.seen = true; topSpeed = maxf(topSpeed, len(curV));
}

/** Ein Zeitschritt. Rückgabe: Zahl der Teile, die noch unterwegs sind. */
EXPORT(update) int update(float dt, float colorRate) {
  clockT += dt; nevents = 0; int flying = 0; topSpeed = 0;
  for (int k = 0; k < MESHES; k++) cnt[k] = 0;
  explodeV += (explodeT - explodeV) * (1 - expneg(dt * 3.2f)); if (absf(explodeV - explodeT) < .0005f) explodeV = explodeT;
  float hs = dt / 1.25f; hoverV += maxf(-hs, minf(hs, hoverT - hoverV));
  for (int r = 0; r < MAXR; r++) for (int c = 0; c < MAXC; c++) openV[r][c] += (openT[r][c] - openV[r][c]) * (1 - expneg(dt * 5.5f));
  V3 mid = center(G);
  for (int i = 0; i < nparts; i++) {
    Part &p = parts[i]; if (!p.alive) continue;
    // Farbe läuft als Welle durchs Möbel
    V3 want = paint(p.color); float wave = 1 - expneg(dt * colorRate);
    if (p.cdelay > 0) p.cdelay -= dt; else p.rgb = mix(p.rgb, want, wave);
    p.glow *= expneg(dt * 5.f);
    if (p.state == LEAVE) {
      p.t += dt; float u = clamp01(p.t / .55f), e = u * u * (3 - 2 * u);
      p.cp = mix(p.p0, p.p1, e); p.cq = nlerp(p.q0, p.q1, e); p.cs = p.s0 * (1 - u * u * u); flying++;
      if (u >= 1) { p.alive = false; continue; }
      track(p, dt); draw(p, 1 - e); continue;
    }
    auto W = [&](V3 v) { return p.wing ? turn(v) : v; };
    // Feder um die Ruhelage
    V3 a = p.off * -95.f - p.vel * 13.f; p.vel = p.vel + a * dt; p.off = p.off + p.vel * dt;
    V3 pos = p.home + p.off; Q q = p.hq; float shade = 1; V3 o = outward(p); u8 ord = ORDER[p.type];
    if (p.state == REST && isFront(p.type)) {        // Öffnen
      float v = openV[p.row][p.col];
      if (v > .0005f) {
        Q t = QI; openPose(p, v, pos, q, &t);
        if (p.type == P_FLAPUP && explodeV < .02f && p.hk < .02f) for (int s = -1; s <= 1; s += 2) { // Gasdruckdämpfer
          V3 A = p.home + W({s * .352f, -.02f, -.16f}), Bp = pos + rot(t, W({s * .352f, .055f, -.012f})), d = Bp - A; float L = len(d);
          V3 n = d * (1 / L); Q h{n.z, 0, -n.x, 1 + n.y}; // kürzeste Drehung von +y nach n
          float hl = 1 / sqrtf_(h.x * h.x + h.z * h.z + h.w * h.w); h = {h.x * hl, 0, h.z * hl, h.w * hl}; curV = {0, 0, 0};
          put(DAMPER, A, h, {1, L, 1}, WHITE, 1, 1, 0, 1);
        }
      }
    }
    if (isFront(p.type)) {                           // Bullet Time: Fronten schweben kurz vor dem Einrasten
      float st = p.seedv * .35f, k = smooth((hoverV * 1.35f - st));
      if (hoverT < .5f && p.hk > .02f && k <= .02f && p.state == REST) { ev(6, p.home, .8f); p.glow = 1; p.vel = p.vel + W({0, 0, -.25f}); }
      p.hk = k;
      if (k > 0) {
        float hy = p.home.y > mid.y ? 1.f : -1.f, hx = p.home.x > mid.x ? 1.f : -1.f, w = clockT * .8f + p.seedv * 6;
        float up = hx > 0 ? (hy > 0 ? .035f : -.035f) : (hy > 0 ? -.045f : -.075f);
        pos = pos + W(V3{hx * .035f + (hx > 0 ? .04f : 0), up + sinf_(w) * .006f, .27f + (hx < 0 ? .05f : 0) + (hy < 0 ? .03f : 0) + cosf_(w * .7f) * .008f}) * k;
        q = mul(axis(W({.5f, hx * .7f, .2f * hx}), k * (.045f + .012f * sinf_(w * .9f))), q); shade = 1 - k * .5f;
      }
    }
    float ex = smooth(explodeV * 1.7f - .7f * (1 - ord / 6.f)); // Fronten zuerst, Leitern zuletzt
    if (ex > 0) {
      V3 rel = p.home - mid; bool lad = p.type <= P_CAP; float w = clockT * .5f + p.seedv * 6;
      V3 d{rel.x * .42f, lad ? .06f : (p.home.y) * .34f + .02f, G.corner >= 0 ? rel.z * .42f : 0}; d = d + o * .62f;
      if (!lad) d = d + V3{0, sinf_(w) * .008f, 0};
      pos = pos + d * ex; shade *= 1 - .85f * ex;
      if (!lad) q = mul(axis({p.type >= P_BACK80 ? sinf_(p.seedv * 40) * .3f : 0, sinf_(p.seedv * 90), 0}, ex * (.05f + .03f * sinf_(w * .8f))), q);
    }
    p.cs = 1;
    if (p.state == FLY) {
      flying++; p.t += dt; float drift = p.t * 1.3f + p.seedv * 6;
      V3 cl = p.p1 + V3{0, sinf_(drift) * .012f, 0}; Q cq = mul(axis({0, 1, .3f}, sinf_(drift * .6f) * .07f), p.q1);
      if (p.t < p.ts) {
        float u = smooth(p.t / p.tc); V3 m = mix(p.p0, cl, .5f) + V3{0, .10f, .18f};
        V3 A = mix(p.p0, m, u), Bq = mix(m, cl, u); p.cp = mix(A, Bq, u); p.cq = nlerp(p.q0, cq, u); p.cs = p.s0 + (1 - p.s0) * u; shade = 1 - u;
      } else {
        float u = clamp01((p.t - p.ts) / p.td), e = u * u * (3 - 2 * u); e = e * .35f + (1 - (1 - u) * (1 - u) * (1 - u)) * .65f;
        V3 in = o; if (p.type <= P_CAP) in = {0, .5f, 0}; if (p.type == P_TUBE80 || p.type == P_TUBE40) in = W({p.seedv > .5f ? .9f : -.9f, 0, 0}); // Rohre schieben sich seitlich ein
        V3 dock = pos + in * .26f, A = mix(cl, dock, e), Bq = mix(dock, pos, e);
        p.cp = mix(A, Bq, e); p.cq = nlerp(cq, q, smooth(u * 1.15f)); shade *= u;
        if (u >= 1) {                                // eingerastet
          p.state = REST; p.glow = 1; ev(ord, p.home, ord >= 5 ? 1.f : .55f);
          V3 n = in * (-1.f / (len(in) + .01f)); p.vel = p.vel + n * .16f;
          for (int j = 0; j < nparts; j++) if (j != i && parts[j].alive && parts[j].state == REST) {
            float d = len(parts[j].home - p.home); if (d < .5f) parts[j].vel = parts[j].vel + n * (.035f * (1 - d * 2));
          }
        }
      }
    } else { p.cp = pos; p.cq = q; }
    track(p, dt); draw(p, clamp01(shade));
  }
  while (nparts > 0 && !parts[nparts - 1].alive) nparts--;
  return flying;
}
EXPORT(event_count) int event_count() { return nevents; }
/** Farbwelle: Verzögerung nach Abstand zum Startpunkt. */
EXPORT(color_wave) void color_wave(float x, float y, float speed) {
  for (int i = 0; i < nparts; i++) { V3 d = parts[i].home - V3{x, y, PZ}; parts[i].cdelay = len(d) / speed; }
}
EXPORT(pulse_cell) void pulse_cell(int r, int c, float v) {
  for (int i = 0; i < nparts; i++) if (parts[i].alive && parts[i].row == r && parts[i].col == c && parts[i].type > P_TUBE40) parts[i].glow = maxf(parts[i].glow, v);
}
/** Das Möbel weicht einem Punkt federnd aus, etwa wenn ein Modul am Magneten einrastet. */
EXPORT(nudge) void nudge(float x, float y, float z, float f) {
  for (int i = 0; i < nparts; i++) if (parts[i].alive && parts[i].state == REST) { V3 d = parts[i].home - V3{x, y, z}; float l = len(d) + .12f; parts[i].vel = parts[i].vel + d * (f / (l * (l * l * 2 + .5f))); }
}
/**
 * Einzelmodul ohne Bewegung, für das Karussell. Danach stehen die Matrizen in den Ausgabepuffern.
 * which 0: alles, 1: ohne Fronten, 2 und 3: nur die erste oder zweite Front, v weit geöffnet. Rückgabe: Zahl der Fronten.
 */
EXPORT(thumb) int thumb(int type, int wide, int color, int mat, int which, float v) {
  static Grid g; g.cols = g.rows = 1; g.w[0] = wide ? W80 : W40; g.h[0] = .40f; g.x0 = -g.w[0] / 2; g.c[0][0] = {(u8)type, (u8)color, (u8)mat};
  layout(g); for (int k = 0; k < MESHES; k++) cnt[k] = 0;
  int fronts = 0; curV = {0, 0, 0};
  for (int i = 0; i < nslots; i++) {
    Slot &s = slots[i]; bool f = isFront(s.type); int n = f ? 2 + fronts++ : 1; if (which && which != n) continue;
    Part p = Part(); p.type = s.type; p.mat = s.mat; p.sub = s.sub; p.ao = s.ao; p.rgb = WHITE; p.cp = s.p - V3{0, Y0 + .20f, 0}; p.cq = s.q; p.cs = 1;
    if (f && v > 0) openPose(p, v, p.cp, p.cq); draw(p, 1);
  }
  return fronts;
}
/** Strahl gegen alle Module. Rückgabe: Reihe*32+Spalte oder -1. */
EXPORT(pick) int pick(float ox, float oy, float oz, float dx, float dy, float dz) {
  float best = 1e9f; int hit = -1; float xs = G.corner >= 0 ? colX(G, G.corner + 1) : 0;
  for (int r = 0; r < G.rows; r++) for (int c = 0; c < G.cols; c++) if (G.c[r][c].type) {
    bool wg = wing(G, c); // Strahl in die gerade Reihe zurückdrehen
    float O[3] = {wg ? oz - PZ + xs : ox, oy, wg ? xs - WC / 2 - ox : oz}, D[3] = {wg ? dz : dx, dy, wg ? -dx : dz};
    float ex = openV[r][c] > .2f ? .22f : 0, lo[3] = {colX(G, c), levelY(G, r), -PZ}, hi[3] = {lo[0] + G.w[c], lo[1] + G.h[r], PZ + .01f + ex + hoverV * .3f}, a = 0, b = 1e9f;
    for (int k = 0; k < 3; k++) { float inv = 1 / (absf(D[k]) < 1e-7f ? 1e-7f : D[k]), t0 = (lo[k] - O[k]) * inv, t1 = (hi[k] - O[k]) * inv; if (t0 > t1) { float t = t0; t0 = t1; t1 = t; } a = maxf(a, t0); b = minf(b, t1); }
    if (a <= b && a < best) { best = a; hit = r * 32 + c; }
  }
  return hit;
}
/** io[0..5]: Hüllkasten min/max des Zielaufbaus. */
EXPORT(bounds) void bounds() {
  V3 m = center(G); io[0] = G.x0; io[3] = colX(G, G.corner >= 0 ? G.corner + 1 : G.cols); io[1] = 0; io[4] = m.y * 2 + .016f; io[2] = -PZ; io[5] = PZ + .03f + (G.corner >= 0 ? colX(G, G.cols) - colX(G, G.corner + 1) : 0);
}
/** Zahl der sichtbaren Teile je Sorte, für den Abgleich mit der Stückliste. */
EXPORT(count_type) int count_type(int t) { int n = 0; for (int i = 0; i < nparts; i++) if (parts[i].alive && parts[i].state != LEAVE && parts[i].type == t) n++; return n; }

extern "C" void *memset(void *d, int c, __SIZE_TYPE__ n) { u8 *p = (u8 *)d; while (n--) *p++ = (u8)c; return d; }
extern "C" void *memcpy(void *d, const void *s, __SIZE_TYPE__ n) { u8 *p = (u8 *)d; const u8 *q = (const u8 *)s; while (n--) *p++ = *q++; return d; }
