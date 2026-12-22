import React, { useState, useEffect, useMemo } from 'react';
import { Button, Spinner } from '../components/ui/Button';
import { Input, Notice } from '../components/ui/Field';
import { Slip, Datum } from '../components/ui/Slip';
import { Mark } from '../components/ui/Wordmark';
import { SampleDataBanner } from '../components/layout/AppShell';
import { GuillocheBand } from '../components/ui/Guilloche';
import { cn } from '../components/ui/utils';
import { api } from '../services/api';
import { navigate } from '../router';
import { User, Parcel, Campus } from '../types';
import { CameraCapture } from '../components/CameraCapture';
import { AlertCircle, ArrowLeft, Check, ChevronRight, Lock, Search, MapPin } from 'lucide-react';

const CAMPUSES = [
  { id: 'CAMPUS-BANDRA', name: 'Fr. CRCE Bandra', station: 'Main security gate' },
  { id: 'CAMPUS-VASHI', name: 'Fr. CRIT Vashi', station: 'Tech hub reception' },
  { id: 'CAMPUS-NERUL', name: 'Agnel Nerul', station: 'Library drop station' },
];

const COMMON_CARRIERS = ['Amazon', 'BlueDart', 'Delhivery', 'Swiggy', 'Flipkart', 'DTDC', 'Other'];

type Size = 'SMALL' | 'MEDIUM' | 'LARGE';
const sizeOf = (n: number): Size => (n <= 4 ? 'SMALL' : n <= 8 ? 'MEDIUM' : 'LARGE');
const sizeLabel: Record<Size, string> = { SMALL: 'Small', MEDIUM: 'Medium', LARGE: 'Large' };
const sizeHint: Record<Size, string> = { SMALL: 'Envelopes, phones', MEDIUM: 'Shoe boxes', LARGE: 'Big cartons' };

const STEPS = ['campus', 'student', 'carrier', 'compartment', 'photo', 'review'] as const;
type Step = (typeof STEPS)[number];
const STEP_TITLE: Record<Step, string> = {
  campus: 'Where are you?',
  student: 'Who is it for?',
  carrier: 'Which carrier?',
  compartment: 'Pick a compartment',
  photo: 'Photo of the parcel',
  review: 'Check and lock',
};

