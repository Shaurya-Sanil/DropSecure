import React, { useState, useEffect } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { Button, Spinner } from '../components/ui/Button';
import { Label, Notice, Select, Input } from '../components/ui/Field';
import { Slip, Datum } from '../components/ui/Slip';
import { cn } from '../components/ui/utils';
import { api } from '../services/api';
import { User, Parcel } from '../types';
import { CameraCapture } from '../components/CameraCapture';
import { AlertCircle, Lock, Check } from 'lucide-react';

const CAMPUSES = [
  { id: 'CAMPUS-BANDRA', name: 'Fr. CRCE Bandra' },
  { id: 'CAMPUS-VASHI', name: 'Fr. CRIT Vashi' },
  { id: 'CAMPUS-NERUL', name: 'Agnel Nerul' },
];

const COMMON_CARRIERS = ['Amazon', 'BlueDart', 'Delhivery', 'Swiggy', 'Flipkart', 'DTDC', 'Other'];

const sizeOf = (n: number): 'SMALL' | 'MEDIUM' | 'LARGE' => (n <= 4 ? 'SMALL' : n <= 8 ? 'MEDIUM' : 'LARGE');
const sizeLabel = { SMALL: 'Small', MEDIUM: 'Medium', LARGE: 'Large' };

const Section: React.FC<{ title: string; hint?: string; children: React.ReactNode }> = ({ title, hint, children }) => (
  <section className="py-6 first:pt-0 border-b border-border last:border-b-0">
    <div className="flex items-baseline justify-between gap-3 mb-4">
      <h2 className="text-base font-semibold text-fg">{title}</h2>
      {hint && <span className="text-xs text-fg-subtle">{hint}</span>}
    </div>
    {children}
  </section>
);

