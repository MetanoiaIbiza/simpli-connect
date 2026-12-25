// SIMPLI Connect: liest aus einem Zimmerfoto, wie die Kamera stand.
//
// 1. Kanten im Graubild suchen und zu geraden Strecken verbinden.
// 2. Die Kameraneigung suchen, bei der die meisten Strecken senkrecht stehen
//    oder einer der beiden Wandrichtungen folgen. So steht das Möbel gerade,
//    ohne dass jemand etwas ausrichten muss.
// 3. Fein nachstellen und melden, wie verlässlich das Ergebnis ist.
//
// Fehlt dem Foto die Brennweite (verschickte Bilder verlieren sie oft), ruft die Seite solve()
// mit mehreren auf: Nur bei der richtigen passen Senkrechte und beide Wandrichtungen zusammen.
//
// Kamera wie in three.js: x rechts, y oben, Blick entlang -z. Winkel im Bogenmaß.
// Bauen: tools/build-engine.sh. Für Tests läuft dieselbe Datei auch als normales Programm.
#ifdef __wasm__
#define EXPORT(n) extern "C" __attribute__((export_name(#n), visibility("default")))
extern "C" void *memset(void *d, int v, unsigned long n) { unsigned char *p = (unsigned char *)d; while (n--) *p++ = (unsigned char)v; return d; }
extern "C" void *memcpy(void *d, const void *s, unsigned long n) { unsigned char *p = (unsigned char *)d; const unsigned char *q = (const unsigned char *)s; while (n--) *p++ = *q++; return d; }
#else
#define EXPORT(n) extern "C"
#endif
typedef unsigned char u8; typedef unsigned int u32;

static const float PI = 3.14159265f, RAD = PI / 180;
static inline float sqrtf_(float x) { return __builtin_sqrtf(x); }
static inline float absf(float x) { return __builtin_fabsf(x); }
static float sinf_(float x) { x -= __builtin_floorf(x / (2 * PI) + .5f) * 2 * PI; if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; float y = x * x; return x * (1 + y * (-1.f / 6 + y * (1.f / 120 + y * (-1.f / 5040 + y / 362880)))); }
static inline float cosf_(float x) { return sinf_(x + PI / 2); }

enum { MAX = 640, AREA = MAX * MAX, SEG = 1200 };
static u8 image[AREA], used[AREA];
static float smooth[AREA], gx[AREA], gy[AREA], mag[AREA];
static u32 order[AREA], region[AREA];
/** Strecke: Mitte und Richtung in Bildeinheiten der Brennweite, Gewicht, Endpunkte in Pixeln, Zuordnung */
struct Seg { float mx, my, sx, sy, w, x1, y1, x2, y2; int kind; };
static Seg segs[SEG]; static int count, W, H; static float out[32];
static float MX[SEG], MY[SEG], SX[SEG], SY[SEG], WT[SEG]; // dieselben Strecken, so gelegt, dass der Prozessor vier auf einmal rechnet

