export const MIN_PASSWORD = 8;

export type FieldName = 'firstName' | 'lastName' | 'email' | 'password' | 'confirmPassword';
export type FieldErrors = Partial<Record<FieldName, string>>;

export function emailError(email: string, invalid: boolean) {
  if (!email.trim()) return 'Enter your email address.';
  if (invalid) return 'Enter an address like name@example.com.';
}

function passwordError(password: string, creating: boolean) {
  if (!password) return creating ? 'Choose a password.' : 'Enter your password.';
  if (creating && password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
}

export function resetErrors(password: string, confirmation: string): FieldErrors {
  const problem = passwordError(password, true);
  if (problem) return { password: problem };
  if (!confirmation) return { confirmPassword: 'Enter the new password again.' };
  if (confirmation !== password) return { confirmPassword: 'The two passwords don’t match.' };
  return {};
}

export function validate(form: FormData, joining: boolean, invalidEmail: boolean) {
  const text = (name: FieldName) => String(form.get(name) ?? '').trim();
  const fields = {
    firstName: text('firstName'),
    lastName: text('lastName'),
    email: text('email'),
    // Spaces can be part of a password, including at either end.
    password: String(form.get('password') ?? ''),
  };
  const errors: FieldErrors = {};
  if (joining) {
    if (!fields.firstName) errors.firstName = 'Enter your first name.';
    if (!fields.lastName) errors.lastName = 'Enter your last name.';
  }
  const email = emailError(fields.email, invalidEmail);
  const password = passwordError(fields.password, joining);
  if (email) errors.email = email;
  if (password) errors.password = password;
  return { fields, errors };
}

const messages: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don’t match. Try again.',
  'auth/wrong-password': 'That email and password don’t match. Try again.',
  'auth/user-not-found': 'That email and password don’t match. Try again.',
  'auth/invalid-email': 'Check your email address and try again.',
  'auth/email-already-in-use': 'There’s already an account with that email. Choose Sign in above.',
  'auth/weak-password': 'Try a longer password.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'We couldn’t connect. Check your connection and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
};

export function authMessage(error: unknown) {
  const code = (error as { code?: string } | null)?.code ?? '';
  return messages[code] ?? 'That didn’t work. Try again in a moment.';
}
