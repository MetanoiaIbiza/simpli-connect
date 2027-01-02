// SIMPLI Connect: Baukern in C++, läuft als WebAssembly im Browser.
//
// Aus dem Raster (Spalten, Ebenen, Modultypen) entstehen echte Bauteile: Leitern,
// Rohre, Flächen, Funktionswände, Fronten. Benachbarte Module teilen sich Leiter,
// Rohre und Boden. Beim Umbau vergleicht der Kern alten und neuen Aufbau:
// was passt, bleibt; was woanders gebraucht wird, wandert; der Rest fliegt ein
// oder aus. Leitern sind dabei immer ein ganzes, fertiges Teil samt Sprossen, Füßen
// und Kappen. Verbinder rasten ein, Schrauben drehen sich ein. Jeden Frame schreibt
// er alle Matrizen direkt in den Speicher, aus dem die Grafikkarte liest.
//
// Maße und Lagen stammen aus den CAD-Dateien: Raster 75 oder 38 cm breit, 38 cm hoch und tief.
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
static const Q QI{0, 0, 0, 1}, QZ{0, 0, 1, 0}, QY{0, 1, 0, 0}; // Einheit, halbe Drehung um die Tiefenachse und um die Hochachse
static inline Q conj(Q q) { return {-q.x, -q.y, -q.z, q.w}; }
static inline bool same(Q a, Q b) { return absf(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w) > .99f; }
static unsigned seed = 7;
static float rnd() { seed = seed * 1664525u + 1013904223u; return (seed >> 8) * (1.f / 16777216.f); }
static float rs() { return rnd() * 2 - 1; }

// ---------- Bauteile ----------
// Reihenfolge = Namen in src/web/engine.js
enum Mesh { SHELF80, BACK80, SHELF40, BACK40, SIDE, FRONT, FHALF, DOOR, BODY, WALL, HOLES,
            GSHELF80, GBACK80, GSHELF40, GBACK40, GSIDE,
            TUBE80, TUBE80D, TUBE40, SEG40, SEG20, BASE, CAP, PLUG, CONN, CIN, COUT, HEAD, THREAD,
            CLIPS80, CLIPB80, CLIPS40, CLIPB40, CLIPG, HFRONT, HHALF, HDOOR, STRIP, LOCK,
            PLATE, PLATER, BAR, JOINT, BRACKET, HINGE, CUP, CLAMP, STAY, SLIDEO, SLIDEC, SLIDEI, FOOT, ROLLC, ROLLB, BRAKEB, PLATEC, PLATEB, MESHES };
enum PartType { P_BASE, P_SEG40, P_SEG20, P_CAP, P_TUBE80, P_TUBE40, P_SHELF80, P_SHELF40, P_BACK80, P_BACK40, P_SIDE,
                P_WALL, P_FLAP, P_FLAPUP, P_DRAWH, P_DRAWF, P_DOOR, P_TYPES };
//                         Leiter----------  Rohre  Flächen Rückw. Seite Wand Fronten
static const u8 ORDER[] = {1, 1, 1, 1,       0, 0,  2, 2,   3, 3,  4,    5,   6, 6, 6, 6, 6};
// Modultypen des Originalrechners
enum CellType { EMPTY, OPEN_BARE, OPEN_BACK, OPEN_SIDES, OPEN_FULL, FLAP, FLAPUP, DRAW2, DRAW1, DOORS, DOOR_L, DOOR_R, DOORS_KEY, DOOR_KEY };
// Kennung in Slot.ao: Schienen tragen Schrauben und Verbinder, Funktionswände ihren Beschlag
enum { SCREW_L = 1, SCREW_R = 2, STUD = 4, ROUND = 8, ROUND_R = 16, OUTER = 32, OUTER_R = 64, TEE = 128, TEE_R = 256, BORE = 512, BORE_R = 1024 }; // BORE: durchbohrt für den Schenkel, der am linken Ende ohne Eckfeld anschließt
// Kennung je Spalte, wie in src/web/chain.js: Eckfeld; hängt links oder rechts ohne eigene Leiter an einer Ecke, dort geht es nach außen oder ohne Eckfeld weiter; trägt links oder rechts vor der Front einen direkten Anschluss.
// Die sechs Kennungen der Ecke stehen in Slot.ao in derselben Folge, zwei Stellen weiter.
enum { FIELD = 1, HANG_L = 2, HANG_R = 4, OUT_L = 8, OUT_R = 16, DIR_L = 32, DIR_R = 64, HOST_L = 128, HOST_R = 256, AT_CORNER = 126 };
enum { SLIDES1 = 1, SLIDES2, FLAPS_DOWN, FLAPS_UP, HINGES };

static const float W80 = .75f, W40 = .38f, WC = W40, PZ = .19f, FZ = .19f, HIGH = .38f, LOW = .20f;
// Füße: 0 schwarz, 1 verchromter Stellfuß, 2 Rolle. LIFT: so viel höher steht das Möbel darauf. Y0: Achse der untersten Rohre über dem Boden
static const float LOWEST = .0473f, LIFT[] = {0, .0282f, .0427f};
static int feet = 0; static float Y0 = LOWEST;
static const float PULL = .285f, PULL_U = .27f, PULL_L = .15f;       // Auszug der Schubladen
static const int MAXC = 24, MAXR = 10, MAXP = 5200;     // Spalten samt Eckfeldern, Ebenen, Teile. Beim Laden steht kurz das alte neben dem neuen Möbel
/** So oft kommt eine Sorte höchstens vor, wenn alle Fächer dasselbe Modul haben (Test: tests/engine.test.mjs) */
static constexpr int most(int k) {
  const int cells = MAXC * MAXR, seams = MAXC + 1, levels = MAXC * (MAXR + 1);
  switch (k) {
    case SHELF80: case SHELF40: case GSHELF80: case GSHELF40: case CLIPS80: case CLIPS40: return levels;
    case BACK80: case BACK40: case GBACK80: case GBACK40: case CLIPB80: case CLIPB40: return cells + MAXR * MAXC / 2; // ein Eckfeld kann zwei haben
    case TUBE80: return levels * 2; case TUBE80D: return (MAXR + 1) * MAXC / 2; case TUBE40: return cells * 4; // als Gasfeder je Klappe viermal
    case CONN: case HEAD: case THREAD: return levels * 4;
    case CIN: case COUT: return (MAXR + 1) * MAXC / 2;
    case SEG40: return seams * MAXR; case SEG20: case BASE: case CAP: return seams; case PLUG: case FOOT: case ROLLC: case ROLLB: case BRAKEB: case PLATEC: case PLATEB: return seams * 2;
    case FRONT: case HFRONT: case LOCK: case PLATE: case PLATER: return cells;
    case STRIP: case HINGE: case CUP: case CLAMP: case SLIDEO: case SLIDEC: case SLIDEI: return cells * 4;
    case BAR: return cells * 8; case JOINT: return cells * 16;
    default: return cells * 2;                       // Seiten, Funktionswände, Türen, halbe Fronten, Schubkästen, Winkel, Dämpferhalter
  }
}
/** Alle Sorten liegen hintereinander in einem Puffer, jede mit einem Viertel Reserve für Teile, die gerade gehen. Füße und Kappen haben doppelt Platz, weil beim Tauschen die alte und die neue Leiter zugleich da sind. */
static constexpr struct Share { int from[MESHES + 1]; } share = [] { Share s{}; for (int k = 0; k < MESHES; k++) { int n = most(k); s.from[k + 1] = s.from[k] + (n < 100 ? n * 2 : n * 5 / 4) + 16; } return s; }();
static const int MAXI = share.from[MESHES];

struct Cell { u8 type, color, mat, low; };          // mat: 0 Metall, 1 satiniert, 2 klar, 3 schwarz. low: 20er-Aufsatz, immer das oberste Fach seiner Spalte
struct Slot { u8 type, color, mat, row, col, sub, wing; short ao; V3 p; Q q; u8 kit, unit; }; // wing: Vierteldrehungen der Reihe, kit: Größe der Leiter, unit: 0 Leiter, ab 1 die Aufsätze darüber
enum State { REST, FLY, LEAVE };
struct Part {
  bool alive; u8 type, color, mat, row, col, sub, wing, state, group; short ao;
  V3 home; Q hq;
  V3 rgb; float cdelay;
  float t, tc, ts, td; V3 p0, p1; Q q0, q1; float s0;
  V3 off, vel; float glow, seedv, hk;
  V3 cp; Q cq; float cs;                            // aktuelle Lage
  V3 pp, po; bool seen;                             // zuletzt berechnete Lage und die im Bild davor, für die Geschwindigkeit
  float ex, sep, fix, sl, sr;                       // zerlegt, Kleinteile abgehoben, Fortschritt des Verschraubens, Schraube links und rechts
  Q hq2; float flip;                                // Seitenwand dreht sich um, sobald ein Nachbar andockt
  V3 arm, in, out; u8 kit, unit, spare, foot, was; float fw; bool lead, swap, dealt;  // Leiter: Abstand zum Drehpunkt ihres Flugs, Richtung beim Andocken und beim Gehen, Größe, 0 ganze Leiter oder ab 1 der Aufsatz darüber, übrig (siehe unten), Füße, die vorigen und Zeit bis zum fertigen Wechsel, meldet das Andocken, löst eine andere ab. dealt: kommt aus dem Karussell
};
/** Eine gerade Reihe von Spalten: from bis vor to, t Vierteldrehungen, left: links der Grundreihe. X: linker Rand in der Abwicklung, (x, z): derselbe Punkt im Raum */
struct Run { short from, to; u8 t, left; float X, x, z; };
struct Grid { int cols, rows; float w[MAXC]; Cell c[MAXR][MAXC]; float x0; int nrun; Run run[MAXC + 1]; u8 rn[MAXC]; short fl[MAXC]; }; // rn: Nummer der Reihe je Spalte, fl: Kennung je Spalte

static Grid G;
static Part parts[MAXP]; static int nparts;
static Slot slots[MAXP]; static int nslots;
static float mtx[MAXI][16], col[MAXI][3], ext[MAXI][4], velm[MAXI][3]; static int cnt[MESHES];
static V3 curV; static float topSpeed, lastDt; static bool carried; // carried: carry hat Teile verschoben, seitdem ist keine Zeit vergangen
static float palette[8][3];
static float events[256][5]; static int nevents;
static float openT[MAXR][MAXC], openV[MAXR][MAXC];
static float explodeT, explodeV, hoverT, hoverV, clockT;
static float io[64];                                 // Austausch mit JavaScript

static bool wallAt(const Cell &c, int side) {         // 0 links, 1 rechts
  if ((c.type >= FLAP && c.type <= DOORS) || c.type == DOORS_KEY) return true;
  return side == 0 ? c.type == DOOR_L || c.type == DOOR_KEY : c.type == DOOR_R;
}
static bool hasSides(const Cell &c) { return c.type != OPEN_BARE && c.type != OPEN_BACK; }
static bool hasBack(const Cell &c) { return c.type != OPEN_BARE && c.type != OPEN_SIDES; }
static const Cell *at(const Grid &g, int r, int c) { return r >= 0 && c >= 0 && r < g.rows && c < g.cols && g.c[r][c].type ? &g.c[r][c] : 0; }
static int top(const Grid &g, int c) { int n = 0; if (c >= 0 && c < g.cols) for (int r = 0; r < g.rows; r++) if (g.c[r][c].type) n = r + 1; return n; }
static float cellH(const Cell &c) { return c.low ? LOW : HIGH; }
/** Höhe der Ebene r in Spalte c. Jede Spalte hat ihre eigene: Unter einem Aufsatz stehen nur ganze Fächer, über ihm nichts mehr. */
static float levelY(const Grid &g, int r, int c) { const Cell *k = at(g, r - 1, c); return Y0 + r * HIGH - (k && k->low ? HIGH - LOW : 0); }
/** Höhe einer Spalte in Schritten von 20 cm */
static int tall(const Grid &g, int c) { int n = top(g, c); return n * 2 - (n && g.c[n - 1][c].low); }
static float colX(const Grid &g, int c) { float x = g.x0; for (int i = 0; i < c; i++) x += g.w[i]; return x; }

