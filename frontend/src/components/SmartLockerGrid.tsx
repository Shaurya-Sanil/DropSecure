import React, { useState, useEffect } from 'react';
import { Lock } from 'lucide-react';
import { Parcel } from '../types';
import { cn } from './ui/utils';

interface SmartLockerGridProps {
  activeLocker?: string;
  isUnlocked?: boolean;
  parcels?: Parcel[];
  campusName?: string;
  stationName?: string;
  onSelectLocker?: (lockerNum: string) => void;
  /** Kiosk tablets get taller doors for touch. */
  size?: 'md' | 'lg';
}

const normalise = (value: string | undefined, num: number, id: string) => {
  const v = (value || '').trim().toUpperCase();
  return (
    v === id ||
    v === `L-${num}` ||
    v === `L-0${num}` ||
    v === `LOCKER ${num}` ||
    v === `LOCKER 0${num}` ||
    v === String(num) ||
    v === `L${num}`
  );
};

export const SmartLockerGrid: React.FC<SmartLockerGridProps> = ({
  activeLocker,
  isUnlocked = false,
  parcels = [],
  stationName = 'Station #1',
  onSelectLocker,
  size = 'md',
}) => {
  const [demoOpenLocker, setDemoOpenLocker] = useState<string | null>(null);

  // Short mechanical click when a door unlatches
  const playSolenoidSound = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(650, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.07);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // Autoplay policy may block audio
    }
  };

  useEffect(() => {
    if (isUnlocked && activeLocker) playSolenoidSound();
  }, [isUnlocked, activeLocker]);

  const lockerBay = Array.from({ length: 12 }, (_, i) => {
    const num = i + 1;
    const id = `L-${num < 10 ? '0' + num : num}`;
    const size: 'Small' | 'Medium' | 'Large' = num <= 4 ? 'Small' : num <= 8 ? 'Medium' : 'Large';
    const parcel = parcels.find((p) => (!p.status || p.status === 'PENDING') && normalise(p.locker_number, num, id));
    const isActive = normalise(activeLocker, num, id);
    const open = (isActive && isUnlocked) || demoOpenLocker === id;
    const occupied = Boolean(parcel);
    return { id, num, size, parcel, occupied, open, locked: occupied && !open, selected: isActive && !open };
  });

  const lockedCount = lockerBay.filter((l) => l.locked).length;
  const openCount = lockerBay.filter((l) => l.open).length;
  const emptyCount = lockerBay.filter((l) => !l.occupied && !l.open).length;

  const handleClick = (locker: (typeof lockerBay)[number]) => {
    if (onSelectLocker) {
      // On the kiosk, tapping a door only selects its parcel. The door opens after the code.
      onSelectLocker(locker.id);
      return;
    }
    if (locker.occupied) {
      setDemoOpenLocker(demoOpenLocker === locker.id ? null : locker.id);
      playSolenoidSound();
    }
  };

  const heights =
    size === 'lg'
      ? { Small: 'h-[5.5rem]', Medium: 'h-[7rem]', Large: 'h-[8.75rem]' }
      : { Small: 'h-[4.75rem]', Medium: 'h-[5.75rem]', Large: 'h-[7rem]' };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3">
        <span className="text-sm text-fg-muted">{stationName}</span>
        <ul className="flex items-center gap-4 text-xs text-fg-muted" aria-label="Compartment summary">
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-status-danger" aria-hidden="true" />
            <span className="tabular-nums">{lockedCount} locked</span>
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-status-success" aria-hidden="true" />
            <span className="tabular-nums">{openCount} open</span>
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full border border-fg-subtle" aria-hidden="true" />
            <span className="tabular-nums">{emptyCount} empty</span>
          </li>
        </ul>
      </div>

      {/* Locker bank: one steel frame, doors sized like the real compartments */}
      <div className="rounded-lg bg-canvas-raised p-1.5">
        <div className="grid grid-cols-4 gap-1.5">
          {lockerBay.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => handleClick(l)}
              disabled={Boolean(onSelectLocker) && !l.occupied}
              aria-pressed={l.selected || undefined}
              aria-label={`${l.id}, ${l.size}, ${l.open ? 'door open' : l.locked ? `locked, holds ${l.parcel?.tracking_code}` : 'empty'}`}
              className={cn(
                'door relative rounded-[3px] border text-left p-2 sm:p-2.5 flex flex-col justify-between min-w-0',
                heights[l.size],
                l.open
                  ? 'bg-status-success-tint border-status-success text-fg'
                  : l.selected
                  ? 'bg-accent-muted border-accent text-fg'
                  : l.locked
                  ? 'bg-canvas-overlay border-border-muted text-fg hover:border-border-strong'
                  : 'bg-canvas-surface border-border text-fg-subtle',
                onSelectLocker && !l.occupied ? 'cursor-default' : 'cursor-pointer'
              )}
            >
              <span className="flex items-center justify-between gap-1">
                <span className="font-mono text-xs sm:text-sm font-semibold text-fg">{l.id}</span>
                {l.open ? (
                  <span className="h-2 w-2 rounded-full bg-status-success" aria-hidden="true" />
                ) : l.locked ? (
                  <span className="h-2 w-2 rounded-full bg-status-danger" aria-hidden="true" />
                ) : null}
              </span>
              <span className="min-w-0">
                {l.open ? (
                  <span className="block text-2xs sm:text-xs font-semibold text-status-success">Door open</span>
                ) : l.locked ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <Lock className="h-3 w-3 shrink-0 text-fg-subtle" strokeWidth={2} aria-hidden="true" />
                    <span className="font-mono text-2xs sm:text-xs text-fg-muted truncate">
                      <span className={size === 'lg' ? 'hidden' : 'hidden sm:inline'}>{l.parcel?.tracking_code}</span>
                      <span className={size === 'lg' ? '' : 'sm:hidden'}>{l.parcel?.tracking_code?.replace(/^DS-/, '')}</span>
                    </span>
                  </span>
                ) : (
                  <span className="block text-2xs sm:text-xs">{l.size}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-3 text-xs text-fg-subtle">
        <span>Simulated hardware. {onSelectLocker ? 'Tap a locked door to find its parcel.' : 'Tap a locked door to test its latch.'}</span>
        {demoOpenLocker && (
          <button
            type="button"
            onClick={() => {
              setDemoOpenLocker(null);
              playSolenoidSound();
            }}
            className="text-fg-muted hover:text-fg underline underline-offset-4"
          >
            Close {demoOpenLocker}
          </button>
        )}
      </div>
    </div>
  );
};
