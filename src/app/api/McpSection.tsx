import type { ReactNode } from 'react';
import { AnimatedDetails } from '../AnimatedDetails';

export type McpLayout = 'rail' | 'dialog';

export function McpSection({ layout, className, title, status, children, open, onExpandedChange }: {
  layout?: McpLayout; className: string; title: string; status: ReactNode; children: ReactNode;
  open?: boolean; onExpandedChange: (expanded: boolean) => void;
}) {
  if (layout === 'rail') return <section className={className}>
    <div className="mcp-section-heading"><h3>{title}</h3>{status}</div>
    {children}
  </section>;
  return <AnimatedDetails className={className+' api-disclosure'} open={open}
    resizeDialog={layout === 'dialog'} onExpandedChange={onExpandedChange}>
    <summary><span>{title}</span>{status}</summary>
    {children}
  </AnimatedDetails>;
}
