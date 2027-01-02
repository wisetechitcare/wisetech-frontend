import { MessageSquare } from "lucide-react";

import { cn } from "@/lib/utils";

interface PunchPurposeLineProps {
    purpose: string;
    className?: string;
}

function PunchPurposeLine({ purpose, className }: PunchPurposeLineProps) {
    return (
        <div className={cn("mt-1 flex items-start gap-1 text-xs text-muted-foreground", className)}>
            <MessageSquare className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="sr-only">Purpose:</span>
            <span className="min-w-0 text-balance wrap-break-word">{purpose}</span>
        </div>
    );
}

export default PunchPurposeLine;
