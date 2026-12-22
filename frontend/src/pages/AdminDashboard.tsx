import React, { useState, useEffect, useMemo } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { Button, Spinner } from '../components/ui/Button';
import { Input, Select, Notice } from '../components/ui/Field';
import { CONFIG, cn } from '../components/ui/utils';
import { SignInPanel } from '../components/SignInPanel';
import { api, tokenStorage } from '../services/api';
import { DashboardMetrics, AuditLog, OutboxItem, User, Campus, Parcel } from '../types';
import { Dialog } from '../components/ui/Dialog';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Datum } from '../components/ui/Slip';
import { BellRing, RefreshCw, Users, Search, Server, FileText, Mail, LayoutGrid, X, Package, ChevronRight } from 'lucide-react';

interface AdminDashboardProps {
  currentUser?: User | null;
  onLoginSuccess?: (user: User) => void;
  onLogout?: () => void;
}

type AdminTab = 'overview' | 'parcels' | 'audit' | 'students' | 'outbox' | 'health';

const NAV: Array<{ id: AdminTab; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'parcels', label: 'Parcels', icon: Package },
  { id: 'audit', label: 'Audit log', icon: FileText },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'outbox', label: 'Notifications', icon: Mail },
  { id: 'health', label: 'Infrastructure', icon: Server },
];

const EVENT: Record<string, { label: string; dot: string }> = {
  PARCEL_DROPPED: { label: 'Dropped off', dot: 'bg-status-info' },
  PARCEL_COLLECTED: { label: 'Collected', dot: 'bg-status-success' },
  OTP_VERIFY_FAILED: { label: 'Wrong pickup code', dot: 'bg-status-danger' },
  OTP_EXPIRED: { label: 'Pickup window expired', dot: 'bg-status-danger' },
  REMINDER_SENT: { label: 'Reminder sent', dot: 'bg-status-warning' },
  USER_LOGIN: { label: 'Signed in', dot: 'bg-fg-subtle' },
  EMAIL_CONFIRMED: { label: 'Email confirmed', dot: 'bg-fg-subtle' },
};
const eventOf = (action: string) =>
  EVENT[action] || { label: action.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), dot: 'bg-fg-subtle' };

const detailText = (details: any) => {
  if (!details || typeof details !== 'object') return '';
  return Object.entries(details)
    .filter(([k, v]) => k !== 'campusId' && v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k.replace(/([A-Z])/g, ' $1').toLowerCase()}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
    .join(' · ');
};

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const relTime = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
};

const shortCampus = (name: string) => name.replace(/\s*\(.*\)\s*$/, '');

const H = 3600 * 1000;
const hoursSince = (iso: string) => (Date.now() - new Date(iso).getTime()) / H;
const leftOf = (p: Parcel) => {
  const exp = p.otp_expires_at ? new Date(p.otp_expires_at).getTime() : new Date(p.created_at).getTime() + CONFIG.EXPIRY_WINDOW_HOURS * H;
  return Math.max(0, exp - Date.now()) / H;
};
const dur = (h: number) => (h >= 1 ? `${Math.floor(h)}h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')}m` : `${Math.max(1, Math.round(h * 60))}m`);

