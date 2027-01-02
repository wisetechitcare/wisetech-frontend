import type { InboxSegment } from './inbox-rows';

/**
 * Named for what is in them, in the words someone would use out loud.
 *
 * A label has to survive being read by a person who has never seen this screen and does not know
 * what an "instance", a "step" or a "query" is. So: who is holding it right now. `hint` says the
 * rest under the active tab rather than leaving it to be inferred.
 */
export const SEGMENTS: Array<{ key: InboxSegment; label: string; hint: string; blank: string }> = [
    {
        key: 'mine',
        label: 'Waiting for You',
        hint: 'Yours to deal with — requests to approve or reject, and questions asked about your own expenses.',
        blank: 'Nothing is waiting for you.',
    },
    {
        key: 'awaiting',
        label: 'With Someone Else',
        hint: 'Nothing for you to do yet — requests you sent in, and ones you have already passed on.',
        blank: 'Nothing is with anyone else right now.',
    },
    {
        key: 'done',
        label: 'Finished',
        hint: 'All done — requests that were approved or rejected, and questions you have answered.',
        blank: 'Nothing has finished yet.',
    },
];
