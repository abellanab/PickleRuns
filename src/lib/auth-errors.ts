type AuthErrorLike = { code?: string; status?: number };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Wrong email or password. If you signed up with Google, use the Google button.",
  email_not_confirmed: "Your email isn't confirmed yet. Open the link we sent, or get a new one below.",
  user_already_exists: "That email already has an account. Sign in instead.",
  email_exists: "That email already has an account. Sign in instead.",
  weak_password: "Pick a stronger password with at least 8 characters.",
  same_password: "Pick a password you haven't used here before.",
  email_address_invalid: "Enter a valid email address.",
  validation_failed: "Check your email and password, then try again.",
  over_email_send_rate_limit:
    "We can't send more emails right now. Continue with Google, or try again in an hour.",
  email_address_not_authorized:
    "We couldn't send your confirmation email. Continue with Google instead.",
  over_request_rate_limit: "A lot of people are signing in right now. Wait a minute and try again.",
  signup_disabled: "New accounts are paused right now. Please try again later.",
};

// Codes that mean the project itself is misconfigured or out of quota, not that the visitor erred.
const OPERATOR_CODES = new Set([
  "over_email_send_rate_limit",
  "email_address_not_authorized",
  "over_request_rate_limit",
  "signup_disabled",
]);

export function authErrorMessage(error: AuthErrorLike): string {
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.status === 429) return MESSAGES.over_request_rate_limit;
  return "Something went wrong on our side. Please try again.";
}

export function isOperatorAuthError(error: AuthErrorLike): boolean {
  if (error.code && OPERATOR_CODES.has(error.code)) return true;
  return error.status === 429 || (error.status !== undefined && error.status >= 500);
}