static void gradient(int w, int h) {
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { // 3x3 weich
    int s = 0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int X = x + i, Y = y + j; X = X < 0 ? 0 : X >= w ? w - 1 : X; Y = Y < 0 ? 0 : Y >= h ? h - 1 : Y; s += image[Y * w + X] * (2 - (i != 0)) * (2 - (j != 0)); }
    smooth[y * w + x] = s / 16.f;
  }
  for (int i = 0; i < w * h; i++) mag[i] = 0;
  for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) {
    const float *p = smooth + y * w + x; float a = (3 * (p[1 - w] - p[-1 - w]) + 10 * (p[1] - p[-1]) + 3 * (p[1 + w] - p[w - 1])) / 32, b = (3 * (p[w - 1] - p[-w - 1]) + 10 * (p[w] - p[-w]) + 3 * (p[w + 1] - p[1 - w])) / 32, m = sqrtf_(a * a + b * b);
    int i = y * w + x; if (m > 1e-3f) { gx[i] = a / m; gy[i] = b / m; } mag[i] = m;
  }
}
/** Zusammenhängende Pixel gleicher Kantenrichtung zu einer Strecke machen */
static void segments(int w, int h, float least) {
  constexpr int BINS = 512; static u32 head[BINS + 1]; const float low = 1.6f; count = 0; for (auto &v : head) v = 0;
  auto bin = [](float m) { int b = (int)(m * 8); return b >= BINS ? 0 : BINS - 1 - b; };
  for (int i = 0; i < w * h; i++) { used[i] = mag[i] < low; if (!used[i]) head[bin(mag[i]) + 1]++; }
  for (int b = 0; b < BINS; b++) head[b + 1] += head[b]; u32 total = head[BINS]; { static u32 at[BINS]; for (int b = 0; b < BINS; b++) at[b] = head[b]; for (int i = 0; i < w * h; i++) if (!used[i]) order[at[bin(mag[i])]++] = i; }
  for (u32 o = 0; o < total && count < SEG; o++) {
    int seed = order[o]; if (used[seed]) continue; int n = 0; region[n++] = seed; used[seed] = 1; float dx = gx[seed], dy = gy[seed], ax = dx, ay = dy;
    for (int k = 0; k < n; k++) { int c = region[k], cx = c % w, cy = c / w; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int X = cx + i, Y = cy + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; int q = Y * w + X;
      if (used[q] || gx[q] * ax + gy[q] * ay < .924f) continue; used[q] = 1; region[n++] = q; dx += gx[q]; dy += gy[q]; float l = 1 / sqrtf_(dx * dx + dy * dy); ax = dx * l; ay = dy * l; } }
    if (n < least) continue; float s = 0, mx = 0, my = 0; for (int k = 0; k < n; k++) { int c = region[k]; float m = mag[c]; s += m; mx += m * (c % w); my += m * (c / w); } mx /= s; my /= s;
    float xx = 0, yy = 0, xy = 0; for (int k = 0; k < n; k++) { int c = region[k]; float m = mag[c], X = c % w - mx, Y = c / w - my; xx += m * X * X; yy += m * Y * Y; xy += m * X * Y; } xx /= s; yy /= s; xy /= s;
    float half = (xx - yy) / 2, root = sqrtf_(half * half + xy * xy), big = (xx + yy) / 2 + root, thin = (xx + yy) / 2 - root, ex, ey; if (xx > yy) { ex = big - yy; ey = xy; } else { ex = xy; ey = big - xx; } float l = sqrtf_(ex * ex + ey * ey); if (l < 1e-6f) continue; ex /= l; ey /= l;
    float a = 1e9f, b = -1e9f; for (int k = 0; k < n; k++) { int c = region[k]; float t = (c % w - mx) * ex + (c / w - my) * ey; if (t < a) a = t; if (t > b) b = t; }
    float size = b - a; if (size < least || thin > 1.3f + size * .004f || n < size * .8f) continue;
    Seg &g = segs[count++]; g.x1 = mx + ex * a; g.y1 = my + ey * a; g.x2 = mx + ex * b; g.y2 = my + ey * b; g.mx = (g.x1 + g.x2) / 2 - (w - 1) * .5f; g.my = (h - 1) * .5f - (g.y1 + g.y2) / 2; g.sx = ex; g.sy = -ey; g.kind = 0;
    float c = s / n; g.w = size * (c > 12 ? 1 : .35f + .65f * c / 12);
  }
  // längste zuerst, damit die Suche mit wenigen auskommt
  for (int i = 1; i < count; i++) { Seg t = segs[i]; int j = i - 1; while (j >= 0 && segs[j].w < t.w) { segs[j + 1] = segs[j]; j--; } segs[j + 1] = t; }
}

