export function PlaybackIcon({ state = 'play' }: { state?: 'play' | 'pause' | 'stop' }) {
  const d = state === 'pause' ? 'M6 4h4v16H6zm8 0h4v16h-4z' : state === 'stop' ? 'M5 5h14v14H5z' : 'M7 3v18l15-9z';
  return <svg className="playback-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path className="playback-shape" key={state} d={d}/>
  </svg>;
}
