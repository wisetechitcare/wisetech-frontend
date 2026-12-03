/**
 * A random UUID that works everywhere the app runs.
 *
 * `crypto.randomUUID()` exists only in secure contexts (https or localhost). Opened over the
 * LAN (http://192.168.x.x — testing on a phone) it is undefined and throws, which silently broke
 * every button that minted an id. `getRandomValues` has no such restriction.
 */
export const uid = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; // version 4
    b[8] = (b[8] & 0x3f) | 0x80; // RFC 4122 variant
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