/** Drop-offs per day for the last 7 days, stacked by what became of them. */
const WeekChart: React.FC<{ parcels: Parcel[] }> = ({ parcels }) => {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const rows = days.map((d) => {
    const end = new Date(d);
    end.setDate(end.getDate() + 1);
    const inDay = parcels.filter((p) => {
      const t = new Date(p.created_at);
      return t >= d && t < end;
    });
    return {
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      date: d.getDate(),
      collected: inDay.filter((p) => p.status === 'COLLECTED').length,
      waiting: inDay.filter((p) => p.status === 'PENDING').length,
      expired: inDay.filter((p) => p.status === 'EXPIRED').length,
    };
  });
  const max = Math.max(4, ...rows.map((r) => r.collected + r.waiting + r.expired));
  const total = rows.reduce((n, r) => n + r.collected + r.waiting + r.expired, 0);
  const W = 640;
  const Hh = 180;
  const bw = 44;
  const gap = (W - bw * 7) / 6;
  const y = (v: number) => (v / max) * (Hh - 24);
  const series: Array<['collected' | 'waiting' | 'expired', string]> = [
    ['collected', 'fill-status-success'],
    ['waiting', 'fill-status-info'],
    ['expired', 'fill-status-danger'],
  ];
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${Hh + 36}`} className="w-full h-auto" role="img" aria-label={`${total} drop-offs in the last 7 days`}>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={Hh - y(max * f)} y2={Hh - y(max * f)} className="stroke-border" strokeWidth={1} />
        ))}
        <line x1={0} x2={W} y1={Hh} y2={Hh} className="stroke-border-strong" strokeWidth={1} />
        {rows.map((r, i) => {
          let acc = 0;
          const x = i * (bw + gap);
          const sum = r.collected + r.waiting + r.expired;
          return (
            <g key={i}>
              {series.map(([k, cls]) => {
                const v = r[k];
                if (!v) return null;
                const h = y(v);
                acc += h;
                return <rect key={k} x={x} y={Hh - acc} width={bw} height={Math.max(0, h - 2)} rx={2} className={cls} />;
              })}
              {sum > 0 && (
                <text x={x + bw / 2} y={Hh - acc - 6} textAnchor="middle" className="fill-fg-muted text-[12px] tabular-nums">
                  {sum}
                </text>
              )}
              <text x={x + bw / 2} y={Hh + 18} textAnchor="middle" className={cn('text-[12px]', i === 6 ? 'fill-fg' : 'fill-fg-subtle')}>
                {i === 6 ? 'Today' : r.label}
              </text>
              <text x={x + bw / 2} y={Hh + 32} textAnchor="middle" className="fill-fg-subtle text-[11px] tabular-nums">
                {r.date}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-fg-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-status-success" />Collected</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-status-info" />Still waiting</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-status-danger" />Expired</span>
      </figcaption>
    </figure>
  );
};

const TableShell: React.FC<{ title: string; count: React.ReactNode; tools?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  count,
  tools,
  children,
}) => (
  <section className="rounded-lg bg-canvas-surface border border-border overflow-hidden">
    <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-baseline gap-2">
        <h2 className="text-base font-semibold text-fg">{title}</h2>
        <span className="text-sm text-fg-subtle tabular-nums">{count}</span>
      </div>
      {tools}
    </div>
    {children}
  </section>
);

const th = 'px-4 py-2.5 text-left text-xs font-medium text-fg-subtle whitespace-nowrap';
const td = 'px-4 py-3 align-top';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ currentUser, onLoginSuccess, onLogout }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentAudit, setRecentAudit] = useState<AuditLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [outboxItems, setOutboxItems] = useState<OutboxItem[]>([]);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [allParcels, setAllParcels] = useState<Parcel[]>([]);
  const [parcelStatus, setParcelStatus] = useState<'ALL' | 'PENDING' | 'COLLECTED' | 'EXPIRED'>('ALL');
  const [parcelQuery, setParcelQuery] = useState('');
  const [openParcel, setOpenParcel] = useState<Parcel | null>(null);
  const [selectedCampusFilter, setSelectedCampusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sweeping, setSweeping] = useState<boolean>(false);
  const [sweepResult, setSweepResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [studentQuery, setStudentQuery] = useState('');
  const [eventFilter, setEventFilter] = useState('ALL');

  const [loginEmail, setLoginEmail] = useState<string>(CONFIG.IS_DEMO_MODE ? 'admin@dropsecure.edu' : '');
  const [loginPassword, setLoginPassword] = useState<string>(CONFIG.IS_DEMO_MODE ? 'Admin@123' : '');
  const [loggingIn, setLoggingIn] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) loadDashboard();
  }, [currentUser, selectedCampusFilter]);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const campId = selectedCampusFilter === 'ALL' ? undefined : selectedCampusFilter;
      const [mRes, aRes, oRes, cRes, sRes, pRes] = await Promise.all([
        api.getDashboardStats(campId),
        api.getAuditLogs(100, campId),
        api.getOutbox(campId),
        api.getCampuses(),
        api.getRecipients(campId),
        api.getParcels().catch(() => ({ parcels: [] as Parcel[] })),
      ]);
      setAllParcels(pRes.parcels);
      setMetrics(mRes.metrics);
      setRecentAudit(mRes.recentAudit || []);
      setAuditLogs(aRes.auditLogs);
      setOutboxItems(oRes.outbox);
      setCampuses(cRes.campuses);
      setStudents(sRes.recipients);
    } catch (err: any) {
      console.error('Failed to load admin metrics:', err);
      setLoadError(err.message || 'Could not load the console data.');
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

  const handleTriggerSweep = async () => {
    try {
      setSweeping(true);
      setSweepResult(null);
      const res = await api.triggerSweepNow();
      setSweepResult({ ok: true, text: res.message });
      loadDashboard();
    } catch (err: any) {
      setSweepResult({ ok: false, text: `Sweep failed: ${err.message}` });
    } finally {
      setSweeping(false);
    }
  };

  const campusName = useMemo(() => {
    const m = new Map(campuses.map((c) => [c.id, shortCampus(c.name)]));
    return (id?: string) => (id ? m.get(id) || id : '—');
  }, [campuses]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      [s.name, s.email, s.room_number].some((v) => (v || '').toLowerCase().includes(q))
    );
  }, [students, studentQuery]);

  const filteredAudit = useMemo(
    () => (eventFilter === 'ALL' ? auditLogs : auditLogs.filter((a) => a.action === eventFilter)),
    [auditLogs, eventFilter]
  );
  const scopedParcels = useMemo(
    () => (selectedCampusFilter === 'ALL' ? allParcels : allParcels.filter((p) => p.campus_id === selectedCampusFilter)),
    [allParcels, selectedCampusFilter]
  );
  const attention = useMemo(
    () =>
      scopedParcels
        .filter((p) => p.status === 'PENDING' && hoursSince(p.created_at) > CONFIG.STALE_THRESHOLD_HOURS)
        .sort((a, b) => leftOf(a) - leftOf(b)),
    [scopedParcels]
  );
  const filteredParcels = useMemo(() => {
    const q = parcelQuery.trim().toLowerCase();
    return scopedParcels.filter(
      (p) =>
        (parcelStatus === 'ALL' || p.status === parcelStatus) &&
        (!q || [p.tracking_code, p.recipient_name, p.recipient_room, p.carrier, p.locker_number].some((v) => (v || '').toLowerCase().includes(q)))
    );
  }, [scopedParcels, parcelStatus, parcelQuery]);

  const auditActions = useMemo(() => Array.from(new Set(auditLogs.map((a) => a.action))), [auditLogs]);

  if (!currentUser) {
    return (
      <AppShell portalName="Operations console" portalDescription="Parcel flow, overdue pickups and the audit trail for every campus." width="narrow">
        <SignInPanel
          title="Staff sign in"
          description="For campus operations and security staff."
          emailLabel="Staff email"
          emailPlaceholder="name@dropsecure.edu"
          email={loginEmail}
          password={loginPassword}
          onEmail={setLoginEmail}
          onPassword={setLoginPassword}
          onSubmit={handleLogin}
          loading={loggingIn}
          error={loginError}
          demoAccounts={[{ name: 'Admin Aisha', detail: 'Operations administrator', email: 'admin@dropsecure.edu', password: 'Admin@123' }]}
        />
      </AppShell>
    );
  }

  const sidebarNav = (
    <nav aria-label="Console sections" className="space-y-0.5">
      {NAV.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'w-full h-10 flex items-center gap-3 px-3 rounded text-sm font-medium transition-colors',
              isActive ? 'bg-canvas-overlay text-fg' : 'text-fg-muted hover:text-fg hover:bg-canvas-raised'
            )}
          >
            <Icon className={cn('h-4 w-4', isActive ? 'text-accent' : '')} strokeWidth={1.75} aria-hidden="true" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );

  const mobileNav = (
    <nav aria-label="Console sections" className="flex overflow-x-auto px-2">
      {NAV.map((item) => (
        <button
          key={item.id}
          onClick={() => setActiveTab(item.id)}
          aria-current={activeTab === item.id ? 'page' : undefined}
          className={cn(
            'h-11 px-3 text-sm font-medium whitespace-nowrap border-b-2',
            activeTab === item.id ? 'border-accent text-fg' : 'border-transparent text-fg-muted'
          )}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );

  const stats: Array<{ label: string; value: number | undefined; tone?: string; note: string }> = [
    { label: 'Waiting for pickup', value: metrics?.pending, note: 'In lockers now' },
    {
      label: `Waiting over ${CONFIG.STALE_THRESHOLD_HOURS}h`,
      value: metrics?.stale,
      tone: metrics && metrics.stale > 0 ? 'text-status-warning' : undefined,
      note: 'Get a reminder in the sweep',
    },
    { label: 'Collected', value: metrics?.collected, note: 'All time' },
    {
      label: 'Expired',
      value: metrics?.expired,
      tone: metrics && metrics.expired > 0 ? 'text-status-danger' : undefined,
      note: `Not collected in ${CONFIG.EXPIRY_WINDOW_HOURS}h`,
    },
    { label: 'Dropped today', value: metrics?.dropped_today, note: 'Since midnight' },
  ];

  return (
    <AppShell
      portalName={NAV.find((n) => n.id === activeTab)?.label || 'Operations console'}
      portalDescription={
        selectedCampusFilter === 'ALL' ? 'All campuses' : campusName(selectedCampusFilter)
      }
      currentUser={currentUser}
      onLogout={onLogout}
      sidebar={sidebarNav}
      mobileNav={mobileNav}
      primaryAction={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Campus"
            value={selectedCampusFilter}
            onChange={(e) => setSelectedCampusFilter(e.target.value)}
            className="h-10 w-auto min-w-[11rem]"
          >
            <option value="ALL">All campuses</option>
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {shortCampus(c.name)}
              </option>
            ))}
          </Select>
          <Button
            variant="secondary"
            onClick={loadDashboard}
            disabled={loading}
            aria-label="Reload data"
            className="w-10 px-0"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} strokeWidth={1.75} />
          </Button>
          <Button onClick={handleTriggerSweep} disabled={sweeping} title="Runs the overdue sweep now instead of at midnight">
            {sweeping ? <Spinner /> : <BellRing className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
            {sweeping ? 'Sending reminders' : 'Send overdue reminders'}
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {sweepResult && (
          <Notice
            tone={sweepResult.ok ? 'success' : 'danger'}
            action={
              <button onClick={() => setSweepResult(null)} aria-label="Dismiss" className="opacity-80 hover:opacity-100">
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            }
          >
            {sweepResult.text}
          </Notice>
        )}
        {loadError && (
          <Notice tone="danger" action={<Button variant="ghost" size="sm" onClick={loadDashboard}>Try again</Button>}>
            {loadError}
          </Notice>
        )}

        {activeTab === 'overview' && (
          <>
            <section aria-label="Parcel counts" className="rounded-lg bg-canvas-surface border border-border grid grid-cols-2 lg:grid-cols-5">
              {stats.map((s, i) => (
                <div
                  key={s.label}
                  className={cn(
                    'p-4 sm:p-5 border-border',
                    i > 0 && 'lg:border-l',
                    i % 2 === 1 && 'border-l lg:border-l',
                    i >= 2 && 'border-t lg:border-t-0',
                    i === 4 && 'col-span-2 lg:col-span-1'
                  )}
                >
                  <p className="text-sm text-fg-muted">{s.label}</p>
                  {s.value === undefined ? (
                    <div className="mt-2 h-8 w-12 rounded skeleton-loading" />
                  ) : (
                    <p className={cn('mt-1 text-3xl font-semibold tabular-nums text-fg', s.tone)}>{s.value}</p>
                  )}
                  <p className="mt-1 text-xs text-fg-subtle">{s.note}</p>
                </div>
              ))}
            </section>

            <div className="grid xl:grid-cols-[minmax(0,1fr)_22rem] gap-6 items-start">
              <div className="space-y-6 min-w-0">
              <TableShell title="Drop-offs, last 7 days" count={scopedParcels.filter((p) => hoursSince(p.created_at) < 7 * 24).length}>
                <div className="px-4 pt-5 pb-4">
                  {allParcels.length === 0 && loading ? <div className="h-48 rounded skeleton-loading" /> : <WeekChart parcels={scopedParcels} />}
                </div>
              </TableShell>
              <TableShell
                title={`Waiting over ${CONFIG.STALE_THRESHOLD_HOURS}h`}
                count={attention.length}
                tools={
                  <button onClick={() => setActiveTab('parcels')} className="text-sm text-fg-muted hover:text-fg underline underline-offset-4">
                    All parcels
                  </button>
                }
              >
                {attention.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-fg-muted">{loading ? 'Loading…' : 'Nothing overdue. Every waiting parcel is under a day old.'}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b border-border">
                        <tr>
                          <th className={th}>Parcel</th>
                          <th className={th}>Student</th>
                          <th className={cn(th, 'hidden md:table-cell')}>Campus</th>
                          <th className={cn(th, 'text-right')}>Waiting</th>
                          <th className={cn(th, 'text-right')}>Closes in</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {attention.slice(0, 6).map((p) => {
                          const left = leftOf(p);
                          return (
                            <tr key={p.id} onClick={() => setOpenParcel(p)} className="cursor-pointer hover:bg-canvas-raised/60">
                              <td className={td}>
                                <span className="font-mono text-fg">{p.tracking_code}</span>
                                <span className="block text-xs text-fg-subtle">
                                  {p.carrier} · <span className="font-mono">{p.locker_number}</span>
                                </span>
                              </td>
                              <td className={td}>
                                <span className="text-fg">{p.recipient_name}</span>
                                <span className="block text-xs text-fg-subtle">{p.recipient_room}</span>
                              </td>
                              <td className={cn(td, 'text-fg-muted hidden md:table-cell')}>{campusName(p.campus_id)}</td>
                              <td className={cn(td, 'text-right tabular-nums text-fg-muted whitespace-nowrap')}>{dur(hoursSince(p.created_at))}</td>
                              <td className={cn(td, 'text-right tabular-nums whitespace-nowrap font-medium', left < 6 ? 'text-status-danger' : 'text-status-warning')}>
                                {dur(left)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </TableShell>
              <TableShell title="Lockers by campus" count={campuses.length}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-border">
                      <tr>
                        <th className={th}>Campus</th>
                        <th className={cn(th, 'hidden md:table-cell')}>Station</th>
                        <th className={th}>Occupancy</th>
                        <th className={cn(th, 'text-right hidden sm:table-cell')}>Total handled</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {campuses.map((c) => {
                        const pct = c.totalLockers ? c.activeParcels / c.totalLockers : 0;
                        return (
                          <tr key={c.id}>
                            <td className={td}>
                              <span className="block font-medium text-fg">{shortCampus(c.name)}</span>
                              <span className="block text-xs text-fg-subtle mt-0.5">{c.location}</span>
                              <span className="block md:hidden text-xs text-fg-subtle">{c.kioskStation.replace(/^Station #\d+ \(|\)$/g, '')}</span>
                            </td>
                            <td className={cn(td, 'text-fg-muted hidden md:table-cell')}>{c.kioskStation.replace(/^Station #\d+ \(|\)$/g, '')}</td>
                            <td className={td}>
                              <div className="flex items-center gap-3">
                                <div className="hidden sm:flex gap-[3px]" aria-hidden="true">
                                  {Array.from({ length: c.totalLockers }, (_, k) => (
                                    <span
                                      key={k}
                                      className={cn(
                                        'h-4 w-[7px] rounded-[1px]',
                                        k < c.activeParcels ? (pct > 0.75 ? 'bg-status-warning' : 'bg-fg-muted') : 'bg-canvas-overlay'
                                      )}
                                    />
                                  ))}
                                </div>
                                <span className="tabular-nums text-fg whitespace-nowrap">
                                  {c.activeParcels}/{c.totalLockers}
                                </span>
                              </div>
                            </td>
                            <td className={cn(td, 'text-right tabular-nums text-fg-muted hidden sm:table-cell')}>{c.totalParcels}</td>
                          </tr>
                        );
                      })}
                      {campuses.length === 0 &&
                        [1, 2, 3].map((n) => (
                          <tr key={n}>
                            <td colSpan={4} className="px-4 py-3">
                              <div className="h-9 rounded skeleton-loading" />
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </TableShell>

              </div>
              <TableShell
                title="Recent activity"
                count=""
                tools={
                  <button onClick={() => setActiveTab('audit')} className="text-sm text-fg-muted hover:text-fg underline underline-offset-4">
                    Full log
                  </button>
                }
              >
                <ul className="divide-y divide-border">
                  {recentAudit.slice(0, 8).map((a) => {
                    const ev = eventOf(a.action);
                    return (
                      <li key={a.id} className="px-4 py-3 grid grid-cols-[0.5rem_minmax(0,1fr)_auto] gap-x-3 items-baseline">
                        <span className={cn('h-2 w-2 rounded-full translate-y-[-1px]', ev.dot)} aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="text-sm text-fg">{ev.label}</span>
                          {a.tracking_code && <span className="ml-2 font-mono text-xs text-fg-muted">{a.tracking_code}</span>}
                          {a.actor_name && <span className="block text-xs text-fg-subtle truncate">{a.actor_name}</span>}
                        </span>
                        <span className="text-xs text-fg-subtle whitespace-nowrap tabular-nums">{relTime(a.created_at)}</span>
                      </li>
                    );
                  })}
                  {recentAudit.length === 0 && (
                    <li className="px-4 py-6 text-sm text-fg-subtle">{loading ? 'Loading…' : 'No activity recorded yet.'}</li>
                  )}
                </ul>
              </TableShell>
            </div>
          </>
        )}

        {activeTab === 'parcels' && (
          <TableShell
            title="Parcels"
            count={filteredParcels.length}
            tools={
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div role="radiogroup" aria-label="Status" className="inline-flex rounded-md border border-border p-0.5">
                  {(
                    [
                      ['ALL', 'All'],
                      ['PENDING', 'Waiting'],
                      ['COLLECTED', 'Collected'],
                      ['EXPIRED', 'Expired'],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      key={v}
                      role="radio"
                      aria-checked={parcelStatus === v}
                      onClick={() => setParcelStatus(v)}
                      className={cn(
                        'h-8 px-3 rounded text-sm font-medium',
                        parcelStatus === v ? 'bg-canvas-overlay text-fg' : 'text-fg-muted hover:text-fg'
                      )}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <div className="relative flex-1 sm:w-56">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-fg-subtle" strokeWidth={1.75} aria-hidden="true" />
                  <Input
                    aria-label="Search parcels"
                    placeholder="Code, student, locker"
                    value={parcelQuery}
                    onChange={(e) => setParcelQuery(e.target.value)}
                    className="h-9 pl-9"
                  />
                </div>
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th className={th}>Parcel</th>
                    <th className={th}>Student</th>
                    <th className={cn(th, 'hidden md:table-cell')}>Campus</th>
                    <th className={cn(th, 'hidden lg:table-cell')}>Dropped off</th>
                    <th className={th}>Status</th>
                    <th className={cn(th, 'w-8')}>
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredParcels.map((p) => (
                    <tr key={p.id} onClick={() => setOpenParcel(p)} className="cursor-pointer hover:bg-canvas-raised/60">
                      <td className={td}>
                        <span className="font-mono text-fg">{p.tracking_code}</span>
                        <span className="block text-xs text-fg-subtle">
                          {p.carrier} · <span className="font-mono">{p.locker_number}</span>
                        </span>
                      </td>
                      <td className={td}>
                        <span className="text-fg">{p.recipient_name}</span>
                        <span className="block text-xs text-fg-subtle">{p.recipient_room}</span>
                      </td>
                      <td className={cn(td, 'text-fg-muted hidden md:table-cell')}>{campusName(p.campus_id)}</td>
                      <td className={cn(td, 'text-fg-muted tabular-nums whitespace-nowrap hidden lg:table-cell')}>{fmtTime(p.created_at)}</td>
                      <td className={td}>
                        {p.status === 'PENDING' ? (
                          <span className={cn('text-sm tabular-nums whitespace-nowrap', leftOf(p) < 24 ? 'text-status-warning' : 'text-status-info')}>
                            {dur(leftOf(p))} left
                          </span>
                        ) : (
                          <StatusBadge status={p.status as 'COLLECTED' | 'EXPIRED'} />
                        )}
                      </td>
                      <td className={cn(td, 'text-fg-subtle')}>
                        <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </td>
                    </tr>
                  ))}
                  {filteredParcels.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-fg-subtle">
                        {loading ? 'Loading…' : 'No parcels match these filters.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </TableShell>
        )}

        {activeTab === 'audit' && (
          <TableShell
            title="Audit log"
            count={`${filteredAudit.length} events`}
            tools={
              <Select aria-label="Event type" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)} className="h-9 w-auto">
                <option value="ALL">All events</option>
                {auditActions.map((a) => (
                  <option key={a} value={a}>
                    {eventOf(a).label}
                  </option>
                ))}
              </Select>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th className={th}>Time</th>
                    <th className={th}>Event</th>
                    <th className={th}>Parcel</th>
                    <th className={th}>By</th>
                    <th className={th}>IP address</th>
                    <th className={th}>Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredAudit.map((log) => {
                    const ev = eventOf(log.action);
                    return (
                      <tr key={log.id} className="hover:bg-canvas-raised/60">
                        <td className={cn(td, 'whitespace-nowrap tabular-nums text-fg-muted')}>{fmtTime(log.created_at)}</td>
                        <td className={cn(td, 'whitespace-nowrap')}>
                          <span className="inline-flex items-center gap-2 text-fg">
                            <span className={cn('h-2 w-2 rounded-full', ev.dot)} aria-hidden="true" />
                            {ev.label}
                          </span>
                        </td>
                        <td className={cn(td, 'font-mono text-fg-muted whitespace-nowrap')}>{log.tracking_code || '—'}</td>
                        <td className={cn(td, 'text-fg-muted whitespace-nowrap')}>{log.actor_name || 'System'}</td>
                        <td className={cn(td, 'font-mono text-fg-muted whitespace-nowrap')}>{log.ip_address || '—'}</td>
                        <td className={cn(td, 'text-fg-muted min-w-[16rem] max-w-md')}>{detailText(log.details) || '—'}</td>
                      </tr>
                    );
                  })}
                  {filteredAudit.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-fg-subtle">
                        {loading ? 'Loading…' : 'No events match this filter.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </TableShell>
        )}

        {activeTab === 'students' && (
          <TableShell
            title="Students"
            count={filteredStudents.length}
            tools={
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-fg-subtle" strokeWidth={1.75} aria-hidden="true" />
                <Input
                  aria-label="Filter students by name, email or room"
                  placeholder="Name, email or room"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  className="h-9 pl-9"
                />
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th className={th}>Name</th>
                    <th className={th}>Email</th>
                    <th className={th}>Room</th>
                    <th className={th}>Campus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-canvas-raised/60">
                      <td className={cn(td, 'font-medium text-fg whitespace-nowrap')}>{s.name}</td>
                      <td className={cn(td, 'text-fg-muted')}>{s.email}</td>
                      <td className={cn(td, 'text-fg-muted whitespace-nowrap')}>{s.room_number || 'General campus'}</td>
                      <td className={cn(td, 'text-fg-muted whitespace-nowrap')}>{campusName(s.campus_id)}</td>
                    </tr>
                  ))}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-sm text-fg-subtle">
                        {loading ? 'Loading…' : studentQuery ? `No student matches “${studentQuery}”.` : 'No students enrolled.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </TableShell>
        )}

        {activeTab === 'outbox' && (
          <TableShell title="Notifications sent" count={outboxItems.length}>
            <ul className="divide-y divide-border">
              {outboxItems.map((item) => (
                <li key={item.id} className="px-4 py-4 grid md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] gap-x-6 gap-y-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-fg truncate">{item.recipient_name || item.recipient_email}</p>
                    <p className="text-xs text-fg-subtle truncate">{item.recipient_email}</p>
                    <p className="text-xs text-fg-subtle mt-1 tabular-nums">{fmtTime(item.created_at)}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-fg">{item.subject}</p>
                    <p className="text-sm text-fg-muted whitespace-pre-line mt-1">{item.message}</p>
                  </div>
                </li>
              ))}
              {outboxItems.length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-fg-subtle">{loading ? 'Loading…' : 'No notifications sent yet.'}</li>
              )}
            </ul>
          </TableShell>
        )}

        {activeTab === 'health' && (
          <TableShell title="Deployment" count="">
            <p className="px-4 pt-4 text-sm text-fg-muted max-w-[70ch]">
              How the production stack is laid out. This page describes the configuration; it does not run live health checks.
            </p>
            <dl className="mt-2 divide-y divide-border">
              {[
                ['Compute', 'Amazon EC2', 'Single t3.micro instance behind Nginx'],
                ['Database', 'Amazon RDS for PostgreSQL 16', 'Single-AZ, private subnet, TLS'],
                ['Photo storage', 'Amazon S3', 'Direct uploads through 15-minute presigned URLs'],
                ['Notifications', 'Amazon SQS + SNS', 'Queue with dead-letter queue; SNS over a VPC endpoint'],
                ['Overdue sweep', 'EventBridge + Lambda', 'Runs daily at midnight; manual run from this console'],
                ['Edge', 'Amazon CloudFront', 'TLS termination and caching'],
              ].map(([role, service, note]) => (
                <div key={role} className="px-4 py-3 grid sm:grid-cols-[10rem_minmax(0,16rem)_minmax(0,1fr)] gap-x-6 gap-y-0.5">
                  <dt className="text-sm text-fg-subtle">{role}</dt>
                  <dd className="text-sm font-medium text-fg">{service}</dd>
                  <dd className="text-sm text-fg-muted">{note}</dd>
                </div>
              ))}
            </dl>
            <p className="px-4 py-4 border-t border-border text-sm text-fg-muted">
              Sized for the free tier. Scaling path: Application Load Balancer in front of more instances, and RDS Multi-AZ.
            </p>
          </TableShell>
        )}
        {openParcel && (
          <Dialog
            open
            onOpenChange={(o) => !o && setOpenParcel(null)}
            title={<span className="font-mono">{openParcel.tracking_code}</span>}
            description={`${openParcel.recipient_name} · ${campusName(openParcel.campus_id)} · locker ${openParcel.locker_number}`}
            className="max-w-xl"
            footer={
              <Button variant="secondary" onClick={() => setOpenParcel(null)}>
                Close
              </Button>
            }
          >
            <div className="grid sm:grid-cols-[10rem_minmax(0,1fr)] gap-5">
              <img
                src={openParcel.imageUrl || '/demo-package.jpeg'}
                alt={`Drop-off photo for ${openParcel.tracking_code}`}
                className="w-full aspect-square rounded-md object-cover bg-canvas-base"
                onError={(e) => ((e.target as HTMLImageElement).src = '/demo-package.jpeg')}
              />
              <dl className="grid grid-cols-2 gap-x-5 gap-y-3 content-start">
                <Datum label="Status">
                  {openParcel.status === 'PENDING' ? `Waiting, ${dur(leftOf(openParcel))} left` : openParcel.status === 'COLLECTED' ? 'Collected' : 'Expired'}
                </Datum>
                <Datum label="Carrier">{openParcel.carrier}</Datum>
                <Datum label="Dropped off">{fmtTime(openParcel.created_at)}</Datum>
                <Datum label="Room">{openParcel.recipient_room || '—'}</Datum>
                <Datum label="Wrong codes" mono>
                  {openParcel.otp_attempts} of 5
                </Datum>
                <Datum label="Reminders" mono>
                  {openParcel.reminder_count}
                </Datum>
              </dl>
            </div>
            <h3 className="mt-6 mb-2 text-sm font-semibold text-fg">Audit trail</h3>
            <ul className="divide-y divide-border rounded-md border border-border">
              {auditLogs
                .filter((a) => a.parcel_id === openParcel.id || a.tracking_code === openParcel.tracking_code)
                .map((a) => {
                  const ev = eventOf(a.action);
                  return (
                    <li key={a.id} className="px-3 py-2.5 flex items-baseline gap-3">
                      <span className={cn('h-2 w-2 rounded-full shrink-0', ev.dot)} aria-hidden="true" />
                      <span className="flex-1 min-w-0 text-sm text-fg">
                        {ev.label}
                        <span className="text-fg-subtle"> · {a.actor_name || 'System'}</span>
                      </span>
                      <span className="text-xs text-fg-subtle tabular-nums whitespace-nowrap">{fmtTime(a.created_at)}</span>
                    </li>
                  );
                })}
              {auditLogs.filter((a) => a.parcel_id === openParcel.id || a.tracking_code === openParcel.tracking_code).length === 0 && (
                <li className="px-3 py-3 text-sm text-fg-subtle">No events in the last 100 audit records.</li>
              )}
            </ul>
          </Dialog>
        )}
      </div>
    </AppShell>
  );
};
