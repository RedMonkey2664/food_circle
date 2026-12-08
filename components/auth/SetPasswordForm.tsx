'use client';

import { useActionState } from 'react';
import { setNewPassword } from '@/lib/actions/auth';
import { copy } from '@/lib/copy';
import { PasswordField } from './PasswordAuth';

const t = copy.authPassword;

/** Set or change the signed-in account's password (after a reset email, or from the profile). */
export function SetPasswordForm() {
  const [state, action, pending] = useActionState(setNewPassword, null);
  return (
    <form action={action} className="space-y-3">
      <PasswordField
        name="password"
        label={t.newPassword}
        autoComplete="new-password"
        hint={t.passwordHint}
      />
      <PasswordField name="confirm" label={t.confirmPassword} autoComplete="new-password" />
      {state?.error ? (
        <p
          role="alert"
          className="bg-skip-soft text-skip rounded-[var(--radius-button)] px-3 py-2 text-sm"
        >
          {state.error}
        </p>
      ) : null}
      {state?.notice ? (
        <p
          role="status"
          className="bg-go-soft text-go rounded-[var(--radius-button)] px-3 py-2 text-sm"
        >
          {state.notice}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-bg min-h-12 w-full rounded-[var(--radius-button)] px-4 font-bold disabled:opacity-60"
      >
        {pending ? t.saving : t.save}
      </button>
    </form>
  );
}
