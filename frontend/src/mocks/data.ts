// Sample data for local previews only. Names and campuses mirror backend/src/db/seed.ts.
import type { AuditLog, OutboxItem, Parcel, User } from '../types';

export const MOCK_OTP = '123456';

const H = 3600 * 1000;
const ago = (hours: number) => new Date(Date.now() - hours * H).toISOString();

type MockUser = User & { password: string };

export const users: MockUser[] = [
  { id: 'u-admin', email: 'admin@dropsecure.edu', password: 'Admin@123', name: 'Admin Aisha', role: 'ADMIN', room_number: 'Admin Office 101' },
  { id: 'u-alice', email: 'alice@student.dropsecure.edu', password: 'Student@123', name: 'Student Alice', role: 'RECIPIENT', room_number: 'Hostel A-304', campus_id: 'CAMPUS-BANDRA' },
  { id: 'u-rahul', email: 'rahul@student.dropsecure.edu', password: 'Student@123', name: 'Rahul Sharma', role: 'RECIPIENT', room_number: 'Hostel B-201', campus_id: 'CAMPUS-BANDRA' },
  { id: 'u-priya', email: 'priya@student.dropsecure.edu', password: 'Student@123', name: 'Priya Patel', role: 'RECIPIENT', room_number: 'Hostel A-102', campus_id: 'CAMPUS-BANDRA' },
  { id: 'u-neil', email: 'neil@student.dropsecure.edu', password: 'Student@123', name: "Neil D'Souza", role: 'RECIPIENT', room_number: 'Hostel C-405', campus_id: 'CAMPUS-BANDRA' },
  { id: 'u-bob', email: 'bob@student.dropsecure.edu', password: 'Student@123', name: 'Bob Scholar', role: 'RECIPIENT', room_number: 'Agnel Tech Hostel V-201', campus_id: 'CAMPUS-VASHI' },
  { id: 'u-sneha', email: 'sneha@student.dropsecure.edu', password: 'Student@123', name: 'Sneha Kulkarni', role: 'RECIPIENT', room_number: 'Agnel Tech Hostel V-305', campus_id: 'CAMPUS-VASHI' },
  { id: 'u-rohan', email: 'rohan@student.dropsecure.edu', password: 'Student@123', name: 'Rohan Deshmukh', role: 'RECIPIENT', room_number: 'Tech Wing V-104', campus_id: 'CAMPUS-VASHI' },
  { id: 'u-tanvi', email: 'tanvi@student.dropsecure.edu', password: 'Student@123', name: 'Tanvi Patil', role: 'RECIPIENT', room_number: 'Tech Wing V-208', campus_id: 'CAMPUS-VASHI' },
  { id: 'u-charlie', email: 'charlie@student.dropsecure.edu', password: 'Student@123', name: 'Charlie Tech', role: 'RECIPIENT', room_number: 'Nerul Complex N-105', campus_id: 'CAMPUS-NERUL' },
  { id: 'u-ananya', email: 'ananya@student.dropsecure.edu', password: 'Student@123', name: 'Ananya Iyer', role: 'RECIPIENT', room_number: 'Nerul Complex N-204', campus_id: 'CAMPUS-NERUL' },
  { id: 'u-aditya', email: 'aditya@student.dropsecure.edu', password: 'Student@123', name: 'Aditya Verma', role: 'RECIPIENT', room_number: 'Nerul Poly Hostel N-302', campus_id: 'CAMPUS-NERUL' },
];

export const campusMeta = [
  { id: 'CAMPUS-BANDRA', name: 'Fr. CRCE Bandra (Main Campus)', code: 'CRCE-BANDRA', location: 'Bandstand, Bandra (W), Mumbai', kioskStation: 'Station #1 (Main Security Gate)', cloudRegion: 'ap-south-1a' },
  { id: 'CAMPUS-VASHI', name: 'Fr. CRIT Vashi (Agnel Technical)', code: 'CRIT-VASHI', location: 'Sector 9A, Vashi, Navi Mumbai', kioskStation: 'Station #2 (Tech Hub Reception)', cloudRegion: 'ap-south-1b' },
  { id: 'CAMPUS-NERUL', name: 'Agnel Nerul (Polytechnic & Research)', code: 'AGNEL-NERUL', location: 'Sector 4, Nerul, Navi Mumbai', kioskStation: 'Station #3 (Library Drop Station)', cloudRegion: 'ap-south-1a' },
];

const sizeFor = (locker: string) => {
  const n = parseInt(locker.replace(/\D/g, ''), 10);
  return n <= 4 ? 'SMALL' : n <= 8 ? 'MEDIUM' : 'LARGE';
};

let seq = 0;
function parcel(
  code: string,
  recipientId: string,
  campus: string,
  locker: string,
  carrier: string,
  hoursAgo: number,
  status: Parcel['status'] = 'PENDING',
  notes?: string
): Parcel {
  const u = users.find((x) => x.id === recipientId)!;
  const created = ago(hoursAgo);
  return {
    id: `p-${++seq}`,
    tracking_code: code,
    recipient_id: recipientId,
    recipient_name: u.name,
    recipient_email: u.email,
    recipient_room: u.room_number,
    recipient_campus: campus,
    dropped_by_name: 'Courier kiosk',
    image_key: `parcels/${code.toLowerCase()}.jpg`,
    imageUrl: '/demo-package.jpeg',
    status,
    otp_attempts: 0,
    reminder_count: hoursAgo > 24 && status === 'PENDING' ? 1 : 0,
    collected_at: status === 'COLLECTED' ? ago(Math.max(0, hoursAgo - 3)) : undefined,
    verified_by_name: status === 'COLLECTED' ? 'Kiosk' : undefined,
    notes,
    carrier,
    campus_id: campus,
    locker_number: locker,
    locker_size: sizeFor(locker),
    package_condition: 'INTACT',
    otp_expires_at: new Date(new Date(created).getTime() + 48 * H).toISOString(),
    created_at: created,
    updated_at: created,
  };
}

