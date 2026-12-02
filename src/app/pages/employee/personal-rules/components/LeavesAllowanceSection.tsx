import React from 'react';
import { IAddonLeavesAllowance } from '@services/addonLeavesAllowance';

interface LeavesAllowanceSectionProps {
  addonAllowances: IAddonLeavesAllowance[];
}

const LeavesAllowanceSection: React.FC<LeavesAllowanceSectionProps> = ({ addonAllowances }) => {
  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="m-0 text-base font-semibold tracking-[0.16px] uppercase">
          Leaves allowance
        </p>
        <p className="m-0 text-sm font-medium text-muted-foreground">
          Additional leaves based on experience
        </p>
      </div>

      <div className="max-w-[820px] pl-6">
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-12">
          <p className="m-0 text-sm font-medium text-muted-foreground sm:col-span-8">
            Experience
          </p>
          <p className="m-0 text-right text-sm font-medium text-muted-foreground sm:col-span-4">
            Extra Leaves
          </p>
        </div>

        {addonAllowances.length > 0 ? (
          [...addonAllowances]
            .sort((a, b) => a.experienceInCompany - b.experienceInCompany)
            .map((allowance) => (
              <div
                key={allowance.id}
                className="mb-2 grid grid-cols-2 items-center gap-2 sm:grid-cols-12"
              >
                <p className="m-0 text-sm font-medium sm:col-span-8">
                  {allowance.experienceInCompany} Year
                  {allowance.experienceInCompany > 1 ? 's' : ''}
                </p>
                <p className="m-0 text-right text-sm font-normal sm:col-span-4">
                  + {allowance.addonLeavesCount} Leaves
                </p>
              </div>
            ))
        ) : (
          <p className="m-0 py-5 text-center text-sm font-normal text-muted-foreground">
            No addon leaves configured
          </p>
        )}
      </div>
    </div>
  );
};

export default LeavesAllowanceSection;
