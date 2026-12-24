---
title: "Pengurai Charniak dan model WSJ bahasa Inggris"
description: "Telusuri pengurai tahap pertama BLLIP, parameter model yang disertakan, perubahan untuk peramban, dan ketentuan penggunaannya."
---

Lingfern menggunakan parser tahap pertama Charniak dan model bahasa Inggris WSJ yang termasuk dalam distribusi [Apache-2.0 BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08). File model di bawah `first-stage/DATA/EN` cocok secara byte per byte dengan file di [versi browser](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c). Lihat [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) dan [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt). Paket ini mengandung model yang diintegrasikan dan mengabaikan reranker serta model-model yang diterbitkan secara terpisah.

Port browser dibuat oleh Kevin Kwok. [modified binding](../../../public/tree-parser/charniak-binding.cpp) memperbaiki null dereference pada contoh lama dan melepaskan objek input. File `model.bin` yang dikompresi dengan gzip berisi file model bahasa Inggris asli dalam struktur pra-load Emscripten. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. Pemberitahuan runtime: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

Paket opsional berjalan di Web Worker dengan asal sumber yang sama. Editor memverifikasi kata-kata asli terhadap pohon model dan mengonversi tag bantuan yang diakui menjadi label POS gaya Penn. Tag bantuan yang ambigu atau teks yang rusak atau diubah menggunakan aturan. Ketika aturan menemukan jejak perpindahan, editor mempertahankan analisis tersebut. Presentasi pohon lain memiliki jalur generasi masing-masing.

Dengan Emscripten 6.0.1, ekstrak port browser terkait dan atur `port` ke jalur absolutnya. Dari akar Lingfern:

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

Instal `parser.mjs` sebagai `/tree-parser/charniak-v1.js` dan letakkan `parser.wasm` dan `model.bin` di direktori sumber ini.
