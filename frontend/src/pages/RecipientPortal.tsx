import React, { useState, useEffect, useMemo } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Dialog } from '../components/ui/Dialog';
import { Datum } from '../components/ui/Slip';
import { GuillocheBand, GuillocheRosette } from '../components/ui/Guilloche';
import { CONFIG, cn } from '../components/ui/utils';
import { SignInPanel } from '../components/SignInPanel';
import { api, tokenStorage } from '../services/api';
import { Parcel, User } from '../types';
import { QrCode, RefreshCw, ArrowRight, PackageOpen, ChevronRight, Maximize2 } from 'lucide-react';
import { DynamicQrCode, QrPattern, useRotatingToken } from '../components/DynamicQrCode';

interface RecipientPortalProps {
  currentUser: User | null;
  onLoginSuccess?: (user: User) => void;
  onLogout?: () => void;
  onNavigateToKiosk?: (code: string, otpToken?: string) => void;
}

const H = 3600 * 1000;

function timeLeft(parcel: Parcel) {
  const createdAt = new Date(parcel.created_at).getTime();
  const expiry = parcel.otp_expires_at
    ? new Date(parcel.otp_expires_at).getTime()
    : createdAt + CONFIG.EXPIRY_WINDOW_HOURS * H;
  const ms = Math.max(0, expiry - Date.now());
  return { hours: Math.floor(ms / H), mins: Math.floor((ms % H) / 60000), ms, expiry };
}

const fmt = (t: number | string) =>
  new Date(t).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const toneFor = (hours: number) => (hours < 6 ? 'text-status-danger' : hours < 24 ? 'text-status-warning' : 'text-fg');

const Countdown: React.FC<{ parcel: Parcel; large?: boolean }> = ({ parcel, large }) => {
  const left = timeLeft(parcel);
  return (
    <div className={cn('relative inline-flex rounded-md border border-border-muted bg-canvas-base overflow-hidden', large ? 'px-3.5 py-2' : 'px-2.5 py-1')}>
      <GuillocheBand className="absolute inset-0 h-full w-full text-accent/[0.10]" seed={parcel.tracking_code.charCodeAt(3)} />
      <span className={cn('relative font-mono font-semibold tabular-nums', large ? 'text-4xl' : 'text-xl', toneFor(left.hours))}>
        {left.hours}h {String(left.mins).padStart(2, '0')}m
      </span>
    </div>
  );
};

/** What happened to a parcel, from its own record. */
const Timeline: React.FC<{ parcel: Parcel }> = ({ parcel }) => {
  const created = new Date(parcel.created_at).getTime();
  const left = timeLeft(parcel);
  const items: Array<{ title: string; when: string; state: 'done' | 'next' | 'bad' }> = [
    { title: `Dropped off by ${parcel.carrier || 'the courier'} in ${parcel.locker_number || 'L-01'}`, when: fmt(created), state: 'done' },
    { title: 'Pickup code sent by email and SMS', when: fmt(created), state: 'done' },
  ];
  if (parcel.reminder_count > 0)
    items.push({ title: 'Reminder sent', when: parcel.last_reminded_at ? fmt(parcel.last_reminded_at) : `After ${CONFIG.STALE_THRESHOLD_HOURS}h`, state: 'done' });
  if (parcel.status === 'COLLECTED')
    items.push({ title: `Collected${parcel.verified_by_name ? ` at the ${parcel.verified_by_name.toLowerCase()}` : ''}`, when: parcel.collected_at ? fmt(parcel.collected_at) : '', state: 'done' });
  else if (parcel.status === 'EXPIRED') items.push({ title: 'Pickup window closed. Ask the security desk.', when: fmt(left.expiry), state: 'bad' });
  else items.push({ title: 'Pickup window closes', when: fmt(left.expiry), state: 'next' });

  return (
    <ol className="relative">
      {items.map((it, i) => (
        <li key={i} className="relative pl-6 pb-4 last:pb-0">
          {i < items.length - 1 && <span className="absolute left-[5px] top-3 bottom-0 w-px bg-border-muted" aria-hidden="true" />}
          <span
            className={cn(
              'absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full border-2',
              it.state === 'done' ? 'bg-status-success border-status-success' : it.state === 'bad' ? 'bg-status-danger border-status-danger' : 'bg-canvas-base border-accent'
            )}
            aria-hidden="true"
          />
          <p className="text-sm text-fg">{it.title}</p>
          <p className="text-xs text-fg-subtle tabular-nums">{it.when}</p>
        </li>
      ))}
    </ol>
  );
};