const initials = (name: string) =>
  name
    .replace(/^Student\s+/, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** One tappable row used by the campus and student steps. */
const ChoiceRow: React.FC<{
  selected: boolean;
  onClick: () => void;
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
}> = ({ selected, onClick, leading, title, subtitle, trailing }) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    onClick={onClick}
    className={cn(
      'press w-full min-h-[4.25rem] px-4 py-3 rounded-lg border text-left flex items-center gap-3.5',
      selected ? 'bg-accent-muted border-accent' : 'bg-canvas-surface border-border hover:border-border-strong'
    )}
  >
    {leading}
    <span className="flex-1 min-w-0">
      <span className="block text-base font-semibold text-fg truncate">{title}</span>
      {subtitle && <span className="block text-sm text-fg-muted truncate">{subtitle}</span>}
    </span>
    {trailing}
    <span
      className={cn(
        'h-6 w-6 shrink-0 rounded-full border-2 flex items-center justify-center',
        selected ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong'
      )}
      aria-hidden="true"
    >
      {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
    </span>
  </button>
);

export const DeliveryDropoff: React.FC = () => {
  const [step, setStep] = useState<Step>('campus');
  const [campusInfo, setCampusInfo] = useState<Campus[]>([]);
  const [recipients, setRecipients] = useState<User[]>([]);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>('');
  const [studentQuery, setStudentQuery] = useState('');
  const [campusId, setCampusId] = useState<string>('');
  const [carrier, setCarrier] = useState<string>('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [successParcel, setSuccessParcel] = useState<Parcel | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [pendingParcels, setPendingParcels] = useState<Parcel[]>([]);
  const [loadingLockers, setLoadingLockers] = useState<boolean>(false);
  const [selectedLocker, setSelectedLocker] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<Size>('SMALL');

  useEffect(() => {
    api
      .getCampuses()
      .then((r) => setCampusInfo(r.campuses))
      .catch(() => setCampusInfo([]));
  }, []);

  useEffect(() => {
    if (campusId) loadCampusData();
  }, [campusId]);

  const loadCampusData = async () => {
    try {
      setLoadingLockers(true);
      const [recipientsRes, pendingRes] = await Promise.all([
        api.getRecipients(campusId),
        api.getKioskPending(campusId),
      ]);
      setRecipients(recipientsRes.recipients);
      setSelectedRecipientId('');

      const activePending = pendingRes.pendingParcels || [];
      setPendingParcels(activePending);

      // Pre-select the first free compartment
      const occupiedSet = new Set(activePending.map((p) => (p.locker_number || '').trim().toUpperCase()));
      setSelectedLocker('');
      for (let i = 1; i <= 12; i++) {
        const id = `L-${i < 10 ? '0' + i : i}`;
        if (!occupiedSet.has(id)) {
          setSelectedLocker(id);
          setSelectedSize(sizeOf(i));
          break;
        }
      }
    } catch (err: any) {
      console.error('Failed to load campus data:', err);
      setError(err.message || 'Could not load this campus. Check the connection.');
    } finally {
      setLoadingLockers(false);
    }
  };

  const occupiedMap = useMemo(() => {
    const m = new Map<string, Parcel>();
    pendingParcels.forEach((p) => m.set((p.locker_number || '').trim().toUpperCase(), p));
    return m;
  }, [pendingParcels]);

  const occupiedCount = occupiedMap.size;
  const isBayFull = occupiedCount >= 12;
  const recipient = recipients.find((r) => r.id === selectedRecipientId);
  const campus = CAMPUSES.find((c) => c.id === campusId);

  const filteredRecipients = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return recipients;
    return recipients.filter((r) => `${r.name} ${r.room_number || ''}`.toLowerCase().includes(q));
  }, [recipients, studentQuery]);

  const stepIndex = STEPS.indexOf(step);
  const canContinue: Record<Step, boolean> = {
    campus: Boolean(campusId),
    student: Boolean(selectedRecipientId),
    carrier: Boolean(carrier),
    compartment: Boolean(selectedLocker) && !isBayFull,
    photo: Boolean(photoFile),
    review: Boolean(campusId && selectedRecipientId && carrier && selectedLocker && photoFile) && !isBayFull,
  };

  const goNext = () => {
    setError(null);
    if (stepIndex < STEPS.length - 1) setStep(STEPS[stepIndex + 1]);
    window.scrollTo({ top: 0 });
  };
  const goBack = () => {
    setError(null);
    if (stepIndex === 0) navigate('/');
    else setStep(STEPS[stepIndex - 1]);
  };

  const handleDeposit = async () => {
    if (!selectedRecipientId) return setError('Choose the student this parcel is for.');
    if (!photoFile) return setError('Add a photo of the parcel. It is the proof of drop-off.');
    if (isBayFull) return setError('All 12 compartments at this station are full. Hand the parcel to the security desk.');

    try {
      setLoading(true);
      setError(null);
      // 1. Presigned upload URL, 2. upload straight to storage, 3. register the parcel
      const { uploadUrl, imageKey } = await api.getUploadUrl(photoFile.name, photoFile.type);
      await api.uploadPhotoBinary(uploadUrl, photoFile, photoFile.type);
      const res = await api.createParcel({
        recipientId: selectedRecipientId,
        imageKey,
        carrier,
        campusId,
        lockerNumber: selectedLocker,
        lockerSize: selectedSize,
        packageCondition: 'INTACT',
        notes: notes.trim() || undefined,
      });
      setSuccessParcel(res.parcel);
    } catch (err: any) {
      setError(err.message || 'Deposit failed. Check the connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const startNext = () => {
    // Same gate, next parcel: keep the campus, start from the student
    setSuccessParcel(null);
    setPhotoFile(null);
    setNotes('');
    setCarrier('');
    setStudentQuery('');
    setError(null);
    setStep('student');
    loadCampusData();
  };

  const topBar = (
    <header className="sticky top-0 z-20 bg-canvas-shell border-b border-border-shell">
      <div className="max-w-lg mx-auto h-14 px-2 flex items-center gap-1">
        {successParcel ? (
          <span className="h-10 w-10 flex items-center justify-center">
            <Mark className="text-accent" />
          </span>
        ) : (
          <button
            onClick={goBack}
            className="press h-10 w-10 rounded inline-flex items-center justify-center text-fg-muted hover:text-fg hover:bg-canvas-shell-raised"
            aria-label={stepIndex === 0 ? 'Back to portals' : 'Previous step'}
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-fg leading-tight">{successParcel ? 'Drop-off recorded' : 'New drop-off'}</p>
          <p className="text-xs text-fg-muted leading-tight truncate">
            {campus ? `${campus.name} · ${campus.station}` : 'Courier · no sign-in needed'}
          </p>
        </div>
        {!successParcel && (
          <span className="pr-3 text-xs text-fg-muted tabular-nums whitespace-nowrap">
            {stepIndex + 1} of {STEPS.length}
          </span>
        )}
      </div>
      {!successParcel && (
        <div className="max-w-lg mx-auto px-4 pb-2.5 flex gap-1" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors duration-200',
                i <= stepIndex ? 'bg-accent' : 'bg-canvas-shell-raised'
              )}
            />
          ))}
        </div>
      )}
    </header>
  );

  if (successParcel) {
    return (
      <div className="min-h-screen flex flex-col bg-canvas-base">
        <SampleDataBanner />
        {topBar}
        <main className="flex-1 w-full max-w-lg mx-auto px-4 py-8">
          <div className="slip-print">
            <div className="rounded-xl border border-border-muted bg-canvas-surface overflow-hidden">
              <div className="relative px-5 pt-6 pb-16 overflow-hidden">
                <GuillocheBand className="absolute inset-x-0 bottom-2 h-10 w-full text-accent/25" />
                <div className="relative">
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-status-success">
                    <Lock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    Door latched
                  </p>
                  <p className="mt-2 font-mono text-6xl font-semibold text-fg tabular-nums">
                    {successParcel.locker_number || selectedLocker}
                  </p>
                  <p className="mt-2 text-base text-fg-muted">
                    {successParcel.recipient_name || recipient?.name} will get the pickup code by email and SMS.
                  </p>
                </div>
              </div>
              <dl className="border-t border-dashed border-border-strong px-5 py-4 grid grid-cols-2 gap-x-6 gap-y-3">
                <Datum label="Tracking code" mono>
                  {successParcel.tracking_code}
                </Datum>
                <Datum label="Carrier">{successParcel.carrier}</Datum>
                <Datum label="Door size">{sizeLabel[(successParcel.locker_size as Size) || selectedSize]}</Datum>
                <Datum label="Station">{campus?.name}</Datum>
              </dl>
            </div>
          </div>
          <Button onClick={startNext} size="xl" className="mt-6 w-full">
            Drop off another parcel
          </Button>
          <Button variant="ghost" onClick={() => navigate('/')} className="mt-2 w-full">
            Finish
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas-base">
      <SampleDataBanner />
      {topBar}

      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-6 pb-32">
        <h1 className="text-2xl font-semibold tracking-[-0.015em] text-fg">{STEP_TITLE[step]}</h1>

        {step === 'campus' && (
          <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Campus">
            {CAMPUSES.map((c) => {
              const info = campusInfo.find((x) => x.id === c.id);
              const free = info ? info.totalLockers - info.activeParcels : undefined;
              return (
                <ChoiceRow
                  key={c.id}
                  selected={campusId === c.id}
                  onClick={() => setCampusId(c.id)}
                  leading={
                    <span className="h-11 w-11 shrink-0 rounded-md bg-canvas-raised flex items-center justify-center text-fg-muted">
                      <MapPin className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                  }
                  title={c.name}
                  subtitle={c.station}
                  trailing={
                    free !== undefined ? (
                      <span className={cn('text-sm tabular-nums whitespace-nowrap', free === 0 ? 'text-status-danger' : 'text-fg-muted')}>
                        {free === 0 ? 'Full' : `${free} free`}
                      </span>
                    ) : null
                  }
                />
              );
            })}
          </div>
        )}

        {step === 'student' && (
          <div className="mt-5">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-fg-subtle" strokeWidth={1.75} aria-hidden="true" />
              <Input
                aria-label="Search by name or room"
                placeholder="Name or room on the label"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                className="h-12 pl-11 text-base"
                autoComplete="off"
              />
            </div>
            <div className="mt-3 space-y-2" role="radiogroup" aria-label="Student">
              {loadingLockers && recipients.length === 0
                ? [1, 2, 3].map((n) => <div key={n} className="h-[4.25rem] rounded-lg skeleton-loading" />)
                : filteredRecipients.map((r) => (
                    <ChoiceRow
                      key={r.id}
                      selected={selectedRecipientId === r.id}
                      onClick={() => setSelectedRecipientId(r.id)}
                      leading={
                        <span className="h-11 w-11 shrink-0 rounded-full bg-canvas-raised flex items-center justify-center text-sm font-semibold text-fg-muted">
                          {initials(r.name)}
                        </span>
                      }
                      title={r.name}
                      subtitle={r.room_number || 'General campus'}
                    />
                  ))}
              {!loadingLockers && filteredRecipients.length === 0 && (
                <p className="py-6 text-center text-sm text-fg-muted">
                  {recipients.length === 0
                    ? 'No students are enrolled at this campus yet.'
                    : `No student matches “${studentQuery}”. Check the name on the label, or hand the parcel to the desk.`}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 'carrier' && (
          <div className="mt-5 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Carrier">
            {COMMON_CARRIERS.map((c) => {
              const active = carrier === c;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCarrier(c)}
                  className={cn(
                    'press h-[4.5rem] px-4 rounded-lg border flex items-center gap-3 text-left',
                    active ? 'bg-accent-muted border-accent' : 'bg-canvas-surface border-border hover:border-border-strong',
                    c === 'Other' && 'col-span-2'
                  )}
                >
                  <span
                    className={cn(
                      'h-9 w-9 shrink-0 rounded-md flex items-center justify-center font-mono text-sm font-semibold',
                      active ? 'bg-accent text-accent-fg' : 'bg-canvas-raised text-fg-muted'
                    )}
                    aria-hidden="true"
                  >
                    {c.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="text-base font-semibold text-fg">{c}</span>
                </button>
              );
            })}
          </div>
        )}

        {step === 'compartment' && (
          <div className="mt-2">
            <p className="text-sm text-fg-muted">
              {isBayFull ? 'All compartments are in use. Hand the parcel to the security desk.' : `${12 - occupiedCount} of 12 free. Pick the smallest door that fits.`}
            </p>
            <div className="mt-4 flex gap-2" role="group" aria-label="Door sizes">
              {(['SMALL', 'MEDIUM', 'LARGE'] as Size[]).map((sz) => {
                const first = Array.from({ length: 12 }, (_, i) => i + 1).find(
                  (n) => sizeOf(n) === sz && !occupiedMap.has(`L-${String(n).padStart(2, '0')}`)
                );
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={!first}
                    onClick={() => {
                      if (!first) return;
                      setSelectedLocker(`L-${String(first).padStart(2, '0')}`);
                      setSelectedSize(sz);
                    }}
                    className={cn(
                      'press flex-1 rounded-md border px-3 py-2 text-left disabled:opacity-40',
                      selectedSize === sz ? 'border-accent bg-accent-muted' : 'border-border bg-canvas-surface'
                    )}
                  >
                    <span className="block text-sm font-semibold text-fg">{sizeLabel[sz]}</span>
                    <span className="block text-xs text-fg-subtle">{first ? sizeHint[sz] : 'None free'}</span>
                  </button>
                );
              })}
            </div>

            {loadingLockers ? (
              <div className="mt-4 h-72 rounded-lg skeleton-loading" />
            ) : (
              <div className="mt-4 rounded-xl bg-canvas-raised p-2" role="radiogroup" aria-label="Compartment">
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 12 }, (_, i) => {
                    const num = i + 1;
                    const id = `L-${num < 10 ? '0' + num : num}`;
                    const size = sizeOf(num);
                    const isOccupied = occupiedMap.has(id);
                    const isSelected = selectedLocker === id;
                    const h = { SMALL: 'h-[4.5rem]', MEDIUM: 'h-[5.5rem]', LARGE: 'h-[6.75rem]' }[size];
                    return (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isOccupied}
                        onClick={() => {
                          setSelectedLocker(id);
                          setSelectedSize(size);
                        }}
                        aria-label={`${id}, ${sizeLabel[size]}, ${isOccupied ? 'in use' : 'free'}`}
                        className={cn(
                          'door rounded p-2 border flex flex-col justify-between text-left min-w-0',
                          h,
                          isOccupied
                            ? 'bg-canvas-surface border-border text-fg-subtle cursor-not-allowed'
                            : isSelected
                            ? 'bg-accent border-accent text-accent-fg'
                            : 'bg-canvas-overlay border-border-muted text-fg hover:border-border-strong'
                        )}
                      >
                        <span className="flex items-center justify-between">
                          <span className="font-mono text-sm font-semibold">{id}</span>
                          {isOccupied && <Lock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />}
                          {isSelected && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}
                        </span>
                        <span className={cn('text-xs', isSelected ? 'text-accent-fg/80' : '')}>{isOccupied ? 'In use' : sizeLabel[size]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <p className="mt-2.5 text-xs text-fg-subtle">Simulated locker hardware.</p>
          </div>
        )}

        {step === 'photo' && (
          <div className="mt-2">
            <p className="text-sm text-fg-muted">The student sees this photo. It is the proof the parcel arrived intact.</p>
            <div className="mt-4">
              <CameraCapture onPhotoSelected={(file: File) => setPhotoFile(file)} selectedFile={photoFile} />
            </div>
            <div className="mt-6">
              <label htmlFor="drop-notes" className="flex items-baseline justify-between mb-1.5">
                <span className="text-sm font-medium text-fg">Note for the student</span>
                <span className="text-xs text-fg-subtle">Optional</span>
              </label>
              <Input
                id="drop-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Fragile, two boxes taped together"
                className="h-12 text-base"
              />
            </div>
          </div>
        )}

        {step === 'review' && (
          <div className="mt-5">
            <Slip
              stub={
                <div>
                  <p className="text-xs text-fg-subtle">Goes into</p>
                  <p className="mt-1 font-mono text-5xl font-semibold text-fg tabular-nums">{selectedLocker}</p>
                  <p className="mt-1 text-sm text-fg-muted">{sizeLabel[selectedSize]} door</p>
                </div>
              }
            >
              <dl className="divide-y divide-border -my-2">
                {(
                  [
                    ['Campus', campus?.name, 'campus'],
                    ['Student', recipient ? `${recipient.name}, ${recipient.room_number || 'general campus'}` : '—', 'student'],
                    ['Carrier', carrier, 'carrier'],
                    ['Photo', photoFile ? 'Attached' : 'Missing', 'photo'],
                    ...(notes.trim() ? [['Note', notes.trim(), 'photo']] : []),
                  ] as Array<[string, string | undefined, Step]>
                ).map(([label, value, target]) => (
                  <div key={label} className="py-2.5 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <dt className="text-xs text-fg-subtle">{label}</dt>
                      <dd className="text-sm text-fg truncate">{value}</dd>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(target)}
                      className="text-sm text-fg-muted hover:text-fg underline underline-offset-4"
                    >
                      Change
                    </button>
                  </div>
                ))}
              </dl>
            </Slip>
            <p className="mt-3 text-sm text-fg-muted">
              Locking the door sends {recipient?.name.replace(/^Student\s+/, '') || 'the student'} a one-time pickup code.
            </p>
          </div>
        )}

        {error && (
          <Notice tone="danger" className="mt-5" icon={<AlertCircle className="h-4 w-4" strokeWidth={2} />}>
            {error}
          </Notice>
        )}
      </main>

      {/* Sticky action bar, thumb reach */}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-canvas-base/95 border-t border-border">
        <div className="max-w-lg mx-auto px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {step === 'review' ? (
            <Button size="xl" className="w-full" onClick={handleDeposit} disabled={loading || !canContinue.review}>
              {loading ? (
                <>
                  <Spinner /> Uploading photo
                </>
              ) : (
                <>
                  <Lock className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  Lock in {selectedLocker}
                </>
              )}
            </Button>
          ) : (
            <Button size="xl" className="w-full" onClick={goNext} disabled={!canContinue[step]}>
              Continue
              <ChevronRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