// Eckmöbel: Gerechnet wird in einer abgewickelten Reihe. An jeder Ecke biegt sie um 90 Grad ab, nach vorn oder nach hinten. Wo die Reihen stehen, rechnet src/web/chain.js aus.
static const Q QW{0, -.70710678f, 0, .70710678f}, QWI{0, .70710678f, 0, .70710678f}, QX{1, 0, 0, 0};
/** T-Verbinder an der Leiter, vorn und hinten, linkes und rechtes Ende eines Rohrs: Die lange Rinne liegt am senkrechten Holm, die kurze auf der Sprosse, also vorn nach hinten und hinten nach vorn (Film „Gestell 02“) */
static const Q TFL{.5f, .5f, .5f, .5f}, TBL{-.5f, .5f, -.5f, .5f}, TFR{.5f, -.5f, -.5f, .5f}, TBR{-.5f, -.5f, .5f, .5f};
/** Drehung und Laufrichtung nach t Vierteldrehungen */
static const Q QT[] = {{0, 0, 0, 1}, {0, -.70710678f, 0, .70710678f}, {0, 1, 0, 0}, {0, .70710678f, 0, .70710678f}};
static const float HX[] = {1, 0, -1, 0}, HZ[] = {0, 1, 0, -1};
static const Run &run(const Grid &g, int c) { return g.run[g.rn[c]]; }
static bool bent(const Grid &g) { return g.nrun > 1; }
static V3 turn(V3 v, int t) { return t == 1 ? V3{-v.z, v.y, v.x} : t == 2 ? V3{-v.x, v.y, -v.z} : t == 3 ? V3{v.z, v.y, -v.x} : v; }
static V3 toWorld(const Run &w, V3 p) { float u = p.x - w.X; return {w.x + HX[w.t] * u - HZ[w.t] * p.z, p.y, w.z + HZ[w.t] * u + HX[w.t] * p.z}; }
static void bend(const Run &w, int from) {
  if (!w.t && w.x == w.X && w.z == 0) return;
  for (int i = from; i < nslots; i++) { Slot &s = slots[i]; s.p = toWorld(w, s.p); s.q = mul(QT[w.t], s.q); s.wing = w.t; }
}

static void slot(u8 t, V3 p, Q q, int r, int c, const Cell *cell = 0, int sub = 0, int ao = 0) {
  if (nslots < MAXP) slots[nslots++] = {t, cell ? cell->color : (u8)0, cell ? cell->mat : (u8)0, (u8)r, (u8)c, (u8)sub, 0, (short)ao, p, q};
}

enum Way { AHEAD, SIDEWAYS, ABOVE };                 // Weg einer Leiter an ihren Platz: zwischen zwei Modulen von vorn, außen von der Seite, innen an der Ecke von oben
static struct Rungs { short from, n; signed char way, side; } rungs[MAXC + 2]; // Leiter je Naht: ihre Stücke in slots, von unten nach oben. side: freie Seite, -1 links, 1 rechts
/** Größen in Schritten von 20 cm. Ganze Leitern sind 2, 4, 6, 8 und 10, dazu die Sonderleitern 3 und 5. Über 200 cm sitzen 40er-Aufbaumodule. */
static const int EXT40 = 22;

/** Raster nach Bauteilen. Stückzahlen entsprechen der Original-Stückliste (Test: tests/engine.test.mjs). */
static void layout(const Grid &g) {
  nslots = 0; for (Rungs &l : rungs) l = {0, 0, 0, 0};
  for (int b = 0; b <= g.cols; b++) {                // eine Leiter je Naht, geteilt mit dem Nachbarn
    int a = tall(g, b - 1), d = tall(g, b), size = a > d ? a : d, hc = a > d ? b - 1 : b, n = top(g, hc); if (!size) continue; // Höhen in Schritten von 20 cm, hc: die höhere Spalte
    // Die Löcher gehen quer durch die Leiter. Vertieft ist die Seite, von der die Schraube kommt, also die freie. Hat sie zwei gleich hohe Nachbarn (sub = 1), passt beides.
    bool hl = b && g.fl[b - 1] & HANG_R, hr = b < g.cols && g.fl[b] & HANG_L; // an einer Ecke hängt eine der beiden Spalten nur an, die Leiter gehört zur anderen
    int l = hl ? 0 : a, r1 = hr ? 0 : d; Q q = l < r1 ? QY : QI;
    float x = colX(g, b); int from = nslots;
    // Welche Leiter hierher gehört, sagt die Stückliste (reference-bom.mjs): eine ganze bis 200 cm, darüber 40er-Aufbaumodule. Trägt die Spalte einen 20er-Aufsatz, wird aus 40 die ganze Leiter 60 und aus 80 die ganze 100. Wo er sitzen darf, regelt fitsLow in design.js.
    int high = size / 2, whole = high > 5 ? 5 : high, plus = size & 1, own = whole + plus;
    auto rung = [&](u8 t, int r, int u) { slot(t, {x, levelY(g, r, hc), 0}, q, r, b, 0, l == r1); Slot &s = slots[nslots - 1]; s.unit = (u8)u; s.kit = (u8)(!u ? whole * 2 + plus : EXT40); };
    rung(P_BASE, 0, 0); for (int r = 0; r < n; r++) rung(r < high ? P_SEG40 : P_SEG20, r, r < own ? 0 : r - own + 1); rung(P_CAP, n, n > own ? n - own : 0);
    bool nook = b && b < g.cols && g.rn[b - 1] == g.rn[b] && (g.fl[b - 1] | g.fl[b]) & FIELD; rungs[b] = {(short)from, (short)(nslots - from), (signed char)(nook ? ABOVE : l && r1 ? AHEAD : SIDEWAYS), (signed char)(l ? 1 : -1)};
    bend(run(g, b < g.cols && !hr ? b : b - 1), from);
  }
  for (int c = 0; c < g.cols; c++) {
    int n = top(g, c), from = nslots; if (!n) continue;
    bool wide = g.w[c] > .5f; float xl = colX(g, c), xr = xl + g.w[c], x = (xl + xr) / 2; const Run &w = run(g, c); int fl = g.fl[c];
    bool after = fl & HANG_L, before = fl & HANG_R; // hängt an einer Ecke
    int pl = c > w.from ? c - 1 : -1, pr = c + 1 < w.to ? c + 1 : -1, nl = top(g, pl), nr = top(g, pr); // Nachbarn in derselben Reihe
    for (int r = 0; r <= n; r++) {                   // Rohre: außen eine Schraube, zum Nachbarn ein gemeinsamer Bolzen, an der Ecke runde Verbinder
      float y = levelY(g, r, c); auto meets = [&](int m, int o) { return m && r <= m && absf(levelY(g, r, o) - y) < .001f; }; // hat der Nachbar auf dieser Höhe auch ein Rohr?
      int hw = (after ? 0 : meets(nl, pl) ? STUD : SCREW_L) | (before || meets(nr, pr) ? 0 : SCREW_R) | (fl & AT_CORNER) << 2;
      auto bore = [&](int o, int dir, int out, int s) { return o >= 0 && o < g.cols && g.fl[o] & dir && r <= top(g, o) && (g.fl[o] & out ? -1 : 1) == s; }; // Schließt hier ohne Eckfeld ein Schenkel an, nach innen vorn, nach außen hinten?
      for (int s = -1; s <= 1; s += 2) slot(wide ? P_TUBE80 : P_TUBE40, {x, y, s * PZ}, QI, r, c, 0, s > 0, hw | (bore(c - 1, DIR_R, OUT_R, s) ? BORE : 0) | (bore(c + 1, DIR_L, OUT_L, s) ? BORE_R : 0));
    }
    for (int r = 0; r < n; r++) {
      const Cell *k = at(g, r, c); if (!k) continue;
      float y = levelY(g, r, c), h = cellH(*k), ym = y + h / 2;
      bool two = k->type == DOORS || k->type == DOORS_KEY, shutL = two && fl & HOST_L && r < top(g, c - 1), shutR = two && fl & HOST_R && r < top(g, c + 1); // vor dieser Tür steht der andere Schenkel, sie entfällt samt Scharnierwand
      if (!at(g, r - 1, c)) slot(wide ? P_SHELF80 : P_SHELF40, {x, y, 0}, QI, r, c, k, 0, 1);
      slot(wide ? P_SHELF80 : P_SHELF40, {x, y + h, 0}, QI, r, c, k, 1, at(g, r + 1, c) ? 3 : 2);
      if (hasBack(*k)) slot(wide ? P_BACK80 : P_BACK40, {x, ym, -PZ}, QI, r, c, k);
      if (hasSides(*k)) {                            // glatte Seite nach außen; stehen zwei Rücken an Rücken, sieht jedes Fach seine glatte
        const Cell *l = at(g, r, pl), *rr = at(g, r, pr);
        bool cl = after || (pl >= 0 && g.fl[pl] & FIELD), cr = before || (pr >= 0 && g.fl[pr] & FIELD); // zur Ecke hin offen
        if (!cl && !(wallAt(*k, 0) && l && wallAt(*l, 1))) slot(P_SIDE, {xl, ym, 0}, l && hasSides(*l) ? QZ : QI, r, c, k, 0);
        if (!cr && !(wallAt(*k, 1) && rr && wallAt(*rr, 0))) slot(P_SIDE, {xr, ym, 0}, rr && hasSides(*rr) ? QI : QZ, r, c, k, 1);
      }
      int fit = k->type == DRAW1 ? SLIDES1 : k->type == DRAW2 ? SLIDES2 : k->type == FLAP ? FLAPS_DOWN : k->type == FLAPUP ? FLAPS_UP : HINGES;
      // Links und rechts steht dasselbe Blech aufrecht, rechts um die Hochachse gedreht: glatte Seite ins Fach, Fenster der Klemmschrauben oben
      if (wallAt(*k, 0) && !shutL) slot(P_WALL, {xl, ym, 0}, QI, r, c, k, 0, fit);
      if (wallAt(*k, 1) && !shutR) slot(P_WALL, {xr, ym, 0}, QY, r, c, k, 1, fit);
      if (k->type == FLAP) slot(P_FLAP, {x, ym, FZ}, QI, r, c, k);
      if (k->type == FLAPUP) slot(P_FLAPUP, {x, ym, FZ}, QZ, r, c, k);
      if (k->type == DRAW1) slot(P_DRAWF, {x, ym, FZ}, QI, r, c, k);
      if (k->type == DRAW2) for (int s = 0; s < 2; s++) slot(P_DRAWH, {x, ym + .0015f + (s ? .09175f : -.09175f), FZ}, QI, r, c, k, s);
      if (two) for (int s = 0; s < 2; s++) if (!(s ? shutR : shutL)) slot(P_DOOR, {x + (s ? .1837f : -.1837f), ym, FZ}, s ? QZ : QI, r, c, k, s, k->type == DOORS_KEY && (!s || shutL));
      if (k->type == DOOR_L || k->type == DOOR_KEY) slot(P_DOOR, {x, ym, FZ}, QI, r, c, k, 0, k->type == DOOR_KEY);
      if (k->type == DOOR_R) slot(P_DOOR, {x, ym, FZ}, QZ, r, c, k, 1);
      if (fl & FIELD) { const Cell *b = at(g, r, pl >= 0 ? pl : pr); if (b && hasBack(*b)) slot(P_BACK40, {x, ym, -PZ}, QI, r, c, k); } // Eckfeld: Rückwände nur, wo der Nachbar eine hat
    }
    bend(w, from);
    if (fl & FIELD) { int o = c + 1 < g.cols && g.fl[c + 1] & HANG_L ? c + 1 : c - 1; // die zweite verlängert die Rückwand der Reihe um die Ecke
      for (int r = 0; r < n; r++) { const Cell *k = at(g, r, c), *b = at(g, r, o); if (k && b && hasBack(*b)) { slot(P_BACK40, {x, levelY(g, r, c) + cellH(*k) / 2, -PZ}, QI, r, c, k, 1); bend(run(g, o), nslots - 1); } } }
  }
}

