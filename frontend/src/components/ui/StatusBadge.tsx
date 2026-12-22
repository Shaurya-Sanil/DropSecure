import React from 'react';
import { cn } from './utils';
import { CONFIG } from './utils';

export interface StatusBadgeProps {
  status: 'PENDING' | 'COLLECTED' | 'EXPIRED' | 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'MAINTENANCE';
  label?: string;
  className?: string;
}

const STYLES: Record<string, { dot: string; text: string; label: string }> = {
  PENDING: { dot: 'bg-status-info', text: 'text-status-info', label: 'Awaiting pickup' },
  COLLECTED: { dot: 'bg-status-success', text: 'text-status-success', label: 'Collected' },
  EXPIRED: {
    dot: 'bg-status-danger',
    text: 'text-status-danger',
    label: `Expired after ${CONFIG.EXPIRY_WINDOW_HOURS}h`,
  },
  ONLINE: { dot: 'bg-status-success', text: 'text-status-success', label: 'Operational' },
  OFFLINE: { dot: 'bg-status-danger', text: 'text-status-danger', label: 'Offline' },
  DEGRADED: { dot: 'bg-status-warning', text: 'text-status-warning', label: 'Degraded' },
  MAINTENANCE: { dot: 'bg-status-warning', text: 'text-status-warning', label: 'Maintenance' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, className }) => {
  const style = STYLES[status] || { dot: 'bg-fg-subtle', text: 'text-fg-muted', label: status };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 h-6 px-2 rounded-sm text-xs font-medium bg-canvas-raised whitespace-nowrap',
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', style.dot)} aria-hidden="true" />
      <span className={style.text}>{label || style.label}</span>
    </span>
  );
};
