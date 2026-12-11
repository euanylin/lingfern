export const pressableLabelSelector = 'label:has(> :is(input[type=radio],input[type=checkbox],input[type=file]))';

export const pressableControlSelector = `button,a[href],summary,select,[role=option],${pressableLabelSelector},input[type=range]`;

export function pressableSelectorViolation(selector: string) {
  if (/(^|[\s,+>~])\.[A-Za-z_]/.test(selector) || selector.includes('label.')) {
    return `Match pressable labels with ${pressableLabelSelector}. A class list misses the next label and breaks when that class is renamed.`;
  }
  if (!selector.includes(pressableLabelSelector)) {
    return `Include ${pressableLabelSelector} in the pressable control selector so radio, checkbox and file labels are pressable without naming their classes.`;
  }
}
