"""Build dictionary assets from pinned OEWN 2025 JSON; keep Python and source ZIPs offline.

Usage: python3 scripts/build-dictionary.py release.zip LICENSE.md WNDB_License.txt
       python3 scripts/build-dictionary.py --clause-frames release.zip [--check]
       python3 scripts/build-dictionary.py --tree-inflections release.zip [--check]"""

import hashlib
import json
import sys
import unicodedata
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE_SHA256 = '7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51'
LICENSE_SHA256 = '672cc8b5663e8dc74c4b07a9dcf477193853575b119908fd3dc0aeeb60a9dbbb'
WNDB_SHA256 = 'df30ec18fbabcdaf031b79ea026d3e6b959010cffe6dd7be9ac137822175b904'
OUTPUT = ROOT / 'public/dictionary/oewn-2025'
POS = {'n': 'noun', 'v': 'verb', 'a': 'adjective', 's': 'adjective', 'r': 'adverb'}


def normalise(value):
    return unicodedata.normalize('NFKC', value).casefold().strip()


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + '\n')


def read_source(path):
    source = Path(path)
    if hashlib.sha256(source.read_bytes()).hexdigest() != SOURCE_SHA256:
        raise ValueError('OEWN archive SHA-256 does not match the pinned 2025 release')
    with zipfile.ZipFile(source) as archive:
        names = archive.namelist()
        if len(names) != 73 or sum(item.file_size for item in archive.infolist()) > 75_000_000:
            raise ValueError('Unexpected OEWN archive contents')
        synsets = {}
        for name in names:
            if name.startswith(('noun.', 'verb.', 'adj.', 'adv.')) and name.endswith('.json'):
                synsets.update(json.loads(archive.read(name)))
        entries = {}
        for name in names:
            if name.startswith('entries-') and name.endswith('.json'):
                entries.update(json.loads(archive.read(name)))
    if len(entries) != 128009 or len(synsets) != 107519:
        raise ValueError('Unexpected OEWN entry or synset count')

    return entries, synsets


def clause_frames(path, check=False):
    entries, _ = read_source(path)
    verbs = {}
    object_infinitives = {}
    gerund_verbs = {}
    bare_activities = {}
    direct_objects = {'alternating': [], 'noBareFrame': []}
    # OEWN frames.json distinguishes a direct nominal from a PP,
    # gerund, infinitive or finite complement. A verb may allow both.
    nominal = {'vtaa', 'vtai', 'vtia', 'vtii', 'ditransitive'}
    bare = {'via', 'vii', 'vibody', 'nonreferential'}
    for word, parts in entries.items():
        if not word.isascii() or not word.isalpha() or word != word.lower():
            continue
        senses = []
        object_senses = []
        gerund_senses = []
        readings = []
        for pos, data in parts.items():
            if pos.split('-', 1)[0] != 'v':
                continue
            for sense in data.get('sense', []):
                reading = set(sense.get('subcat', []))
                # Prefer a stand-alone action only when the first verb
                # sense licenses an animate subject without an object.
                if not readings and reading & {'via', 'vibody'}:
                    bare_activities[word] = sense['id']
                readings.append(reading)
                frames = sorted(reading & {'via-that', 'nonreferential-sent'})
                if 'vtaa-to-inf' in reading:
                    object_senses.append(sense['id'])
                if 'via-ger' in reading:
                    gerund_senses.append(sense['id'])
                if frames:
                    senses.append({'id': sense['id'], 'frames': frames})
        if senses:
            verbs[word] = sorted(senses, key=lambda sense: sense['id'])
        if object_senses:
            object_infinitives[word] = sorted(object_senses)
        if gerund_senses:
            gerund_verbs[word] = sorted(gerund_senses)
        if any(reading & nominal for reading in readings):
            group = 'noBareFrame' if all(reading and not reading & bare for reading in readings) else 'alternating'
            direct_objects[group].append(word)
    result = {'source': 'https://en-word.net/static/english-wordnet-2025-json.zip', 'sourceSha256': SOURCE_SHA256, 'license': 'CC BY 4.0', 'attribution': 'Open English WordNet 2025; Princeton WordNet; adapted by Lingfern', 'frames': ['nonreferential-sent', 'via-that'], 'verbs': verbs, 'objectInfinitiveFrame': 'vtaa-to-inf', 'objectInfinitives': object_infinitives}
    result['directObjects'] = {key: sorted(words) for key, words in direct_objects.items()}
    result['gerundFrame'] = 'via-ger'
    result['gerunds'] = gerund_verbs
    result['bareActivityFrames'] = ['via', 'vibody']
    result['bareActivities'] = bare_activities
    target = ROOT / 'content/tree-clause-frames.json'
    if check:
        if json.loads(target.read_text()) != result:
            raise ValueError('Clause-frame extraction is stale')
    else:
        write_json(target, result)
    print(f'Verified {len(verbs)} finite-clause, {sum(map(len, direct_objects.values()))} direct-object, '
          f'{len(gerund_verbs)} gerund-selecting and {len(bare_activities)} intransitive activity lemmas')


