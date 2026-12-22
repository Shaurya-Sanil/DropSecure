import React from 'react';
import { ArrowRight, Truck, KeyRound, Package, LayoutDashboard } from 'lucide-react';
import { navigate } from '../router';
import { CONFIG } from '../components/ui/utils';
import { Wordmark } from '../components/ui/Wordmark';
import { SampleDataBanner } from '../components/layout/AppShell';
import { GuillocheBand } from '../components/ui/Guilloche';
import { Slip, Datum } from '../components/ui/Slip';

const portals = [
  {
    id: 'courier',
    title: 'Courier drop-off',
    who: 'Delivery partners at the gate',
    description: 'Pick the student, photograph the parcel, lock it in a free compartment.',
    access: 'No sign-in',
    path: '/courier',
    icon: Truck,
  },
  {
    id: 'kiosk',
    title: 'Collection kiosk',
    who: 'Touch terminal at the gate',
    description: 'Enter a tracking code and the 6-digit pickup code to open the locker door.',
    access: 'Walk-up',
    path: '/kiosk',
    icon: KeyRound,
  },
  {
    id: 'student',
    title: 'Student portal',
    who: 'Hostel residents',
    description: `See what arrived, its photo, and how long you have before the ${CONFIG.EXPIRY_WINDOW_HOURS}-hour window closes.`,
    access: 'Campus sign-in',
    path: '/student',
    icon: Package,
  },
  {
    id: 'admin',
    title: 'Operations console',
    who: 'Campus operations staff',
    description: 'Waiting and overdue parcels, locker occupancy, the audit trail and reminder sweeps.',
    access: 'Staff sign-in',
    path: '/admin',
    icon: LayoutDashboard,
  },
];

const steps = [
  { n: '1', title: 'Dropped with proof', body: 'The courier photographs the parcel and locks it in a compartment.' },
  { n: '2', title: 'Code sent to the student', body: 'Only the recipient gets the 6-digit pickup code.' },
  { n: '3', title: 'Released at the kiosk', body: 'The right code opens the door. Five wrong tries lock it.' },
];

export const CampusGateway: React.FC = () => {
  return (
    <div className="min-h-screen bg-canvas-base text-fg flex flex-col">
      <SampleDataBanner />
      <header className="h-14 border-b border-border bg-canvas-surface px-4 sm:px-6 flex items-center justify-between">
        <Wordmark />
        <span className="text-xs text-fg-subtle">
          <span className="font-mono">{CONFIG.APP_VERSION}</span>
        </span>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 grid lg:grid-cols-[minmax(0,1fr)_25rem] gap-12 lg:gap-16 items-start">
        <section aria-labelledby="gateway-title">
          <h1 id="gateway-title" className="text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-fg max-w-[18ch]">
            Every campus parcel, handed to the right person.
          </h1>
          <p className="mt-4 text-base text-fg-muted max-w-[56ch]">
            DropSecure replaces the gate register with photo proof, a locked compartment and a one-time pickup code.
            Choose where you are working from.
          </p>

          <ul className="mt-10 border-t border-border">
            {portals.map((p) => {
              const Icon = p.icon;
              return (
                <li key={p.id} className="border-b border-border">
                  <button
                    onClick={() => navigate(p.path)}
                    className="group text-left py-5 grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-4 rounded transition-colors hover:bg-canvas-surface -mx-3 px-3 w-[calc(100%+1.5rem)]"
                  >
                    <span className="h-11 w-11 rounded-md bg-canvas-raised flex items-center justify-center text-fg-muted group-hover:text-accent transition-colors">
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <span className="text-lg font-semibold text-fg">{p.title}</span>
                        <span className="text-sm text-fg-subtle">{p.who}</span>
                      </span>
                      <span className="block text-sm text-fg-muted mt-1 max-w-[60ch]">{p.description}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="hidden sm:inline text-xs text-fg-subtle">{p.access}</span>
                      <ArrowRight
                        className="h-5 w-5 text-fg-subtle group-hover:text-accent transition-[color,transform] duration-200 ease-out group-hover:translate-x-0.5"
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <aside aria-label="How a handover works" className="lg:sticky lg:top-10">
          <p className="text-sm font-medium text-fg-muted mb-3">What a student receives</p>
          <Slip
            stub={
              <div className="space-y-3">
                <Datum label="Tracking code" mono>
                  <span className="text-base font-semibold">DS-4829-X</span>
                </Datum>
                <Datum label="Locker" mono>
                  L-02 · Small
                </Datum>
                <Datum label="Station">Main security gate</Datum>
              </div>
            }
          >
            <div>
              <p className="text-xs text-fg-subtle">Pickup code</p>
              <div className="relative mt-2 h-14 -mx-1 px-1 flex items-center overflow-hidden rounded">
                <GuillocheBand className="absolute inset-0 h-full w-full text-accent/30" />
                <p className="relative font-mono text-2xl font-semibold tracking-[0.3em] text-fg tabular-nums">
                  ••••••
                </p>
              </div>
              <div>
                <p className="mt-4 text-xs text-fg-subtle">Collect within</p>
                <p className="font-mono text-lg text-fg tabular-nums">45h 36m</p>
              </div>
            </div>
          </Slip>
          <p className="mt-2 text-xs text-fg-subtle">Sample slip. The real code is only sent to the student.</p>

          <ol className="mt-8 space-y-4">
            {steps.map((s) => (
              <li key={s.n} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3">
                <span className="font-mono text-sm text-accent tabular-nums">{s.n}</span>
                <span>
                  <span className="block text-sm font-medium text-fg">{s.title}</span>
                  <span className="block text-sm text-fg-muted">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </main>

      <footer className="border-t border-border px-4 sm:px-6 py-4 text-xs text-fg-subtle">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Fr. CRCE Bandra · Fr. CRIT Vashi · Agnel Nerul</span>
          <span className="flex items-center gap-3">
            <span>
              Build <span className="font-mono">{CONFIG.BUILD_SHA}</span>
            </span>
            <a
              href="https://github.com/Shaurya-Sanil/DropSecure"
              target="_blank"
              rel="noreferrer"
              className="text-fg-muted hover:text-fg hover:underline"
            >
              Source
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
};
