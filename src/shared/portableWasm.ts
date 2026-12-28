// These are the two previously distributed binaries. Only replace their diagnostic
// prefixes, byte for byte, so even pointers into pooled strings stay valid.
const charniak = {
  sha256: 'f4760258946904a9967c6ff2ac77474e9e8ce44208552bb70e5cc00d6eb512c9',
  marker: '/charniak-browser/', count: 25,
  prefix: 'third_party/charniak-parser/first-stage/emscripten/wasm32/browser/source/charniak-browser/',
};
const onnx = {
  sha256: '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d',
  marker: '/_work/1/', count: 564, prefix: 'third_party/onnxruntime/wasm/',
};

export function replaceBuildRoots(bytes: Uint8Array, sha256: string) {
  const rule = [charniak, onnx].find(item => item.sha256 === sha256);
  if (!rule) throw new Error('UNKNOWN_WASM');
  const marker = new TextEncoder().encode(rule.marker), prefix = new TextEncoder().encode(rule.prefix);
  let count = 0;
  for (let i = bytes.indexOf(marker[0]); i >= 0; i = bytes.indexOf(marker[0], i + 1)) {
    if (!marker.every((value, j) => bytes[i + j] === value)) continue;
    const start = i + marker.length - prefix.length;
    if (bytes[start] !== 47) throw new Error('WASM_BUILD_ROOT');
    bytes.set(prefix, start);
    count++;
  }
  if (count !== rule.count) throw new Error('WASM_BUILD_ROOT_COUNT');
}

// Only these four catalogue transitions changed a diagnostic prefix and
// nothing else. Never infer compatibility from a filename or size alone.
const transitions = [
  { id: 'tree-constituency', version: '0f1627409782da05', previous: '06efae56c0c6974b', wasm: charniak },
  { id: 'tree-dependency', version: '2151d749b32d7dc0', previous: '6c4abc8d7a8561e2', wasm: onnx },
  { id: 'tree-stanza', version: '6432b4b748b85b29', previous: '1c97ebd421d52ae5', wasm: onnx },
  { id: 'tree-hol-ccg', version: '9cc107da248b1ec3', previous: '5a2e32eece6fa440', wasm: onnx },
];

export function previousParser(group: { id: string; version: string }) {
  return transitions.find(item => item.id === group.id && item.version === group.version);
}

export const previousCharniakPack = {
  id: 'tree-constituency', version: '06efae56c0c6974b', bytes: 7150179,
  sha256: 'dd29fbe4d856b0e65d06645fa7611f593c93d663f61328d2e42a921b034c29c5',
};
