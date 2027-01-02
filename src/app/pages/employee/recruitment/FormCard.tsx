import type { ReactNode } from "react";
import { SettingsSection } from "@/ds/patterns/settings-section";

/** One block of the candidate form: the kit section frame, still (a form is not a tile to hover). */
export function FormCard({ icon, tone, title, description, children }: {
    icon: ReactNode;
    tone: string;
    title: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <SettingsSection icon={icon} tone={tone} title={title} description={description} divided={false} hoverable={false}>
            <div className="flex flex-col gap-4">{children}</div>
        </SettingsSection>
    );
}
