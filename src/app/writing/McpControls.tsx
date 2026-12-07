import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { connectWritingMcp, readMcpEndpoint } from './mcpClient';
import type { WritingCopy } from './copy';
import { secretFieldProps } from './secretField';

const lists = {
  tools: { list: 'tools/list', call: 'tools/call', scope: 'name' },
  resources: { list: 'resources/list', call: 'resources/read', scope: 'uri' },
  prompts: { list: 'prompts/list', call: 'prompts/get', scope: 'name' },
} as const;
type List = keyof typeof lists;
const entry = z.object({ name: z.string().min(1).max(512), description: z.string().max(5000).optional(), uri: z.string().min(1).max(2000).optional(), inputSchema: z.unknown().optional() });
const pageEntries = z.array(entry).max(500);
const cursorField = z.string().max(8000).optional();
type Entry = z.infer<typeof entry> & { kind: List };

async function discover(mcp: Awaited<ReturnType<typeof connectWritingMcp>>, kind: List, signal: AbortSignal) {
  const entries: Entry[] = [];
  let cursor: string | undefined;
  const seen = new Set<string>();
  for (;;) {
    signal.throwIfAborted();
    const response = await mcp.call(lists[kind].list, cursor === undefined ? undefined : { cursor }, signal);
    for (const item of pageEntries.parse(response?.[kind])) {
      if (kind === 'resources' && !item.uri) continue;
      entries.push({ ...item, kind });
      if (entries.length === 500) return entries;
    }
    cursor = cursorField.parse(response?.nextCursor);
    if (cursor === undefined) return entries;
    if (seen.has(cursor) || seen.size >= 19) throw new Error('MCP_DISCOVERY');
    seen.add(cursor);
  }
}

export function McpControls({ content, t, onContext }: { content: string; t: WritingCopy; onContext: (value: string) => void }) {
  const [token, setToken] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [chosen, setChosen] = useState<Entry>();
  const [args, setArgs] = useState('{}');
  const [result, setResult] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const operation = useRef<AbortController | undefined>(undefined);
  const connection = useRef<Awaited<ReturnType<typeof connectWritingMcp>> | undefined>(undefined);
  useEffect(() => () => { operation.current?.abort(); }, []);
  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (operation.current) return;
    const next = new AbortController();
    operation.current = next;
    setBusy(true); setResult(''); setStatus(t.running);
    try { await action(next.signal); } catch { if (!next.signal.aborted) setStatus(t.error); }
    finally {
      operation.current = undefined;
      if (next.signal.aborted) setStatus('');
      setBusy(false);
    }
  }
  return <div className="writing-form">
    <label>{t.aiKey}<input {...secretFieldProps()} maxLength={4096} value={token} onChange={event => { operation.current?.abort(); setToken(event.target.value); connection.current = undefined; setEntries([]); setChosen(undefined); setResult(''); setStatus(''); }}/></label>
    <div className="writing-actions"><button className="button" disabled={busy} onClick={() => void run(async signal => {
      connection.current = undefined; setEntries([]); setChosen(undefined);
      const mcp = await connectWritingMcp(readMcpEndpoint(content), token, signal);
      const available = await Promise.allSettled((Object.keys(lists) as List[]).map(kind => discover(mcp, kind, signal)));
      if (signal.aborted) return;
      if (available.every(item => item.status === 'rejected')) throw new Error('MCP_DISCOVERY');
      connection.current = mcp;
      setEntries(available.flatMap(item => item.status === 'fulfilled' ? item.value : []));
      setStatus(t.connected);
    })}>{t.connect}</button>{busy && <button className="button" onClick={() => operation.current?.abort()}>{t.stop}</button>}</div>
    {status && <p role="status">{status}</p>}
    {entries.map((item, index) => <button className="button" key={index} disabled={busy} onClick={() => { setChosen(item); setArgs('{}'); setResult(''); }}>{item.kind} · {item.name}</button>)}
    {chosen && <form autoComplete="off" className="writing-form" onSubmit={event => {
      event.preventDefault();
      if (!connection.current) return;
      void run(async signal => {
        const spec = lists[chosen.kind];
        const parameters = spec.scope === 'uri' ? { uri: chosen.uri } : {
          name: chosen.name,
          arguments: z.record(z.string(), chosen.kind === 'prompts' ? z.string() : z.unknown()).parse(JSON.parse(args)),
        };
        const value = await connection.current!.call(spec.call, parameters, signal);
        if (!signal.aborted) setResult(JSON.stringify(value, null, 2).slice(0, 32_000));
        setStatus(t.connected);
      });
    }}>
      <p>{chosen.description}</p>
      {chosen.inputSchema !== undefined && <pre>{JSON.stringify(chosen.inputSchema, null, 2)}</pre>}
      {chosen.kind !== 'resources' && <textarea disabled={busy} autoComplete="off" aria-label={t.arguments} maxLength={8000} value={args} onChange={event => { setArgs(event.target.value); setResult(''); }}/>}
      <button className="primary" disabled={busy}>{t.runTool}</button>
    </form>}
    {result && <><pre>{result}</pre><button className="button" onClick={() => onContext(result)}>{t.attachResult}</button></>}
  </div>;
}
