import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/ds/ui/card";

interface OverviewData {
  icon: string;
  label: string;
  score: number;
}

const ScoreOverview: React.FC<{ data: OverviewData[] }> = ({ data }) => {
  return (
    <Card variant="panel" className="mb-8 gap-0 py-0">
      <CardHeader className="px-10 pt-6 pb-2">
        <CardTitle className="text-lg">Module Performance Overview</CardTitle>
      </CardHeader>
      <CardContent className="px-10 py-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {data.map((item, index) => {
            const isAttendanceOrLeaves =
              item.label.toLowerCase() === "attendance" ||
              item.label.toLowerCase() === "leaves";

            return (
              <div
                key={index}
                className={`flex items-center justify-between rounded-xl p-5 transition-all ${
                  isAttendanceOrLeaves
                    ? "border border-border bg-card shadow-sm"
                    : "border border-border/60 bg-muted/40 opacity-60"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-9 items-center justify-center rounded-md bg-primary/10">
                    <img
                      src={item.icon}
                      alt=""
                      className="size-5"
                    />
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      isAttendanceOrLeaves
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
                <span
                  className={`text-sm font-bold ${
                    isAttendanceOrLeaves
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  {item.score.toFixed(2)}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export default ScoreOverview;
