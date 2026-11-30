import { safeJsonParse } from '@utils/safeJson';
import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/ds/ui/card';
import { ChevronRight } from 'lucide-react';
import { fetchConfiguration } from '@services/company';
import { fetchAllAddonLeavesAllowances, IAddonLeavesAllowance } from '@services/addonLeavesAllowance';
import { LEAVE_MANAGEMENT } from '@constants/configurations-key';
import Loader from '@app/modules/common/utils/Loader';
import LeavesAllowanceSection from './LeavesAllowanceSection';
import SandwichLeave from '@pages/company/settings/SandwhichLeave';
import { useEventBus } from '@hooks/useEventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { AppIcon } from '@app/modules/common/components/ui/AppIcon';

interface LeavesSectionProps {
  sectionRef?: (el: HTMLDivElement | null) => void;
}

const LeavesSection: React.FC<LeavesSectionProps> = ({ sectionRef }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [monthlyAnnualLeaveLimit, setMonthlyAnnualLeaveLimit] = useState<string>('');
  const [addonAllowances, setAddonAllowances] = useState<IAddonLeavesAllowance[]>([]);
  const [showSandwichLeaveModal, setShowSandwichLeaveModal] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        console.log('[LeavesSection] Starting to load leaves data...');

        // Load LEAVE_MANAGEMENT configuration for monthly annual leave limit
        const leaveConfigResponse = await fetchConfiguration(LEAVE_MANAGEMENT);
        console.log('[LeavesSection] Raw LEAVE_MANAGEMENT response:', leaveConfigResponse);

        const leaveConfig = safeJsonParse(leaveConfigResponse?.data?.configuration?.configuration || '{}');
        console.log('[LeavesSection] Parsed LEAVE_MANAGEMENT config:', leaveConfig);

        // Get monthly annual leaves limit
        const monthlyLimit = leaveConfig?.['Number of Annual Leaves allowed per month'] || '2';
        console.log('[LeavesSection] Monthly Annual Leave Limit:', monthlyLimit);
        setMonthlyAnnualLeaveLimit(monthlyLimit);

        // Load addon leaves allowances
        const allowancesResponse = await fetchAllAddonLeavesAllowances();
        console.log('[LeavesSection] Addon leaves response:', allowancesResponse);

        if (!allowancesResponse?.hasError && allowancesResponse.data?.addonLeavesAllowances) {
          console.log('[LeavesSection] Addon allowances data:', allowancesResponse.data.addonLeavesAllowances);
          setAddonAllowances(allowancesResponse.data.addonLeavesAllowances);
        } else {
          console.log('[LeavesSection] No addon allowances found or error occurred');
        }

      } catch (error) {
        console.error('[LeavesSection] Error loading data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  // Real-time: reload addon allowances when they change anywhere in the app.
  const loadAddonAllowances = async () => {
    try {
      const allowancesResponse = await fetchAllAddonLeavesAllowances();
      if (!allowancesResponse?.hasError && allowancesResponse.data?.addonLeavesAllowances) {
        setAddonAllowances(allowancesResponse.data.addonLeavesAllowances);
      }
    } catch (error) {
      console.error('[LeavesSection] Error loading addon allowances:', error);
    }
  };

  useEventBus(EVENT_KEYS.addonLeavesAllowanceUpdated, () => {
    loadAddonAllowances();
  });

    const handleOpenSandwichLeaveModal = () => {
      setShowSandwichLeaveModal(true);
    };
  
    const handleCloseSandwichLeaveModal = (visible: boolean) => {
      setShowSandwichLeaveModal(visible);
    };

  if (isLoading) {
    return <Loader />;
  }

  return (
    <Card ref={sectionRef} variant="panel" className="w-full gap-0 py-0">
      <CardContent className="flex flex-col gap-5 px-6 pt-5 pb-11">
        <div className="flex items-center gap-4">
          <div className="flex size-11 items-center justify-center rounded-full bg-primary/10">
            <AppIcon name="calendar-tick" className="fs-2" />
          </div>
          <p className="m-0 text-[19px] font-semibold tracking-[0.19px]">
            Leaves
          </p>
        </div>

        <div className="grid grid-cols-2 items-center gap-2 sm:grid-cols-12">
          <p className="m-0 text-sm font-medium sm:col-span-8">
            Number of Annual Leaves allowed per month
          </p>
          <p className="m-0 text-center text-sm font-normal sm:col-span-4">
            {monthlyAnnualLeaveLimit}
          </p>
        </div>

        <div className="h-px w-full bg-border" />

        <LeavesAllowanceSection addonAllowances={addonAllowances} />

        <div className="h-px w-full bg-border" />

        <Card
          interactive
          className="cursor-pointer gap-0 py-0"
          onClick={handleOpenSandwichLeaveModal}
        >
          <CardContent className="flex items-center justify-between px-4 py-5">
            <div>
              <div className="mb-1 text-sm font-medium">Sandwich Rules</div>
              <div className="text-xs text-muted-foreground">
                View sandwich leave scenarios for payroll
              </div>
            </div>
            <ChevronRight aria-hidden className="size-5 text-destructive" />
          </CardContent>
        </Card>

        <SandwichLeave open={showSandwichLeaveModal} showSandWhichLeaveModal={handleCloseSandwichLeaveModal} readOnly={true} />
      </CardContent>
    </Card>
  );
};

export default LeavesSection;
