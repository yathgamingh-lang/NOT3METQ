import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  linkWithCredential,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut,
  type UserCredential,
  type User,
  type OAuthCredential,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
export const githubAuthProvider = new GithubAuthProvider();
githubAuthProvider.addScope('user:email');
let pendingGitHubCredential: OAuthCredential | null = null;

function isAccountExistsWithDifferentCredential(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error &&
    (error as { code: unknown }).code === 'auth/account-exists-with-different-credential';
}

async function linkPendingGitHubCredential(user: User): Promise<void> {
  if (!pendingGitHubCredential) return;
  await linkWithCredential(user, pendingGitHubCredential);
  pendingGitHubCredential = null;
}

export const signInWithGoogle = async (): Promise<UserCredential> => {
  const result = await signInWithPopup(auth, googleAuthProvider);
  await linkPendingGitHubCredential(result.user);
  return result;
};

export const signInWithGitHub = async (): Promise<UserCredential> => {
  try {
    return await signInWithPopup(auth, githubAuthProvider);
  } catch (error) {
    if (isAccountExistsWithDifferentCredential(error)) {
      pendingGitHubCredential = GithubAuthProvider.credentialFromError(
        error as Parameters<typeof GithubAuthProvider.credentialFromError>[0],
      );
    }
    throw error;
  }
};

export const loginWithEmail = async (email: string, password: string): Promise<UserCredential> => {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  await linkPendingGitHubCredential(result.user);
  return result;
};

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<UserCredential> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) {
    await updateProfile(credential.user, { displayName: name.trim() });
  }
  return credential;
}

export const requestPasswordReset = (email: string): Promise<void> =>
  sendPasswordResetEmail(auth, email.trim());

export const logOut = (): Promise<void> => signOut(auth);

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to continue.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in prompt is already active.';
    case 'auth/popup-blocked':
      return 'Browser blocked the sign-in popup. Please allow popups for this site and retry.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled in Firebase Console. Use Google Sign-In or enable Email/Password under Firebase Authentication → Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email address or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Try signing in instead.';
    case 'auth/account-exists-with-different-credential':
      return 'This email already has a NOT3METQ account with another sign-in method. Sign in below using the same Google account or email and password; GitHub will then be linked to that account.';
    case 'auth/credential-already-in-use':
      return 'This GitHub account is already linked to another NOT3METQ account. Sign in to the account it is linked to.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting authentication service. Please check your connection.';
    default:
      return error instanceof Error
        ? error.message
        : 'Authentication failed. Please try again.';
  }
}
