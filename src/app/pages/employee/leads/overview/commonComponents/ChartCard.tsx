import React from "react";
import { Maximize2 } from "lucide-react";
import { ResponsiveContainer } from "recharts";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/ds/ui/card";
import { Button } from "@/ds/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";
import { cn } from "@/ds/lib/utils";

interface ChartCardProps {
  title: string;
  children: React.ReactNode;
  filter?: React.ReactNode;
  height?: number | string;
  className?: string;
  onHeaderActionClick?: () => void;
  headerActionLabel?: string;
  onExpandClick?: () => void;
}

const ChartCard: React.FC<ChartCardProps> = ({
  title,
  children,
  filter,
  height = 350,
  className = "",
  onHeaderActionClick,
  headerActionLabel,
  onExpandClick,
}) => {
  return (
    <Card variant="panel" className={cn("h-full gap-0 py-0", className)}>
      <CardHeader className="flex-row items-center justify-between gap-3 px-7 pt-7 pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardAction className="static col-auto row-auto flex items-center gap-3 self-auto justify-self-auto">
          {onHeaderActionClick && headerActionLabel ? (
            <Button variant="tinted" size="sm" type="button" onClick={onHeaderActionClick}>
              {headerActionLabel}
            </Button>
          ) : null}
          {filter}
          {onExpandClick ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon-sm"
                    type="button"
                    aria-label="Expand chart"
                    onClick={onExpandClick}
                  />
                }
              >
                <Maximize2 className="size-3.5" aria-hidden />
              </TooltipTrigger>
              <TooltipContent>Expand chart</TooltipContent>
            </Tooltip>
          ) : null}
        </CardAction>
      </CardHeader>
      <CardContent className="px-7 pt-2 pb-7">
        <div
          data-wt-control="container"
          className={cn("chart-body-container w-full", onExpandClick && "cursor-pointer")}
          style={{ height }}
          onClick={() => onExpandClick?.()}
          onKeyDown={(e) => {
            if (onExpandClick && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              onExpandClick();
            }
          }}
          role={onExpandClick ? "button" : undefined}
          tabIndex={onExpandClick ? 0 : undefined}
        >
          <ResponsiveContainer width="100%" height="100%">
            {children as React.ReactElement}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default ChartCard;
