import { SetPasswordForm } from '@/components/auth/SetPasswordForm';
import { requireOnboardedUser } from '@/lib/auth';
import { copy } from '@/lib/copy';

export const metadata = { title: 'Your password' };

/**
 * Set or change your password: where the "forgot password" email lands, and the profile's
 * "Password" link (Google users can add one to sign in with email or username too).
 */
export default async function PasswordPage() {
  await requireOnboardedUser();
  const t = copy.authPassword;
  return (
    <main className="mx-auto w-full max-w-md pt-4">
      <h1 className="font-display text-2xl font-semibold">{t.pageTitle}</h1>
      <p className="text-muted mt-1 mb-5 text-sm">{t.pageIntro}</p>
      <div className="border-line bg-surface rounded-[var(--radius-card)] border p-4">
        <SetPasswordForm />
      </div>
    </main>
  );
}
