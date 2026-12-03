import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@redux/store";
import {
  getAttendanceRequestLimitResetRequests,
  approveAttendanceRequestLimitReset,
  rejectAttendanceRequestLimitReset,
} from "@services/employee";
import { Check, CircleHelp, X } from "lucide-react";
import { DataTable } from '@/ds/patterns/data-table';
import { toast } from '@/ds/ui/sonner';
import { Badge } from '@/ds/ui/badge';
import { Button } from '@/ds/ui/button';
import { Spinner } from '@/ds/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';
import dayjs from "dayjs";
import { successConfirmation } from "@utils/modal";
import { resourceNameMapWithCamelCase, permissionConstToUseWithHasPermission } from "@constants/statistics";
import { hasPermission } from "@utils/authAbac";
import { getTimeTokens } from '@utils/timeFormat';

interface AttendanceRequestLimitResetRequest {
  id: string;
  employeeId: string;
  requestedTo: string;
  status: number;
  createdAt: string;
  updatedAt: string;
  employee: {
    id: string;
    employeeCode: string;
    attendanceRequestRaiseLimit: number;
    users: {
      firstName: string;
      lastName: string;
      personalEmailId: string;
    };
    companyEmailId: string;
  };
}

function AttendanceRequestLimitReset() {
  const [requests, setRequests] = useState<AttendanceRequestLimitResetRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [processingRowId, setProcessingRowId] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<'approve' | 'reject' | null>(null);

  const { employeeId, companyId } = useSelector((state: RootState) => ({
    employeeId: state.employee.currentEmployee.id,
    companyId: state.employee.currentEmployee.companyId,
  }));

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const response = await getAttendanceRequestLimitResetRequests(companyId!);

      let allRequests = response.data.requests || [];

      // Filter based on role
      const isSuperAdmin = hasPermission(
        resourceNameMapWithCamelCase.attendanceRequestLimit,
        permissionConstToUseWithHasPermission.editOthers
      );

      // If not super admin (i.e., manager), filter to show only requests assigned to them
      if (!isSuperAdmin) {
        allRequests = allRequests.filter((req: AttendanceRequestLimitResetRequest) => req.requestedTo === employeeId);
      }
      // Super admin sees all requests (no filter)

      const transformedData = allRequests.map((req: AttendanceRequestLimitResetRequest) => ({
        ...req,
        employeeCode: req.employee.employeeCode,
        employeeName: `${req.employee.users.firstName} ${req.employee.users.lastName}`,
        email: req.employee.companyEmailId,
        currentLimit: req.employee.attendanceRequestRaiseLimit,
      }));
      setRequests(transformedData);
    } catch (error) {
      console.error("Error fetching attendance request limit reset requests:", error);
      toast.error("Failed to fetch requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (companyId) {
      fetchRequests();
    }
  }, [companyId]);

  const handleApprove = async (request: AttendanceRequestLimitResetRequest) => {
    try {
      setProcessingRowId(request.id);
      setProcessingAction('approve');
      await approveAttendanceRequestLimitReset(request.id);
      successConfirmation("Request approved.");
      fetchRequests();
    } catch (error) {
      console.error("Error approving request:", error);
    } finally {
      setProcessingRowId(null);
      setProcessingAction(null);
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      setProcessingRowId(requestId);
      setProcessingAction('reject');
      await rejectAttendanceRequestLimitReset(requestId);
      successConfirmation("Request rejected.");
      fetchRequests();
    } catch (error) {
      console.error("Error rejecting request:", error);
    } finally {
      setProcessingRowId(null);
      setProcessingAction(null);
    }
  };

  const getStatusText = (status: number) => {
    switch (status) {
      case 0:
        return "Pending";
      case 1:
        return "Approved";
      case 2:
        return "Rejected";
      default:
        return "Unknown";
    }
  };

  const getStatusTone = (status: number): "warning" | "success" | "danger" | "neutral" => {
    switch (status) {
      case 0:
        return 'warning';
      case 1:
        return 'success';
      case 2:
        return 'danger';
      default:
        return 'neutral';
    }
  };

  const columns = [
    {
      accessorKey: "employeeCode",
      header: "Employee Code",
    },
    {
      accessorKey: "employeeName",
      header: "Employee Name",
    },
    {
      accessorKey: "email",
      header: "Email",
    },
    {
      accessorKey: "currentLimit",
      header: "Current Limit",
      cell: ({ row }: any) => (
        <div >
          {row.original.currentLimit}
        </div>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Requested At",
      cell: ({ row }: any) => (
        <span>{dayjs(row.original.createdAt).format(`DD MMM YYYY ${getTimeTokens().TIME}`)}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: any) => (
        <Badge variant={getStatusTone(row.original.status)}>
          {getStatusText(row.original.status)}
        </Badge>
      ),
    },
    {
      accessorKey: "actions",
      header: "Actions",
      enableSorting: false,
      enableColumnFilter: false,
      cell: ({ row }: any) => {
        const permission = hasPermission(resourceNameMapWithCamelCase.attendanceRequestLimit, permissionConstToUseWithHasPermission.editOthers, row.original);

        return (
          <div className="flex items-center gap-1.5">
            {permission && row.original.status === 0 && (
              <>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="tinted"
                        size="icon-sm"
                        aria-label="Approve"
                        className="[--tint:var(--cta-success)]"
                        disabled={loading || processingRowId === row.original.id}
                        onClick={() => handleApprove(row.original)}
                      />
                    }
                  >
                    {processingRowId === row.original.id && processingAction === 'approve' ? (
                      <Spinner className="size-3.5" aria-hidden />
                    ) : (
                      <Check aria-hidden />
                    )}
                  </TooltipTrigger>
                  <TooltipContent>Approve</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="tinted"
                        size="icon-sm"
                        aria-label="Reject"
                        className="[--tint:var(--cta-danger)]"
                        disabled={loading || processingRowId === row.original.id}
                        onClick={() => handleReject(row.original.id)}
                      />
                    }
                  >
                    {processingRowId === row.original.id && processingAction === 'reject' ? (
                      <Spinner className="size-3.5" aria-hidden />
                    ) : (
                      <X aria-hidden />
                    )}
                  </TooltipTrigger>
                  <TooltipContent>Reject</TooltipContent>
                </Tooltip>
              </>
            )}
            {!permission && (
              <span className="text-xs text-muted-foreground">Not Allowed</span>
            )}
          </div>
        );
      },
    },
  ];

  if (!loading && requests.length === 0) {
    return null;
  }

  return (
    <div className="mt-10">
        <h3 className="flex items-center gap-2 text-lg font-bold">
          Pending Limit Reset Requests
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Approving this request will double the employee's current attendance request limit"
                />
              }
            >
              <CircleHelp aria-hidden />
            </TooltipTrigger>
            <TooltipContent>
              Approving this request will double the employee&apos;s current attendance request limit
            </TooltipContent>
          </Tooltip>
        </h3>
        <DataTable
          caption="Pending Limit Reset Requests"
          columns={columns}
          data={requests}
          getRowId={(r: any) => String(r.id)}
          loading={loading}
          stateKey="attendance.limitReset"
          groupableColumns={false}
          searchPlaceholder="Search requests…"
        />
    </div>
  );
}

export default AttendanceRequestLimitReset;
