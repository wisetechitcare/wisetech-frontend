import { apiErrorMessage } from '@utils/apiError';

export interface SendForApprovalError {
  title: string;
  message: string;
  /** The drafts on screen may no longer match the server: reload them. */
  reload: boolean;
}

/** No reply, or a gateway answering for the server: the send may or may not have gone through. */
const UNKNOWN_OUTCOME = new Set([502, 503, 504]);

/**
 * What to tell someone whose "Send for Approval" failed. The send is all or nothing on the server, so a refusal
 * means every draft is still a draft. Without an answer we cannot promise that, so we say to check first.
 */
export function sendForApprovalError(error: unknown): SendForApprovalError {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;

  if (status === undefined || UNKNOWN_OUTCOME.has(status)) {
    return {
      title: "Couldn't Confirm the Send",
      message: 'We lost the connection before hearing back. If your expenses are still listed here, send them again.',
      reload: true,
    };
  }

  const title = "Couldn't Send for Approval";
  // 409: the drafts were sent or changed elsewhere, so "still saved" may not be true.
  if (status === 409) {
    return {
      title,
      message: apiErrorMessage(error, 'Your drafts changed while they were being sent. Check the list, then send again.'),
      reload: true,
    };
  }

  const reason = status >= 500
    ? 'Something went wrong on our side. Try again in a moment.'
    : apiErrorMessage(error, 'Refresh the page and try again.');
  return { title, message: `${reason}\nNothing was sent, and your drafts are still saved.`, reload: false };
}
