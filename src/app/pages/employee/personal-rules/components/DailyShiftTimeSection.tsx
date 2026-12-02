import React from 'react';

interface DayWiseShiftData {
  id: string;
  day: string;
  checkIn: string | null;
  checkOut: string | null;
  isActive: boolean;
}

interface DailyShiftTimeSectionProps {
  dayWiseShifts: DayWiseShiftData[];
}

const DailyShiftTimeSection: React.FC<DailyShiftTimeSectionProps> = ({ dayWiseShifts }) => {
  const formatShiftTime = (checkIn: string | null, checkOut: string | null, isActive: boolean) => {
    if (!isActive) return 'Holiday';
    if (!checkIn || !checkOut) return 'Not Set';
    return `${checkIn} - ${checkOut}`;
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="m-0 text-base font-semibold tracking-[0.16px] uppercase">
          Shift time
        </p>
        <p className="m-0 text-sm font-medium text-muted-foreground">
          Your daily work schedule
        </p>
      </div>

      <div className="max-w-[820px]">
        {dayWiseShifts.map((shift) => (
          <div
            key={shift.id}
            className="mb-2 grid grid-cols-2 items-center gap-2 sm:grid-cols-12"
          >
            <p className="m-0 text-sm font-medium sm:col-span-8">{shift.day}</p>
            <p className="m-0 text-right text-sm font-normal sm:col-span-4">
              {formatShiftTime(shift.checkIn, shift.checkOut, shift.isActive)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DailyShiftTimeSection;