struct V { float x, y, z; };
struct Frame { V up, a, b; }; // a: entlang der Wand, b: aus der Wand heraus zur Kamera
static Frame axes(float pitch, float roll, float yaw) {
  float ct = cosf_(pitch), st = sinf_(pitch), cr = cosf_(roll), sr = sinf_(roll), c = cosf_(yaw), s = sinf_(yaw);
  V right{cr, -sr, 0}, fwd{sr * st, cr * st, -ct}; return {{sr * ct, cr * ct, st}, {c * right.x + s * fwd.x, c * right.y + s * fwd.y, s * fwd.z}, {s * right.x - c * fwd.x, s * right.y - c * fwd.y, -c * fwd.z}};
}
/** Wie gut zeigt die Strecke zum Fluchtpunkt der Richtung d? 1 = genau, 0 = daneben */
static inline float fit(int i, const V &d, float k) { float tx = d.x + MX[i] * d.z, ty = d.y + MY[i] * d.z, l = tx * tx + ty * ty, c = tx * SY[i] - ty * SX[i], q = 1 - c * c * k / (l + 1e-9f); q = q > 0 ? q : 0; return l > .0025f ? q : 0; }
static float prior(float pitch, float roll) { float p = (pitch - 12 * RAD) / (50 * RAD), r = roll / (12 * RAD); return 1 - .10f * p * p - .22f * r * r; }
static float score(float pitch, float roll, float yaw, float k, int n) {
  Frame F = axes(pitch, roll, yaw); float s = 0; for (int i = 0; i < n; i++) { float u = fit(i, F.up, k), a = fit(i, F.a, k), b = fit(i, F.b, k); u = a > u ? a : u; u = b > u ? b : u; s += u * WT[i]; } return s * prior(pitch, roll);
}

EXPORT(input) u8 *input() { return image; }
EXPORT(result) float *result() { return out; }
EXPORT(lines) float *lines() { return &segs[0].mx; }
/** Strecken im Graubild w x h suchen, liefert ihre Zahl */
EXPORT(analyse) int analyse(int w, int h) { W = w; H = h; gradient(w, h); segments(w, h, (w > h ? w : h) * .028f); return count; }
/** f: Brennweite in Pixeln. known: Neigung ist schon bekannt (aus dem Lagesensor des Handys), dann wird nur die Wandrichtung gesucht. */
EXPORT(solve) int solve(float f, int known, float pitch0, float roll0) {
  int w = W, h = H; for (auto &v : out) v = 0; out[8] = (float)count; if (count < 4) return 0;
  for (int i = 0; i < count; i++) { const Seg &g = segs[i]; MX[i] = g.mx / f; MY[i] = g.my / f; SX[i] = g.sx; SY[i] = g.sy; WT[i] = g.w; }
  struct Hit { float s, p, r, y; }; enum { KEEP = 6 }; Hit best[KEEP]; for (auto &b : best) b = {-1, 0, 0, 0};
  const float K0 = 1 / (.052f * .052f); int n = count < 170 ? count : 170;
  int P0 = known ? 0 : -20, P1 = known ? 0 : 38, R = known ? 0 : 7;
  for (int p = P0; p <= P1; p++) for (int r = -R; r <= R; r++) for (int y = -18; y < 18; y++) {
    float P = known ? pitch0 : p * 1.5f * RAD, Q = known ? roll0 : r * 1.5f * RAD, Y = y * 2.5f * RAD, s = score(P, Q, Y, K0, n);
    int k = -1; for (int i = 0; i < KEEP; i++) if (best[i].s >= 0 && absf(best[i].p - P) < 4 * RAD && absf(best[i].r - Q) < 4 * RAD && absf(best[i].y - Y) < 6 * RAD) k = i; // Nachbarn zusammenfassen
    if (k >= 0) { if (s > best[k].s) best[k] = {s, P, Q, Y}; continue; } for (int i = 0; i < KEEP; i++) if (k < 0 || best[i].s < best[k].s) k = i; if (s > best[k].s) best[k] = {s, P, Q, Y};
  }
  Hit top{-1, 0, 0, 0}; for (auto &b : best) if (b.s >= 0) { // fein nachstellen: Toleranz wird enger
    for (int stage = 0; stage < 3; stage++) { float tol = stage == 0 ? .040f : stage == 1 ? .024f : .015f, K = 1 / (tol * tol), step = (stage == 0 ? 1.f : stage == 1 ? .5f : .2f) * RAD; b.s = score(b.p, b.r, b.y, K, count);
      for (int it = 0; it < 26; it++) { bool moved = false; for (int d = 0; d < 6; d++) { if (known && d < 4) continue; float q = d & 1 ? -step : step; Hit t = b; (d < 2 ? t.p : d < 4 ? t.r : t.y) += q; t.s = score(t.p, t.r, t.y, K, count); if (t.s > b.s) { b = t; moved = true; } } if (!moved) { step *= .5f; if (step < .02f * RAD) break; } } }
    if (b.s > top.s) top = b; }
  while (top.y > PI / 4) top.y -= PI / 2; while (top.y <= -PI / 4) top.y += PI / 2;
  // Zuordnung und Verlässlichkeit
  Frame F = axes(top.p, top.r, top.y); const float K = 1 / (.026f * .026f); float all = 0, W[4] = {}, X = 0, XX = 0; for (int i = 0; i < count; i++) { Seg &g = segs[i]; float u = fit(i, F.up, K), a = fit(i, F.a, K), b = fit(i, F.b, K); g.kind = u > 0 && u >= a && u >= b ? 1 : a > 0 && a >= b ? 2 : b > 0 ? 3 : 0; all += g.w; W[g.kind] += g.w; if (g.kind == 1) { X += g.w * MX[i]; XX += g.w * MX[i] * MX[i]; } }
  float spread = W[1] > 0 ? sqrtf_(XX / W[1] - (X / W[1]) * (X / W[1])) : 0, side = (float)(w > h ? w : h);
  out[0] = top.p; out[1] = top.r; out[2] = top.y; out[3] = 1 - W[0] / all; out[4] = W[1] / side; out[5] = spread; out[6] = W[2] / side; out[7] = W[3] / side;
  return 1;
}

