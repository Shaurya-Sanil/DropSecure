import React, { useState, useEffect, useMemo } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { Button, Spinner } from '../components/ui/Button';
import { Input, Select, Notice } from '../components/ui/Field';
import { CONFIG, cn } from '../components/ui/utils';
import { SignInPanel } from '../components/SignInPanel';
import { api, tokenStorage } from '../services/api';
import { DashboardMetrics, AuditLog, OutboxItem, User, Campus } from '../types';
import { BellRing, RefreshCw, Users, Search, Server, FileText, Mail, LayoutGrid, X } from 'lucide-react';

interface AdminDashboardProps {
  currentUser?: User | null;
  onLoginSuccess?: (user: User) => void;
  onLogout?: () => void;
}

type AdminTab = 'overview' | 'audit' | 'students' | 'outbox' | 'health';

const NAV: Array<{ id: AdminTab; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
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
      const [mRes, aRes, oRes, cRes, sRes] = await Promise.all([
        api.getDashboardStats(campId),
        api.getAuditLogs(100, campId),
        api.getOutbox(campId),
        api.getCampuses(),
        api.getRecipients(campId),
      ]);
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
      </div>
    </AppShell>
  );
};
