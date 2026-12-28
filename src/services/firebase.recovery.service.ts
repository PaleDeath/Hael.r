import { confirmPasswordReset, sendPasswordResetEmail, verifyPasswordResetCode } from 'firebase/auth';
import { auth } from '../config/firebase';

// Firebase owns delivery, verification and single use. Recovery never starts a session.
export async function requestPasswordLink(email: string) {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    // Older Firebase projects can distinguish missing accounts. Show the same inbox screen.
    const code = (error as { code?: string })?.code;
    if (code !== 'auth/user-not-found' && code !== 'auth/user-disabled') throw error;
  }
}

export function verifyPasswordLink(code: string) {
  return verifyPasswordResetCode(auth, code);
}

export function saveNewPassword(code: string, password: string) {
  return confirmPasswordReset(auth, code, password);
}

// The custom action URL is shared by all Firebase email templates. Keep other
// actions with the default handler, using only this project's configuration.
export function openHostedAction(mode: string, code: string) {
  const { projectId, apiKey } = auth.app.options;
  if (!projectId || !apiKey) return;
  const action = new URL(`https://${projectId}.firebaseapp.com/__/auth/action`);
  action.search = new URLSearchParams({ mode, oobCode: code, apiKey }).toString();
  window.location.replace(action.href);
}