def tree_inflections(path, check=False):
    entries, _ = read_source(path)
    masks = {'noun': 1, 'verb': 2, 'adjective': 4, 'adverb': 8}
    lemma_masks = {}
    forms = {}
    for headword, parts in entries.items():
        lemma = normalise(headword).replace('’', "'")
        for source_pos, entry in parts.items():
            mask = masks[POS[source_pos.split('-', 1)[0]]]
            lemma_masks[lemma] = lemma_masks.get(lemma, 0) | mask
            for form in entry.get('form', []):
                alias = normalise(form).replace('’', "'")
                if alias == lemma:
                    continue
                candidates = forms.setdefault(alias, {})
                candidates[lemma] = candidates.get(lemma, 0) | mask
    restrictions = {}
    for alias, candidates in forms.items():
        narrower = {lemma: mask for lemma, mask in candidates.items() if mask != lemma_masks[lemma]}
        if narrower:
            restrictions[alias] = narrower
    result = {
        'source': 'https://en-word.net/static/english-wordnet-2025-json.zip',
        'sourceSha256': SOURCE_SHA256,
        'license': 'CC BY 4.0',
        'attribution': 'Open English WordNet 2025; Princeton WordNet; adapted by Lingfern',
        'forms': restrictions,
    }
    target = ROOT / 'content/tree-inflection-pos.json'
    if check:
        if json.loads(target.read_text()) != result:
            raise ValueError('Tree inflection POS extraction is stale')
    else:
        write_json(target, result)
    print(f'Verified POS restrictions for {len(restrictions)} inflected forms')


def main(path, license_path, wndb_path):
    licences = {}
    for source, expected, name in [(license_path, LICENSE_SHA256, 'LICENSE.md'), (wndb_path, WNDB_SHA256, 'WNDB_License.txt')]:
        data = Path(source).read_bytes()
        if hashlib.sha256(data).hexdigest() != expected:
            raise ValueError(f'Licence checksum mismatch: {source}')
        licences[OUTPUT / name] = data

    entries, synsets = read_source(path)
    buckets = {letter: {} for letter in 'abcdefghijklmnopqrstuvwxyz0'}
    forms = {}
    sense_count = 0
    for headword, parts in entries.items():
        key = normalise(headword)
        if not key:
            continue
        bucket = key[0] if key[0] in buckets else '0'
        senses = buckets[bucket].setdefault(key, [])
        for short_pos, data in parts.items():
            base_pos = short_pos.split('-', 1)[0]
            if base_pos not in POS:
                raise ValueError(f'Unexpected part of speech: {short_pos}')
            for sense in data.get('sense', []):
                synset = synsets[sense['synset']]
                definitions = synset.get('definition', [])
                if not definitions or not all(isinstance(item, str) and item for item in definitions):
                    raise ValueError(f'Missing definition: {sense["id"]}')
                example = synset.get('example', [])
                item = {'id': sense['id'], 'pos': POS[base_pos], 'definition': '; '.join(definitions)}
                if example and isinstance(example[0], str):
                    item['example'] = example[0]
                senses.append(item)
                sense_count += 1
            for form in data.get('form', []):
                alias = normalise(form)
                if alias != key:
                    forms.setdefault(alias, set()).add(key)

    OUTPUT.mkdir(parents=True, exist_ok=True)
    for letter, words in buckets.items():
        for senses in words.values():
            ids = [sense['id'] for sense in senses]
            if len(ids) != len(set(ids)):
                raise ValueError('Duplicate OEWN sense ID')
        write_json(OUTPUT / f'{letter}.json', words)
    write_json(OUTPUT / 'forms.json', {key: sorted(value) for key, value in forms.items()})
    write_json(OUTPUT / 'manifest.json', {'release': '2025-edition', 'source': 'https://en-word.net/static/english-wordnet-2025-json.zip', 'sourceSha256': SOURCE_SHA256, 'headwords': len(entries), 'senses': sense_count, 'format': 'word -> [{id,pos,definition,example?}]', 'adaptation': 'Grouped by normalised headword and first character; retained sense IDs, definitions and first plain-text examples; omitted quoted examples and lexical relations.'})
    for target, data in licences.items():
        if not target.exists() or target.read_bytes() != data:
            target.write_bytes(data)
    print(f'Built {len(entries)} headwords and {sense_count} senses in {len(buckets)} buckets; run npm run dictionary:index and npm run offline:manifest')


if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == '--clause-frames':
        clause_frames(sys.argv[2], '--check' in sys.argv[3:])
    elif len(sys.argv) >= 3 and sys.argv[1] == '--tree-inflections':
        tree_inflections(sys.argv[2], '--check' in sys.argv[3:])
    else:
        main(*sys.argv[1:])
