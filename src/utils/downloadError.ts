import { isSecurityArea, SECURITY_AREAS } from '@services/securityPin';
import { apiErrorMessage } from './apiError';
import { SECURITY_LOCKED_CODE, securityPinBus } from './securityPinBus';

/**
 * Why a file download failed, in words for the person.
 *
 * A request made with `responseType: 'blob'` gets its ERROR body as a Blob too, so the reason the
 * server gave is unreadable to `apiErrorMessage` and to the security-PIN interceptor. This reads it
 * back. When the reason is a locked tab, that tab is also marked locked here: the server has said
 * so, and its PIN screen then shows instead of a page that only looks open.
 */
export async function downloadErrorMessage(error: unknown, fallback: string): Promise<string> {
    const response = (error as any)?.response;
    let data = response?.data;
    if (data instanceof Blob) {
        try {
            data = JSON.parse(await data.text());
        } catch {
            return fallback;
        }
    }

    if (data?.meta?.code === SECURITY_LOCKED_CODE) {
        const area = data.meta.area;
        if (!isSecurityArea(area)) return 'This area is locked. Enter your security PIN, then try again.';
        securityPinBus.markAreaLocked(area);
        return `${SECURITY_AREAS[area]} is locked. Enter your security PIN there, then try again.`;
    }
    return apiErrorMessage({ response: { status: response?.status, data } }, fallback);
}
