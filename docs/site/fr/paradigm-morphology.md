---
title: "Analyse des formes fléchies à partir de paradigmes"
description: "Retrouvez les tables de flexion de l’allemand, du russe, du polonais, du hongrois et du finnois et les limites de l’identification des radicaux."
---

Les dictionnaires adaptés dans `content/morphology-{de,ru,pl,hu,fi}.json`, les compteurs de caractères dans `content/morphology-paradigm-profiles.json` et les entrées de tests dérivées de la source sont partagés sous [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Le [texte complet](../../../public/ipa/CC-BY-SA-3.0.txt) est disponible en mode hors ligne. Creditez les projets et contributeurs ci-dessous ainsi que les contributeurs Lingfern, identifiez les modifications et conservez les conditions de partage équitable dans les adaptations de ces données.

## Sources {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern utilise la version [v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) pour les dérivations en allemand, russe, polonais, hongrois et finnois, ainsi que pour les inflections en russe, hongrois et finnois. Mentionner les rédacteurs de Wiktionary responsables.
- Khuyagbaatar Batsuren · [task partagé SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Les [ensembles de formation au niveau mot pour la langue russe et hongroise](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) fournissent des preuves de segmentation et des paires de composés exactes. Les étiquettes de développement et de test sont utilisées uniquement par la commande de comparaison optionnelle.
- Le projet [UniMorph](https://unimorph.github.io/) et ses contributeurs. [Allemand](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) et [le hungarien](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) remercient le Wiktionary en anglais. Conversion en hungarien effectuée par Christo Kirov, Ryan Cotterell et Khuyagbaatar Batsuren, validation par Judit Ács et Gábor Bella. Les versions [Russe](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) et [finlandaise](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) remercient les contributeurs de Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Auteurs · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Conversion au format UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3ᵉ édition (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). Le fichier Wiktionnaire distinct `pol` sert uniquement à la comparaison.
- La parcours s'inspire de l'œuvre d'Avinash Bhojanapalli [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). La notice originale [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) accompagne l'implémentation.

## Modifications et limites {#modifications-and-limits}

Lingfern normalise les orthographies selon NFC et conserve les mots simples, les dérivations typographiques, les groupes de caractéristiques et les modifications spécifiques aux léma. Il supprime les doublons, exclut les paradigmes multimatériels et négatifs non pris en charge, regroupe les modifications identiques et comprime chaque dictionnaire séparément. L'ordre des comptages de caractères permet des recherches de caractères latins. Ils n'établissent jamais une dérivation. Les hypothèses de composés, les extensions productives et les lectures concurrentes sont marquées comme incertaines.

- Recherche en allemand en majuscule : le cas est ignoré. Le compilateur rétablit les particules séparables à partir de preuves au infinitif, exclut les composés tronqués et ajoute des formes datives modernes et non marquées en parallèle avec les formes survivantes en -e. L'analyseur distingue un élément de liaison d'un suffixe de cas et gère un marqueur participial discontinu.
- La recherche en russe accepte la marque manquante « ё » comme valeur par défaut. Le compilateur modernise les sons durs finaux, remplit les lacunes entre différentes sources et filtre les étiquettes de temps tronquées qui redondent avec les participes passés. Un postfix réflexif peut suivre une forme finie indépendamment attestée. Les noms liés conservent leurs formes complètes et les stems de surface autour de о ou е. Les formes suppletives sont listées séparément.
- Les formes au second personne de -sz et -cie sont alignées sur le singulier et le pluriel. Les formes synthétiques non-passées des verbes parfaitifs reçoivent le futur. Les participes affirmatifs et les nomina verbaux conservent leur déclinaison. Le compilateur exclut également les participes actifs négatifs ayant un étiquette FINALE NEG manquant.
- L'hongrois utilise des possessifs attestés avec des marqueurs de cas extérieurs, y compris des suffixes assimilés. Le finnois permet un cas avant la possession et des séquences de clitiques bornées. Le compilateur filtre les exemples qui citent des mots possédés ou déclinés comme de nouveaux lemmes. Ille étend les classes d'inflection finlandaises sélectionnées à käsi, vuosi, kieli, päivä et sade. Les noms d'agent en finlandais utilisent des classes séparées pour -aja/-äjä et -ija/-ijä.
- `scripts/morphology-supplements.mjs` liste des paradigmes supplémentaires, des corrections typées et des relations de priorité inférieure. Ces analyses décrivent des lectures sélectionnées de mots isolés. Des sens lexicaux, des dialectes, des noms, des composés inhabituels ou des formes très productives peuvent nécessiter une analyse manuelle.

## Reproduire la compilation {#reproduction}

Utilisez la version Node et les dépendances du projet, ainsi que la commande `xz`. Enregistrez les octets originaux sous les noms de base dans `scripts/morphology-paradigms-sources.json`. Elle liste des URLs immuables et des valeurs SHA-256. Les entrées du build 16 sont cinq tables de dérivation de MorphyNet, trois tables d'inflection (conserver l'archive ZIP russe intacte), deux fichiers de formation SIGMORPHON, et UniMorph `deu`, `rus`, `pol.xz`, `hun`, `fin.1` et `fin.2`. Ne décompressez pas ni ne renommez les deux entrées compressées.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Omettez `--check` sur le compilateur pour régénérer tous les dictionnaires et le profil de recherche. Les compilations ordinaires et l'analyse en temps de fonctionnement n'ont pas besoin d'accès à ces dépôts.

Les régressions, les revues et les échantillons sources non filtrés utilisent des vocabulaires annotés indépendants pour chaque langue. L'ensemble de revue vérifie les exemples sources après élimination des cas concurrents et des composés non marqués. L'ensemble non filtré conserve ces conflits afin de les diagnostiquer. Les comparaisons optionnelles SIGMORPHON évaluent les séquences de feuilles, ce qui ne permet pas de vérifier les liens internes, les catégories ou la précision inflectionnelle. Les fichiers séparés de MorphyNet en allemand et de UniMorph en polonais mesurent l'overlap des dictionnaires des noms par lemme, orthographe, cas et nombre. Les sources en amont se chevauchent.
