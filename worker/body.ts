import { readLimitedBytes } from '../src/data/resourceBytes';

// Cancellation can wait for another branch of a shared response.
export function discardBody(body: ReadableStream<Uint8Array> | ReadableStreamDefaultReader<Uint8Array> | null | undefined) {
  void body?.cancel().catch(() => {});
}

export async function boundedBody(body: ReadableStream<Uint8Array> | null, limit: number) {
  if (!body) throw new Error('BODY');
  return readLimitedBytes(body, limit, 'BODY_SIZE');
}

export async function boundedJson(source: Request | Response, limit: number): Promise<unknown> {
  const bytes = await boundedBody(source.body, limit);
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
