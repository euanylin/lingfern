import type { WritingCopy } from '../writing/copy';
import { z } from 'zod';
import { writingAiRequest, writingModelListResponse, type WritingModelListRequest } from '../../shared/writingAi';

const failureCodes = { auth: 'PROVIDER_AUTH', rate: 'PROVIDER_RATE', quota: 'PROVIDER_QUOTA', model: 'PROVIDER_MODEL' } as const;

class ProviderFailure extends Error {
  constructor(code: string, readonly status: number) { super(code); }
}

async function failure(response: Response) {
  const fallback = response.status >= 500 ? 'PROVIDER_UNAVAILABLE' : 'PROVIDER_REJECTED';
  try {
    const body = await response.json() as { reason?: keyof typeof failureCodes; status?: number };
    const status = Number.isInteger(body.status) && body.status! >= 400 && body.status! < 600 ? body.status! : response.status;
    return new ProviderFailure(body.reason ? failureCodes[body.reason] ?? fallback : fallback, status);
  } catch { return new ProviderFailure(fallback, response.status); }
}

export function providerFailureText(error: unknown, t: WritingCopy, fallback: string) {
  if (!(error instanceof ProviderFailure)) return fallback;
  const code = error.message;
  const message = code === 'PROVIDER_AUTH' ? t.errorAuth : code === 'PROVIDER_RATE' ? t.errorRate
    : code === 'PROVIDER_QUOTA' ? t.errorQuota : code === 'PROVIDER_MODEL' ? t.errorModel : fallback;
  return `HTTP ${error.status} · ${message}`;
}

export async function listModels(input: WritingModelListRequest, signal: AbortSignal) {
  const response = await fetch('/api/writing/models', {
    method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal,
  });
  if (!response.ok) throw await failure(response);
  return writingModelListResponse.parse(await response.json()).models;
}

export async function streamWriting(input: z.input<typeof writingAiRequest>, signal: AbortSignal, render: (text: string) => void) {
  return streamProvider('/api/writing/generate', writingAiRequest.parse(input), signal, render);
}

export async function streamProvider(path: '/api/writing/generate' | '/api/ai/grade', input: unknown, signal: AbortSignal, render?: (text: string) => void) {
  const response = await fetch(path, {
    method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal,
  });
  if (!response.ok || !response.body) throw await failure(response);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '', answer = '', complete = false, finished = false;
  try {
    while (!complete) {
      const { done, value } = await reader.read();
      buffer += done ? '\n' : value;
      if (buffer.length > 512_000) throw new Error('PROVIDER_CAPACITY');
      for (let newline = buffer.indexOf('\n'); newline >= 0; newline = buffer.indexOf('\n')) {
        const line = buffer.slice(0, newline).trimEnd();
        buffer = buffer.slice(newline + 1);
        if (!line.startsWith('data:')) continue;
        const raw = line.slice(5).trimStart();
        if (!raw) continue;
        if (raw === '[DONE]') { complete = true; break; }
        const event = JSON.parse(raw);
        if (event.error || event.type === 'error') throw new Error('PROVIDER_ERROR');
        const finish = event.choices?.[0]?.finish_reason;
        const stop = event.delta?.stop_reason;
        if ((finish != null && finish !== 'stop') || (stop != null && stop !== 'end_turn' && stop !== 'stop_sequence')) throw new Error('PROVIDER_INTERRUPTED');
        const part = event.choices?.[0]?.delta?.content ?? event.delta?.text;
        if (typeof part === 'string') {
          answer += part;
          if (answer.length > 200_000) throw new Error('PROVIDER_CAPACITY');
          render?.(answer);
        }
        if (finish === 'stop') finished = true;
        if (event.type === 'message_stop') { complete = true; break; }
      }
      if (done) break;
    }
    if (!(complete || finished) || !answer.trim()) throw new Error('PROVIDER_INTERRUPTED');
    return answer;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
