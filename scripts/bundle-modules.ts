import { analyze } from 'eslint-scope';
import { parseSync } from 'vite';

// Graphviz embeds one encoded WASM string. Keep the decoder and worker API unchanged.
export function splitGraphviz(source: string, files: Map<string, string>, prefix: string) {
  const { program, errors } = parseSync('graphviz.js', source, { sourceType: 'module' });
  if (errors.length) throw new Error(errors[0].message);
  for (const node of program.body) {
    if (node.type !== 'VariableDeclaration') continue;
    for (const { init } of node.declarations) {
      if (init?.type !== 'Literal' || typeof init.value !== 'string' || init.value.length < 450_000) continue;
      const names: string[] = [], imports: string[] = [];
      for (let i = 0; i < init.value.length; i += 380_000) {
        const name = 'graphvizData' + names.length;
        const id = prefix + 'graphviz-data-' + names.length;
        files.set(id, 'export default ' + JSON.stringify(init.value.slice(i, i + 380_000)) + ';');
        names.push(name);
        imports.push('import ' + name + ' from ' + JSON.stringify(id) + ';');
      }
      return imports.join('\n') + '\n' + source.slice(0, init.start) + names.join(' + ') + source.slice(init.end);
    }
  }
  return source;
}

// Keep mutually recursive declarations together and emit their dependencies first.
function components(edges: Set<number>[]) {
  const index = new Map<number, number>(), low: number[] = [];
  const stack: number[] = [], active = new Set<number>();
  const result: number[][] = [];
  function visit(i: number) {
    if (index.has(i)) return;
    low[i] = index.size;
    index.set(i, low[i]);
    stack.push(i);
    active.add(i);
    for (const next of edges[i]) {
      if (!index.has(next)) {
        visit(next);
        low[i] = Math.min(low[i], low[next]);
      } else if (active.has(next)) low[i] = Math.min(low[i], index.get(next)!);
    }
    if (low[i] !== index.get(i)) return;
    const group: number[] = [];
    do {
      const member = stack.pop()!;
      active.delete(member);
      group.push(member);
    } while (group.at(-1) !== i);
    result.push(group);
  }
  edges.forEach((_, i) => visit(i));
  return result;
}

// Rolldown splits between modules. Some upstream packages already ship entire engines as one ESM file.
export function splitModule(source: string, path: string, target = 355_000) {
  const { program: ast, errors } = parseSync(path, source, { range: true, sourceType: 'module' });
  if (errors.length) throw new Error(errors[0].message);
  // Vite returns ESTree nodes with ranges, including newer syntax missing from the scope types.
  const scopeManager = analyze(ast as Parameters<typeof analyze>[0], { ecmaVersion: 2024, sourceType: 'module' });
  const module = scopeManager.scopes.find(scope => scope.type === 'module')!;
  const statement = new Uint32Array(source.length);
  const imports: string[] = [], exports: string[] = [];
  const declarations: { code: string; bytes: number }[] = [];
  const edges: Set<number>[] = [];
  const uses: { from: number; to: number; name: string }[] = [];
  let last = 0, previous = -1;
  // Zero denotes the original import/export wrapper. Only functions can move past an initializer.
  for (const node of ast.body) {
    const { start, end } = node;
    const code = source.slice(last, end);
    last = end;
    if (node.type === 'ImportDeclaration') imports.push(code);
    else if (node.type === 'ExportNamedDeclaration' && !node.declaration) exports.push(code);
    else {
      if (node.type.startsWith('Export')) throw new Error('Unsupported bundled export in ' + path);
      const i = declarations.length;
      statement.fill(i + 1, start, end);
      declarations.push({ code, bytes: Buffer.byteLength(code) });
      edges.push(new Set());
      if (node.type !== 'FunctionDeclaration') {
        if (previous >= 0) edges[i].add(previous);
        previous = i;
      }
    }
  }
  for (const variable of module.variables) {
    if (variable.identifiers.length !== 1) throw new Error('Ambiguous binding in ' + path);
    const to = statement[variable.identifiers[0].range![0]] - 1;
    if (to < 0) continue;
    for (const ref of variable.references) {
      const from = statement[ref.identifier.range![0]] - 1;
      if (from === to) continue;
      if (from >= 0) {
        edges[from].add(to);
        // Imported bindings are read-only. Keep every writer beside its declaration.
        if (ref.isWrite()) edges[to].add(from);
      }
      uses.push({ from, to, name: variable.name });
    }
  }
  const parts: number[][] = [[]];
  const owner: number[] = [];
  let size = 0;
  for (const group of components(edges)) {
    const bytes = group.reduce((n, i) => n + declarations[i].bytes, 0);
    if (size && size + bytes > target) {
      parts.push([]);
      size = 0;
    }
    for (const i of group) owner[i] = parts.length - 1;
    parts.at(-1)!.push(...group);
    size += bytes;
  }
  const incoming = Array.from({ length: parts.length + 1 }, () => new Map<number, Set<string>>());
  const outgoing = parts.map(() => new Set<string>());
  for (const { from, to, name } of uses) {
    const dest = from < 0 ? parts.length : owner[from], origin = owner[to];
    if (dest === origin) continue;
    const bindings = incoming[dest].get(origin) ?? new Set();
    bindings.add(name);
    incoming[dest].set(origin, bindings);
    outgoing[origin].add(name);
  }
  function header(part: number) {
    const lines = [...imports];
    for (let i = 0; i < part; i++) {
      const names = incoming[part].get(i);
      if (names || part === parts.length) {
        const clause = names ? '{' + [...names].join(',') + '} from ' : '';
        lines.push('import ' + clause + JSON.stringify('./' + path + '?lingfern-part=' + i) + ';');
      }
    }
    return lines.join('\n');
  }
  return {
    entry: [header(parts.length), ...exports].join('\n'),
    parts: parts.map((items, i) => [
      header(i),
      ...items.sort((a, b) => a - b).map(j => declarations[j].code),
      'export {' + [...outgoing[i]].join(',') + '};',
    ].join('\n')),
  };
}
