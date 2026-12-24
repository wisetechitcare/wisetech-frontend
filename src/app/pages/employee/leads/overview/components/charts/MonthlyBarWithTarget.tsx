import React, { useCallback, useEffect, useState } from "react";
import dayjs from "dayjs";
import { Maximize, Minimize, Settings } from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Label,
  LabelList,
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
import { Badge } from "@/ds/ui/badge";
import { Card, CardContent } from "@/ds/ui/card";
import { Spinner } from "@/ds/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { cn } from "@/lib/utils";
import { getMonthlyLeadAnalytics } from "@services/lead";
import { canSection } from "@utils/can";
import { currencyPrefix, getCurrencyLocale, getCurrencySymbol } from "@utils/currency";

interface MonthlyBarWithTargetProps {
  title?: string;
  startDate?: string;
}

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

  const absVal = Math.abs(val);

  let short = "";
  if (absVal >= 10000000)
    short = (val / 10000000).toFixed(2).replace(/\.00$/, "") + " Cr";
  else if (absVal >= 100000)
    short = (val / 100000).toFixed(2).replace(/\.00$/, "") + " L";
  else if (absVal >= 1000)
    short = (val / 1000).toFixed(2).replace(/\.00$/, "") + " K";

  return short
    ? `${val < 0 ? "-" : ""}${currencyPrefix()}${Math.abs(val).toFixed(2)} (${short.replace("-", "")})`
    : `${val < 0 ? "-" : ""}${currencyPrefix()}${Math.abs(val).toFixed(2)}`;
};

