import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  ShieldAlert,
  Trash2,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import {
  deleteProofFileApi,
  fetchPrivateProofBlobUrl,
  formatBytes,
  formatDate,
  submitProofImageApi,
} from '../lib/api.ts';
import type { PortalRoute, PremiumState } from '../types/portal.ts';
import premiumEmblemImage from '../assets/images/ai_premium_emblem_1798550961850.jpg';

interface AiPremiumSectionProps {
  premium: PremiumState;
  onRefresh: () => Promise<void>;
  onNavigateLegal: (route: Extract<PortalRoute, 'terms' | 'privacy'>) => void;
}

const YOUTUBE_URL = 'https://youtube.com/@NOWEMPIREOFF';
const PREMIUM_IMG = premiumEmblemImage;
const MAX_CLIENT_BYTES = 5 * 1024 * 1024;

export function AiPremiumSection({
  premium,
  onRefresh,
  onNavigateLegal,
}: AiPremiumSectionProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmationMsg, setConfirmationMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [viewingProofUrl, setViewingProofUrl] = useState<string | null>(null);
  const [loadingProof, setLoadingProof] = useState(false);
  const [resubmitMode, setResubmitMode] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const latest = premium.latestSubmission;
  const activeCode =
    premium.activationCode?.status === 'active' ? premium.activationCode : null;
  const revokedCode =
    premium.activationCode?.status === 'revoked' ? premium.activationCode : null;

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  useEffect(() => {
    return () => {
      if (viewingProofUrl) URL.revokeObjectURL(viewingProofUrl);
    };
  }, [viewingProofUrl]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please select a PNG, JPEG, or WebP screenshot.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setError('Screenshot exceeds the 5 MB limit.');
      e.target.value = '';
      return;
    }

    if (localPreview) URL.revokeObjectURL(localPreview);
    setSelectedFile(file);
    setLocalPreview(URL.createObjectURL(file));
  };

  const handleSubmitProof = async () => {
    if (!selectedFile) {
      setError('Please attach a screenshot showing your subscription status.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await submitProofImageApi(selectedFile);
      setConfirmationMsg(result.message);
      setSelectedFile(null);
      if (localPreview) {
        URL.revokeObjectURL(localPreview);
        setLocalPreview(null);
      }
      setResubmitMode(false);
      setStep(4);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit verification proof.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activeCode?.codeValue) return;
    try {
      await navigator.clipboard.writeText(activeCode.codeValue);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setError('Could not copy automatically. Please highlight and copy the code manually.');
    }
  };

  const handleViewProof = async (submissionId: number) => {
    setError(null);
    setLoadingProof(true);
    try {
      if (viewingProofUrl) URL.revokeObjectURL(viewingProofUrl);
      const url = await fetchPrivateProofBlobUrl(submissionId);
      setViewingProofUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open uploaded proof.');
    } finally {
      setLoadingProof(false);
    }
  };

  const handleDeleteProof = async (submissionId: number) => {
    setError(null);
    setDeletingId(submissionId);
    try {
      await deleteProofFileApi(submissionId);
      if (viewingProofUrl) {
        URL.revokeObjectURL(viewingProofUrl);
        setViewingProofUrl(null);
      }
      setConfirmationMsg(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete uploaded proof.');
    } finally {
      setDeletingId(null);
    }
  };

  const showSubmissionFlow =
    !activeCode &&
    (resubmitMode || !latest || (latest.status === 'pending' && !latest.hasFile));

  return (
    <section aria-labelledby="ai-premium-heading" className="space-y-6">
      {/* Main AI Premium Card */}
      <div className="glass-surface overflow-hidden rounded-2xl">
        {/* Visual Header */}
        <div className="relative h-44 w-full overflow-hidden border-b border-white/[0.08] sm:h-52">
          {!bannerError ? (
            <img
              src={PREMIUM_IMG}
              alt="Geometric dark glass prism refracting gold and crimson light"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="h-full w-full object-cover opacity-85"
            />
          ) : (
            <div
              aria-hidden="true"
              className="h-full w-full bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.22),rgba(10,10,14,1)_72%)]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f] via-[#0b0b0f]/55 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 sm:left-8 sm:right-8">
            <p className="text-xs font-medium tracking-[0.16em] text-[#d4af37]">
              Manual Subscription Verification
            </p>
            <h2
              id="ai-premium-heading"
              className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-[#f5f5f7] sm:text-3xl"
            >
              AI Premium
            </h2>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <p className="max-w-3xl text-sm leading-relaxed text-[#d4d4d8]">
            Request AI Premium eligibility by subscribing to the official YouTube channel and
            uploading a subscription screenshot for team review. Activation codes are issued only
            after manual administrator approval—never automatically.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 px-4 py-3 text-xs text-[#fecaca]"
            >
              {error}
            </div>
          )}

          {/* Approved State with Unique Backend-Issued Code */}
          {activeCode && activeCode.codeValue && (
            <div className="mt-7 rounded-2xl border border-[#d4af37]/35 bg-[#d4af37]/[0.07] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-[#f5c542]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold">
                    AI Premium Approved
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#d4d4d8] tabular-nums">
                  Issued {formatDate(activeCode.createdAt)}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#d4d4d8]">
                Your unique activation code is visible only to your account. Keep it confidential.
              </p>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <code className="flex-1 rounded-xl border border-[#d4af37]/30 bg-black/60 px-4 py-3 font-mono text-base font-medium tracking-[0.14em] text-[#fef3c7] select-all sm:text-lg">
                  {activeCode.codeValue}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="btn-gold-glow inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold whitespace-nowrap"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Revoked Notice */}
          {revokedCode && !activeCode && (
            <div className="mt-6 rounded-2xl border border-[#dc2626]/40 bg-[#dc2626]/10 p-5">
              <div className="flex items-center gap-2 text-[#fca5a5]">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold">
                  Previous Activation Code Revoked ({revokedCode.codeMasked})
                </h3>
              </div>
              {revokedCode.revokedReason && (
                <p className="mt-2 text-xs text-[#fecaca]">
                  Reason: {revokedCode.revokedReason}
                </p>
              )}
              <p className="mt-2 text-xs text-[#d4d4d8]">
                You may review our eligibility policy and submit fresh proof if eligible.
              </p>
            </div>
          )}

          {/* Pending State */}
          {!activeCode && latest && latest.status === 'pending' && latest.hasFile && !resubmitMode && (
            <div className="mt-7 rounded-2xl border border-[#d4af37]/30 bg-white/[0.03] p-6">
              <p className="text-xs font-medium tracking-[0.14em] text-[#f5c542]">
                Step 4 · Review Status: Pending
              </p>
              <h3 className="mt-1.5 font-display text-xl font-semibold text-[#f5f5f7]">
                Proof Submitted for Manual Review
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#d4d4d8]">
                {confirmationMsg ||
                  'Your proof has been submitted. Our team will review it. Premium activation is not automatic.'}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#a1a1aa]">
                <span className="font-mono">{latest.originalFilename}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatBytes(latest.fileSizeBytes)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Submitted {formatDate(latest.createdAt)}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleViewProof(latest.id)}
                  disabled={loadingProof}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-[#f5f5f7] whitespace-nowrap hover:border-[#d4af37]/50 disabled:opacity-50"
                >
                  {loadingProof ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Eye className="h-3.5 w-3.5 text-[#d4af37]" />
                  )}
                  <span>View Uploaded Proof</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteProof(latest.id)}
                  disabled={deletingId === latest.id}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 px-4 py-2 text-xs font-medium text-[#fca5a5] whitespace-nowrap hover:border-[#ef4444]/60 hover:bg-[#dc2626]/20 disabled:opacity-50"
                >
                  {deletingId === latest.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>Delete Uploaded Proof</span>
                </button>
              </div>
            </div>
          )}

          {/* Rejected State */}
          {!activeCode && latest && latest.status === 'rejected' && !resubmitMode && (
            <div className="mt-7 rounded-2xl border border-[#dc2626]/40 bg-[#dc2626]/10 p-6">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#fca5a5]">
                VERIFICATION NOT APPROVED
              </p>
              <h3 className="mt-1.5 font-display text-xl font-semibold text-[#f5f5f7]">
                Submission could not be verified
              </h3>
              <p className="mt-2 text-sm text-[#fecaca]">
                {latest.reviewNote
                  ? `Reviewer note: ${latest.reviewNote}`
                  : 'No additional reviewer note was provided. Please ensure your screenshot clearly displays your subscription status.'}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setResubmitMode(true);
                    setStep(1);
                    setError(null);
                  }}
                  className="btn-gold-glow inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold whitespace-nowrap"
                >
                  <span>Submit New Proof</span>
                </button>
                {latest.hasFile && (
                  <button
                    type="button"
                    onClick={() => handleDeleteProof(latest.id)}
                    disabled={deletingId === latest.id}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-black/40 px-4 py-2 text-xs font-medium text-[#d4d4d8] whitespace-nowrap hover:border-[#dc2626]/40 hover:text-[#fecaca]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Old Proof</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Step-by-Step Submission Wizard */}
          {showSubmissionFlow && (
            <div className="mt-8 space-y-6">
              {/* Step Progress Bar */}
              <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Verification steps">
                {[
                  { num: 1 as const, label: '01. Subscribe' },
                  { num: 2 as const, label: '02. Confirm' },
                  { num: 3 as const, label: '03. Upload Proof' },
                  { num: 4 as const, label: '04. Team Review' },
                ].map((item) => {
                  const active = step === item.num;
                  const done = step > item.num;
                  return (
                    <li
                      key={item.num}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#d4af37]/60 bg-[#d4af37]/12 text-[#fef3c7]'
                          : done
                            ? 'border-white/15 bg-white/[0.06] text-[#d4d4d8]'
                            : 'border-white/[0.07] bg-black/30 text-[#71717a]'
                      }`}
                    >
                      {item.label}
                    </li>
                  );
                })}
              </ol>

              {/* Step 1 */}
              {step === 1 && (
                <div className="border-t border-white/[0.08] pt-6">
                  <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">
                    Step 1 — Subscribe to the Official Channel
                  </h3>
                  <p className="mt-1.5 text-sm text-[#a1a1aa]">
                    Open the official YouTube channel in a new tab and subscribe, then return here
                    to proceed.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <a
                      href={YOUTUBE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setStep(2)}
                      className="inline-flex min-h-[46px] items-center gap-2.5 rounded-xl border border-[#ef4444]/50 bg-[#dc2626]/20 px-6 py-2.5 text-sm font-semibold text-[#fecaca] whitespace-nowrap transition-colors hover:bg-[#dc2626]/35"
                    >
                      <Youtube className="h-4 w-4 text-[#ef4444]" aria-hidden="true" />
                      <span>Subscribe to Official Channel</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex min-h-[46px] items-center rounded-xl border border-white/15 px-5 py-2.5 text-sm text-[#d4d4d8] whitespace-nowrap hover:border-white/30 hover:text-[#f5f5f7]"
                    >
                      Continue to Step 2
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2 */}
              {step === 2 && (
                <div className="border-t border-white/[0.08] pt-6">
                  <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">
                    Step 2 — Confirm Your Subscription
                  </h3>
                  <p className="mt-1.5 text-sm text-[#a1a1aa]">
                    Confirm that you have subscribed to <strong className="text-[#f5f5f7]">@NOWEMPIREOFF</strong>.
                    In the next step you will upload a screenshot for manual review.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="btn-gold-glow inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>I Have Subscribed</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex min-h-[46px] items-center rounded-xl border border-white/15 px-5 py-2.5 text-sm text-[#a1a1aa] whitespace-nowrap hover:text-[#f5f5f7]"
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3 */}
              {step === 3 && (
                <div className="border-t border-white/[0.08] pt-6">
                  <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">
                    Step 3 — Upload Subscription Screenshot
                  </h3>
                  <p className="mt-1.5 text-sm text-[#a1a1aa]">
                    Attach a clear PNG, JPEG, or WebP screenshot (max 5 MB). Screenshots are stored
                    privately and never shared publicly. You can delete your proof at any time.
                  </p>

                  <input
                    ref={fileInputRef}
                    id="proof-image-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="sr-only"
                  />

                  <div className="mt-5">
                    <label
                      htmlFor="proof-image-input"
                      className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-black/40 px-6 py-8 text-center transition-colors hover:border-[#d4af37]/50 hover:bg-white/[0.03]"
                    >
                      <Upload className="h-7 w-7 text-[#d4af37]" aria-hidden="true" />
                      <span className="mt-3 text-sm font-medium text-[#f5f5f7]">
                        {selectedFile ? selectedFile.name : 'Choose a screenshot image'}
                      </span>
                      <span className="mt-1 text-xs text-[#a1a1aa]">
                        {selectedFile
                          ? `${formatBytes(selectedFile.size)} · Click to replace`
                          : 'PNG, JPEG, or WebP · Up to 5 MB'}
                      </span>
                    </label>
                  </div>

                  {localPreview && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/60 p-2">
                      <img
                        src={localPreview}
                        alt="Selected subscription screenshot preview"
                        className="max-h-64 w-full rounded-lg object-contain"
                      />
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={!selectedFile || submitting}
                      onClick={handleSubmitProof}
                      className="btn-gold-glow inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{submitting ? 'Submitting...' : 'Submit Proof for Review'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      disabled={submitting}
                      className="inline-flex min-h-[46px] items-center rounded-xl border border-white/15 px-5 py-2.5 text-sm text-[#a1a1aa] whitespace-nowrap hover:text-[#f5f5f7]"
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Policy & Privacy Transparency Note */}
          <div className="mt-8 border-t border-white/[0.08] pt-5 text-xs leading-relaxed text-[#a1a1aa]">
            <p>
              Uploaded screenshots are reviewed manually by authorized NOTQSHO administrators and
              are not automatically verified as authentic. Premium eligibility may be periodically
              rechecked under our published{' '}
              <button
                type="button"
                onClick={() => onNavigateLegal('terms')}
                className="text-[#f5c542] hover:underline"
              >
                Verification Policy
              </button>
              . Changing your subscription does not trigger an automatic permanent ban. Learn how
              uploads are protected and deleted in our{' '}
              <button
                type="button"
                onClick={() => onNavigateLegal('privacy')}
                className="text-[#f5c542] hover:underline"
              >
                Privacy Policy
              </button>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Submission History (when proofs exist) */}
      {premium.submissions.length > 0 && (
        <div className="glass-surface rounded-2xl p-6 sm:p-8">
          <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">
            Submission History
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-[#a1a1aa]">
                  <th className="pb-3 pr-4">Date</th>
                  <th className="pb-3 pr-4">File</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Review Note</th>
                  <th className="pb-3 text-right">Proof</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {premium.submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-mono text-[#a1a1aa] tabular-nums">
                      {formatDate(sub.createdAt)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#d4d4d8]">
                      {sub.hasFile ? sub.originalFilename : 'Deleted by user'}
                    </td>
                    <td className="py-3 pr-4 font-medium">
                      <span
                        className={
                          sub.status === 'approved'
                            ? 'text-[#f5c542]'
                            : sub.status === 'rejected'
                              ? 'text-[#fca5a5]'
                              : 'text-[#d4d4d8]'
                        }
                      >
                        {sub.status.charAt(0).toUpperCase() + sub.status.slice(1)}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[#a1a1aa]">{sub.reviewNote || '—'}</td>
                    <td className="py-3 text-right">
                      {sub.hasFile ? (
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleViewProof(sub.id)}
                            className="text-[#f5c542] hover:underline"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === sub.id}
                            onClick={() => handleDeleteProof(sub.id)}
                            className="text-[#fca5a5] hover:underline disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <span className="text-[#71717a]">Removed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Private Proof Preview Modal */}
      {viewingProofUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Private verification screenshot preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="glass-surface relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium text-[#f5f5f7]">Private Proof Screenshot</p>
              <button
                type="button"
                aria-label="Close screenshot preview"
                onClick={() => {
                  URL.revokeObjectURL(viewingProofUrl);
                  setViewingProofUrl(null);
                }}
                className="rounded-lg p-1.5 text-[#a1a1aa] hover:bg-white/10 hover:text-[#f5f5f7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={viewingProofUrl}
              alt="Uploaded verification proof"
              className="max-h-[75vh] w-full rounded-xl bg-black/70 object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
}
