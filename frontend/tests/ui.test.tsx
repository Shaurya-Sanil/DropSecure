import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { Button } from '../src/components/ui/Button';
import { StatusBadge } from '../src/components/ui/StatusBadge';
import { SmartLockerGrid } from '../src/components/SmartLockerGrid';
import { CodeInput } from '../src/components/ui/CodeInput';

describe('Design System UI Components', () => {
  it('renders primary button with the accent fill and its contrasting text colour', () => {
    render(<Button>Deposit Parcel</Button>);
    const btn = screen.getByRole('button', { name: /deposit parcel/i });
    expect(btn).toBeDefined();
    expect(btn.className).toContain('bg-accent');
    expect(btn.className).toContain('text-accent-fg');
  });

  it('renders operational status badge with calm indicator', () => {
    render(<StatusBadge status="ONLINE" label="Operational" />);
    const badge = screen.getByText('Operational');
    expect(badge).toBeDefined();
    expect(badge.parentElement?.className).toContain('bg-canvas-raised');
  });

  it('renders pending status badge with its default label', () => {
    render(<StatusBadge status="PENDING" />);
    expect(screen.getByText('Awaiting pickup')).toBeDefined();
  });

  it('renders SmartLockerGrid with one open door and one locked door', () => {
    const mockParcels: any[] = [
      { id: 'p-1', tracking_code: 'DS-TEST-01', status: 'PENDING', locker_number: 'L-01', carrier: 'Amazon' },
      { id: 'p-2', tracking_code: 'DS-TEST-02', status: 'PENDING', locker_number: 'L-02', carrier: 'BlueDart' },
    ];

    render(<SmartLockerGrid activeLocker="L-01" isUnlocked={true} parcels={mockParcels} />);

    // L-01 is open after a successful code
    expect(screen.getByText(/Door open/i)).toBeDefined();
    expect(screen.getByText('1 open')).toBeDefined();

    // L-02 stays locked and shows its parcel
    expect(screen.getByText('1 locked')).toBeDefined();
    expect(screen.getByText('DS-TEST-02')).toBeDefined();
    expect(screen.getByText('10 empty')).toBeDefined();
  });

  it('only selects a locked door on the kiosk; it does not open it before the code', () => {
    const picked: string[] = [];
    const mockParcels: any[] = [
      { id: 'p-2', tracking_code: 'DS-TEST-02', status: 'PENDING', locker_number: 'L-02', carrier: 'BlueDart' },
    ];
    render(<SmartLockerGrid parcels={mockParcels} onSelectLocker={(n) => picked.push(n)} />);
    fireEvent.click(screen.getByRole('button', { name: /L-02/ }));
    expect(picked).toEqual(['L-02']);
    expect(screen.queryByText(/Door open/i)).toBeNull();
  });

  it('keeps the pickup code numeric and six digits long', () => {
    let value = '';
    const { rerender } = render(<CodeInput value={value} onChange={(v) => (value = v)} id="otp" />);
    const input = document.getElementById('otp') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '12a34567' } });
    expect(value).toBe('123456');
    rerender(<CodeInput value={value} onChange={(v) => (value = v)} id="otp" />);
    expect(screen.getAllByText(/^[0-9]$/).length).toBe(6);
  });
});
