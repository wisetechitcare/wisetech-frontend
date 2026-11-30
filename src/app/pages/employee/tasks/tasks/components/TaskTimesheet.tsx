import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Table } from 'react-bootstrap';
import { Card, CardContent, CardHeader, CardTitle } from '@/ds/ui/card';
import { Spinner } from '@/ds/ui/spinner';
import { ChevronLeft, ChevronRight, Clock, Plus, TriangleAlert } from 'lucide-react';
import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration';
import { getTimesheetByTaskId, deleteTimeSheetById, getAllTimeSheetWithCostByProjectId } from '@services/tasks';
import { fetchAllEmployees } from '@services/employee';
import NewTimeLogForm from '@app/pages/employee/timesheet/employeetimesheet/component/NewTimeLogForm';
import { deleteConfirmation } from '@utils/modal';
import { toast } from '@/ds/ui/sonner';
import { useEventBus } from '@hooks/useEventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { getTimeTokens } from '@utils/timeFormat';
import { getCurrencyLocale, currencyPrefix } from '@utils/currency';
import { ToneChip } from '@app/modules/common/components/ui';
import { Alert, AlertDescription, AlertTitle } from '@/ds/ui/alert';
import { Badge } from '@/ds/ui/badge';
import { Button } from '@/ds/ui/button';

// Extend dayjs with duration plugin
dayjs.extend(duration);

interface TaskTimesheetProps {
    taskId?: string;
    projectId?: string;
    task?: any;
    // Make component reusable by accepting either taskId or projectId
    fetchMode?: 'task' | 'project';
}

interface TimeSheetData {
    id: string;
    taskName: string;
    startTime: string;
    endTime: string;
    billable: boolean;
    cost: number;
    costFormatted: string;
    createdAt: string;
    updatedAt: string;
    employeeId: string;
    hourlyRate: number;
    totalHours: number;
    logTimeHours: number;
    logTimeMinutes: number;
    logTimeSeconds: number;
    workedDuration: string;
    original: {
        employee?: {
            users?: {
                firstName: string;
                lastName: string;
            };
        };
        description?: string;
    };
}

interface ApiResponse {
    hasError: boolean;
    message: string;
    statusCode: number;
    summary: {
        totalEntries: number;
        billableEntries: number;
        totalHours: number;
        totalCost: number;
        totalCostFormatted: string;
    };
    timeSheets: TimeSheetData[];
}