struct Plan { float x0, x1, z0, z1; };
/** Standfläche der Reihe w */
static Plan plan(const Grid &g, const Run &w) { float l = colX(g, w.to) - w.X, x = w.x + HX[w.t] * l, z = w.z + HZ[w.t] * l, a = w.t & 1 ? PZ : 0, b = PZ - a; return {minf(w.x, x) - a, maxf(w.x, x) + a, minf(w.z, z) - b, maxf(w.z, z) + b}; }
/** Standfläche des ganzen Möbels. Hinten steht es immer auf -PZ */
static Plan plan(const Grid &g) { Plan p = plan(g, g.run[0]); for (int i = 1; i < g.nrun; i++) { Plan q = plan(g, g.run[i]); p = {minf(p.x0, q.x0), maxf(p.x1, q.x1), minf(p.z0, q.z0), maxf(p.z1, q.z1)}; } return p; }
static V3 center(const Grid &g) { float y = Y0; for (int c = 0; c < g.cols; c++) y = maxf(y, levelY(g, top(g, c), c)); Plan p = plan(g); return {(p.x0 + p.x1) / 2, y / 2, (p.z0 + p.z1) / 2}; }

/** Richtung, in die ein Teil beim Zerlegen ausweicht (wie in den Referenzfilmen). */
static V3 outwardLocal(const Part &p) {
  float sx = p.sub ? 1.f : -1.f;
  switch (p.type) {
    case P_FLAP: case P_FLAPUP: case P_DRAWH: case P_DRAWF: case P_DOOR: return {0, 0, 1};
    case P_BACK80: case P_BACK40: return {0, .05f, -.85f};
    case P_SIDE: return {sx * .55f, 0, .10f};
    case P_WALL: return {-sx * .16f, 0, .34f};      // ins eigene Fach: Zwei Wände an einer Leiter gehen auseinander statt durcheinander
    case P_SHELF80: case P_SHELF40: return {0, p.ao == 2 ? .42f : p.ao == 1 ? -.05f : .10f, .12f};
    case P_TUBE80: case P_TUBE40: return {0, .06f, p.sub ? .22f : -.22f};
    default: return {0, 0, 0};
  }
}
static V3 outward(const Part &p) { return turn(outwardLocal(p), p.wing); }
static V3 paint(int c) { return {palette[c & 7][0], palette[c & 7][1], palette[c & 7][2]}; }
static void ev(int kind, V3 p, float a) { if (nevents < 256) { float *e = events[nevents++]; e[0] = kind; e[1] = p.x; e[2] = p.y; e[3] = p.z; e[4] = a; } }

static inline bool ladder(u8 type) { return type <= P_CAP; }
/** Leiterstücke, die nicht mehr zum Aufbau zählen, aber noch da sind: die alte Kappe unter einem anfliegenden Aufsatz, und die alte Leiter, bis die passende kommt */
enum Spare { NEEDED, OLD_CAP, OLD_LADDER };
/** Der Stapel, zu dem ein Leiterstück gehört: die Leiter einer Naht samt Aufsätzen, eine alte Leiter ist ein eigener. */
static int stack(const Part &p) { return p.col + (p.spare == OLD_LADDER ? 64 : 0); }
/** Hängen zwei Leiterstücke gerade starr zusammen? Beide stehen, oder beide fliegen im selben Verband. */
static bool joined(const Part &a, const Part &b) {
  return ladder(a.type) && ladder(b.type) && stack(a) == stack(b) && a.state == b.state && (a.state == REST || (a.t == b.t && a.ts == b.ts && len(a.p0 - b.p0) < 1e-4f));
}
/** Steht das Stück, oder ist es auf dem letzten Zentimeter? */
static bool seated(const Part &p) { return p.state == REST || (p.state == FLY && p.t >= p.ts + p.td * .74f); }
/** So lange vor dem Andocken der neuen Leiter geht die alte. */
static const float AWAY = .42f;
/** Steht die Leiter, oder ist ihr Platz schon frei für sie? Ein Aufsatz muss dafür sitzen. */
static bool stands(const Part &p) { return p.kit < EXT40 && p.state == FLY ? p.t > p.ts - AWAY : seated(p); }
/** Eine Leiter oder ein Aufsatz geht als Ganzes um den Drehpunkt hub. */
static void depart(const short *unit, int n, V3 hub, V3 d, Q turnBy, float t) {
  for (int k = 0; k < n; k++) { Part &q = parts[unit[k]]; q.arm = q.cp - hub; q.state = LEAVE; q.spare = NEEDED; q.t = t; q.p0 = hub; q.q0 = q.cq; q.s0 = q.cs; q.p1 = hub + d; q.q1 = mul(turnBy, q.cq); }
}
/** Vertiefungen auf die andere Seite, sonst ist die Leiter gleich. */
static void flip(Part &p, Q q) { p.cq = mul(p.cq, QY); p.q0 = mul(p.q0, QY); p.q1 = mul(p.q1, QY); p.hq = q; }
/** Nach einem Stoß schwingt eine Leiter als Ganzes: Ihre Stücke teilen sich Auslenkung und Tempo, ein anfliegender Aufsatz schwingt mit. */
static void stiffen() {
  static V3 o[MAXC + 2], v[MAXC + 2]; static int n[MAXC + 2]; for (int b = 0; b < MAXC + 2; b++) { o[b] = v[b] = {0, 0, 0}; n[b] = 0; }
  for (int i = 0; i < nparts; i++) { Part &p = parts[i]; if (p.alive && ladder(p.type) && p.state == REST) { o[p.col] = o[p.col] + p.off; v[p.col] = v[p.col] + p.vel; n[p.col]++; } }
  for (int i = 0; i < nparts; i++) { Part &p = parts[i]; if (p.alive && ladder(p.type) && p.state != LEAVE && n[p.col]) { float k = 1.f / n[p.col]; p.off = o[p.col] * k; p.vel = v[p.col] * k; } }
}

static void launch(Part &p, V3 from, Q fq, float s, V3 cloud, Q cloudq, float tc, float ts, float td) {
  p.state = FLY; p.t = 0; p.p0 = from; p.q0 = fq; p.s0 = s; p.p1 = cloud; p.q1 = cloudq; p.tc = tc; p.ts = ts; p.td = td; p.dealt = false;
  p.off = p.vel = {0, 0, 0}; p.cq = fq; p.cs = s; p.cp = from + rot(mul(fq, conj(p.hq)), p.arm) * s;
}

/** Kleinteile sitzen fest: Verbinder eingerastet, Schrauben angezogen. */
static void seat(Part &p) { p.fix = 1; p.sep = 0; bool rail = p.type == P_TUBE80 || p.type == P_TUBE40; p.sl = rail && (p.ao & SCREW_L) ? 1 : 0; p.sr = rail && (p.ao & SCREW_R) ? 1 : 0; }

EXPORT(mem_io) float *mem_io() { return io; }
EXPORT(mem_mtx) float *mem_mtx(int k) { return mtx[share.from[k]]; }
EXPORT(mem_col) float *mem_col(int k) { return col[share.from[k]]; }
EXPORT(mem_ext) float *mem_ext(int k) { return ext[share.from[k]]; }
EXPORT(mem_vel) float *mem_vel(int k) { return velm[share.from[k]]; }
EXPORT(mem_cnt) int *mem_cnt() { return cnt; }
/** Schnellstes Teil im letzten Schritt, in Metern je Sekunde. */
EXPORT(max_speed) float max_speed() { return topSpeed; }
EXPORT(mem_events) float *mem_events() { return events[0]; }
EXPORT(max_instances) int max_instances(int k) { return share.from[k + 1] - share.from[k]; }
EXPORT(set_palette) void set_palette(int i, float r, float g, float b) { palette[i][0] = r; palette[i][1] = g; palette[i][2] = b; }

EXPORT(grid_begin) void grid_begin(int cols, int rows, float x0) {
  G.cols = cols; G.rows = rows; G.x0 = x0; G.nrun = 1; G.run[0] = {0, (short)cols, 0, 0, x0, x0, 0};
  for (int c = 0; c < MAXC; c++) G.rn[c] = 0, G.fl[c] = 0;
  for (int r = 0; r < MAXR; r++) for (int c = 0; c < MAXC; c++) G.c[r][c] = {0, 0, 0, 0};
}
EXPORT(grid_col) void grid_col(int c, int wide) { G.w[c] = wide ? W80 : W40; }
/** Eckmöbel: Reihe i läuft von Spalte from bis vor to, siehe Run. Ohne Aufruf stehen alle Spalten in einer Reihe. */
EXPORT(grid_run) void grid_run(int i, int from, int to, int t, int left, float X, float x, float z) { G.run[i] = {(short)from, (short)to, (u8)t, (u8)left, X, x, z}; G.nrun = i + 1; for (int c = from; c < to; c++) G.rn[c] = (u8)i; }
EXPORT(grid_flag) void grid_flag(int c, int f) { G.fl[c] = (short)f; }
EXPORT(grid_cell) void grid_cell(int r, int c, int type, int color, int mat, int low) { G.c[r][c] = {(u8)type, (u8)color, (u8)mat, (u8)low}; }

static const float CHANGE = .62f, HOP = .085f;       // Dauer eines Fußwechsels, so hoch schwebt das Möbel dabei
static float hopY, hopV;
/** Andere Füße. Das Möbel hebt ab, von (x, z) aus läuft der Wechsel als Welle mit speed Metern je Sekunde durch, dann setzt es auf. speed 0: sofort. */
EXPORT(set_feet) void set_feet(int kind, float x, float z, float speed) {
  float dy = LIFT[kind] - LIFT[feet]; bool other = kind != feet; feet = kind; Y0 = LOWEST + LIFT[kind];
  for (int i = 0; i < nparts; i++) {
    Part &p = parts[i]; if (!p.alive || p.state == LEAVE) continue;
    if (other) { p.home.y += dy; if (speed > 0) { p.off.y -= dy; p.p1.y += dy; } }
    if (p.type != P_BASE || (!other && speed > 0)) continue;
    if (speed > 0) { if (p.fw <= 0) p.was = p.foot; V3 d = p.home - V3{x, p.home.y, z}; p.fw = CHANGE + .20f + len(d) / speed; } else p.fw = 0;
    p.foot = (u8)kind; if (p.fw <= 0) p.was = p.foot;
  }
  if (speed <= 0) hopY = hopV = 0;
}

