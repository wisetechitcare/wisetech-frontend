import { PunchSide, type PunchPlace } from '@/components/common/punch-location/PunchLocationLinks';
import { toGeoPoint } from '@/components/common/punch-location/punch-address';
import { PUNCH_PLACEHOLDER_REMARKS, PUNCH_PURPOSE_LABEL } from '@constants/attendance';
import type { IAttendanceRequests } from '@models/employee';

/** What the employee wrote, without the stand-in the server puts on a punch that gave no purpose. */
export const statedRemark = (remarks?: string | null): string =>
    remarks && !PUNCH_PLACEHOLDER_REMARKS.includes(remarks) ? remarks : '';

/** "On-site", or "Hybrid → Office" when the check-out was made in another mode. */
export const requestWorkMode = (row: IAttendanceRequests): string => {
    const checkInMode = row.requestCheckIn || !row.requestCheckOut ? row.workingMethod : null;
    const checkOutMode = row.requestCheckOut ? row.checkoutWorkingMethod ?? row.workingMethod : null;
    return Array.from(new Set([checkInMode, checkOutMode].filter(Boolean))).join(' → ');
};

/** The places of the punches this request carries. A check-out-only punch has no check-in place. */
export const requestPlaces = (row: IAttendanceRequests): PunchPlace[] => [
    ...(row.requestCheckIn ? [{ side: PunchSide.IN, place: row.checkInLocation, coords: toGeoPoint(row.latitude, row.longitude) }] : []),
    ...(row.requestCheckOut ? [{ side: PunchSide.OUT, place: row.checkOutLocation, coords: toGeoPoint(row.checkOutLatitude, row.checkOutLongitude) }] : []),
];

export const requestPurposeText = (row: IAttendanceRequests): string =>
    row.purposeType ? [PUNCH_PURPOSE_LABEL[row.purposeType], row.purposeLabel].filter(Boolean).join(': ') : '';

export const requestPlacesText = (row: IAttendanceRequests): string =>
    requestPlaces(row)
        .filter((p) => p.place || p.coords)
        .map((p) => `${p.side}: ${p.place || `${p.coords?.lat}, ${p.coords?.lng}`}`)
        .join(' | ');
