import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { emptyQuoteMaxRem, fitEmptyQuote } from './emptyQuoteLayout';

export function EmptyQuote({ text, resizing }: { text: string; resizing: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const fitted = useRef<ReturnType<typeof fitEmptyQuote>>(undefined);
  const [fontSizeRem, setFontSizeRem] = useState(emptyQuoteMaxRem);
  const [lines, setLines] = useState(() => [text]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const canvas = document.createElement('canvas').getContext('2d');
    if (!canvas) {
      setFontSizeRem(emptyQuoteMaxRem);
      setLines([text]);
      return;
    }
    const style = getComputedStyle(el);
    const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const weight = style.fontWeight || '400';
    const family = style.fontFamily || 'sans-serif';
    const measure = (part: string, fontSizePx: number) => {
      canvas.font = `${weight} ${fontSizePx}px ${family}`;
      return canvas.measureText(part).width;
    };
    const frozen = resizing ? fitted.current : undefined;
    if (frozen?.wrap) setLines(frozen.lines);
    const longest = frozen ? Math.max(...frozen.lines.map(line => measure(line, frozen.fontSizeRem * rootPx))) : 0;
    let previousWidth = 0;
    const apply = () => {
      const width = el.clientWidth;
      if (width <= 0 || width === previousWidth) return;
      previousWidth = width;
      // Freeze line breaks while dragging.
      if (frozen && longest > 0) {
        const available = Math.max(1, width - 1);
        let size = frozen.fontSizeRem * Math.min(1, available / longest);
        // Fallback glyphs can snap to whole-pixel advances, so scaling the
        // original measured width isn't sufficient at a fractional font size.
        for (let pass = 0; pass < 4; pass++) {
          const measured = Math.max(...frozen.lines.map(line => measure(line, size * rootPx)));
          if (measured <= available) break;
          size = Math.max(.01, Math.min(size - .25 / rootPx, size * available / measured));
        }
        setFontSizeRem(size);
        return;
      }
      const next = fitEmptyQuote(text, width, measure, rootPx);
      fitted.current = next;
      setFontSizeRem(next.fontSizeRem);
      setLines(next.wrap ? [text] : next.lines);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, resizing]);

  return <p ref={ref} className="writing-chat-empty-quote" data-resizing={resizing || undefined} style={{ fontSize: `${fontSizeRem}rem` }}>
    {lines.map((line, index) => <Fragment key={index}>{index > 0 ? <br/> : null}{line}</Fragment>)}
  </p>;
}
