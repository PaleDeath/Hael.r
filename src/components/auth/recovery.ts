const otherActions = ['verifyEmail', 'recoverEmail', 'verifyAndChangeEmail', 'revertSecondFactorAddition', 'signIn'];

export function readEmailAction(search: string) {
  const params = new URLSearchParams(search);
  const mode = params.get('mode');
  const code = params.get('oobCode');
  if (!code?.trim() || params.getAll('oobCode').length !== 1 || params.getAll('mode').length > 1) return null;
  if (mode === 'resetPassword' || mode === null) return { kind: 'reset' as const, code };
  if (otherActions.includes(mode)) return { kind: 'other' as const, mode, code };
  return null;
}

export function lostLink(error: unknown) {
  const code = (error as { code?: string })?.code;
  return code === 'auth/expired-action-code' || code === 'auth/invalid-action-code'
    || code === 'auth/user-disabled' || code === 'auth/user-not-found';
}

export function recoveryMessage(error: unknown) {
  switch ((error as { code?: string })?.code) {
    case 'auth/too-many-requests':
    case 'auth/quota-exceeded':
      return 'There have been too many requests. Wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'We couldn’t connect. Check your connection and try again.';
    case 'auth/invalid-email':
      return 'Check your email address and try again.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'Choose a longer password with a mix of letters, numbers and symbols.';
    default:
      return 'We couldn’t finish that step. Try again in a moment.';
  }
}
