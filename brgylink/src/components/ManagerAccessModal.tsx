import { useEffect, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Copy, Loader2, Shield, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatLocalPhNumber } from '../lib/firebase';
import type { AppLanguage } from '../lib/i18n';
import type {
  BarangaySettingsRecord,
  ManagerAccessRequestRecord,
} from '../types/barangay';

interface ManagerAccessModalProps {
  open: boolean;
  lang: AppLanguage;
  user: User | null;
  isManager: boolean;
  isDeveloper: boolean;
  pendingRequest: ManagerAccessRequestRecord | null;
  barangaySettings: BarangaySettingsRecord;
  onClose: () => void;
  onOpenSignIn: () => void;
  onSubmitApplication: (payload: {
    applicantName: string;
    roleTitle: string;
    contactInfo: string;
  }) => Promise<void>;
  onCancelApplication: () => Promise<void>;
}

export function ManagerAccessModal({
  open,
  lang,
  user,
  isManager,
  isDeveloper,
  pendingRequest,
  barangaySettings,
  onClose,
  onOpenSignIn,
  onSubmitApplication,
  onCancelApplication,
}: ManagerAccessModalProps) {
  const isIlo = lang === 'ilo';

  const [applicantName, setApplicantName] = useState('');
  const [roleTitle, setRoleTitle] = useState(
    isIlo ? 'Sekretario ti Barangay' : 'Barangay Secretary'
  );
  const [contactInfo, setContactInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    if (!applicantName && user.displayName) {
      setApplicantName(user.displayName);
    }
    if (!contactInfo) {
      setContactInfo(
        user.phoneNumber
          ? formatLocalPhNumber(user.phoneNumber)
          : user.email || ''
      );
    }
  }, [user, applicantName, contactInfo]);

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setCopiedUid(false);
    }
  }, [open]);

  if (!open) return null;

  const handleCopyUid = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (applicantName.trim().length < 2) {
      setErrorMsg(
        isIlo
          ? 'Isurat ti kompleto a naganmo.'
          : 'Please enter your full name.'
      );
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitApplication({
        applicantName,
        roleTitle,
        contactInfo,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isIlo
          ? 'Saan a naipatulod ti kiddaw.'
          : 'Failed to submit application.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPending = async () => {
    setSubmitting(true);
    try {
      await onCancelApplication();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="manager-access-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-blue-900 inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>
                {barangaySettings.barangayName}, {barangaySettings.municipalityProvince}
              </span>
            </p>
            <h2
              id="manager-access-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              {isIlo
                ? 'Akses ti Manager ti Barangay'
                : 'Barangay Manager Access'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isIlo ? 'Irikep' : 'Close'}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed">
              {isIlo
                ? `Sumrekka pay babaen ti numero ti selponmo wenno Google account tapno maka-apply kas Manager ti ${barangaySettings.barangayName}.`
                : 'Sign in first with your mobile number or Google account to request Barangay Manager access from the developer.'}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSignIn();
              }}
              className="w-full px-4 py-3 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl cursor-pointer"
            >
              {isIlo ? 'Sumrek Ita' : 'Sign In First'}
            </button>
          </div>
        ) : isManager ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
            <p className="font-semibold inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>
                {isIlo
                  ? 'Aktibokan kas Manager ti Barangay!'
                  : 'You are active as Barangay Manager!'}
              </span>
            </p>
            <p>
              {isIlo
                ? 'Lukatan ti tab nga "Opisina ti Manager" iti ngato tapno makitam amin a kiddaw dagiti umili.'
                : 'Open the "Manager Desk" tab in the top bar to see all resident requests.'}
            </p>
          </div>
        ) : isDeveloper ? (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-slate-900">
              {isIlo
                ? 'Nakastrekka kas Debeloper ti App'
                : 'Signed in as App Developer'}
            </p>
            <p>
              {isIlo
                ? 'Usaren ti tab a "Debeloper" iti ngato tapno aprobaran dagiti Manager ti Barangay.'
                : 'Use the "Developer" tab in the top bar to approve and manage Barangay Managers.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-600">
                  {isIlo ? 'Ti User ID (UID) mo:' : 'Your User ID (UID):'}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="inline-flex items-center gap-1 font-semibold text-blue-900 hover:underline cursor-pointer"
                >
                  {copiedUid ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{isIlo ? 'Nakopia!' : 'Copied!'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isIlo ? 'Kopiaen ti UID' : 'Copy UID'}</span>
                    </>
                  )}
                </button>
              </div>
              <p className="font-mono text-xs text-slate-900 break-all select-all">
                {user.uid}
              </p>
            </div>

            {pendingRequest ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs text-amber-950">
                <p className="font-semibold">
                  {isIlo
                    ? 'Naipatuloden ti Kiddawmo — Ur-urayen ti Aprobasion ti Debeloper'
                    : 'Request Sent — Waiting for Developer Approval'}
                </p>
                <p className="text-amber-900">
                  {pendingRequest.applicantName} · {pendingRequest.roleTitle}
                </p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCancelPending}
                  className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  {isIlo ? 'Ikkaten ti Aplikasion' : 'Withdraw Application'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isIlo
                    ? 'Ipatulod ti detalye iti baba tapno maaprobaran ti debeloper ti aksesmo a mangkita kadagiti kiddaw dagiti umili.'
                    : 'Submit your details below so the app developer can approve your Barangay Manager access.'}
                </p>

                <div className="space-y-1">
                  <label
                    htmlFor="apply-mgr-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {isIlo ? 'Kompleto a Nagan' : 'Full Name'}
                  </label>
                  <input
                    id="apply-mgr-name"
                    type="text"
                    required
                    maxLength={120}
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder={
                      isIlo ? 'kas koma: Elena D. Cruz' : 'e.g. Elena D. Cruz'
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="apply-mgr-role"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {isIlo ? 'Takem iti Barangay' : 'Barangay Role / Position'}
                  </label>
                  <input
                    id="apply-mgr-role"
                    type="text"
                    required
                    maxLength={80}
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="apply-mgr-contact"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {isIlo ? 'Numero ti Selpon wenno Email' : 'Mobile Number or Email'}
                  </label>
                  <input
                    id="apply-mgr-contact"
                    type="text"
                    maxLength={120}
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs text-red-700 font-medium">{errorMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isIlo
                      ? 'Agkiddaw ti Akses a Manager'
                      : 'Request Manager Access'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