export const parcels: Parcel[] = [
  parcel('DS-4829-X', 'u-alice', 'CAMPUS-BANDRA', 'L-02', 'Amazon', 2.4, 'PENDING', 'Small box, handle with care'),
  parcel('DS-7315-K', 'u-alice', 'CAMPUS-BANDRA', 'L-07', 'Flipkart', 29.5),
  parcel('DS-1046-M', 'u-alice', 'CAMPUS-BANDRA', 'L-01', 'BlueDart', 76, 'COLLECTED'),
  parcel('DS-5582-R', 'u-rahul', 'CAMPUS-BANDRA', 'L-03', 'Delhivery', 5.2),
  parcel('DS-6620-T', 'u-priya', 'CAMPUS-BANDRA', 'L-05', 'DTDC', 41, 'PENDING', 'Envelope'),
  parcel('DS-2291-B', 'u-neil', 'CAMPUS-BANDRA', 'L-09', 'Amazon', 0.6),
  parcel('DS-3307-Q', 'u-rahul', 'CAMPUS-BANDRA', 'L-11', 'Swiggy', 52, 'EXPIRED'),
  parcel('DS-8874-C', 'u-priya', 'CAMPUS-BANDRA', 'L-04', 'Flipkart', 30, 'COLLECTED'),
  parcel('DS-9120-V', 'u-bob', 'CAMPUS-VASHI', 'L-01', 'Amazon', 3.1),
  parcel('DS-4471-N', 'u-sneha', 'CAMPUS-VASHI', 'L-06', 'BlueDart', 27),
  parcel('DS-5038-H', 'u-tanvi', 'CAMPUS-VASHI', 'L-02', 'Delhivery', 20, 'COLLECTED'),
  parcel('DS-6195-L', 'u-ananya', 'CAMPUS-NERUL', 'L-10', 'DTDC', 8.5),
  parcel('DS-7702-P', 'u-aditya', 'CAMPUS-NERUL', 'L-03', 'Amazon', 33, 'COLLECTED'),
];

// A week of earlier, collected parcels so the admin trend has real shape
const carriers = ['Amazon', 'Flipkart', 'BlueDart', 'Delhivery', 'DTDC', 'Swiggy'];
const students = users.filter((u) => u.role === 'RECIPIENT');
for (let i = 0; i < 26; i++) {
  const u = students[(i * 5) % students.length];
  const expired = i % 9 === 4;
  const hoursAgo = (expired ? 52 : 30) + ((i * 37) % 120);
  const locker = `L-${String(((i * 7) % 12) + 1).padStart(2, '0')}`;
  const code = `DS-${String(1100 + ((i * 271) % 8800)).padStart(4, '0')}-${'ABCDEFGHJKLMNPRSTUVWXYZ'[i % 23]}`;
  parcels.push(parcel(code, u.id, u.campus_id!, locker, carriers[i % carriers.length], hoursAgo, expired ? 'EXPIRED' : 'COLLECTED'));
}

let auditSeq = 0;
export function audit(action: string, p: Parcel | null, hoursAgo: number, details: Record<string, unknown> = {}, actor = 'System'): AuditLog {
  return {
    id: `a-${++auditSeq}`,
    parcel_id: p?.id,
    actor_name: actor,
    tracking_code: p?.tracking_code,
    action,
    details: { campusId: p?.campus_id, ...details },
    ip_address: actor === 'System' ? undefined : `10.0.${(auditSeq * 7) % 40}.${(auditSeq * 31) % 250}`,
    created_at: ago(hoursAgo),
  };
}

export const auditLogs: AuditLog[] = [
  ...parcels.flatMap((p) => {
    const hrs = (Date.now() - new Date(p.created_at).getTime()) / H;
    const rows = [audit('PARCEL_DROPPED', p, hrs, { lockerNumber: p.locker_number, carrier: p.carrier }, 'Courier kiosk')];
    if (p.status === 'COLLECTED') rows.push(audit('PARCEL_COLLECTED', p, Math.max(0, hrs - 3), { verificationMethod: 'STATIC_EMAIL_OTP' }, p.recipient_name));
    if (p.status === 'EXPIRED') rows.push(audit('OTP_EXPIRED', p, hrs - 48));
    if (p.reminder_count > 0) rows.push(audit('REMINDER_SENT', p, hrs - 24));
    return rows;
  }),
  audit('OTP_VERIFY_FAILED', parcels[4], 6, { attempt: 1, remainingAttempts: 4 }, 'Kiosk'),
  audit('USER_LOGIN', null, 1.2, { role: 'ADMIN', email: 'admin@dropsecure.edu' }, 'Admin Aisha'),
].sort((a, b) => b.created_at.localeCompare(a.created_at));

export const outbox: OutboxItem[] = parcels
  .filter((p) => p.status !== 'EXPIRED')
  .map((p, i) => ({
    id: `o-${i + 1}`,
    recipient_id: p.recipient_id,
    recipient_name: p.recipient_name,
    recipient_email: p.recipient_email!,
    room_number: p.recipient_room,
    subject: `Parcel ${p.tracking_code} is waiting in locker ${p.locker_number}`,
    message: `Your ${p.carrier} parcel is in locker ${p.locker_number}.\nPickup code: ${MOCK_OTP}\nCollect within 48 hours.`,
    status: 'SENT',
    created_at: p.created_at,
  }));
