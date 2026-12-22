// Browser kernels for 3/4-bit storage and signed 8-bit activations.
// Matrix rows are padded to a multiple of four. Unpacking requires a padded
// source buffer (the last three-byte group is read with a four-byte load).
#include <stdint.h>
#include <wasm_simd128.h>
typedef int8_t i8;
typedef uint8_t u8;
static i8 aq[4096 * 600];
static float as[600];
void unpack(const u8 *src, i8 *dst, int n, int d, int b, const i8 *codes, int tiled) {
  unsigned mask = (1 << b) - 1;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < d; j += 8) {
      unsigned v;
      __builtin_memcpy(&v, src, 4);
      src += b;
      int base = tiled ? (i / 4) * d * 4 + (j / 16) * 64 + (i % 4) * 16 + (j & 8) : i * d + j;
      for (int k = 0; k < 8; k++) {
        dst[base + k] = codes[v & mask];
        v >>= b;
      }
    }
}
void lookup(i8 *w, float *sc, int start, float *y, int d) {
  for (int j = 0; j < d; j++)
    y[j] = w[start * d + j] * sc[start];
}
static inline int sum(v128_t v) {
  v = wasm_i32x4_add(v, wasm_i32x4_shuffle(v, v, 2, 3, 0, 1));
  v = wasm_i32x4_add(v, wasm_i32x4_shuffle(v, v, 1, 0, 3, 2));
  return wasm_i32x4_extract_lane(v, 0);
}
#ifdef AJ_STRICT
// The high bit of both inputs carries a sign. Also support engines which
// cannot execute the relaxed dot product with the required signed semantics.
static inline v128_t DOT(v128_t a, v128_t b, v128_t c) {
  v128_t lo = wasm_i32x4_dot_i16x8(wasm_i16x8_extend_low_i8x16(a), wasm_i16x8_extend_low_i8x16(b));
  v128_t hi = wasm_i32x4_dot_i16x8(wasm_i16x8_extend_high_i8x16(a), wasm_i16x8_extend_high_i8x16(b));
  return wasm_i32x4_add(c, wasm_i32x4_add(lo, hi));
}
#else
#define DOT(a, b, c) wasm_i32x4_relaxed_dot_i8x16_i7x16_add(a, b, c)
#endif
void mat(const float *x, const i8 *w, const float *sc, const float *bias, float *y, int n, int d,
         int m) {
  for (int i = 0; i < n; i++) {
    const float *v = x + i * d;
    float hi = 1e-8f;
    for (int k = 0; k < d; k++) {
      float a = __builtin_fabsf(v[k]);
      hi = hi < a ? a : hi;
    }
    as[i] = hi / 127.f;
    float a = 127.f / hi;
    for (int k = 0; k < d; k++)
      aq[i * d + k] = (i8)__builtin_nearbyintf(v[k] * a);
  }
  for (int j = 0; j < m; j += 4) {
    for (int i = 0; i < n; i += 4) {
      v128_t z[4][4] = {0};
      const i8 *x0 = aq + i * d, *q = w + j * d;
      for (int l = 0; l < d; l += 16, q += 64, x0 += 16) {
        v128_t a[4], b[4];
#pragma clang loop unroll(full)
        for (int k = 0; k < 4; k++) {
          a[k] = wasm_v128_load(x0 + k * d);
          b[k] = wasm_v128_load(q + k * 16);
        }
#pragma clang loop unroll(full)
        for (int k = 0; k < 4; k++) {
#pragma clang loop unroll(full)
          for (int r = 0; r < 4; r++)
            z[k][r] = DOT(a[k], b[r], z[k][r]);
        }
      }
      for (int k = 0; k < 4 && i + k < n; k++)
        for (int r = 0; r < 4 && j + r < m; r++)
          y[(i + k) * m + j + r] = sum(z[k][r]) * as[i + k] * sc[j + r] + (bias ? bias[j + r] : 0);
    }
  }
}
extern float ef(float x);
void att(float *q, float *k, float *v, float *y, int n, int h, float div) {
  float scores[520];
  int d = 64 * h;
  for (int i = 0; i < n; i++)
    for (int a = 0; a < d; a += 64) {
      float hi = -1e20f;
      for (int j = 0; j < n; j++) {
        float t = 0;
        for (int r = 0; r < 64; r++)
          t += q[i * d + a + r] * k[j * d + a + r];
        scores[j] = t * div;
        if (scores[j] > hi)
          hi = scores[j];
      }
      float z = 0;
      for (int j = 0; j < n; j++)
        z += (scores[j] = ef(scores[j] - hi));
      float *o = y + i * d + a;
      for (int r = 0; r < 64; r++)
        o[r] = 0;
      for (int j = 0; j < n; j++) {
        float s = scores[j] / z;
        for (int r = 0; r < 64; r++)
          o[r] += s * v[j * d + a + r];
      }
    }
}
void gelu(float *x, int n) {
  for (int j = 0; j < n; j++) {
    float t = x[j];
    float v = __builtin_fabsf(t) * 0.70710678118f, d = 1.f / (1.f + 0.3275911f * v);
    float r = (((((1.061405429f * d - 1.453152027f) * d + 1.421413741f) * d - 0.284496736f) * d +
                0.254829592f) *
               d) *
              ef(-v * v);
    x[j] = 0.5f * t * (t > 0 ? 2.f - r : r);
  }
}
