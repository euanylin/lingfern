---
title: "Lisensi kode, dokumentasi, dan bahan belajar Lingfern"
description: "Bedakan ketentuan karya asli dan sumber pihak ketiga, termasuk atribusi yang diperlukan untuk memakai kembali model, teks, gambar, dan rekaman."
---

Kode, dokumentasi, bahan belajar, dan karya seni dari Lingfern tidak semua menggunakan satu lisensi. Ketentuan berikut hanya berlaku terhadap hak yang dikendalikan oleh kontributor Lingfern yang relevan. Kehadiran suatu file dalam repositori ini tidak menjamin kepemilikan hak atau menggantikan peringatan yang lebih spesifik.

## Cakupan setiap lisensi {#what-each-licence-covers}

| Materi | Ketentuan penggunaan |
|---|---|
| Perangkat lunak yang dibuat oleh Lingfern, termasuk logika program, alat pembangunan dan persiapan, pengujian, gaya, serta konfigurasi fungsional | [Lisensi Apache 2.0](../../../LICENSE). Simpan pernyataan hak cipta, lisensi dan penghargaan yang relevan. Kode pihak ketiga yang terintegrasi tetap mempertahankan ketentuan sendiri. |
| Dokumentasi dan teks asli di luar kode yang ditulis oleh Lingfern, termasuk teks antarmuka, petunjuk, dan penjelasan asli | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Cantumkan nama kontributor dan proyek, tautan lisensi, serta perubahan yang dibuat. Kode perangkat lunak yang memuat teks tersebut memiliki lisensi tersendiri. |
| Kode pihak ketiga, kamus, penggalan teks, kutipan, rekaman, transkrip, fon, model, dan keluaran yang diatur oleh ketentuan tersendiri | Ketentuan yang berlaku mengikuti masing-masing sumber atau komponen. Lisensi Lingfern tidak menggantikan ketentuan tersebut atau menghapus batasan yang ada. Materi dalam domain publik tidak dikenai batasan baru di sini. |
| Nama, simbol, dan ikon merek turunan Lingfern | Berlaku [kebijakan merek](../../../BRAND.md) tersendiri. Karya grafis ini tidak tercakup dalam izin umum Apache atau CC BY. |

Penerjemahan karya pihak ketiga dan kutipan teks tidak secara otomatis menjadi konten milik Lingfern. Kendala asal, kontributor, edisi, dan wilayah yang berlaku tetap berlaku. Adanya catatan persiapan tidak berarti secara otomatis sumber tersebut disetujui untuk distribusi atau penggunaan dalam pelajaran.

## Atribusi {#attribution}

Proyek: **Lingfern**  
Pengembang: **Pengembang Lingfern**  
Tautan proyek: **https://lingfern.com**  
Repository sumber: **https://github.com/euanylin/lingfern**

