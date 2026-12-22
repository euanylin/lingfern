import type { ComponentPropsWithRef, CSSProperties } from 'react';
import './range.css';

type Props = Omit<ComponentPropsWithRef<'input'>,'type'|'min'|'max'|'value'|'style'> & {
  min?:number; max:number; value:number;
};

export function RangeInput({ min=0, max, value, className, ...props }:Props) {
  const fraction = max > min ? Math.max(0,Math.min(1,(value-min)/(max-min))) : 0;
  return <input {...props} type="range" min={min} max={max} value={value}
    className={className ? 'control-range '+className : 'control-range'}
    style={{'--range-fraction':fraction} as CSSProperties}/>;
}
