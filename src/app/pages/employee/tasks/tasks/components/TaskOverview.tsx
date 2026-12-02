import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/ds/ui/card';
import { Badge } from '@/ds/ui/badge';
import { toneStyle } from '@/ds/lib/tone';
import dayjs from 'dayjs';
import { projectOverviewIcons } from '@metronic/assets/sidepanelicons';
import { useNavigate } from 'react-router-dom';
import { getTimeTokens } from '@utils/timeFormat';

interface TaskOverviewProps {
    task: any;
}

const TaskOverview: React.FC<TaskOverviewProps> = ({ task }) => {
    const navigate = useNavigate();
    console.log("task",task);
    
    type TaskStatus = string | { name?: string; color?: string } | null | undefined;

    const getStatusColor = (status: TaskStatus) => {
        if (!status) return '#6c757d';
        if (typeof status === 'object' && status?.color) return status.color;
        const value = typeof status === 'string' ? status : status?.name || '';
        switch (value.toLowerCase()) {
            case 'ongoing':
                return '#ff9500';
            case 'completed':
                return '#28a745';
            case 'pending':
                return '#ffc107';
            case 'overdue':
                return '#dc3545';
            default:
                return '#6c757d';
        }
    };

    const formatDate = (date: string) => {
        if (!date) return '-';
        return dayjs(date).format('DD/MM/YYYY');
    };

    const formatTime = (date: string) => {
        if (!date) return '-';
        return dayjs(date).format(getTimeTokens().TIME);
    };

    const formatDuration = (minutes: number) => {
        if (!minutes) return '-';
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}h ${mins}m ${minutes < 60 ? `${minutes}s` : ''}`;
    };

    const formatTimeDifference = (startDate: string, startTime: string, endDate: string, endTime: string) => {
        // console.log("startDate", startDate);
        // console.log("startTime", startTime);
        // console.log("endDate", endDate);
        // console.log("endTime", endTime);

        if (!startDate || !endDate) return '-';

        // Extract just the time portion from the datetime strings
        const extractTime = (timeString: string) => {
            if (!timeString) return '00:00';
            return dayjs(timeString).format('HH:mm');
        };

        // Get date portion (without time) and combine with extracted time
        const startDateOnly = dayjs(startDate).format('YYYY-MM-DD');
        const endDateOnly = dayjs(endDate).format('YYYY-MM-DD');

        const startTimeOnly = extractTime(startTime);
        const endTimeOnly = extractTime(endTime);

        // Combine date and time properly
        const startDateTime = `${startDateOnly} ${startTimeOnly}`;
        const endDateTime = `${endDateOnly} ${endTimeOnly}`;

        // console.log("Combined startDateTime:", startDateTime);
        // console.log("Combined endDateTime:", endDateTime);

        const start = dayjs(startDateTime);
        const end = dayjs(endDateTime);

        const totalMinutes = end.diff(start, 'minutes');
        // console.log("Total minutes difference:", totalMinutes);

        if (totalMinutes <= 0) return '-';

        const days = Math.floor(totalMinutes / (24 * 60));
        const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
        const minutes = totalMinutes % 60;

        const parts = [];
        if (days > 0) parts.push(`${days}D`);
        if (hours > 0) parts.push(`${hours}H`);
        if (minutes > 0) parts.push(`${minutes}M`);

        return parts.length > 0 ? parts.join(' ') : '0M';
    };

    const asText = (v: any) => {
        if (v == null) return '-';
        if (typeof v === 'object') {
            return v.name ?? v.title ?? v.label ?? '-';
        }
        return String(v);
    };

    const isTaskCompleted = () => {
        if (!task?.status) return false;
        const statusName = typeof task.status === 'object' ? task.status.name : task.status;
        return statusName?.toLowerCase() === 'completed';
    };

    const calculateTimeTaken = () => {
        if (!task?.startDate || !task?.startTime || !isTaskCompleted()) {
            return '-';
        }

        const startDateTime = dayjs(`${dayjs(task.startDate).format('YYYY-MM-DD')} ${dayjs(task.startTime).format('HH:mm')}`);
        const completionDateTime = task?.completionDate ? dayjs(task.completionDate) : (task?.updatedAt ? dayjs(task.updatedAt) : dayjs());

        const totalMinutes = completionDateTime.diff(startDateTime, 'minutes');

        if (totalMinutes <= 0) return '-';

        const days = Math.floor(totalMinutes / (24 * 60));
        const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
        const minutes = totalMinutes % 60;

        const parts = [];
        if (days > 0) parts.push(`${days}D`);
        if (hours > 0) parts.push(`${hours}H`);
        if (minutes > 0) parts.push(`${minutes}M`);

        return parts.length > 0 ? parts.join(' ') : '0M';
    };

    const calculateTotalLoggedTime = () => {
        if (!task?.timesheets || task.timesheets.length === 0) {
            return '-';
        }

        const totalHours = task.timesheets.reduce((total: number, timesheet: any) => {
            return total + (parseInt(timesheet?.logTimeHours) || 0);
        }, 0);

        const totalMinutes = task.timesheets.reduce((total: number, timesheet: any) => {
            return total + (parseInt(timesheet?.logTimeMinutes) || 0);
        }, 0);

        const totalSeconds = task.timesheets.reduce((total: number, timesheet: any) => {
            return total + (parseInt(timesheet?.logTimeSeconds) || 0);
        }, 0);

        // Convert everything to total minutes for proper calculation
        const totalMinutesCalculated = (totalHours * 60) + totalMinutes + Math.floor(totalSeconds / 60);
        const remainingSeconds = totalSeconds % 60;

        if (totalMinutesCalculated <= 0 && remainingSeconds <= 0) return '-';

        const finalHours = Math.floor(totalMinutesCalculated / 60);
        const finalMinutes = totalMinutesCalculated % 60;

        const parts = [];
        if (finalHours > 0) parts.push(`${finalHours}H`);
        if (finalMinutes > 0) parts.push(`${finalMinutes}M`);
        if (remainingSeconds > 0 && finalHours === 0) parts.push(`${remainingSeconds}S`);

        return parts.length > 0 ? parts.join(' ') : '0M';
    };

    const statusLabel =
        (typeof task?.status === 'object' ? task?.status?.name : task?.status) || 'Ongoing';
    const priorityLabel =
        (typeof task?.priority === 'object' ? task?.priority?.name : task?.priority) || '-';
    const priorityColor =
        typeof task?.priority === 'object' && task?.priority?.color
            ? (task.priority.color as string)
            : '#6c757d';

    return (
        <div className="mt-5 p-2 md:p-4">
            <Card variant="panel" className="mb-5 gap-0 py-0">
                <CardHeader className="px-6 pt-5 pb-2">
                    <CardTitle className="text-sm font-medium">Description</CardTitle>
                </CardHeader>
                <CardContent className="px-6 pb-5 pt-2">
                    <p className="m-0 text-sm font-normal">{task?.taskDescription}</p>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
                <Card variant="panel" className="h-full gap-0 py-0">
                    <CardHeader className="flex-row items-center gap-3 px-4 pt-4 pb-2 md:px-6 md:pt-6">
                        <img
                            src={projectOverviewIcons?.taskIcon?.default}
                            alt=""
                            className="size-11"
                        />
                        <CardTitle className="text-[19px]">Task Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 px-4 pt-2 pb-6 md:px-6">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Current Status</span>
                            <Badge
                                variant="custom"
                                style={toneStyle(getStatusColor(task?.status as any))}
                            >
                                {statusLabel}
                            </Badge>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Task Name</span>
                            <span className="max-w-[60%] break-words text-end text-sm font-normal">
                                {task?.title || task?.taskName || '-'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Project</span>
                            <button
                                type="button"
                                data-wt-control="link"
                                className="max-w-[60%] cursor-pointer break-words text-end text-sm font-normal text-primary"
                                onClick={() => navigate(`/projects/${task?.project?.id}`)}
                            >
                                {asText(task?.project)}
                            </button>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Priority</span>
                            <Badge variant="custom" style={toneStyle(priorityColor)}>
                                {priorityLabel}
                            </Badge>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Billable</span>
                            <span className="text-sm font-normal">
                                {task?.billingType === 'NON_BILLABLE' ? 'No' : 'Yes'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Assigned to</span>
                            <span className="max-w-[60%] break-words text-end text-sm font-normal">
                                {asText(
                                    task?.assignedTo?.users?.firstName +
                                        ' ' +
                                        task?.assignedTo?.users?.lastName,
                                )}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Review By</span>
                            <span className="max-w-[60%] break-words text-end text-sm font-normal">
                                {asText(task?.reviewedBy ?? '-')}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Review Status</span>
                            <span className="max-w-[60%] break-words text-end text-sm font-normal">
                                {asText(task?.reviewStatus ?? '-')}
                            </span>
                        </div>
                    </CardContent>
                </Card>

                <Card variant="panel" className="h-full gap-0 py-0">
                    <CardHeader className="flex-row items-center gap-3 px-4 pt-4 pb-2 md:px-6 md:pt-6">
                        <img
                            src={projectOverviewIcons.portalssIcon.default}
                            alt=""
                            className="size-11"
                        />
                        <CardTitle className="text-[19px]">Progress</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 px-4 pt-2 pb-6 md:px-6">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Start Time</span>
                            <span className="text-sm font-normal">
                                {formatDate(task?.startDate)} {formatTime(task?.startTime)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Due Time</span>
                            <span className="text-sm font-normal">
                                {formatDate(task?.dueDate)} {formatTime(task?.dueTime)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Time Scheduled</span>
                            <span className="text-sm font-normal">
                                {formatTimeDifference(
                                    task?.startDate,
                                    task?.startTime,
                                    task?.dueDate,
                                    task?.dueTime,
                                )}
                            </span>
                        </div>
                        {isTaskCompleted() && (
                            <div className="border-t pt-3">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="text-sm font-medium">Completion Time</span>
                                    <span className="text-sm font-normal text-destructive">
                                        {formatDate(task?.completionDate || task?.updatedAt) || '-'}{' '}
                                        {formatTime(task?.completionDate || task?.updatedAt) || ''}
                                    </span>
                                </div>
                            </div>
                        )}
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Time taken</span>
                            <span className="text-sm font-normal text-destructive">
                                {calculateTimeTaken()}
                            </span>
                        </div>
                        <div className="border-t pt-3">
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm font-medium">Total Logged Time</span>
                                <span className="text-sm font-normal text-primary">
                                    {calculateTotalLoggedTime()}
                                </span>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card variant="panel" className="h-full gap-0 py-0">
                    <CardHeader className="flex-row items-center gap-3 px-4 pt-4 pb-2 md:px-6 md:pt-6">
                        <img
                            src={projectOverviewIcons.portalssIcon.default}
                            alt=""
                            className="size-11"
                        />
                        <CardTitle className="text-[19px]">Portal</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 px-4 pt-2 pb-6 md:px-6">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Visibility</span>
                            <span className="text-sm font-normal">{asText(task?.visibility)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Created by</span>
                            <span className="text-sm font-normal">
                                {asText(task?.createdBy?.users?.firstName)}{' '}
                                {asText(task?.createdBy?.users?.lastName)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Created Date</span>
                            <span className="text-sm font-normal">
                                {formatDate(task?.createdAt) || '-'} {formatTime(task?.createdAt) || ''}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Last Edited by</span>
                            <span className="text-sm font-normal">
                                {task?.lastEditedBy?.users?.firstName}{' '}
                                {task?.lastEditedBy?.users?.lastName}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">Last Edited</span>
                            <span className="text-sm font-normal">
                                {formatDate(task?.updatedAt) || '21/3/2025'}{' '}
                                {formatTime(task?.updatedAt) || '12:23AM'}
                            </span>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default TaskOverview;
