import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button, Spinner } from '../components/ui/Button';
import { Notice } from '../components/ui/Field';
import { CodeInput } from '../components/ui/CodeInput';
import { Mark } from '../components/ui/Wordmark';
import { GuillocheBand, GuillocheRosette } from '../components/ui/Guilloche';
import { SampleDataBanner } from '../components/layout/AppShell';
import { cn } from '../components/ui/utils';
import { api } from '../services/api';
import { navigate } from '../router';
import { Parcel } from '../types';
import { AlertCircle, ArrowRight, Delete, Unlock, X } from 'lucide-react';
import { SmartLockerGrid } from '../components/SmartLockerGrid';

const KIOSK_CAMPUSES = [
  { id: 'CAMPUS-BANDRA', name: 'Fr. CRCE Bandra', station: 'Main security gate' },
  { id: 'CAMPUS-VASHI', name: 'Fr. CRIT Vashi', station: 'Tech hub reception' },
  { id: 'CAMPUS-NERUL', name: 'Agnel Nerul', station: 'Library drop station' },
];

const IDLE_RESET_MS = 60_000;
const SUCCESS_RESET_S = 20;

const useClock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
};

/** On-screen keypad: a tablet kiosk has no keyboard. */
const Keypad: React.FC<{ onDigit: (d: string) => void; onBack: () => void; onClear: () => void; disabled?: boolean }> = ({
  onDigit,
  onBack,
  onClear,
  disabled,
}) => {
  const key =
    'press h-16 rounded-lg bg-canvas-raised border border-border-muted text-2xl font-semibold text-fg hover:bg-canvas-overlay disabled:opacity-50 select-none';
  return (
    <div className="grid grid-cols-3 gap-2.5" aria-label="Keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button key={d} type="button" className={cn(key, 'font-mono')} onClick={() => onDigit(d)} disabled={disabled}>
          {d}
        </button>
      ))}
      <button type="button" className={cn(key, 'text-base font-medium text-fg-muted')} onClick={onClear} disabled={disabled}>
        Clear
      </button>
      <button type="button" className={cn(key, 'font-mono')} onClick={() => onDigit('0')} disabled={disabled}>
        0
      </button>
      <button type="button" className={cn(key, 'flex items-center justify-center')} onClick={onBack} disabled={disabled} aria-label="Delete last digit">
        <Delete className="h-6 w-6" strokeWidth={1.75} />
      </button>
    </div>
  );
};