/** Rückt ein Teil an seinen neuen Platz, sichtbar bleibt es stetig: Die Feder holt den Weg nach. */
static void shift(Part &p, V3 d) { p.home = p.home + d; p.off = p.off - d; p.p1 = p.p1 + d; }
/** Spalte c wird um dx breiter, schmaler oder fällt weg: Was außen daran anschließt, rückt am Stück nach. Links der Grundreihe heißt außen nach links, sonst nach rechts. Vor dem neuen Raster rufen. */
EXPORT(shift_from) void shift_from(int c, float dx) {
  const Run &w = run(G, c); bool l = w.left; V3 d = turn({l ? -dx : dx, 0, 0}, w.t);
  for (int i = 0; i < nparts; i++) {
    Part &p = parts[i]; if (!p.alive || p.state == LEAVE) continue; bool out = ladder(p.type) ? l ? p.col <= c : p.col > c : l ? p.col < c : p.col > c;
    if (out || (p.col == c && (p.type == P_SIDE || p.type == P_WALL) && p.sub == !l)) shift(p, d);
  }
}
/** Das ganze Möbel rückt, weil eine Reihe nach hinten dazukommt oder wegfällt. Vor dem neuen Raster rufen. */
// hard: ohne sichtbaren Weg, weil die Kamera mitgeht. Dann ziehen auch Teile um, die gerade fliegen oder verschwinden.
EXPORT(shift_all) void shift_all(float dx, float dz, int hard) {
  V3 d{dx, 0, dz};
  for (int i = 0; i < nparts; i++) { Part &p = parts[i]; if (!p.alive) continue; if (!hard) { if (p.state != LEAVE) shift(p, d); continue; } p.home = p.home + d; p.p0 = p.p0 + d; p.p1 = p.p1 + d; p.cp = p.cp + d; p.pp = p.pp + d; p.po = p.po + d; }
}

/**
 * Neuen Aufbau übernehmen. mode 0: Modul (r,c) kommt aus dem Karussell, Lage in io[0..7] = Position, Drehung, Größe.
 * io[8]: 1 für ein Eckstück, die Lage gilt dann für die Mitte des ganzen L, so wie es im Karussell liegt.
 * mode 1: Auftritt, alle Teile kommen aus dem Raum. mode 2: zügiger Umbau (Zurück, Laden).  mode 3: sofort.
 */
EXPORT(rebuild) void rebuild(int mode, int mr, int mc) {
  layout(G);
  static bool used[MAXP]; static short match[MAXP];
  for (int i = 0; i < nslots; i++) match[i] = -1;
  for (int i = 0; i < nparts; i++) used[i] = !parts[i].alive || parts[i].state == LEAVE;
  auto fits = [](const Part &p, const Slot &s) { return p.type == s.type && (p.mat > 0) == (s.mat > 0); };
  for (int i = 0, next = 0; i < nslots; i++) if (!ladder(slots[i].type)) for (int n = 0, j = next; n < nparts; n++, j = j + 1 < nparts ? j + 1 : 0) // meist liegen die Teile noch in derselben Folge, dann ist es gleich das nächste
    if (!used[j] && fits(parts[j], slots[i]) && len(parts[j].home - slots[i].p) < .003f && (slots[i].type == P_SIDE ? parts[j].sub == slots[i].sub : same(parts[j].hq, slots[i].q))) { match[i] = j; used[j] = true; next = j + 1 < nparts ? j + 1 : 0; break; }
  auto rung = [](const Part &p, const Rungs &l, bool place) { for (int i = l.from; i < l.from + l.n; i++) if (p.type == slots[i].type && (place ? len(p.home - slots[i].p) < .003f : p.row == slots[i].row)) return i; return -1; };
  static short keep[MAXC + 2]; for (int b = 0; b < MAXC + 2; b++) { // Es bleibt nur, wo schon die passende Größe steht, und immer eine ganze. keep: ihr Stapel
    const Rungs &l = rungs[b]; keep[b] = -1; if (!l.n) continue; const Slot &s = slots[l.from]; float best = 0;
    for (int j = 0; j < nparts; j++) { const Part &f = parts[j]; if (used[j] || rung(f, l, true) != l.from || f.kit != s.kit || !(same(f.hq, s.q) || same(f.hq, mul(s.q, QY)))) continue;
      float w = 1 - minf(len(f.off) + (f.state == FLY ? .5f : 0), .9f); for (int m = 0; m < nparts; m++) w += !used[m] && stack(parts[m]) == stack(f) && rung(parts[m], l, true) >= 0;
      if (w > best) { best = w; keep[b] = stack(f); } }
    if (keep[b] < 0) continue;
    for (int m = 0; m < nparts; m++) if (!used[m] && stack(parts[m]) == keep[b]) { int i = rung(parts[m], l, true); if (i >= 0 && match[i] < 0) { match[i] = m; used[m] = true; } }
    if (s.sub) { Q q = parts[match[l.from]].hq; for (int i = l.from; i < l.from + l.n; i++) slots[i].q = q; } // passt sie beidseitig, bleibt sie, wie sie steht
  }
  if (mode != 3) for (int i = 0; i < nslots; i++) if (match[i] < 0 && !ladder(slots[i].type)) { // Wanderteile: gleiche Sorte, kürzester Weg
    float best = 1.7f; int b = -1;
    for (int j = 0; j < nparts; j++) if (!used[j] && fits(parts[j], slots[i])) { float d = len(parts[j].home - slots[i].p); if (d < best) { best = d; b = j; } }
    if (b >= 0) { match[i] = b; used[b] = true; parts[b].group = 200; }
  }
  if (mode != 3) for (Rungs &l : rungs) {            // Leitern wandern nur am Stück: gleiche Höhe, kürzester Weg
    if (!l.n || match[l.from] >= 0) continue; float best = 1.7f; int foot = -1; V3 to = slots[l.from].p;
    for (int j = 0; j < nparts; j++) if (!used[j] && parts[j].type == P_BASE && len(parts[j].home - to) < best) {
      int all = 0, hit = 0; for (int m = 0; m < nparts; m++) { const Part &q = parts[m]; if (!q.alive || q.state == LEAVE || !ladder(q.type) || stack(q) != stack(parts[j])) continue; all++; hit += !used[m] && !q.spare && joined(q, parts[j]) && rung(q, l, false) >= 0; }
      if (all == l.n && hit == l.n) { best = len(parts[j].home - to); foot = j; }
    }
    if (foot >= 0) for (int m = 0; m < nparts; m++) if (!used[m] && joined(parts[m], parts[foot])) { match[rung(parts[m], l, false)] = m; used[m] = true; parts[m].group = 200; }
  }
  static bool swaps[MAXC + 2];                       // Kommt an eine Naht eine andere Größe, bleibt die alte Leiter stehen, bis die passende neben ihr schwebt
  for (int b = 0; b < MAXC + 2; b++) {
    const Rungs &l = rungs[b]; swaps[b] = false; if (!l.n || mode == 1 || mode == 3) continue;
    const Slot &s = slots[l.from]; const Part *next = match[l.from] < 0 || parts[match[l.from]].group == 200 ? 0 : &parts[match[l.from]]; if (next && (next->state != FLY || next->t > next->ts - AWAY)) continue;
    int foot = -1; for (int j = 0; j < nparts; j++) { const Part &f = parts[j]; if (!used[j] && f.type == P_BASE && len(f.home - s.p) < .003f && stands(f) && (foot < 0 || f.spare == OLD_LADDER)) foot = j; }
    if (foot < 0) continue; swaps[b] = true; static short unit[MAXR * 2]; int n = 0, old = stack(parts[foot]); V3 out = l.way == SIDEWAYS ? V3{l.side * .42f, .40f, -.12f} : l.way == AHEAD ? V3{0, .66f, 0} : V3{0, .08f, -.55f};
    for (int m = 0; m < nparts && n < MAXR * 2; m++) if (!used[m] && ladder(parts[m].type) && stack(parts[m]) == old && stands(parts[m])) { unit[n++] = m; used[m] = true; }
    for (int k = 0; k < n; k++) { Part &q = parts[unit[k]]; if (q.spare == OLD_CAP) for (int m = 0; m < n; m++) { const Part &e = parts[unit[m]]; if (e.type != P_CAP && e.kit == EXT40 && len(e.home - q.home) < .003f) q.alive = false; } } // unter einem Aufsatz, der schon sitzt
    for (int k = 0; k < n; k++) { Part &q = parts[unit[k]]; q.spare = OLD_LADDER; q.col = b; q.wing = s.wing; q.out = turn(out, s.wing); }
  }
  V3 cc{0, 0, 0}, O{io[0], io[1], io[2]}; Q oq{io[3], io[4], io[5], io[6]}; float os = io[7];
  if (mode == 0) {
    const Run *w = &run(G, mc); cc = {colX(G, mc) + G.w[mc] / 2, levelY(G, mr, mc) + cellH(G.c[mr][mc]) / 2, 0};
    if (io[8]) {                                     // gedacht wird es in der Reihe, an die es anschließt. d: so weit liegt seine Mitte vor deren Ende, z: vor deren Achse
      bool l = w->left, field = G.fl[l ? mc + 1 : mc - 1] & FIELD, hangs = G.fl[mc] & (HANG_L | HANG_R); int t = w->t; w = &G.run[G.rn[mc] + (l ? 1 : -1)]; bool out = ((t - w->t) & 3) == (l ? 1 : 3);
      float d = field ? (W80 + WC) / 2 : hangs ? W80 / 2 : W80 / 2 - W40, z = G.w[mc] / 2 - (field || hangs ? 0 : W40); // trägt das neue Modul selbst, steht es eine Tiefe weiter außen und eine weiter hinten als am Eckstück
      cc.x = l ? w->X + d : colX(G, w->to) - d; cc.z = out ? -z : z;
    }
    cc = toWorld(*w, cc); oq = mul(oq, conj(QT[w->t]));
  }
  V3 mid = center(G);
  short capped[MAXC + 2]; for (short &c : capped) c = -1; // oberstes Stück, unter dem noch eine alte Kappe sitzt
  for (int i = 0; i < nslots; i++) if (slots[i].type == P_SEG40 || slots[i].type == P_SEG20) // Kommt eine Leiter oben drauf, bleibt die alte Kappe, bis der Aufsatz sitzt
    for (int j = 0; j < nparts; j++) if (!used[j] && parts[j].type == P_CAP && stack(parts[j]) == keep[slots[i].col] && len(slots[i].p - parts[j].home) < .003f) { Part &p = parts[j]; p.spare = OLD_CAP; used[j] = true; capped[slots[i].col] = i; p.col = slots[i].col; p.wing = slots[i].wing; if (!same(p.hq, slots[i].q)) flip(p, slots[i].q); }
  for (int j = 0; j < nparts; j++) if (parts[j].alive && !used[j] && parts[j].state != LEAVE) { // Ausflug
    Part &p = parts[j]; if (ladder(p.type)) {        // die ganze Leiter, oder der ganze Aufsatz nach oben weg
      static short unit[MAXR + 8]; int n = 0; bool foot = false, seen = false; V3 hub{0, 0, 0}; for (int m = j; m < nparts && n < MAXR + 8; m++) if (parts[m].alive && !used[m] && parts[m].state != LEAVE && (joined(parts[m], p) || (ladder(parts[m].type) && stack(parts[m]) == stack(p) && seated(parts[m]) && seated(p)))) { unit[n++] = m; hub = hub + parts[m].cp; foot |= parts[m].type == P_BASE; seen |= parts[m].seen; }
      if (!seen) { for (int k = 0; k < n; k++) parts[unit[k]].alive = false; continue; }
      hub = hub * (1.f / n); V3 d = foot ? (hub - mid) * .5f + V3{rs() * .1f, .25f + rnd() * .3f, .1f} : V3{(hub.x - mid.x) * .1f, .34f + rnd() * .14f, .05f}; Q r = axis({rs(), rs(), rs()}, foot ? .35f : .12f);
      depart(unit, n, hub, d, r, -rnd() * .08f); continue;
    }
    if (!p.seen) { p.alive = false; continue; }      // war noch in keinem Bild
    V3 o = outward(p); V3 d = o * 1.1f + (p.home - mid) * .5f + V3{rs() * .1f, .25f + rnd() * .3f, .1f};
    p.state = LEAVE; p.t = -rnd() * .08f; p.p0 = p.cp; p.q0 = p.cq; p.s0 = p.cs; p.p1 = p.cp + d; p.q1 = mul(axis({rs(), rs(), rs()}, 1.2f), p.cq);
  }
  float jitter[MAXC + 2]; V3 jv[MAXC + 2]; for (int b = 0; b < MAXC + 2; b++) { jitter[b] = rnd(); jv[b] = {rs(), rnd(), rs()}; }
  // Was neu ist, kommt in ganzen Stücken: jede Leiter und jeder Aufsatz ist ein Verband mit eigenem Drehpunkt in der Mitte. Wandert ein Stapel, bleibt er zusammen.
  struct Rig { V3 hub, cloud, in; float fit; short first; bool swap; }; static Rig rigs[(MAXC + 2) * (MAXR + 1)]; static short rigOf[MAXP], at[MAXP]; int nrigs = 0;
  for (int b = 0; b < MAXC + 2; b++) {
    const Rungs &l = rungs[b]; int e = l.from + l.n; bool moves = l.n && match[l.from] >= 0 && parts[match[l.from]].group == 200;
    for (int i = l.from, j; i < e; i = j) {
      j = i + 1; if (match[i] >= 0 && !moves) continue; while (j < e && (moves || (match[j] < 0 && slots[j].unit == slots[i].unit))) j++;
      V3 lo = slots[i].p, hi = slots[j < e ? j : j - 1].p; Rig &g = rigs[nrigs]; bool sw = swaps[b] && !slots[i].unit; int way = sw ? l.way : (int)ABOVE; u8 w = slots[i].wing;
      g = {(lo + hi) * .5f, turn(way == SIDEWAYS ? V3{l.side * .44f, .02f, .38f} : way == AHEAD ? V3{0, .02f, .56f} : V3{0, .62f, 0}, w), turn(way == SIDEWAYS ? V3{l.side * .5f, 0, 0} : way == AHEAD ? V3{0, 0, .9f} : V3{0, .5f, 0}, w), mode ? 1.f : minf(1, cellH(G.c[mr][mc]) / maxf(.01f, hi.y - lo.y)), (short)i, sw};
      for (int k = i; k < j; k++) rigOf[k] = nrigs; nrigs++;
    }
  }
  int free = 0; auto fresh = [&]() { while (free < MAXP && parts[free].alive) free++; if (free >= MAXP) return false; if (free >= nparts) nparts = free + 1; parts[free] = Part(); parts[free].alive = true; parts[free].foot = parts[free].was = (u8)feet; return true; };
  auto cap = [](Part &p, const Slot &s, const Part &q) { // Kappe auf dem Ende q einer Leiter: Sie gehört sofort dazu und macht jede Bewegung mit
    p.type = P_CAP; p.row = s.row; p.col = s.col; p.sub = s.sub; p.wing = s.wing; p.kit = q.kit; p.unit = q.unit; p.in = q.in; p.home = s.p; p.hq = s.q; p.cq = q.cq; p.cs = q.cs; p.cp = q.cp + rot(mul(q.cq, conj(q.hq)), s.p - q.home) * q.cs; p.rgb = paint(0);
    p.state = q.state; p.t = q.t; p.tc = q.tc; p.ts = q.ts; p.td = q.td; p.p0 = q.p0; p.p1 = q.p1; p.q0 = q.q0; p.q1 = q.q1; p.s0 = q.s0; p.off = q.off; p.vel = q.vel; p.seedv = q.seedv; p.dealt = q.dealt; p.arm = q.arm + (s.p - q.home); seat(p);
  };
  for (int i = 0; i < nslots; i++) {
    Slot &s = slots[i]; bool lad = ladder(s.type), flies = lad && (match[i] < 0 || parts[match[i]].group == 200); float ord = ORDER[s.type]; const Rig &g = rigs[flies ? rigOf[i] : 0]; V3 aim = flies ? g.hub : s.p; // aim: Ziel des Drehpunkts
    if (match[i] >= 0) {
      Part &p = parts[at[i] = match[i]]; bool travel = p.group == 200; p.group = 0; p.spare = NEEDED; p.kit = s.kit; p.unit = s.unit;
      if (lad && same(p.hq, mul(s.q, QY))) flip(p, s.q);
      p.color = s.color; p.mat = s.mat; p.row = s.row; p.col = s.col; p.sub = s.sub; p.ao = s.ao; p.wing = s.wing;
      if (travel) {
        p.home = s.p; p.hq = s.q; p.flip = 0; float up = lad ? .55f : .06f; V3 now = p.cp;
        if (lad) { p.arm = s.p - aim; p.in = g.in; p.swap = g.swap; p.lead = i == g.first; p.seedv = jitter[s.col]; now = p.cp - rot(mul(p.cq, conj(s.q)), p.arm) * p.cs; }
        V3 m = g.swap && lad ? aim + g.cloud : mix(now, aim, .5f) + V3{0, up, lad ? 0 : (s.type == P_BACK80 || s.type == P_BACK40 ? -.5f : .42f)};
        launch(p, now, p.cq, p.cs, m, mul(axis({rs(), rs(), rs()}, lad ? 0 : .5f), s.q), .45f, mode == 0 ? .75f + ord * .13f : .40f + ord * .05f, .45f);
      } else {
        p.home = s.p; if (mode == 3) { p.hq = s.q; p.flip = 0; } else if (!same(p.flip > 0 ? p.hq2 : p.hq, s.q)) { p.hq2 = s.q; p.flip = same(p.hq, s.q) ? 0 : mode == 0 ? 1.75f : .25f; }
      }
      continue;
    }
    if (!fresh()) break;
    if (lad && i == g.first && s.type != P_BASE && mode != 3) { // Darunter steht schon eine Leiter, oder sie ist auch gerade unterwegs
      if (s.type == P_CAP) { cap(parts[free], s, parts[at[i - 1]]); at[i] = free; continue; }
      if (capped[s.col] != i) { cap(parts[free], s, parts[at[i - 1]]); parts[free].spare = OLD_CAP; if (!fresh()) break; } // bis der neue Aufsatz sitzt
    }
    at[i] = free; Part &p = parts[free]; p.kit = s.kit; p.unit = s.unit; p.type = s.type; p.color = s.color; p.mat = s.mat; p.row = s.row; p.col = s.col; p.sub = s.sub; p.ao = s.ao; p.wing = s.wing;
    p.home = s.p; p.hq = s.q; p.rgb = paint(s.color); p.seedv = rnd(); p.cs = 1; p.cp = s.p; p.cq = s.q;
    float j = lad ? jitter[s.col] : p.seedv; V3 o = outward(p); if (lad) { p.seedv = j; p.arm = s.p - aim; p.in = g.in; p.swap = g.swap; p.lead = i == g.first; }
    V3 jj = lad ? jv[s.col] : V3{rs(), rs(), rs()};
    V3 ref = mode == 0 ? cc : mid;
    V3 rel = s.p - ref; if (lad) { rel.y = 0; o = {rel.x > 0 ? .30f : -.30f, .04f, 0}; if (p.wing & 1) o = {0, .04f, rel.z > 0 ? .30f : -.30f}; }
    V3 cloud = aim + (lad && g.swap ? g.cloud : V3{rel.x * .45f, rel.y * .45f, rel.z * .45f} + o * .56f + V3{0, .10f, 0}) + jj * .025f;
    Q cq = mul(axis(jj, (lad ? .05f : ord < 1 ? .05f : .16f) * (.5f + j)), s.q);
    if (mode == 3) { p.state = REST; seat(p); continue; }
    if (mode == 0) {
      V3 rim = aim - cc; float fit = 1; if (lad) { rim.y = 0; fit = g.fit; } // im Karussell ist das Modul eine Ebene hoch, größere Leitern wachsen beim Losfliegen auf ihr Maß
      launch(p, O + rot(oq, rim) * os, mul(oq, s.q), os * fit, cloud, cq, .58f + j * .16f, .92f + ord * .15f + j * .07f, .40f); p.dealt = true;
    } else {
      // Einflug von außerhalb des Bildes, waagerecht nach der Seite des Bauteils
      float far = mode == 1 ? 3.4f : 1.2f, sd = rel.x + (j - .5f) * .5f > 0 ? 1.f : -1.f;
      V3 from = cloud + V3{sd * far * (ord < 1 ? 1.2f : 1) * (.8f + .4f * j), .12f + jj.y * .25f + (lad ? .5f : 0), (jj.z * .3f + .15f) * far * .5f};
      if (lad && g.swap) from = cloud + V3{g.cloud.x * 2, .10f, g.cloud.z * 1.5f}; // die passende kommt gleich von der Seite, auf der sie andockt
      Q fq = mul(axis({jj.x * .4f, 1, jj.z * .3f}, sd * (lad ? .25f : .7f)), s.q);
      if (mode == 1) launch(p, from, fq, 1.f, cloud, cq, .65f + ord * .16f + j * .22f, 1.40f + ord * .20f + j * .12f + (lad ? 0 : s.row * .05f), .5f);
      else launch(p, from, fq, .3f, cloud, cq, .40f + j * .1f, .42f + ord * .07f + j * .05f, .34f);
    }
    if (lad && s.unit) { const Part &h = parts[at[g.first - 1]]; if (h.state == FLY) p.ts = maxf(p.ts, h.ts + h.td - h.t - p.td + (h.t > 0 ? .08f : .24f)); } // ein Aufsatz wartet, bis die Leiter darunter steht
  }
  if (mode == 3) set_feet(feet, 0, 0, 0);
  if (mode == 0) for (int i = 0; i < nparts; i++) if (parts[i].alive && parts[i].state == REST) { // Das Möbel macht Platz
    V3 d = parts[i].home - cc; float l = len(d) + .15f, f = .55f / (l * l + .35f); V3 o = outward(parts[i]);
    parts[i].vel = parts[i].vel + V3{d.x / l, d.y / l * .5f, d.z / l} * f + o * (f * .5f);
  }
}

