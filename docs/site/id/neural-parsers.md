---
title: "Membangun ulang paket pengurai berbasis jaringan saraf"
description: "Bandingkan dependensi Stanza dan Hol-CCG, tentukan berkas masukan, dan periksa apakah paket untuk peramban dapat dihasilkan kembali secara konsisten."
---

[Editor](../../../docs/structure-tree.md#选择英语离线分析器) memilih pengurai bahasa Inggris yang terpasang menurut jenis pohon. Dua paket Stanza memiliki tugas berbeda. Keduanya memerlukan UDPipe, demikian pula AJ-BERT. Hol-CCG memakai tokenizer sendiri. [Kamus morfologi lokal](../../../docs/tree-analyzers.md) didistribusikan terpisah dari model sintaksis ini.

Pada perangkat yang kompatibel, pemilihan otomatis mengutamakan [pengurai AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) yang terpasang lengkap untuk pohon konstituen bahasa Inggris. Model 24 lapisnya memakai kernel WebAssembly secara langsung, sembilan bagian terkemas, dan UDPipe yang dipasang terpisah. Langkah ONNX di bawah berlaku untuk model lain.

## Masukan untuk mereproduksi build secara persis {#inputs-for-an-exact-rebuild}

- Hol-CCG memakai [kode sumber yang ditetapkan](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), [checkpoint RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4), dan aturan treebank dari model asli.
- Pengurai konstituen Stanza menggunakan [berkas model bahasa Inggris yang telah ditetapkan](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Gunakan direktori model lokal `en` sebagai direktori checkpoint. Direktori ini harus memuat `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, `forward_charlm/1billion.pt`, dan `backward_charlm/1billion.pt`.
- Pengurai dependensi Stanza menggunakan [revisi lain dari model bahasa Inggris](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Letakkan `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt`, dan `pretrain/conll17.pt` di direktori `en` yang terpisah. [Skrip ekspor](../../../scripts/tree-neural/export_dependency.py) memeriksa SHA-256 ketiga berkas sebelum memuatnya.
- Pasang dependensi Python untuk Stanza dan Hol-CCG di lingkungan lokal yang terpisah. Saat memuat berkas model asli, gunakan hanya checkpoint yang telah ditetapkan dan diverifikasi.
- Kedua paket Stanza menggunakan vektor kata CoNLL 2017. Periksa [ketentuan penggunaan vektor](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) secara terpisah dari keterangan Apache-2.0 di repositori model. Sebelum menerbitkan, cocokkan rencana penggunaan dan distribusi dengan [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Browser menggunakan versi ONNX Runtime Web yang di-pin untuk CPU WASM dan tokenizers dari Hugging Face. Modul yang di-embed adalah `dist/ort.wasm.bundle.min.mjs` dan `dist/tokenizers.min.mjs`, dengan referensi source-map-nya dihilangkan. Gunakan berkas `dist/ort-wasm-simd-threaded.wasm` asli dari build npm ONNX Runtime yang sama. Saat membuat paket, Node menjalankan `scripts/portable-wasm.mjs` untuk memeriksa hash masukan dan mengganti jalur build dalam pesan diagnostik dengan jalur relatif yang sama panjang. Kode yang dijalankan dan bobot model tetap sama.

## Persiapan dan verifikasi {#stage-and-verify}

Buat lingkungan Python terpisah untuk setiap model dan ikuti batasan dependensi dalam berkas yang sesuai.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

Gunakan berkas WASM, bundel, dan tokenizer yang saling sesuai dari paket peramban yang telah ditetapkan.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

Jalankan setiap exporter di lingkungan Python yang terpisah. Dari akar repositori, arahkan contoh ke input lokal yang telah diverifikasi dan direktori ekspor serta penyimpanan sementara yang baru di luar aplikasi. `$ort_wasm` adalah file WASM ONNX Runtime asli. Untuk Hol-CCG, `$checkpoint` juga harus mengandung file tokenizer.

Aktifkan lingkungan virtual Hol-CCG. Isi `PYTHONPATH` di bawah dengan jalur absolut direktori yang memuat paket `holccg` dalam salinan lokal kode sumber pada revisi yang ditetapkan. Sebelum mengekspor, interpreter Python yang sama memeriksa impor dan lokasi paket.

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

Worker untuk analisis dependensi bahasa Inggris menggunakan keluaran asli UDPipe untuk batas kata, lema, dan analisis cadangan. Kedua sesi ONNX berbagi satu tabel vektor yang dikuantisasi per baris. Worker hanya menguraikan baris yang diperlukan untuk kalimat tersebut, memetakan indeks XPOS dari penanda kelas kata ke kosakata pengurai, lalu membentuk pohon rentang berbobot maksimum dengan satu akar. Lihat [keterangan paket](../../../public/resources/tree-dependency-v1/README.md) dan [pengujian dekoder](../../../tests/tree-dependency-decoder.test.mjs). Simpan graf, metadata, bagian vektor, dan lingkungan eksekusi bersama-sama. Untuk kembali menggunakan UDPipe di perangkat ini, hapus hanya paket dependensi Stanza di **Konten luring**. Paket UDPipe tetap berfungsi secara mandiri.

Saat mengintegrasikan paket yang telah diverifikasi, sertakan README yang memuat atribusi dan berkas lisensinya. Buat ulang manifes luring dan katalog sumber daya saat aplikasi berjalan dengan `npm run offline:manifest` dan `npm run resources:catalogue`, lalu ulangi pengujian kalimat mentah dan editor luring. Pustaka memverifikasi setiap unduhan paket Stanza dan Hol-CCG secara terpisah. Lihat [paket sumber daya](../../../community-content.md#reference-resources) dan [uji regresi untuk sembilan bentuk pohon](../../../tests/tree-nine-form-audit.test.ts).
