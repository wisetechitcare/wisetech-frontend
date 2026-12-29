import { PunchLocationLinks } from '@/components/common/punch-location/PunchLocationLinks';
import { PunchPurposeCell } from '@/components/common/punch-purpose/PunchPurposeCell';
import type { IAttendanceRequests } from '@models/employee';
import { requestPlaces } from './request-display';

/** What an attendance request was for and where its In / Out punches were made, in one table cell. */
export function RequestPurposeCell({ request }: { request: IAttendanceRequests }) {
    const places = requestPlaces(request).filter((p) => p.place?.trim() || p.coords);
    if (!request.purposeType && !places.length) return <span className="text-muted-foreground">—</span>;

    return (
        <div className="flex max-w-96 min-w-0 flex-col gap-1.5">
            {request.purposeType && (
                <PunchPurposeCell type={request.purposeType} label={request.purposeLabel} leadId={request.purposeLeadId} />
            )}
            {places.length > 0 && <PunchLocationLinks punches={places} />}
        </div>
    );
}
