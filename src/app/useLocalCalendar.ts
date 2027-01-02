import { useEffect, useState } from 'react';

export function localCalendar(now = new Date()) {
  return { day: now.toDateString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
}

export function useLocalCalendar() {
  const [calendar, setCalendar] = useState(localCalendar);
  useEffect(() => {
    let timer: number;
    function refresh() {
      clearTimeout(timer);
      const now = new Date(), next = localCalendar(now);
      setCalendar(previous => previous.day === next.day && previous.timeZone === next.timeZone ? previous : next);
      const midnight = new Date(now).setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, midnight - now.getTime());
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  return calendar;
}
