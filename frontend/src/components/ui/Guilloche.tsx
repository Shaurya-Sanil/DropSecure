import React, { useMemo } from 'react';
import { cn } from './utils';

/**
 * Security-print line work: interlaced sine strands like the pantograph band
 * on a cheque. Drawn once, scaled with non-scaling strokes so lines stay hairline.
 */
export const GuillocheBand: React.FC<{
  className?: string;
  strands?: number;
  seed?: number;
}> = ({ className, strands = 14, seed = 0 }) => {
  const paths = useMemo(() => {
    const W = 600;
    const H = 100;
    const out: string[] = [];
    for (let k = 0; k < strands; k++) {
      const phase = (k / strands) * Math.PI * 2 + seed;
      let d = '';
      for (let x = 0; x <= W; x += 3) {
        const t = (x / W) * Math.PI * 2;
        const y =
          H / 2 +
          Math.sin(t * 5 + phase) * 30 * Math.cos(t * 1.5 + phase / 2) +
          Math.sin(t * 11 - phase) * 6;
        d += `${x === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
      }
      out.push(d);
    }
    return out;
  }, [strands, seed]);

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 100"
      preserveAspectRatio="none"
      className={cn('pointer-events-none select-none', className)}
    >
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={0.75}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
};

/** A rosette for square fields (behind a code or QR). */
export const GuillocheRosette: React.FC<{ className?: string; loops?: number }> = ({
  className,
  loops = 24,
}) => {
  const d = useMemo(() => {
    // Hypotrochoid: R=50, r=50/loops ratio, d offset
    const R = 46;
    const r = R / loops;
    const dd = r * 14;
    let path = '';
    const steps = 2400;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const x = 50 + (R - r) * Math.cos(t) + dd * Math.cos(((R - r) / r) * t);
      const y = 50 + (R - r) * Math.sin(t) - dd * Math.sin(((R - r) / r) * t);
      path += `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)} `;
    }
    return path;
  }, [loops]);

  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={cn('pointer-events-none select-none', className)}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
    </svg>
  );
};
