import { EyeOff, RotateCcw } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import { AppearanceSettingForm, type SavedSetting } from "./AppearanceSettingForm";
import Button from "@/components/common/button/Button";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { EntityCard } from "@/ds/patterns/entity-card";
import { SettingsSection } from "@/ds/patterns/settings-section";
import { Badge } from "@/ds/ui/badge";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { toast } from "@/ds/ui/sonner";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { type HueTone, toneStyle } from "@/ds/lib/tone";
import { APPEARANCE_DEFAULTS } from "@/lib/constants/calendar/appearance-defaults";
import { type Appearance, modulesToRead, resolveAppearance } from "@/lib/utils/calendar/appearance-setting";
import { createNewConfiguration, fetchConfiguration, updateConfigurationById } from "@/services/company";
import { apiErrorMessage } from "@/utils/apiError";
import { safeJsonParse } from "@/utils/safeJson";

export interface AppearanceItem {
  /** The module it is saved as; its defaults are in `APPEARANCE_DEFAULTS`. */
  key: string;
  label: string;
  desc: string;
  /** The title this setting gives an event on the calendar, for the default preview. */
  sample?: string;
  /** Draws the setting as the calendar does. Without it, the workspace calendar's event. */
  preview?: (setting: Appearance) => ReactNode;
}

export interface AppearanceSection {
  id: string;
  tone: HueTone;
  icon: ReactNode;
  title: string;
  desc: string;
  items: AppearanceItem[];
}

const canHide = (item: AppearanceItem) => APPEARANCE_DEFAULTS[item.key]?.enabled !== undefined;
const defaultsOf = (key: string) => resolveAppearance(key, {});

const settingTitle = (section: AppearanceSection, item: AppearanceItem) =>
  section.title.toLowerCase() === item.label.toLowerCase() ? section.title : `${section.title} — ${item.label}`;

interface EventPreviewProps {
  setting: Appearance;
  sample?: string;
}

/** An event as the workspace calendar lists it: its icon (or a dot) and title on a tint of its colour. */
function EventPreview({ setting, sample }: EventPreviewProps) {
  const dot = <span className="size-2 shrink-0 rounded-full bg-tone-strong" />;
  return (
    <div
      style={toneStyle(setting.color)}
      className="flex min-w-0 items-center gap-2 rounded-md border-s-3 border-s-tone-strong bg-tone-strong/10 px-2.5 py-2 text-xs font-semibold dark:bg-tone-strong/25"
    >
      {setting.icon ? <DynamicIcon name={setting.icon} className="size-5 shrink-0 text-tone-strong" fallback={dot} /> : dot}
      <span className="truncate">{sample}</span>
    </div>
  );
}

function HiddenPreview() {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border border-dashed px-2.5 py-2 text-xs font-semibold text-muted-foreground">
      <EyeOff aria-hidden className="size-4 shrink-0" />
      <span className="truncate">Not shown on the calendar</span>
    </div>
  );
}

interface AppearanceSettingsProps {
  sections: AppearanceSection[];
}

interface Editing {
  section: AppearanceSection;
  item: AppearanceItem;
}

/**
 * A calendar's appearance settings, one card per module, each opening its form. Every section offers a reset to
 * its default look; a section of settings that can be hidden also counts how many show.
 */