/** Was aus dem Karussell abhebt, hängt zuerst am Bild und nicht an der Welt: Dreht oder fährt die Kamera, wandert sein Startpunkt mit.
 *  io[0..2] Versatz, io[3..6] Drehung seit dem letzten Bild. Rückgabe: Zahl der Teile, für die das noch gilt. */
EXPORT(carry) int carry() {
  V3 d{io[0], io[1], io[2]}; Q r{io[3], io[4], io[5], io[6]}; int n = 0;
  for (int i = 0; i < nparts; i++) { Part &p = parts[i]; if (!p.alive || p.state != FLY || !p.dealt || p.t >= p.tc) continue; n++; p.p0 = rot(r, p.p0) + d; p.q0 = mul(r, p.q0); }
  carried |= n > 0; return n;
}

EXPORT(set_targets) void set_targets(float explode, float hover) { explodeT = explode; hoverT = hover; }
/** Zerlegen: wie weit die Teile seitlich und nach oben auseinanderfahren. Hochkant ist eher Platz in der Höhe. */
static float spreadX = 1, spreadY = 1;
static const float GAP = .24f;                       // so viel Luft ist zerlegt zwischen der Leiter und jedem Aufsatz darüber, zusammengebaut keine
EXPORT(set_spread) void set_spread(float x, float y) { spreadX = x; spreadY = y; }
/** Eine Teilesorte leuchten lassen. mask: Bit je PartType, color und mat: -1 für alle, bei Leitern ist color die Größe, v: Stärke */
static unsigned markMask = 0; static int markColor = -1, markMat = -1; static float markV = 0;
EXPORT(mark) void mark(int mask, int color, int mat, float v) { markMask = (unsigned)mask; markColor = color; markMat = mat; markV = v; }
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

