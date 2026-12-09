import { getAllTasks, deleteTask, getTasksByProjectId, getAllTasksWithMetrics } from "@services/tasks";
import React, { useEffect, useState, useCallback } from "react";
import TaskFormDialog, { taskRowToDialogTask } from "@pages/employee/tasks/components/TaskFormDialog";
import { useLocation, useNavigate } from "react-router-dom";
import { deleteConfirmation } from "@utils/modal";
import dayjs from "dayjs";
import Loader from "@app/modules/common/utils/Loader";
import OverlayTrigger from "react-bootstrap/OverlayTrigger";
import Tooltip from "react-bootstrap/Tooltip";
import { PATH_SEPARATOR } from "@utils/presetTaskHierarchy";
import { getTimeTokens } from '@utils/timeFormat';
import { canDelete } from '@utils/can';
import { Pencil, Trash2 } from "lucide-react";
import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';
import { RowAction } from '@/ds/patterns/row-action';
import { Badge } from '@/ds/ui/badge';
import Button from '@/components/common/button/Button';
import { ButtonVariant } from '@/components/common/button/button-variants';

interface Props {
    projectId?: string;
}

const TasksMainTable: React.FC<Props> = ({projectId}) => {
    const [showTaskModal, setShowTaskModal] = useState(false);
    const [tasks, setTasks] = useState<any[]>([]);
    const [isEdit, setIsEdit] = useState(false);
    const [selectedTask, setSelectedTask] = useState<any>(null);
    const [open, setOpen] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const [tasksMetrics, setTasksMetrics] = useState<any[]>([]);

    const fetchTasks = useCallback(async () => {
        try {
            setIsLoading(true);
            const response1 = await getAllTasksWithMetrics()
            // console.log("response1", response1);

            setTasksMetrics(response1.tasks);
            if(projectId){
                const response = await getTasksByProjectId(projectId)

                setTasks(response.data.tasks);
            }else{
                const response = await getAllTasks();

                setTasks(response.data.tasks);
            }
        } catch (error) {
            console.error("Error fetching tasks:", error);
        } finally {
            setIsLoading(false);
        }
    }, [projectId]);

    useEffect(() => {
        fetchTasks();
    }, [fetchTasks]);

    const handleNewTaskClick = () => {
        setSelectedTask(null);
        setIsEdit(false);
        setShowTaskModal(true);
    };

    // Landed here from the mobile bottom-nav "+" quick-actions sheet — open the
    // New Task modal immediately instead of making the user find/tap the button.
    // Clears the nav state after so a back/forward or refresh doesn't re-trigger it.
    useEffect(() => {
        if ((location.state as any)?.quickAction === 'newTask') {
            handleNewTaskClick();
            navigate(location.pathname, { replace: true, state: {} });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleEditTask = (task: any) => {
        setSelectedTask(task);
        setIsEdit(true);
        setShowTaskModal(true);
    };

    const handleTaskModalClose = () => {
        setShowTaskModal(false);
        setSelectedTask(null);
        setIsEdit(false);
    };

    const handleTaskSubmitSuccess = (taskData: any) => {
        fetchTasks();
        handleTaskModalClose();
    };

    const handleDeleteTask = async (task: any) => {
        try {
            const sure = await deleteConfirmation("Task deleted.");
            if (!sure) return;
            await deleteTask(task.id);
            fetchTasks();
        } catch (error) {
            console.error('Error deleting task:', error);
        }
    };

    if(isLoading){
        return <Loader />;
    }

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: "serialNumber",
            header: "Sr. No.",
            cell: ({ row }) => row.index + 1,
            enableSorting: false,
        },
        {
            accessorKey: "taskName",
            header: "Task Name",
            cell: ({ row }) => {
                // The name is the task's own name (the selected node's), exactly as stored.
                const taskName = row?.original?.taskName || "N/A";
                // Ancestors only, derived server-side from the configuration link. Empty
                // for custom tasks and for rows created before the link existed — those
                // render exactly as they always did.
                const ancestors: string[] = row?.original?.taskParentPath || [];
                const hierarchy = ancestors.join(PATH_SEPARATOR);

                return (
                    <OverlayTrigger
                        placement="top"
                        overlay={
                            <Tooltip id={`tooltip-taskname-${row?.original?.id}`}>
                                {hierarchy ? `${hierarchy}${PATH_SEPARATOR}${taskName}` : taskName}
                            </Tooltip>
                        }
                    >
                        <div style={{ maxWidth: '200px', cursor: 'pointer' }}>
                            <div
                                style={{
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                }}
                            >
                                {taskName}
                            </div>
                            {hierarchy && (
                                // Ellipsised from the LEFT so the nearest ancestors — the
                                // ones that disambiguate the task — stay visible on a deep path.
                                <div
                                    style={{
                                        fontSize: '11px',
                                        color: '#8893a0',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        direction: 'rtl',
                                        textAlign: 'left',
                                    }}
                                >
                                    <bdi>{hierarchy}</bdi>
                                </div>
                            )}
                        </div>
                    </OverlayTrigger>
                );
            },
        },
        {
            accessorKey: "taskDescription",
            header: "Description",
            cell: ({ row }) => {
                const taskDescription = row?.original?.taskDescription || "N/A";

                return (
                    <OverlayTrigger
                        placement="top"
                        overlay={
                            <Tooltip id={`tooltip-description-${row?.original?.id}`}>
                                {taskDescription}
                            </Tooltip>
                        }
                    >
                        <div
                            style={{
                                maxWidth: '250px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                cursor: 'pointer'
                            }}
                        >
                            {taskDescription}
                        </div>
                    </OverlayTrigger>
                );
            },
        },
        {
            accessorKey: "project",
            header: "Project",
            cell: ({ row }) => row?.original?.project?.title || "N/A",
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => {
                const status = row?.original?.status;
                if (!status || !status.name) return "N/A";
                return (
                    <Badge
                        variant="custom"
                        style={{ '--tone': status.color || '#6c757d' } as React.CSSProperties}
                    >
                        {status.name}
                    </Badge>
                );
            },
        },
        {
            accessorKey: "priority",
            header: "Priority",
            cell: ({ row }) => {
                const priority = row?.original?.priority;
                if (!priority || !priority.name) return "N/A";
                return (
                    <Badge
                        variant="custom"
                        style={{ '--tone': priority.color || '#6c757d' } as React.CSSProperties}
                    >
                        {priority.name}
                    </Badge>
                );
            },
        },
        {
            accessorKey: "assignedTo",
            header: "Assigned To",
            cell: ({ row }) => row?.original?.assignedTo?.users?.firstName + " " + row?.original?.assignedTo?.users?.lastName || "N/A",
        },
        {
            accessorKey: "createdBy",
            header: "Created By",
            cell: ({ row }) =>
                row?.original?.createdBy?.users?.firstName + " " + row?.original?.createdBy?.users?.lastName || "N/A",
        },
        {
            accessorKey: "startDate",
            header: "Start Date",
            cell: ({ row }) =>
                row?.original?.startDate
                    ? dayjs(row.original.startDate).format("DD-MM-YYYY") + " " + dayjs(row.original.startTime).format(getTimeTokens().TIME)
                    : "N/A",
        },
        {
            accessorKey: "dueDate",
            header: "Due Date",
            cell: ({ row }) =>
                row?.original?.dueDate
                    ? dayjs(row.original.dueDate).format("DD-MM-YYYY") + " " + dayjs(row.original.dueTime).format(getTimeTokens().TIME)
                    : "N/A",
        },
        {
            accessorKey: "completionDate",
            header: "Completion Date",
            cell: ({ row }) => {
                const isCompleted = row?.original?.status?.name?.toLowerCase() === 'completed';
                if (!isCompleted) return "N/A";

                const completionDate = row?.original?.completionDate || row?.original?.updatedAt;
                return completionDate
                    ? dayjs(completionDate).format("DD-MM-YYYY") + " " + dayjs(completionDate).format(getTimeTokens().TIME)
                    : "N/A";
            },
        },
        {
            accessorKey: "cost",
            header: "Cost",
            cell: ({ row }) => {
                const billingType = row?.original?.billingType;
                if (billingType !== "BILLABLE") return "N/A";

                const taskMetric = tasksMetrics.find(metric => metric.id === row?.original?.id);
                return taskMetric?.metrics?.totalCostFormatted || row?.original?.cost || "N/A";
            },
        },
        {
            accessorKey: "Billable",
            header: "Billable",
            cell: ({ row }) => {
                const billingType = row?.original?.billingType;

                if (billingType === "BILLABLE") {
                    return <Badge variant="success">Billable</Badge>;
                }

                if (billingType === "NON_BILLABLE") {
                    return <Badge variant="danger">Non-Billable</Badge>;
                }

                // Return N/A for undefined/null values
                return "N/A";
            },
        },
        {
            accessorKey: "totalTimeLog",
            header: "Total Log Time",
            cell: ({ row }) => {
                const taskMetric = tasksMetrics.find(metric => metric.id === row?.original?.id);
                return taskMetric?.metrics?.totalLogTimeFormatted || "N/A";
            },
        },
        {
            id: "actions",
            header: "Actions",
            enableSorting: false,
            meta: { export: false, pin: "end" },
            cell: ({ row }) => (
                <div className="flex gap-2">
                    <RowAction label="Edit" onClick={() => handleEditTask(row.original)}>
                        <Pencil className="size-4" aria-hidden />
                    </RowAction>
                    {canDelete('tasks') && (
                    <RowAction label="Delete" tint="danger" onClick={() => handleDeleteTask(row.original)}>
                        <Trash2 className="size-4" aria-hidden />
                    </RowAction>
                    )}
                </div>
            ),
        },
    ];

    const handleClose = () => {
        setOpen(false);
    };

    return (
        <>
            <div>
                <div className="d-flex align-items-center justify-content-between mb-4">
                    <div
                        style={{
                            fontFamily: "Barlow",
                            fontSize: "24px",
                            fontWeight: "600",
                        }}
                    >
                        Tasks
                    </div>
                    <div className="d-flex align-items-center gap-3">
                        <Button variant={ButtonVariant.PRIMARY} onClick={handleNewTaskClick}>
                            New Task
                        </Button>
                    </div>
                </div>
                    <DataTable
                        caption="Tasks"
                        columns={columns}
                        data={tasks}
                        getRowId={(r, i) => String(r.id ?? i)}
                        stateKey="TasksMain"
                        onRowClick={(row) => {
                            navigate(`/tasks/${row.id}`, {
                                state: { leadData: row.id },
                            });
                        }}
                        rowLabel={(row) => row.taskName || `Task ${row.id}`}
                    />

                {/* The one task form. This screen used the older one, so a task opened from a
                    project looked and behaved differently from the same task opened on the
                    board — different fields, different validation, different everything. The row
                    shape is the older one, which is what the adapter is for. */}
                {showTaskModal && (
                    <TaskFormDialog
                        open={showTaskModal}
                        onClose={handleTaskModalClose}
                        onSaved={() => handleTaskSubmitSuccess(null)}
                        task={isEdit ? taskRowToDialogTask(selectedTask) : null}
                        // Creating from inside a project: it is already decided, so the picker
                        // opens on it instead of asking a question the screen answers.
                        defaultProjectId={projectId}
                    />
                )}
            </div>
        </>
    );
};

export default TasksMainTable;
