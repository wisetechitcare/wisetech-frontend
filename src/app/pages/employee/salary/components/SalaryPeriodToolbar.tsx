import PeriodNavigator, { PeriodPickGranularity } from '@app/modules/common/components/PeriodNavigator';
import PeriodTabs from '@app/modules/common/components/PeriodTabs';
import { Box } from '@mui/material';

import { PERIOD_LABELS, PeriodMode } from '@/constants/common';

interface SalaryPeriodToolbarProps {
    alignment: string;
    onAlignmentChange: (value: string) => void;
    periodLabel?: string;
    onPrevious?: () => void;
    onNext?: () => void;
    disablePrevious?: boolean;
    disableNext?: boolean;
    /** Click the label to jump — month/year pickers instead of arrow-only. */
    onPickDate?: (value: string) => void;
    pickValue?: string;
    pickGranularity?: PeriodPickGranularity;
}

const SalaryPeriodToolbar = ({
    alignment,
    onAlignmentChange,
    periodLabel,
    onPrevious,
    onNext,
    disablePrevious = false,
    disableNext = false,
    onPickDate,
    pickValue,
    pickGranularity,
}: SalaryPeriodToolbarProps) => {
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: { xs: 'column', lg: 'row' },
                alignItems: { xs: 'stretch', lg: 'center' },
                justifyContent: 'space-between',
                gap: 1.5,
                mb: 3,
            }}
        >
            <PeriodTabs
                value={alignment}
                options={[PeriodMode.MONTHLY, PeriodMode.YEARLY, { label: PERIOD_LABELS[PeriodMode.ALL_YEAR], value: 'allTime' }]}
                onChange={onAlignmentChange}
                ariaLabel="salary period view selection"
            />

            {periodLabel && (
                <PeriodNavigator
                    label={periodLabel}
                    onPrevious={onPrevious || (() => undefined)}
                    onNext={onNext || (() => undefined)}
                    disablePrevious={disablePrevious}
                    disableNext={disableNext}
                    onPickDate={onPickDate}
                    pickValue={pickValue}
                    pickGranularity={pickGranularity}
                    sx={{ width: { xs: '100%', sm: 'fit-content' } }}
                />
            )}
        </Box>
    );
};

export default SalaryPeriodToolbar;
