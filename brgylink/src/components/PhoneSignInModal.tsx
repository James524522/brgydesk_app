import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  confirmPhoneVerificationCode,
  createPhoneRecaptchaVerifier,
  formatLocalPhNumber,
  isEmbeddedIframe,
  isStandalonePWA,
  normalizePhPhoneNumber,
  sendPhoneVerificationCode,
  signInWithGoogleRedirect,
  type ConfirmationResult,
  type RecaptchaVerifier,
} from '../lib/firebase';
import type { AppLanguage } from '../lib/i18n';

interface PhoneSignInModalProps {
  open: boolean;
  lang: AppLanguage;
  onClose: () => void;
  onSuccess: () => void;
  onStaffGoogleSignIn: () => Promise<void>;
}

function mapPhoneAuthError(err: unknown, isIlo: boolean): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/invalid-phone-number')) {
    return isIlo
      ? 'Saan a balido ti numero ti selpon. Ikabil ti 11 a numero (kas koma: 0917 123 4567).'
      : 'Invalid mobile number. Please enter an 11-digit number (e.g. 0917 123 4567).';
  }
  if (raw.includes('auth/invalid-verification-code')) {
    return isIlo
      ? 'Saan a husto ti 6-digit a code. Kitaen ti SMS ket ikabil manen.'
      : 'The 6-digit code does not match. Please check your SMS and try again.';
  }
  if (raw.includes('auth/code-expired')) {
    return isIlo
      ? 'Nagpaso ti code. Pinduten ti "Ipatulod Manen ti Code" tapno makaawat ti baro.'
      : 'This verification code has expired. Tap "Resend Code" to get a new one.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return isIlo
      ? 'Adu unay a panagpadas ita. Aguray ti sumagmamano a minuto sakbay a padasen manen.'
      : 'Too many attempts right now. Please wait a few minutes before trying again.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return isIlo
      ? 'Saan pay a naluktan ti Phone Login idiay Firebase Console (Authentication → Sign-in method → Phone). Mabalin nga ag-sign in ti admin babaen ti Google iti baba.'
      : 'Phone Sign-In is not yet enabled in Firebase Console (Authentication → Sign-in method → Phone). Barangay staff can still sign in with Google below.';
  }
  if (raw.includes('auth/captcha-check-failed')) {
    return isIlo
      ? 'Saan a nalpas ti beripikasion. Padasen nga ipatulod manen ti code.'
      : 'Security verification did not complete. Please try sending the code again.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return isIlo
      ? `Ti domain a "${host}" ket saan pay a nailista iti Firebase Console → Authentication → Settings → Authorized domains.`
      : `Domain "${host}" is not yet added under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  return isIlo
    ? 'Adda parikut iti panagserrek babaen ti numero. Padasen manen.'
    : 'Unable to complete phone sign-in right now. Please try again.';
}

function getFirebaseErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: string }).code || '');
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/auth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : '';
}

function mapGoogleAuthError(
  err: unknown,
  isIlo: boolean
): { message: string; isUnauthorizedDomain: boolean; showRedirectFallback: boolean } {
  const code = getFirebaseErrorCode(err);
  const host =
    typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  const standalone = isStandalonePWA() && !isEmbeddedIframe();

  if (code === 'auth/unauthorized-domain') {
    return {
      isUnauthorizedDomain: true,
      showRedirectFallback: false,
      message: isIlo
        ? `Ti domain a "${host}" ket masapul nga mainayon pay iti Firebase Console → Authentication → Settings → Authorized domains tapno agandar ti Staff Google Sign-In iti Vercel.`
        : `Domain "${host}" must be added in Firebase Console → Authentication → Settings → Authorized domains before Staff Google Sign-In can work on Vercel.`,
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      isUnauthorizedDomain: false,
      showRedirectFallback: false,
      message: isIlo
        ? 'Saan pay a naluktan ti Google Sign-In idiay Firebase Console (Authentication → Sign-in method → Google).'
        : 'Google Sign-In is not enabled in Firebase Console (Authentication → Sign-in method → Google).',
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      isUnauthorizedDomain: false,
      showRedirectFallback: false,
      message: isIlo
        ? 'Awan ti koneksion iti internet. Kitaen ti Wi-Fi wenno mobile data ket padasen manen.'
        : 'Network error during sign-in. Please check your internet connection and try again.',
    };
  }
  if (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/cancelled-popup-request' ||
    (standalone && code === 'auth/popup-closed-by-user')
  ) {
    return {
      isUnauthorizedDomain: false,
      showRedirectFallback: !isEmbeddedIframe(),
      message: isIlo
        ? 'Naserraan wenno saan a nalpas ti popup iti naka-install nga app. Pinduten ti "Agserrek babaen ti Redirect" iti baba.'
        : 'The sign-in popup was blocked or closed in the installed app. Tap "Continue with Redirect Sign-In" below.',
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      isUnauthorizedDomain: false,
      showRedirectFallback: false,
      message: '',
    };
  }
  return {
    isUnauthorizedDomain: false,
    showRedirectFallback: standalone,
    message: isIlo
      ? `Saan a nalpas ti panagserrek ti staff babaen ti Google${
          code ? ` (${code})` : ''
        }.`
      : `Staff Google sign-in did not complete${code ? ` (${code})` : ''}.`,
  };
}

export function PhoneSignInModal({
  open,
  lang,
  onClose,
  onSuccess,
  onStaffGoogleSignIn,
}: PhoneSignInModalProps) {
  const isIlo = lang === 'ilo';

  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [residentNameInput, setResidentNameInput] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);

  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [staffLoading, setStaffLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [copiedHost, setCopiedHost] = useState(false);

  const recaptchaHostRef = useRef<HTMLDivElement | null>(null);
  const verifierRef = useRef<RecaptchaVerifier | null>(null);

  const clearVerifier = () => {
    if (verifierRef.current) {
      try {
        verifierRef.current.clear();
      } catch {
        // Ignore clear errors if widget was already torn down
      }
      verifierRef.current = null;
    }
    if (recaptchaHostRef.current) {
      recaptchaHostRef.current.innerHTML = '';
    }
  };

  useEffect(() => {
    if (!open) {
      clearVerifier();
      setStep('phone');
      setOtpCode('');
      setConfirmationResult(null);
      setErrorMsg(null);
      setUnauthorizedHost(null);
      setShowRedirectFallback(false);
      setCopiedHost(false);
      setSendingCode(false);
      setVerifyingCode(false);
      setStaffLoading(false);
      setResendCooldown(0);
    }
  }, [open]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const dispatchOtp = async (e164Phone: string) => {
    clearVerifier();
    if (!recaptchaHostRef.current) {
      throw new Error('Verification container missing.');
    }
    // Mount a fresh child div so reCAPTCHA never collides on repeated tries
    const mountNode = document.createElement('div');
    recaptchaHostRef.current.appendChild(mountNode);
    const verifier = createPhoneRecaptchaVerifier(mountNode);
    verifierRef.current = verifier;

    const confirmation = await sendPhoneVerificationCode(e164Phone, verifier);
    setConfirmationResult(confirmation);
    setNormalizedPhone(e164Phone);
    setStep('code');
    setResendCooldown(30);
  };

  const handleSendCode = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const normalized = normalizePhPhoneNumber(phoneInput);
    if (!normalized) {
      setErrorMsg(
        isIlo
          ? 'Ikabil ti umiso nga 11-digit a numero ti selpon (kas koma: 0917 123 4567).'
          : 'Please enter a valid 11-digit mobile number (e.g. 0917 123 4567).'
      );
      return;
    }

    setSendingCode(true);
    try {
      await dispatchOtp(normalized);
    } catch (err) {
      clearVerifier();
      setErrorMsg(mapPhoneAuthError(err, isIlo));
    } finally {
      setSendingCode(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || !normalizedPhone) return;
    setErrorMsg(null);
    setSendingCode(true);
    try {
      await dispatchOtp(normalizedPhone);
    } catch (err) {
      clearVerifier();
      setErrorMsg(mapPhoneAuthError(err, isIlo));
    } finally {
      setSendingCode(false);
    }
  };

  const handleConfirmCode = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanCode = otpCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setErrorMsg(
        isIlo
          ? 'Isurat ti amin nga 6 a numero manipud iti text message.'
          : 'Please enter all 6 digits from your SMS text message.'
      );
      return;
    }
    if (!confirmationResult) {
      setErrorMsg(
        isIlo
          ? 'Agsubli ket ipatulod manen ti verification code.'
          : 'Please go back and request a new verification code.'
      );
      return;
    }

    setVerifyingCode(true);
    try {
      await confirmPhoneVerificationCode(
        confirmationResult,
        cleanCode,
        residentNameInput
      );
      onSuccess();
      onClose();
    } catch (err) {
      setErrorMsg(mapPhoneAuthError(err, isIlo));
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleStaffGoogleClick = async () => {
    setErrorMsg(null);
    setUnauthorizedHost(null);
    setShowRedirectFallback(false);
    setStaffLoading(true);
    try {
      await onStaffGoogleSignIn();
      onSuccess();
      onClose();
    } catch (err) {
      const mapped = mapGoogleAuthError(err, isIlo);
      if (mapped.isUnauthorizedDomain && typeof window !== 'undefined') {
        setUnauthorizedHost(window.location.hostname);
      }
      if (mapped.showRedirectFallback) {
        setShowRedirectFallback(true);
      }
      if (mapped.message) {
        setErrorMsg(mapped.message);
      }
    } finally {
      setStaffLoading(false);
    }
  };

  const handleStaffRedirectClick = async () => {
    setErrorMsg(null);
    setStaffLoading(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      const mapped = mapGoogleAuthError(err, isIlo);
      if (mapped.isUnauthorizedDomain && typeof window !== 'undefined') {
        setUnauthorizedHost(window.location.hostname);
      }
      setErrorMsg(
        mapped.message ||
          (isIlo
            ? 'Saan a nailukat ti Google redirect sign-in.'
            : 'Unable to start Google redirect sign-in.')
      );
      setStaffLoading(false);
    }
  };

  const handleCopyDomain = async () => {
    if (!unauthorizedHost) return;
    try {
      await navigator.clipboard.writeText(unauthorizedHost);
      setCopiedHost(true);
      window.setTimeout(() => setCopiedHost(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-signin-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-900">
              <Phone className="w-4 h-4" />
              <span>
                {isIlo
                  ? 'Nalaka a Panagserrek ti Umili'
                  : 'Easy Mobile Number Sign-In'}
              </span>
            </div>
            <h2
              id="phone-signin-title"
              className="font-display text-xl sm:text-2xl font-bold text-slate-900"
            >
              {step === 'phone'
                ? isIlo
                  ? 'Sumrek Babaen ti Numero ti Selpon'
                  : 'Sign In with Your Mobile Number'
                : isIlo
                ? 'Ikabil ti 6-Digit SMS Code'
                : 'Enter the 6-Digit SMS Code'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isIlo ? 'Irikep' : 'Close dialog'}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'phone' ? (
          <form onSubmit={handleSendCode} className="space-y-5">
            <p className="text-sm text-slate-600 leading-relaxed">
              {isIlo
                ? 'Saanen a masapul ti Gmail wenno password. Ikabil laeng ti numero ti selponmo ket mangipatulodkami ti 6-digit a code iti text.'
                : 'No Gmail or password needed. Enter your mobile number below and we will send a 6-digit code by SMS text.'}
            </p>

            <div className="space-y-2">
              <label
                htmlFor="elder-phone-input"
                className="block text-sm font-semibold text-slate-800"
              >
                {isIlo ? 'Numero ti Selpon' : 'Mobile Number'}
              </label>
              <input
                id="elder-phone-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                autoFocus
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="0917 123 4567"
                className="w-full px-4 py-3.5 text-lg font-mono tracking-wide bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-800"
              />
              <p className="text-xs text-slate-500">
                {isIlo
                  ? 'Kas koma: 0917 123 4567 (automatiko a maikabil ti +63)'
                  : 'Example: 0917 123 4567 (+63 is added automatically)'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="elder-name-input"
                className="block text-xs font-semibold text-slate-700"
              >
                {isIlo
                  ? 'Naganmo (Opsyonal — para kadagiti baro nga umili)'
                  : 'Your Name (Optional — helpful for first-time residents)'}
              </label>
              <input
                id="elder-name-input"
                type="text"
                maxLength={120}
                value={residentNameInput}
                onChange={(e) => setResidentNameInput(e.target.value)}
                placeholder={
                  isIlo ? 'kas koma: Lola Remedios Santos' : 'e.g. Remedios Santos'
                }
                className="w-full px-4 py-3 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-800"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800 leading-relaxed space-y-2"
              >
                <p>{errorMsg}</p>
                {unauthorizedHost && (
                  <button
                    type="button"
                    onClick={handleCopyDomain}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-red-200 text-red-900 font-mono text-[11px] font-semibold hover:bg-red-100/60 cursor-pointer"
                  >
                    {copiedHost ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-700" />
                        <span>{isIlo ? 'Nakopia!' : 'Copied domain'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{unauthorizedHost}</span>
                      </>
                    )}
                  </button>
                )}
                {showRedirectFallback && (
                  <button
                    type="button"
                    disabled={staffLoading}
                    onClick={handleStaffRedirectClick}
                    className="w-full px-3 py-2 rounded-lg bg-blue-900 text-white font-semibold text-xs hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                  >
                    {isIlo
                      ? 'Agserrek babaen ti Redirect (Para Installed App)'
                      : 'Continue with Redirect Sign-In (Installed App)'}
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={sendingCode}
              className="w-full min-h-[48px] px-5 py-3.5 text-base font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {sendingCode ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>
                    {isIlo ? 'Ipatpatulod ti Code...' : 'Sending SMS Code...'}
                  </span>
                </>
              ) : (
                <span>
                  {isIlo
                    ? 'Ipatulod ti Code iti SMS'
                    : 'Send SMS Verification Code'}
                </span>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirmCode} className="space-y-5">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
              {isIlo ? 'Naipatulod ti 6-digit a code iti ' : 'We sent a 6-digit SMS code to '}
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatLocalPhNumber(normalizedPhone)}
              </span>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="elder-otp-input"
                className="block text-sm font-semibold text-slate-800"
              >
                {isIlo
                  ? 'Isurat ti 6-Digit a Code manipud iti Text'
                  : '6-Digit Code from Text Message'}
              </label>
              <input
                id="elder-otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full px-4 py-4 text-2xl font-mono font-bold tracking-[0.35em] text-center bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-800 tabular-nums"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800 leading-relaxed"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={verifyingCode}
              className="w-full min-h-[48px] px-5 py-3.5 text-base font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {verifyingCode ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>
                    {isIlo ? 'Beripikaren...' : 'Verifying Code...'}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  <span>
                    {isIlo ? 'Pasingkedan ken Sumrek' : 'Confirm & Sign In'}
                  </span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between gap-3 pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  clearVerifier();
                  setStep('phone');
                  setOtpCode('');
                  setErrorMsg(null);
                }}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 py-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isIlo ? 'Sukatan ti Numero' : 'Change Number'}</span>
              </button>

              <button
                type="button"
                disabled={resendCooldown > 0 || sendingCode}
                onClick={handleResendCode}
                className="font-semibold text-blue-900 hover:underline py-1.5 disabled:text-slate-400 disabled:no-underline cursor-pointer tabular-nums"
              >
                {resendCooldown > 0
                  ? isIlo
                    ? `Ipatulod manen kalpasan ti ${resendCooldown}s`
                    : `Resend in ${resendCooldown}s`
                  : isIlo
                  ? 'Ipatulod Manen ti Code'
                  : 'Resend Code'}
              </button>
            </div>
          </form>
        )}

        {/* Invisible reCAPTCHA anchor */}
        <div ref={recaptchaHostRef} />

        {/* Clear Staff / Developer Sign-In section */}
        <div className="pt-4 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium text-slate-700">
              {isIlo
                ? 'Staff wenno Debeloper ti Barangay?'
                : 'Barangay Hall Staff or Developer?'}
            </span>
          </div>

          <button
            type="button"
            disabled={staffLoading}
            onClick={handleStaffGoogleClick}
            className="w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {staffLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {staffLoading
                ? isIlo
                  ? 'Sumsumrek...'
                  : 'Signing in with Google...'
                : isIlo
                ? 'Sumrek babaen ti Google (Staff / Manager)'
                : 'Staff Sign-In with Google'}
            </span>
          </button>

          {isStandalonePWA() && !isEmbeddedIframe() && !showRedirectFallback && (
            <button
              type="button"
              disabled={staffLoading}
              onClick={handleStaffRedirectClick}
              className="w-full py-1.5 text-[11px] font-medium text-blue-900 hover:underline cursor-pointer disabled:opacity-50"
            >
              {isIlo
                ? 'Saan nga aglukat ti popup? Usaren ti Redirect Sign-In'
                : 'Popup not opening in installed app? Use Redirect Sign-In'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
