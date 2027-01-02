import React, { memo, useCallback } from 'react';
import { Tooltip } from '@/ds/ui/tooltip';
import { isFullAddress, shortPlaceName } from '@/components/common/punch-location/punch-address';
import { PunchPurposeType, WORKING_METHOD_TYPE } from '@constants/attendance';
import { AppIcon } from './ui/AppIcon';
import { AttendanceColorTone } from '@utils/attendanceColorUtils';
import { hasValidMapCoordinates, type AttendanceCoordinates } from './attendanceCoordinates';
import type { AttendancePurpose } from './attendance-purpose';
import './AttendanceCheckCell.css';

// Coordinate logic lives in a pure module so it can be tested without mounting a table.
// Re-exported here because several screens already import both names from this file.
export type { AttendanceCoordinates } from './attendanceCoordinates';
export { hasValidMapCoordinates, resolveAttendanceCoordinates } from './attendanceCoordinates';

export interface AttendanceCheckCellProps {
  time: string;
  method?: string;
  location?: string;
  fullAddress?: string;
  coordinates?: AttendanceCoordinates | null;
  label: 'Check-In' | 'Check-Out';
  type?: 'in' | 'out';
  /** Semantic tone from resolveCheckInColor / resolveCheckOutColor */
  timeTone?: AttendanceColorTone;
  /** Explains late check-in (hover) */
  timeTooltip?: string;
  /** `card` lets the method and location use the row width instead of an ellipsis. */
  layout?: 'cell' | 'card';
  /** What the punch was for, as a third line under the method and location. */
  purpose?: AttendancePurpose | null;
}

const PURPOSE_CHIP_CLASS: Record<PunchPurposeType, string> = {
  [PunchPurposeType.PROJECT]: 'attendance-check-cell__chip--project',
  [PunchPurposeType.LEAD]: 'attendance-check-cell__chip--lead',
  [PunchPurposeType.OTHER]: 'attendance-check-cell__chip--muted',
};

const MISSING = new Set(['-NA-', '-', 'N/A', 'NA', '']);

export function isAttendanceValueMissing(value?: string | null): boolean {
  if (value == null) return true;
  const trimmed = String(value).trim();
  return trimmed === '' || MISSING.has(trimmed);
}

function formatMethodLabel(method: string): string {
  if (method === WORKING_METHOD_TYPE.ON_SITE) return 'On-site';
  if (method === WORKING_METHOD_TYPE.OFFICE) return 'Office';
  if (method === WORKING_METHOD_TYPE.REMOTE) return 'Hybrid';
  return method;
}

function getMethodChipClass(method: string, hasTime: boolean): string {
  if (!hasTime) return 'attendance-check-cell__chip attendance-check-cell__chip--muted';
  const key = method.trim().replace(/-/g, '').replace(/\s+/g, '').toLowerCase();
  if (key === 'office') return 'attendance-check-cell__chip attendance-check-cell__chip--office';
  if (key === 'onsite') return 'attendance-check-cell__chip attendance-check-cell__chip--onsite';
  return 'attendance-check-cell__chip attendance-check-cell__chip--muted';
}

function toneToClass(tone?: AttendanceColorTone): string {
  if (tone === 'success') return 'text-success';
  if (tone === 'danger') return 'text-danger';
  if (tone === 'muted') return 'text-muted';
  return 'text-dark';
}

