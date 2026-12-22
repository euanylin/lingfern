// Complete finite UI animations when the system preference changes mid-flight.
// Finishing also releases callers waiting for a navigation or a selection.
export function followMotionPreference(animation: Animation, media = matchMedia('(prefers-reduced-motion: reduce)')) {
  const settle = () => {
    if (media.matches && animation.playState !== 'idle') animation.finish();
  };
  const cleanup = () => media.removeEventListener('change', settle);
  media.addEventListener('change', settle);
  void animation.finished.then(cleanup, cleanup);
  settle();
  return animation;
}