static void put(int k, V3 p, Q q, V3 s, V3 rgb, float a, float b, float glow, float alpha) {
  int i = share.from[k] + cnt[k]; if (i >= share.from[k + 1]) return; cnt[k]++; float *m = mtx[i];
  float xx = q.x * q.x, yy = q.y * q.y, zz = q.z * q.z, xy = q.x * q.y, xz = q.x * q.z, yz = q.y * q.z, wx = q.w * q.x, wy = q.w * q.y, wz = q.w * q.z;
  m[0] = (1 - 2 * (yy + zz)) * s.x; m[1] = 2 * (xy + wz) * s.x; m[2] = 2 * (xz - wy) * s.x; m[3] = 0;
  m[4] = 2 * (xy - wz) * s.y; m[5] = (1 - 2 * (xx + zz)) * s.y; m[6] = 2 * (yz + wx) * s.y; m[7] = 0;
  m[8] = 2 * (xz + wy) * s.z; m[9] = 2 * (yz - wx) * s.z; m[10] = (1 - 2 * (xx + yy)) * s.z; m[11] = 0;
  m[12] = p.x; m[13] = p.y; m[14] = p.z; m[15] = 1;
  col[i][0] = rgb.x; col[i][1] = rgb.y; col[i][2] = rgb.z;
  ext[i][0] = a; ext[i][1] = b; ext[i][2] = glow; ext[i][3] = alpha;
  velm[i][0] = curV.x; velm[i][1] = curV.y; velm[i][2] = curV.z;
}
static const V3 WHITE{1, 1, 1};

// ---------- Klappe ----------
// Gerechnet wird in der Ebene (y, z) eines Fachs mit unten angeschlagener Klappe; die obere ist ihr Spiegelbild.
// Wie im Aufbauvideo zieht der Beschlag die Klappe beim Öffnen ein Stück nach vorn.
static const float FLAP_A = 1.536f, FLAP_FWD = .058f, FLAP_UP_ = .0135f, FLAP_P = .181f;
static const float DOOR_A = 1.52f, HINGE_Y[] = {.126f, -.120f}; // so weit geht eine Tür auf, Höhe ihrer zwei Scharniere über der Mitte des Fachs
static const float CLAMP_Z[] = {.1384f, -.0752f};   // Fenster der zwei Klemmschrauben im Blech der Funktionswand, vorn und hinten
static V3 flapPoint(float v, float y, float z) {     // Punkt der Front (y, z ab Frontmitte) im Fach
  float a = v * FLAP_A, c = cosf_(a), s = sinf_(a), dy = y + FLAP_P, dz = z + .004f;
  return {0, FLAP_UP_ * (1 - c) - FLAP_P + c * dy - s * dz, FZ + FLAP_FWD * s - .004f + s * dy + c * dz};
}
static V3 elbow(V3 A, V3 C, float l1, float l2) {    // Kniegelenk zweier Hebel, knickt nach oben innen
  float dy = C.y - A.y, dz = C.z - A.z, L = sqrtf_(dy * dy + dz * dz), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = sqrtf_(maxf(0, l1 * l1 - a * a));
  return {0, A.y + dy / L * a + dz / L * h, A.z + dz / L * a - dy / L * h};
}

static bool lite;                                    // Karussell: ohne verdeckte Beschläge
/** Teil auf seine Meshes verteilen. v = Öffnung des Fachs, in = Innenleben sichtbar */
static void draw(const Part &p, float shade, float v, bool in) {
  V3 s{p.cs, p.cs, p.cs}; bool glass = p.mat > 0, wide = p.type == P_TUBE80 || p.type == P_SHELF80 || p.type == P_BACK80;
  V3 tint = p.mat == 3 ? V3{.012f, .013f, .016f} : p.mat == 1 ? V3{.80f, .88f, .87f} : V3{.62f, .74f, .74f};
  float al = p.mat == 3 ? .86f : p.mat == 1 ? .62f : .20f, g = p.glow, up = 1, dn = 1, e = p.sep * .5f + p.ex;
  auto one = [&](int k, V3 rgb, float a = 1) { put(k, p.cp, p.cq, s, rgb, up * shade, dn * shade, g, a); };
  auto kid = [&](int k, V3 off, Q r = QI, V3 z = WHITE) { put(k, p.cp + rot(p.cq, off) * p.cs, mul(p.cq, r), {z.x * p.cs, z.y * p.cs, z.z * p.cs}, WHITE, shade, shade, g, 1); };
  switch (p.type) {
    case P_BASE: {                                   // Füße und Kappen gehören zur fertigen Leiter. Rollen zeigen immer nach vorn, auch wenn die Leiter andersherum steht
      one(BASE, WHITE); if (markMask >> 30 & 1) g = maxf(g, markV); /* in der Teileliste angetippt: nur die Füße leuchten */ bool back = absf(mul(conj(QT[p.wing]), p.hq).y) > .7f; float u = p.fw > 0 ? maxf(0, 1 - p.fw / CHANGE) : 1;
      for (int i = -1; i <= 1; i += 2) {
        bool fore = (i > 0) != back; int k = u < .5f ? p.was : p.foot; float in = smooth(u < .5f ? 1 - u * 2 : u * 2 - 1), z = minf(1, in * 2.2f), y = (in - 1) * .055f; // erst schraubt sich der alte Fuß heraus, dann der neue hinein
        Q r = axis({0, 1, 0}, (1 - in) * (u < .5f ? 9.f : -9.f)); if (back) r = mul(QY, r); V3 at{0, y - (k ? LOWEST + LIFT[k] : 0), i * PZ}, s{z, z, z}; if (z < .01f) continue;
        if (!k) kid(FOOT, at, r, s); else if (k == 1) { kid(PLATEC, at, r, s); kid(PLATEB, at, r, s); } else { kid(ROLLC, at, r, s); kid(ROLLB, at, r, s); if (fore) kid(BRAKEB, at, r, s); } // die Bremsen sitzen vorn
      }
      break; }
    case P_SEG40: one(SEG40, WHITE); break;
    case P_SEG20: one(SEG20, WHITE); break;
    case P_CAP: one(CAP, WHITE); for (int i = -1; i <= 1; i += 2) kid(PLUG, {0, 0, i * PZ}); break;
    case P_TUBE80: case P_TUBE40: {
      int bore = p.ao & (BORE | BORE_R); put(!wide ? TUBE40 : bore ? TUBE80D : TUBE80, p.cp, mul(p.cq, bore ? p.ao & BORE ? QI : QZ : p.sub ? QX : QI), s, WHITE, 1, 1, g, 1); // das Mittelloch zeigt vorn wie hinten ins Fach, innen ist das Rohr immer dunkel
      float hw = (wide ? W80 : W40) / 2, gap = hw * .42f, d = p.sep * .045f + p.ex * gap * .33f;
      for (int i = 0; i < 2; i++) { int a = p.ao >> i; bool out = a & OUTER, in = (p.sub != 0) != out; V3 at{i ? hw + d : -hw - d, 0, 0}; // an der Ecke runde Verbinder: der innere sitzt, wo drei Rohre zusammenkommen. Ohne Eckfeld liegt dort das Mittelloch der tragenden Stange, auf ihr sitzt ein gewöhnlicher
        if (in && a & TEE) kid(CONN, at, i ? QW : QWI); else if (!(a & ROUND)) kid(CONN, at, i ? p.sub ? TFR : TBR : p.sub ? TFL : TBL); else kid(in ? CIN : COUT, at, out ? i ? QY : QX : i ? QZ : QI); }
      for (int i = 0; i < 2; i++) { // Schraube von außen durch die Leiter ins Rohr
        bool on = p.ao & (i ? SCREW_R : SCREW_L); float t = i ? p.sr : p.sl; if (!on && t < .01f) continue;
        float o = (1 - t) * .10f + p.ex * (gap + .05f), z = on ? 1 : smooth(t * 2.5f); Q r = mul(i ? QI : QZ, axis({1, 0, 0}, o * 190)); V3 q{(i ? 1.f : -1.f) * (hw + o), 0, 0};
        kid(HEAD, q, r, {z, z, z}); if (o > .001f) kid(THREAD, q, r, {z, z, z});
      }
      if ((p.ao & STUD) && d > .001f) kid(THREAD, {-hw - d * 1.8f + .0205f, 0, 0}, axis({1, 0, 0}, d * 190), {1.3f, 1, 1}); break; }
    case P_SHELF80: case P_SHELF40:
      up = p.ao & 1; dn = (p.ao & 2) ? 1 : 0;
      if (glass) { one(wide ? GSHELF80 : GSHELF40, tint, al); one(wide ? CLIPS80 : CLIPS40, WHITE); } else one(wide ? SHELF80 : SHELF40, p.rgb); break;
    case P_BACK80: case P_BACK40:
      if (glass) { one(wide ? GBACK80 : GBACK40, tint, al); one(wide ? CLIPB80 : CLIPB40, WHITE); } else one(wide ? BACK80 : BACK40, p.rgb); break;
    case P_SIDE: if (glass) { one(GSIDE, tint, al); one(CLIPG, WHITE); } else one(SIDE, p.rgb); break;
    case P_WALL: {
      if (!in) break; one(WALL, WHITE); if (lite) break; one(HOLES, WHITE);
      for (float z : CLAMP_Z) kid(CLAMP, {.6157f * .05f * e, -.788f * .05f * e, z}); // zwei Klemmschrauben, schräg von unten gegen die obere Sprosse
      float sx = p.sub ? -1.f : 1.f, o = .06f * e; Q f = p.sub ? mul(p.cq, QY) : p.cq, half = p.sub ? QZ : QI; // f = Lage des Fachs, x zeigt nach rechts. Der Beschlag richtet sich nach dem Fach, nicht nach dem Blech
      auto hang = [&](int k, V3 off, Q r = QI, V3 z = WHITE) { put(k, p.cp + rot(f, V3{sx * (off.x + o), off.y, off.z}) * p.cs, mul(f, r), {z.x * p.cs, z.y * p.cs, z.z * p.cs}, WHITE, 1, 1, g, 1); };
      if (p.ao == SLIDES1 || p.ao == SLIDES2) for (int i = 0; i < p.ao; i++) { // Kugelauszug: außen fest, Käfig läuft den halben Weg
        float y = i ? .0361f : -.1474f, z = v * (p.ao == SLIDES1 ? PULL : i ? PULL_U : PULL_L); hang(SLIDEO, {0, y, 0}, half); hang(SLIDEC, {0, y, z * .5f}, half);
      }
      if (p.ao == HINGES) { // zwei Topfscharniere auf den Lochgruppen A und C, ein Lenker verbindet den Arm mit dem Topf in der Tür
        float w = v * DOOR_A, c = cosf_(w), n = sinf_(w), dx = (G.w[p.col] > .5f ? .0091f : .0078f) + .0213f * c + .0164f * n - .0271f, dz = .010f + .0213f * n - .0164f * c, L = sqrtf_(dx * dx + dz * dz), h = maxf(.001f, sqrtf_((1 + dz / L) / 2));
        for (float y : HINGE_Y) { hang(HINGE, {0, y, 0}, half); hang(BAR, {.0271f, y, .1890f}, mul({0, sx * dx / L / (2 * h), 0, h}, {.70710678f, 0, 0, .70710678f}), {1, L, 1}); }
      }
      if (p.ao == FLAPS_DOWN || p.ao == FLAPS_UP) {
        bool over = p.ao == FLAPS_UP; float m = over ? -1.f : 1.f; hang(over != (p.sub != 0) ? PLATER : PLATE, {0, 0, 0}, over ? QZ : QI);
        auto bar = [&](float x, V3 a, V3 b) { a.y *= m; b.y *= m; V3 d = b - a; float L = len(d), c = maxf(.001f, sqrtf_((1 + d.y / L) / 2)); hang(BAR, {x, a.y, a.z}, {d.z / L / (2 * c), 0, 0, c}, {1, L, 1}); };
        auto pin = [&](float x, V3 a) { hang(JOINT, {x, a.y * m, a.z}); };
        static const float H[2][5] = {{.0190f, -.150f, .128f, -.147f, .080f}, {.0218f, -.128f, .150f, -.123f, .080f}}; // zwei Hebelpaare
        for (auto &h : H) { V3 A{0, h[1], h[2]}, C = flapPoint(v, h[3], -.030f), J = elbow(A, C, h[4], .073f); bar(h[0], A, J); bar(h[0] + .0027f, J, C); pin(h[0], A); pin(h[0] + .001f, J); pin(h[0] + .002f, C); }
        if (over) { // Gasfeder drückt die Klappe nach oben
          V3 A{0, .1485f, .1513f}, B = flapPoint(v, -.090f, -.012f), d = B - A; float L = len(d); d = d * (1 / L); float ny = d.y * m, nz = d.z; Q r{0, -nz * .70710678f, ny * .70710678f, .70710678f};
          V3 a = A + d * .10f, b = B - d * ((L - .19f) / 2); hang(TUBE40, {.030f, a.y * m, a.z}, r, {.564f, .65f, .65f}); hang(TUBE40, {.030f, b.y * m, b.z}, r, {(L - .19f) / .3544f, .32f, .32f}); hang(STAY, {0, A.y * m, A.z}, half); pin(.030f, B); // unten steckt sie auf dem Bolzen ihres Halters
        }
      }
      break; }
    case P_FLAP: case P_FLAPUP: case P_DRAWF: case P_DRAWH: {
      bool low = p.type == P_DRAWH, flap = p.type <= P_FLAPUP; one(low ? FHALF : FRONT, p.rgb); kid(low ? HHALF : HFRONT, {0, 0, e * .05f}); if (!in || lite) { if (in && !flap) kid(BODY, {0, low ? -.0078f : -.0991f, -.1887f}); break; }
      if (low) for (int i = -1; i <= 1; i += 2) kid(STRIP, {i * .342f, 0, 0}, i < 0 ? QI : QZ, {1, .485f, 1}); // die hohe Front schließt innen mit ihrem eigenen Blech
      if (flap) { for (int i = -1; i <= 1; i += 2) kid(BRACKET, {i * (W80 / 2 - .0235f), -.135f, -.025f}, i < 0 ? QI : QZ); break; } // gilt für beide: die obere Front ist um 180 Grad gedreht
      float z = -e * .10f; kid(BODY, {0, low ? -.0078f : -.0991f, -.1887f + z}); for (int i = -1; i <= 1; i += 2) kid(SLIDEI, {i * W80 / 2, low ? -.05715f : -.1474f, -FZ + z}, i < 0 ? QI : QZ); break; }
    case P_DOOR: one(DOOR, p.rgb); kid(HDOOR, {0, 0, e * .05f}); if (in && !lite) for (float y : HINGE_Y) kid(CUP, {-.1609f, p.sub ? -y : y, -.0074f}); if (p.ao) kid(LOCK, {0, 0, e * .03f}); break;
  }
}

