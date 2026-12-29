import { ArrowLeft } from 'lucide-react';

interface LegalPageProps {
  type: 'privacy' | 'terms';
  onBack: () => void;
}

export function LegalPages({ type, onBack }: LegalPageProps) {
  const isPrivacy = type === 'privacy';

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex min-h-[40px] items-center gap-2 text-sm text-[#a1a1aa] transition-colors hover:text-[#f5f5f7]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back</span>
      </button>

      <article className="glass-surface rounded-2xl p-7 sm:p-10">
        <p className="text-xs font-medium tracking-[0.14em] text-[#d4af37]">
          NOT3METQ · NOTQSHO Policy
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#f5f5f7]">
          {isPrivacy ? 'Privacy Policy' : 'Terms & AI Premium Verification Policy'}
        </h1>
        <p className="mt-2 text-xs text-[#a1a1aa]">
          Applies to the official NOT3METQ portal operated by NOTQSHO.
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#d4d4d8]">
          {isPrivacy ? (
            <>
              <section>
                <h2 className="font-display text-lg font-medium text-[#f5f5f7]">
                  1. Account Information
                </h2>
                <p className="mt-2">
                  When you sign in using Firebase Authentication (Google or email/password), we
                  store your display name, email address, Firebase UID, account creation timestamp,
                  membership status, and Premium verification status in our PostgreSQL database.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-medium text-[#f5f5f7]">
                  2. Subscription Proof Screenshots
                </h2>
                <p className="mt-2">
                  Screenshots uploaded for AI Premium verification are stored privately and are
                  never published to a public URL or directory. Only you and explicitly authorized
                  portal administrators can view your uploaded proof file through an authenticated
                  API route.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-medium text-[#f5f5f7]">
                  3. Retention & Deletion Controls
                </h2>
                <p className="mt-2">
                  You may permanently delete your uploaded verification screenshot directly from the
                  AI Premium section of your dashboard at any time. Deleting a pending proof removes
                  the stored image bytes from our server immediately.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-medium text-[#f5f5f7]">
                  4. Credentials & Security
                </h2>
                <p className="mt-2">
                  NOT3METQ never asks for your YouTube or Google password. Authentication tokens are
                  verified cryptographically on the backend before any protected data is returned.
                </p>
              </section>
            </>
          ) : (
            <>
              <section>
                <h2 className="font-display text-lg font-medium text-[#f5f5f7]">
                  1. Official Releases
                </h2>
                <p className="mt-2">
                  Official NOT3METQ software releases are distributed exclusively through the
                  official GitHub repository maintained by Yatharth Shrivastava under NOTQSHO.
                  Avoid downloading executables from unofficial mirrors.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-medium text-[#f5f5f7]">
                  2. Manual AI Premium Verification
                </h2>
                <p className="mt-2">
                  Submitting a YouTube subscription screenshot does not automatically grant Premium
                  access. Every submission is reviewed manually by an authorized administrator.
                  Uploaded screenshots are not treated as automatically authentic, and OCR alone is
                  never used to issue codes.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-medium text-[#f5f5f7]">
                  3. Activation Codes & Recheck Policy
                </h2>
                <p className="mt-2">
                  Unique activation codes are generated only after explicit administrator approval
                  and are scoped strictly to the approved account. Premium eligibility may be
                  periodically rechecked under this policy. Accounts are not subjected to automatic
                  permanent bans for changing a subscription status; however, an activation code may
                  be revoked with a recorded reason if eligibility requirements are no longer met.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-medium text-[#f5f5f7]">
                  4. Resubmission After Rejection
                </h2>
                <p className="mt-2">
                  If a verification submission is not approved, any reviewer note will be shown in
                  your dashboard and you may submit updated proof whenever ready.
                </p>
              </section>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
