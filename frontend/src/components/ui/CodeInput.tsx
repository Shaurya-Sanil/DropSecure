import React, { useRef, useState } from 'react';
import { cn } from './utils';

/** Six-cell numeric code entry. One real input underneath, so paste and autofill work. */
export const CodeInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  length?: number;
  autoFocus?: boolean;
  invalid?: boolean;
  id?: string;
  /** Kiosks draw their own keypad, so the device keyboard stays closed. */
  nativeKeyboard?: boolean;
  size?: 'md' | 'lg';
  'aria-describedby'?: string;
}> = ({ value, onChange, length = 6, autoFocus, invalid, id, nativeKeyboard = true, size = 'md', ...rest }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const chars = value.split('');
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode={nativeKeyboard ? 'numeric' : 'none'}
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        value={value}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-text"
        aria-invalid={invalid || undefined}
        {...rest}
      />
      <div className="grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }} aria-hidden="true">
        {Array.from({ length }, (_, i) => {
          const isActive = focused && i === activeIndex && value.length < length;
          return (
            <div
              key={i}
              className={cn(
                size === 'lg' ? 'h-20 rounded-lg border bg-canvas-base flex items-center justify-center font-mono text-4xl font-semibold text-fg tabular-nums transition-[border-color,box-shadow] duration-150' : 'h-16 sm:h-[4.5rem] rounded-md border bg-canvas-base flex items-center justify-center font-mono text-3xl font-semibold text-fg tabular-nums transition-[border-color,box-shadow] duration-150',
                invalid
                  ? 'border-status-danger/70'
                  : isActive
                  ? 'border-accent ring-2 ring-accent/25'
                  : chars[i]
                  ? 'border-border-strong'
                  : 'border-border-muted'
              )}
            >
              {chars[i] || (isActive ? <span className="h-8 w-px bg-accent animate-pulse" /> : '')}
            </div>
          );
        })}
      </div>
    </div>
  );
};
