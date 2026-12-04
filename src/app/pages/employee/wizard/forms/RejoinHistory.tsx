import { Box } from '@mui/material';
import { Close } from '@mui/icons-material';
import { WtFieldFormik } from '@app/modules/common/components/ui';
import { DatePickerField } from '@/ds/ui/date-picker-field';
import { WtIconButton } from '@app/modules/common/components/ui/buttons';

function RejoinHistory({ formikProps, index, onRemove }: any) {
    const element = `rejoinHistory[${index}]`;
 
    return (
        <>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                    {index > 0 && (
                        <WtIconButton size="medium" className="flex-end"
                            onClick={() => onRemove(index)}
                            title="Remove this entry"
                            sx={{
                                color: '#1E3A8A',
                                '&:hover': {
                                    backgroundColor: 'rgba(0, 0, 0, 0.04)',
                                },
                            }}
                        >
                            <Close />
                        </WtIconButton>
                    )}
        </Box>
            <Box className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <DatePickerField
                    label="Date Of Re-Joining (optional)"
                    value={formikProps.values?.rejoinHistory?.[index]?.dateOfReJoining ?? ''}
                    onChange={(value) => formikProps.setFieldValue(`${element}.dateOfReJoining`, value)}
                    maxValue={new Date().toISOString().slice(0, 10)}
                />

                <DatePickerField
                    label="Date Of Re-Exit (optional)"
                    value={formikProps.values?.rejoinHistory?.[index]?.dateOfReExit ?? ''}
                    onChange={(value) => formikProps.setFieldValue(`${element}.dateOfReExit`, value)}
                />

                <WtFieldFormik name={`${element}.reason`} label="Reason (optional)" />
            </Box>
        </>
    );
}

export default RejoinHistory;
