import React from 'react';
import { cn } from './utils';

/** DropSecure mark: a locker door with a keyhole. */
export const Mark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-6 w-6', className)}>
    <rect x="2.75" y="2.75" width="18.5" height="18.5" rx="4" fill="none" stroke="currentColor" strokeWidth="1.75" />
    <circle cx="12" cy="10.6" r="2.4" fill="currentColor" />
    <path d="M10.8 12.3h2.4l.8 4.2h-4z" fill="currentColor" />
  </svg>
);

export const Wordmark: React.FC<{ className?: string; subtitle?: string }> = ({ className, subtitle }) => (
  <span className={cn('inline-flex items-center gap-2.5', className)}>
    <Mark className="text-accent" />
    <span className="text-[0.9375rem] font-bold tracking-[-0.01em] text-fg">DropSecure</span>
    {subtitle && (
      <>
        <span className="h-4 w-px bg-border-muted" aria-hidden="true" />
        <span className="text-sm text-fg-muted font-medium">{subtitle}</span>
      </>
    )}
  </span>
);
