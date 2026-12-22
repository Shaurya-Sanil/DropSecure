import React from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from './utils';

export const Dialog: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}> = ({ open, onOpenChange, title, description, children, footer, className }) => (
  <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-black/70" />
      <RadixDialog.Content
        className={cn(
          'dialog-content fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] max-w-lg max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl bg-canvas-surface border border-border-muted shadow-popover focus:outline-none',
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <div className="min-w-0">
            <RadixDialog.Title className="text-lg font-semibold text-fg">{title}</RadixDialog.Title>
            {description ? (
              <RadixDialog.Description className="text-sm text-fg-muted mt-0.5">{description}</RadixDialog.Description>
            ) : (
              <RadixDialog.Description className="sr-only">Details</RadixDialog.Description>
            )}
          </div>
          <RadixDialog.Close
            className="press -mr-1.5 -mt-1 h-9 w-9 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg hover:bg-canvas-raised"
            aria-label="Close"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </RadixDialog.Close>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="px-5 py-4 border-t border-border flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            {footer}
          </div>
        )}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>
);
