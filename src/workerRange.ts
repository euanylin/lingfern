import { createPartialResponse } from 'workbox-range-requests';

export async function cachedRange(request: Request, response: Response) {
  if (response.status !== 200) return response;
  let size = Number(response.headers.get('Content-Length'));
  if (!Number.isSafeInteger(size) || size <= 0 || response.headers.has('Content-Encoding')) {
    const body = await response.blob();
    size = body.size;
    const headers = new Headers(response.headers);
    headers.delete('Content-Encoding');
    response = new Response(body, { headers });
  }

  // Media players can request past EOF or ask for a suffix longer than the file.
  const [raw, first, last] = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range') ?? '') ?? [];
  const start = first ? Number(first) : Math.max(0, size - Number(last || 0));
  const end = first && last ? Math.min(size - 1, Number(last)) : size - 1;
  if (start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const range = `bytes=${start}-${end}`;
  const bounded = range === raw ? request : new Request(request.url, { headers: { Range: range } });
  return createPartialResponse(bounded, response);
}
