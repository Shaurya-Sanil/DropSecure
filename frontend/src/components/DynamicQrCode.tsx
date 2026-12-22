import React, { useState, useEffect, useMemo } from 'react';
import { Copy, Check, ScanLine } from 'lucide-react';
import { Parcel } from '../types';
import { Dialog } from './ui/Dialog';
import { Button } from './ui/Button';
import { GuillocheRosette } from './ui/Guilloche';

interface DynamicQrCodeProps {
  parcel: Parcel;
  onClose?: () => void;
  onSimulateScan?: (trackingCode: string, token: string) => void;
}

// Time-stepped token (same algorithm the backend checks in verify-otp)
const generateToken = (seed: string) => {
  const epochStep = Math.floor(Date.now() / 30000);
  let hash = 0;
  const combined = `${seed}-${epochStep}-dropsecure-salt`;
  for (let i = 0; i < combined.length; i++) {
    hash = (hash << 5) - hash + combined.charCodeAt(i);
    hash |= 0;
  }
  const positiveHash = Math.abs(hash) % 1000000;
  return String(positiveHash).padStart(6, '0');
};

/** Deterministic module pattern derived from the token, with the three finder squares. */
export const QrPattern: React.FC<{ value: string }> = ({ value }) => {
  const N = 25;
  const cells = useMemo(() => {
    let h = 2166136261;
    for (const ch of value) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const out: Array<[number, number]> = [];
    const inFinder = (x: number, y: number) =>
      (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (inFinder(x, y)) continue;
        h = Math.imul(h ^ (x * 31 + y * 17), 16777619);
        if (((h >>> 0) & 7) < 4) out.push([x, y]);
      }
    }
    return out;
  }, [value]);

  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} fill="#111916" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#F4F1EA" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#111916" />
    </g>
  );

  return (
    <svg viewBox={`-2 -2 ${N + 4} ${N + 4}`} className="w-full h-full" shapeRendering="crispEdges" role="img" aria-label="Pickup QR code (simulated)">
      <rect x={-2} y={-2} width={N + 4} height={N + 4} fill="#F4F1EA" />
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} fill="#111916" />
      ))}
      {finder(0, 0)}
      {finder(N - 7, 0)}
      {finder(0, N - 7)}
    </svg>
  );
};

/** The 30-second rotating pickup token for a parcel, with seconds left in its window. */
export function useRotatingToken(trackingCode: string) {
  const [secondsRemaining, setSecondsRemaining] = useState<number>(30);
  const [totpToken, setTotpToken] = useState<string>('');
  useEffect(() => {
    setTotpToken(generateToken(trackingCode));
    const tick = () => {
      const remaining = Math.max(1, Math.ceil((30000 - (Date.now() % 30000)) / 1000));
      setSecondsRemaining(remaining);
      if (remaining === 30 || remaining === 1) setTotpToken(generateToken(trackingCode));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [trackingCode]);
  return { totpToken, secondsRemaining };
}

export const DynamicQrCode: React.FC<DynamicQrCodeProps> = ({ parcel, onClose, onSimulateScan }) => {
  const { totpToken, secondsRemaining } = useRotatingToken(parcel.tracking_code);
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(totpToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const ending = secondsRemaining <= 5;

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose?.()}
      title="Pickup QR"
      description={`${parcel.tracking_code} · locker ${parcel.locker_number || 'L-01'}`}
      className="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {onSimulateScan && (
            <Button onClick={() => onSimulateScan(parcel.tracking_code, totpToken)}>
              <ScanLine className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Simulate kiosk scan
            </Button>
          )}
        </>
      }
    >
      <div className="relative mx-auto w-full max-w-[17rem] aspect-square">
        <GuillocheRosette className="absolute -inset-6 w-[calc(100%+3rem)] h-[calc(100%+3rem)] text-accent/20" loops={36} />
        <div className="relative h-full w-full rounded-lg bg-[#F4F1EA] p-3">
          <QrPattern value={`${parcel.tracking_code}:${totpToken}`} />
        </div>
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs text-fg-subtle">Or type this code at the kiosk</p>
          <p className="font-mono text-3xl font-semibold tracking-[0.16em] text-fg tabular-nums mt-1" aria-live="polite">
            {totpToken}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={handleCopy} aria-label="Copy code">
          {copied ? <Check className="h-4 w-4 text-status-success" strokeWidth={2.25} /> : <Copy className="h-4 w-4" strokeWidth={1.75} />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>

      <div className="mt-4">
        <div className="h-1 rounded-full bg-canvas-overlay overflow-hidden">
          <div
            className={`h-full rounded-full origin-left transition-transform duration-1000 ease-linear ${ending ? 'bg-status-warning' : 'bg-accent'}`}
            style={{ transform: `scaleX(${secondsRemaining / 30})` }}
          />
        </div>
        <p className="mt-2 text-xs text-fg-subtle tabular-nums">
          New code in {secondsRemaining}s. Each code works once, within its 30-second window.
        </p>
      </div>
    </Dialog>
  );
};
