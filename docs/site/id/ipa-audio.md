---
title: "Sumber rekaman bunyi dan contoh kata dalam bagan IPA"
description: "Temukan rekaman asli, kontributor, dan lisensi setiap bunyi atau contoh kata. Periksa urutan pemutaran saat dua bahasa memakai lambang yang sama."
---

[Lingfern](https://lingfern.com)

Simple menampilkan salah satu inventori bahasa 13. Detil membandingkan hingga dua bahasa pada peta IPA yang sama. Hapus pilihan terakhir untuk mengakses peta referensi IPA. Lingkaran padat menandakan bahasa utama, sedangkan lingkaran berderet menandakan perbandingan. Dua lingkaran berarti simbol tersebut muncul dalam kedua chart. Pilih **Hanya fonem** untuk membatasi lingkaran setiap bahasa hanya pada fonem-nya, termasuk fonem yang dipinjami. Dua sistem penulisan Cina berbagi satu kumpulan fonem dalam bahasa Mandarin.

Pilih simbol untuk melihat peran dan contohnya dalam tiap bahasa. Tulis fonem di antara garis miring / / dan bunyi di dalam kurung siku [ ]. Tampilan sederhana mengelompokkan alofon dalam bagian bunyi. Ketukan pada *butter* dalam bahasa Inggris Amerika menunjukkan /t/ → [ɾ]. Dalam bahasa Spanyol, /ɾ/ dan /r/ membedakan *pero* dari *perro*. Urutan bunyi, panjang konsonan, dan nada memiliki bagian tersendiri. Inventaris sudah ada di aplikasi. Paket ini menyediakan rekaman dan [41 entri bahasa Inggris Amerika umum](../../../public/ipa/entries.json). Kedua pandangan ini juga mencakup [ɾ] dan [ʔ] untuk total 43 entri bahasa Inggris.

[126 pemetaan bunyi](../../../public/ipa/full-sounds.json) menggunakan 125 rekaman. Sebagian besar menggambarkan suara-suara IPA dalam keadaan terpisah. Beberapa konsonan mencakup vokal pembawa. Demo [ʜ] dan [ʢ] menggunakan realisasi epiglotal bergetar. Lima diphthong bahasa Inggris dan dua target rhotik memiliki rekaman khusus bahasa Inggris. Chart ini menggunakan /əɹ/ untuk [ɝ] yang ditekankan dalam *bird* dan [ɚ] yang tidak ditekankan dalam *father*. Entri-entri ini berbagi demonstrasi kualitas vokal. Chart ini juga memiliki rekaman untuk semua pasangan bahasa dan contoh yang 542 berbeda, serta demonstrasi untuk setiap entri di seluruh 13 inventori. Ketika dua bahasa yang dipilih menggunakan catatan yang berbeda untuk satu simbol, pilih simbol tersebut untuk mendengarkan bahasa utama terlebih dahulu, lalu putar salah satu catatan dalam detail. Sebagai contoh, Mandarin [ɚ] memiliki catatan eksklusifnya sendiri.

## Rekaman dan kredit {#recordings-and-credits}

[Kredit rekaman per bahasa](../../../public/ipa/LANGUAGE_SOURCES.json) mencakup rekaman contoh tambahan dan peragaan bunyi di `languages/`. Setiap entri memberikan bahasa atau cakupan IPA umum, contoh atau suara yang tepat, kontributor, tautan sumber, revisi, lisensi, SHA-sumber-1, MP3 SHA-256 dan pemrosesan. Sumbernya mencakup Wikimedia Commons, Lingua Libre, Shtooka dan koleksi SWAC, Tofugu dan WaniKani, MLCommons, Google FLEURS, Multilingual LibriSpeech, Storybooks Canada, dan Digital Green. Kutipan pendek dapat mencakup suara-suara sekitar yang diperlukan untuk mendengar proses pernapasan. Anggota arsip, potongan, kredit sekunder, dan penggunaan keseluruhan suara eksplisit dari contoh direkam dalam file yang sama. Empat nada Mandarin terdiri dari potongan berbeda dari suku kata *ma*. Suara dan contoh menggunakan rekaman yang sama untuk setiap nada. Kredit sumber dan lisensi yang disebutkan mengikuti setiap bagian kutipan. File MP3 merupakan karya independen dengan ketentuan masing-masing.

Contoh [kredit bahasa Inggris](../../../public/ipa/SOURCES.json) mencakup semua contoh 39 dalam `audio/`, direkam oleh Dvortygirl dan dibagikan di Wikimedia Commons dengan lisensi CC BY-SA 3.0. [Kredit suara](../../../public/ipa/PHONEME_SOURCES.json) mencantumkan nama penulis, halaman sumber, hash asli dan lokal dari setiap file, serta detail lisensi dan proses konversi untuk setiap file dalam `phonemes/`. Peter Isotalo, yang juga dikenal sebagai Karmosin, menyediakan 79 rekaman suara tersebut. Denelson83 menyediakan 28, termasuk 27 dari peta vokal 28. Pertahankan perwakilan artikulasi dan pengakuan sumber individu saat mengganti rekaman.

Contoh bahasa Inggris asli dan catatan peta tetap menggunakan istilah sumber aslinya di bawah [CC BY-SA 3.0](../../../public/ipa/CC-BY-SA-3.0.txt), [CC BY-SA 4.0](../../../public/ipa/CC-BY-SA-4.0.txt), CC0 atau domain umum. Klasifikasi peta membawa atribusi terpisah dari International Phonetic Association.

## Mendengarkan rekaman {#listening-to-the-recordings}

Contoh-tampilan berjalan dengan kecepatan yang direkam. Demo yang dipilih menggunakan metode overlap-add atau interpolasi antar siklus nada yang bersebelahan untuk membuat transisi singkat lebih mudah didengar. Demo [uə] dan [iu] dalam Bahasa Mandarin berasal dari rekaman yang sama dengan contoh 婚 dan 胸. Dengarkan contoh-contoh tersebut untuk waktu alami. Empat contoh nada Mandarin menggunakan rekaman yang sama dengan kontur nada mereka.

Pemrosesan bervariasi tergantung pada rekaman. Ini mencakup pemfilteran rumbun rendah, pengurangan noise latar yang konsisten, penghapusan suara tidak relevan di antara jeda, serta pengecilan batas ekstraksi. Margin pendek melindungi awal dan akhir pemutaran. Manifest menyajikan perubahan dan hash untuk setiap file. Untuk kata-kata bahasa Inggris, `playback` mengidentifikasi salinan chart di `audio/v2/`. File asli di `audio/` tetap tersedia untuk aktivitas pendengaran yang disimpan.

Instal atau perbarui paket sumber IPA untuk memutar semua rekaman secara offline. Lingfern menyediakan audio secara langsung tanpa menghubungi layanan audio eksternal.
