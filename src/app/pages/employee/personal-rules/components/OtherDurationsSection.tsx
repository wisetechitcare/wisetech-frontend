import React from 'react';

interface OtherDurationsSectionProps {
  lunchTime: string;
  graceTime: string;
  graceTimeOnSite: string;
  deductionTime: string;
}

const OtherDurationsSection: React.FC<OtherDurationsSectionProps> = ({
  lunchTime,
  graceTime,
  graceTimeOnSite,
  deductionTime,
}) => {
  const DataRowWithSubtitle: React.FC<{
    label: string;
    subtitle: string;
    value: string;
  }> = ({ label, subtitle, value }) => (
    <div className="mb-2 grid grid-cols-1 items-center gap-2 sm:grid-cols-12">
      <div className="sm:col-span-8">
        <p className="m-0 text-sm font-medium">{label}</p>
        <p className="m-0 text-sm font-medium text-muted-foreground">{subtitle}</p>
      </div>
      <p className="m-0 break-words text-right text-sm font-normal sm:col-span-4">
        {value}
      </p>
    </div>
  );

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="m-0 text-base font-semibold tracking-[0.16px] uppercase">
          Other Durations
        </p>
        <p className="m-0 text-sm font-medium text-muted-foreground">
          Additional time configurations
        </p>
      </div>

      <div className="max-w-[820px]">
        <DataRowWithSubtitle
          label="Lunch time"
          subtitle="Daily lunch break duration"
          value={lunchTime}
        />
        <DataRowWithSubtitle
          label="Grace Time"
          subtitle="Check-in tolerance period for office"
          value={`${graceTime} Hrs`}
        />
        <DataRowWithSubtitle
          label="Grace Time - On Site"
          subtitle="Check-in tolerance period for on-site"
          value={`${graceTimeOnSite} Hrs`}
        />
        <DataRowWithSubtitle
          label="Deduction Time"
          subtitle="Time deducted for lunch break"
          value={deductionTime}
        />
      </div>
    </div>
  );
};

export default OtherDurationsSection;