function openGoogleMaps(lat: number, lng: number) {
  const url = `https://www.google.com/maps?q=${lat},${lng}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Stacked check-in / check-out cell: time + method chip + location chip.
 * Map link and tooltip only when GPS coordinates exist (on-site).
 */
function AttendanceCheckCell({
  time,
  method = '',
  location = '',
  fullAddress,
  coordinates = null,
  label,
  timeTone,
  timeTooltip,
  layout = 'cell',
  purpose = null,
}: AttendanceCheckCellProps) {
  const hasTime = !isAttendanceValueMissing(time);
  const hasMethod = !isAttendanceValueMissing(method);
  const hasLocation = !isAttendanceValueMissing(location);
  const isMapInteractive = hasValidMapCoordinates(coordinates);

  const displayTime = hasTime ? time : '—';
  const displayMethod = hasMethod ? formatMethodLabel(method) : '—';
  // A table cell has room for the place, not the whole address; the tooltip carries the rest.
  const shortLocation = layout === 'cell' && isFullAddress(location) ? shortPlaceName(location) : location;
  const locationText = hasLocation ? shortLocation : '—';
  const tooltipAddress = (fullAddress && !isAttendanceValueMissing(fullAddress))
    ? fullAddress
    : (hasLocation ? location : '');

  const methodChipClass = getMethodChipClass(hasMethod ? method : '', hasTime);
  const timeClass = `attendance-check-cell__time ${toneToClass(timeTone)}`;

  const handleMapActivate = useCallback(
    (event: React.MouseEvent | React.KeyboardEvent) => {
      if (!isMapInteractive || !coordinates) return;
      event.stopPropagation();
      if ('key' in event && event.key !== 'Enter' && event.key !== ' ') return;
      if ('key' in event) event.preventDefault();
      openGoogleMaps(coordinates.lat, coordinates.lng);
    },
    [coordinates, isMapInteractive]
  );

  const locationNode = isMapInteractive ? (
    <Tooltip
      content={
        <div>
          <div>{tooltipAddress || '—'}</div>
          <div className="mt-1 opacity-70">Click to open in Maps ↗</div>
        </div>
      }
    >
      <span
        role="link"
        tabIndex={0}
        className="attendance-check-cell__chip attendance-check-cell__chip--location attendance-check-cell__chip--interactive"
        aria-label={`View ${label.toLowerCase()} location on Google Maps`}
        onClick={handleMapActivate}
        onKeyDown={handleMapActivate}
      >
        <AppIcon name="geolocation" fallbackSize={12} />
        <span className="attendance-check-cell__chip-text">{locationText}</span>
      </span>
    </Tooltip>
  ) : hasLocation ? (
    <Tooltip content={tooltipAddress}>
      <span className="attendance-check-cell__chip attendance-check-cell__chip--location">
        <AppIcon name="geolocation" fallbackSize={12} />
        <span className="attendance-check-cell__chip-text">{locationText}</span>
      </span>
    </Tooltip>
  ) : (
    <span className="attendance-check-cell__chip attendance-check-cell__chip--muted">—</span>
  );

  const timeLine = (
    <div className={timeClass}>
      {displayTime}
    </div>
  );

  return (
    <div className={layout === 'card' ? 'attendance-check-cell attendance-check-cell--card' : 'attendance-check-cell'}>
      {timeTooltip ? (
        <Tooltip content={timeTooltip}>
          <span>{timeLine}</span>
        </Tooltip>
      ) : (
        timeLine
      )}
      <div className="attendance-check-cell__meta">
        <span className={methodChipClass}>{displayMethod}</span>
        {locationNode}
      </div>
      {purpose && (
        <div className="attendance-check-cell__purpose">
          <Tooltip content={purpose.record} side="bottom" align="start">
            <div className="attendance-check-cell__purpose-line">
              <span className={`attendance-check-cell__chip ${purpose.type ? PURPOSE_CHIP_CLASS[purpose.type] : 'attendance-check-cell__chip--muted'}`}>
                {purpose.kind}
              </span>
              <span className="attendance-check-cell__purpose-text">{purpose.text}</span>
            </div>
          </Tooltip>
        </div>
      )}
    </div>
  );
}

export default memo(AttendanceCheckCell);

/** Export-friendly single-line value (CSV / Excel) */
export function formatAttendanceCheckExport(
  time: string,
  method?: string,
  location?: string
): string {
  const t = isAttendanceValueMissing(time) ? '—' : time;
  const m = isAttendanceValueMissing(method) ? '—' : formatMethodLabel(method!);
  const l = isAttendanceValueMissing(location) ? '—' : location!;
  return `${t} | ${m} | ${l}`;
}
