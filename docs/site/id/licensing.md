---
title: "Lisensi kode, dokumentasi, dan bahan belajar Lingfern"
description: "Bedakan ketentuan karya asli dan sumber pihak ketiga, termasuk atribusi yang diperlukan untuk memakai kembali model, teks, gambar, dan rekaman."
---

Kode, dokumentasi, bahan belajar, dan karya seni dari Lingfern tidak semua menggunakan satu lisensi. Ketentuan berikut hanya berlaku terhadap hak yang dikendalikan oleh kontributor Lingfern yang relevan. Kehadiran suatu file dalam repositori ini tidak menjamin kepemilikan hak atau menggantikan peringatan yang lebih spesifik.

## Cakupan setiap lisensi {#what-each-licence-covers}

| Bahan | Kata kunci |
|---|---|
| Perangkat lunak yang dibuat oleh Lingfern, termasuk logika program, alat pembangunan dan persiapan, pengujian, gaya, serta konfigurasi fungsional | [Lisensi Apache 2.0](../../../LICENSE). Simpan pernyataan hak cipta, lisensi dan penghargaan yang relevan. Kode pihak ketiga yang terintegrasi tetap mempertahankan ketentuan sendiri. |
| Dokumentasi yang ditulis oleh Lingfern dan teks non-kode asli, termasuk antarmuka, teks instruksional, dan penjelasan asli | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Berikan pengakuan kepada para kontributor dan proyek, sertakan tautan ke lisensinya, dan sebutkan perubahan. Perangkat lunak yang mengandung string diatur secara terpisah sebagai lisensi kode. |
| Kode pihak ketiga, kamus, bagian teks, kutipan, rekaman, transkripsi, font, model, dan output yang diatur oleh ketentuan terpisah | Klausifikasi per-sumber atau per-komponen. Lisensi Lingfern tidak menggantikannya atau menghilangkan pembatasan yang sudah ada. Bahan yang berada di wilayah umum tidak mendapatkan pembatasan baru di sini. |
| Nama, simbol, dan ikon merek turunan Lingfern | Berlaku [kebijakan merek](../../../BRAND.md) tersendiri. Karya grafis ini tidak tercakup dalam izin umum Apache atau CC BY. |

Penerjemahan karya pihak ketiga dan kutipan teks tidak secara otomatis menjadi konten milik Lingfern. Kendala asal, kontributor, edisi, dan wilayah yang berlaku tetap berlaku. Adanya catatan persiapan tidak berarti secara otomatis sumber tersebut disetujui untuk distribusi atau penggunaan dalam pelajaran.

## Atribusi {#attribution}

Proyek: **Lingfern**  
Pengembang: **Pengembang Lingfern**  
Tautan proyek: **https://lingfern.com**  
Repository sumber: **https://github.com/euanylin/lingfern**

Gunakan tautan proyek tersebut dalam bagian referensi. Lihatlah [buku panduan data dan privasi](../../../README.md#readme-privacy) untuk mengetahui batasan-batasan layanan yang ditawarkan.

Untuk perangkat lunak yang diizinkan dengan lisensi Apache, pertahankan peringatan yang diminta oleh lisensi dan file [NOTICE](../../../NOTICE) yang disediakan. PERINGATAN mencakup nama Lingfern dan tautan proyek sebagai atribusi informasional. Tidak memerlukan badge, iklan, atau persetujuan sebelumnya, dan tidak menambahkan pembatasan penggunaan komersial atau syarat lisensi lainnya.

Untuk dokumentasi dan konten non-kode yang tercover CC BY, kredit praktis adalah:

> Berdasarkan Lingfern oleh kontributor Lingfern — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Perubahan: deskripsikan perubahan Anda.

Gunakan penghargaan yang sesuai dengan media berdasarkan lisensi sebenarnya. Contoh ini bukan kata-kata wajib atau dukungan. Hal ini tidak boleh menggantikan penghargaan terhadap penulis pihak ketiga.

Pernyataan hak cipta “2026 Lingfern contributors” mengidentifikasi kontribusi yang dikendalikan proyek. Pernyataan ini tidak mengklaim kepemilikan atas karya pihak ketiga atau mengidentifikasi entitas hukum yang terpisah.

## Materi pihak ketiga {#third-party-material}

Simpanlah kredit asli, file lisensi, serta peringatan-peringatan khusus yang berkaitan dengan sumber materi tersebut, bersama dengan materi yang Anda redistribusikan. Mulailah dengan membaca peringatan-peringatan yang berkaitan dengan [konten dan ketergantungan runtime](../../../public/THIRD_PARTY_NOTICES.md) serta [ketergantungan pengembangan](../../../Dependency_Notices.md). Setelah itu, periksa juga peringatan-peringatan yang terdapat di samping teks, kosakata, atau rekaman tertentu.

Katalog [kredit](../../../content/about-credits.json) mencatat ketergantungan langsung, komponen yang dibundel, peran mereka, repositori upstream, dan identifikasi lisensi. Katalog ini menyediakan data untuk halaman About dan peringatan komponen yang dihasilkan. Tautan ke [catatan paket parser](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) menghubungkan sumber dan peringatan yang dipertahankan untuk mesin, model, dan runtime.

Daftar indeks paket [indirect package index](../../../content/about-packages.json) mencantumkan paket yang ditemukan dalam build aplikasi dan worker. Sebuah paket dapat memiliki beberapa entri di bawah namanya ketika salinannya yang dibundel mengandung peringatan yang berbeda. Pemberitahuan [peringatan ketergantungan yang terinstal](../../../public/THIRD_PARTY_NOTICES.md) juga menyimpan catatan untuk paket-paket yang diabaikan dari kode yang berjalan.

| Komponen | Catatan sumber dan adaptasi |
| --- | --- |
| Kontrol tata letak dan editor Word | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) dan [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md) |
| Penggambaran DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) termasuk komponen Graphviz, Expat, zlib dan Emscripten. |
| Parsers bahasa Inggris opsional | [Stanza konstituen](../../../public/resources/tree-stanza-v1/README.md), [Stanza ketergantungan](../../../public/resources/tree-dependency-v1/README.md) dan [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Kedua paket Stanza merujuk pada istilah yang berbeda untuk vektor kata mereka. |
| Kamus pembentukan kata bawaan | [Inggris](../../../public/licenses/english-morphology/README.md), [Prancis](../../../public/licenses/french-morphology/README.md), [Bahasa Italia, Spanyol dan Portugis](../../../public/licenses/romance-morphology/README.md), [Jerman, Rusia, Polandia, Hungaria dan Finlandia](../../../public/licenses/paradigm-morphology/README.md), [Melayu dan Indonesia](../../../public/licenses/malindo-morphology/README.md), [Turki](../../../public/licenses/turkish-morphology/README.md) dan [13 bahasa lainnya](../../../public/licenses/multilingual-morphology/README.md). |
| validasi skema JSON di peramban | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), terdistribusi bersama SDK MCP. |

