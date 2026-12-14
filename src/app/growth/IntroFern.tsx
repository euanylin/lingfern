import { useCallback, useRef } from 'react';
import { defaultArt } from '../../growth/library';
import { previewAt } from '../../growth/progress';
import type { Locale } from '../../shared/locale';
import { Artwork } from './Artwork';
import { growthCopy, workName } from './copy';

const bud = previewAt(0);
const duration = 1600;

// Sample the default work on the carousel's own reversible timeline. No
// profile, gallery selection or learning progress is involved.
export function IntroFern({active,locale}:{active:boolean;locale:Locale}) {
  const elapsed = useRef(0);
  const sample = useCallback((dt:number, visible:boolean) => {
    if (!active && !visible) elapsed.current = 0;
    else if (visible) elapsed.current = Math.max(0, Math.min(duration, elapsed.current + (active ? dt : -dt)));
    const t = elapsed.current / duration;
    return previewAt(.8 * t * t * (3 - 2 * t));
  }, [active]);
  return <Artwork prepared={defaultArt} look={{}} state={bud} illustration={sample} interactive
    label={workName(defaultArt.work,growthCopy[locale])}/>;
}
