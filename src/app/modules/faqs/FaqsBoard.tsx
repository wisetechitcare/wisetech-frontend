import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Chip,
  CircularProgress,
  Divider,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import { KTIcon } from "@/_metronic/helpers";
import {
  TRIO,
  WtButton,
  WtIconButton,
  GlassCard,
  GlassSurface,
  SettingsSection,
  IconBox,
  confirmDialog,
  toast,
} from "@/app/modules/common/components/ui";
import { Accordion } from "@/ds/ui/accordion";
import { FaqEditorDialog } from "./FaqEditorDialog";
import { FaqItem } from "./FaqItem";
import { FaqSectionManagerDialog } from "./FaqSectionManagerDialog";

import { toCompanyIdParam, useOrgScope } from "@/hooks/useOrgScope";
import { canDelete } from "@/utils/can";
import { useFaqs } from "./useFaqs";
import {
  resolveIcon,
  resolveSectionKey,
  resolveTone,
  resolveToneTrio,
  type Faq,
  type FaqSection,
} from "./types";

export interface FaqsBoardProps {
  type?: string;
  canManage?: boolean;
  embedded?: boolean;
}

export function FaqsBoard({
  type,
  canManage = false,
  embedded = false,
}: FaqsBoardProps) {
  const sectionType = resolveSectionKey(type);
  const { scopeId, setScopeId, selectOptions, hasChoice } = useOrgScope();
  const {
    sections,
    totalCount,
    matchCount,
    search,
    setSearch,
    isLoading,
    isError,
    refetch,
    createFaq,
    updateFaq,
    deleteFaq,
    isSaving,
  } = useFaqs({ type: sectionType, scopeId: toCompanyIdParam(scopeId) });

  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [editor, setEditor] = useState<{
    section: FaqSection;
    faq: Faq | null;
  } | null>(null);
  const [managingSections, setManagingSections] = useState<boolean>(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const showRail = !sectionType && sections.length > 1;

  const rootRef = useRef<HTMLDivElement>(null);
  const stickyHeadRef = useRef<HTMLDivElement>(null);
  const [stickyOffset, setStickyOffset] = useState<number>(0);

  useEffect(() => {
    const root = rootRef.current;
    const head = stickyHeadRef.current;
    if (!root || !head) return;

    const sync = () => {
      const shell = window.innerWidth > 1024 ? 118 : 44;
      const height = head.offsetHeight;
      root.style.setProperty("--faq-head", `${height}px`);
      setStickyOffset(shell + height);
    };

    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(head);
    window.addEventListener("resize", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [showRail, embedded]);

  useEffect(() => {
    if (!showRail) return;
    const elements = sections
      .map((section) => sectionRefs.current[section.id])
      .filter((element): element is HTMLElement => Boolean(element));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        if (visible?.target instanceof HTMLElement) {
          const id = visible.target.dataset.sectionId;
          if (id) setActiveSection(id);
        }
      },
      { rootMargin: `-${stickyOffset + 8}px 0px -60% 0px`, threshold: 0 },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [sections, showRail, stickyOffset]);

  const targetSection = useMemo(
    () =>
      sections.find((section) => section.id === activeSection) ?? sections[0],
    [sections, activeSection],
  );

  const scrollToSection = useCallback((id: string) => {
    setActiveSection(id);
    sectionRefs.current[id]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, []);

  const handleDelete = useCallback(
    async (faq: Faq) => {
      const confirmed = await confirmDialog({
        title: "Delete this question?",
        text: faq.question,
        confirmText: "Delete",
        danger: true,
      });
      if (!confirmed) return;
      try {
        await deleteFaq(faq.id);
        toast({ title: "Question deleted", icon: "success" });
      } catch {
        toast({ title: "Could not delete the question", icon: "error" });
      }
    },
    [deleteFaq],
  );

  const handleSave = useCallback(
    async (values: { question: string; answer: string }) => {
      if (!editor) return;
      try {
        if (editor.faq) {
          await updateFaq({ id: editor.faq.id, ...values });
          toast({ title: "Question updated", icon: "success" });
        } else {
          await createFaq({ ...values, categoryId: editor.section.categoryId });
          toast({ title: "Question added", icon: "success" });
        }
        setEditor(null);
      } catch {
        toast({ title: "Could not save the question", icon: "error" });
      }
    },
    [editor, createFaq, updateFaq],
  );

  const searching = Boolean(search.trim());
  const noResults = searching && matchCount === 0;

  const headerSubtitle = useMemo(() => {
    if (isLoading) return "Loading…";
    if (searching)
      return `${matchCount} of ${totalCount} ${totalCount === 1 ? "question" : "questions"}`;
    return `${totalCount} ${totalCount === 1 ? "question" : "questions"} answered`;
  }, [isLoading, searching, matchCount, totalCount]);

  if (isError) {
    return (
      <GlassCard
        preset="section"
        className="flex flex-col items-center gap-3 py-12 text-center"
      >
        <IconBox icon="information-5" trio={TRIO.rose} size={44} />
        <div className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
          We couldn’t load the FAQs
        </div>
        <p className="m-0 max-w-sm text-[13px] text-slate-500 dark:text-slate-400">
          Something went wrong reaching the server. Your connection may have
          dropped.
        </p>
        <WtButton
          onClick={() => void refetch()}
          startIcon={
            <KTIcon iconName="arrow-right" className="fs-6 text-white" />
          }
        >
          Try again
        </WtButton>
      </GlassCard>
    );
  }

  return (
    <div
      ref={rootRef}
      className="mx-auto flex w-full max-w-300 flex-col gap-4 [--faq-head:0px] [--faq-shell:44px] [@media(min-width:1025px)]:[--faq-shell:118px]"
    >
      <GlassCard
        ref={stickyHeadRef}
        preset="section"
        disableBlur
        sx={{
          position: "sticky",
          top: "var(--faq-shell)",
          zIndex: 30,
          display: "flex",
          flexDirection: "column",
          gap: 1.5,
          bgcolor: "background.paper",
          boxShadow: "0 6px 16px -10px rgba(16,24,40,0.45)",
        }}
      >
        {!embedded && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="m-0 text-[20px] font-semibold tracking-tight text-slate-900 sm:text-[24px] dark:text-slate-100">
                Frequently Asked Questions
              </h1>
              <p className="m-0 mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
                {headerSubtitle}
              </p>
            </div>
            {canManage && (
              <div className="flex shrink-0 gap-2">
                {!sectionType && (
                  <WtButton
                    inverted
                    onClick={() => setManagingSections(true)}
                    startIcon={<KTIcon iconName="category" className="fs-5" />}
                  >
                    Sections
                  </WtButton>
                )}
                {targetSection && (
                  <WtButton
                    onClick={() =>
                      targetSection &&
                      setEditor({ section: targetSection, faq: null })
                    }
                    startIcon={
                      <KTIcon iconName="plus" className="fs-5 text-white" />
                    }
                  >
                    Add question
                  </WtButton>
                )}
              </div>
            )}
          </div>
        )}

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ mt: 1.5 }}
        >
          {hasChoice && (
            <TextField
              select
              label="Sub Organization"
              size="small"
              value={scopeId}
              onChange={(event) => setScopeId(event.target.value)}
              sx={{ width: { xs: "100%", sm: 260 }, flexShrink: 0 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <KTIcon iconName="office-bag" className="fs-6" />
                  </InputAdornment>
                ),
              }}
              SelectProps={{
                sx: {
                  "& .MuiSelect-select": {
                    minWidth: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  },
                },
              }}
            >
              {selectOptions.map((option) => (
                <MenuItem
                  key={option.value}
                  value={option.value}
                  sx={{ fontSize: 13.5 }}
                >
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
          )}

          <TextField
            label="Search"
            size="small"
            fullWidth
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search questions and answers…"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <KTIcon iconName="magnifier" className="fs-6" />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <WtIconButton
                    title="Clear search"
                    sx={{ width: 26, height: 26, borderRadius: "8px" }}
                    onClick={() => setSearch("")}
                  >
                    <KTIcon iconName="cross" className="fs-7" />
                  </WtIconButton>
                </InputAdornment>
              ) : undefined,
            }}
          />
        </Stack>

        {showRail && (
          <Stack
            direction="row"
            spacing={1}
            sx={{
              mt: 1.5,
              overflowX: "auto",
              pb: 0.5,
              display: { lg: "none" },
            }}
          >
            {sections.map((section) => {
              const active = activeSection === section.id;
              return (
                <Chip
                  key={section.id}
                  label={`${section.title} · ${section.faqs.length}`}
                  onClick={() => scrollToSection(section.id)}
                  aria-current={active ? "true" : undefined}
                  color={active ? "primary" : "default"}
                  variant={active ? "filled" : "outlined"}
                  sx={{ flexShrink: 0, fontWeight: 600, fontSize: 13 }}
                />
              );
            })}
          </Stack>
        )}
      </GlassCard>

      <Box sx={{ display: "flex", gap: { xs: 0, lg: 3 } }}>
        {showRail && (
          <GlassSurface
            component="nav"
            aria-label="FAQ sections"
            variant="thin"
            radius={16}
            sx={{
              position: "sticky",
              top: "calc(var(--faq-shell) + var(--faq-head) + 0.75rem)",
              alignSelf: "flex-start",
              width: 216,
              flexShrink: 0,
              p: 1,
              display: { xs: "none", lg: "flex" },
              flexDirection: "column",
              gap: 0.25,
            }}
          >
            {sections.map((section) => {
              const active = activeSection === section.id;
              const tone = resolveToneTrio(section.tone);
              return (
                <Box
                  key={section.id}
                  component="button"
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  aria-current={active ? "true" : undefined}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                    px: 1.5,
                    py: 1,
                    border: 0,
                    borderRadius: "10px",
                    cursor: "pointer",
                    font: "inherit",
                    fontSize: 14,
                    textAlign: "left",
                    transition: "background-color .15s, color .15s",
                    color: active ? tone.c : "text.secondary",
                    fontWeight: active ? 700 : 500,
                    bgcolor: active ? tone.bg : "transparent",
                    "&:hover": { bgcolor: active ? tone.bg : "action.hover" },
                  }}
                >
                  <KTIcon
                    iconName={resolveIcon(section.icon)}
                    className="fs-6"
                  />
                  <Box
                    component="span"
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {section.title}
                  </Box>
                  <Box
                    component="span"
                    sx={{
                      flexShrink: 0,
                      fontSize: 12,
                      opacity: 0.65,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {section.faqs.length}
                  </Box>
                </Box>
              );
            })}
          </GlassSurface>
        )}

        <Stack spacing={2} sx={{ flex: 1, minWidth: 0 }}>
          {isLoading && (
            <Stack
              alignItems="center"
              justifyContent="center"
              spacing={1.5}
              sx={{ py: 8 }}
            >
              <CircularProgress size={22} />
              <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>
                Loading FAQs...
              </Typography>
            </Stack>
          )}

          {!isLoading && noResults && (
            <GlassSurface variant="thin" sx={{ p: 4, textAlign: "center" }}>
              <Stack alignItems="center" spacing={1.5}>
                <IconBox icon="magnifier" trio={TRIO.slate} size={44} />
                <Typography
                  sx={{ fontSize: 15, fontWeight: 700, color: "text.primary" }}
                >
                  No matches for &ldquo;{search.trim()}&rdquo;
                </Typography>
                <Typography
                  sx={{ fontSize: 13, color: "text.secondary", maxWidth: 380 }}
                >
                  Try a shorter phrase, or clear the search to browse every
                  section.
                </Typography>
                <WtButton ghost onClick={() => setSearch("")}>
                  Clear search
                </WtButton>
              </Stack>
            </GlassSurface>
          )}

          {!isLoading &&
            !noResults &&
            sections.map((section) => {
              if (searching && section.faqs.length === 0) return null;
              const tone = resolveToneTrio(section.tone);

              return (
                <Box
                  key={section.id}
                  component="section"
                  data-section-id={section.id}
                  ref={(element: HTMLElement | null) => {
                    sectionRefs.current[section.id] = element;
                  }}
                  aria-labelledby={`faq-section-${section.id}`}
                  sx={{
                    scrollMarginTop:
                      "calc(var(--faq-shell) + var(--faq-head) + 1rem)",
                  }}
                >
                  <SettingsSection
                    tone={tone}
                    icon={resolveIcon(section.icon)}
                    title={section.title}
                    description={section.description ?? undefined}
                    divided={section.faqs.length > 0}
                    action={
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography
                          sx={{
                            fontSize: 12.5,
                            color: "text.disabled",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {section.faqs.length}
                        </Typography>
                        {canManage && (
                          <WtIconButton
                            title={`Add a question to ${section.title}`}
                            color={tone.c}
                            sx={{ width: 32, height: 32, borderRadius: "10px" }}
                            onClick={() => setEditor({ section, faq: null })}
                          >
                            <KTIcon iconName="plus" className="fs-6" />
                          </WtIconButton>
                        )}
                      </Stack>
                    }
                  >
                    {section.faqs.length === 0 ? (
                      <Stack alignItems="center" spacing={1} sx={{ py: 3 }}>
                        <Typography
                          sx={{ fontSize: 13, color: "text.disabled" }}
                        >
                          Nothing here yet.
                        </Typography>
                        {canManage && (
                          <WtButton
                            ghost
                            onClick={() => setEditor({ section, faq: null })}
                            startIcon={
                              <KTIcon iconName="plus" className="fs-6" />
                            }
                          >
                            Add the first question
                          </WtButton>
                        )}
                      </Stack>
                    ) : (
                      <Accordion
                        multiple
                        className="overflow-visible rounded-none border-0"
                      >
                        <Stack divider={<Divider flexItem />}>
                          {section.faqs.map((faq) => (
                            <FaqItem
                              key={faq.id}
                              faq={faq}
                              highlight={search}
                              onEdit={
                                canManage
                                  ? (target) =>
                                      setEditor({ section, faq: target })
                                  : undefined
                              }
                              onDelete={
                                canManage && canDelete("settings.profile")
                                  ? handleDelete
                                  : undefined
                              }
                            />
                          ))}
                        </Stack>
                      </Accordion>
                    )}
                  </SettingsSection>
                </Box>
              );
            })}
        </Stack>
      </Box>

      {editor && (
        <FaqEditorDialog
          open
          sectionTitle={editor.section.title}
          sectionIcon={resolveIcon(editor.section.icon)}
          faq={editor.faq}
          saving={isSaving}
          onClose={() => setEditor(null)}
          onSave={handleSave}
        />
      )}

      <FaqSectionManagerDialog
        open={managingSections}
        onClose={() => setManagingSections(false)}
      />
    </div>
  );
}

export default FaqsBoard;
