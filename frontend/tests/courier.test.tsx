import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

vi.mock('../src/services/api', () => ({
  api: {
    getCampuses: vi.fn().mockResolvedValue({ campuses: [] }),
    getRecipients: vi.fn().mockResolvedValue({
      recipients: [{ id: 'u-1', name: 'Rahul Sharma', email: 'r@x.edu', role: 'RECIPIENT', room_number: 'Hostel B-201' }],
    }),
    getKioskPending: vi.fn().mockResolvedValue({ pendingParcels: [{ id: 'p', tracking_code: 'DS-1', status: 'PENDING', locker_number: 'L-01' }] }),
  },
  tokenStorage: { get: () => null, set: () => {}, clear: () => {} },
}));

import { DeliveryDropoff } from '../src/pages/DeliveryDropoff';

describe('Courier drop-off flow', () => {
  it('moves step by step and only continues once each step is answered', async () => {
    render(<DeliveryDropoff />);
    const cont = () => screen.getByRole('button', { name: /continue/i });

    expect(cont()).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('radio', { name: /Fr\. CRCE Bandra/ }));
    expect(cont()).toHaveProperty('disabled', false);
    fireEvent.click(cont());

    expect(screen.getByText('Who is it for?')).toBeDefined();
    await waitFor(() => screen.getByText('Rahul Sharma'));
    expect(cont()).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('radio', { name: /Rahul Sharma/ }));
    fireEvent.click(cont());

    expect(screen.getByText('Which carrier?')).toBeDefined();
    fireEvent.click(screen.getByRole('radio', { name: /Delhivery/ }));
    fireEvent.click(cont());

    // L-01 is occupied, so the first free door (L-02) is pre-selected
    expect(screen.getByText('Pick a compartment')).toBeDefined();
    expect(screen.getByRole('radio', { name: /L-01/ })).toHaveProperty('disabled', true);
    expect(screen.getByRole('radio', { name: /L-02/ }).getAttribute('aria-checked')).toBe('true');
  });
});