const TaskTimesheet: React.FC<TaskTimesheetProps> = ({ 
    taskId, 
    projectId, 
    task, 
    fetchMode = 'project' 
}) => {
    const [apiResponse, setApiResponse] = useState<ApiResponse | null>(null);
    const [logs, setLogs] = useState<TimeSheetData[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [employees, setEmployees] = useState<any[]>([]);
    const [showAddLogModal, setShowAddLogModal] = useState(false);
    const [activeFilter, setActiveFilter] = useState<'All' | 'Billable' | 'Non Billable'>('All');
    const [selectedTimeSheet, setSelectedTimeSheet] = useState<any>(null);
    const tableContainerRef = useRef<HTMLDivElement>(null);

    // Get the ID to use for fetching based on fetchMode
    const fetchId = useMemo(() => {
        return fetchMode === 'task' ? taskId : projectId;
    }, [fetchMode, taskId, projectId]);

    // Format time duration helper
    const formatDuration = useCallback((hours: number, minutes: number = 0, seconds: number = 0) => {
        if (hours === 0 && minutes === 0 && seconds === 0) return '—';
        
        const totalMinutes = hours * 60 + minutes;
        const totalSeconds = totalMinutes * 60 + seconds;
        
        if (totalSeconds < 60) {
            return `${totalSeconds}s`;
        } else if (totalMinutes < 60) {
            return `${totalMinutes}m`;
        } else {
            const h = Math.floor(totalMinutes / 60);
            const m = totalMinutes % 60;
            return m > 0 ? `${h}h ${m}m` : `${h}h`;
        }
    }, []);

    // Calculate summary from logs
    const calculatedSummary = useMemo(() => {
        if (!logs.length) {
            return {
                totalLogTime: '0h 0m',
                totalCost: `${currencyPrefix()}0`,
                totalLogs: 0,
                billableLogs: 0,
                nonBillableLogs: 0
            };
        }

        // Calculate total seconds from all logs to avoid floating point issues
        const totalSecondsFromLogs = logs.reduce((sum, log) => {
            const hours = log.logTimeHours || 0;
            const minutes = log.logTimeMinutes || 0;
            const seconds = log.logTimeSeconds || 0;
            return sum + (hours * 3600) + (minutes * 60) + seconds;
        }, 0);

        // Convert back to hours, minutes, seconds
        const totalHours = Math.floor(totalSecondsFromLogs / 3600);
        const remainingMinutes = Math.floor((totalSecondsFromLogs % 3600) / 60);
        const remainingSeconds = totalSecondsFromLogs % 60;

        const totalCost = logs.reduce((sum, log) => sum + (log.cost || 0), 0);
        const billableLogs = logs.filter(log => log.billable).length;

        const result = {
            totalLogTime: formatDuration(totalHours, remainingMinutes, remainingSeconds),
            totalCost: `${currencyPrefix()}${totalCost.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            totalLogs: logs.length,
            billableLogs,
            nonBillableLogs: logs.length - billableLogs
        };

        return result;
    }, [logs, formatDuration]);

    const handleAddLogClick = () => {
        setShowAddLogModal(true);
    };

    const handleCloseModal = () => {
        setShowAddLogModal(false);
        setSelectedTimeSheet(null);
    };

    const handleEditTimeSheet = (log: TimeSheetData) => {
        setSelectedTimeSheet(log);
        setShowAddLogModal(true);
    };

    const handleDeleteTimeSheet = async (log: TimeSheetData) => {
        const isConfirmed = await deleteConfirmation("Are you sure you want to delete this timesheet entry?");
        if (isConfirmed) {
            try {
                await deleteTimeSheetById(log.id);
                toast.success("Timesheet entry deleted.");
                await fetchTimesheetData();
            } catch (err) {
                toast.error("Failed to delete timesheet entry");
                console.error('Delete error:', err);
            }
        }
    };

    const handleLogAdded = () => {
        fetchTimesheetData();
        setShowAddLogModal(false);
    };

    const fetchTimesheetData = async () => {
        if (!fetchId) {
            setError("No ID provided for fetching timesheet data");
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);
            
            let response: ApiResponse;

            // RSK-036 (Phase 0B): this branch was commented out, so a TASK id was being sent to
            // the PROJECT endpoint. It only ever returned the right rows because the repository
            // falls back to querying by taskId when the lead-scoped query is empty
            // (db/TaskAndTime.ts). Each mode now calls the endpoint that actually matches it.
            if (fetchMode === 'task') {
                response = await getTimesheetByTaskId(fetchId);
            } else {
                response = await getAllTimeSheetWithCostByProjectId(fetchId, "");
            }

            
            if (response.hasError) {
                throw new Error(response.message || 'Failed to fetch timesheet data');
            }
            
            setApiResponse(response);
            setLogs(response.timeSheets || []);
            
        } catch (err) {
            console.error("Error fetching timesheet data:", err);
            setError(err instanceof Error ? err.message : "Failed to load timesheet data");
            setLogs([]);
            setApiResponse(null);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchTimesheetData();
    }, [fetchId, fetchMode]);

    // Listen for timesheet creation/update events
    useEventBus(EVENT_KEYS.NewTimeLogFromCreated, fetchTimesheetData);

    // Use calculated summary for time (more accurate), but API summary for cost and count
    const displaySummary = useMemo(() => {
        if (apiResponse?.summary) {
            return {
                totalLogTime: calculatedSummary.totalLogTime, // Use calculated time (more accurate)
                totalCost: apiResponse.summary.totalCostFormatted || `${currencyPrefix()}0`, // Use API cost
                totalLogs: apiResponse.summary.totalEntries || 0 // Use API count
            };
        }
        return calculatedSummary;
    }, [apiResponse, calculatedSummary]);

    const summaryCards = [
        {
            title: 'Total Log Time',
            value: displaySummary.totalLogTime,
            icon: 'time',
            bgColor: 'bg-light-primary',
            iconColor: 'text-primary',
            img: "/media/details/timesheetone.png"
        },
        {
            title: 'Total Cost',
            value: displaySummary.totalCost,
            icon: 'wallet',
            bgColor: 'bg-light-success',
            iconColor: 'text-success',
            img: "/media/details/totalCost.png"
        },
        {
            title: 'Total Logs',
            value: displaySummary.totalLogs.toString(),
            icon: 'document',
            bgColor: 'bg-light-info',
            iconColor: 'text-info',
            img: "/media/details/totallogs.png"
        }
    ];

    const filterButtons: Array<'All' | 'Billable' | 'Non Billable'> = ['All', 'Billable', 'Non Billable'];

    const filteredLogs = useMemo(() => {
        return logs.filter(log => {
            switch (activeFilter) {
                case 'Billable':
                    return log.billable === true;
                case 'Non Billable':
                    return log.billable === false;
                default:
                    return true;
            }
        });
    }, [logs, activeFilter]);

    const getEmployeeName = (log: TimeSheetData) => {
        const employee = log.original?.employee;
        if (employee?.users) {
            return `${employee.users.firstName || ''} ${employee.users.lastName || ''}`.trim();
        }
        return log.employeeId || '—';
    };

    // Mobile table navigation functions
    const scrollTableLeft = () => {
        if (tableContainerRef.current) {
            tableContainerRef.current.scrollLeft -= 200;
        }
    };

    const scrollTableRight = () => {
        if (tableContainerRef.current) {
            tableContainerRef.current.scrollLeft += 200;
        }
    };

    if (isLoading) {
        return (
            <div className="p-6">
                <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                    <Spinner className="size-6 text-primary" />
                    <div className="text-muted-foreground">Loading timesheet data...</div>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6">
            <div className="mb-4 grid grid-cols-1 gap-6 md:grid-cols-3">
                {summaryCards.map((card, index) => (
                    <Card key={index} variant="panel" className="h-full gap-0 py-0">
                        <CardContent className="flex items-center gap-4 p-4">
                            <div className={`flex size-12 shrink-0 items-center justify-center rounded-full ${card.bgColor}`}>
                                <img
                                    src={card.img}
                                    alt=""
                                    className="size-6"
                                />
                            </div>
                            <div className="flex w-full items-center justify-between gap-2">
                                <div className="text-sm font-semibold">{card.title}</div>
                                <div className="text-sm font-medium text-primary">{card.value}</div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <Card variant="panel" className="gap-0 py-0">
                <CardHeader className="flex-row items-center justify-between gap-3 px-6 pt-6 pb-2">
                    <CardTitle>Time Logs</CardTitle>
                    <Button onClick={handleAddLogClick}>
                        <Plus aria-hidden className="size-4" />
                        Add Log
                    </Button>
                </CardHeader>
                <CardContent className="px-6 pt-2 pb-6">
                    {/* Filter Buttons */}
                    <div className="d-flex gap-2 mb-6 flex-wrap">
                        {filterButtons.map((filter) => (
                            <Button variant={activeFilter === filter ? 'default' : 'outline'} size="sm" type="submit" aria-pressed={activeFilter === filter}
                                key={filter}
                                onClick={() => setActiveFilter(filter)}
                            >
                                {filter}
                                {filter !== 'All' && (
                                    <Badge variant="info-solid" className="ms-2">
                                        {filter === 'Billable'
                                            ? calculatedSummary.billableLogs
                                            : calculatedSummary.nonBillableLogs}
                                    </Badge>
                                )}
                            </Button>
                        ))}
                    </div>

                    {error && (
                        <Alert variant="danger" className="mb-6">
                            <TriangleAlert aria-hidden />
                            <AlertTitle>Error</AlertTitle>
                            <AlertDescription className="flex flex-wrap items-center gap-2">
                                <span>{error}</span>
                                <Button variant="outline" size="sm" type="button" onClick={fetchTimesheetData}>
                                    Retry
                                </Button>
                            </AlertDescription>
                        </Alert>
                    )}

                    {/* Logs Table */}
                    <div className="table-responsive" ref={tableContainerRef}>
                        {filteredLogs.length > 0 ? (
                            <Table className="table table-row-dashed table-row-gray-300 gy-7">
                                <thead>
                                    <tr style={{ fontFamily: 'Inter', fontWeight: '500', fontSize: '14px', color: '#7A8597' }}>
                                        <th className="min-w-50px text-center">#</th>
                                        <th className="min-w-150px">Task Name</th>
                                        <th className="min-w-150px">Added By</th>
                                        <th className="min-w-120px">Date</th>
                                        <th className="min-w-150px">Logged Time</th>
                                        <th className="min-w-100px">Start Time</th>
                                        <th className="min-w-100px">End Time</th>
                                        <th className="min-w-150px">Completed Time</th>
                                        <th className="min-w-100px text-center">Billable</th>
                                        <th className="min-w-100px">Cost</th>
                                        <th className="min-w-150px">Last Updated</th>
                                        <th className="min-w-120px text-end">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredLogs.map((log, index) => (
                                        <tr key={log.id} style={{ fontFamily: 'Inter', fontWeight: '400', fontSize: '14px', verticalAlign: 'middle' }}>
                                            <td className="text-center">{index + 1}</td>
                                            <td>
                                                <div className="fw-semibold">{log.taskName || '—'}</div>
                                            </td>
                                            <td>
                                                <div className="d-flex align-items-center">
                                                    <span>{getEmployeeName(log)}</span>
                                                </div>
                                            </td>
                                            <td className="text-nowrap">
                                                {dayjs(log.startTime).format('DD MMM YYYY')}
                                            </td>
                                            <td>
                                                <ToneChip
                                                    dense
                                                    tone="brand"
                                                    label={formatDuration(log.logTimeHours, log.logTimeMinutes, log.logTimeSeconds)}
                                                />
                                            </td>
                                            <td className="text-nowrap">{dayjs(log.startTime).format(getTimeTokens().TIME)}</td>
                                            <td className="text-nowrap">{dayjs(log.endTime).format(getTimeTokens().TIME)}</td>
                                            <td className="text-nowrap text-center">{log?.updatedAt ? dayjs(log.updatedAt).format(`DD MMM YYYY ${getTimeTokens().TIME}`) : '—'}</td>
                                            <td className="text-center"> {log.billable ? 'Yes' : 'No'}</td>
                                            <td>
                                                <span className="" style={{color:'#1D5DE1'}}>
                                                    {log.costFormatted || `${currencyPrefix()}${(log.cost || 0).toFixed(2)}`}
                                                </span>
                                            </td>
                                            <td className="text-nowrap">
                                                {log.updatedAt ? dayjs(log.updatedAt).format(`DD MMM YYYY ${getTimeTokens().TIME}`) : '—'}
                                            </td>
                                            <td className="text-end">
                                                <div className="d-flex gap-2 justify-content-end">
                                                    <Button variant="outline" size="sm" type="submit"
                                                        onClick={() => handleEditTimeSheet(log)}
                                                        title="Edit timesheet"
                                                    >
                                                        Edit
                                                    </Button>
                                                    <Button variant="outline" size="sm" type="submit"
                                                        onClick={() => handleDeleteTimeSheet(log)}
                                                        title="Delete timesheet"
                                                    >
                                                        Delete
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        ) : (
                            <div className="py-12 text-center">
                                <div className="mb-4 flex justify-center">
                                    <Clock aria-hidden className="size-10 text-muted-foreground" />
                                </div>
                                <h5 className="mb-3 text-muted-foreground">No Time Logs Found</h5>
                                <p className="mb-4 text-muted-foreground">
                                    {activeFilter === 'All' 
                                        ? "No time logs have been added yet." 
                                        : `No ${activeFilter.toLowerCase()} time logs found.`
                                    }
                                </p>
                                <Button onClick={handleAddLogClick}>
                                    <Plus aria-hidden className="size-4" />
                                    Add First Log
                                </Button>
                            </div>
                        )}
                    </div>

                    {filteredLogs.length > 0 && (
                        <div className="mt-4 flex justify-center gap-3">
                            <Button variant="outline" size="sm" aria-label="Scroll left"
                                onClick={scrollTableLeft}
                            >
                                <ChevronLeft aria-hidden className="size-5" />
                            </Button>
                            <Button variant="outline" size="sm" aria-label="Scroll right"
                                onClick={scrollTableRight}
                            >
                                <ChevronRight aria-hidden className="size-5" />
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Modal */}
            {showAddLogModal && (
                <NewTimeLogForm
                    show={showAddLogModal}
                    onClose={handleCloseModal}
                    timeSheetId={selectedTimeSheet?.id}
                    prefilledProjectId={projectId || task?.project?.id}
                    prefilledTaskId={taskId || task?.id}
                />
            )}
        </div>
    );
};

export default TaskTimesheet;