// ---- Boden und Wände ----
//
// Mit bekannter Kamera ist der sichtbare Boden ein Rechteck: hinten die Wand im Abstand D, links und rechts
// die Seitenwände. Gesucht ist das Rechteck, das Farben und Kanten am besten trennt: Boden sieht anders aus
// als Wand, und wo beide sich treffen, läuft eine Kante. Alles in Kamerahöhen.
constexpr int TONE = 200, PALETTE = 6 * 6 * 6 * 2, ND = 320, NT = 360;
static u8 tone[TONE * TONE * 4]; static unsigned short hue[TONE * TONE]; static short row[TONE * TONE], col[TONE * TONE]; static float still[TONE * TONE];
static float sum[ND + 1][NT + 1], back[ND + 1][NT + 1], side[NT + 1][ND + 1], seen[ND + 1][NT + 1], seenSide[NT + 1][ND + 1], plan[16];
static float expf_(float x) { x = x < -30 ? -30 : x > 30 ? 30 : x; float y = 1 + x / 1024; for (int i = 0; i < 10; i++) y *= y; return y; }
static float logf_(float x) { union { float f; u32 i; } u = {x}; int e = (int)(u.i >> 23) - 127; u.i = (u.i & 0x7fffff) | 0x3f800000; float m = (u.f - 1) / (u.f + 1), q = m * m; return e * .69314718f + 2 * m * (1 + q * (1.f / 3 + q * (1.f / 5 + q / 7))); }
static float atanf_(float x) { float a = absf(x), s = a > 1 ? 1 / a : a, q = s * s, r = s * (.99997726f + q * (-.33262347f + q * (.19354346f + q * (-.11643287f + q * (.05265332f - q * .01172120f))))); if (a > 1) r = PI / 2 - r; return x < 0 ? -r : r; }
static float tanf_(float x) { return sinf_(x) / cosf_(x); }
static const float EDGE = 10, FILL = .3f, E0 = .15f, SOFT = 1.5f, LEARN = 2, RARE = .0015f; // Gewicht von Kante und Farbe, an 47 gerenderten Zimmern eingestellt
static const float Q1 = 1.5f, Q0 = .11f; // Abstand der hinteren Wand von 1/Q1 bis 1/Q0
static float dist(float k) { return 1 / (Q1 - (Q1 - Q0) * k / (ND - 1)); }
static float lateral(float t) { return tanf_((t / NT * 2 - 1) * 85 * RAD); }
/** Wie deutlich läuft bei (x, y) eine Kante quer zur Normalen n? 0 bis 1 */
static float edge(float x, float y, float nx, float ny) { float best = 0; for (int o = -1; o <= 1; o++) { int X = (int)(x + nx * o + .5f), Y = (int)(y + ny * o + .5f); if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) continue; int i = Y * W + X; float c = absf(gx[i] * nx + gy[i] * ny), m = mag[i] * c * c * c * c; if (m > best) best = m; } return best / (best + SOFT); }