Paket opsional [AJ-BERT pack](../../../public/resources/tree-aj-bert-v1/README.md) mengandung [peringatan BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), [syarat Apache-2.0 untuk BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) dan [deskripsi konversi](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Menggunakan file dan model [UDPipe](../../../public/resources/tree-parser-v1/README.md) yang diinstal secara terpisah dan dapat fallback ke [Charniak](../../../public/resources/tree-constituency-v1/README.md). Pertahankan ketentuan masing-masing komponen. Sebelum distribusi komersial, periksa secara terpisah asal distribusi dan data pelatihan. Pernyataan ini tidak memberikan akses ke data Penn Treebank.

Editor pohon struktur menggunakan model ekstra kecil dari [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) untuk deteksi bahasa di perangkat. Lisensinya [Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) disertakan bersama aplikasi. Ekspor PDF dapat mengintegrasikan Fern Tree Bold, yaitu subset yang direrename dari [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Lihat [hak cipta dan lisensi font](../../../public/licenses/fern-tree/LICENSE).

Ekspor pohon ke LaTeX menggunakan subset Noto Sans, Noto Sans CJK SC, dan Plangothic yang telah berganti nama. [Hak cipta fon dan SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

Algoritma [tidy-tree asli dalam bahasa Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) menyatakan bahwa kode yang terkandung dalam algoritma tersebut merupakan kode yang dapat digunakan secara publik, sesuai dengan aturan yang berlaku dalam header sumber kode tersebut. Algoritma yang digunakan dalam bahasa JavaScript oleh Lingfern, yaitu [JavaScript port tersebut](https://github.com/stetrevor/non-layered-tidy-tree-layout), menyatakan bahwa algoritma tersebut merupakan kode yang bersifat MIT. Selain itu, pernyataan resmi dari MIT mengenai algoritma tersebut juga tetap dipertahankan, sesuai dengan [pernyataan resmi MIT yang asli](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE).

<a id="pending-provenance-checks"></a>

### Asal aturan penentuan inti frasa {#phrase-head-rule-provenance}

Lingfern menggunakan heuristika kepala frasa berbasis kategori gramatikal dan posisi konstituen. Panduan penandaan bracketing Penn Treebank II menjelaskan kosakata label. [Implementasi kepala frasa](../../../src/shared/tree-forms.ts) · [Panduan Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Data pelatihan pribadi, kredensial, dan bukti pribadi tidak diberikan lisensi untuk dipublikasikan menurut ketentuan ini. Sumber publik tidak memberikan izin akses ke catatan pelatihan pengguna atau layanan terkait.

## Teks lisensi {#licence-texts}

Teks-teks standar dijaga utuh di [LICENSE](../../../LICENSE) dan [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Ketentuan-ketentuan tersebut, bersama dengan peringatan-peringatan khusus yang berlaku, bersifat otoritatif. Tidak ada kondisi proyek tambahan yang menggantikan mereka.
