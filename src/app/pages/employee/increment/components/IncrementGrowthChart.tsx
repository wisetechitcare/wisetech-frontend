import React from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { formatCurrencyRounded, currencyPrefix } from '@utils/currency';
import { T } from '@app/modules/common/components/ui/tokens';
import { SkeletonBlock } from '@app/modules/common/components/Skeleton';
import { Panel, EmptyState } from './widgets';

interface ChartPoint {
    label: string;
    salary: number;
    /** Salary from a revision that has not taken effect yet — drawn dashed. */
    scheduled?: boolean;
    /** Marks today's month with a reference line. */
    isCurrentMonth?: boolean;
}

/** What the chart plots: the in-effect line and the scheduled line are separate series. */
interface PlotPoint {
    label: string;
    actual: number | null;
    scheduled: number | null;
    isScheduled: boolean;
}

/**
 * Split the points into an in-effect series and a scheduled series. The scheduled one starts on
 * the last in-effect month, so the dashed step rises from where the solid line ends.
 */
function toPlotPoints(data: ChartPoint[]): PlotPoint[] {
    return data.map((point, i) => {
        const nextIsScheduled = !!data[i + 1]?.scheduled;
        return {
            label: point.label,
            actual: point.scheduled ? null : point.salary,
            scheduled: point.scheduled || nextIsScheduled ? point.salary : null,
            isScheduled: !!point.scheduled,
        };
    });
}

interface ChartProps {
    data: ChartPoint[] | undefined;
    loading: boolean;
    showSensitiveData: boolean;
    title?: string;
    subtitle?: string;
    /** 'step' = stepAfter line (yearly monthly chart), 'smooth' = monotone (all-time career chart) */
    chartType?: 'step' | 'smooth';
    accentColor?: string;
    height?: number;
}

interface TooltipEntry {
    value?: number | null;
    payload?: PlotPoint;
}

interface CustomTooltipProps {
    active?: boolean;
    payload?: TooltipEntry[];
    label?: string;
    showSensitiveData: boolean;
}

const CustomTooltip = ({ active, payload, label, showSensitiveData }: CustomTooltipProps) => {
    const point = payload?.[0]?.payload;
    if (active && point) {
        const value = point.actual ?? point.scheduled ?? 0;
        return (
            <Paper elevation={3} sx={{
                p: '8px 12px',
                borderRadius: `${T.radius.sm}px`,
                border: `1px solid ${T.color.line}`,
                bgcolor: 'rgba(255,255,255,0.97)',
                minWidth: 110,
            }}>
                <Typography sx={{
                    color: T.color.inkSoft, fontSize: '0.72rem', fontWeight: 700, mb: 0.4,
                    textTransform: 'uppercase', letterSpacing: '0.04em',
                }}>
                    {label}
                </Typography>
                <Typography sx={{ color: value > 0 ? T.color.ink : T.color.inkFaint, fontSize: '0.95rem', fontWeight: 800 }}>
                    {value <= 0 ? 'No salary' : showSensitiveData ? formatCurrencyRounded(value) : '••••••'}
                </Typography>
                {point.isScheduled && (
                    <Typography sx={{ color: T.color.inkFaint, fontSize: '0.7rem', fontWeight: 700, mt: 0.3 }}>
                        Scheduled · not yet in effect
                    </Typography>
                )}
            </Paper>
        );
    }
    return null;
};

const LegendItem = ({ color, label, dashed = false }: { color: string; label: string; dashed?: boolean }) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Box sx={{ width: 18, borderTop: `2.5px ${dashed ? 'dashed' : 'solid'} ${color}`, opacity: dashed ? 0.6 : 1 }} />
        <Typography sx={{ color: T.color.inkSoft, fontSize: '0.72rem', fontWeight: 600 }}>{label}</Typography>
    </Box>
);

const IncrementGrowthChart = ({
    data,
    loading,
    showSensitiveData,
    title = 'Salary Growth',
    subtitle = 'Historical progression of monthly salary',
    chartType = 'step',
    accentColor = T.color.brand,
    height = 240,
}: ChartProps) => {
    if (loading) {
        return <SkeletonBlock height={height + 80} radius={T.radius.lg} />;
    }

    const gradientId = `grad_${accentColor.replace('#', '')}`;
    const scheduledGradientId = `${gradientId}_scheduled`;
    const interpType = chartType === 'smooth' ? 'monotone' : 'stepAfter';
    const plotData = toPlotPoints(data ?? []);
    const hasScheduled = plotData.some(p => p.isScheduled);
    const currentMonthLabel = data?.find(p => p.isCurrentMonth)?.label;

    return (
        <Panel title={title} subtitle={subtitle}>
            {!data || data.length === 0 ? (
                <EmptyState title="No salary data" subtitle="No revisions have been recorded for this period yet." />
            ) : (
                <Box sx={{ width: '100%', height, mt: 1 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={plotData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={accentColor} stopOpacity={0.18} />
                                    <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id={scheduledGradientId} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={accentColor} stopOpacity={0.07} />
                                    <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={T.color.lineSoft} />
                            <XAxis
                                dataKey="label"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: T.color.inkFaint, fontSize: 11, fontWeight: 600 }}
                                dy={8}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: T.color.inkFaint, fontSize: 11, fontWeight: 600 }}
                                tickFormatter={(v) => showSensitiveData ? `${currencyPrefix()}${(v / 1000).toFixed(0)}k` : '•••'}
                                width={58}
                            />
                            <Tooltip
                                content={<CustomTooltip showSensitiveData={showSensitiveData} />}
                                cursor={{ stroke: accentColor, strokeWidth: 1, strokeDasharray: '4 4' }}
                            />
                            {currentMonthLabel && (
                                <ReferenceLine
                                    x={currentMonthLabel}
                                    stroke={T.color.inkFaint}
                                    strokeDasharray="2 3"
                                    label={{ value: 'Today', position: 'insideTopLeft', fill: T.color.inkFaint, fontSize: 10, fontWeight: 700 }}
                                />
                            )}
                            {hasScheduled && (
                                <Area
                                    type={interpType}
                                    dataKey="scheduled"
                                    stroke={accentColor}
                                    strokeOpacity={0.55}
                                    strokeWidth={2}
                                    strokeDasharray="6 4"
                                    fillOpacity={1}
                                    fill={`url(#${scheduledGradientId})`}
                                    connectNulls={false}
                                    isAnimationActive={false}
                                    activeDot={{ r: 5, strokeWidth: 2, stroke: accentColor, fill: '#fff' }}
                                    dot={false}
                                />
                            )}
                            <Area
                                type={interpType}
                                dataKey="actual"
                                stroke={accentColor}
                                strokeWidth={2.5}
                                fillOpacity={1}
                                fill={`url(#${gradientId})`}
                                connectNulls={false}
                                activeDot={{ r: 5, strokeWidth: 0, fill: accentColor }}
                                dot={plotData.length <= 6 ? { r: 4, fill: accentColor, strokeWidth: 0 } : false}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </Box>
            )}
            {hasScheduled && (
                <Box sx={{ display: 'flex', gap: 2, mt: 1.5, justifyContent: 'flex-end' }}>
                    <LegendItem color={accentColor} label="In effect" />
                    <LegendItem color={accentColor} label="Scheduled" dashed />
                </Box>
            )}
        </Panel>
    );
};

export default IncrementGrowthChart;