const CustomTooltip = ({ active, payload, label, showFullDigits }: any) => {
  if (active && payload && payload.length) {
    return (
      <div
        className="bg-white p-3 shadow-lg rounded-4 border-0"
        style={{ minWidth: "240px", border: "1px solid #F1F5F9" }}
      >
        <p
          className="fw-bold text-dark mb-3 border-bottom pb-2"
          style={{ fontSize: "13px", letterSpacing: "-0.01em" }}
        >
          <AppIcon name="bi-calendar3" className="me-2 text-primary" />
          {label} Performance
        </p>
        <div className="d-flex flex-column gap-2">
          {payload.map((entry: any, index: number) => {
            const count =
              entry.dataKey === "inquiry"
                ? entry.payload.inquiryCount
                : entry.dataKey === "received"
                  ? entry.payload.receivedCount
                  : null;
            const isTarget = entry.name.toLowerCase().includes("target");

            return (
              <div
                key={index}
                className="d-flex justify-content-between align-items-center"
              >
                <div className="d-flex align-items-center gap-2">
                  <div
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      backgroundColor: entry.color,
                    }}
                  ></div>
                  <span
                    className="text-muted fw-medium"
                    style={{ fontSize: "12px" }}
                  >
                    {entry.name}
                  </span>
                </div>
                <div className="text-end">
                  <span
                    className="fw-bold text-dark d-block"
                    style={{ fontSize: "13px" }}
                  >
                    {showFullDigits
                      ? currencyPrefix() + Number(entry.value).toLocaleString(getCurrencyLocale())
                      : formatLeadCount(entry.value)}
                  </span>
                  {!isTarget && count !== undefined && (
                    <span
                      className="text-muted d-block"
                      style={{ fontSize: "10px" }}
                    >
                      {count} leads
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 pt-2 border-top d-flex justify-content-between align-items-center">
          <span
            className="text-muted fw-bold"
            style={{ fontSize: "10px", opacity: 0.6 }}
          >
            VALUE CONVERSION
          </span>
          <Badge variant='success' className="text-[10px] h-[22px]">{`${
              payload[0]?.value > 0
                ? Math.round((payload[1]?.value / payload[0]?.value) * 100)
                : 0
            }% Efficiency`}</Badge>
        </div>
      </div>
    );
  }
  return null;
};

const MonthlyBarWithTarget: React.FC<MonthlyBarWithTargetProps> = ({
  title = "Inquiry vs Received Value Performance",
  startDate: propStartDate,
}) => {
  const canWrite = canSection("crm.leads", "write");
  const [currentDate, setCurrentDate] = useState<dayjs.Dayjs>(dayjs(propStartDate));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [showFullDigits, setShowFullDigits] = useState<boolean>(false);
  const [targetTypeToEdit, setTargetTypeToEdit] = useState<
    "inquiry" | "received" | null
  >(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      const year = currentDate.year();
      const startOfYear = `${year}-01-01`;
      const endOfYear = `${year}-12-31`;

      const response = await getMonthlyLeadAnalytics(startOfYear, endOfYear);

      if (response && response.data) {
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

        const mapped = response.data.map((item: any, index: number) => ({
          month: months[index],
          received: Number(item.receivedValue || 0),
          inquiry: Number(item.inquiryValue || 0),
          receivedCount: Number(item.receivedCount || 0),
          inquiryCount: Number(item.inquiryCount || 0),
          inquiryTarget: Number(item.inquiryTarget || 0),
          receivedTarget: Number(item.receivedTarget || 0),
        }));

        setData(mapped);
      }
    } catch (err) {
      console.error("Error in MonthlyBarWithTarget fetchData:", err);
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

  const toggleExpand = () => setIsExpanded(!isExpanded);

  if (loading) {
    return (
      <Card variant="panel" className="gap-0 py-0" style={{ height: "580px" }}>
        <CardContent className="flex h-full items-center justify-center">
          <div className="text-center">
            <Spinner className="size-6 text-primary" />
            <p className="text-muted mt-2 small fw-bold">Loading Analysis...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const yearlyTotals = {
    inquiry: data.reduce((sum, item) => sum + (item.inquiry || 0), 0),
    received: data.reduce((sum, item) => sum + (item.received || 0), 0),
    receivedTarget: data.reduce(
      (sum, item) => sum + (item.receivedTarget || 0),
      0,
    ),
  };

  return (
    <div
      className={cn("w-100", isExpanded && "fixed-top h-100 p-4 bg-white")}
      style={{ zIndex: 1070 }}
    >
      <Card
        variant="panel"
        className={cn("gap-0 overflow-hidden py-0 transition-all", isExpanded ? "h-100" : "mb-4")}
        style={{
          height: isExpanded ? "100%" : "580px",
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
                  style={RECEIVED_TINT}
                  onClick={() => setTargetTypeToEdit("received")}
                >
                  Set Target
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

          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <PeriodNavigator
              label={currentDate.format("YYYY")}
              unit="year"
              onPrevious={() => setCurrentDate((prev) => prev.subtract(1, "year"))}
              onNext={() => setCurrentDate((prev) => prev.add(1, "year"))}
            />
            <ToggleGroup
              aria-label="Number format"
              variant="outline"
              size="sm"
              spacing={0}
              value={[showFullDigits ? "digits" : "compact"]}
              onValueChange={([next]) => next && setShowFullDigits(next === "digits")}
            >
              <ToggleGroupItem value="compact">Compact</ToggleGroupItem>
              <ToggleGroupItem value="digits">Digits</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        <CardContent className="p-4" style={{ height: "calc(100% - 150px)" }}>
          <div style={{ width: "100%", height: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={data}
                barGap={4}
                margin={{ top: 20, right: 20, left: 8, bottom: 30 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#F1F5F9"
                />
                <XAxis
                  dataKey="month"
                  axisLine={{ stroke: "#E2E8F0", strokeWidth: 1 }}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  dy={10}
                >
                  <Label
                    value="Fiscal Months"
                    offset={-23}
                    position="insideBottom"
                    fill="#64748B"
                    fontSize={12}
                    fontWeight={700}
                  />
                </XAxis>
                <YAxis
                  axisLine={{ stroke: "#E2E8F0", strokeWidth: 1 }}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 10 }}
                  width={85}
                  tickFormatter={(val) => formatShort(val)}
                >
                  <Label
                    value={`Financial Value (${getCurrencySymbol()})`}
                    angle={-90}
                    position="insideLeft"
                    offset={8}
                    fill="#64748B"
                    fontSize={11}
                    fontWeight={700}
                    style={{ textAnchor: "middle" }}
                  />
                </YAxis>
                <Tooltip
                  cursor={{ fill: "#F8FAFC", radius: 4 }}
                  content={<CustomTooltip showFullDigits={false} />}
                />
                <Legend
                  verticalAlign="top"
                  align="center"
                  iconType="circle"
                  wrapperStyle={{ paddingBottom: "30px", fontSize: "12px" }}
                />

                <Bar
                  dataKey="inquiry"
                  name="Total Inquiries"
                  fill="#3B82F6"
                  radius={[4, 4, 0, 0]}
                  barSize={isExpanded ? 35 : 22}
                >
                  {/* Count above the bar */}
                  <LabelList
                    dataKey="inquiryCount"
                    position="top"
                    fill="#3B82F6"
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      marginBottom: "5px",
                    }}
                  />
                  {/* Amount inside the bar - Vertical */}
                  <LabelList
                    dataKey="inquiry"
                    position="center"
                    fill="#FFFFFF"
                    angle={-90}
                    style={{ fontSize: 10, fontWeight: 700 }}
                    formatter={(val: any) => {
                      if (val < 1000000 && !isExpanded) return "";
                      return showFullDigits
                        ? currencyPrefix() + Number(val).toLocaleString(getCurrencyLocale())
                        : formatShort(val);
                    }}
                  />
                </Bar>
                <Bar
                  dataKey="received"
                  name="Received Leads"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                  barSize={isExpanded ? 35 : 22}
                >
                  {/* Count above the bar */}
                  <LabelList
                    dataKey="receivedCount"
                    position="top"
                    fill="#10B981"
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      marginBottom: "5px",
                    }}
                  />
                  {/* Amount inside the bar - Vertical */}
                  <LabelList
                    dataKey="received"
                    position="center"
                    fill="#FFFFFF"
                    angle={-90}
                    style={{ fontSize: 10, fontWeight: 700 }}
                    formatter={(val: any) => {
                      if (val < 1000000 && !isExpanded) return "";
                      return showFullDigits
                        ? currencyPrefix() + Number(val).toLocaleString(getCurrencyLocale())
                        : formatShort(val);
                    }}
                  />
                </Bar>

                {/* Target Line for Received ONLY */}
                {data.some((d) => d.receivedTarget > 0) && (
                  <Line
                    type="monotone"
                    dataKey="receivedTarget"
                    name="Received Target"
                    stroke="#EF4444"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={{ r: 3, fill: "#EF4444" }}
                    activeDot={{ r: 5 }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
        <div className="px-4 pb-4">
          <div className="pt-3 border-top">
            <p
              className="m-0 text-muted"
              style={{ fontSize: "11px", lineHeight: "1.6" }}
            >
              You have realized{" "}
              <span className="fw-bold text-dark">
                {formatLeadCount(yearlyTotals.received)}
              </span>{" "}
              (
              {yearlyTotals.inquiry > 0
                ? Math.round(
                    (yearlyTotals.received / yearlyTotals.inquiry) * 100,
                  )
                : 0}
              % efficiency) out of{" "}
              <span className="fw-bold text-dark">
                {formatLeadCount(yearlyTotals.inquiry)}
              </span>{" "}
              total inquiry value.
              {yearlyTotals.received < yearlyTotals.inquiry && (
                <>
                  {" "}
                  You need{" "}
                  <span className="fw-bold text-danger">
                    {formatLeadCount(
                      yearlyTotals.inquiry - yearlyTotals.received,
                    )}
                  </span>{" "}
                  more to cover the current gap and maximize your portfolio
                  potential.
                </>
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

export default MonthlyBarWithTarget;
