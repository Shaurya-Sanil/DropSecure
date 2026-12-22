import React from 'react';
import { AlertCircle } from 'lucide-react';
import { Button, Spinner } from './ui/Button';
import { Input, Label, Notice } from './ui/Field';
import { CONFIG } from './ui/utils';

export interface DemoAccount {
  name: string;
  detail: string;
  email: string;
  password: string;
}

export const SignInPanel: React.FC<{
  title: string;
  description: string;
  emailLabel: string;
  emailPlaceholder: string;
  email: string;
  password: string;
  onEmail: (v: string) => void;
  onPassword: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  loading: boolean;
  error: string | null;
  demoAccounts?: DemoAccount[];
}> = ({ title, description, emailLabel, emailPlaceholder, email, password, onEmail, onPassword, onSubmit, loading, error, demoAccounts }) => (
  <div className="max-w-md mx-auto mt-4 sm:mt-10">
    <div className="rounded-lg bg-canvas-surface border border-border p-6 sm:p-7">
      <h2 className="text-xl font-semibold text-fg">{title}</h2>
      <p className="text-sm text-fg-muted mt-1">{description}</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <Label htmlFor="signin-email">{emailLabel}</Label>
          <Input
            id="signin-email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => onEmail(e.target.value)}
            placeholder={emailPlaceholder}
          />
        </div>
        <div>
          <Label htmlFor="signin-password">Password</Label>
          <Input
            id="signin-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => onPassword(e.target.value)}
          />
        </div>

        {error && (
          <Notice tone="danger" icon={<AlertCircle className="h-4 w-4" strokeWidth={2} />}>
            {error}
          </Notice>
        )}

        <Button type="submit" size="lg" disabled={loading} className="w-full">
          {loading ? (
            <>
              <Spinner /> Signing in
            </>
          ) : (
            'Sign in'
          )}
        </Button>
      </form>
    </div>

    {CONFIG.IS_DEMO_MODE && demoAccounts && demoAccounts.length > 0 && (
      <div className="mt-5">
        <p className="text-xs text-fg-subtle mb-2">Demo accounts. Choose one to fill the form.</p>
        <div className="grid gap-2">
          {demoAccounts.map((a) => (
            <button
              key={a.email}
              type="button"
              onClick={() => {
                onEmail(a.email);
                onPassword(a.password);
              }}
              className="press text-left px-4 py-3 rounded-md border border-border hover:border-border-strong hover:bg-canvas-surface flex items-center justify-between gap-3"
            >
              <span className="text-sm font-medium text-fg">{a.name}</span>
              <span className="text-xs text-fg-subtle">{a.detail}</span>
            </button>
          ))}
        </div>
      </div>
    )}
  </div>
);