export const DeliveryDropoff: React.FC = () => {
  const [recipients, setRecipients] = useState<User[]>([]);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>('');
  const [campusId, setCampusId] = useState<string>('CAMPUS-BANDRA');
  const [carrier, setCarrier] = useState<string>('Amazon');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [successParcel, setSuccessParcel] = useState<Parcel | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [pendingParcels, setPendingParcels] = useState<Parcel[]>([]);
  const [loadingLockers, setLoadingLockers] = useState<boolean>(false);
  const [selectedLocker, setSelectedLocker] = useState<string>('L-01');
  const [selectedSize, setSelectedSize] = useState<'SMALL' | 'MEDIUM' | 'LARGE'>('SMALL');

  useEffect(() => {
    loadCampusData();
  }, [campusId]);

  const loadCampusData = async () => {
    try {
      setLoadingLockers(true);
      const [recipientsRes, pendingRes] = await Promise.all([
        api.getRecipients(campusId),
        api.getKioskPending(campusId),
      ]);

      setRecipients(recipientsRes.recipients);
      setSelectedRecipientId(recipientsRes.recipients.length > 0 ? recipientsRes.recipients[0].id : '');

      const activePending = pendingRes.pendingParcels || [];
      setPendingParcels(activePending);

      // Auto-assign the first free compartment
      const occupiedSet = new Set(activePending.map((p) => (p.locker_number || '').trim().toUpperCase()));
      for (let i = 1; i <= 12; i++) {
        const id = `L-${i < 10 ? '0' + i : i}`;
        if (!occupiedSet.has(id)) {
          setSelectedLocker(id);
          setSelectedSize(sizeOf(i));
          break;
        }
      }
    } catch (err) {
      console.error('Failed to load campus data:', err);
    } finally {
      setLoadingLockers(false);
    }
  };

  const occupiedMap = new Map<string, Parcel>();
  pendingParcels.forEach((p) => occupiedMap.set((p.locker_number || '').trim().toUpperCase(), p));

  const occupiedCount = occupiedMap.size;
  const isBayFull = occupiedCount >= 12;
  const recipient = recipients.find((r) => r.id === selectedRecipientId);
  const campusName = CAMPUSES.find((c) => c.id === campusId)?.name;

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecipientId) {
      setError('Choose the student this parcel is for.');
      return;
    }
    if (!photoFile) {
      setError('Add a photo of the parcel before confirming. It is the proof of drop-off.');
      return;
    }
    if (isBayFull) {
      setError('All 12 compartments at this station are full. Hand the parcel to the security desk.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // 1. Presigned upload URL, 2. upload straight to storage, 3. register parcel in the chosen compartment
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
      setPhotoFile(null);
      setNotes('');
      loadCampusData();
    } catch (err: any) {
      setError(err.message || 'Deposit failed. Check the connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSuccessParcel(null);
    setError(null);
    loadCampusData();
  };

  if (successParcel) {
    return (
      <AppShell portalName="Courier drop-off" portalDescription="Parcel registered. The student has been sent a pickup code." width="narrow">
        <div className="slip-print">
          <Slip
            stub={
              <div>
                <p className="text-xs text-fg-subtle">Locked in</p>
                <p className="mt-1 font-mono text-4xl font-semibold text-fg tabular-nums">
                  {successParcel.locker_number || selectedLocker}
                </p>
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-fg-muted">
                  <Lock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  Door latched
                </p>
              </div>
            }
          >
            <h2 className="text-xl font-semibold text-fg">Drop-off recorded</h2>
            <p className="text-sm text-fg-muted mt-1">
              {successParcel.recipient_name || recipient?.name || 'The student'} will get the pickup code by email and SMS.
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3">
              <Datum label="Tracking code" mono>
                {successParcel.tracking_code}
              </Datum>
              <Datum label="Carrier">{successParcel.carrier}</Datum>
              <Datum label="Compartment">
                {sizeLabel[(successParcel.locker_size as 'SMALL') || selectedSize] || successParcel.locker_size}
              </Datum>
              <Datum label="Station">{campusName}</Datum>
            </dl>
            <Button onClick={handleReset} size="lg" className="mt-6 w-full sm:w-auto">
              Drop off another parcel
            </Button>
          </Slip>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      portalName="Courier drop-off"
      portalDescription="Register a parcel at the gate. No sign-in needed."
    >
      <form onSubmit={handleDeposit} className="grid lg:grid-cols-[minmax(0,1fr)_21rem] gap-8 lg:gap-10 items-start">
        <div className="rounded-lg bg-canvas-surface border border-border p-5 sm:p-6">
          <Section title="Delivery">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="drop-campus">Campus</Label>
                <Select id="drop-campus" value={campusId} onChange={(e) => setCampusId(e.target.value)}>
                  {CAMPUSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="drop-recipient" hint={recipients.length ? `${recipients.length} enrolled` : undefined}>
                  Student
                </Label>
                <Select
                  id="drop-recipient"
                  value={selectedRecipientId}
                  onChange={(e) => setSelectedRecipientId(e.target.value)}
                  disabled={recipients.length === 0}
                >
                  {recipients.length === 0 ? (
                    <option value="">No students enrolled at this campus</option>
                  ) : (
                    recipients.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} · {r.room_number || 'General campus'}
                      </option>
                    ))
                  )}
                </Select>
              </div>
            </div>

            <fieldset className="mt-5">
              <legend className="text-sm font-medium text-fg mb-1.5">Carrier</legend>
              <div className="flex flex-wrap gap-2">
                {COMMON_CARRIERS.map((c) => {
                  const active = carrier === c;
                  return (
                    <label
                      key={c}
                      className={cn(
                        'press cursor-pointer h-10 px-3.5 inline-flex items-center rounded border text-sm font-medium',
                        active
                          ? 'bg-accent-subtle border-accent text-fg'
                          : 'bg-canvas-base border-border-muted text-fg-muted hover:text-fg hover:border-border-strong'
                      )}
                    >
                      <input
                        type="radio"
                        name="carrier"
                        value={c}
                        checked={active}
                        onChange={() => setCarrier(c)}
                        className="sr-only"
                      />
                      {c}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </Section>

          <Section
            title="Compartment"
            hint={isBayFull ? 'Station full' : `${12 - occupiedCount} of 12 free`}
          >
            {loadingLockers ? (
              <div className="grid grid-cols-4 gap-1.5">
                {Array.from({ length: 12 }, (_, i) => (
                  <div key={i} className="h-[4.25rem] rounded-[3px] skeleton-loading" />
                ))}
              </div>
            ) : (
              <div className="rounded-lg bg-canvas-raised p-1.5" role="radiogroup" aria-label="Compartment">
                <div className="grid grid-cols-4 gap-1.5">
                  {Array.from({ length: 12 }, (_, i) => {
                    const num = i + 1;
                    const id = `L-${num < 10 ? '0' + num : num}`;
                    const size = sizeOf(num);
                    const occupying = occupiedMap.get(id);
                    const isOccupied = Boolean(occupying);
                    const isSelected = selectedLocker === id;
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
                        aria-label={`${id}, ${sizeLabel[size]}, ${isOccupied ? 'occupied' : 'free'}`}
                        className={cn(
                          'door rounded-[3px] border p-2 text-left flex flex-col justify-between h-[4.25rem] min-w-0',
                          isOccupied
                            ? 'bg-canvas-surface border-border text-fg-subtle cursor-not-allowed'
                            : isSelected
                            ? 'bg-accent-subtle border-accent text-fg'
                            : 'bg-canvas-overlay border-border-muted text-fg hover:border-border-strong'
                        )}
                      >
                        <span className="flex items-center justify-between gap-1">
                          <span className={cn('font-mono text-sm font-semibold', isOccupied ? 'text-fg-subtle' : 'text-fg')}>
                            {id}
                          </span>
                          {isSelected && <Check className="h-4 w-4 text-accent" strokeWidth={2.5} aria-hidden="true" />}
                          {isOccupied && <Lock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />}
                        </span>
                        <span className="text-xs truncate">{isOccupied ? 'In use' : sizeLabel[size]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <p className="mt-2.5 text-xs text-fg-subtle">Rows are small, medium and large doors. Simulated hardware.</p>
          </Section>

          <Section title="Proof of drop-off">
            <CameraCapture onPhotoSelected={(file: File) => setPhotoFile(file)} selectedFile={photoFile} />
            <div className="mt-5">
              <Label htmlFor="drop-notes" hint="Optional">
                Note for the student
              </Label>
              <Input
                id="drop-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Envelope, fragile, two boxes taped together"
              />
            </div>
          </Section>
        </div>

        {/* Summary and confirm */}
        <aside className="lg:sticky lg:top-6 space-y-3">
          <div className="rounded-lg border border-border-muted bg-canvas-surface">
            <div className="p-5 border-b border-dashed border-border-strong">
              <p className="text-xs text-fg-subtle">Compartment</p>
              <p className="font-mono text-4xl font-semibold text-fg tabular-nums mt-1">{isBayFull ? '—' : selectedLocker}</p>
              <p className="text-sm text-fg-muted mt-1">{sizeLabel[selectedSize]} door · {campusName}</p>
            </div>
            <dl className="p-5 space-y-3">
              <Datum label="For">{recipient ? `${recipient.name}, ${recipient.room_number || 'general campus'}` : 'No student chosen'}</Datum>
              <Datum label="Carrier">{carrier}</Datum>
              <Datum label="Photo">
                {photoFile ? <span className="text-status-success">Attached</span> : <span className="text-fg-subtle">Not added yet</span>}
              </Datum>
            </dl>
          </div>

          {error && (
            <Notice tone="danger" icon={<AlertCircle className="h-4 w-4" strokeWidth={2} />}>
              {error}
            </Notice>
          )}

          <Button
            type="submit"
            size="xl"
            disabled={loading || !photoFile || !selectedRecipientId || isBayFull}
            className="w-full"
          >
            {loading ? (
              <>
                <Spinner /> Uploading photo
              </>
            ) : (
              `Lock in ${selectedLocker}`
            )}
          </Button>
          {!photoFile && !loading && (
            <p className="text-xs text-fg-subtle text-center">Add the photo to enable confirm.</p>
          )}
        </aside>
      </form>
    </AppShell>
  );
};