export function AppearanceSettings({ sections }: AppearanceSettingsProps) {
  const items = sections.flatMap((section) => section.items);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [settings, setSettings] = useState<Record<string, SavedSetting>>(() =>
    Object.fromEntries(items.map(({ key }) => [key, { id: null, ...defaultsOf(key) }])),
  );
  const [editing, setEditing] = useState<Editing | null>(null);
  const [resetting, setResetting] = useState<string | null>(null);

  useEffect(() => {
    let isStale = false;
    // An unconfigured module answers 400, which must not discard the other settings.
    void Promise.all(modulesToRead(items.map((item) => item.key)).map(async (module) => {
      const response = await fetchConfiguration(module).catch(() => null);
      return [module, response?.data?.configuration] as const;
    })).then((rows) => {
      if (isStale) return;
      const saved = Object.fromEntries(rows.map(([module, row]) => [module, safeJsonParse(row?.configuration || "{}")]));
      const ids = Object.fromEntries(rows.map(([module, row]) => [module, row?.id || null]));
      setSettings(Object.fromEntries(items.map(({ key }) => [key, { id: ids[key], ...resolveAppearance(key, saved) }])));
      setIsLoading(false);
    });
    return () => {
      isStale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keeps each setting shown or hidden as it is; every other field falls back to its default. Rows are never deleted.
  const resetSection = async (section: AppearanceSection) => {
    let message = "Could not restore the defaults. Please try again.";
    let isError = true;
    setResetting(section.id);
    try {
      const restored = await Promise.all(section.items.map(async ({ key }) => {
        const { id, enabled } = settings[key];
        const configuration = { enabled };
        const savedId = id
          ? (await updateConfigurationById(id, { module: key, configuration }), id)
          : (await createNewConfiguration({ module: key, configuration }))?.data?.configuration?.id || null;
        return [key, { ...defaultsOf(key), id: savedId, enabled }] as const;
      }));
      setSettings((current) => ({ ...current, ...Object.fromEntries(restored) }));
      isError = false;
      message = `${section.title} restored to defaults`;
    } catch (error) {
      message = apiErrorMessage(error, message);
    } finally {
      if (isError) {
        toast.error(message);
      } else {
        toast.success(message);
      }
      setResetting(null);
    }
  };

  const sectionAction = (section: AppearanceSection) => {
    if (isLoading) return undefined;
    const isAtDefaults = section.items.every(({ key }) => {
      const { color, icon, label } = settings[key];
      const defaults = defaultsOf(key);
      return color === defaults.color && icon === defaults.icon && label === defaults.label;
    });
    const reset = (
      <Button
        variant={ButtonVariant.OUTLINE}
        size={ButtonSize.SM}
        disabled={isAtDefaults}
        loading={resetting === section.id}
        onClick={() => resetSection(section)}
        startIcon={<RotateCcw aria-hidden />}
      >
        {isAtDefaults ? "At defaults" : "Reset to defaults"}
      </Button>
    );
    if (!section.items.some(canHide)) return reset;
    const shown = section.items.filter((item) => settings[item.key].enabled).length;
    const summary = section.items.length === 1
      ? (shown ? "On calendar" : "Hidden")
      : `${shown} of ${section.items.length} on calendar`;
    return (
      <div className="flex items-center gap-2">
        <Badge variant={shown ? "success" : "neutral"} dot>{summary}</Badge>
        {reset}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {sections.map((section) => (
        <SettingsSection
          key={section.id}
          tone={section.tone}
          icon={section.icon}
          title={section.title}
          description={section.desc}
          action={sectionAction(section)}
          loading={isLoading}
          divided={false}
          hoverable={false}
        >
          <AutoGrid min={264} stretch>
            {section.items.map((item) => {
              const setting = settings[item.key];
              return (
                <EntityCard
                  key={item.key}
                  title={item.label}
                  description={item.desc}
                  tone={section.tone}
                  onOpen={() => setEditing({ section, item })}
                  hoverable={false}
                  openLabel={`Configure ${settingTitle(section, item)}`}
                >
                  {canHide(item) && !setting.enabled
                    ? <HiddenPreview />
                    : (item.preview?.(setting) ?? <EventPreview setting={setting} sample={item.sample} />)}
                </EntityCard>
              );
            })}
          </AutoGrid>
        </SettingsSection>
      ))}

      {editing && (
        <AppearanceSettingForm
          onClose={() => setEditing(null)}
          onSaved={(setting) => {
            setSettings((current) => ({ ...current, [editing.item.key]: setting }));
            setEditing(null);
          }}
          module={editing.item.key}
          title={settingTitle(editing.section, editing.item)}
          setting={settings[editing.item.key]}
        />
      )}
    </div>
  );
}
