import React from 'react';
import { cn } from './utils';

export const Label: React.FC<React.LabelHTMLAttributes<HTMLLabelElement> & { hint?: React.ReactNode }> = ({
  className,
  children,
  hint,
  ...props
}) => (
  <div className="flex items-baseline justify-between gap-3 mb-1.5">
    <label className={cn('text-sm font-medium text-fg', className)} {...props}>
      {children}
    </label>
    {hint && <span className="text-xs text-fg-subtle">{hint}</span>}
  </div>
);

const control =
  'w-full bg-canvas-base border border-border-muted rounded text-fg placeholder:text-fg-subtle hover:border-border-strong focus:border-accent focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60 transition-[border-color,box-shadow] duration-150';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(control, 'h-11 px-3 text-sm', className)} {...props} />
  )
);
Input.displayName = 'Input';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn(control, 'h-11 pl-3 pr-9 text-sm cursor-pointer', className)} {...props}>
      {children}
    </select>
  )
);
Select.displayName = 'Select';

/** Inline message: names the problem and, where known, the way out. */
export const Notice: React.FC<{
  tone?: 'danger' | 'warning' | 'success' | 'info' | 'neutral';
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', icon, children, action, className }) => {
  const tones = {
    danger: 'bg-status-danger-tint text-status-danger border-status-danger/30',
    warning: 'bg-status-warning-tint text-status-warning border-status-warning/30',
    success: 'bg-status-success-tint text-status-success border-status-success/30',
    info: 'bg-status-info-tint text-status-info border-status-info/30',
    neutral: 'bg-canvas-raised text-fg border-border',
  };
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 px-3 py-2.5 rounded border text-sm', tones[tone], className)}
    >
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="flex-1 min-w-0">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};
