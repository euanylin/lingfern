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
const entry = z.object({ name: z.string().min(1).max(512), description: z.string().max(5000).optional(), uri: z.string().max(2000).optional(), inputSchema: z.unknown().optional() });
type Entry = z.infer<typeof entry> & { kind: keyof typeof lists };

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
      const available = await Promise.allSettled(Object.entries(lists).map(async ([key, method]) => {
        const kind = key as keyof typeof lists;
        const listing = await mcp.call(method.list, undefined, signal);
        return z.array(entry).max(500).parse(listing?.[kind]).map(item => ({ ...item, kind }));
      }));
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
        const parameters = { [spec.scope]: spec.scope === 'uri' ? chosen.uri : chosen.name, ...(spec.scope === 'name' && { arguments: z.record(z.string(), z.unknown()).parse(JSON.parse(args)) }) };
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
