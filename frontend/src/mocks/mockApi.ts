// Intercepts /api/* fetches with in-memory sample data so the UI can be previewed
// without the AWS backend. Enabled only when VITE_MOCK_API=true (see main.tsx).
import { auditLogs, audit, campusMeta, MOCK_OTP, outbox, parcels, users } from './data';
import type { Parcel } from '../types';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

const publicUser = (u: (typeof users)[number]) => {
  const { password: _pw, ...rest } = u;
  return rest;
};

const uploads = new Map<string, string>();

function totpMatches(seed: string, otp: string) {
  const step = Math.floor(Date.now() / 30000);
  for (const s of [step, step - 1, step + 1]) {
    let hash = 0;
    const combined = `${seed}-${s}-dropsecure-salt`;
    for (let i = 0; i < combined.length; i++) {
      hash = (hash << 5) - hash + combined.charCodeAt(i);
      hash |= 0;
    }
    if (String(Math.abs(hash) % 1000000).padStart(6, '0') === otp) return true;
  }
  return false;
}

function metricsFor(campusId?: string | null) {
  const list = parcels.filter((p) => !campusId || p.campus_id === campusId);
  const now = Date.now();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return {
    total: list.length,
    pending: list.filter((p) => p.status === 'PENDING').length,
    collected: list.filter((p) => p.status === 'COLLECTED').length,
    expired: list.filter((p) => p.status === 'EXPIRED').length,
    stale: list.filter((p) => p.status === 'PENDING' && now - new Date(p.created_at).getTime() > 24 * 3600 * 1000).length,
    dropped_today: list.filter((p) => new Date(p.created_at) >= today).length,
  };
}

function trackingCode() {
  const n = Math.floor(1000 + Math.random() * 9000);
  const letter = 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)];
  return `DS-${n}-${letter}`;
}

