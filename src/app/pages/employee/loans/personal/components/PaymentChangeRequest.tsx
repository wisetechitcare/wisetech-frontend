import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';
import { FormDialog } from '@/ds/patterns/form-dialog';

import TextInput from '@app/modules/common/inputs/TextInput';
import { InstallmentTypeEnum, LoanType, permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase, Status } from '@constants/statistics';
import { KTIcon } from '@metronic/helpers';
import { RootState } from '@redux/store';
import { customPaidLoanInstallment, fetchEmployeeLoans, skipLoanInstallment } from '@services/employee';
import { hasPermission } from '@utils/authAbac';
import { errorConfirmation, successConfirmation } from '@utils/modal';
import { formatNumber, getCompletionAmountOfLoanByLoanIdAndEndDate } from '@utils/statistics';
import dayjs from 'dayjs';
import { Formik, useFormikContext } from 'formik';
import { Banknote, SkipForward } from 'lucide-react';

import React, { useEffect, useId, useMemo, useState } from 'react'

import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/ds/ui/button';

// Syncs the selected installment into the skip/custom-payment form. A real
// component (not code inside Formik's render prop) so the hook obeys the
// Rules of Hooks.
function InstallmentFormSync({ selectedInstallmentForEdit }: { selectedInstallmentForEdit: any }) {
    const { setFieldValue } = useFormikContext<any>();
    useEffect(() => {
        // if (!isEditMode) return;

        setFieldValue('paidAmount', selectedInstallmentForEdit?.paidAmount)
        setFieldValue('note', selectedInstallmentForEdit?.note)
    }, [selectedInstallmentForEdit]);
    return null;
}

