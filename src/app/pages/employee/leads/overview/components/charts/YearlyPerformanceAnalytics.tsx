import React, { useCallback, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { Maximize, Minimize, Settings } from "lucide-react";
import {
  CartesianGrid,
  ComposedChart,
  Label,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppIcon } from "@app/modules/common/components/ui/AppIcon";
import ManageTargetModal from "@pages/employee/leads/overview/components/modals/ManageTargetModal";
import Button from "@/components/common/button/Button";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import IconButton from "@/components/common/button/IconButton";
import { PeriodNavigator } from "@/ds/patterns/period-navigator";
import { Card, CardContent } from "@/ds/ui/card";
import { Spinner } from "@/ds/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { cn } from "@/lib/utils";
import { getMonthlyLeadAnalytics, getMonthlyTargets } from "@services/lead";
import { canSection } from "@utils/can";
import { currencyPrefix, getCurrencySymbol } from "@utils/currency";

interface YearlyPerformanceAnalyticsProps {
  startDate: dayjs.Dayjs;
  title?: string;
}

type LeadValueType = "inquiry" | "received";

const RECEIVED_TINT = { "--tint": "var(--cta-success)" } as React.CSSProperties;

const formatShort = (val: number) => {
  const absVal = Math.abs(val);

  if (absVal >= 10000000)
    return (val / 10000000).toFixed(2).replace(/\.00$/, "") + "Cr";

  if (absVal >= 100000)
    return (val / 100000).toFixed(2).replace(/\.00$/, "") + "L";

  if (absVal >= 1000) return (val / 1000).toFixed(2).replace(/\.00$/, "") + "K";

  return val.toString();
};

const formatLeadCount = (num: any) => {
  const val = typeof num === "number" ? num : parseFloat(num);
  if (isNaN(val)) return num?.toString() || "";

  const absVal = Math.abs(val); // ✅ FIX
  const fullValue = val.toFixed(2);

  let short = "";
  if (absVal >= 10000000)
    short = (val / 10000000).toFixed(2).replace(/\.00$/, "") + " Cr";
  else if (absVal >= 100000)
    short = (val / 100000).toFixed(2).replace(/\.00$/, "") + " L";
  else if (absVal >= 1000)
    short = (val / 1000).toFixed(2).replace(/\.00$/, "") + " K";

  return short ? `${currencyPrefix()}${fullValue} (${short})` : `${currencyPrefix()}${fullValue}`;
};

const YearlyPerformanceAnalytics: React.FC<YearlyPerformanceAnalyticsProps> = ({
  startDate: propStartDate,
  title = "Yearly Value Performance Trend",
}) => {
  const canWrite = canSection("crm.leads", "write");
  const [currentDate, setCurrentDate] = useState<dayjs.Dayjs>(dayjs(propStartDate));
  const [loading, setLoading] = useState<boolean>(true);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<LeadValueType>("inquiry");
  const [targetTypeToEdit, setTargetTypeToEdit] = useState<LeadValueType | null>(null);
  const [rawData, setRawData] = useState<any>(null);
  const [monthlyTargets, setMonthlyTargets] = useState<{
    inquiry: any[];
    received: any[];
  }>({
    inquiry: [],
    received: [],
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const year = currentDate.year();
      const startOfYear = `${year}-01-01`;
      const endOfYear = `${year}-12-31`;

      const [inqTargetsData, recTargetsData, analyticsRes] = await Promise.all([
        getMonthlyTargets(year, "inquiry"),
        getMonthlyTargets(year, "received"),
        getMonthlyLeadAnalytics(startOfYear, endOfYear),
      ]);

      setMonthlyTargets({
        inquiry: inqTargetsData.map((t: any) => ({
          month: t.month,
          target: Number(t.targetAmount),
        })),
        received: recTargetsData.map((t: any) => ({
          month: t.month,
          target: Number(t.targetAmount),
        })),
      });

      if (analyticsRes && analyticsRes.data) {
        const months = [
          "Jan",
          "Feb",
          "Mar",
          "Apr",
          "May",
          "Jun",
          "Jul",
          "Aug",
          "Sep",
          "Oct",
          "Nov",
          "Dec",
        ];
        const actualData = analyticsRes.data.map(
          (item: any, index: number) => ({
            month: months[index] || item.month,
            inquiry: item.inquiryValue || 0,
            received: item.receivedValue || 0,
            inquiryCount: item.inquiryCount || 0,
            receivedCount: item.receivedCount || 0,
          }),
        );
        setRawData({ data: actualData });
      } else {
        setRawData(null);
      }
    } catch (err) {
      console.error("Error in Yearly Performance fetchData:", err);
      setRawData(null);
    } finally {
      setLoading(false);
    }
  }, [currentDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setCurrentDate(dayjs(propStartDate));
  }, [propStartDate]);

  const navigateYear = (direction: "prev" | "next") => {
    const offset = direction === "prev" ? -1 : 1;
    setCurrentDate((prev) => prev.add(offset, "year"));
  };

  const transformedData = useMemo(() => {
    if (!rawData || !rawData.data) return [];

    const inqTargetMap = new Array(12).fill(0);
    monthlyTargets.inquiry.forEach((t: any) => {
      if (t.month >= 0 && t.month < 12) inqTargetMap[t.month] = t.target;
    });

    const recTargetMap = new Array(12).fill(0);
    monthlyTargets.received.forEach((t: any) => {
      if (t.month >= 0 && t.month < 12) recTargetMap[t.month] = t.target;
    });

    const totalInqGoal = inqTargetMap.reduce((a, b) => a + b, 0);
    const totalRecGoal = recTargetMap.reduce((a, b) => a + b, 0);

    let cumInquiry = 0;
    let cumReceived = 0;
    let cumInqCount = 0;
    let cumRecCount = 0;
    let cumInqTarget = 0;
    let cumRecTarget = 0;
    let sumForAverage = 0;

    // Find the last index where we actually have lead activity
    const lastActiveIndex = [...rawData.data].reverse().findIndex(item => (item.inquiryCount > 0 || item.receivedCount > 0));
    const cutoffIndex = lastActiveIndex === -1 ? -1 : rawData.data.length - 1 - lastActiveIndex;

    const dataPoints = rawData.data.map((item: any, index: number) => {
      cumInquiry += item.inquiry;
      cumReceived += item.received;
      cumInqCount += item.inquiryCount;
      cumRecCount += item.receivedCount;
      cumInqTarget += inqTargetMap[index];
      cumRecTarget += recTargetMap[index];

      const currentValue = viewMode === "inquiry" ? cumInquiry : cumReceived;
      const currentTarget =
        viewMode === "inquiry" ? cumInqTarget : cumRecTarget;
      const totalGoal = viewMode === "inquiry" ? totalInqGoal : totalRecGoal;

      // Stop the line if we are past the cutoff point
      const isPastData = index > cutoffIndex;
      if (!isPastData) {
        sumForAverage += currentValue;
      }

      return {
        label: item.month,
        cumInquiry,
        cumReceived,
        currentValue: isPastData ? null : currentValue,
        currentTarget,
        totalGoal,
        totalInqGoal,
        totalRecGoal,
        inquiryCount: item.inquiryCount,
        receivedCount: item.receivedCount,
        cumInqCount,
        cumRecCount,
        gap: Number((currentValue - totalGoal).toFixed(2)),
      };
    });

    const historicalAverage = cutoffIndex >= 0 ? sumForAverage / (cutoffIndex + 1) : 0;
    let lastProjection = dataPoints[cutoffIndex]?.currentValue || 0;
    const totalMonths = 12;

    return dataPoints.map((point: any, index: number) => {
      let projectionValue = null;
      if (index === cutoffIndex) {
        projectionValue = point.currentValue;
      } else if (index > cutoffIndex) {
        lastProjection += historicalAverage;
        projectionValue = lastProjection;
      }

      // Dynamic Required Pace calculation: (Target - Current) / Remaining
      const remainingTime = totalMonths - index;
      const progress = point.currentValue ?? lastProjection;
      const targetVal = point.totalGoal;
      const requiredPace = remainingTime > 0 
        ? Math.max(0, (targetVal - progress) / remainingTime)
        : 0;

      return {
        ...point,
        projectionValue: (projectionValue !== null && projectionValue > 0) 
          ? Number(projectionValue.toFixed(2)) 
          : null,
        requiredPace: Number(requiredPace.toFixed(2)),
      };
    });
  }, [rawData, monthlyTargets, viewMode]);

  const toggleExpand = () => setIsExpanded(!isExpanded);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const actual =
        payload.find((p: any) => p.dataKey === "currentValue")?.value || 0;
      const actualCount =
        viewMode === "inquiry"
          ? payload[0]?.payload.cumInqCount || 0
          : payload[0]?.payload.cumRecCount || 0;
      const totalGoal = payload[0]?.payload.totalGoal || 0;
      const gap = Number((actual - totalGoal).toFixed(2));

      return (
        <div className="bg-white p-3 shadow-lg rounded-3 border">
          <p
            className="fw-bold text-dark mb-2 border-bottom pb-1"
            style={{ fontSize: "13px" }}
          >
            {label} {currentDate.format("YYYY")} Overview
          </p>

          <div className="d-flex justify-content-between gap-4 mb-2">
            <span className="text-primary fw-bold" style={{ fontSize: "12px" }}>
              Actual (Cumul.):
            </span>
            <div className="text-end">
              <span
                className="fw-bold text-dark d-block"
                style={{ fontSize: "12px" }}
              >
                {formatLeadCount(actual)}
              </span>
              <span className="text-muted d-block" style={{ fontSize: "10px" }}>
                {actualCount} leads
              </span>
            </div>
          </div>

          <div className="d-flex justify-content-between gap-4 mb-2">
            <span className="text-danger fw-bold" style={{ fontSize: "12px" }}>
              Yearly Goal:
            </span>
            <span className="fw-bold text-dark" style={{ fontSize: "12px" }}>
              {formatLeadCount(totalGoal)}
            </span>
          </div>

          <div className="mt-2 pt-2 border-top d-flex justify-content-between gap-4">
            <span className="text-info fw-bold" style={{ fontSize: "11px" }}>
              <AppIcon name="bi-lightning-charge-fill" className="me-1" />
              Required Monthly Pace:
            </span>
            <span className="text-info fw-bold" style={{ fontSize: "11px" }}>
              {formatLeadCount(payload[0]?.payload.requiredPace)}
            </span>
          </div>

          {payload.find((p: any) => p.dataKey === "projectionValue") && (
            <div className="d-flex justify-content-between gap-4 mb-2">
              <span className="fw-bold" style={{ fontSize: "12px", color: "#8B5CF6" }}>Smart Forecast:</span>
              <span className="fw-bold" style={{ fontSize: "12px", color: "#8B5CF6" }}>
                {formatLeadCount(payload.find((p: any) => p.dataKey === "projectionValue").value)}
              </span>
            </div>
          )}

          <div className="mt-2 pt-2 border-top d-flex justify-content-between gap-4">
            <span
              className={
                gap >= 0 ? "text-success fw-bold" : "text-danger fw-bold"
              }
              style={{ fontSize: "12px" }}
            >
              Gap to Goal:
            </span>
            <span
              className={
                gap >= 0 ? "text-success fw-bold" : "text-danger fw-bold"
              }
              style={{ fontSize: "12px" }}
            >
              {gap > 0
                ? `+${formatLeadCount(gap)}`
                : formatLeadCount(gap)}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  if (loading)
    return (
      <Card variant="panel" className="gap-0 py-0" style={{ height: "400px" }}>
        <CardContent className="flex h-full flex-col items-center justify-center text-center">
          <Spinner className="size-6 text-primary" />
          <p className="text-muted mt-2 small">Compiling Yearly Data...</p>
        </CardContent>
      </Card>
    );

  const finalSummary = transformedData[transformedData.length - 1] || {
    cumInquiry: 0,
    cumReceived: 0,
    currentValue: 0,
    currentTarget: 0,
    totalGoal: 0,
  };

  return (
    <div
      className={cn("w-100", isExpanded && "fixed-top h-100 p-4 bg-white")}
      style={{ zIndex: 1070 }}
    >
      <Card
        variant="panel"
        className={cn("gap-0 overflow-hidden py-0", isExpanded ? "h-100" : "mb-4")}
        style={{
          height: isExpanded ? "100%" : "550px",
        }}
      >
        <div className="px-4 py-3 border-bottom bg-white">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <div className="d-flex align-items-center gap-2">
              <h5
                className="fw-bold m-0 text-dark"
                style={{ letterSpacing: "-0.02em", fontSize: "18px" }}
              >
                {title}
              </h5>
            </div>
            <div className="d-flex align-items-center gap-2">
              {canWrite && (
                <Button
                  variant={ButtonVariant.TINTED}
                  size={ButtonSize.SM}
                  startIcon={<Settings aria-hidden />}
                  style={viewMode === "received" ? RECEIVED_TINT : undefined}
                  onClick={() => setTargetTypeToEdit(viewMode)}
                >
                  {viewMode === "inquiry" ? "Set Inquiry Goal" : "Set Received Goal"}
                </Button>
              )}
              <div
                className="vr mx-1 my-1 text-muted opacity-25"
                style={{ height: "20px" }}
              ></div>
              <IconButton
                variant={ButtonVariant.OUTLINE}
                size={ButtonSize.SM}
                icon={isExpanded ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
                label={isExpanded ? "Exit full screen" : "Full screen"}
                onClick={toggleExpand}
              />
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-3">
            <PeriodNavigator
              label={currentDate.format("YYYY")}
              unit="year"
              onPrevious={() => navigateYear("prev")}
              onNext={() => navigateYear("next")}
            />
            <ToggleGroup
              aria-label="Value shown"
              variant="outline"
              size="sm"
              spacing={0}
              value={[viewMode]}
              onValueChange={([next]) => next && setViewMode(next as LeadValueType)}
            >
              <ToggleGroupItem value="inquiry">Inquiry Value</ToggleGroupItem>
              <ToggleGroupItem value="received">Received Value</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        <CardContent className="p-4">
          <div
            style={{
              width: "100%",
              height: isExpanded ? "calc(100% - 150px)" : "420px",
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={transformedData}
                margin={{ top: 20, right: 40, left: 35, bottom: 3 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#F1F5F9"
                />
                <XAxis
                  dataKey="label"
                  axisLine={{ stroke: "#CBD5F5", strokeWidth: 1 }}
                  tickLine={false}
                  tick={{ fill: "#475569", fontSize: 12 }}
                  dy={10}
                >
                  <Label
                    value="Months"
                    offset={-25}
                    position="insideBottom"
                    fill="#64748B"
                    fontSize={11}
                    fontWeight={700}
                  />
                </XAxis>
                <YAxis
                  axisLine={{ stroke: "#CBD5F5", strokeWidth: 1 }}
                  tickLine={false}
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  width={55}
                  tickFormatter={(val) => formatShort(val)}
                >
                  <Label
                    value={`Cumulative Value (${getCurrencySymbol()})`}
                    angle={-90}
                    position="insideLeft"
                    offset={-20}
                    fill="#64748B"
                    fontSize={11}
                    fontWeight={700}
                    style={{ textAnchor: "middle" }}
                  />
                </YAxis>
                <Tooltip
                  content={<CustomTooltip />}
                />
                <Legend
                  verticalAlign="top"
                  align="center"
                  iconType="circle"
                  wrapperStyle={{ paddingBottom: "30px", fontSize: "12px" }}
                />

                <Line
                  type="monotone"
                  dataKey="currentValue"
                  name={`Actual ${viewMode === "inquiry" ? "Inquiries" : "Received"} (Cumul.)`}
                  stroke={viewMode === "inquiry" ? "#2563EB" : "#10B981"}
                  strokeWidth={3}
                  dot={{
                    r: 4,
                    fill: viewMode === "inquiry" ? "#2563EB" : "#10B981",
                  }}
                  activeDot={{ r: 6 }}
                  animationDuration={1500}
                />

                {finalSummary.totalGoal > 0 && (
                  <Line
                    type="monotone"
                    dataKey="currentTarget"
                    name={`${viewMode === "inquiry" ? "Inquiry" : "Received"} Goal Path`}
                    stroke="#EF4444"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                  />
                )}

                <Line
                  type="monotone"
                  dataKey="projectionValue"
                  name="Smart Forecast"
                  stroke="#8B5CF6"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
        <div className="px-4 pb-4">
          <div className="mt-3 pt-3 border-top">
            <p
              className="m-0 text-muted"
              style={{ fontSize: "11px", lineHeight: "1.6" }}
            >
              For {currentDate.format("YYYY")}, you have realized{" "}
              <span className="fw-bold text-dark">
                {formatLeadCount(finalSummary.currentValue)}
              </span>{" "}
              {finalSummary.currentTarget > 0 ? (
                <>
                  {" "}
                  (
                  {Math.round(
                    (finalSummary.currentValue / finalSummary.currentTarget) *
                      100,
                  )}
                  % of yearly goal path) out of{" "}
                  <span className="fw-bold text-dark">
                    {formatLeadCount(finalSummary.currentTarget)}
                  </span>{" "}
                  {viewMode} target.
                  {finalSummary.currentValue < finalSummary.currentTarget && (
                    <>
                      {" "}
                      Current gap to target path is{" "}
                      <span className="fw-bold text-danger">
                        {formatLeadCount(
                          finalSummary.currentTarget -
                            finalSummary.currentValue,
                        )}
                      </span>
                      .
                    </>
                  )}
                </>
              ) : (
                <> against the current {viewMode} landscape.</>
              )}
            </p>
          </div>
        </div>
      </Card>

      <ManageTargetModal
        show={!!targetTypeToEdit}
        onHide={() => setTargetTypeToEdit(null)}
        targetType={targetTypeToEdit || undefined}
        initialYear={currentDate.year()}
        onSave={() => fetchData()}
      />
    </div>
  );
};

export default YearlyPerformanceAnalytics;