/** Desktop detail: the code lives right on the page, no dialog needed. */
const PickupPanel: React.FC<{
  parcel: Parcel;
  onKiosk?: (code: string, token?: string) => void;
  onPhoto: () => void;
}> = ({ parcel, onKiosk, onPhoto }) => {
  const { totpToken, secondsRemaining } = useRotatingToken(parcel.tracking_code);
  const pending = parcel.status === 'PENDING';
  return (
    <div className="rounded-xl border border-border-muted bg-canvas-surface overflow-hidden">
      <button type="button" onClick={onPhoto} className="group relative block w-full aspect-[16/9] bg-canvas-base" aria-label="View drop-off photo">
        <img
          src={parcel.imageUrl || '/demo-package.jpeg'}
          alt={`Drop-off photo for ${parcel.tracking_code}`}
          className="h-full w-full object-cover"
          onError={(e) => ((e.target as HTMLImageElement).src = '/demo-package.jpeg')}
        />
        <span className="absolute right-3 bottom-3 h-8 px-2.5 rounded bg-black/65 text-white text-xs flex items-center gap-1.5">
          <Maximize2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          Drop-off photo
        </span>
      </button>

      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-lg font-semibold text-fg">{parcel.tracking_code}</p>
            <p className="text-sm text-fg-muted">
              {parcel.carrier || 'Courier'} · locker <span className="font-mono">{parcel.locker_number || 'L-01'}</span>
            </p>
          </div>
          {!pending && <StatusBadge status={parcel.status as 'COLLECTED' | 'EXPIRED'} />}
        </div>

        {pending && (
          <div className="mt-5 rounded-lg border border-dashed border-border-strong p-4">
            <div className="flex gap-4 items-center">
              <div className="relative h-32 w-32 shrink-0">
                <GuillocheRosette className="absolute -inset-3 h-[calc(100%+1.5rem)] w-[calc(100%+1.5rem)] text-accent/20" loops={30} />
                <div className="relative h-full w-full rounded-md bg-[#F4F1EA] p-1.5">
                  <QrPattern value={`${parcel.tracking_code}:${totpToken}`} />
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-fg-subtle">Pickup code (QR or type it)</p>
                <p className="mt-1 font-mono text-[1.75rem] leading-none font-semibold tracking-[0.12em] text-fg tabular-nums">{totpToken}</p>
                <div className="mt-3 h-1 rounded-full bg-canvas-overlay overflow-hidden">
                  <div
                    className={cn('h-full origin-left transition-transform duration-1000 ease-linear', secondsRemaining <= 5 ? 'bg-status-warning' : 'bg-accent')}
                    style={{ transform: `scaleX(${secondsRemaining / 30})` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-fg-subtle tabular-nums">New code in {secondsRemaining}s</p>
              </div>
            </div>
            {onKiosk && (
              <Button className="mt-4 w-full" onClick={() => onKiosk(parcel.tracking_code, totpToken)}>
                Use this code at the kiosk
                <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </Button>
            )}
          </div>
        )}

        {parcel.notes && <p className="mt-4 text-sm text-fg-muted">Courier's note: {parcel.notes}</p>}

        <h3 className="mt-6 mb-3 text-sm font-semibold text-fg">History</h3>
        <Timeline parcel={parcel} />
      </div>
    </div>
  );
};

export const RecipientPortal: React.FC<RecipientPortalProps> = ({ currentUser, onLoginSuccess, onLogout, onNavigateToKiosk }) => {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<'waiting' | 'history'>('waiting');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedParcelForQr, setSelectedParcelForQr] = useState<Parcel | null>(null);
  const [selectedParcelForPhoto, setSelectedParcelForPhoto] = useState<Parcel | null>(null);
  const [, setTick] = useState(0);

  const [loginEmail, setLoginEmail] = useState<string>(CONFIG.IS_DEMO_MODE ? 'alice@student.dropsecure.edu' : '');
  const [loginPassword, setLoginPassword] = useState<string>(CONFIG.IS_DEMO_MODE ? 'Student@123' : '');
  const [loggingIn, setLoggingIn] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) loadParcels();
  }, [currentUser]);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const loadParcels = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await api.getParcels();
      setParcels(res.parcels);
    } catch (err: any) {
      console.error('Failed to load parcels:', err);
      setLoadError(err.message || 'Could not load your parcels.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoggingIn(true);
      setLoginError(null);
      const res = await api.login({ email: loginEmail, password: loginPassword });
      tokenStorage.set(res.token);
      if (onLoginSuccess) onLoginSuccess(res.user);
    } catch (err: any) {
      setLoginError(err.message || 'Email or password is incorrect.');
    } finally {
      setLoggingIn(false);
    }
  };

  const pending = useMemo(
    () => parcels.filter((p) => p.status === 'PENDING').sort((a, b) => timeLeft(a).ms - timeLeft(b).ms),
    [parcels]
  );
  const history = useMemo(
    () => parcels.filter((p) => p.status !== 'PENDING').sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [parcels]
  );
  const list = tab === 'waiting' ? pending : history;
  const selected = list.find((p) => p.id === selectedId) || list[0];

  if (!currentUser) {
    return (
      <AppShell portalName="Student portal" portalDescription="See the parcels waiting for you at the gate." width="narrow">
        <SignInPanel
          title="Sign in with your campus email"
          description="Your parcels, their photos and pickup codes are only shown to you."
          emailLabel="Campus email"
          emailPlaceholder="name@student.dropsecure.edu"
          email={loginEmail}
          password={loginPassword}
          onEmail={setLoginEmail}
          onPassword={setLoginPassword}
          onSubmit={handleLogin}
          loading={loggingIn}
          error={loginError}
          demoAccounts={[
            { name: 'Student Alice', detail: 'Bandra · Hostel A-304', email: 'alice@student.dropsecure.edu', password: 'Student@123' },
            { name: 'Bob Scholar', detail: 'Vashi · Hostel V-201', email: 'bob@student.dropsecure.edu', password: 'Student@123' },
          ]}
        />
      </AppShell>
    );
  }

  const firstName = currentUser.name.replace(/^Student\s+/, '').split(' ')[0];
  const next = pending[0];

  return (
    <AppShell
      portalName={pending.length ? `${pending.length} parcel${pending.length === 1 ? '' : 's'} waiting, ${firstName}` : `Nothing waiting, ${firstName}`}
      portalDescription={
        next
          ? `The next pickup window closes ${fmt(timeLeft(next).expiry)}. Parcels go back to the security desk after ${CONFIG.EXPIRY_WINDOW_HOURS} hours.`
          : `Couriers' drop-offs show up here with a photo and a pickup code.`
      }
      currentUser={currentUser}
      onLogout={onLogout}
      primaryAction={
        <Button variant="secondary" size="sm" onClick={loadParcels} disabled={loading}>
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} strokeWidth={2} aria-hidden="true" />
          Refresh
        </Button>
      }
    >
      {selectedParcelForQr && (
        <DynamicQrCode
          parcel={selectedParcelForQr}
          onClose={() => setSelectedParcelForQr(null)}
          onSimulateScan={(code, token) => {
            setSelectedParcelForQr(null);
            onNavigateToKiosk?.(code, token);
          }}
        />
      )}

      {selectedParcelForPhoto && (
        <Dialog
          open
          onOpenChange={(o) => !o && setSelectedParcelForPhoto(null)}
          title="Drop-off photo"
          description={`${selectedParcelForPhoto.tracking_code} · taken by the courier at drop-off`}
          footer={
            <Button variant="secondary" onClick={() => setSelectedParcelForPhoto(null)}>
              Close
            </Button>
          }
        >
          <img
            src={selectedParcelForPhoto.imageUrl || '/demo-package.jpeg'}
            alt={`Drop-off photo for ${selectedParcelForPhoto.tracking_code}`}
            className="w-full max-h-80 rounded-md object-contain bg-canvas-base"
            onError={(e) => ((e.target as HTMLImageElement).src = '/demo-package.jpeg')}
          />
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
            <Datum label="Carrier">{selectedParcelForPhoto.carrier || 'Courier'}</Datum>
            <Datum label="Locker" mono>
              {selectedParcelForPhoto.locker_number || 'L-01'}
            </Datum>
            <Datum label="Dropped off">{fmt(selectedParcelForPhoto.created_at)}</Datum>
            <Datum label="Condition">{(selectedParcelForPhoto.package_condition || 'INTACT').replace(/_/g, ' ').toLowerCase()}</Datum>
          </dl>
        </Dialog>
      )}

      {loadError && (
        <div className="mb-6 rounded-md border border-status-danger/30 bg-status-danger-tint px-4 py-3 text-sm text-status-danger flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <Button variant="ghost" size="sm" onClick={loadParcels}>
            Try again
          </Button>
        </div>
      )}

      <div role="tablist" aria-label="Parcels" className="flex gap-6 border-b border-border mb-5">
        {(
          [
            ['waiting', `Waiting`, pending.length],
            ['history', 'History', history.length],
          ] as const
        ).map(([id, label, count]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              setSelectedId(null);
            }}
            className={cn(
              'h-11 -mb-px border-b-2 text-sm font-medium inline-flex items-center gap-2',
              tab === id ? 'border-accent text-fg' : 'border-transparent text-fg-muted hover:text-fg'
            )}
          >
            {label}
            <span className="tabular-nums text-xs px-1.5 py-0.5 rounded-sm bg-canvas-raised text-fg-muted">{count}</span>
          </button>
        ))}
      </div>

      {loading && parcels.length === 0 ? (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_25rem] gap-6">
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-36 rounded-lg skeleton-loading" />
            ))}
          </div>
          <div className="hidden lg:block h-[32rem] rounded-xl skeleton-loading" />
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong px-6 py-12 text-center">
          <PackageOpen className="h-8 w-8 text-fg-subtle mx-auto" strokeWidth={1.5} aria-hidden="true" />
          <p className="mt-3 text-base font-medium text-fg">{tab === 'waiting' ? 'No parcels at the gate for you' : 'No earlier parcels yet'}</p>
          <p className="mt-1 text-sm text-fg-muted max-w-[44ch] mx-auto">
            When a courier drops one off you'll get an email and SMS with a 6-digit pickup code. It shows up here too, with the courier's photo.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_25rem] gap-6 items-start">
          <ul className="space-y-3">
            {list.map((p) => {
              const isSel = selected?.id === p.id;
              const isPending = p.status === 'PENDING';
              return (
                <li key={p.id}>
                  <div
                    className={cn(
                      'rounded-lg border bg-canvas-surface transition-colors',
                      isSel ? 'lg:border-accent border-border-muted' : 'border-border-muted hover:border-border-strong'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(p.id)}
                      aria-current={isSel || undefined}
                      className="w-full text-left p-4 flex items-center gap-4"
                    >
                      <img
                        src={p.imageUrl || '/demo-package.jpeg'}
                        alt=""
                        className="h-16 w-16 sm:h-20 sm:w-20 rounded-md object-cover bg-canvas-base shrink-0"
                        onError={(e) => ((e.target as HTMLImageElement).src = '/demo-package.jpeg')}
                      />
                      <span className="flex-1 min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-2.5">
                          <span className="font-mono text-base font-semibold text-fg">{p.tracking_code}</span>
                          <span className="text-sm text-fg-muted">{p.carrier || 'Courier'}</span>
                        </span>
                        <span className="block text-sm text-fg-muted mt-0.5">
                          Locker <span className="font-mono text-fg">{p.locker_number || 'L-01'}</span> · {fmt(p.created_at)}
                        </span>
                        {isPending ? (
                          <span className="mt-2 flex items-center gap-2">
                            <Countdown parcel={p} />
                            <span className="text-xs text-fg-subtle">left to collect</span>
                          </span>
                        ) : (
                          <span className="mt-2 block">
                            <StatusBadge status={p.status as 'COLLECTED' | 'EXPIRED'} />
                          </span>
                        )}
                      </span>
                      <ChevronRight className="hidden lg:block h-5 w-5 text-fg-subtle" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    {isPending && (
                      <div className="lg:hidden px-4 pb-4 grid grid-cols-2 gap-2">
                        <Button variant="secondary" onClick={() => setSelectedParcelForQr(p)}>
                          <QrCode className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          Pickup code
                        </Button>
                        {onNavigateToKiosk && (
                          <Button onClick={() => onNavigateToKiosk(p.tracking_code)}>
                            At the kiosk
                            <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <aside className="hidden lg:block sticky top-6" aria-label="Selected parcel">
            {selected && (
              <PickupPanel
                key={selected.id}
                parcel={selected}
                onKiosk={onNavigateToKiosk}
                onPhoto={() => setSelectedParcelForPhoto(selected)}
              />
            )}
          </aside>
        </div>
      )}
    </AppShell>
  );
};
