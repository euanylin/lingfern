---
title: "Segmentasi dan anotasi linguistik korpus lokal"
description: "Kenali model yang digunakan lalu periksa batas kalimat, kelas kata, dan dependensi dalam konteks sebelum menggabungkan kutipan terpilih."
---

Uji batas kalimat, tata bahasa (POS), dan ketergantungan dalam konteks. Sebuah tag saja tidak dapat menentukan distraktor yang valid atau tingkat pembelajar.

Rilis [model](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) menentukan rentang spaCy yang dibutuhkan dalam metadata [kompatibilitas](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Simpan peringatan terpisah mengenai library, model, dan sumber pelatihan bersama file ini.

Reproduksi dengan lingkungan terisolasi dan versi spaCy yang diikat, ditambahkan dengan file model resmi wheel. Daftar paket yang terinstal adalah private/corpus/spoken/nlp-environment.txt. Jalankan dari akar proyek.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Gunakan jalur output yang baru. Simpan model dan file pendukung secara pribadi. Pertahankan teks tampilan yang dinyatakan secara normal untuk menghitung offset.

## Integrasi akhir bacaan {#final-passage-integration}

Reannotasikan kembali setiap bagian akhir setelah perubahan teks. Periksa offset, hak cipta sumber, dan penggunaan redaksi sebelum menerima metadata. Pertahankan identitas rekaman, atribusi, dan penahanan kualitas. [Uji coba rentang](../../../tests/reading-annotations.test.ts)
