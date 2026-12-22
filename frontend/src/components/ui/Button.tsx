import React from 'react';
import { cn } from './utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', disabled, ...props }, ref) => {
    const base =
      'press inline-flex items-center justify-center gap-2 font-semibold rounded select-none whitespace-nowrap disabled:cursor-not-allowed';

    const variants = {
      primary:
        'bg-accent text-accent-fg hover:bg-accent-hover disabled:bg-canvas-overlay disabled:text-fg-subtle',
      secondary:
        'bg-canvas-raised text-fg border border-border-muted hover:border-border-strong hover:bg-canvas-overlay disabled:text-fg-subtle disabled:hover:bg-canvas-raised disabled:hover:border-border-muted',
      outline:
        'bg-transparent text-fg border border-border-muted hover:bg-canvas-raised disabled:text-fg-subtle',
      danger:
        'bg-transparent text-status-danger border border-status-danger/50 hover:bg-status-danger-tint disabled:opacity-50',
      ghost:
        'bg-transparent text-fg-muted hover:text-fg hover:bg-canvas-raised disabled:opacity-50',
    };

    const sizes = {
      sm: 'text-xs px-3 h-8',
      md: 'text-sm px-4 h-10',
      lg: 'text-base px-5 h-12',
      xl: 'text-lg px-6 h-14',
    };

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';

/** Small inline spinner used inside buttons while an action runs. */
export const Spinner: React.FC<{ className?: string }> = ({ className }) => (
  <span
    aria-hidden="true"
    className={cn(
      'inline-block h-4 w-4 rounded-full border-2 border-current border-r-transparent animate-spin',
      className
    )}
  />
);
