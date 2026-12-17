import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

/**
 * Normalizes Philippine mobile numbers (e.g. 0917 123 4567 or 9171234567)
 * or E.164 international numbers into strict +E.164 format for Firebase Phone Auth.
 * Returns null when the input cannot form a valid mobile number.
 */
export function normalizePhPhoneNumber(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  if (/^09\d{9}$/.test(cleaned)) {
    return `+63${cleaned.slice(1)}`;
  }
  if (/^9\d{9}$/.test(cleaned)) {
    return `+63${cleaned}`;
  }
  if (/^639\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

/**
 * Formats +639171234567 back into familiar local 09171234567 format for display/forms.
 */
export function formatLocalPhNumber(phone: string): string {
  const trimmed = phone.trim();
  if (/^\+639\d{9}$/.test(trimmed)) {
    return `0${trimmed.slice(3)}`;
  }
  return trimmed;
}

export function createPhoneRecaptchaVerifier(
  container: HTMLElement
): RecaptchaVerifier {
  return new RecaptchaVerifier(auth, container, {
    size: 'invisible',
  });
}

export async function sendPhoneVerificationCode(
  phoneE164: string,
  verifier: RecaptchaVerifier
): Promise<ConfirmationResult> {
  return signInWithPhoneNumber(auth, phoneE164, verifier);
}

export async function confirmPhoneVerificationCode(
  confirmationResult: ConfirmationResult,
  verificationCode: string,
  residentDisplayName?: string
): Promise<User> {
  const result = await confirmationResult.confirm(verificationCode.trim());
  const cleanName = residentDisplayName?.trim();
  if (cleanName && cleanName.length >= 2 && !result.user.displayName) {
    try {
      await updateProfile(result.user, { displayName: cleanName.slice(0, 120) });
    } catch {
      // Profile display name update is non-blocking
    }
  }
  return result.user;
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function consumeGoogleRedirectResult(): Promise<{
  user: User | null;
  error: unknown | null;
}> {
  try {
    const result = await getRedirectResult(auth);
    return { user: result?.user ?? null, error: null };
  } catch (error) {
    return { user: null, error };
  }
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code || '')
        : '';
    const msg = err instanceof Error ? err.message : String(err);

    // In an installed standalone PWA (outside iframes), blocked/unsupported popups fall back cleanly to redirect.
    if (
      !isEmbeddedIframe() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        msg.includes('popup-blocked') ||
        msg.includes('operation-not-supported-in-this-environment'))
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export type { ConfirmationResult, RecaptchaVerifier };
