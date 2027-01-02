"""Verify public-corpus exports before safe extraction as optional research tooling."""
import hashlib, importlib.util, json, pathlib, stat, sys, tarfile, zipfile

if not __debug__:
    raise SystemExit("Verification requires Python assertions. Run without optimization.")

def helper(name):
    path = pathlib.Path(__file__).with_name(f'listening-{name}-colab.py')
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def programme_ids():
    names = {source[0] for source in helper('agency').SOURCES}
    assert len(names) == 5
    return names

def sha(path):
    with path.open('rb') as stream: return hashlib.file_digest(stream,'sha256').hexdigest()
def verify(archive, manifest, destination):
    assert not destination.exists(),'Destination must be new'
    metadata=json.loads(manifest.read_text());assert archive.stat().st_size==metadata['archive']['bytes'] and sha(archive)==metadata['archive']['sha256']
    with zipfile.ZipFile(archive) as exported:
        files=metadata['files'];names=exported.namelist();assert len(names)==len(set(names)) and set(names)==set(files) and len(names)<10000
        total=0
        for item in exported.infolist():
            path=pathlib.PurePosixPath(item.filename);assert path.as_posix()==item.filename and not path.is_absolute() and '..' not in path.parts and '\\' not in item.filename and path.parts
            assert not stat.S_ISLNK(item.external_attr>>16)
            total+=item.file_size;assert total<900000000 and item.file_size<=400000000
            expected=files[item.filename];data=exported.read(item);assert len(data)==expected['bytes'] and hashlib.sha256(data).hexdigest()==expected['sha256']
        destination.mkdir()
        for item in exported.infolist():
            target=destination/item.filename;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(exported.read(item))
    raw=destination/'test-clean.tar.gz'
    with raw.open('rb')as stream:assert hashlib.file_digest(stream,'md5').hexdigest()=='32fa31d27d2e1cad72775fee3f4849a9'
    source = helper('expansion')
    with tarfile.open(raw,'r:gz')as incoming:incoming.extractall(destination/'decoded-input',members=source.safe_members(incoming),filter='data')
    count = verify_records(destination)
    return {'verifiedAt':__import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(),'archiveSha256':sha(archive),'exportFiles':len(files),'decodedOriginals':count,'allHashesMatch':True,'published':False}

def index_records(records, expected=None, key='id'):
    assert isinstance(records, list)
    indexed = {}
    for record in records:
        assert isinstance(record, dict)
        name = record[key]
        assert isinstance(name, str) and name and name not in indexed, f'Invalid or duplicate {key}'
        indexed[name] = record
    if expected is not None:
        assert indexed.keys() == expected, f'Unexpected or missing {key}'
    return indexed

def verify_records(destination):
    def read(name):
        return json.loads((destination / name).read_text(encoding='utf-8'))

    rows = index_records(read('librispeech-candidates-screened.json'))
    assert len(rows) == 2620
    for row in rows.values():
        path = destination / row['audioPath']
        assert sha(path) == row['audioSha256'] and path.stat().st_size == row['audioBytes']
        assert hashlib.sha256(row['text'].encode()).hexdigest() == row['textSha256'] and row['reviewStatus'] == 'pending'
        if row['bookId'] in {'1549', '5630'}:
            assert 'strong-religious-work' in row['excludedReasons']

    eligible = {key for key, row in rows.items() if not row['excludedReasons']}
    audits = index_records(read('asr-diagnostics.json'), eligible)
    for key, audit in audits.items():
        assert audit['_source']['sha256'] == rows[key]['audioSha256'] and audit['reviewStatus'] == 'pending'

    books = index_records(read('original-book-ledger.json'), {row['bookId'] for row in rows.values()}, 'bookId')
    originals = {}
    for key, book in books.items():
        if 'error' in book:
            continue
        path = destination / book['path']
        assert sha(path) == book['sha256']
        originals[key] = path.read_bytes().decode('utf-8-sig').encode('utf-16-le')
    expected = {key for key, row in rows.items() if row['bookId'] in originals}
    matches = index_records(read('original-text-matches.json'), expected)
    for key, match in matches.items():
        book_id = rows[key]['bookId']
        assert match['bookId'] == book_id and match['sourceHash'] == books[book_id]['sha256']
        if match['matches'] != 1:
            continue
        start, end = match['start'], match['end']
        original = originals[book_id]
        assert type(start) is int and type(end) is int and 0 <= start < end <= len(original) // 2
        exact = original[start * 2:end * 2].decode('utf-16-le')
        assert exact == match['text'] and hashlib.sha256(exact.encode()).hexdigest() == match['textSha256']

    agency = index_records(read('agency-prepared-final-reviewed.json'), programme_ids())
    for row in agency.values():
        assert 'error' not in row
        assert sha(destination / row['audioPath']) == row['audioSha256']
        assert sha(destination / row['textPath']) == row['textSha256']
    clips = index_records(read('prepared-clips.json'))
    for clip in clips.values():
        assert sha(destination / clip['audioPath']) == clip['audioSha256']
        assert hashlib.sha256(clip['text'].encode()).hexdigest() == clip['textSha256']
        assert clip['reviewStatus'] == 'pending' and clip['audioAcceptance'] == 'not-auditorily-accepted'
        assert type(clip['duration']) in (int, float) and 0 < clip['duration'] <= 91
    return len(rows)

def self_test():
    import io
    expected = programme_ids()
    programmes = [{'id': name} for name in sorted(expected)]
    assert len(index_records(programmes[::-1], expected)) == 5
    for records in (programmes[:1] * 5, programmes[:-1], programmes[1:] + [{'id': 'other'}]):
        try:
            index_records(records, expected)
        except AssertionError:
            pass
        else:
            raise AssertionError('Incomplete programme list accepted')
    module = helper('expansion')
    for name,kind in [('LibriSpeech/../../escape',tarfile.REGTYPE),('/LibriSpeech/file',tarfile.REGTYPE),('LibriSpeech/link',tarfile.SYMTYPE)]:
        memory=io.BytesIO()
        with tarfile.open(fileobj=memory,mode='w')as archive:info=tarfile.TarInfo(name);info.type=kind;archive.addfile(info)
        memory.seek(0)
        try:
            with tarfile.open(fileobj=memory,mode='r')as archive:module.safe_members(archive)
        except AssertionError:pass
        else:raise AssertionError('Unsafe source member accepted')
    asr = helper('asr')
    assert asr.distance(['one','two'],['one','three'])==1 and asr.tokens("We've 2.")==["we've",'2']
    assert asr.distance([],['one'])==1
    print('PASS record coverage, source paths and transcript distance')
if __name__=='__main__':
    if sys.argv[1:] == ['--self-test']:self_test()
    else:
        result=verify(pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]),pathlib.Path(sys.argv[3]));print(json.dumps(result));pathlib.Path(sys.argv[4]).write_text(json.dumps(result,indent=2))
