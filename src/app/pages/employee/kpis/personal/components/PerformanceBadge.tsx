import React, { useMemo } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@redux/store";
import { Card, CardContent } from "@/ds/ui/card";
import { SmartAvatar } from "@/ds/ui/smart-avatar";
import ScoreBar from "./ScoreBar";
import { ToneChip } from "@app/modules/common/components/ui";

// Helper to add ordinal suffix to rank number
function getOrdinalSuffix(rank: number): string {
  const j = rank % 10,
    k = rank % 100;

  if (j === 1 && k !== 11) {
    return rank + "st";
  }
  if (j === 2 && k !== 12) {
    return rank + "nd";
  }
  if (j === 3 && k !== 13) {
    return rank + "rd";
  }
  return rank + "th";
}

interface PerformanceBadgeProps {
  remark: string;
  rank: number | string | null;
  maxTotal: number;
  yourPoints: number;
  fromAdmin?: boolean;
  /** Late-attendance policy flag from the KPI response (badge). */
  policyFlag?: "custom-deadline" | "late-exempt" | "standard" | null;
}

const PerformanceBadge: React.FC<PerformanceBadgeProps> = ({
  remark,
  rank,
  yourPoints,
  maxTotal,
  fromAdmin = false,
  policyFlag,
}) => {
  const employee = useSelector((state: RootState) =>
    fromAdmin ? state.employee?.selectedEmployee : state.employee.currentEmployee
  );

  const percentage = Math.max(0, Math.min((yourPoints / (maxTotal || 1)) * 100, 100));

  const moodData = useMemo(() => {
    if (percentage < 20) {
      return {
        state: "Needs Attention",
        subtitle: "Below target",
        color: "#1E3A8A",
        stateKey: "danger",
        icon: "fa-face-frown",
        animation: "animate-pulse-soft"
      };
    } else if (percentage < 40) {
      return {
        state: "Keep Improving",
        subtitle: "Making progress",
        color: "#F99F1F",
        stateKey: "warning",
        icon: "fa-arrow-trend-up",
        animation: ""
      };
    } else if (percentage < 60) {
      return {
        state: "Good Progress",
        subtitle: "On the right track",
        color: "#FFC700",
        stateKey: "warning",
        icon: "fa-face-smile",
        animation: ""
      };
    } else if (percentage < 80) {
      return {
        state: "Great Performance",
        subtitle: "High efficiency",
        color: "#50CD89",
        stateKey: "success",
        icon: "fa-bolt",
        animation: "animate-float-soft"
      };
    } else {
      return {
        state: "Excellent",
        subtitle: "Elite level",
        color: "#7239EA",
        stateKey: "info",
        icon: "fa-crown",
        animation: "animate-shine-premium"
      };
    }
  }, [percentage]);

  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row">
      <style>{`
        @keyframes pulse-soft {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(0.95); }
        }
        .animate-pulse-soft {
          animation: pulse-soft 2.5s ease-in-out infinite;
        }
        @keyframes float-soft {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        .animate-float-soft {
          animation: float-soft 4s ease-in-out infinite;
        }
        @keyframes shine-premium {
          0% { opacity: 0.8; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.1); }
          100% { opacity: 0.8; transform: scale(1); }
        }
        .animate-shine-premium {
          animation: shine-premium 3s ease-in-out infinite;
        }
        .hover-elevated:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.08);
        }
      `}</style>

      <div className="min-w-0 flex-1">
        <Card variant="panel" className="gap-0 py-0">
          <CardContent className="p-3 lg:p-4">
            <div className="grid grid-cols-2 items-center gap-3 lg:grid-cols-12">
              <div className="col-span-2 border-border lg:col-span-3 lg:border-r">
                <div className="flex items-center gap-4 px-1 py-1">
                  <div
                    className="hover-elevated flex h-20 w-[100px] items-center justify-center rounded-lg transition-all"
                    style={{
                      backgroundColor: `${moodData.color}15`,
                      border: `5px solid ${moodData.color}30`,
                    }}
                  >
                    <i
                      className={`fa-solid ${moodData.icon} ${moodData.animation}`}
                      style={{ color: moodData.color, fontSize: "1.8rem" }}
                    />
                  </div>
                  <div className="flex flex-col">
                    <h4 className="mb-1 text-lg font-bold">{moodData.state}</h4>
                    <span className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                      {moodData.subtitle}
                    </span>
                  </div>
                </div>
              </div>

              <div className="col-span-1 flex flex-col items-center border-r border-border lg:col-span-2">
                <span className="mb-2 text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                  Rank
                </span>
                <h2 className="m-0 text-2xl font-extrabold tracking-tight">
                  {rank && rank !== 0 && rank !== "0"
                    ? getOrdinalSuffix(Number(rank))
                    : "NR"}
                </h2>
              </div>

              <div className="col-span-1 flex flex-col items-center border-border lg:col-span-2 lg:border-r">
                <span className="mb-2 text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                  Efficiency
                </span>
                <h2 className="m-0 text-2xl font-extrabold tracking-tight text-success">
                  {percentage.toFixed(0)}%
                </h2>
              </div>

              <div className="col-span-2 lg:col-span-5 lg:pl-8">
                <div className="flex h-full flex-col justify-center py-0">
                  <div className="mb-5 flex items-center justify-between">
                    <span className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                      Points
                    </span>
                  </div>

                  <ScoreBar score={yourPoints} maxScore={maxTotal} />

                  <div className="mt-4 flex flex-col">
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-extrabold">0</span>
                      <span className="text-lg font-extrabold text-primary">
                        {maxTotal}
                      </span>
                    </div>
                    <div className="mt-0 text-center">
                      <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                        Target
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="min-w-[280px] shrink-0">
        <Card variant="panel" className="h-full gap-0 py-0">
          <CardContent className="flex items-center p-4">
            <div className="flex w-full items-center gap-4">
              <SmartAvatar
                src={employee?.avatar}
                name={`${employee?.users?.firstName ?? ""} ${employee?.users?.lastName ?? ""}`}
                seed={employee?.id}
                size={60}
                decorative
              />
              <div className="flex min-w-0 flex-col">
                <h5 className="mb-1 text-lg leading-tight font-extrabold">
                  {employee?.users?.firstName} {employee?.users?.lastName}
                </h5>
                <div className="flex flex-wrap items-center gap-2">
                  {employee?.employeeCode ? (
                    <ToneChip dense tone="neutral" label={employee.employeeCode} />
                  ) : null}
                  <span className="text-[10px] font-bold text-muted-foreground">Active</span>
                  {policyFlag === "custom-deadline" && (
                    <ToneChip
                      dense
                      tone="brand"
                      label="Custom Deadline"
                      title="Has a personal on-time cutoff"
                    />
                  )}
                  {policyFlag === "late-exempt" && (
                    <ToneChip
                      dense
                      tone="warning"
                      label="Late-Exempt"
                      title="Exempt from late-attendance deduction"
                    />
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PerformanceBadge;
