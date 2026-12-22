import React from 'react';
import { CONFIG, cn } from '../ui/utils';
import { LogOut, ArrowLeft } from 'lucide-react';
import { User } from '../../types';
import { navigate } from '../../router';
import { Wordmark } from '../ui/Wordmark';

interface AppShellProps {
  children: React.ReactNode;
  portalName: string;
  portalDescription?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  currentUser?: User | null;
  onLogout?: () => void;
  primaryAction?: React.ReactNode;
  sidebar?: React.ReactNode;
  /** Mobile replacement for the sidebar (e.g. a tab strip). */
  mobileNav?: React.ReactNode;
  width?: 'narrow' | 'default' | 'wide';
}

const PORTALS = [
  { path: '/courier', label: 'Courier' },
  { path: '/kiosk', label: 'Kiosk' },
  { path: '/student', label: 'Student' },
  { path: '/admin', label: 'Operations' },
];

export const SampleDataBanner: React.FC = () =>
  import.meta.env.VITE_MOCK_API === 'true' ? (
    <div className="bg-canvas-raised border-b border-border text-xs text-fg-muted px-4 py-1.5 text-center">
      Preview running on sample data. Nothing is saved or sent.
    </div>
  ) : null;

export const AppShell: React.FC<AppShellProps> = ({
  children,
  portalName,
  portalDescription,
  currentUser,
  onLogout,
  primaryAction,
  sidebar,
  mobileNav,
  width = 'default',
}) => {
  const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  const maxW = { narrow: 'max-w-3xl', default: 'max-w-6xl', wide: 'max-w-7xl' }[width];

  return (
    <div className="min-h-screen bg-canvas-base text-fg flex flex-col">
      <SampleDataBanner />
      <header className="h-14 shrink-0 border-b border-border-shell bg-canvas-shell">
        <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <button
              onClick={() => navigate('/')}
              className="rounded shrink-0 flex items-center"
              aria-label="DropSecure home: choose a portal"
            >
              <Wordmark />
            </button>
            <nav aria-label="Portals" className="hidden md:flex items-center gap-1">
              {PORTALS.map((p) => {
                const active = path.startsWith(p.path);
                return (
                  <button
                    key={p.path}
                    onClick={() => navigate(p.path)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'h-8 px-3 rounded text-sm font-medium transition-colors',
                      active ? 'bg-canvas-shell-raised text-fg' : 'text-fg-muted hover:text-fg'
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 text-sm shrink-0">
            {currentUser ? (
              <>
                <div className="hidden sm:flex flex-col items-end leading-tight">
                  <span className="font-medium text-fg">{currentUser.name}</span>
                  <span className="text-xs text-fg-subtle">
                    {currentUser.role === 'ADMIN'
                      ? 'Operations'
                      : currentUser.room_number || currentUser.roomNumber || 'Student'}
                  </span>
                </div>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    className="press h-9 px-2.5 inline-flex items-center gap-1.5 rounded text-fg-muted hover:text-fg hover:bg-canvas-raised"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.75} />
                    <span className="text-sm">Sign out</span>
                  </button>
                )}
              </>
            ) : (
              <button
                onClick={() => navigate('/')}
                className="md:hidden press h-9 px-2.5 inline-flex items-center gap-1.5 rounded text-fg-muted hover:text-fg hover:bg-canvas-raised"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                <span>Portals</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {sidebar && (
          <aside className="w-60 shrink-0 border-r border-border-shell bg-canvas-shell hidden md:block">
            <div className="sticky top-0 p-3">{sidebar}</div>
          </aside>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          {mobileNav && <div className="md:hidden border-b border-border-shell bg-canvas-shell">{mobileNav}</div>}
          <div className={cn('w-full mx-auto px-4 sm:px-6 pt-7 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4', maxW)}>
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-[-0.015em] text-fg">{portalName}</h1>
              {portalDescription && <p className="text-sm text-fg-muted mt-1 max-w-[65ch]">{portalDescription}</p>}
            </div>
            {primaryAction && <div className="shrink-0">{primaryAction}</div>}
          </div>

          <main className={cn('flex-1 w-full mx-auto px-4 sm:px-6 pb-12', maxW)}>{children}</main>

          <footer className="border-t border-border px-4 sm:px-6 py-4 text-xs text-fg-subtle">
            <div className={cn('mx-auto flex flex-col sm:flex-row items-center justify-between gap-2', maxW)}>
              <span>DropSecure campus parcel handover</span>
              <span className="flex items-center gap-3">
                <span>
                  Build <span className="font-mono">{CONFIG.BUILD_SHA}</span>
                </span>
                <a
                  href="https://github.com/Shaurya-Sanil/DropSecure"
                  target="_blank"
                  rel="noreferrer"
                  className="text-fg-muted hover:text-fg underline-offset-4 hover:underline"
                >
                  Source
                </a>
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};
