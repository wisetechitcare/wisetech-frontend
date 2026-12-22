import { MessageSquare } from "lucide-react";

interface PunchPurposeLineProps {
    purpose: string;
}

function PunchPurposeLine({ purpose }: PunchPurposeLineProps) {
    return (
        <div className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
            <MessageSquare className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="sr-only">Purpose:</span>
            <span className="text-balance">{purpose}</span>
        </div>
    );
}

export default PunchPurposeLine;