async function handle(url: URL, init: RequestInit, token: string | null): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, '');
  const method = (init.method || 'GET').toUpperCase();
  const body = init.body && typeof init.body === 'string' ? JSON.parse(init.body) : {};
  const me = token ? users.find((u) => `mock-${u.id}` === token) : undefined;
  const campusId = url.searchParams.get('campusId');

  await delay(250);

  if (path === '/auth/login' && method === 'POST') {
    const u = users.find((x) => x.email === body.email && x.password === body.password);
    if (!u) return json({ error: 'Email or password is incorrect.' }, 401);
    auditLogs.unshift(audit('USER_LOGIN', null, 0, { role: u.role, email: u.email }, u.name));
    return json({ token: `mock-${u.id}`, user: publicUser(u) });
  }
  if (path === '/auth/me') return me ? json({ user: publicUser(me) }) : json({ error: 'Not signed in' }, 401);
  if (path === '/auth/demo-users') return json({ users: users.map(publicUser) });

  if (path === '/users/recipients') {
    return json({
      recipients: users.filter((u) => u.role === 'RECIPIENT' && (!campusId || u.campus_id === campusId)).map(publicUser),
    });
  }

  if (path === '/parcels/upload-url' && method === 'POST') {
    const key = `parcels/${Date.now()}-${body.fileName || 'photo.jpg'}`;
    return json({ uploadUrl: `/__mock-upload/${encodeURIComponent(key)}`, imageKey: key, expiresIn: 900 });
  }

  if (path === '/parcels/campuses') {
    return json({
      campuses: campusMeta.map((c) => ({
        ...c,
        totalLockers: 12,
        activeParcels: parcels.filter((p) => p.campus_id === c.id && p.status === 'PENDING').length,
        totalParcels: parcels.filter((p) => p.campus_id === c.id).length,
        status: 'ONLINE',
      })),
    });
  }

  if (path === '/parcels/kiosk/pending') {
    return json({ pendingParcels: parcels.filter((p) => p.status === 'PENDING' && (!campusId || p.campus_id === campusId)) });
  }

  if (path.startsWith('/parcels/lookup/')) {
    const code = decodeURIComponent(path.split('/').pop() || '').toUpperCase();
    const p = parcels.find((x) => x.tracking_code === code);
    if (!p) return json({ error: `No parcel found with tracking code ${code}.` }, 404);
    if (p.status !== 'PENDING') return json({ error: `Parcel ${code} is already ${p.status.toLowerCase()}.` }, 400);
    return json({ parcel: p });
  }

  if (path === '/parcels/verify-otp' && method === 'POST') {
    const p = parcels.find((x) => x.tracking_code === String(body.trackingCode || '').toUpperCase() || x.id === body.parcelId);
    if (!p) return json({ error: 'Parcel not found.' }, 404);
    if (p.otp_attempts >= 5) return json({ error: 'Code locked after 5 wrong attempts. Ask the campus security desk to release this parcel.' }, 423);
    const ok = body.otp === MOCK_OTP || totpMatches(p.tracking_code, body.otp);
    if (!ok) {
      p.otp_attempts += 1;
      const left = Math.max(0, 5 - p.otp_attempts);
      auditLogs.unshift(audit('OTP_VERIFY_FAILED', p, 0, { attempt: p.otp_attempts, remainingAttempts: left }, 'Kiosk'));
      return json({ error: `Invalid OTP. ${left} attempt(s) remaining.`, attemptsRemaining: left }, 401);
    }
    p.status = 'COLLECTED';
    p.collected_at = new Date().toISOString();
    auditLogs.unshift(audit('PARCEL_COLLECTED', p, 0, { verificationMethod: body.otp === MOCK_OTP ? 'STATIC_EMAIL_OTP' : 'DYNAMIC_TOTP_QR' }, 'Kiosk'));
    return json({ message: 'OTP verified successfully! Package released.', parcel: p });
  }

  if (path === '/parcels' && method === 'POST') {
    const u = users.find((x) => x.id === body.recipientId);
    if (!u) return json({ error: 'Choose a student before depositing.' }, 400);
    const now = new Date();
    const p: Parcel = {
      id: `p-new-${Date.now()}`,
      tracking_code: trackingCode(),
      recipient_id: u.id,
      recipient_name: u.name,
      recipient_email: u.email,
      recipient_room: u.room_number,
      recipient_campus: body.campusId,
      dropped_by_name: 'Courier kiosk',
      image_key: body.imageKey,
      imageUrl: uploads.get(body.imageKey) || '/demo-package.jpeg',
      status: 'PENDING',
      otp_attempts: 0,
      reminder_count: 0,
      notes: body.notes,
      carrier: body.carrier,
      campus_id: body.campusId,
      locker_number: body.lockerNumber,
      locker_size: body.lockerSize,
      package_condition: body.packageCondition,
      otp_expires_at: new Date(now.getTime() + 48 * 3600 * 1000).toISOString(),
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };
    parcels.unshift(p);
    auditLogs.unshift(audit('PARCEL_DROPPED', p, 0, { lockerNumber: p.locker_number, carrier: p.carrier }, 'Courier kiosk'));
    outbox.unshift({
      id: `o-${Date.now()}`,
      recipient_id: u.id,
      recipient_name: u.name,
      recipient_email: u.email,
      room_number: u.room_number,
      subject: `Parcel ${p.tracking_code} is waiting in locker ${p.locker_number}`,
      message: `Your ${p.carrier} parcel is in locker ${p.locker_number}.\nPickup code: ${MOCK_OTP}\nCollect within 48 hours.`,
      status: 'SENT',
      created_at: p.created_at,
    });
    return json({ message: 'Parcel registered', parcel: p }, 201);
  }

  if (path === '/parcels' && method === 'GET') {
    if (!me) return json({ error: 'Not signed in' }, 401);
    const list = me.role === 'RECIPIENT' ? parcels.filter((p) => p.recipient_id === me.id) : parcels;
    return json({ parcels: list });
  }

  if (path.startsWith('/parcels/')) {
    const p = parcels.find((x) => x.id === path.split('/').pop());
    return p ? json({ parcel: p }) : json({ error: 'Parcel not found.' }, 404);
  }

  if (path === '/stats/dashboard') {
    return json({
      metrics: metricsFor(campusId),
      recentAudit: auditLogs.filter((a) => !campusId || a.details?.campusId === campusId).slice(0, 20),
    });
  }
  if (path === '/stats/audit-logs') {
    const limit = Number(url.searchParams.get('limit') || 50);
    return json({ auditLogs: auditLogs.filter((a) => !campusId || a.details?.campusId === campusId).slice(0, limit) });
  }
  if (path === '/stats/outbox') {
    return json({
      outbox: outbox.filter((o) => !campusId || users.find((u) => u.id === o.recipient_id)?.campus_id === campusId),
    });
  }
  if (path === '/stats/sweep-now' && method === 'POST') {
    const stale = parcels.filter((p) => p.status === 'PENDING' && Date.now() - new Date(p.created_at).getTime() > 24 * 3600 * 1000);
    stale.forEach((p) => {
      p.reminder_count += 1;
      auditLogs.unshift(audit('REMINDER_SENT', p, 0, { reminderCount: p.reminder_count }));
    });
    return json({ message: `Sweep finished. Sent ${stale.length} reminder(s) for parcels waiting over 24 hours.`, remindedCount: stale.length });
  }

  return json({ error: `No sample data for ${method} ${path}` }, 404);
}

export function installMockApi() {
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, window.location.origin);
    if (url.pathname.startsWith('/__mock-upload/')) {
      await delay(400);
      if (init.body instanceof Blob) uploads.set(decodeURIComponent(url.pathname.replace('/__mock-upload/', '')), URL.createObjectURL(init.body));
      return new Response(null, { status: 200 });
    }
    if (url.origin === window.location.origin && url.pathname.startsWith('/api/')) {
      const headers = new Headers(init.headers);
      const auth = headers.get('Authorization');
      return handle(url, init, auth ? auth.replace('Bearer ', '') : null);
    }
    return realFetch(input, init);
  };
}
