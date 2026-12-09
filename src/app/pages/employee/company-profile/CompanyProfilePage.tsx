import { useRef, useState } from "react"
import { Download, PaintBucket, Presentation, RotateCcw } from "lucide-react"
import { Box } from "@mui/material"
import { Badge } from '@/ds/ui/badge';
import { ListHeader, WtButton, confirmDialog, toast } from "@app/modules/common/components/ui";
import { DeckStage } from "@app/modules/company-profile/DeckStage"
import { ProfileSlide } from "@app/modules/company-profile/ProfileSlide"
import { SectionList } from "@app/modules/company-profile/SectionList"
import { SlideBackground } from "@app/modules/company-profile/SlideBackground"
import { DEMO_DATA, DEMO_SECTIONS } from "@app/modules/company-profile/fixtures"
import { MAX_SLIDES, places, plural, projectsOf, type PickSection, type ProfileData, type Section } from "@app/modules/company-profile/profile"
import { sectionMeta, sectionSlides, takenElsewhere, type EditableSection, type SlideSpec } from "@app/modules/company-profile/profileBuilder"
import { useProfileBuilder } from "@app/modules/company-profile/useProfileBuilder"
import { AboutSlide } from "@app/modules/company-profile/slides"
import { useHomeRootOrg } from "@hooks/useRootOrgNames"
import { ownsShowcase } from "@app/modules/company-profile/showcase-owner"
import { CoverSlide } from "./CoverSlide"
import { DeckExport } from "./DeckExport"
import { ListPicker, type ListItem } from "./ListPicker"
import { ProjectsPicker } from "./ProjectsPicker"
import { WindingRoadJourney } from "./WindingRoadJourney"


/** Picker heading and rows for a list section: services, companies (logo wall or repeat chart) or map pins. */
function itemsFor(s: PickSection, data: ProfileData): { heading: string; items: ListItem[] } {
  if (s.kind === "services") return { heading: "Choose services", items: data.services.map((x) => ({ id: x.id, label: x.name, sub: `${x.projects} projects` })) }
  if (s.kind === "companies")
    return { heading: "Choose companies", items: data.companies.map((c) => ({ id: c.id, label: c.name, sub: plural(projectsOf(data.projects, c.name), "project"), image: c.logo })) }
  return {
    heading: s.region === "india" ? "Choose cities to pin on the India map" : "Choose countries to pin on the world map",
    items: places(data.projects, s.region).map((p) => ({ id: p.id, label: p.name, sub: plural(p.count, "project") })),
  }
}

// ponytail: the Storybook deck as-is while the page runs on sample data; build sections from live data when the API lands.
const SECTIONS = DEMO_SECTIONS
const notify = (text: string) => void toast({ icon: "warning", title: "Slide limit reached", text })

/**
 * CRM → Company Profile: Cover, About us, What drives us, Services, every project category, Our Clients, Repeat
 * clients, the India and world maps and Contact. At most MAX_SLIDES are shown; the rest stay listed, hidden.
 * Sample data for now (no API yet); only the cover's logo comes from the app, the organization's own.
 */
export default function CompanyProfilePage() {
  const data = DEMO_DATA
  const { id: rootOrgId, logo } = useHomeRootOrg()
  const b = useProfileBuilder(data, SECTIONS, notify)
  const [editing, setEditing] = useState<EditableSection | null>(null)
  const [exporting, setExporting] = useState(false)
  const stage = useRef<HTMLElement>(null)

  if (!ownsShowcase(rootOrgId)) {
    return (
      <Box className="mx-auto w-full max-w-[1600px] flex items-center justify-center min-h-[400px]" sx={{ p: { xs: 2, md: 3 } }}>
        <p className="text-muted-foreground">Company Showcase is not available for your account.</p>
      </Box>
    )
  }

  const save = (s: Section) => b.save(s) && setEditing(null)
  const render = (spec: SlideSpec) => (
    <ProfileSlide
      spec={spec}
      data={data}
      bg={b.bg}
      cover={<CoverSlide data={data} logo={logo} />}
      about={<AboutSlide data={data} Journey={WindingRoadJourney} />}
    />
  )
  const reset = async () => {
    if (await confirmDialog({ title: "Reset the presentation?", text: "Sections, order, picked items and background go back to the original deck.", confirmText: "Reset" })) b.reset()
  }
  const present = () => stage.current?.requestFullscreen?.().then(() => stage.current?.focus())

  return (
    <Box className="mx-auto w-full max-w-[1600px]" sx={{ p: { xs: 2, md: 3 } }}>
      <ListHeader
        title="Company Showcase"
        subtitle={`Built from ${data.projects.length} projects, ${data.companies.length} companies and ${data.services.length} CRM services (sample data) · ${b.generated} slides generated`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={b.slides.length >= MAX_SLIDES ? "warning" : "neutral"}
              data-testid="slide-budget">{`${b.slides.length} of ${MAX_SLIDES} slides selected`}</Badge>
            <WtButton ghost startIcon={<RotateCcw />} disabled={!b.changed} onClick={reset}>
              Reset
            </WtButton>
            <SlideBackground value={b.bg} onChange={b.setBg} trigger={<WtButton ghost startIcon={<PaintBucket />}>Background</WtButton>} />
            <WtButton ghost startIcon={<Download />} disabled={!b.slides.length || exporting} onClick={() => setExporting(true)}>
              {exporting ? "Exporting…" : "Export PDF"}
            </WtButton>
            <WtButton tone="accent" startIcon={<Presentation />} disabled={!b.slides.length} onClick={present}>
              Present
            </WtButton>
          </div>
        }
      />
      {/* Phone: preview first, sections below. Desktop: sections left, preview right. (No `order-*`: Bootstrap's
          are !important and win over Tailwind's in the app.) */}
      <div className="flex flex-col-reverse gap-6 lg:grid lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside aria-label="Sections">
          <SectionList
            sections={b.sections}
            slidesOf={(s) => sectionSlides(s, data)}
            metaOf={(s) => sectionMeta(s, data)}
            onReorder={b.reorder}
            onOpen={b.open}
            onEdit={setEditing}
            onToggle={b.toggle}
            onToggleSlide={b.toggleSlide}
            onReorderSlides={b.reorderSlides}
          />
          {b.slides.length >= MAX_SLIDES && (
            <p className="mt-3 text-sm text-muted-foreground" data-testid="slide-limit-note">
              The presentation is at {MAX_SLIDES} slides. Hide a slide to show another.
            </p>
          )}
        </aside>
        <DeckStage slides={b.slides} current={b.current} onGo={b.go} render={render} stageRef={stage} />
      </div>

      {editing && editing.kind !== "projects" && <ListPicker {...itemsFor(editing, data)} section={editing} onSave={save} onClose={() => setEditing(null)} />}
      {editing?.kind === "projects" && (
        <ProjectsPicker
          section={editing}
          projects={data.projects}
          taken={takenElsewhere(b.sections, editing.id)}
          budget={b.budgetFor(editing)}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
      {exporting && <DeckExport slides={b.slides} render={render} onDone={() => setExporting(false)} />}
    </Box>
  );
}
