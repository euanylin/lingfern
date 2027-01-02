---
title: "Analyse des formes fléchies à partir de paradigmes"
description: "Retrouvez les tables de flexion de l’allemand, du russe, du polonais, du hongrois et du finnois et les limites de l’identification des radicaux."
---

Lingfern distribue les dictionnaires adaptés dans `content/morphology-{de,ru,pl,hu,fi}.json`, les décomptes de caractères dans `content/morphology-paradigm-profiles.json` et les entrées de test tirées des sources sous licence [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Le [texte intégral de la licence](../../../public/ipa/CC-BY-SA-3.0.txt) est disponible hors ligne. Citez les projets et les contributeurs ci-dessous ainsi que les personnes qui contribuent à Lingfern. Indiquez les modifications et respectez les clauses de partage dans les mêmes conditions applicables aux adaptations de ces données.

## Sources {#sources}

- Khuyagbaatar Batsuren, Gábor Bella et Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern utilise [ces fichiers](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) pour la dérivation en allemand, russe, polonais, hongrois et finnois, ainsi que pour la flexion en russe, hongrois et finnois. Citez les contributeurs de Wiktionary.
- Khuyagbaatar Batsuren et l’[équipe de la tâche commune SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Les [jeux d’entraînement au niveau du mot en russe et en hongrois](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) fournissent des indications sur la segmentation et les paires exactes d’éléments de mots composés. Seule la commande de comparaison facultative utilise les annotations de développement et de test.
- Le projet [UniMorph](https://unimorph.github.io/) et ses contributeurs. Les données pour l’[allemand](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) et le [hongrois](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) citent le Wiktionary anglophone. Christo Kirov, Ryan Cotterell et Khuyagbaatar Batsuren ont converti les données du hongrois, validées par Judit Ács et Gábor Bella. Les versions [russe](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) et [finnoise](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) citent les contributeurs de Wikipédia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Auteurs · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Conversion au format UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3ᵉ édition (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). Le fichier Wiktionnaire distinct `pol` sert uniquement à la comparaison.
- L’algorithme de parcours adapte [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) d’Avinash Bhojanapalli. La [notice MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) d’origine accompagne l’implémentation.

## Modifications et limites {#modifications-and-limits}

Lingfern normalise la graphie en NFC et conserve les mots simples ou composés écrits d’un seul tenant, les dérivations typées, les faisceaux de traits et les modifications attestées pour chaque lemme. Le compilateur supprime les doublons et les paradigmes polylexicaux ou négatifs non pris en charge, regroupe les modifications identiques et compresse chaque dictionnaire séparément. Les fréquences des caractères ne servent qu’à ordonner les recherches en alphabet latin. Les composés supposés, les extensions productives et les lectures concurrentes sont signalés comme incertains.

- La recherche en allemand ignore la casse. Le compilateur rétablit les particules séparables à partir des infinitifs, exclut les composés tronqués et ajoute les datifs modernes sans marque aux formes encore usitées en -e. L’analyseur distingue un élément de liaison d’un suffixe de cas et reconnaît la marque discontinue du participe.
- En russe, la recherche accepte е pour ё si les deux points manquent. Le compilateur modernise l’emploi du signe dur final, complète les lacunes entre les sources et élimine les étiquettes de temps tronquées qui font double emploi avec des participes passés. Un postfixe réfléchi peut suivre une forme conjuguée attestée séparément. Les noms composés conservent les formes complètes et les radicaux visibles de part et d’autre de о ou е. Les formes supplétives vérifiées figurent à part.
- En polonais, les formes de deuxième personne en -sz et en -cie sont respectivement marquées comme singulier et pluriel. Les formes synthétiques de non-passé des verbes perfectifs reçoivent le futur. Les participes affirmatifs et les noms verbaux conservent leur déclinaison. Les participes actifs négatifs dépourvus de l’étiquette NEG finale sont exclus.
- Le hongrois utilise des formes possessives attestées suivies de marques de cas, y compris les suffixes assimilés. En finnois, le cas peut précéder la marque possessive et les suites de clitiques sont limitées. Le compilateur écarte les exemples qui présentent des formes possessives ou déclinées comme de nouveaux lemmes. Il applique les classes flexionnelles retenues à käsi, vuosi, kieli, päivä et sade. Les noms d’agent finnois en -aja/-äjä et en -ija/-ijä relèvent de classes distinctes.
- `scripts/morphology-supplements.mjs` répertorie les paradigmes supplémentaires, les corrections par type et les relations de moindre priorité. Ces analyses couvrent certaines lectures de mots isolés. Les sens lexicalisés, les dialectes, les noms, les composés rares et les formes très productives peuvent demander une analyse manuelle.

En allemand, -en peut marquer une dérivation si les deux noms et leur relation sont attestés. Le participe ne prend pas de ge- après un préfixe inséparable. Pour les adjectifs en -er ou en -em, un nom commençant par une majuscule juste après l’adjectif peut guider le choix de la forme accordée. L’éditeur classe jusqu’à six lectures par ordre de priorité. Si une lecture admet plusieurs structures, la liste peut proposer jusqu’à deux arbres supplémentaires à la fin.

En hongrois, les limites indiquées par + permettent de retrouver des alternances de radical et des dérivations en -ik attestées. Un nom doté de son propre paradigme peut apparaître en premier si un élément court change de radical au pluriel. La lecture composée reste disponible. Si une dérivation à partir de la tête verbale est aussi attestée, l’analyse complète du composé précède la lecture marquée MorphyNet. Toutes deux conservent le modifieur.

## Reproduire la compilation {#reproduction}

Utilisez l’environnement Node.js du projet, ses dépendances et `xz`. Conservez les noms de fichiers d’origine et vérifiez les fichiers à l’aide des URL et des empreintes SHA-256 indiquées dans `scripts/morphology-paradigms-sources.json`. Le compilateur lit 16 fichiers. MorphyNet fournit une table de dérivation par langue pour les cinq langues et trois tables de flexion pour le russe, le hongrois et le finnois. Ajoutez deux fichiers d’entraînement de SIGMORPHON et six fichiers UniMorph (`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`). Gardez intacts le fichier ZIP russe et le fichier XZ polonais.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Omettez `--check` pour régénérer les dictionnaires et le profil de recherche. La compilation courante et l’analyse locale ne nécessitent aucun accès aux dépôts sources.

Avec `--check`, les mêmes seuils s’appliquent à chaque jeu de données de chaque langue. La première lecture doit correspondre dans au moins 170 cas sur 200. Au maximum 3 mots témoins sur 100 peuvent être segmentés à tort.

Dans chaque langue, les listes de mots annotés des échantillons de régression, de révision et de diagnostic sont disjointes. La révision écarte les formes dont le cas est ambigu et les composés sans frontières marquées. L’échantillon brut les conserve à des fins de diagnostic. La comparaison avec SIGMORPHON porte uniquement sur la suite des feuilles, sans vérifier le rattachement interne, la catégorie grammaticale ni la flexion. Les fichiers distincts de MorphyNet pour l’allemand et d’UniMorph pour le polonais mesurent le recoupement des noms selon le lemme, la graphie, le cas et le nombre. Les sources se recoupent.