Gunakan tautan proyek tersebut dalam bagian referensi. Lihatlah [buku panduan data dan privasi](../../../README.md#readme-privacy) untuk mengetahui batasan-batasan layanan yang ditawarkan.

Untuk perangkat lunak berlisensi Apache, pertahankan pemberitahuan yang diwajibkan lisensi dan berkas [NOTICE](../../../NOTICE) yang disertakan. Nama Lingfern dan tautan proyek dalam NOTICE adalah informasi atribusi. NOTICE tidak mewajibkan lencana, iklan, atau persetujuan sebelumnya dan tidak menambahkan batasan penggunaan komersial maupun syarat lisensi lain.

Berikut contoh atribusi untuk dokumentasi dan konten asli di luar kode yang tercakup dalam lisensi CC BY.

> Berdasarkan Lingfern oleh kontributor Lingfern — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Perubahan: deskripsikan perubahan Anda.

Cantumkan atribusi sesuai dengan media dan lisensi yang berlaku. Redaksi contoh ini tidak wajib dan tidak menyiratkan dukungan. Contoh ini tidak boleh menggantikan atribusi yang menjadi hak penulis pihak ketiga.

Pernyataan hak cipta “2026 Lingfern contributors” mengidentifikasi kontribusi yang dikendalikan proyek. Pernyataan ini tidak mengklaim kepemilikan atas karya pihak ketiga atau mengidentifikasi entitas hukum yang terpisah.

## Materi pihak ketiga {#third-party-material}

Simpanlah kredit asli, file lisensi, serta peringatan-peringatan khusus yang berkaitan dengan sumber materi tersebut, bersama dengan materi yang Anda redistribusikan. Mulailah dengan membaca peringatan-peringatan yang berkaitan dengan [konten dan ketergantungan runtime](../../../public/THIRD_PARTY_NOTICES.md) serta [ketergantungan pengembangan](../../../Dependency_Notices.md). Setelah itu, periksa juga peringatan-peringatan yang terdapat di samping teks, kosakata, atau rekaman tertentu.

Katalog [kredit](../../../content/about-credits.json) mencatat ketergantungan langsung, komponen yang dibundel, peran mereka, repositori upstream, dan identifikasi lisensi. Katalog ini menyediakan data untuk halaman About dan peringatan komponen yang dihasilkan. Tautan ke [catatan paket parser](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) menghubungkan sumber dan peringatan yang dipertahankan untuk mesin, model, dan runtime.

[Indeks paket tidak langsung](../../../content/about-packages.json) mencantumkan paket dalam build aplikasi dan worker. Satu nama dapat memiliki beberapa entri jika salinan yang disertakan dalam bundel memuat pemberitahuan terpisah. [Pemberitahuan dependensi terpasang](../../../public/THIRD_PARTY_NOTICES.md) juga mencatat paket terpasang yang tidak disertakan dalam kode yang dijalankan.

| Komponen | Catatan sumber dan adaptasi |
| --- | --- |
| Kontrol tata letak dan editor Word | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) dan [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md) |
| Penggambaran DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) termasuk komponen Graphviz, Expat, zlib dan Emscripten. |
| Pengurai bahasa Inggris opsional | [Analisis konstituen Stanza](../../../public/resources/tree-stanza-v1/README.md), [analisis dependensi Stanza](../../../public/resources/tree-dependency-v1/README.md), dan [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Vektor kata dalam kedua paket Stanza memiliki ketentuan penggunaan tersendiri. |
| Kamus pembentukan kata bawaan | [Bahasa Inggris](../../../public/licenses/english-morphology/README.md), [Prancis](../../../public/licenses/french-morphology/README.md), [Italia, Spanyol, dan Portugis](../../../public/licenses/romance-morphology/README.md), [Jerman, Rusia, Polandia, Hungaria, dan Finlandia](../../../public/licenses/paradigm-morphology/README.md), [Melayu dan Indonesia](../../../public/licenses/malindo-morphology/README.md), [Turki](../../../public/licenses/turkish-morphology/README.md), serta [13 bahasa lainnya](../../../public/licenses/multilingual-morphology/README.md). |
| validasi skema JSON di peramban | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), terdistribusi bersama SDK MCP. |

[Paket AJ-BERT opsional](../../../public/resources/tree-aj-bert-v1/README.md) menyertakan [pemberitahuan BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), [ketentuan Apache-2.0 untuk BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt), dan [uraian konversi](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Paket ini menggunakan [berkas dan model UDPipe](../../../public/resources/tree-parser-v1/README.md) yang dipasang terpisah dan dapat beralih ke [Charniak](../../../public/resources/tree-constituency-v1/README.md) jika diperlukan. Pertahankan ketentuan setiap komponen. Sebelum distribusi komersial, periksa isi yang akan didistribusikan dan asal data pelatihan secara terpisah. Pemberitahuan ini tidak memberikan akses ke data Penn Treebank.

Editor pohon struktur menggunakan model ekstra kecil dari [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) untuk mendeteksi bahasa di perangkat. Lisensi [Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) disertakan bersama aplikasi. Ekspor PDF dapat menyematkan Fern Tree Bold, yaitu bagian dari [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/) yang telah berganti nama. Lihat [hak cipta dan lisensi font](../../../public/licenses/fern-tree/LICENSE).

Ekspor pohon ke LaTeX menggunakan subset Noto Sans, Noto Sans CJK SC, dan Plangothic yang telah berganti nama. [Hak cipta fon dan SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

Bagian awal berkas sumber [algoritma tidy-tree asli dalam Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) menyatakan bahwa kodenya berada dalam domain publik. [Port JavaScript yang digunakan Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) mencantumkan lisensi MIT. [Pemberitahuan MIT aslinya](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) tetap disertakan.

<a id="pending-provenance-checks"></a>

### Asal aturan penentuan inti frasa {#phrase-head-rule-provenance}

Lingfern menggunakan heuristika kepala frasa berbasis kategori gramatikal dan posisi konstituen. Panduan penandaan bracketing Penn Treebank II menjelaskan kosakata label. [Implementasi kepala frasa](../../../src/shared/tree-forms.ts) · [Panduan Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Ketentuan ini tidak memberikan izin untuk memublikasikan data belajar pribadi, kredensial, atau bukti pribadi. Kode sumber yang tersedia untuk umum tidak memberikan izin untuk mengakses catatan belajar pengguna atau layanan yang terhubung.

## Teks lisensi {#licence-texts}

Teks-teks standar dijaga utuh di [LICENSE](../../../LICENSE) dan [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Ketentuan-ketentuan tersebut, bersama dengan peringatan-peringatan khusus yang berlaku, bersifat otoritatif. Tidak ada kondisi proyek tambahan yang menggantikan mereka.
