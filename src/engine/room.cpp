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
