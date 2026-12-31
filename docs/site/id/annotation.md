---
title: "Segmentasi dan anotasi linguistik korpus lokal"
description: "Kenali model yang digunakan lalu periksa batas kalimat, kelas kata, dan dependensi dalam konteks sebelum menggabungkan kutipan terpilih."
---

Periksa batas kalimat, label kelas kata (POS), dan relasi dependensi sesuai konteks. Satu label saja tidak cukup untuk menentukan kelayakan pilihan pengecoh atau tingkat kemahiran pelajar.

Rilis [model](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) menentukan rentang spaCy yang dibutuhkan dalam metadata [kompatibilitas](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Simpan peringatan terpisah mengenai library, model, dan sumber pelatihan bersama file ini.

Reproduksi dengan lingkungan terisolasi dan versi spaCy yang diikat, ditambahkan dengan file model resmi wheel. Daftar paket yang terinstal adalah private/corpus/spoken/nlp-environment.txt. Jalankan dari akar proyek.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Gunakan jalur keluaran baru. Jaga agar model dan berkas pendamping tetap privat. Pertahankan teks tampilan yang sudah dinormalisasi persis seperti saat digunakan untuk menghitung offset.

## Integrasi akhir bacaan {#final-passage-integration}

Setelah teks berubah, beri anotasi ulang pada versi akhir setiap bagian. Periksa offset, hak atas sumber, dan penggunaan editorial sebelum menerima metadata. Pertahankan identitas rekaman, atribusi, dan setiap penangguhan penggunaan karena masalah kualitas. [Uji coba rentang](../../../tests/reading-annotations.test.ts)
