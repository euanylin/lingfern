import type { Locale } from '../shared/locale';

export function profileName(name: string, local: string, custom?: true) {
  return custom ? name : name.replace('Local profile', local);
}

export const visibleName = (name: string) => name.normalize().trim().replace(/\s+/gu, ' ');
type Choice = { value: string; label: string; createdAt?: string | number };

export function duplicateLabels<T extends Choice>(options: T[], locale: Locale): (T & { detail?: string })[] {
  const reserved = new Set<string>(), duplicates = new Set<string>();
  for (const option of options) {
    const name = visibleName(option.label);
    if (reserved.has(name)) duplicates.add(name);
    reserved.add(name);
  }
  if (!duplicates.size) return options;

  const date = options.some(option => option.createdAt != null) && new Intl.DateTimeFormat(locale, {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  const details = new Map<string, string>(), ordinals = new Map<string, number>();
  // Break ties deterministically without displaying IDs or reordering the picker.
  const repeated = options.filter(option => duplicates.has(visibleName(option.label))).map(option => {
    const time = new Date(option.createdAt ?? '').getTime();
    return { option, timestamp: Number.isFinite(time) ? time : Infinity };
  });
  repeated.sort((a, b) => a.timestamp - b.timestamp || a.option.value.localeCompare(b.option.value, 'en'));
  for (const { option, timestamp } of repeated) {
    const stamp = date && Number.isFinite(timestamp) ? ` · ${date.format(timestamp)}` : '';
    const base = visibleName(option.label + stamp);
    let next = ordinals.get(base) ?? 1;
    let detail = stamp;
    // A chosen name can already include the generated date or number.
    while (reserved.has(visibleName(option.label + detail))) detail = `${stamp} (${(next++).toLocaleString(locale)})`;
    ordinals.set(base, Math.max(2, next));
    reserved.add(visibleName(option.label + detail));
    details.set(option.value, detail);
  }
  return options.map(option => ({ ...option, detail: details.get(option.value) }));
}

export function connectionLabels<T extends { id: string; name: string; createdAt: number }>(clients: T[], locale: Locale) {
  return duplicateLabels(clients.map(client => ({
    value: client.id, label: client.name, createdAt: client.createdAt * 1000, client,
  })), locale);
}
