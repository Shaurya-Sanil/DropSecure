import React, { useState, useEffect } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { Button, Spinner } from '../components/ui/Button';
import { Input, Label, Notice } from '../components/ui/Field';
import { CodeInput } from '../components/ui/CodeInput';
import { Slip, Datum } from '../components/ui/Slip';
import { GuillocheBand } from '../components/ui/Guilloche';
import { cn } from '../components/ui/utils';
import { api } from '../services/api';
import { Parcel } from '../types';
import { AlertCircle, ArrowRight, Unlock, X } from 'lucide-react';
import { SmartLockerGrid } from '../components/SmartLockerGrid';

const KIOSK_CAMPUSES = [
  { id: 'CAMPUS-BANDRA', name: 'Fr. CRCE Bandra', short: 'Bandra', station: 'Main security gate' },
  { id: 'CAMPUS-VASHI', name: 'Fr. CRIT Vashi', short: 'Vashi', station: 'Tech hub reception' },
  { id: 'CAMPUS-NERUL', name: 'Agnel Nerul', short: 'Nerul', station: 'Library drop station' },
];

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

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingCode || otp.length !== 6) return;

    try {
      setVerifying(true);
      setError(null);
      const res = await api.verifyOtp({ trackingCode, otp });
      setVerifiedParcel(res.parcel);
      setActiveParcel(null);
      setOtp('');
      loadPending();
    } catch (err: any) {
      setError(err.message || 'OTP verification failed');
      if (err.attemptsRemaining !== undefined) setAttemptsRemaining(err.attemptsRemaining);
    } finally {
      setVerifying(false);
    }
  };

  const handleReset = () => {
    setVerifiedParcel(null);
    setActiveParcel(null);
    setTrackingCode('');
    setOtp('');
    setError(null);
    setAttemptsRemaining(null);
  };

  const stationSwitcher = (
    <div role="radiogroup" aria-label="Kiosk station" className="grid grid-cols-3 sm:inline-flex rounded-md bg-canvas-surface border border-border p-1 gap-1">
      {KIOSK_CAMPUSES.map((c) => {
        const active = selectedCampusId === c.id;
        return (
          <button
            key={c.id}
            role="radio"
            aria-checked={active}
            onClick={() => {
              setSelectedCampusId(c.id);
              handleReset();
            }}
            className={cn(
              'press h-9 px-3 rounded text-sm font-medium',
              active ? 'bg-canvas-overlay text-fg' : 'text-fg-muted hover:text-fg'
            )}
          >
            <span className="sm:hidden">{c.short}</span>
            <span className="hidden sm:inline">{c.name}</span>
          </button>
        );
      })}
    </div>
  );

  const lockerFor = (p: Parcel) => p.locker_number || 'L-01';

  return (
    <AppShell
      portalName="Collection kiosk"
      portalDescription={`${currentCampus.name} · ${currentCampus.station}. Enter your tracking code, then the 6-digit pickup code from your message.`}
      primaryAction={stationSwitcher}
      width="wide"
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] gap-8 lg:gap-10 items-start">
        <section aria-label="Pickup">
          {verifiedParcel ? (
            <div className="slip-print">
              <Slip
                className="border-status-success/50"
                stub={
                  <div>
                    <p className="text-xs text-fg-subtle">Open now</p>
                    <p className="mt-1 font-mono text-4xl font-semibold text-status-success tabular-nums">
                      {lockerFor(verifiedParcel)}
                    </p>
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-status-success">
                      <Unlock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      Door unlatched
                    </p>
                  </div>
                }
              >
                <h2 className="text-xl font-semibold text-fg">Take your parcel and close the door.</h2>
                <p className="text-sm text-fg-muted mt-1">The pickup is recorded against your name. This code can't be used again.</p>
                <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3">
                  <Datum label="Tracking code" mono>
                    {verifiedParcel.tracking_code}
                  </Datum>
                  <Datum label="Collected by">{verifiedParcel.recipient_name || 'Recipient'}</Datum>
                  <Datum label="Carrier">{verifiedParcel.carrier || 'Courier'}</Datum>
                  <Datum label="Compartment">
                    {lockerFor(verifiedParcel)} · {(verifiedParcel.locker_size || 'Small').toLowerCase()} (simulated)
                  </Datum>
                </dl>
                <Button onClick={handleReset} size="lg" className="mt-6 w-full sm:w-auto">
                  Done, next pickup
                </Button>
              </Slip>
            </div>
          ) : (
            <div className="rounded-lg bg-canvas-surface border border-border">
              <div className="p-5 sm:p-6">
                <Label htmlFor="kiosk-tracking" hint="Printed on your message">
                  Tracking code
                </Label>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    lookupParcel(trackingCode);
                  }}
                >
                  <Input
                    id="kiosk-tracking"
                    type="text"
                    placeholder="DS-0000-X"
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    value={trackingCode}
                    onChange={(e) => {
                      setTrackingCode(e.target.value.toUpperCase());
                      if (activeParcel) setActiveParcel(null);
                    }}
                    className="h-14 text-xl font-mono tracking-[0.06em] uppercase"
                  />
                  <Button
                    type="submit"
                    variant={activeParcel ? 'secondary' : 'primary'}
                    size="lg"
                    disabled={loadingSearch || !trackingCode.trim()}
                    className="h-14 px-6"
                  >
                    {loadingSearch ? <Spinner /> : 'Find'}
                  </Button>
                </form>

                {error && (
                  <Notice
                    tone="danger"
                    className="mt-4"
                    icon={<AlertCircle className="h-4 w-4" strokeWidth={2} />}
                    action={
                      attemptsRemaining !== null ? (
                        <span className="font-mono tabular-nums text-sm">{attemptsRemaining} left</span>
                      ) : undefined
                    }
                  >
                    {error}
                  </Notice>
                )}
              </div>

              {activeParcel ? (
                <form onSubmit={handleVerifyOtp} className="relative border-t border-dashed border-border-strong p-5 sm:p-6 overflow-hidden">
                  <GuillocheBand className="absolute inset-x-0 top-[6.25rem] h-20 w-full text-accent/[0.12]" seed={1.3} />
                  <div className="relative">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                      <p className="text-sm text-fg-muted">
                        For <span className="text-fg font-medium">{activeParcel.recipient_name}</span> in{' '}
                        <span className="font-mono text-fg">{lockerFor(activeParcel)}</span>
                      </p>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="inline-flex items-center gap-1 text-sm text-fg-subtle hover:text-fg"
                      >
                        <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        Not mine
                      </button>
                    </div>
                    <Label htmlFor="kiosk-otp" hint="5 tries before it locks">
                      Pickup code
                    </Label>
                    <CodeInput id="kiosk-otp" value={otp} onChange={setOtp} autoFocus invalid={Boolean(error)} />
                    <Button
                      type="submit"
                      size="xl"
                      disabled={verifying || otp.length !== 6}
                      className="mt-5 w-full"
                    >
                      {verifying ? (
                        <>
                          <Spinner /> Checking code
                        </>
                      ) : (
                        <>
                          Open {lockerFor(activeParcel)}
                          <ArrowRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="border-t border-dashed border-border-strong p-5 sm:p-6">
                  <div aria-hidden="true" className="opacity-40 pointer-events-none select-none">
                    <p className="text-sm font-medium text-fg mb-1.5">Pickup code</p>
                    <div className="grid grid-cols-6 gap-2 sm:gap-3">
                      {Array.from({ length: 6 }, (_, i) => (
                        <div key={i} className="h-16 sm:h-[4.5rem] rounded-md border border-border-muted bg-canvas-base" />
                      ))}
                    </div>
                  </div>
                  <p className="mt-4 text-sm text-fg-muted">
                    {loadingPending
                      ? 'Checking compartments…'
                      : pendingList.length
                      ? `Find your parcel first. ${pendingList.length} ${pendingList.length === 1 ? 'is' : 'are'} waiting at this station; you can also tap your locker.`
                      : 'No parcels are waiting at this station.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        <section aria-label="Locker bank">
          {loadingPending && pendingList.length === 0 ? (
            <div className="h-[22rem] rounded-lg skeleton-loading" />
          ) : (
            <SmartLockerGrid
              activeLocker={verifiedParcel ? lockerFor(verifiedParcel) : activeParcel?.locker_number}
              isUnlocked={Boolean(verifiedParcel)}
              parcels={pendingList}
              campusName={currentCampus.name}
              stationName={`${currentCampus.station} · 12 compartments`}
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
      </div>
    </AppShell>
  );
};
