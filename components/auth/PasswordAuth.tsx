'use client';

import { useActionState, useId, useState } from 'react';
import {
  sendPasswordReset,
  signInWithPassword,
  signUpWithPassword,
  type AuthFormState,
} from '@/lib/actions/auth';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import { PASSWORD_MAX, PASSWORD_MIN } from '@/lib/domain/auth';

const t = copy.authPassword;
type Mode = 'signin' | 'signup' | 'forgot';

const field =
  'border-line bg-surface focus:border-primary min-h-12 w-full rounded-[var(--radius-button)] border-2 px-3 text-base outline-none';
const submit =
  'bg-ink text-bg min-h-12 w-full rounded-[var(--radius-button)] px-4 font-bold transition-transform duration-(--dur-tap) active:scale-[0.98] disabled:opacity-60';

function Message({ state }: { state: AuthFormState }) {
  if (state?.error)
    return (
      <p
        role="alert"
        className="bg-skip-soft text-skip rounded-[var(--radius-button)] px-3 py-2 text-sm"
      >
        {state.error}
      </p>
    );
  if (state?.notice)
    return (
      <p
        role="status"
        className="bg-go-soft text-go rounded-[var(--radius-button)] px-3 py-2 text-sm"
      >
        {state.notice}
      </p>
    );
  return null;
}

/** A password box with a show/hide toggle (typing on a phone is easier when you can see it). */
export function PasswordField({
  name,
  label,
  autoComplete,
  hint,
}: {
  name: string;
  label: string;
  autoComplete: 'current-password' | 'new-password';
  hint?: string;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isNew = autoComplete === 'new-password';
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div className="relative mt-1">
        <input
          id={id}
          name={name}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          minLength={isNew ? PASSWORD_MIN : 1}
          maxLength={PASSWORD_MAX}
          className={cn(field, 'pr-14')}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? t.hide : t.show}
          aria-pressed={shown}
          className="text-muted absolute inset-y-0 right-0 flex w-12 items-center justify-center text-lg"
        >
          <span aria-hidden>{shown ? '🙈' : '👁'}</span>
        </button>
      </div>
      {hint ? <p className="text-muted mt-1 text-xs">{hint}</p> : null}
    </div>
  );
}

function SignInForm({ next, onForgot }: { next: string; onForgot: () => void }) {
  const [state, action, pending] = useActionState(signInWithPassword, null);
  const id = useId();
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {t.identifier}
        </label>
        <input
          id={id}
          name="identifier"
          type="text"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={254}
          placeholder={t.identifierPlaceholder}
          className={cn(field, 'mt-1')}
        />
      </div>
      <PasswordField name="password" label={t.password} autoComplete="current-password" />
      <Message state={state} />
      <button type="submit" className={submit} disabled={pending}>
        {pending ? t.signingIn : t.signIn}
      </button>
      <button
        type="button"
        onClick={onForgot}
        className="text-primary min-h-11 text-sm font-semibold"
      >
        {t.forgot}
      </button>
    </form>
  );
}

function SignUpForm() {
  const [state, action, pending] = useActionState(signUpWithPassword, null);
  const id = useId();
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {t.email}
        </label>
        <input
          id={id}
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={254}
          placeholder={t.emailPlaceholder}
          className={cn(field, 'mt-1')}
        />
      </div>
      <PasswordField
        name="password"
        label={t.password}
        autoComplete="new-password"
        hint={t.passwordHint}
      />
      <Message state={state} />
      <button type="submit" className={submit} disabled={pending}>
        {pending ? t.signingUp : t.signUp}
      </button>
    </form>
  );
}

function ForgotForm({ onBack }: { onBack: () => void }) {
  const [state, action, pending] = useActionState(sendPasswordReset, null);
  const id = useId();
  return (
    <form action={action} className="space-y-3">
      <p className="text-muted text-sm">{t.forgotHint}</p>
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {t.identifier}
        </label>
        <input
          id={id}
          name="identifier"
          type="text"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={254}
          placeholder={t.identifierPlaceholder}
          className={cn(field, 'mt-1')}
        />
      </div>
      <Message state={state} />
      <button type="submit" className={submit} disabled={pending}>
        {pending ? t.sending : t.sendReset}
      </button>
      <button
        type="button"
        onClick={onBack}
        className="text-primary min-h-11 text-sm font-semibold"
      >
        ‹ {t.backToSignIn}
      </button>
    </form>
  );
}

/**
 * Email or username + password, under "Continue with Google" on the sign-in page: sign in,
 * create an account (onboarding then asks for a username), or get a reset link.
 */
export function PasswordAuth({ next }: { next: string }) {
  const [mode, setMode] = useState<Mode>('signin');
  return (
    <div>
      <div className="text-muted my-4 flex items-center gap-3 text-xs font-semibold tracking-wider uppercase">
        <span aria-hidden className="bg-line h-px flex-1" />
        {t.or}
        <span aria-hidden className="bg-line h-px flex-1" />
      </div>
      {mode !== 'forgot' ? (
        <div
          role="tablist"
          aria-label={t.tabsLabel}
          className="bg-line/50 mb-3 grid grid-cols-2 gap-1 rounded-full p-1"
        >
          {(['signin', 'signup'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                'min-h-10 rounded-full text-sm font-bold transition-colors duration-(--dur-quick)',
                mode === m ? 'bg-ink text-bg' : 'text-ink',
              )}
            >
              {m === 'signin' ? t.signInTab : t.signUpTab}
            </button>
          ))}
        </div>
      ) : null}
      {mode === 'signin' ? (
        <SignInForm next={next} onForgot={() => setMode('forgot')} />
      ) : mode === 'signup' ? (
        <SignUpForm />
      ) : (
        <ForgotForm onBack={() => setMode('signin')} />
      )}
    </div>
  );
}
