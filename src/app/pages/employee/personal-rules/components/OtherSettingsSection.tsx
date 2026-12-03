import React from 'react';

interface DayWiseShiftData {
  id: string;
  day: string;
  checkIn: string | null;
  checkOut: string | null;
  isActive: boolean;
}

interface OtherSettingsSectionProps {
  // Time-related settings
  lunchTime: string;
  deductionTime: string;
  graceTime: string;
  graceTimeOnSite: string;

  // Other attendance settings
  enableLunchDeduction: boolean;
  onSiteHolidayWeekendSettings: boolean;
  /** Null = no limit. */
  allowedDistance: number | null;
  restrictAttendanceRequestDays: number;
  showDataUpToToday: boolean;
  dayWiseShifts: DayWiseShiftData[];
}

const OtherSettingsSection: React.FC<OtherSettingsSectionProps> = ({
  lunchTime,
  deductionTime,
  graceTime,
  graceTimeOnSite,
  enableLunchDeduction,
  onSiteHolidayWeekendSettings,
  allowedDistance,
  restrictAttendanceRequestDays,
  showDataUpToToday,
  dayWiseShifts
}) => {
  // Helper function to convert time string to minutes
  const timeToMinutes = (timeStr: string | null): number => {
    if (!timeStr) return 0;

    // Handle both 12-hour (09:30 AM) and 24-hour (09:30) formats
    const timeUpper = timeStr.toUpperCase().trim();
    const has12HourFormat = timeUpper.includes('AM') || timeUpper.includes('PM');

    if (has12HourFormat) {
      const [time, period] = timeUpper.split(' ');
      let [hours, minutes] = time.split(':').map(Number);
      if (period === 'PM' && hours !== 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      return hours * 60 + minutes;
    } else {
      const [hours, minutes] = timeStr.split(':').map(Number);
      return hours * 60 + minutes;
    }
  };

  // Get current day of the week
  const getCurrentDayOfWeek = (): string => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const today = new Date();
    return days[today.getDay()];
  };

  // Calculate Total Working Time and Total Shift Time for current day
  const calculateTimesForCurrentDay = () => {
    const currentDay = getCurrentDayOfWeek();
    const todayShift = dayWiseShifts.find(shift => shift.day.toLowerCase() === currentDay.toLowerCase());

    // For weekends (Saturday/Sunday) or holidays, return default values
    if (!todayShift || !todayShift.isActive) {
      return {
        totalWorkingTime: '0:00',
        totalShiftTime: '0:00',
        isHoliday: true
      };
    }

    const checkIn = todayShift.checkIn;
    const checkOut = todayShift.checkOut;

    if (!checkIn || !checkOut) {
      return {
        totalWorkingTime: '0:00',
        totalShiftTime: '0:00',
        isHoliday: false
      };
    }

    try {
      // Parse lunch time (format: "12:30 PM - 1:30 PM")
      const [lunchStart, lunchEnd] = lunchTime.split(' - ').map(t => t.trim());

      // Convert times to minutes
      const checkInMinutes = timeToMinutes(checkIn);
      const checkOutMinutes = timeToMinutes(checkOut);
      const lunchStartMinutes = timeToMinutes(lunchStart);
      const lunchEndMinutes = timeToMinutes(lunchEnd);

      // Calculate lunch duration
      const lunchDuration = lunchEndMinutes - lunchStartMinutes;

      // Calculate total shift time (check-out - check-in)
      let totalShiftMinutes = checkOutMinutes - checkInMinutes;
      if (totalShiftMinutes < 0) totalShiftMinutes += 24 * 60; // Handle overnight shifts

      // Calculate working time (total shift - lunch)
      let workingMinutes = totalShiftMinutes - lunchDuration;
      if (workingMinutes < 0) workingMinutes = 0;

      // Format to H:MM
      const formatTime = (minutes: number) => {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}:${mins.toString().padStart(2, '0')}`;
      };

      return {
        totalWorkingTime: formatTime(workingMinutes),
        totalShiftTime: formatTime(totalShiftMinutes),
        isHoliday: false
      };
    } catch (error) {
      console.error('[OtherSettingsSection] Error calculating times:', error);
      return {
        totalWorkingTime: '0:00',
        totalShiftTime: '0:00',
        isHoliday: false
      };
    }
  };

  const { totalWorkingTime, isHoliday } = calculateTimesForCurrentDay();

  const DataRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div className="mb-2 grid grid-cols-2 items-center gap-2 sm:grid-cols-12">
      <p className="m-0 text-sm font-medium sm:col-span-8">{label}</p>
      <p className="m-0 break-words text-right text-sm font-normal sm:col-span-4">
        {value}
      </p>
    </div>
  );

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="m-0 text-base font-semibold tracking-[0.16px] uppercase">
          Other Settings
        </p>
        <p className="m-0 text-sm font-medium text-muted-foreground">
          Attendance and time configurations
        </p>
      </div>

      <div className="max-w-[820px]">
        <DataRow
          label="Total Working Time (Today)"
          value={isHoliday ? 'Holiday' : totalWorkingTime}
        />
        <DataRow label="Lunch time" value={lunchTime} />
        <DataRow label="Deduction Time" value={deductionTime} />
        <DataRow label="Grace Time - Office" value={`${graceTime} Hrs`} />
        <DataRow label="Grace Time - On Site" value={`${graceTimeOnSite} Hrs`} />
        <DataRow
          label="Allowed distance in meters from office for checkin"
          value={allowedDistance ? `${allowedDistance} meters` : 'No limit'}
        />
        <DataRow
          label="Restrict Attendance Requests (Days)"
          value={`${restrictAttendanceRequestDays} days`}
        />
        <DataRow
          label="On-site, Holiday & Weekend Settings for late attendance"
          value={onSiteHolidayWeekendSettings ? 'Enabled' : 'Disabled'}
        />
        <DataRow
          label="Show Data Up to Today"
          value={showDataUpToToday ? 'Enabled' : 'Disabled'}
        />
        <DataRow
          label="Enable Lunch Deduction Time"
          value={enableLunchDeduction ? 'Enabled' : 'Disabled'}
        />
      </div>
    </div>
  );
};

export default OtherSettingsSection;
