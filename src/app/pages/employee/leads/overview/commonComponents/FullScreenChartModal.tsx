import React from "react";
import { Minus, Plus, RotateCcw, TrendingUp } from "lucide-react";
import { ResponsiveContainer } from "recharts";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { Button } from "@/ds/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";

interface FullScreenChartModalProps {
  show: boolean;
  onHide: () => void;
  title: string;
  children: React.ReactNode;
}

const FullScreenChartModal: React.FC<FullScreenChartModalProps> = ({
  show,
  onHide,
  title,
  children,
}) => (
  <FormDialog
    open={show}
    onOpenChange={(open) => {
      if (!open) onHide();
    }}
    title={title}
    description="Pinch or use the controls to zoom"
    icon={<TrendingUp aria-hidden />}
    size="2xl"
  >
    <div className="relative min-h-[min(70vh,720px)] w-full overflow-hidden rounded-2xl bg-muted/40 p-4">
      <TransformWrapper
        initialScale={1}
        initialPositionX={0}
        initialPositionY={0}
        minScale={0.5}
        maxScale={4}
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Zoom in"
                      onClick={() => zoomIn()}
                    />
                  }
                >
                  <Plus aria-hidden />
                </TooltipTrigger>
                <TooltipContent>Zoom in</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Zoom out"
                      onClick={() => zoomOut()}
                    />
                  }
                >
                  <Minus aria-hidden />
                </TooltipTrigger>
                <TooltipContent>Zoom out</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Reset zoom"
                      onClick={() => resetTransform()}
                    />
                  }
                >
                  <RotateCcw aria-hidden />
                </TooltipTrigger>
                <TooltipContent>Reset zoom</TooltipContent>
              </Tooltip>
            </div>

            <TransformComponent
              wrapperStyle={{
                width: "100%",
                height: "100%",
                minHeight: "min(70vh, 720px)",
                borderRadius: "1rem",
              }}
              contentStyle={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div className="flex h-full min-h-[min(65vh,680px)] w-full min-w-[min(90vw,1100px)] items-center justify-center rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border">
                <ResponsiveContainer width="100%" height="100%">
                  {children as React.ReactElement}
                </ResponsiveContainer>
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>
    </div>
  </FormDialog>
);

export default FullScreenChartModal;