function PaymentChangeRequest({ completeLoanData }: { completeLoanData: any[] }) {
    const [loanData, setLoanData] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const [pendingLoanData, setPendingLoanData] = useState<any[]>([])
    const navigate = useNavigate();
    const [showSkipAndCustomPaymentModal, setShowSkipAndCustomPaymentModal] = useState(false)
    const [showSkipForm, setShowSkipForm] = useState(false)
    const [showCustomPaymentForm, setShowCustomPaymentForm] = useState(false)
    const [isUpdate, setIsUpdate] = useState(false)
    const [selectedInstallmentForEdit, setSelectedInstallmentForEdit] = useState<any>()
    const [isEditMode, setIsEditMode] = useState(false)
    const paymentFormId = useId()
    const employeeIdCurrent = useSelector((state: RootState) => state.employee.currentEmployee?.id);

    useEffect(() => {
        const pendingLoans = completeLoanData;
        async function getThePreviousLoansData() {
            const filteredPendingLoans = pendingLoans?.filter(ele => ele?.loanInstallments?.length > 0)
            let completeInstallmentDataWithendingRequest: any[] = []
            filteredPendingLoans?.forEach((ele: any) => {
                completeInstallmentDataWithendingRequest = [
                    ...completeInstallmentDataWithendingRequest,
                    ...(ele?.loanInstallments || [])
                ]
            })

            const loanInstallmentsNotApproved = completeInstallmentDataWithendingRequest?.filter(ele => (
                ele?.installmentType == InstallmentTypeEnum.Custom_Paid && !ele?.approvedById || ele?.installmentType == InstallmentTypeEnum.Skipped && !ele?.approvedById
            ))

            const finalData = (loanInstallmentsNotApproved?.map((ele: any) => {
                
                const totalAmount = Number(ele.loanAmount)
                // const completionPercent = ((totalPaid / totalAmount) * 100).toFixed(2)   
                const loanId = ele?.loanId

                const loanDetails = filteredPendingLoans?.find((ele: any) => ele?.id == loanId)
                const loanAmount = loanDetails?.loanAmount;
                return {
                    id: ele?.id,
                    employeeId: loanDetails?.employeeId,
                    loanAmount: Number(loanAmount),
                    payment: Number(ele.installmentAmount),
                    installment: ele.installmentOutOf,
                    installmentType: ele.installmentType,
                    dueDate: dayjs(ele.dueDate).format('DD MMM'),
                    dueAmount: ele.installmentAmount,
                    payAmount: Number(ele.installmentAmount) - Number(ele?.paidAmount),
                    request: ele.request || "Add field in DB",
                    note: ele.note,
                    paidAmount: ele?.paidAmount,
                }
            }))

            setLoanData(finalData)
        }
        getThePreviousLoansData()
    }, [completeLoanData])

    const columns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                accessorKey: "loanAmount",
                header: "Loan Amount",
                enableSorting: false,
                enableColumnActions: false,
                cell: ({ cell }: any) => cell.getValue(),
            },
            {
                accessorKey: "payment",
                header: "Payment",
                enableSorting: false,
                enableColumnActions: false,
                cell: ({ cell }: any) => cell.getValue(),
            },
            {
                accessorKey: "installment",
                header: "Installment",
                enableSorting: false,
                enableColumnActions: false,
                cell: ({ cell }: any) => cell.getValue(),
            },
            {
                accessorKey: "dueDate",
                header: "Due Date",
                enableSorting: false,
                enableColumnActions: false,
                cell: ({ cell }: any) => cell.getValue(),
            },
            {
                accessorKey: "dueAmount",
                header: "Due Amount",
                enableSorting: false,
                enableColumnActions: false,
                cell: ({ cell }: any) => cell.getValue(),
            },
            {
                accessorKey: "payAmount",
                header: "Pay Amount",
                enableSorting: false,
                enableColumnActions: false,
                cell: ({ cell }: any) => cell.getValue(),
            },
            {
                accessorKey: "note",
                header: "Request",
                enableSorting: false,
                enableColumnActions: false,
                cell: ({ cell }: any) => cell.getValue() || "-",
            },
            // {
            //     accessorKey: "status",
            //     header: "status",
            //     enableSorting: false,
            //     enableColumnActions: false,
            //     cell: ({ cell }: any) => cell.getValue(),
            // },
            // {
            //     accessorKey: "note",
            //     header: "Note",
            //     enableSorting: false,
            //     enableColumnActions: false,
            //     cell: ({ cell }: any) => cell.getValue(),
            // },
            ...([{
                accessorKey: "actions",
                header: "Actions",
                enableSorting: false,
                enableColumnActions: false,
                cell: ({ row }: any) => {
                      const resEdit = hasPermission(resourceNameMapWithCamelCase.loanInstallment, permissionConstToUseWithHasPermission.editOwn, row?.original);
                      
                    //   const resDelete = hasPermission(resourceNameMapWithCamelCase.reimbursement, permissionConstToUseWithHasPermission.deleteOwn, row?.original);
                    return (
                        <div className="flex items-center justify-center space-x-4">
                            {resEdit ? <p className='text-primary cursor-pointer' onClick={() => {
                                if (row?.original?.installmentType == InstallmentTypeEnum?.Skipped) {
                                    setShowSkipForm(true)
                                } else {
                                    setShowCustomPaymentForm(true)
                                }
                                setShowSkipAndCustomPaymentModal(true)
                                setSelectedInstallmentForEdit({
                                    id: row?.original?.id,
                                    installment: row?.original?.installment,
                                    dueThisMonth: row?.original?.dueAmount,
                                    note: row?.original?.note,
                                    paidAmount: row?.original?.paidAmount
                                })
                                setIsEditMode(true)
                            }}>Edit</p> : "Not Allowed"}
                        </div>
                    )
                }
            }]),
        ],
        []
    );

    return (
        <>
            <DataTable
        caption="Payment Change Request"
        columns={columns}
        data={loanData}
        getRowId={(r: any, i) => String(r.id ?? r.loanId ?? r.employeeId ?? i)}
        
        
        stateKey="loans.personal.paymentChange"
        groupableColumns={false}
        searchPlaceholder="Search…"
      />
            <Formik
                enableReinitialize
                initialValues={{
                    paidAmount: 0,
                    note: "",
                }}
                onSubmit={async (values) => {
                    setLoading(true);
                    try {
                        if (showCustomPaymentForm) {
                            await customPaidLoanInstallment(
                                selectedInstallmentForEdit?.id,
                                String(values?.paidAmount ?? ""),
                                values?.note,
                            )
                        } else {
                            await skipLoanInstallment(selectedInstallmentForEdit?.id, values?.note)
                        }
                        successConfirmation("Installment Request Applied Successfully!");
                        setShowSkipAndCustomPaymentModal(false)
                        setShowSkipForm(false)
                        setShowCustomPaymentForm(false)
                    } catch (err) {
                        errorConfirmation("Failed to update installments");
                        console.log(err);
                    } finally {
                        setLoading(false);
                    }
                }}
            >
                {(fk) => (
                    <FormDialog
                        open={showSkipAndCustomPaymentModal}
                        onOpenChange={(open) => {
                            if (!open) {
                                setShowSkipAndCustomPaymentModal(false)
                                setShowSkipForm(false)
                                setShowCustomPaymentForm(false)
                            }
                        }}
                        title={showSkipForm ? 'Skip Installment Payment' : 'Custom Installment Payment'}
                        description="Request a change to this installment"
                        icon={showSkipForm ? <SkipForward aria-hidden /> : <Banknote aria-hidden />}
                        size="lg"
                        formId={paymentFormId}
                        submitLabel={loading ? 'Please wait…' : (isUpdate ? 'Update' : 'Send Request')}
                        submitting={loading}
                        hasUnsavedChanges={fk.dirty}
                    >
                        <form id={paymentFormId} className="space-y-4" onSubmit={fk.handleSubmit} noValidate>
                            <InstallmentFormSync selectedInstallmentForEdit={selectedInstallmentForEdit} />
                            <div className="flex flex-wrap gap-6 rounded-lg border border-border bg-muted/30 px-3 py-3 text-sm">
                                <div>
                                    <p className="mb-0.5 text-muted-foreground">Installment</p>
                                    <p className="m-0 font-medium">{selectedInstallmentForEdit?.installment}</p>
                                </div>
                                <div>
                                    <p className="mb-0.5 text-muted-foreground">Total Due This Month</p>
                                    <p className="m-0 font-medium">{formatNumber(selectedInstallmentForEdit?.dueThisMonth)}</p>
                                </div>
                                <div>
                                    <p className="mb-0.5 text-muted-foreground">Total Due Next Month</p>
                                    <p className="m-0 font-medium">{formatNumber(selectedInstallmentForEdit?.dueThisMonth)}</p>
                                </div>
                            </div>
                            {!showSkipForm && (
                                <TextInput
                                    isRequired
                                    label="Enter Deduction Amount"
                                    margin="mb-1"
                                    formikField="paidAmount"
                                    inputTypeNumber
                                />
                            )}
                            <TextInput
                                isRequired
                                label="Note"
                                margin="mb-1"
                                formikField="note"
                            />
                        </form>
                    </FormDialog>
                )}
            </Formik>
        </>

    )
}

export default PaymentChangeRequest
