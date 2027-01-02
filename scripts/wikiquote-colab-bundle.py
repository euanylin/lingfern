"""Bundle allowlisted public inputs for cloud replay; run no jobs or publication.

Exclude scans, credentials, learner exports, captured sessions and private outputs."""
import argparse
import hashlib
import io
import json
import os
import pathlib
import runpy
import zipfile

if not __debug__:
    raise SystemExit("Verification requires Python assertions. Run without optimization.")

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'private/wikiquote/colab'


def package(inputs, driver):
    records = json.loads((inputs/'content/corpus/gutenberg.json').read_bytes())['records']
    if len(records) != 35:
        raise SystemExit('Restore the pinned public-corpus-bundle.zip or use --inputs with the frozen 35-book snapshot.')
    # The pinned parser resolves its ledger and sources relative to the working directory.
    parser = ROOT/'scripts/wikiquote-quotes.py'
    try:
        os.chdir(inputs)
        works = runpy.run_path(str(parser))['ledger']()
    finally:
        os.chdir(ROOT)
    assert len(works) == 37
    editions = json.loads((inputs/'private/wikiquote/expansion/new-edition-ledger.json').read_bytes())['records']
    allowed = {
        'scripts/wikiquote-quotes.py': parser,
        'scripts/wikiquote-inventory.py': inputs/'private/wikiquote/inventory.py',
        'content/corpus/gutenberg.json': inputs/'content/corpus/gutenberg.json',
        'private/wikiquote/disambiguation-pageids.json': inputs/'private/wikiquote/disambiguation-pageids.json',
        'private/wikiquote/expansion/new-edition-ledger.json': inputs/'private/wikiquote/expansion/new-edition-ledger.json',
    }
    for record in records:
        book_id = int(record['id'].removeprefix('gutenberg-'))
        for name in [f'pg{book_id}.txt', f'pg{book_id}-metadata.html']:
            key = 'content/corpus/raw/'+name; allowed[key] = inputs/key
    for record in editions:
        for field in ['rawPath', 'metadataPath']:
            key = record[field]
            assert key.startswith('private/wikiquote/expansion/pg') and '..' not in pathlib.PurePosixPath(key).parts
            allowed[key] = inputs/key
    entries = []
    for name,path in sorted(allowed.items()):
        assert path.is_file() and not path.is_symlink()
        entries.append({'path':name,'bytes':path.stat().st_size,'sha256':driver['digest'](path)})
    assert len(entries) == 83
    manifest = {
        'version':1,
        'scope':'Explicit public corpus source/metadata/code allowlist only; optional Colab processing input, never learner data.',
        'files':entries,
        'source':'English Wikiquote only; Gutenberg editions provide work/edition rights and exact-match evidence.',
        'heldEditions':['gutenberg-10','gutenberg-2680'],
        'rightsBoundary':'USA public-domain edition evidence; other jurisdictions unverified. Full structural inventory is not quotation rights acceptance.',
        'officialDownloads':[
            {'path':'private/wikiquote/enwikiquote-20261001-pages-articles.xml.bz2','url':'https://dumps.wikimedia.org/enwikiquote/20261001/enwikiquote-20261001-pages-articles.xml.bz2','bytes':219022442,'sha1':'29222d18fccab3b490094da53aabb64503161a59','md5':'19cc1305471aaa2fdbd447093025bdb1','sha256':'aa9a98e1a6e4a7e65fe478ec174acaac7d41e3fef8a3220e1f6ac07fa6c10627'},
            {'path':'private/wikiquote/enwikiquote-20261001-page_props.sql.gz','url':'https://dumps.wikimedia.org/enwikiquote/20261001/enwikiquote-20261001-page_props.sql.gz','bytes':2431135,'sha1':'ae71b1fa23730cd4780107d3335536e4002601e3','md5':'9535dfe8976e37d5392c869f3909ba82'}
        ],
        'commands':[['python3','scripts/wikiquote-inventory.py'],['python3','scripts/wikiquote-quotes.py','--test'],['python3','scripts/wikiquote-quotes.py']],
    }
    manifest_bytes = (json.dumps(manifest,ensure_ascii=False,indent=2)+'\n').encode()
    if hashlib.sha256(manifest_bytes).hexdigest() != driver['MANIFEST_SHA256']:
        raise SystemExit('Replay manifest does not match the pinned inputs.')
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
        for name,path in sorted(allowed.items()):
            info = zipfile.ZipInfo(name,date_time=(2026,10,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            archive.writestr(info,path.read_bytes())
        info=zipfile.ZipInfo('manifest.json',date_time=(2026,10,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
        archive.writestr(info,manifest_bytes)
    if hashlib.sha256(buffer.getbuffer()).hexdigest() != driver['BUNDLE_SHA256']:
        raise SystemExit('Replay ZIP does not match the pinned archive.')
    return buffer.getvalue()


def build(inputs):
    assert pathlib.Path.cwd().resolve() == ROOT, 'Run from the Lingfern workspace root.'
    driver = runpy.run_path(str(ROOT/'scripts/wikiquote-colab-run.py'))
    target = OUT/'public-corpus-bundle.zip'
    if target.is_symlink():
        raise SystemExit('Expected a regular replay ZIP.')
    if not target.exists():
        data = package(inputs.resolve(), driver)
        OUT.mkdir(parents=True, exist_ok=True)
        with target.open('xb') as stream:
            stream.write(data)
    manifest = driver['verify_bundle'](target)
    with zipfile.ZipFile(target) as archive:
        manifest_bytes = archive.read('manifest.json')
    result = {
        'bundle': str(target.relative_to(ROOT)), 'bytes': target.stat().st_size,
        'sha256': driver['digest'](target), 'manifestSha256': hashlib.sha256(manifest_bytes).hexdigest(),
        'files': len(manifest['files']),
        'verification': 'All archive members match explicit allowlist and full byte/hash manifest. No cloud execution or public publication.'
    }
    for name, data in [('public-corpus-bundle-manifest.json', manifest_bytes),
                       ('bundle-verification.json', (json.dumps(result, indent=2)+'\n').encode())]:
        path = OUT/name
        if path.is_symlink() or path.exists() and path.read_bytes() != data:
            raise SystemExit('Conflicting replay evidence: ' + name)
        if not path.exists():
            with path.open('xb') as stream:
                stream.write(data)
    print(json.dumps(result))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--inputs', type=pathlib.Path, default=ROOT, help='Frozen input root for a missing replay ZIP')
    build(cli.parse_args().inputs)