EXPORT(tones) u8 *tones() { return tone; }
EXPORT(walls) float *walls(int w, int h, float f, float pitch, float roll, float yaw) {
  Frame F = axes(pitch, roll, yaw); const float s = (float)W / w; auto dot = [](const V &a, float x, float y) { return a.x * x + a.y * y - a.z; };
  const int n = w * h;
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
    int i = y * w + x; const u8 *c = tone + i * 4; float r = c[0] + 6.f, g = c[1] + 6.f, b = c[2] + 6.f, l = (r + g + b) / 3, rg = logf_(r / g) * 5 + 2.2f, bg = logf_(b / g) * 4 + 3.4f; int L = (int)(l * 6 / 262), A = (int)(rg < 0 ? 0 : rg > 5 ? 5 : rg), B = (int)(bg < 0 ? 0 : bg > 5 ? 5 : bg);
    float rough = 0; int X = (int)(x * s), Y = (int)(y * s), z = (int)s + 1; for (int j = 0; j < z; j++) for (int k = 0; k < z; k++) if (X + k < W && Y + j < H) { float m = mag[(Y + j) * W + X + k]; if (m > rough) rough = m; }
    hue[i] = (unsigned short)(((L * 6 + A) * 6 + B) * 2 + (rough > 2.2f));
    float px = (x + .5f - w * .5f) * s / f, py = (h * .5f - y - .5f) * s / f, u = dot(F.up, px, py), a = dot(F.a, px, py), d = -dot(F.b, px, py);
    if (u > -.02f) { row[i] = u < .75f * sqrtf_(px * px + py * py + 1) * .5f ? -1 : -2; col[i] = 0; still[i] = 0; continue; } a /= -u; d /= -u; // Bodenpunkt
    float q = d > .01f ? (Q1 - 1 / d) / (Q1 - Q0) * (ND - 1) : 0; int k = q < 0 ? 0 : (int)q + 1; row[i] = (short)(k > ND ? ND : k); float t = (atanf_(a) / (85 * RAD) + 1) * .5f * NT; col[i] = (short)(t < 0 ? 0 : t >= NT ? NT - 1 : t);
    float near = d > .01f ? 1 / d : 9, wide = 1 / (absf(a) + .05f); still[i] = 1 / (1 + expf_((.40f - near) / .11f)) / (1 + expf_((.45f - wide) / .12f));
  }
  // Kanten entlang aller möglichen Fußlinien
  auto shot = [&](V p, float &x, float &y) { float X = F.up.x * p.y + F.a.x * p.x - F.b.x * p.z, Y = F.up.y * p.y + F.a.y * p.x - F.b.y * p.z, Z = -(F.up.z * p.y + F.a.z * p.x - F.b.z * p.z); if (Z < .15f) return false; x = W * .5f + f * X / Z; y = H * .5f - f * Y / Z; return x > 2 && y > 2 && x < W - 3 && y < H - 3; };
  auto piece = [&](V p, V q, float &len) { float x0, y0, x1, y1; len = 0; if (!shot(p, x0, y0) || !shot(q, x1, y1)) return 0.f; float dx = x1 - x0, dy = y1 - y0, l = sqrtf_(dx * dx + dy * dy); if (l < 1e-3f) return 0.f; len = l / s; int m = (int)(l / 5) + 1; float e = 0; for (int i = 0; i < m; i++) { float t = (i + .5f) / m; e += edge(x0 + dx * t, y0 + dy * t, -dy / l, dx / l); } return e / m * len; };
  static float lat[NT + 1], dep[ND + 1]; for (int t = 0; t <= NT; t++) lat[t] = lateral((float)t); for (int k = 0; k <= ND; k++) dep[k] = dist((float)(k < ND ? k : ND - 1));
  for (int k = 0; k < ND; k++) { back[k][0] = seen[k][0] = 0; for (int t = 0; t < NT; t++) { float l, e = piece({lat[t], -1, dep[k]}, {lat[t + 1], -1, dep[k]}, l); back[k][t + 1] = back[k][t] + e - E0 * l; seen[k][t + 1] = seen[k][t] + l; } }
  for (int t = 0; t <= NT; t++) { float l, e = 0; side[t][0] = seenSide[t][0] = 0; for (int k = 0; k < ND; k++) { e = t == 0 || t == NT ? 0 : piece({lat[t], -1, k ? dep[k - 1] : .05f}, {lat[t], -1, dep[k]}, l); if (t == 0 || t == NT) l = 0; side[t][k + 1] = side[t][k] + e - E0 * l; seenSide[t][k + 1] = seenSide[t][k] + l; } }
  // Senkrechte über einer Zimmerecke: für jede Blickrichtung aufsummiert von unten nach oben
  constexpr int NV = 600, NE = 80; static float up[NV][NE + 1], corner[ND][NT + 1]; for (int v = 0; v < NV; v++) { float o = (v - NV / 2) * .2f * RAD, so = sinf_(o), co = cosf_(o); up[v][0] = 0; for (int e = 0; e < NE; e++) { float e0 = (e - 55) * RAD, e1 = e0 + RAD, l, q = piece({so * cosf_(e0), sinf_(e0), co * cosf_(e0)}, {so * cosf_(e1), sinf_(e1), co * cosf_(e1)}, l); up[v][e + 1] = up[v][e] + q - E0 * l; } }
  for (int k = 0; k < ND; k++) for (int t = 0; t <= NT; t++) { float r = sqrtf_(lat[t] * lat[t] + dep[k] * dep[k]); int v = (int)(atanf_(lat[t] / dep[k]) / RAD * 5 + NV / 2 + .5f), e = (int)(57.5f - atanf_(1 / r) / RAD); corner[k][t] = v < 0 || v >= NV || e < 0 ? 0 : up[v][NE] - up[v][e]; }
  // Farben: erst grob nach Lage geschätzt, dann mit dem gefundenen Rechteck nachgelernt
  static float hf[PALETTE], hn[PALETTE], ev[PALETTE]; int K = ND, Lt = 0, Rt = NT; float top = -1e9f;
  for (int pass = 0; pass < 5; pass++) {
    for (int i = 0; i < PALETTE; i++) hf[i] = hn[i] = 0; float nf = 0, nn = 0;
    for (int i = 0; i < n; i++) { if (row[i] == -2) continue; float p = row[i] < 0 ? 0 : pass == 0 ? still[i] : row[i] <= K && col[i] >= Lt && col[i] < Rt ? 1.f : 0.f; hf[hue[i]] += p; hn[hue[i]] += 1 - p; nf += p; nn += 1 - p; }
    for (int i = 0; i < PALETTE; i++) { float v = logf_((hf[i] / (nf + 1) + RARE) / (hn[i] / (nn + 1) + RARE)); ev[i] = v > LEARN ? LEARN : v < -LEARN ? -LEARN : v; }
    for (int k = 0; k <= ND; k++) for (int t = 0; t <= NT; t++) sum[k][t] = 0;
    for (int i = 0; i < n; i++) if (row[i] >= 0) sum[row[i]][col[i] + 1] += ev[hue[i]];
    for (int k = 0; k <= ND; k++) { float run = 0; for (int t = 1; t <= NT; t++) { run += sum[k][t]; sum[k][t] = run + (k ? sum[k - 1][t] : 0); } }
    top = -1e9f; int bk = K, bl = Lt, br = Rt;
    for (int k = 8; k < ND; k++) { float vl = -1e9f, vr = -1e9f; int l = 0, r = NT; // links und rechts stören sich nicht
      for (int t = 0; t <= NT; t++) { float a = FILL * sum[k][t] + EDGE * back[k][t], b = EDGE * (side[t][k + 1] + corner[k][t]); if (t < NT / 2 - 10 && b - a > vl) { vl = b - a; l = t; } if (t > NT / 2 + 10 && a + b > vr) { vr = a + b; r = t; } }
      if (vl + vr > top) { top = vl + vr; bk = k; bl = l; br = r; } }
    bool same = bk == K && bl == Lt && br == Rt; K = bk; Lt = bl; Rt = br; if (same) break;
  }
  auto part = [&](float e, float l) { return l > 1 ? e / l + E0 : 0; };
  // Sockelleiste: ihre Oberkante ist oft deutlicher als ihr Fuß. Liegt knapp darunter eine zweite Kante, zählt diese.
  auto nk = [&](float d) { int k = (int)((Q1 - 1 / d) / (Q1 - Q0) * (ND - 1) + .5f); return k < 1 ? 1 : k > ND - 1 ? ND - 1 : k; }; auto nt = [&](float a) { int t = (int)((atanf_(a) / (85 * RAD) + 1) * .5f * NT + .5f); return t < 0 ? 0 : t > NT ? NT : t; };
  auto hold = [&](float q) { int k = nk(dep[K] * q), l = Lt ? nt(lat[Lt] * q) : 0, r = Rt < NT ? nt(lat[Rt] * q) : NT; float e = back[k][r] - back[k][l] + side[l][k + 1] + side[r][k + 1], n = seen[k][r] - seen[k][l] + seenSide[l][k + 1] + seenSide[r][k + 1]; return part(e, n); };
  { float e1 = hold(1), low = e1, q = 1; for (float a = .99f; a > .905f; a -= .004f) { float e = hold(a); if (e < low) low = e; if (e > .5f * e1 && e > low + .12f && e >= hold(a - .004f) && e >= hold(a - .008f)) { q = a; break; } } if (q < 1) { K = nk(dep[K] * q); if (Lt) Lt = nt(lat[Lt] * q); if (Rt < NT) Rt = nt(lat[Rt] * q); } }
  float lb = seen[K][Rt] - seen[K][Lt], ll = seenSide[Lt][K + 1], lr = seenSide[Rt][K + 1]; plan[0] = dep[K]; plan[1] = lat[Lt]; plan[2] = lat[Rt];
  plan[3] = part(back[K][Rt] - back[K][Lt], lb); plan[4] = part(side[Lt][K + 1], ll); plan[5] = part(side[Rt][K + 1], lr);
  // Seitenwand oder nur eine Fuge? Hinter einer Wand sieht es anders aus als auf dem Boden davor.
  auto beside = [&](int t) { if (!t || t == NT) return 0.f; float c = lat[t], in = 0, out = 0, ni = 1, no = 1; int a = nt(c * .72f), b = nt(c * 1.45f), lo = a < b ? a : b, hi = a < b ? b : a, from = nk(dep[K] * .35f); for (int i = 0; i < n; i++) if (row[i] > from && row[i] <= K && col[i] >= lo && col[i] < hi) { bool inner = c < 0 ? col[i] >= t : col[i] < t; (inner ? in : out) += ev[hue[i]]; (inner ? ni : no)++; } return ni < 9 || no < 9 ? 0.f : in / ni - out / no; };
  const bool sure = plan[3] > .3f && top > 8 * w && lb > .2f * w; plan[6] = sure; plan[7] = sure && plan[4] > .2f && ll > .12f * w && beside(Lt) > .45f; plan[8] = sure && plan[5] > .2f && lr > .12f * w && beside(Rt) > .45f; return plan;
}
