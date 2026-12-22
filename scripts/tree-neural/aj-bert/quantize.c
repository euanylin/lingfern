// Host-only codebook fitting. Matrices are row-major, scales are per row.
#include <math.h>
#include <stdint.h>
static inline int nearcode(float w, const int8_t *l, int b) {
  int a = 0;
  for (int step = 1 << (b - 1); step; step >>= 1)
    if (2 * w >= l[a + step - 1] + l[a + step])
      a += step;
  return a;
}
void enc(float *weights, int n, int d, int bits, const int8_t *code, float *scales) {
  for (int i = 0; i < n; ++i) {
    float *w = weights + i * d;
    float s = 0;
    for (int j = 0; j < d; j++)
      s += w[j] * w[j];
    float a = sqrtf(s / d) *
                  (bits == 2   ? 1.512f
                   : bits == 3 ? 2.152f
                   : bits == 4 ? 2.75f
                               : 3.35f) /
                  63.f +
              1e-12f;
    for (int k = 0; k < 3; k++) {
      float top = 0, bot = 0, ia = 1.f / a;
      for (int j = 0; j < d; j++) {
        float v = code[nearcode(w[j] * ia, code, bits)];
        top += w[j] * v;
        bot += v * v;
      }
      if (top > 0)
        a = top / bot;
    }
    scales[i] = a;
  }
}
void block(float *x, int rows, int dim, int step, int k, int start, int bits, const int8_t *codes,
           float *scale, uint8_t *idx, float *U, float *errors) {
  for (int i = 0; i < rows; i++) {
    float *z = x + i * dim + start;
    float a = scale[i], ia = 1.f / a;
    for (int j = 0; j < k; j++) {
      int code = nearcode(z[j] * ia, codes, bits);
      idx[i * dim + start + j] = code;
      if (!step)
        continue;
      float *h = U + (start + j) * dim + start;
      float e = (z[j] - codes[code] * a) / h[j];
      errors[i * k + j] = e;
      for (int t = j + 1; t < k; t++)
        z[t] -= h[t] * e;
    }
  }
}
