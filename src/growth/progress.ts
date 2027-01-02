import { activityUnits, unfold } from '../core/fern';
import { nearInteger } from '../shared/measurements';
import type { Work } from './work';

// A completed practice contributes one unit, a complete test three. Keep the
// existing bounded reference contribution. Nothing in a work writes a score.
const thresholds = [0, 1, 3, 8, 16, 32];
const seasonLength = 12;
const maturity = thresholds.at(-1)!;
export function growthAt(units: number) {
  const amount = Number.isFinite(units) ? nearInteger(Math.max(0, units)) : 0;
  const i = thresholds.findIndex(value => value > amount);
  const extension = Math.max(0, amount - maturity) / seasonLength;
  const progress = i < 0 ? 1 : (i - 1 + (amount - thresholds[i - 1]) / (thresholds[i] - thresholds[i - 1])) / (thresholds.length - 1);
  return { units: amount, progress, season: Math.floor(extension), fraction: extension % 1,
    time: progress + Math.min(1, extension / 4), stem: unfold(amount) };
}
export function growthFor(activity: { reading: number; listening: number }, lookups: number) {
  return growthAt(activityUnits(activity.reading,activity.listening,lookups).total);
}

export function previewAt(time: number) {
  const index = Math.min(4, Math.floor(time * 5));
  return growthAt(time >= 1 ? maturity + (time - 1) * seasonLength * 4 :
    thresholds[index] + (time * 5 - index) * (thresholds[index + 1] - thresholds[index]));
}
export type Growth = ReturnType<typeof growthAt>;

export function stageInfo(work: Work, state: Growth) {
  const next = work.stages.findIndex(stage => stage.at > state.progress + 1e-8);
  const index = next < 0 ? work.stages.length - 1 : next - 1;
  const stage = work.stages[index];
  const fraction = next < 0 ? state.fraction : (state.progress - stage.at) / (work.stages[next].at - stage.at);
  return { index, stage, next: work.stages[next], fraction: Math.min(1, Math.max(0, fraction)) };
}
