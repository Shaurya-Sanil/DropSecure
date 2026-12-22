import React, { useState, useEffect } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Dialog } from '../components/ui/Dialog';
import { Slip, Datum } from '../components/ui/Slip';
import { GuillocheBand } from '../components/ui/Guilloche';
import { CONFIG, cn } from '../components/ui/utils';
import { SignInPanel } from '../components/SignInPanel';
import { api, tokenStorage } from '../services/api';
import { Parcel, User } from '../types';
import { QrCode, RefreshCw, Maximize2, ArrowRight, PackageOpen } from 'lucide-react';
import { DynamicQrCode } from '../components/DynamicQrCode';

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

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const RecipientPortal: React.FC<RecipientPortalProps> = ({
  currentUser,
  onLoginSuccess,
  onLogout,
  onNavigateToKiosk,
}) => {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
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

  // Keep countdowns honest without a reload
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

  const pending = parcels
    .filter((p) => p.status === 'PENDING')
    .sort((a, b) => timeLeft(a).ms - timeLeft(b).ms);
  const history = parcels.filter((p) => p.status !== 'PENDING');
  const firstName = currentUser.name.replace(/^Student\s+/, '').split(' ')[0];

  return (
    <AppShell
      portalName={pending.length ? `${pending.length} parcel${pending.length === 1 ? '' : 's'} waiting, ${firstName}` : `Nothing waiting, ${firstName}`}
      portalDescription={`Collect within ${CONFIG.EXPIRY_WINDOW_HOURS} hours of drop-off. After that the parcel goes back to the security desk.`}
      currentUser={currentUser}
      onLogout={onLogout}
      width="narrow"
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
            <>
              <Button variant="secondary" onClick={() => setSelectedParcelForPhoto(null)}>
                Close
              </Button>
              {selectedParcelForPhoto.status === 'PENDING' && onNavigateToKiosk && (
                <Button
                  onClick={() => {
                    const code = selectedParcelForPhoto.tracking_code;
                    setSelectedParcelForPhoto(null);
                    onNavigateToKiosk(code);
                  }}
                >
                  Collect at kiosk
                </Button>
              )}
            </>
          }
        >
          <img
            src={selectedParcelForPhoto.imageUrl || '/demo-package.jpeg'}
            alt={`Drop-off photo for ${selectedParcelForPhoto.tracking_code}`}
            className="w-full max-h-80 rounded-md object-contain bg-canvas-base"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/demo-package.jpeg';
            }}
          />
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
            <Datum label="Carrier">{selectedParcelForPhoto.carrier || 'Courier'}</Datum>
            <Datum label="Locker" mono>
              {selectedParcelForPhoto.locker_number || 'L-01'}
            </Datum>
            <Datum label="Dropped off">{fmtDateTime(selectedParcelForPhoto.created_at)}</Datum>
            <Datum label="Condition">
              {(selectedParcelForPhoto.package_condition || 'INTACT').replace(/_/g, ' ').toLowerCase()}
            </Datum>
            {selectedParcelForPhoto.notes && (
              <Datum label="Courier's note" className="col-span-2">
                <span className="whitespace-normal">{selectedParcelForPhoto.notes}</span>
              </Datum>
            )}
          </dl>
          <p className="mt-4 text-xs text-fg-subtle break-all">
            Stored as <span className="font-mono">{selectedParcelForPhoto.image_key || 'parcels/proof.jpg'}</span>
          </p>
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

      {loading && parcels.length === 0 ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 rounded-lg skeleton-loading" />
          ))}
        </div>
      ) : (
        <>
          {pending.length === 0 && !loadError && (
            <div className="rounded-lg border border-dashed border-border-strong px-6 py-10 text-center">
              <PackageOpen className="h-8 w-8 text-fg-subtle mx-auto" strokeWidth={1.5} aria-hidden="true" />
              <p className="mt-3 text-base font-medium text-fg">No parcels at the gate for you</p>
              <p className="mt-1 text-sm text-fg-muted max-w-[44ch] mx-auto">
                When a courier drops one off you'll get an email and SMS with a 6-digit pickup code. It will show here too.
              </p>
            </div>
          )}

          <ul className="space-y-4">
            {pending.map((parcel) => {
              const left = timeLeft(parcel);
              const tone = left.hours < 6 ? 'text-status-danger' : left.hours < 24 ? 'text-status-warning' : 'text-fg';
              return (
                <li key={parcel.id}>
                  <Slip
                    stub={
                      <div className="flex sm:flex-col gap-4">
                        <button
                          type="button"
                          onClick={() => setSelectedParcelForPhoto(parcel)}
                          className="group relative h-20 w-20 sm:h-auto sm:w-full sm:aspect-[4/3] shrink-0 rounded-md overflow-hidden bg-canvas-base"
                          aria-label={`View drop-off photo for ${parcel.tracking_code}`}
                        >
                          <img
                            src={parcel.imageUrl || '/demo-package.jpeg'}
                            alt=""
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = '/demo-package.jpeg';
                            }}
                          />
                          <span className="absolute right-1.5 bottom-1.5 h-7 w-7 rounded bg-black/60 text-white flex items-center justify-center opacity-90 group-hover:opacity-100">
                            <Maximize2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                          </span>
                        </button>
                        <dl className="space-y-2.5 min-w-0">
                          <Datum label="Tracking code" mono>
                            <span className="font-semibold">{parcel.tracking_code}</span>
                          </Datum>
                          <Datum label="Carrier">{parcel.carrier || 'Courier'}</Datum>
                        </dl>
                      </div>
                    }
                  >
                    <div className="relative overflow-hidden h-full flex flex-col">
                      <div className="relative flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs text-fg-subtle">Time left to collect</p>
                          <div className="relative mt-1.5 inline-flex rounded-md border border-border-muted bg-canvas-base px-3 py-1.5 overflow-hidden">
                            <GuillocheBand className="absolute inset-0 h-full w-full text-accent/[0.10]" seed={parcel.id.length * 1.7} />
                            <p className={cn('relative font-mono text-3xl sm:text-4xl font-semibold tabular-nums tracking-[-0.01em]', tone)}>
                              {left.hours}h {String(left.mins).padStart(2, '0')}m
                            </p>
                          </div>
                        </div>
                        {parcel.reminder_count > 0 && (
                          <span className="text-xs text-fg-subtle whitespace-nowrap">Reminder sent</span>
                        )}
                      </div>
                      <dl className="relative mt-5 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
                        <Datum label="Locker" mono>
                          {parcel.locker_number || 'L-01'}
                        </Datum>
                        <Datum label="Dropped off">{fmtDateTime(parcel.created_at)}</Datum>
                        <Datum label="Closes">{fmtDateTime(new Date(left.expiry).toISOString())}</Datum>
                      </dl>
                      {parcel.notes && <p className="relative mt-3 text-sm text-fg-muted">Courier's note: {parcel.notes}</p>}
                      <div className="relative mt-auto pt-5 flex flex-col sm:flex-row gap-2">
                        {onNavigateToKiosk && (
                          <Button onClick={() => onNavigateToKiosk(parcel.tracking_code)}>
                            Collect at kiosk
                            <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          </Button>
                        )}
                        <Button variant="secondary" onClick={() => setSelectedParcelForQr(parcel)}>
                          <QrCode className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          Show QR
                        </Button>
                      </div>
                    </div>
                  </Slip>
                </li>
              );
            })}
          </ul>

          {history.length > 0 && (
            <section className="mt-12" aria-labelledby="history-title">
              <h2 id="history-title" className="text-base font-semibold text-fg mb-3">
                Earlier parcels
              </h2>
              <ul className="rounded-lg border border-border divide-y divide-border">
                {history.map((p) => (
                  <li key={p.id} className="px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-1.5">
                    <span className="font-mono text-sm text-fg w-28">{p.tracking_code}</span>
                    <span className="text-sm text-fg-muted flex-1 min-w-[8rem]">
                      {p.carrier || 'Courier'} · {fmtDateTime(p.collected_at || p.created_at)}
                    </span>
                    <StatusBadge status={p.status as 'COLLECTED' | 'EXPIRED'} />
                    <button
                      type="button"
                      onClick={() => setSelectedParcelForPhoto(p)}
                      className="text-sm text-fg-muted hover:text-fg underline underline-offset-4"
                    >
                      Photo
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </AppShell>
  );
};