static bool isFront(u8 t) { return t >= P_FLAP; }
/** Front öffnen: v = 0 zu, 1 offen. Klappt über den Beschlag, dreht im Scharnier oder läuft auf der Schiene. */
static void openPose(const Part &p, float v, V3 &pos, Q &q) {
  auto W = [&](V3 a) { return turn(a, p.wing); };
  if (p.type == P_FLAP || p.type == P_FLAPUP) { float m = p.type == P_FLAP ? 1.f : -1.f; V3 c = flapPoint(v, 0, 0); pos = pos + W({0, c.y * m, c.z - FZ}); q = mul(axis(W({1, 0, 0}), m * v * FLAP_A), q); }
  if (p.type == P_DRAWF) pos = pos + W({0, 0, v * PULL});
  if (p.type == P_DRAWH) pos = pos + W({0, 0, v * (p.sub ? PULL_U : PULL_L)});
  if (p.type == P_DOOR) { float s = p.sub ? 1.f : -1.f; Q t = axis({0, 1, 0}, s * v * DOOR_A); V3 piv = W({s * .1822f, 0, .009f}); pos = pos + piv + rot(t, piv * -1.f); q = mul(t, q); }
}
/** Geschwindigkeit dieses Teils merken: Kantenglättung, Strahlen und Bewegungsunschärfe wandern damit mit. Nach carry rechnet dasselbe Bild ein zweites Mal ohne Zeit, da gilt der Weg seit dem Bild davor. */
static void track(Part &p, float dt) {
  if (dt > 1e-5f) p.po = p.seen ? p.pp : p.cp; else dt = carried ? lastDt : 0;
  curV = p.seen && dt > 1e-5f ? (p.cp - p.po) * (1 / dt) : V3{0, 0, 0}; p.pp = p.cp; p.seen = true; topSpeed = maxf(topSpeed, len(curV));
}