export const CollectionKiosk: React.FC = () => {
  const [selectedCampusId, setSelectedCampusId] = useState<string>('CAMPUS-BANDRA');
  const [trackingCode, setTrackingCode] = useState<string>('');
  const [otp, setOtp] = useState<string>('');
  const [activeParcel, setActiveParcel] = useState<Parcel | null>(null);
  const [loadingSearch, setLoadingSearch] = useState<boolean>(false);
  const [verifying, setVerifying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [verifiedParcel, setVerifiedParcel] = useState<Parcel | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [pendingList, setPendingList] = useState<Parcel[]>([]);
  const [loadingPending, setLoadingPending] = useState<boolean>(true);
  const [resetIn, setResetIn] = useState<number>(SUCCESS_RESET_S);
  const idleTimer = useRef<number | undefined>(undefined);
  const now = useClock();

  const currentCampus = KIOSK_CAMPUSES.find((c) => c.id === selectedCampusId) || KIOSK_CAMPUSES[0];

  useEffect(() => {
    loadPending();
    const urlParams = new URLSearchParams(window.location.search);
    const codeParam = urlParams.get('code');
    const otpParam = urlParams.get('otp');
    if (codeParam) {
      setTrackingCode(codeParam);
      if (otpParam) setOtp(otpParam);
      lookupParcel(codeParam);
    }
  }, [selectedCampusId]);

  const loadPending = async () => {
    try {
      setLoadingPending(true);
      const res = await api.getKioskPending(selectedCampusId);
      setPendingList(res.pendingParcels);
    } catch (err) {
      console.error('Error fetching pending parcels:', err);
    } finally {
      setLoadingPending(false);
    }
  };

  const lookupParcel = async (codeToSearch: string) => {
    if (!codeToSearch.trim()) return;
    try {
      setLoadingSearch(true);
      setError(null);
      const res = await api.lookupParcel(codeToSearch.trim());
      setActiveParcel(res.parcel);
    } catch (err: any) {
      setError(err.message || 'Tracking code not found');
      setActiveParcel(null);
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!trackingCode || otp.length !== 6) return;
    try {
      setVerifying(true);
      setError(null);
      const res = await api.verifyOtp({ trackingCode, otp });
      setVerifiedParcel(res.parcel);
      setActiveParcel(null);
      setOtp('');
      setResetIn(SUCCESS_RESET_S);
      loadPending();
    } catch (err: any) {
      setError(err.message || 'That code did not match. Check your message and try again.');
      setOtp('');
      if (err.attemptsRemaining !== undefined) setAttemptsRemaining(err.attemptsRemaining);
    } finally {
      setVerifying(false);
    }
  };

  const handleReset = useCallback(() => {
    setVerifiedParcel(null);
    setActiveParcel(null);
    setTrackingCode('');
    setOtp('');
    setError(null);
    setAttemptsRemaining(null);
    if (window.location.search) window.history.replaceState({}, '', '/kiosk');
  }, []);

  // Walk-away safety: clear a half-finished pickup after a minute without input
  useEffect(() => {
    window.clearTimeout(idleTimer.current);
    if (activeParcel && !verifiedParcel) {
      idleTimer.current = window.setTimeout(handleReset, IDLE_RESET_MS);
    }
    return () => window.clearTimeout(idleTimer.current);
  }, [activeParcel, verifiedParcel, otp, handleReset]);

  // After a pickup, return to the start screen on its own
  useEffect(() => {
    if (!verifiedParcel) return;
    const t = window.setInterval(() => {
      setResetIn((s) => {
        if (s <= 1) {
          window.clearInterval(t);
          handleReset();
          return SUCCESS_RESET_S;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [verifiedParcel, handleReset]);

  const lockerFor = (p: Parcel) => p.locker_number || 'L-01';

  return (
    <div className="min-h-screen flex flex-col bg-canvas-base">
      <SampleDataBanner />
      {/* Station banner */}
      <header className="bg-canvas-shell border-b border-border-shell">
        <div className="px-4 sm:px-8 h-[4.5rem] flex items-center gap-4">
          <button onClick={() => navigate('/')} className="flex items-center gap-3 min-w-0 rounded" aria-label="DropSecure home">
            <Mark className="h-8 w-8 text-accent shrink-0" />
            <span className="min-w-0 text-left">
              <span className="block text-base font-bold text-fg leading-tight">DropSecure kiosk</span>
              <span className="block text-sm text-fg-muted leading-tight truncate">
                {currentCampus.name} · {currentCampus.station}
              </span>
            </span>
          </button>
          <div className="ml-auto flex items-center gap-5">
            <span className="hidden sm:block text-right leading-tight">
              <span className="block font-mono text-xl font-semibold text-fg tabular-nums">
                {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
              </span>
              <span className="block text-xs text-fg-muted">
                {now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
              </span>
            </span>
            <label className="sr-only" htmlFor="kiosk-station">
              Station
            </label>
            <select
              id="kiosk-station"
              value={selectedCampusId}
              onChange={(e) => {
                setSelectedCampusId(e.target.value);
                handleReset();
              }}
              className="h-10 pl-3 pr-9 rounded-md bg-canvas-shell-raised border border-border-shell text-sm text-fg-muted focus:outline-none focus:border-accent"
              title="Staff setting: which station this tablet is"
            >
              {KIOSK_CAMPUSES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="flex-1 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
        {/* Task area */}
        <section className="relative px-4 sm:px-8 py-8 lg:py-10 overflow-hidden" aria-label="Pickup">
          {verifiedParcel ? (
            <div className="slip-print max-w-xl mx-auto lg:mx-0">
              <p className="inline-flex items-center gap-2 text-lg font-medium text-status-success">
                <Unlock className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                Door unlatched
              </p>
              <h1 className="mt-3 text-4xl sm:text-5xl font-semibold tracking-[-0.025em] text-fg">
                <span className="font-mono text-status-success">{lockerFor(verifiedParcel)}</span> is open.
              </h1>
              <p className="mt-3 text-lg text-fg-muted max-w-[40ch]">
                Take your {verifiedParcel.carrier || ''} parcel and close the door. The pickup is recorded for{' '}
                {verifiedParcel.recipient_name || 'you'}.
              </p>
              <div className="mt-8 rounded-xl border border-status-success/40 bg-status-success-tint p-5 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-fg-subtle">Tracking code</p>
                  <p className="font-mono text-lg text-fg">{verifiedParcel.tracking_code}</p>
                </div>
                <div>
                  <p className="text-xs text-fg-subtle">Collected at</p>
                  <p className="font-mono text-lg text-fg tabular-nums">
                    {new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                  </p>
                </div>
              </div>
              <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
                <Button size="xl" onClick={handleReset} className="sm:w-64">
                  Done
                </Button>
                <div className="flex-1 max-w-xs">
                  <div className="h-1 rounded-full bg-canvas-overlay overflow-hidden">
                    <div
                      className="h-full bg-status-success origin-left transition-transform duration-1000 ease-linear"
                      style={{ transform: `scaleX(${resetIn / SUCCESS_RESET_S})` }}
                    />
                  </div>
                  <p className="mt-1.5 text-sm text-fg-subtle tabular-nums">Next person in {resetIn}s</p>
                </div>
              </div>
            </div>
          ) : activeParcel ? (
            <form onSubmit={handleVerifyOtp} className="max-w-xl mx-auto lg:mx-0">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-fg-muted">
                    Parcel <span className="font-mono text-fg">{activeParcel.tracking_code}</span> for{' '}
                    <span className="text-fg font-medium">{activeParcel.recipient_name}</span>
                  </p>
                  <h1 className="mt-1 text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-fg">Enter your pickup code</h1>
                </div>
                <Button type="button" variant="ghost" onClick={handleReset} className="shrink-0">
                  <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  Cancel
                </Button>
              </div>
              <p className="mt-2 text-base text-fg-muted">6 digits from your email or SMS, or the code under your QR.</p>

              <div className="relative mt-6">
                <GuillocheBand className="absolute -inset-x-8 top-1/2 -translate-y-1/2 h-28 w-[calc(100%+4rem)] text-accent/[0.12]" seed={2.1} />
                <div className="relative">
                  <CodeInput id="kiosk-otp" value={otp} onChange={setOtp} autoFocus invalid={Boolean(error)} nativeKeyboard={false} size="lg" />
                </div>
              </div>

              {error && (
                <Notice
                  tone="danger"
                  className="mt-4 text-base"
                  icon={<AlertCircle className="h-5 w-5" strokeWidth={2} />}
                  action={attemptsRemaining !== null ? <span className="font-mono tabular-nums">{attemptsRemaining} left</span> : undefined}
                >
                  {error}
                </Notice>
              )}

              <div className="mt-6 grid sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] gap-6 items-end">
                <Keypad
                  onDigit={(d) => setOtp((v) => (v.length < 6 ? v + d : v))}
                  onBack={() => setOtp((v) => v.slice(0, -1))}
                  onClear={() => setOtp('')}
                  disabled={verifying}
                />
                <div>
                  <p className="text-sm text-fg-subtle mb-2">5 wrong tries lock this parcel.</p>
                  <Button type="submit" size="xl" disabled={verifying || otp.length !== 6} className="w-full h-[8.5rem] flex-col gap-1">
                    {verifying ? (
                      <>
                        <Spinner /> <span className="text-base">Checking</span>
                      </>
                    ) : (
                      <>
                        <span className="text-sm font-medium opacity-80">Open door</span>
                        <span className="font-mono text-3xl">{lockerFor(activeParcel)}</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="max-w-xl mx-auto lg:mx-0">
              <GuillocheRosette className="pointer-events-none absolute -left-40 -top-40 h-[34rem] w-[34rem] text-accent/[0.07]" loops={40} />
              <div className="relative">
                <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.025em] text-fg">Collect your parcel</h1>
                <p className="mt-3 text-lg text-fg-muted max-w-[42ch]">
                  Type the tracking code from your message, or tap your locker on the right.
                </p>
                <form
                  className="mt-8"
                  onSubmit={(e) => {
                    e.preventDefault();
                    lookupParcel(trackingCode);
                  }}
                >
                  <label htmlFor="kiosk-tracking" className="block text-sm font-medium text-fg mb-2">
                    Tracking code
                  </label>
                  <div className="flex gap-3">
                    <input
                      id="kiosk-tracking"
                      type="text"
                      placeholder="DS-0000-X"
                      autoCapitalize="characters"
                      autoComplete="off"
                      spellCheck={false}
                      value={trackingCode}
                      onChange={(e) => setTrackingCode(e.target.value.toUpperCase())}
                      className="flex-1 min-w-0 h-16 px-5 rounded-lg bg-canvas-base border border-border-muted font-mono text-2xl tracking-[0.06em] text-fg placeholder:text-fg-subtle focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                    />
                    <Button type="submit" size="xl" disabled={loadingSearch || !trackingCode.trim()} className="h-16 px-7">
                      {loadingSearch ? <Spinner /> : (
                        <>
                          Find
                          <ArrowRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  </div>
                </form>

                {error && (
                  <Notice tone="danger" className="mt-4 text-base" icon={<AlertCircle className="h-5 w-5" strokeWidth={2} />}>
                    {error}
                  </Notice>
                )}

                <ol className="mt-12 grid sm:grid-cols-3 gap-5 border-t border-border pt-6">
                  {[
                    ['Find your parcel', 'Tracking code or your locker number'],
                    ['Enter the code', '6 digits sent to you, or your QR code'],
                    ['Door opens', 'Take the parcel, close the door'],
                  ].map(([t, b], i) => (
                    <li key={t}>
                      <span className="font-mono text-sm text-accent tabular-nums">{i + 1}</span>
                      <p className="mt-1 text-base font-medium text-fg">{t}</p>
                      <p className="text-sm text-fg-muted">{b}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </section>

        {/* Locker bank */}
        <section aria-label="Locker bank" className="px-4 sm:px-8 py-8 lg:py-10 border-t lg:border-t-0 lg:border-l border-border bg-canvas-surface/40">
          {loadingPending && pendingList.length === 0 ? (
            <div className="h-[24rem] rounded-lg skeleton-loading" />
          ) : (
            <SmartLockerGrid
              activeLocker={verifiedParcel ? lockerFor(verifiedParcel) : activeParcel?.locker_number}
              isUnlocked={Boolean(verifiedParcel)}
              parcels={pendingList}
              campusName={currentCampus.name}
              stationName={pendingList.length ? `${pendingList.length} waiting here` : 'Nothing waiting here'}
              size="lg"
              onSelectLocker={(num) => {
                const matched = pendingList.find((p) => p.locker_number === num);
                if (matched) {
                  setVerifiedParcel(null);
                  setTrackingCode(matched.tracking_code);
                  setOtp('');
                  lookupParcel(matched.tracking_code);
                }
              }}
            />
          )}
        </section>
      </main>
    </div>
  );
};
