export class AudioStartupTimeout extends Error {}

export async function startAudio(player: HTMLAudioElement, signal: AbortSignal) {
  signal.throwIfAborted();
  // A stalled media request can leave play() pending without emitting an error.
  let timeout: number | undefined;
  let abort: (() => void) | undefined;
  try {
    await Promise.race([player.play(), new Promise<never>((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      timeout = window.setTimeout(() => {
        reject(new AudioStartupTimeout());
        player.pause();
      }, 15_000);
    })]);
  } finally {
    clearTimeout(timeout);
    if (abort) signal.removeEventListener('abort', abort);
  }
}
