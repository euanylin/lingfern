// Tab notifications are optional, even when the browser exposes the API.
export function openTabChannel(name: string, receive?: (event: MessageEvent) => void) {
  let channel: BroadcastChannel;
  try { channel = new BroadcastChannel(name); }
  catch { return; }
  if (receive) channel.onmessage = receive;
  return {
    send(data: string | null) {
      try { channel.postMessage(data); return true; }
      catch { return false; }
    },
    close: () => channel.close(),
  };
}

export type TabChannel = ReturnType<typeof openTabChannel>;