/** Ein Zeitschritt. Rückgabe: Zahl der Teile, die noch unterwegs sind. */
EXPORT(update) int update(float dt, float colorRate) {
  clockT += dt; nevents = 0; int flying = 0; topSpeed = 0; if (dt > 1e-5f) { lastDt = dt; carried = false; }
  for (int k = 0; k < MESHES; k++) cnt[k] = 0;
  explodeV += (explodeT - explodeV) * (1 - expneg(dt * 3.2f)); if (absf(explodeV - explodeT) < .0005f) explodeV = explodeT;
  float hs = dt / 1.25f; hoverV += maxf(-hs, minf(hs, hoverT - hoverV));
  for (int r = 0; r < MAXR; r++) for (int c = 0; c < MAXC; c++) openV[r][c] += (openT[r][c] - openV[r][c]) * (1 - expneg(dt * 5.5f));
  bool lifts = false; for (int i = 0; i < nparts; i++) lifts |= parts[i].alive && parts[i].state != LEAVE && parts[i].fw > 0; // Fußwechsel: abheben, danach fallen und einmal nachfedern
  if (lifts) { hopV = 0; hopY += (HOP - hopY) * (1 - expneg(dt * 9)); flying++; }
  else if (hopY > 0) { flying++; hopV -= 5.5f * dt; hopY += hopV * dt; if (hopY <= 0) { bool hard = hopV < -.3f; hopY = hard ? .0002f : 0; hopV = hard ? hopV * -.26f : 0; for (int i = 0; hard && i < nparts; i++) { const Part &p = parts[i]; if (p.alive && p.type == P_BASE && p.state == REST) ev(p.lead || p.col == 0 ? 1 : 8, {p.home.x, .004f, p.home.z}, 1); } } }
  V3 mid = center(G); stiffen(); static struct { V3 at, n; } hits[256]; int nhits = 0; static struct { short i; float shade; } going[MAXP]; int ngoing = 0;
  // Innenleben nur zeichnen, wo man hineinsieht: Fach offen, Front unterwegs oder Möbel zerlegt
  static bool see[MAXR][MAXC]; float apart = maxf(explodeV, hoverV), rest = 1 - smooth(apart * 6); bool all = apart > 0 || explodeT > 0 || hoverT > 0;
  for (int r = 0; r < MAXR; r++) for (int c = 0; c < MAXC; c++) see[r][c] = all || openV[r][c] > .0005f;
  for (int i = 0; i < nparts; i++) if (parts[i].alive && parts[i].state == FLY && isFront(parts[i].type)) see[parts[i].row][parts[i].col] = true;
  static V3 shown[MAXR * MAXC * 2]; int nshown = 0; for (int i = 0; !all && i < nparts; i++) { const Part &p = parts[i]; if (p.alive && p.type == P_WALL && see[p.row][p.col]) shown[nshown++] = p.home; }
  auto behind = [&](const Part &p) { for (int k = 0; k < nshown; k++) if (len(shown[k] - p.home) < .003f) return true; return false; }; // Durch die Fenster einer Funktionswand fällt der Blick auf die Wand des geschlossenen Nachbarfachs
  static bool loose[MAXC + 2]; for (bool &l : loose) l = false; // Naht, an der gerade getauscht wird: Dort sind die Schrauben heraus
  for (int i = 0; i < nparts; i++) { // Schwebt die passende Leiter neben ihrem Platz, macht die alte Platz
    const Part &f = parts[i]; if (!f.alive || f.type != P_BASE || f.state == LEAVE) continue; if (f.swap && !seated(f)) loose[f.col] = true;
    if (f.spare != OLD_LADDER) continue; float left = 0; for (int j = 0; j < nparts; j++) { const Part &q = parts[j]; if (q.alive && q.type == P_BASE && q.state == FLY && !q.spare && len(q.home - f.home) < .003f) left = q.ts - q.t; } if (left > AWAY) continue;
    static short unit[MAXR + 8]; int n = 0, old = stack(f); V3 hub{0, 0, 0}, d = f.out; for (int j = 0; j < nparts && n < MAXR + 8; j++) { const Part &q = parts[j]; if (q.alive && ladder(q.type) && q.state != LEAVE && stack(q) == old) { unit[n++] = j; hub = hub + q.cp; } }
    depart(unit, n, hub * (1.f / n), d, axis({d.z, 0, -d.x}, .5f * len(V3{d.x, 0, d.z}) * minf(1, 3.f / n)), 0); // hohe Leitern neigen sich weniger, damit sie die neue nicht streifen
  }
  for (int i = 0; i < nparts; i++) {
    Part &p = parts[i]; if (!p.alive) continue;
    // Farbe läuft als Welle durchs Möbel
    V3 want = paint(p.color); float wave = 1 - expneg(dt * colorRate);
    if (p.cdelay > 0) p.cdelay -= dt; else p.rgb = mix(p.rgb, want, wave);
    p.glow *= expneg(dt * 5.f); if (markV > 0 && (markMask >> p.type & 1) && (markColor < 0 || (ladder(p.type) ? p.kit : p.color) == markColor) && (markMat < 0 || p.mat == markMat)) p.glow = maxf(p.glow, markV);
    if (p.state == LEAVE) {
      p.t += dt; float u = clamp01(p.t / .55f), e = u * u * (3 - 2 * u);
      float k = 1 - u * u * u; p.cq = nlerp(p.q0, p.q1, e); p.cp = mix(p.p0, p.p1, e) + rot(mul(p.cq, conj(p.q0)), p.arm) * k; p.cs = p.s0 * k; flying++;
      if (u >= 1) { p.alive = false; continue; }
      p.sep = maxf(p.sep, e); p.sl = minf(p.sl, 1 - e); p.sr = minf(p.sr, 1 - e); track(p, dt); going[ngoing++] = {(short)i, 1 - e}; continue; // zuletzt gezeichnet: Reicht der Platz beim Tausch zweier riesiger Möbel nicht, fehlt vom alten etwas, nie vom neuen
    }
    if (p.spare == OLD_CAP) {                        // Der Aufsatz schiebt sich über die alte Kappe
      bool open = false; for (int j = 0; j < nparts && !open; j++) { const Part &q = parts[j]; open = q.alive && q.state == FLY && (q.type == P_SEG40 || q.type == P_SEG20) && !seated(q) && len(q.home - p.home) < .003f; }
      if (!open) { p.alive = false; continue; }
    }
    auto W = [&](V3 v) { return turn(v, p.wing); };
    // Feder um die Ruhelage
    V3 a = p.off * -95.f - p.vel * 13.f; p.vel = p.vel + a * dt; p.off = p.off + p.vel * dt;
    if (p.fw > 0) { float was = p.fw; p.fw = maxf(0, p.fw - dt); if (was > CHANGE * .5f && p.fw <= CHANGE * .5f) ev(7, {p.home.x, .03f, p.home.z}, .6f); if (p.fw <= 0) { p.was = p.foot; p.glow = 1; } }
    V3 pos = p.home + p.off + V3{0, hopY, 0}; Q q = p.hq; float shade = 1; V3 o = outward(p); u8 ord = ORDER[p.type];
    if (p.flip > 0 && (p.flip -= dt) <= 0) q = p.hq = p.hq2;
    if (p.state == REST && isFront(p.type) && openV[p.row][p.col] > .0005f) openPose(p, openV[p.row][p.col], pos, q);
    bool rail = p.type == P_TUBE80 || p.type == P_TUBE40;
    if (p.state == REST) {                           // Verbinder rasten ein, dann drehen sich die Schrauben hinein
      if (p.fix < 1) { p.fix = minf(1, p.fix + dt / .42f); flying++; }
      p.sep = rail ? 1 - smooth(p.fix * 2.2f) : 0;
      if (rail) for (int k = 0; k < 2; k++) {
        float &t = k ? p.sr : p.sl, want = (p.ao & (k ? SCREW_R : SCREW_L)) && p.fix > .4f && !loose[p.col + k] ? 1 : 0; if (t == want) continue;
        if (want > t && t == 0) ev(7, p.home + rot(p.hq, {(k ? .5f : -.5f) * (p.type == P_TUBE80 ? W80 : W40), 0, 0}), .5f);
        t += maxf(-dt / .5f, minf(dt / .5f, want - t)); flying++;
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
    float ex = p.ex = smooth(explodeV * 1.7f - .7f * (1 - ord / 6.f)); // Fronten zuerst, Leitern zuletzt
    if (ex > 0) {
      V3 rel = p.home - mid; bool lad = ladder(p.type); float w = clockT * .5f + p.seedv * 6;
      V3 d{rel.x * .42f * spreadX, lad ? .06f + mid.y * .34f * (spreadY - 1) + p.unit * GAP : p.home.y * .34f * spreadY + .02f, bent(G) ? rel.z * .42f * spreadX : 0}; d = d + V3{o.x * spreadX, o.y, o.z} * .62f;
      if (!lad) d = d + V3{0, sinf_(w) * .008f, 0};
      pos = pos + d * ex; shade *= 1 - .85f * ex;
      if (!lad) q = mul(axis({p.type >= P_BACK80 ? sinf_(p.seedv * 40) * .3f : 0, sinf_(p.seedv * 90), 0}, ex * (.05f + .03f * sinf_(w * .8f))), q);
    }
    p.cs = 1;
    if (p.state == FLY) {
      float lift = smooth(p.t / p.tc); p.sep = rail ? lift : lift * (1 - smooth((p.t - p.ts + .35f) / .35f)); p.sl = p.sr = 1 - lift;
      flying++; p.t += dt; float drift = p.t * 1.3f + p.seedv * 6;
      V3 cl = p.p1 + p.off + V3{0, sinf_(drift) * .012f, 0}, aim = pos - p.arm; Q cq = mul(axis({0, 1, .3f}, sinf_(drift * .6f) * .07f), p.q1);
      if (p.t < p.ts) {
        float u = smooth(p.t / p.tc); V3 m = mix(p.p0, cl, .5f) + V3{0, .10f, .18f};
        V3 A = mix(p.p0, m, u), Bq = mix(m, cl, u); p.cp = mix(A, Bq, u); p.cq = nlerp(p.q0, cq, u); p.cs = p.s0 + (1 - p.s0) * u; shade = 1 - u;
      } else {
        float u = clamp01((p.t - p.ts) / p.td), e = u * u * (3 - 2 * u); e = e * .35f + (1 - (1 - u) * (1 - u) * (1 - u)) * .65f;
        V3 in = ladder(p.type) ? p.in : o; if (rail) in = W({p.seedv > .5f ? .9f : -.9f, 0, 0}); // Rohre schieben sich seitlich ein
        V3 dock = aim + in * .26f, A = mix(cl, dock, e), Bq = mix(dock, aim, e);
        p.cp = mix(A, Bq, e); p.cq = nlerp(cq, q, smooth(u * 1.15f)); shade *= u;
        if (u >= 1) {                                // eingerastet, eine Leiter meldet sich dabei nur einmal
          bool one = !ladder(p.type) || p.lead; p.state = REST; p.fix = rail ? -.3f : 1; p.glow = 1; if (one) ev(ord, p.home, ord >= 5 ? 1.f : .55f);
          V3 n = in * (-1.f / (len(in) + .01f)); p.vel = p.vel + n * .16f; if (one && nhits < 256) hits[nhits++] = {p.home, n};
        }
      }
      if (ladder(p.type)) p.cp = p.cp + rot(mul(p.cq, conj(q)), p.arm) * p.cs; // vom Drehpunkt der Leiter zu diesem Stück
    } else { p.cp = pos; p.cq = q; }
    bool in = p.state != REST || see[p.row][p.col]; lite = !in && p.type == P_WALL && behind(p); // dort genügt das Blech
    track(p, dt); draw(p, clamp01(shade), p.state == REST ? openV[p.row][p.col] * rest : 0, in || lite); lite = false;
  }
  for (int k = 0; k < ngoing; k++) draw(parts[going[k].i], going[k].shade, 0, true);
  while (nparts > 0 && !parts[nparts - 1].alive) nparts--;
  for (int h = 0; h < nhits; h++) for (int j = 0; j < nparts; j++) if (parts[j].alive && parts[j].state == REST) { // Nachbarn spüren das Einrasten
    float d = len(parts[j].home - hits[h].at); if (d < .5f && d > .001f) parts[j].vel = parts[j].vel + hits[h].n * (.035f * (1 - d * 2));
  }
  carried = false; return flying;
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
 * kind: 1 breit, 2 Eckstück, 4 nur 20 cm hoch, 8 Eckstück nach außen, 16 Eckstück ohne Eckfeld. Das Eckstück ist ein L aus offenem 80er, Eckfeld und Flügel, der Flügel trägt den Modultyp. Der 20er-Aufsatz hat keine Füße.
 * which 0: alles, 1: ohne Fronten, 2 und 3: nur die erste oder zweite Front, v weit geöffnet, 9: nur das 80er am Eckstück, ohne Eckfeld samt der Leiter an der Ecke, sonst fehlt es. Rückgabe: Zahl der Fronten.
 */
EXPORT(thumb) int thumb(int type, int kind, int color, int mat, int which, float v) {
  static Grid g; bool nook = kind & 2, out = kind & 8, direct = kind & 16; Cell own{(u8)type, (u8)color, (u8)mat, (u8)(kind >> 2 & 1)}; int n0 = !nook ? 0 : direct ? 1 : 2; g.rows = 1; g.cols = n0 + 1; g.nrun = nook ? 2 : 1;
  g.w[0] = W80; g.w[1] = WC; g.c[0][0] = {OPEN_FULL, (u8)color, 0, 0}; g.c[0][1] = {OPEN_BARE, (u8)color, 0, 0}; g.w[n0] = kind & 1 ? W80 : W40; g.c[0][n0] = own; g.x0 = (nook && !direct ? W80 + WC : g.w[0]) * -.5f;
  float e = -g.x0, k = out ? -1.f : 1.f; g.run[0] = {0, (short)(nook ? n0 : 1), 0, 0, g.x0, g.x0, 0}; g.run[1] = {(short)n0, (short)(n0 + 1), (u8)(out ? 3 : 1), 0, e, e - PZ, PZ * k}; for (int c = 0; c < 3; c++) g.rn[c] = nook && c == n0, g.fl[c] = 0;
  if (nook) { g.fl[n0 - 1] = (short)(!direct ? FIELD : out ? 0 : HOST_R); g.fl[n0] = (short)(HANG_L | (direct ? DIR_L : 0) | (out ? OUT_L : 0)); }
  V3 mid{0, Y0 + cellH(own) / 2, nook ? g.w[n0] / 2 * k : 0}; layout(g); for (int k = 0; k < MESHES; k++) cnt[k] = 0;
  int fronts = 0; curV = {0, 0, 0}; lite = true;
  for (int i = 0; i < nslots; i++) {
    Slot &s = slots[i]; bool f = isFront(s.type); int n = f ? 2 + fronts++ : nook && (s.col == 0 || (direct && s.col == 1 && ladder(s.type))) ? 9 : 1; if ((which && which != n) || (own.low && s.type == P_BASE)) continue;
    Part p = Part(); p.type = s.type; p.mat = s.mat; p.sub = s.sub; p.ao = s.ao; p.wing = s.wing; p.rgb = WHITE; p.cp = s.p - mid; p.cq = s.q; p.cs = 1; seat(p);
    if (f && v > 0) openPose(p, v, p.cp, p.cq); draw(p, 1, 0, true);
  }
  lite = false; return fronts;
}
/** Strahl gegen alle Module. Rückgabe: Reihe*32+Spalte oder -1. */
EXPORT(pick) int pick(float ox, float oy, float oz, float dx, float dy, float dz) {
  float best = 1e9f; int hit = -1;
  for (int r = 0; r < G.rows; r++) for (int c = 0; c < G.cols; c++) if (G.c[r][c].type) {
    const Run &w = run(G, c); float hx = HX[w.t], hz = HZ[w.t], px = ox - w.x, pz = oz - w.z, O[3] = {w.X + hx * px + hz * pz, oy, hx * pz - hz * px}, D[3] = {hx * dx + hz * dz, dy, hx * dz - hz * dx}; // Strahl in die Abwicklung zurückdrehen
    float ex = openV[r][c] > .2f ? .22f : 0, lo[3] = {colX(G, c), levelY(G, r, c), -PZ}, hi[3] = {lo[0] + G.w[c], lo[1] + cellH(G.c[r][c]), PZ + .01f + ex + hoverV * .3f}, a = 0, b = 1e9f;
    for (int k = 0; k < 3; k++) { float inv = 1 / (absf(D[k]) < 1e-7f ? 1e-7f : D[k]), t0 = (lo[k] - O[k]) * inv, t1 = (hi[k] - O[k]) * inv; if (t0 > t1) { float t = t0; t0 = t1; t1 = t; } a = maxf(a, t0); b = minf(b, t1); }
    if (a <= b && a < best) { best = a; hit = r * 32 + c; }
  }
  return hit;
}
/** io[0..5]: Hüllkasten min/max des Zielaufbaus, io[6] und io[7]: so weit reichen links und rechts der Mitte Flügel über die Front der Grundreihe hinaus, io[9]: so weit ragt das Möbel über die Tiefe einer Reihe hinaus */
EXPORT(bounds) void bounds() {
  V3 m = center(G); Plan p = plan(G); int b = 0; while (b + 1 < G.nrun && G.run[b].left) b++; Plan q = plan(G, G.run[b]);
  io[0] = p.x0; io[3] = p.x1; io[1] = 0; io[4] = m.y * 2 + .0183f; io[2] = p.z0; io[5] = p.z1 + .03f; io[6] = io[7] = 0; io[9] = bent(G) ? p.z1 - PZ : 0;
  for (int i = 0; i < G.nrun; i++) if (G.run[i].t & 1) { Plan f = plan(G, G.run[i]); float &l = io[f.x0 + f.x1 > q.x0 + q.x1 ? 7 : 6]; l = maxf(l, f.z1 - q.z1); }
}
/** Zahl der Leitern oder Aufsätze einer Größe, für den Abgleich mit der Stückliste. */
EXPORT(count_kit) int count_kit(int kit) { int n = 0; for (int i = 0; i < nparts; i++) { const Part &p = parts[i]; n += p.alive && p.state != LEAVE && !p.spare && p.kit == kit && p.type == (kit == EXT40 ? P_SEG40 : P_BASE); } return n; }
/** Zahl der sichtbaren Teile je Sorte, für den Abgleich mit der Stückliste. */
EXPORT(count_type) int count_type(int t) { int n = 0; for (int i = 0; i < nparts; i++) if (parts[i].alive && parts[i].state != LEAVE && !parts[i].spare && parts[i].type == t) n++; return n; }

extern "C" void *memset(void *d, int c, __SIZE_TYPE__ n) { u8 *p = (u8 *)d; while (n--) *p++ = (u8)c; return d; }
extern "C" void *memcpy(void *d, const void *s, __SIZE_TYPE__ n) { u8 *p = (u8 *)d; const u8 *q = (const u8 *)s; while (n--) *p++ = *q++; return d; }
