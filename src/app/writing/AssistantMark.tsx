import type { CSSProperties } from 'react';

const STEM = 'M8.21 21.29L8.39 20.71L8.58 20.11L8.79 19.5L9.02 18.87L9.27 18.23L9.54 17.58L9.82 16.91L10.13 16.23L10.46 15.54L10.81 14.83L11.19 14.12L11.6 13.39L12.02 12.65L12.48 11.9L12.96 11.14L13.47 10.37L14 9.58L14.55 8.77L15.13 7.95L15.75 7.13L16.41 6.3L17.1 5.46L17.82 4.61L18.58 3.75L19.38 2.89L20.2 2L20.2 2L19.31 2.81L18.46 3.63L17.64 4.45L16.87 5.25L16.12 6.05L15.4 6.84L14.71 7.62L14.06 8.39L13.42 9.15L12.82 9.9L12.26 10.66L11.73 11.41L11.23 12.15L10.75 12.88L10.29 13.59L9.86 14.3L9.44 14.99L9.05 15.68L8.68 16.35L8.33 17.01L8 17.66L7.69 18.29L7.39 18.92L7.11 19.53L6.84 20.13L6.59 20.71Z';

// Each part scales around its attachment in the shared 24-unit view box.
const parts = [
  { x: 8.21, y: 21.29, d: STEM },
  { x: 8.6, y: 18, d: 'M8.62 17.98Q13.78 18.93 14.37 17.38Q9.4 16.96 8.62 17.98ZM8.62 17.98Q4.48 14.75 5.24 13.29Q8.85 16.72 8.62 17.98Z' },
  { x: 10.3, y: 14.7, d: 'M10.29 14.65Q14.53 15.81 15.14 14.56Q11.03 13.86 10.29 14.65ZM10.29 14.65Q7.07 11.66 7.8 10.48Q10.56 13.6 10.29 14.65Z' },
  { x: 12.4, y: 11.2, d: 'M12.39 11.24Q15.55 12.4 16.08 11.48Q12.98 10.67 12.39 11.24ZM12.39 11.24Q10.11 8.74 10.77 7.91Q12.69 10.47 12.39 11.24Z' },
  { x: 14.7, y: 8, d: 'M14.75 8.01Q16.82 8.98 17.15 8.36Q15.1 7.62 14.75 8.01ZM14.75 8.01Q13.32 6.21 13.86 5.75Q15.05 7.58 14.75 8.01Z' },
];

export function AssistantMark({ animated = false, thinking = false }: { animated?: boolean; thinking?: boolean }) {
  // Animate the layers, leaving the geometry of the paths unchanged.
  return <span className="writing-assistant-mark"
    data-animated={animated || undefined} data-thinking={thinking || undefined} aria-hidden="true">
    {parts.map(({ x, y, d }, index) => <svg key={x} viewBox="0 0 24 24" fill="currentColor" data-part={index}
      style={{ '--part': index, transformOrigin: `${x / 24 * 100}% ${y / 24 * 100}%` } as CSSProperties}>
      <path d={d}/>
    </svg>)}
  </span>;
}
