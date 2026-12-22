import React from 'react';
import { cn } from './utils';

/**
 * A counterfoil: a stub and a body separated by a perforation, with notches
 * cut at both ends of the tear line. Stacks vertically on narrow screens.
 */
export const Slip: React.FC<{
  stub: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  stubClassName?: string;
  tone?: 'default' | 'muted';
}> = ({ stub, children, className, stubClassName, tone = 'default' }) => (
  <div
    className={cn(
      'relative grid grid-cols-1 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] rounded-lg border',
      tone === 'default' ? 'bg-canvas-surface border-border-muted' : 'bg-canvas-base border-border',
      className
    )}
  >
    <div className={cn('relative p-4 sm:p-5', stubClassName)}>{stub}</div>
    <div className="relative p-4 sm:p-5 border-t border-dashed border-border-strong sm:border-t-0 sm:border-l">
      <span
        aria-hidden="true"
        className="hidden sm:block absolute -left-[7px] -top-px h-[7px] w-[14px] rounded-b-full bg-canvas-base border border-t-0 border-border-muted"
      />
      <span
        aria-hidden="true"
        className="hidden sm:block absolute -left-[7px] -bottom-px h-[7px] w-[14px] rounded-t-full bg-canvas-base border border-b-0 border-border-muted"
      />
      {children}
    </div>
  </div>
);

/** Small caption + value pair used inside slips and summaries. */
export const Datum: React.FC<{
  label: string;
  children: React.ReactNode;
  mono?: boolean;
  className?: string;
}> = ({ label, children, mono, className }) => (
  <div className={cn('min-w-0', className)}>
    <dt className="text-xs text-fg-subtle">{label}</dt>
    <dd className={cn('mt-0.5 text-sm text-fg truncate', mono && 'font-mono tabular-nums')}>{children}</dd>
  </div>
);
