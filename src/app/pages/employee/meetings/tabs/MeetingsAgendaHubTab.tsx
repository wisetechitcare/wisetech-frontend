import { SiteReportPanel } from '../SiteReportPanel';
import { uid } from '@utils/uid';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Alert,
  Badge,
  Box,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fab,
  InputAdornment,
  Popover,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import FilterListRounded from '@mui/icons-material/FilterListRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import FlagRounded from '@mui/icons-material/FlagRounded';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import VideocamOutlined from '@mui/icons-material/VideocamOutlined';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import KeyboardArrowLeftRounded from '@mui/icons-material/KeyboardArrowLeftRounded';
import KeyboardArrowRightRounded from '@mui/icons-material/KeyboardArrowRightRounded';
import dayjs from 'dayjs';
import { hasPermission } from '@utils/authAbac';
import { apiErrorMessage } from '@utils/apiError';
import { canTab } from '@utils/can';
import { getTimeTokens } from '@utils/timeFormat';
import { AuditDrawer } from '@/modules/audit/AuditDrawer';
import { Check, Download, History, Lock, Pencil, Plus, X } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/ds/ui/button';
import { Badge as DsBadge } from '@/ds/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';
import { Skeleton } from '@/ds/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/ds/ui/tabs';
import { EmptyState } from '@/ds/patterns/empty-state';
import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';
import { customConfirmation, successConfirmation } from '@utils/modal';
import {
  permissionConstToUseWithHasPermission,
  resourceNameMapWithCamelCase,
} from '@constants/statistics';
import {
  WtCheckbox,
  ActionIconButton,
  WtSelect,
  toast,
  confirmDialog,
  type WtSelectOption,
} from '@app/modules/common/components/ui';
import { DatePickerField } from '@/ds/ui/date-picker-field';
import { useEmployeeDirectory } from '@app/modules/common/components/EmployeePickerField';
import MeetingDialog from '../../MeetingDialog';
import MomAttendees, { type MomAttendee } from '../MomAttendees';
import TaskPathSelect, { buildTaskPathOptions } from '../../tasks/components/TaskPathSelect';
import { usePresetTasks } from '../../tasks/useTaskQueries';
import { useProjectDeliverables } from '../../tasks/useProjectDeliverables';
import { AgendaRowsEditor, agendaRowsPayload, blankAgendaRow, type AgendaRow } from '../AgendaRowsEditor';
import { getPresetSubtreeIds } from '@utils/presetTaskHierarchy';
import type { PresetTask } from '../../tasks/taskDomain';
import { getProjectTeam } from '@services/tasks';
import { getLeadById } from '@services/leadService';
import { projectContactOptions, type ContactOption } from '@app/modules/common/components/ui/ContactPicker';
import { sectioned } from '../momAttendeeOptions';
import { useAgendaStatusOptions } from '../useAgendaStatusOptions';

/** Assignee option values for external contacts carry this prefix, so the two id spaces never collide. */
const EXT = 'contact:';
import {
  assignMomTasks,
  convertAgendaToMom,
  createAgendaItem,
  createAgendaItemsBulk,
  createMeetingMinutesDraft,
  deleteAgendaItem,
  downloadMeetingMinutesPdf,
  getAgendaItems,
  getMeetingDetail,
  getMeetingMinutes,
  getMeetingsAgendaHub,
  updateAgendaItem,
  reviseMeetingMinutes,
  finalizeMeetingMinutes,
  getMeetingMinutesHistory,
  updateMeetingMinutesDraft,
  updateMeetingPurpose,
} from '@services/meetingAgendaMom';

type HubMeeting = {
  id: string;
  title: string;
  startDate?: string | Date;
  endDate?: string | Date;
  location?: string | null;
  meetingLink?: string | null;
  meetingMode?: string | null;
  isOnline?: boolean;
  purposeLabel?: string | null;
  purposeCodes?: string[];
  purposeLabels?: string[];
  projectId?: string | null;
  projectName?: string | null;
  projectNumber?: string | null;
  description?: string | null;
  agendaCount: number;
  hasAgenda: boolean;
  isOverdue: boolean;
  isUpcoming: boolean;
  isPast: boolean;
  /** Where the meeting is in its flow — the backend's meetingStage. */
  stage: MeetingStage;
  momLines: number;
  tasksPending: number;
};

type DetailCache = {
  meeting: any;
  permissions: any;
  items: any[];
  minutes: any | null;
  purposeOptions: Array<{ code: string; label: string; requiresOther?: boolean }>;
};

type MeetingStage = 'AGENDA_NEEDED' | 'SCHEDULED' | 'MOM_PENDING' | 'TASKS_PENDING' | 'COMPLETED';
type WhenFilter = 'all' | 'month' | 'upcoming' | 'past';
type KindFilter = 'all' | 'meeting' | 'site';
type AgendaFilter = 'any' | 'with' | 'none';

/** Doc. No. on screen without `-revxx` — the download filename still uses the full value. */
const momDocNoDisplay = (documentNo?: string | null) =>
  documentNo ? documentNo.replace(/-rev\d+.*$/i, '') || documentNo : '—';

const C = {
  ink: '#0F172A',
  mute: '#64748B',
  line: '#E2E8F0',
  paper: '#FFFFFF',
  page: '#F8FAFC',
  blue: '#1D4ED8',
  blueSoft: '#EFF6FF',
  blueEdge: '#2563EB',
  green: '#159A5A',
  greenWash: '#DCFCE7',
  amber: '#D97706',
  amberWash: '#FFEDD5',
  slate: '#F1F5F9',
  rose: '#BE123C',
  roseWash: '#FFE4E6',
  violet: '#6D28D9',
  violetWash: '#EDE9FE',
};

/** One look per stage of the meeting flow, used by the list chip, tracker and Status filter. */
const STAGE_META: Record<MeetingStage, { label: string; hint: string; fg: string; bg: string }> = {
  AGENDA_NEEDED: { label: 'Agenda needed', hint: 'Upcoming, with no agenda yet', fg: C.amber, bg: C.amberWash },
  SCHEDULED: { label: 'Scheduled', hint: 'Upcoming, agenda ready', fg: C.blue, bg: C.blueSoft },
  MOM_PENDING: { label: 'MoM pending', hint: 'Meeting over, minutes not recorded', fg: C.rose, bg: C.roseWash },
  TASKS_PENDING: { label: 'Tasks pending', hint: 'Minutes recorded, tasks not assigned yet', fg: C.violet, bg: C.violetWash },
  COMPLETED: { label: 'Completed', hint: 'Minutes recorded and every task assigned', fg: C.green, bg: C.greenWash },
};
const STAGES = Object.keys(STAGE_META) as MeetingStage[];
const STAGE_BADGE: Record<MeetingStage, 'warning' | 'info' | 'danger' | 'brand' | 'success'> = {
  AGENDA_NEEDED: 'warning',
  SCHEDULED: 'info',
  MOM_PENDING: 'danger',
  TASKS_PENDING: 'brand',
  COMPLETED: 'success',
};

/** Clear (X) collapses until hover/focus so the assignee name + avatar stay readable. */
const assigneeSelectSx = {
  minWidth: 168,
  '& .react-select__clear-indicator': {
    opacity: 0,
    width: 0,
    padding: 0,
    overflow: 'hidden',
    transition: 'opacity .12s ease',
  },
  '&:hover .react-select__clear-indicator, &:focus-within .react-select__clear-indicator': {
    opacity: 1,
    width: 'auto',
    padding: '6px',
  },
  '& .react-select__single-value': {
    maxWidth: '100%',
  },
} as const;

const fmtDate = (v?: string | Date | null) => (v ? dayjs(v).format('DD MMM YYYY') : '—');
const fmtTime = (v?: string | Date | null) => (v ? dayjs(v).format(getTimeTokens().TIME) : '—');
const errMsg = (e: unknown) => apiErrorMessage(e);

/** Every word in the query must appear somewhere in the haystack. */
const matchesQuery = (haystack: string, query: string) => {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = haystack.toLowerCase();
  return words.every((w) => hay.includes(w));
};

const placeLabel = (m: HubMeeting | any) => {
  if (m?.location) return m.location;
  if (m?.meetingLink || m?.isOnline || m?.meetingMode === 'ONLINE' || m?.meetingMode === 'HYBRID') {
    return 'Online Meeting';
  }
  return '—';
};

/** Shared by the Agenda and Minutes of Meeting tables. */
const agendaTableSx = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: 13,
  '& th': {
    textAlign: 'left',
    px: 1.5,
    py: 1.1,
    color: C.mute,
    fontWeight: 700,
    fontSize: 11.5,
    bgcolor: C.slate,
    borderBottom: `1px solid ${C.line}`,
    whiteSpace: 'nowrap',
  },
  '& td': {
    px: 1.5,
    py: 1.25,
    borderBottom: `1px solid ${C.line}`,
    verticalAlign: 'middle',
    color: C.ink,
  },
  '& tbody tr:last-of-type td': { borderBottom: 0 },
} as const;

/**
 * Meetings → Agenda: master–detail hub.
 * Left list stays mounted; selection is instant; detail is cached + prefetched.
 */
export default function MeetingsAgendaHubTab() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [searchParams, setSearchParams] = useSearchParams();
  const canCreate = hasPermission(
    resourceNameMapWithCamelCase.meeting,
    permissionConstToUseWithHasPermission.create,
  );

  const [meetings, setMeetings] = useState<HubMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  // Opens on THIS month (a link to a meeting in another month widens it — see the load below).
  const [when, setWhen] = useState<WhenFilter>('month');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [stages, setStages] = useState<MeetingStage[]>([]);
  const [agendaFilter, setAgendaFilter] = useState<AgendaFilter>('any');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const activeFilterCount =
    (when !== 'all' ? 1 : 0) + (kindFilter !== 'all' ? 1 : 0) + stages.length + (agendaFilter !== 'any' ? 1 : 0) + (overdueOnly ? 1 : 0);
  const clearFilters = () => {
    setWhen('all');
    setKindFilter('all');
    setStages([]);
    setAgendaFilter('any');
    setOverdueOnly(false);
  };
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const panelParam = searchParams.get('panel');
  const detailTabFromUrl: 'overview' | 'agenda' | 'mom' | 'report' =
    panelParam === 'mom' ? 'mom' : panelParam === 'agenda' ? 'agenda' : panelParam === 'report' ? 'report' : 'overview';
  const [detailTab, _setDetailTab] = useState(detailTabFromUrl);
  const setDetailTab = useCallback((tab: 'overview' | 'agenda' | 'mom' | 'report') => {
    _setDetailTab(tab);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      if (tab === 'overview') p.delete('panel'); else p.set('panel', tab);
      return p;
    }, { replace: true });
  }, [setSearchParams]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [cache, setCache] = useState<Record<string, DetailCache>>({});
  const [showNew, setShowNew] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);

  const cacheRef = useRef(cache);
  cacheRef.current = cache;
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  /**
   * Cap for the meetings list / detail scrollports — not a min-height on the hub itself
   * (that left a blank band under short Overview content). Fills to the viewport bottom;
   * the page footer sits below the fold rather than reserving an empty band.
   */
  const [hubHeight, setHubHeight] = useState('calc(100vh - 160px)');
  const hubEl = useRef<HTMLDivElement | null>(null);
  const fitHub = useCallback(() => {
    const el = hubEl.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    setHubHeight(`${Math.max(420, Math.floor(window.innerHeight - top))}px`);
  }, []);
  // Full-height screen: the hub scrolls inside itself, so the page's end gap (pb-app-end) would only be empty space
  // under it. `page-flush` drops that gap (Content.tsx); the footer stays — it is part of the app frame.
  // A body class rather than inline styles on shell elements, which re-render and lose them.
  useEffect(() => {
    document.body.classList.add('page-flush');
    return () => document.body.classList.remove('page-flush');
  }, []);
  const hubRef = useCallback((el: HTMLDivElement | null) => {
    hubEl.current = el;
    if (el) fitHub();
  }, [fitHub]);
  useEffect(() => {
    window.addEventListener('resize', fitHub);
    return () => window.removeEventListener('resize', fitHub);
  }, [fitHub]);

  const loadHub = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await getMeetingsAgendaHub();
      const list: HubMeeting[] = [...(res.meetings || [])].sort((a, b) => {
        const ta = a.startDate ? new Date(a.startDate).getTime() : 0;
        const tb = b.startDate ? new Date(b.startDate).getTime() : 0;
        return ta - tb;
      });
      setMeetings(list);
      return list;
    } catch (e: any) {
      if (!opts?.silent) {
        setError(apiErrorMessage(e, 'Could not load meetings'));
      }
      return [] as HubMeeting[];
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await loadHub();
      if (cancelled) return;
      const fromUrl = searchParams.get('meeting');
      const linked = fromUrl ? list.find((m) => m.id === fromUrl) : undefined;
      const inThisMonth = (m: HubMeeting) => dayjs(m.startDate).isSame(dayjs(), 'month');
      // A linked meeting from another month must not be hidden by the This-month default.
      if (linked && !inThisMonth(linked)) setWhen('all');
      const pick =
        linked?.id
        || (!isMobile ? (list.find(inThisMonth)?.id ?? list[0]?.id) : null)
        || null;
      if (pick) {
        setSelectedId(pick);
        if (isMobile && fromUrl) setMobileDetail(true);
      }
      const panel = searchParams.get('panel');
      if (panel === 'mom' || panel === 'agenda' || panel === 'overview' || panel === 'report') {
        _setDetailTab(panel);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reloadToken drives refresh
  }, [loadHub, reloadToken, isMobile]);

  const filtered = useMemo(() => {
    return meetings.filter((m) => {
      if (when === 'upcoming' && !m.isUpcoming) return false;
      if (when === 'past' && !m.isPast) return false;
      if (when === 'month' && !dayjs(m.startDate).isSame(dayjs(), 'month')) return false;
      if (kindFilter === 'site' && (m as any).meetingType !== 'SITE_VISIT') return false;
      if (kindFilter === 'meeting' && (m as any).meetingType === 'SITE_VISIT') return false;
      if (stages.length && !stages.includes(m.stage)) return false;
      if (agendaFilter === 'with' && !m.hasAgenda) return false;
      if (agendaFilter === 'none' && m.hasAgenda) return false;
      if (overdueOnly && !m.isOverdue) return false;
      if (!query.trim()) return true;
      const hay = [
        m.title,
        m.purposeLabel,
        m.location,
        placeLabel(m),
        m.startDate ? dayjs(m.startDate).format('DD MMM YYYY ddd') : '',
        m.agendaCount ? `${m.agendaCount} agenda` : 'no agenda',
        STAGE_META[m.stage]?.label,
      ].filter(Boolean).join(' ');
      return matchesQuery(hay, query);
    });
  }, [meetings, when, kindFilter, stages, agendaFilter, overdueOnly, query]);

  // How many meetings each filter option would show, from the whole list.
  const optionCounts = useMemo(() => {
    const n = (f: (m: HubMeeting) => boolean) => meetings.filter(f).length;
    return {
      month: n((m) => dayjs(m.startDate).isSame(dayjs(), 'month')),
      site: n((m) => (m as any).meetingType === 'SITE_VISIT'),
      upcoming: n((m) => m.isUpcoming),
      past: n((m) => m.isPast),
      withAgenda: n((m) => m.hasAgenda),
      noAgenda: n((m) => !m.hasAgenda),
      overdue: n((m) => m.isOverdue),
      stage: Object.fromEntries(STAGES.map((st) => [st, n((m) => m.stage === st)])) as Record<MeetingStage, number>,
    };
  }, [meetings]);

  const grouped = useMemo(() => {
    const map = new Map<string, HubMeeting[]>();
    for (const m of filtered) {
      const key = dayjs(m.startDate).format('MMMM YYYY');
      const arr = map.get(key) || [];
      arr.push(m);
      map.set(key, arr);
    }
    return [...map.entries()];
  }, [filtered]);

  const selectedMeeting = useMemo(
    () => meetings.find((m) => m.id === selectedId) || null,
    [meetings, selectedId],
  );
  const cached = selectedId ? cache[selectedId] : undefined;

  const loadDetail = useCallback(async (
    meetingId: string,
    opts?: { silent?: boolean; force?: boolean },
  ) => {
    if (!opts?.force && cacheRef.current[meetingId]) {
      if (!opts?.silent) setDetailLoading(false);
      return cacheRef.current[meetingId];
    }
    // Only a foreground load (the meeting on screen) supersedes the previous foreground load.
    // A background prefetch must never cancel it — that left the spinner on forever, because
    // the cancelled load skipped clearing it and a silent prefetch never clears it.
    const ac = new AbortController();
    if (!opts?.silent) {
      abortRef.current?.abort();
      abortRef.current = ac;
      setDetailLoading(true);
    }
    try {
      const [d, agenda, mom] = await Promise.all([
        getMeetingDetail(meetingId),
        getAgendaItems(meetingId),
        getMeetingMinutes(meetingId).catch(() => ({ minutes: null })),
      ]);
      // A superseded load still fetched good data — keep it, it is this meeting's detail.
      const next: DetailCache = {
        meeting: d.data?.meeting,
        permissions: d.data?.permissions,
        items: agenda.items || [],
        minutes: mom?.minutes ?? null,
        purposeOptions: d.purposeOptions || [],
      };
      setCache((prev) => ({ ...prev, [meetingId]: next }));
      return next;
    } catch (e: any) {
      // Prefetch failures stay quiet; the meeting will load (and report) when opened.
      if (!opts?.silent && !ac.signal.aborted) {
        setError(apiErrorMessage(e, 'Could not load meeting detail'));
      }
      return null;
    } finally {
      // The newest foreground load owns the spinner.
      if (!opts?.silent && abortRef.current === ac) setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    void loadDetail(selectedId);
    if (searchParams.get('meeting') === selectedId) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('meeting', selectedId);
        return next;
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only sync URL when selection changes
  }, [selectedId, loadDetail]);

  // Prefetch neighbors for lag-free switching
  useEffect(() => {
    if (!selectedId || filtered.length === 0) return;
    const idx = filtered.findIndex((m) => m.id === selectedId);
    const neighbors = [filtered[idx - 1]?.id, filtered[idx + 1]?.id].filter(Boolean) as string[];
    const t = window.setTimeout(() => {
      neighbors.forEach((id) => {
        if (!cacheRef.current[id]) void loadDetail(id, { silent: true });
      });
    }, 180);
    return () => window.clearTimeout(t);
  }, [selectedId, filtered, loadDetail]);

  const selectMeeting = (id: string) => {
    if (id !== selectedId) {
      setSelectedId(id);
      setDetailTab('overview');
      if (!cacheRef.current[id]) setDetailLoading(true);
    }
    if (isMobile) setMobileDetail(true);
  };

  const backToList = () => setMobileDetail(false);

  /** Soft refresh — never flips hub `loading` (that unmounted the whole page). */
  const refreshSelected = async () => {
    if (!selectedId) return;
    await loadDetail(selectedId, { force: true, silent: true });
    await loadHub({ silent: true });
  };

  /** Patch one agenda row in cache — no hub reload, no full-page spinner. */
  const patchCachedItem = useCallback((meetingId: string, itemId: string, patch: Record<string, unknown>) => {
    setCache((prev) => {
      const cur = prev[meetingId];
      if (!cur) return prev;
      return {
        ...prev,
        [meetingId]: {
          ...cur,
          items: cur.items.map((it: any) => (it.id === itemId ? { ...it, ...patch } : it)),
        },
      };
    });
  }, []);

  if (loading) {
    return (
      <Stack spacing={1.5} sx={{ p: 2 }}>
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </Stack>
    );
  }

  const showList = !isMobile || !mobileDetail;
  const showDetail = !isMobile || mobileDetail;

  const listOpen = showList && !listCollapsed;

  return (
    <Box
      ref={hubRef}
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', lg: 'row' },
        alignItems: 'flex-start',
        gap: 0,
        // Height follows content — no viewport min-height (that painted empty space under Overview).
        borderTop: `1px solid ${C.line}`,
        bgcolor: C.page,
        position: 'relative',
        overflowX: 'clip',
      }}
    >
      {error && (
        <Alert
          severity="error"
          sx={{ position: 'absolute', top: 8, left: 8, right: 8, zIndex: 3, m: 0 }}
          onClose={() => setError(null)}
        >
          {error}
        </Alert>
      )}

      {/* ── Left: meetings list — slides to zero width so detail gets the room ── */}
      <Box
        aria-hidden={!listOpen}
        sx={{
          display: showList ? 'flex' : 'none',
          flexDirection: 'column',
          minHeight: 0,
          maxHeight: { lg: hubHeight },
          bgcolor: C.paper,
          borderRight: { lg: listOpen ? `1px solid ${C.line}` : 0 },
          overflow: 'hidden',
          // Width/visibility: closed pane leaves no strip; reopen via the edge handle.
          ...(listCollapsed && !isMobile
            ? {
                width: 0,
                opacity: 0,
                visibility: 'hidden',
                transition: 'width 220ms ease, opacity 180ms ease, visibility 0s linear 220ms',
                pointerEvents: 'none',
              }
            : {
                width: { xs: '100%', lg: 'clamp(320px, 28vw, 380px)' },
                opacity: 1,
                visibility: 'visible',
                flexShrink: 0,
                transition: { lg: 'width 220ms ease, opacity 180ms ease, visibility 0s linear 0s' },
              }),
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={1}
          sx={{ px: 2, pt: 2, pb: 1.25, minWidth: 280 }}
        >
          <Typography sx={{ fontWeight: 800, fontSize: 16, color: C.ink, minWidth: 0 }}>
            Meetings (
            {activeFilterCount || query.trim()
              ? `${filtered.length} of ${meetings.length}`
              : meetings.length}
            )
          </Typography>
          <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexShrink: 0 }}>
            {canCreate && !isMobile && (
              <Button type="button" size="sm" onClick={() => setShowNew(true)}>
                + New Meeting
              </Button>
            )}
            {!isMobile && (
              <Tooltip>
                <TooltipTrigger render={<span className="inline-flex shrink-0" />}>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Hide meetings list"
                    onClick={() => setListCollapsed(true)}
                    className="shrink-0"
                  >
                    <KeyboardArrowLeftRounded sx={{ fontSize: 20, color: C.mute }} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Hide meetings list</TooltipContent>
              </Tooltip>
            )}
          </Stack>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 2, pb: 1, minWidth: 280 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Search meetings…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded sx={{ fontSize: 18, color: C.mute }} />
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                bgcolor: C.slate,
                borderRadius: 2,
                fontSize: 13,
              },
            }}
          />
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex shrink-0" />}>
            <Button
              variant="outline"
              size="icon"
              type="button"
              aria-label={`Filter meetings${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
              aria-haspopup="dialog"
              onClick={(e) => setFilterAnchor(e.currentTarget)}
              className="shrink-0"
              style={activeFilterCount ? { borderColor: C.blueEdge, background: C.blueSoft } : undefined}
            >
              <Badge
                badgeContent={activeFilterCount}
                color="primary"
                invisible={!activeFilterCount}
                sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}
              >
                <FilterListRounded sx={{ fontSize: 20, color: activeFilterCount ? C.blue : C.mute }} />
              </Badge>
            </Button>
            </TooltipTrigger>
            <TooltipContent>Filter meetings</TooltipContent>
          </Tooltip>
        </Stack>

        {activeFilterCount > 0 && (
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.75} alignItems="center" sx={{ px: 2, pb: 1.25 }}>
            {when !== 'all' && (
              <Chip size="small" label={{ month: 'This month', upcoming: 'Upcoming', past: 'Past' }[when]} onDelete={() => setWhen('all')} />
            )}
            {kindFilter !== 'all' && (
              <Chip size="small" label={kindFilter === 'site' ? 'Site visits' : 'Meetings'} onDelete={() => setKindFilter('all')} />
            )}
            {stages.map((st) => (
              <Chip
                key={st}
                size="small"
                label={STAGE_META[st].label}
                onDelete={() => setStages((prev) => prev.filter((x) => x !== st))}
                sx={{ bgcolor: STAGE_META[st].bg, color: STAGE_META[st].fg, fontWeight: 700 }}
              />
            ))}
            {agendaFilter !== 'any' && (
              <Chip
                size="small"
                label={agendaFilter === 'with' ? 'With agenda' : 'No agenda'}
                onDelete={() => setAgendaFilter('any')}
              />
            )}
            {overdueOnly && <Chip size="small" label="Overdue" onDelete={() => setOverdueOnly(false)} />}
            <Box
              component="button"
              type="button"
              onClick={clearFilters}
              sx={{ border: 0, bgcolor: 'transparent', color: C.blue, fontSize: 12, fontWeight: 700, cursor: 'pointer', px: 0.5 }}
            >
              Clear all
            </Box>
          </Stack>
        )}

        <Popover
          open={!!filterAnchor}
          anchorEl={filterAnchor}
          onClose={() => setFilterAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{ paper: { sx: { width: 320, p: 2, borderRadius: 2.5, border: `1px solid ${C.line}` } } }}
        >
          <Stack spacing={1.75}>
            <FilterGroup title="When">
              {([
                ['all', 'All', meetings.length],
                ['month', 'This month', optionCounts.month],
                ['upcoming', 'Upcoming', optionCounts.upcoming],
                ['past', 'Past', optionCounts.past],
              ] as const).map(([key, label, count]) => (
                <FilterOption key={key} active={when === key} onClick={() => setWhen(key)} label={label} count={count} />
              ))}
            </FilterGroup>
            <FilterGroup title="Type">
              {([
                ['all', 'All', meetings.length],
                ['meeting', 'Meetings', meetings.length - optionCounts.site],
                ['site', 'Site visits', optionCounts.site],
              ] as const).map(([key, label, count]) => (
                <FilterOption key={key} active={kindFilter === key} onClick={() => setKindFilter(key)} label={label} count={count} />
              ))}
            </FilterGroup>
            <FilterGroup title="Status" hint="Pick any number">
              {STAGES.map((st) => (
                <FilterOption
                  key={st}
                  active={stages.includes(st)}
                  onClick={() =>
                    setStages((prev) => (prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st]))
                  }
                  label={STAGE_META[st].label}
                  count={optionCounts.stage[st]}
                  tone={STAGE_META[st]}
                  title={STAGE_META[st].hint}
                />
              ))}
            </FilterGroup>
            <FilterGroup title="Agenda">
              {([
                ['any', 'Any', meetings.length],
                ['with', 'With agenda', optionCounts.withAgenda],
                ['none', 'No agenda', optionCounts.noAgenda],
              ] as const).map(([key, label, count]) => (
                <FilterOption key={key} active={agendaFilter === key} onClick={() => setAgendaFilter(key)} label={label} count={count} />
              ))}
            </FilterGroup>
            <FilterGroup title="Follow-up">
              <FilterOption
                active={overdueOnly}
                onClick={() => setOverdueOnly((v) => !v)}
                label="Overdue items"
                count={optionCounts.overdue}
                title="Open points past their due date"
              />
            </FilterGroup>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ pt: 0.5 }}>
              <Box
                component="button"
                type="button"
                onClick={clearFilters}
                disabled={!activeFilterCount}
                sx={{ border: 0, bgcolor: 'transparent', color: activeFilterCount ? C.blue : C.mute, fontSize: 12.5, fontWeight: 700, cursor: activeFilterCount ? 'pointer' : 'default', p: 0 }}
              >
                Clear all
              </Box>
              <Button type="button" size="sm" onClick={() => setFilterAnchor(null)}>
                Show {filtered.length} meeting{filtered.length === 1 ? '' : 's'}
              </Button>
            </Stack>
          </Stack>
        </Popover>

        <Box ref={listRef} sx={{ flex: 1, overflowY: { lg: 'auto' }, px: 1.25, pb: 2 }}>
          {grouped.length === 0 ? (
            <EmptyState
              className="mx-1.5"
              title="No meetings match this filter"
              description="Change or clear the filters to see more meetings."
            />
          ) : (
            grouped.map(([month, rows]) => (
              <Box key={month} sx={{ mb: 1.5 }}>
                <Typography
                  sx={{
                    px: 1,
                    py: 0.75,
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: C.mute,
                  }}
                >
                  {month}
                </Typography>
                <Stack spacing={0.75}>
                  {rows.map((m) => (
                    <MeetingListCard
                      key={m.id}
                      meeting={m}
                      selected={m.id === selectedId}
                      onSelect={() => selectMeeting(m.id)}
                    />
                  ))}
                </Stack>
              </Box>
            ))
          )}
        </Box>
      </Box>

      {/* ── Right: detail — full width when the list is slid away ── */}
      <Box
        sx={{
          position: 'relative',
          flex: 1,
          minWidth: 0,
          alignSelf: { lg: 'start' },
          width: '100%',
          maxHeight: { lg: hubHeight },
          // Phones scroll the page, not this box — a nested scroller there is what made touch scroll stick.
          overflowY: { lg: 'auto' },
          // clip (not hidden) stops sideways panning without breaking the sticky save bar.
          overflowX: 'clip',
          bgcolor: C.page,
          p: { xs: 1.5, md: 2 },
          // The app shell already reserves the bottom bar's height on phones; adding it here too left a big empty band.
          pb: { xs: 2, md: 2.5 },
          display: showDetail ? 'block' : 'none',
          // Room for the reopen handle when the list is closed.
          pl: { lg: listCollapsed ? 4.5 : 2 },
        }}
      >
        {!isMobile && listCollapsed && (
          <Tooltip>
            <TooltipTrigger render={<span />}>
              <Box
                component="button"
                type="button"
                onClick={() => setListCollapsed(false)}
                aria-label="Show meetings list"
                sx={{
                  position: 'absolute',
                  left: 0,
                  top: 16,
                  zIndex: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 0.5,
                  width: 28,
                  py: 1.25,
                  px: 0,
                  border: `1px solid ${C.line}`,
                  borderLeft: 0,
                  borderRadius: '0 10px 10px 0',
                  bgcolor: C.paper,
                  color: C.mute,
                  cursor: 'pointer',
                  boxShadow: '1px 1px 4px rgba(15, 23, 42, 0.06)',
                  '&:hover': { bgcolor: C.blueSoft, color: C.blue, borderColor: C.blueEdge },
                  '&:focus-visible': { outline: `2px solid ${C.blue}`, outlineOffset: 2 },
                }}
              >
                <KeyboardArrowRightRounded sx={{ fontSize: 20 }} />
                <Typography
                  component="span"
                  sx={{
                    writingMode: 'vertical-rl',
                    transform: 'rotate(180deg)',
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    lineHeight: 1,
                  }}
                >
                  Meetings
                </Typography>
              </Box>
            </TooltipTrigger>
            <TooltipContent side="right">Show meetings list</TooltipContent>
          </Tooltip>
        )}
        {!selectedMeeting ? (
          <EmptyState title="No meeting selected" description="Select a meeting to view its agenda." />
        ) : (
          <DetailPane
            listMeeting={selectedMeeting}
            cached={cached}
            loading={detailLoading && !cached}
            detailTab={detailTab}
            setDetailTab={setDetailTab}
            onBack={isMobile ? backToList : undefined}
            onRefresh={refreshSelected}
            onPatchItem={patchCachedItem}
            onError={setError}
          />
        )}
      </Box>

      {canCreate && isMobile && showList && (
        <Fab
          color="primary"
          aria-label="New meeting"
          onClick={() => setShowNew(true)}
          sx={{
            position: 'fixed',
            right: 20,
            // Above the bottom bar on every screen size — the layout contract token (ds/styles/tokens.css), never a guess.
            bottom: 'var(--spacing-app-float)',
            bgcolor: C.blue,
            '&:hover': { bgcolor: C.blueEdge },
            zIndex: 8,
          }}
        >
          <AddRounded />
        </Fab>
      )}

      <MeetingDialog
        key="agenda-hub-new"
        open={showNew}
        onClose={() => setShowNew(false)}
        onSaved={() => {
          setShowNew(false);
          setReloadToken((n) => n + 1);
        }}
        selectedDateTimeInfo={{ startStr: dayjs().toISOString() }}
      />
    </Box>
  );
}

/** The Site Visit tag's amber — the same colour as on the New Meeting chooser. */
const SITE_VISIT_TONE = { edge: '#D97706', soft: '#FEF3C7', ink: '#B45309' } as const;

function SiteVisitChip({ visitNo }: { visitNo?: number | null }) {
  return (
    <Box component="span" sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 0.9, py: 0.2, borderRadius: 999,
      fontSize: 11, fontWeight: 700, color: SITE_VISIT_TONE.ink, bgcolor: SITE_VISIT_TONE.soft,
      border: `1px solid ${SITE_VISIT_TONE.edge}55`,
    }}>
      <PlaceOutlined sx={{ fontSize: 13 }} />
      Site Visit{visitNo ? ` · No. ${visitNo}` : ''}
    </Box>
  );
}

function MeetingListCard({
  meeting: m,
  selected,
  onSelect,
}: {
  meeting: HubMeeting;
  selected: boolean;
  onSelect: () => void;
}) {
  const start = dayjs(m.startDate);
  // Site visits are told apart by their tag alone (SiteVisitChip).
  const visit = (m as any).meetingType === 'SITE_VISIT';
  return (
    <Box
      component="button"
      type="button"
      onClick={onSelect}
      sx={{
        textAlign: 'left',
        width: '100%',
        display: 'flex',
        gap: 1.25,
        alignItems: 'stretch',
        p: 1.15,
        borderRadius: 2,
        border: `1px solid ${selected ? C.blueEdge : C.line}`,
        bgcolor: selected ? C.blueSoft : C.paper,
        borderLeft: selected ? `3px solid ${C.blue}` : `3px solid transparent`,
        cursor: 'pointer',
        transition: 'background-color .15s ease, border-color .15s ease',
        '&:hover': { bgcolor: selected ? C.blueSoft : C.slate },
      }}
    >
      <Box
        sx={{
          width: 46,
          borderRadius: 1.5,
          bgcolor: selected ? '#DBEAFE' : C.slate,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          py: 0.6,
        }}
      >
        <Typography sx={{ fontSize: 16, fontWeight: 800, color: C.blue, lineHeight: 1 }}>
          {start.format('D')}
        </Typography>
        <Typography sx={{ fontSize: 9.5, fontWeight: 800, color: C.mute, letterSpacing: 0.4 }}>
          {start.format('MMM').toUpperCase()}
        </Typography>
        <Typography sx={{ fontSize: 9, fontWeight: 600, color: C.mute }}>
          {start.format('ddd')}
        </Typography>
      </Box>

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: 13.5,
            color: C.ink,
            lineHeight: 1.3,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {m.title}
        </Typography>
        {m.projectName && (
          <Typography
            title={[m.projectNumber, m.projectName].filter(Boolean).join(' — ')}
            sx={{
              fontSize: 11.5,
              fontWeight: 600,
              lineHeight: 1.35,
              color: C.blue,
              overflowWrap: 'anywhere',
            }}
          >
            {[m.projectNumber, m.projectName].filter(Boolean).join(' — ')}
          </Typography>
        )}
        <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.35, minWidth: 0 }}>
          <AccessTimeRounded sx={{ fontSize: 13, color: C.mute }} />
          <Typography sx={{ fontSize: 11.5, color: C.mute, whiteSpace: 'nowrap' }}>
            {fmtTime(m.startDate)}–{fmtTime(m.endDate)}
          </Typography>
          <Box component="span" sx={{ color: C.mute, fontSize: 11.5, mx: 0.25 }}>·</Box>
          {m.isOnline || m.meetingLink ? (
            <VideocamOutlined sx={{ fontSize: 13, color: C.mute }} />
          ) : (
            <PlaceOutlined sx={{ fontSize: 13, color: C.mute }} />
          )}
          <Typography
            sx={{
              fontSize: 11.5,
              color: C.mute,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {placeLabel(m)}
          </Typography>
        </Stack>
        <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={0.75} sx={{ mt: 0.75 }}>
          {visit && <SiteVisitChip visitNo={(m as any).visitNo} />}
          <StageChip stage={m.stage} />
          <Typography sx={{ fontSize: 11, color: C.mute }}>
            {m.agendaCount ? `${m.agendaCount} agenda item${m.agendaCount === 1 ? '' : 's'}` : 'No agenda'}
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
}

/** What to do next, per stage — the line under the tracker. */
const NEXT_STEP: Record<MeetingStage, { text: string; tab?: 'agenda' | 'mom'; cta?: string }> = {
  AGENDA_NEEDED: { text: 'Add the topics to discuss before the meeting.', tab: 'agenda', cta: 'Add agenda' },
  SCHEDULED: { text: 'Agenda ready. Record the minutes once the meeting is held.' },
  MOM_PENDING: { text: 'The meeting is over — record what was discussed.', tab: 'mom', cta: 'Record minutes' },
  TASKS_PENDING: { text: 'Minutes recorded. Assign the action points as tasks.', tab: 'mom', cta: 'Assign tasks' },
  COMPLETED: { text: 'Done — minutes recorded and every action point is a task.' },
};

/**
 * The meeting's flow at a glance: Agenda → Meeting held → MoM recorded → Tasks assigned.
 * Done steps get a tick; the first open one is the current step.
 */
function MeetingTracker({
  meeting: m,
  onOpen,
}: {
  meeting: HubMeeting;
  onOpen: (t: 'overview' | 'agenda' | 'mom' | 'report') => void;
}) {
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
  if (!m.stage) return null;
  const steps = [
    { label: 'Agenda', done: m.hasAgenda },
    { label: 'Meeting held', done: m.isPast },
    { label: 'MoM recorded', done: m.momLines > 0 },
    { label: 'Tasks assigned', done: m.stage === 'COMPLETED' },
  ];
  const current = steps.findIndex((st) => !st.done);
  const next = NEXT_STEP[m.stage];
  const stepsEl = (
      <Stack
        component="ol"
        direction="row"
        alignItems="center"
        aria-label="Meeting progress"
        sx={{ listStyle: 'none', m: 0, p: 0, flexWrap: { xs: 'nowrap', sm: 'wrap' }, rowGap: 0.75 }}
      >
        {steps.map((st, i) => {
          const isCurrent = i === current;
          return (
            <Stack
              component="li"
              key={st.label}
              direction={{ xs: 'column', sm: 'row' }}
              alignItems="center"
              sx={{ minWidth: 0, flex: { xs: 1, sm: 'none' } }}
            >
              {/* Phones: four equal columns, circle over label — no connector to wrap. */}
              {i > 0 && (
                <Box
                  aria-hidden
                  sx={{
                    display: { xs: 'none', sm: 'block' },
                    width: 22,
                    height: 2,
                    mx: 0.75,
                    borderRadius: 1,
                    bgcolor: steps[i - 1].done ? C.green : C.line,
                  }}
                />
              )}
              <Box
                aria-hidden
                sx={{
                  width: { xs: 28, sm: 20 },
                  height: { xs: 28, sm: 20 },
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  bgcolor: st.done ? C.green : isCurrent ? C.blueSoft : C.paper,
                  border: `1.5px solid ${st.done ? C.green : isCurrent ? C.blue : C.line}`,
                  color: st.done ? C.paper : isCurrent ? C.blue : C.mute,
                  fontSize: { xs: 12, sm: 10.5 },
                  fontWeight: 800,
                }}
              >
                {st.done ? <CheckRounded sx={{ fontSize: { xs: 17, sm: 14 } }} /> : i + 1}
              </Box>
              <Typography
                sx={{
                  ml: { xs: 0, sm: 0.6 },
                  mt: { xs: 0.75, sm: 0 },
                  fontSize: { xs: 11, sm: 12 },
                  lineHeight: { xs: 1.25, sm: 1.5 },
                  textAlign: { xs: 'center', sm: 'left' },
                  fontWeight: isCurrent ? 800 : 600,
                  color: st.done ? C.green : isCurrent ? C.ink : C.mute,
                  whiteSpace: { xs: 'normal', sm: 'nowrap' },
                }}
              >
                {st.label}
                <Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                  {st.done ? ' (done)' : isCurrent ? ' (current step)' : ''}
                </Box>
              </Typography>
            </Stack>
          );
        })}
      </Stack>
  );

  // Phones: a panel of its own — count, status, steps, then the next step as a real button.
  if (isPhone) {
    const doneCount = steps.filter((st) => st.done).length;
    return (
      <Box sx={{ mt: 2, p: 1.75, borderRadius: 3, bgcolor: C.page, border: `1px solid ${C.line}` }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1.75 }}>
          <Typography sx={{ fontSize: 12.5, fontWeight: 800, color: C.ink }}>
            Progress <Box component="span" sx={{ color: C.mute, fontWeight: 600 }}>· {doneCount} of {steps.length}</Box>
          </Typography>
          <StageChip stage={m.stage} />
        </Stack>
        {stepsEl}
        <Typography sx={{ mt: 1.75, fontSize: 13, lineHeight: 1.5, color: C.ink }}>{next.text}</Typography>
        {next.tab && next.cta && (
          <Button type="button" size="sm" className="mt-2.5 w-full" onClick={() => onOpen(next.tab!)}>
            {next.cta}
          </Button>
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ mt: 1.5 }}>
      {stepsEl}
      <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.75 }} flexWrap="wrap">
        <StageChip stage={m.stage} />
        <Typography sx={{ fontSize: 12.5, color: C.mute }}>{next.text}</Typography>
        {next.tab && next.cta && (
          <Box
            component="button"
            type="button"
            onClick={() => onOpen(next.tab!)}
            sx={{ border: 0, bgcolor: 'transparent', color: C.blue, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', p: 0 }}
          >
            {next.cta}
          </Box>
        )}
      </Stack>
    </Box>
  );
}

function StageChip({ stage }: { stage?: MeetingStage }) {
  const meta = stage ? STAGE_META[stage] : null;
  if (!meta) return null;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <DsBadge variant={STAGE_BADGE[stage!]}>
          {stage === 'COMPLETED' && <CheckRounded data-icon="inline-start" />}
          {meta.label}
        </DsBadge>
      </TooltipTrigger>
      <TooltipContent>{meta.hint}</TooltipContent>
    </Tooltip>
  );
}

function FilterGroup({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Box role="group" aria-label={title}>
      <Stack direction="row" alignItems="baseline" gap={0.75} sx={{ mb: 0.75 }}>
        <Typography sx={{ fontSize: 12, fontWeight: 800, color: C.ink }}>{title}</Typography>
        {hint && <Typography sx={{ fontSize: 11, color: C.mute }}>{hint}</Typography>}
      </Stack>
      <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.75}>
        {children}
      </Stack>
    </Box>
  );
}

function FilterOption({
  active,
  onClick,
  label,
  count,
  tone,
  title,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  tone?: { fg: string; bg: string };
  title?: string;
}) {
  const fg = tone?.fg ?? C.blue;
  return (
    <Box
      component="button"
      type="button"
      aria-pressed={active}
      title={title}
      onClick={onClick}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        border: `1px solid ${active ? fg : C.line}`,
        bgcolor: active ? tone?.bg ?? C.blueSoft : C.paper,
        color: active ? fg : C.ink,
        borderRadius: 999,
        px: 1.1,
        py: 0.4,
        fontSize: 12,
        fontWeight: active ? 700 : 600,
        cursor: 'pointer',
        '&:focus-visible': { outline: `2px solid ${fg}`, outlineOffset: 2 },
      }}
    >
      {active && <CheckRounded sx={{ fontSize: 14 }} />}
      {label}
      <Box component="span" sx={{ color: C.mute, fontWeight: 600 }}>
        {count}
      </Box>
    </Box>
  );
}

function DetailPane({
  listMeeting,
  cached,
  loading,
  detailTab,
  setDetailTab,
  onBack,
  onRefresh,
  onPatchItem,
  onError,
}: {
  listMeeting: HubMeeting;
  cached?: DetailCache;
  loading: boolean;
  detailTab: 'overview' | 'agenda' | 'mom' | 'report';
  setDetailTab: (t: 'overview' | 'agenda' | 'mom' | 'report') => void;
  onBack?: () => void;
  onRefresh: () => Promise<void>;
  onPatchItem: (meetingId: string, itemId: string, patch: Record<string, unknown>) => void;
  onError: (m: string) => void;
}) {
  const [addAgendaSignal, setAddAgendaSignal] = useState(0);
  const [auditOpen, setAuditOpen] = useState(false);
  const [momHistory, setMomHistory] = useState<any[]>([]);
  const [momHistoryLoading, setMomHistoryLoading] = useState(false);
  const canAudit = canTab('crm.meetings', 'audit');
  const openAudit = async () => {
    setAuditOpen(true);
    setMomHistoryLoading(true);
    try {
      const res = await getMeetingMinutesHistory(listMeeting.id);
      setMomHistory(res?.history ?? []);
    } catch { setMomHistory([]); }
    finally { setMomHistoryLoading(false); }
  };
  const meeting = cached?.meeting || listMeeting;
  const items = cached?.items || [];
  // Topics written straight into the MoM were never on the agenda.
  const agendaItems = items.filter((it: any) => !it.addedInMom);
  const minutes = cached?.minutes;
  const perms = cached?.permissions;
  const purposeOptions = cached?.purposeOptions || [];
  const purposeLabels: string[] = meeting.purposeLabels || listMeeting.purposeLabels || [];
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const agendaCount = cached ? agendaItems.length : listMeeting.agendaCount;
  const permsLoaded = perms != null;
  const canEditMom = !!perms?.canEditMom;
  const canEditAgenda = !!perms?.canEditAgenda;
  const accessBadge = (() => {
    if (!permsLoaded) return null;
    if (!canEditMom && !canEditAgenda) {
      return {
        label: 'View only',
        tip: 'Only the meeting organizer or a project manager can edit the agenda and minutes.',
      };
    }
    if (!canEditMom) {
      return {
        label: 'View only',
        tip: 'Only the organizer or a project manager can edit the minutes.',
      };
    }
    if (!canEditAgenda) {
      return {
        label: 'View only',
        tip: 'Only the organizer or a project manager can add or edit agenda items.',
      };
    }
    return null;
  })();

  return (
    <Stack spacing={isPhone ? 2 : 1.75} sx={{ opacity: loading ? 0.72 : 1, transition: 'opacity .18s ease' }}>
      <Box
        sx={{
          position: 'relative',
          bgcolor: C.paper,
          border: `1px solid ${C.line}`,
          borderRadius: 3,
          p: isPhone ? 2 : { xs: 1.5, md: 2 },
        }}
      >
        {isPhone && onBack && (
          <Box
            component="button"
            type="button"
            onClick={onBack}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              mb: 1.5,
              ml: -0.5,
              px: 0.5,
              py: 0.25,
              border: 0,
              borderRadius: 1.5,
              bgcolor: 'transparent',
              color: C.blue,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              '&:focus-visible': { outline: `2px solid ${C.blue}`, outlineOffset: 2 },
            }}
          >
            <ArrowBackRounded sx={{ fontSize: 18 }} />
            All meetings
          </Box>
        )}
        <Stack direction="row" spacing={1.25} alignItems="flex-start">
          {!isPhone && onBack && (
            <Button
              variant="outline"
              size="icon-sm"
              type="button"
              aria-label="Back to meetings"
              onClick={onBack}
              className="mt-0.5 shrink-0"
            >
              <ArrowBackRounded fontSize="small" />
            </Button>
          )}
          {!isPhone && <DateBadge date={meeting.startDate} />}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, fontSize: { xs: 18, md: 22 }, color: C.ink, letterSpacing: '-0.02em' }}>
              {meeting.title}
            </Typography>
            {isPhone ? (
              // Phones: date + time on one line, the place clamped to two.
              <Stack direction="row" flexWrap="wrap" useFlexGap columnGap={1.5} rowGap={0.5} sx={{ mt: 0.75, color: C.mute, fontSize: 12.5 }}>
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ whiteSpace: 'nowrap' }}>
                  <span>{fmtDate(meeting.startDate)}</span>
                  <AccessTimeRounded sx={{ fontSize: 15 }} />
                  {fmtTime(meeting.startDate)}–{fmtTime(meeting.endDate)}
                </Stack>
                <Stack direction="row" alignItems="flex-start" gap={0.4} sx={{ minWidth: 0, flexBasis: '100%' }}>
                  <PlaceOutlined sx={{ fontSize: 15, mt: '2px', flexShrink: 0 }} />
                  <Box
                    component="span"
                    sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {placeLabel(meeting)}
                  </Box>
                </Stack>
              </Stack>
            ) : (
              <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1.5} sx={{ mt: 0.75, color: C.mute, fontSize: 13 }}>
                <span>{fmtDate(meeting.startDate)}</span>
                <Stack direction="row" alignItems="center" gap={0.4}>
                  <AccessTimeRounded sx={{ fontSize: 15 }} />
                  {fmtTime(meeting.startDate)}–{fmtTime(meeting.endDate)}
                </Stack>
                <Stack direction="row" alignItems="center" gap={0.4}>
                  <PlaceOutlined sx={{ fontSize: 15 }} />
                  {placeLabel(meeting)}
                </Stack>
              </Stack>
            )}
            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mt: 1.25 }}>
              {purposeLabels.length ? (
                purposeLabels.map((label: string) => (
                  <DsBadge key={label} variant="info" title="Purpose">
                    <FlagRounded data-icon="inline-start" />
                    {label}
                  </DsBadge>
                ))
              ) : perms?.canManage ? (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<FlagRounded sx={{ fontSize: 15 }} />}
                  label="Set purpose"
                  onClick={() => setDetailTab('overview')}
                  sx={{ borderStyle: 'dashed', color: C.mute }}
                />
              ) : null}
              {meeting.meetingType === 'SITE_VISIT' && <SiteVisitChip visitNo={(meeting as any).visitNo} />}
              {meeting.projectName && (
                <DsBadge variant="outline" className="h-auto max-w-full whitespace-normal break-words py-0.5 text-left">
                  {[meeting.projectNumber, meeting.projectName].filter(Boolean).join(' — ')}
                </DsBadge>
              )}
              <DsBadge variant="outline">
                {`${agendaCount} agenda item${agendaCount === 1 ? '' : 's'}`}
              </DsBadge>
            </Stack>
            <MeetingTracker
              meeting={listMeeting}
              onOpen={(t) => {
                setDetailTab(t);
                // "Add agenda" from the tracker: open the add dialog too, so the tap visibly does
                // something on a phone, where the tab's content is below the fold.
                if (t === 'agenda') setAddAgendaSignal((n) => n + 1);
              }}
            />
          </Box>
          {accessBadge && (
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex shrink-0 cursor-help" tabIndex={0} />}>
                <DsBadge variant="neutral">{accessBadge.label}</DsBadge>
              </TooltipTrigger>
              <TooltipContent side="left">{accessBadge.tip}</TooltipContent>
            </Tooltip>
          )}
          {canAudit && (
            <Tooltip>
              <TooltipTrigger render={
                <Button
                  variant="outline"
                  size={isPhone ? 'icon' : 'icon-sm'}
                  type="button"
                  aria-label="Audit history"
                  onClick={openAudit}
                  className={isPhone ? 'absolute right-3 top-3 shrink-0' : 'mt-0.5 shrink-0'}
                >
                  <History className={isPhone ? 'size-5' : 'size-4'} />
                </Button>
              } />
              <TooltipContent side="bottom">Audit history</TooltipContent>
            </Tooltip>
          )}
        </Stack>

        {/* Storybook Tabs: the line variant on desktop, the segmented pill track on phones.
            The panels below stay keyed on `detailTab`; this is the tab strip only. */}
        <Box sx={{ mt: 2, ...(isPhone ? null : { borderBottom: `1px solid ${C.line}`, overflowX: 'auto' }) }}>
          <Tabs
            value={detailTab}
            onValueChange={(v) => setDetailTab(v as 'overview' | 'agenda' | 'mom' | 'report')}
          >
            <TabsList variant={isPhone ? 'default' : 'line'} className={isPhone ? 'w-full' : undefined}>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="agenda">Agenda ({agendaCount})</TabsTrigger>
              <TabsTrigger value="mom">{isPhone ? 'MoM' : 'Minutes of Meeting'}</TabsTrigger>
              {meeting.meetingType === 'SITE_VISIT' && <TabsTrigger value="report">{isPhone ? 'Report' : 'Site Report'}</TabsTrigger>}
            </TabsList>
          </Tabs>
        </Box>
      </Box>

      {loading && !cached ? (
        <Stack spacing={1.5} sx={{ py: 2 }}>
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </Stack>
      ) : detailTab === 'overview' ? (
        <OverviewPanel
          meetingId={listMeeting.id}
          meeting={meeting}
          listMeeting={listMeeting}
          items={agendaItems}
          purposeOptions={purposeOptions}
          canEdit={!!perms?.canManage}
          onRefresh={onRefresh}
          onError={onError}
        />
      ) : detailTab === 'report' && meeting.meetingType === 'SITE_VISIT' ? (
        <SiteReportPanel meetingId={listMeeting.id} />
      ) : detailTab === 'mom' ? (
        <MomPanel
          meetingId={listMeeting.id}
          meeting={meeting}
          items={items}
          minutes={minutes}
          canEdit={!!perms?.canEditMom}
          canExport={!!perms?.canExportPdf}
          onRefresh={onRefresh}
          onPatchItem={onPatchItem}
          onError={onError}
        />
      ) : (
        <AgendaPanel
          key={listMeeting.id}
          meetingId={listMeeting.id}
          meeting={meeting}
          items={agendaItems}
          canEdit={!!perms?.canEditAgenda}
          permsLoaded={perms != null}
          onRefresh={onRefresh}
          onConverted={() => setDetailTab('mom')}
          onError={onError}
          openAddSignal={addAgendaSignal}
        />
      )}

      {canAudit && (
        <AuditDrawer
          open={auditOpen}
          onClose={() => setAuditOpen(false)}
          type="MEETING"
          id={listMeeting.id}
          recordName={meeting?.title ?? listMeeting.title}
          record={meeting as any}
          header={momHistory.length > 0 || momHistoryLoading ? (
            <Box sx={{ p: 2, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
              <Typography sx={{ fontWeight: 700, fontSize: 13, color: 'text.primary', mb: 1 }}>MoM Revisions</Typography>
              {momHistoryLoading ? (
                <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Loading…</Typography>
              ) : (
                <Stack spacing={0.75} sx={{ maxHeight: 200, overflowY: 'auto' }}>
                  {momHistory.map((rev: any, i: number) => (
                    <Stack key={rev.id} direction="row" alignItems="center" gap={1} sx={{ fontSize: 13 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: 13, color: 'text.primary', minWidth: 48 }}>
                        Rev {rev.revision}
                      </Typography>
                      {rev.finalizedAt ? (
                        <DsBadge variant="success">Finalized</DsBadge>
                      ) : (
                        <DsBadge variant="secondary">{i === 0 ? 'Current' : 'Draft'}</DsBadge>
                      )}
                      <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                        {rev.finalizedAt
                          ? `${dayjs(rev.finalizedAt).format('DD MMM YYYY, h:mm A')}${rev.finalizedByName ? ` by ${rev.finalizedByName}` : ''}`
                          : dayjs(rev.createdAt).format('DD MMM YYYY, h:mm A')}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              )}
            </Box>
          ) : undefined}
        />
      )}

    </Stack>
  );
}

function DateBadge({ date }: { date?: string | Date | null }) {
  const d = dayjs(date);
  return (
    <Box
      sx={{
        width: 64,
        borderRadius: 2,
        bgcolor: C.blueSoft,
        border: `1px solid #BFDBFE`,
        textAlign: 'center',
        py: 0.85,
        flexShrink: 0,
      }}
    >
      <Typography sx={{ fontSize: 22, fontWeight: 800, color: C.blue, lineHeight: 1 }}>
        {d.isValid() ? d.format('D') : '—'}
      </Typography>
      <Typography sx={{ fontSize: 10, fontWeight: 800, color: C.mute, letterSpacing: 0.5 }}>
        {d.isValid() ? d.format('MMM').toUpperCase() : ''}
      </Typography>
      <Typography sx={{ fontSize: 10, fontWeight: 600, color: C.mute }}>
        {d.isValid() ? d.format('YYYY') : ''}
      </Typography>
    </Box>
  );
}

function OverviewPanel({
  meetingId,
  meeting,
  listMeeting,
  items,
  purposeOptions,
  canEdit,
  onRefresh,
  onError,
}: {
  meetingId: string;
  meeting: any;
  listMeeting: HubMeeting;
  items: any[];
  purposeOptions: Array<{ code: string; label: string; requiresOther?: boolean }>;
  canEdit: boolean;
  onRefresh: () => Promise<void>;
  onError: (m: string) => void;
}) {
  const savedCodes: string[] = meeting?.purposeCodes || listMeeting.purposeCodes || [];
  const savedKey = savedCodes.join(',');
  const [codes, setCodes] = useState<string[]>(savedCodes);
  const [other, setOther] = useState(meeting?.purposeOtherText || '');
  const saveTimer = useRef<number | undefined>(undefined);
  const requiresOther = (list: string[]) =>
    list.some((code) => purposeOptions.find((o) => o.code === code)?.requiresOther || code === 'OTHER');
  const needsOther = requiresOther(codes);
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const agendaItemsText = `${items.length || listMeeting.agendaCount} item(s)`;
  // Was the location by mistake; it is the meeting's type and mode.
  const meetingTypeText = [
    meeting.meetingType === 'SITE_VISIT'
      ? `Site visit${(meeting as any).visitNo ? ` · Visit No ${(meeting as any).visitNo}` : ''}`
      : meeting.meetingType === 'PROJECT' ? 'Project meeting' : 'General meeting',
    MODE_LABEL[meeting.meetingMode as string],
  ].filter(Boolean).join(' · ');
  const projectText = [meeting.projectNumber, meeting.projectName].filter(Boolean).join(' — ') || '—';

  const purposeSelectOptions: WtSelectOption[] = useMemo(
    () =>
      purposeOptions
        .map((o) => ({ value: o.code, label: o.label }))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
    [purposeOptions],
  );

  useEffect(() => {
    setCodes(savedKey ? savedKey.split(',') : []);
    setOther(meeting?.purposeOtherText || '');
  }, [savedKey, meeting?.purposeOtherText]);

  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  const savePurpose = async (list: string[], otherText: string | null) => {
    try {
      await updateMeetingPurpose(meetingId, { purposeCodes: list, purposeOtherText: otherText });
      await onRefresh();
    } catch (e) {
      onError(errMsg(e));
    }
  };

  // Picks save together once you pause, so three quick picks are one request, in order.
  // A purpose that needs details ("Other") waits for them instead.
  const pickPurposes = (list: string[]) => {
    setCodes(list);
    window.clearTimeout(saveTimer.current);
    if (requiresOther(list) && !other.trim()) return;
    saveTimer.current = window.setTimeout(
      () => void savePurpose(list, requiresOther(list) ? other.trim() : null),
      600,
    );
  };

  const saveOther = () => {
    const text = other.trim();
    if (text && text !== (meeting?.purposeOtherText || '')) void savePurpose(codes, text);
  };

  return (
    <Stack spacing={1.5}>
      <Box sx={{ p: 2, bgcolor: C.paper, border: `1px solid ${C.line}`, borderRadius: 2.5 }}>
        <Typography sx={{ fontWeight: 800, mb: 1, color: C.ink }}>Purpose</Typography>
        {canEdit ? (
          <Stack spacing={1.25}>
            <WtSelect
              isMulti
              options={purposeSelectOptions}
              value={purposeSelectOptions.filter((o) => codes.includes(o.value))}
              isSearchable
              isClearable
              placeholder="Search or pick one or more purposes…"
              ariaLabel="Meeting purposes"
              onChange={(next) =>
                pickPurposes(((next as WtSelectOption[] | null) || []).map((o) => o.value))
              }
            />
            {needsOther && (
              <TextField
                size="small"
                label="Please specify"
                value={other}
                onChange={(e) => setOther(e.target.value)}
                onBlur={saveOther}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveOther();
                }}
                helperText="Saved when you press Enter or leave this field."
                fullWidth
              />
            )}
          </Stack>
        ) : (
          <Typography fontWeight={700}>
            {(meeting.purposeLabels || listMeeting.purposeLabels || []).join(', ') || 'Not set'}
          </Typography>
        )}
      </Box>
      {isPhone ? (
        // Phones: one card, short facts side by side and long ones full width — four tall cards
        // were a screenful on a phone.
        <Box
          component="dl"
          sx={{
            m: 0,
            p: 1.5,
            bgcolor: C.paper,
            border: `1px solid ${C.line}`,
            borderRadius: 2.5,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            columnGap: 2,
            rowGap: 1.5,
          }}
        >
          <InfoItem title="Agenda items" body={agendaItemsText} />
          <InfoItem title="Meeting type" body={meetingTypeText} />
          <InfoItem title="Location" body={placeLabel(meeting)} wide />
          <InfoItem title="Project" body={projectText} wide />
        </Box>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          }}
        >
          <InfoCard title="Agenda items" body={agendaItemsText} />
          <InfoCard title="Location" body={placeLabel(meeting)} />
          <InfoCard title="Meeting type" body={meetingTypeText} />
          <InfoCard title="Project" body={projectText} />
        </Box>
      )}
    </Stack>
  );
}

function InfoCard({ title, body }: { title: string; body: string }) {
  return (
    <Box sx={{ p: 2, bgcolor: C.paper, border: `1px solid ${C.line}`, borderRadius: 2.5 }}>
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: C.mute, mb: 0.5 }}>{title}</Typography>
      <Typography sx={{ fontWeight: 700, color: C.ink }}>{body}</Typography>
    </Box>
  );
}

const MODE_LABEL: Record<string, string> = { ONLINE: 'Online', OFFLINE: 'In person', HYBRID: 'Hybrid' };

function InfoItem({ title, body, wide }: { title: string; body: string; wide?: boolean }) {
  return (
    <Box sx={{ gridColumn: wide ? '1 / -1' : 'auto', minWidth: 0 }}>
      <Typography component="dt" sx={{ fontSize: 11.5, fontWeight: 700, color: C.mute, mb: 0.25 }}>
        {title}
      </Typography>
      <Typography component="dd" sx={{ m: 0, fontSize: 13, fontWeight: 700, color: C.ink, overflowWrap: 'anywhere' }}>
        {body}
      </Typography>
    </Box>
  );
}

function MomPanel({
  meetingId,
  meeting,
  items,
  minutes,
  canEdit,
  canExport,
  onRefresh,
  onPatchItem,
  onError,
}: {
  meetingId: string;
  meeting: any;
  items: any[];
  minutes: any;
  canEdit: boolean;
  canExport: boolean;
  onRefresh: () => Promise<void>;
  onPatchItem: (meetingId: string, itemId: string, patch: Record<string, unknown>) => void;
  onError: (m: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [teamIds, setTeamIds] = useState<Set<string> | null>(null);
  // Topics picked while editing — local drafts until Save (so they stay at the bottom, not A–Z sorted yet).
  const [pendingTopics, setPendingTopics] = useState<any[]>([]);
  const [finalizing, setFinalizing] = useState(false);
  // Track when we auto-revised from a finalized revision so saveAll can skip the dialog.
  const [autoRevised, setAutoRevised] = useState(false);
  // Company statuses from Configure → Agenda statuses, A–Z.
  const statusOptions = useAgendaStatusOptions();
  const { data: directory = [], isLoading: directoryLoading } = useEmployeeDirectory();
  const { options: taskOptions, loading: topicOptionsLoading } = useAgendaTaskOptions(
    meeting?.projectId || null,
  );
  // Same source as the agenda — topics may be repeated (same deliverable discussed again).
  const topicOptions = taskOptions;
  const isPendingTopicId = (id: string) => String(id).startsWith('pending-');
  const momItems = useMemo(
    () => [...items.filter((it: any) => it.inMom), ...pendingTopics],
    [items, pendingTopics],
  );
  const projectId = meeting?.projectId || null;
  const rowsEditable = canEdit && !!minutes;
  /** Editors stay off until Edit — view mode reads like the MoM document. */
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setEditing(false);
  }, [meetingId]);
  const interactive = rowsEditable && editing;
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
  // Lines that can become tasks now: an assignee, and not a task yet.
  const readyToAssign = momItems.filter((it: any) => it.responsibleUserId && !it.taskId).length;
  // Done: at least one task made, and nothing with an assignee left to make into one.
  const allAssigned = readyToAssign === 0 && momItems.some((it: any) => it.taskId);
  const meetingOver = !!meeting?.endDate && dayjs(meeting.endDate).isBefore(dayjs());
  const [assigning, setAssigning] = useState(false);
  const isFinalized = !!minutes?.finalizedAt;

  const handleFinalize = async () => {
    const ok = await confirmDialog({
      title: 'Finalize & Lock Minutes',
      text: 'This will lock the current revision. Future edits will automatically create a new revision.',
      icon: 'warning',
      confirmText: 'Finalize',
    });
    if (!ok) return;
    setFinalizing(true);
    try {
      await finalizeMeetingMinutes(meetingId);
      await onRefresh();
      toast({ icon: 'success', title: 'Minutes finalized & locked' });
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setFinalizing(false);
    }
  };

  /** One MoM line's fields — shared by the desktop table and the phone cards. */
  const lineFields = (saved: any) => {
    // What the row shows = saved values + anything staged and not saved yet.
    const draft = drafts[saved.id];
    const item = draft ? { ...saved, ...draft.display } : saved;
    const rowBusy = rowBusyId === item.id || saving;
    // Once a line is a task, its assignee and due date live on the task.
    const lineEditable = interactive && !item.taskId;
    const dueVal = item.targetCompletionDate ? dayjs(item.targetCompletionDate).format('YYYY-MM-DD') : '';
    // A topic added here can be swapped from the same list it was picked from (repeats allowed).
    const currentTopic = item.addedInMom && lineEditable
      ? taskOptions.find((o) => o.name === item.description)
      : undefined;
    // A row from "Add agenda" starts blank; its topic is picked in place.
    const pickTopic = lineEditable && (!!currentTopic || isPendingTopicId(item.id));
    const statusTone =
      item.statusColor ||
      statusOptions.find((o) => o.value === item.status)?.color ||
      '#64748B';
    const statusText = item.statusLabel || item.status || '—';
    const statusBadge = (
      <DsBadge
        variant="custom"
        style={{ '--tone': statusTone } as CSSProperties}
      >
        {statusText}
      </DsBadge>
    );
    return {
      title: (
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          {pickTopic ? (
            <Box sx={{ width: '100%' }}>
              <TaskPathSelect
                value={currentTopic?.id ?? ''}
                options={topicOptions}
                disabled={rowBusy}
                loading={topicOptionsLoading}
                label=""
                placeholder={currentTopic ? 'Change topic' : 'Pick a topic'}
                onChange={(opt) => {
                  // Clearing would leave a nameless line; only a real pick changes it.
                  if (!opt || opt.name === item.description) return;
                  if (isPendingTopicId(item.id)) {
                    setPendingTopics((rows) =>
                      rows.map((r) => (r.id === item.id ? { ...r, description: opt.name } : r)),
                    );
                  }
                  stageItem(item.id, { description: opt.name });
                }}
              />
            </Box>
          ) : (
            <Box component="span" sx={{ fontWeight: 600, fontSize: 13, color: C.ink }}>{item.description}</Box>
          )}
          {item.addedInMom && (
            <DsBadge variant="neutral">Not on agenda</DsBadge>
          )}
          {item.taskId && (
            <DsBadge variant="success">Task assigned</DsBadge>
          )}
        </Stack>
      ),
      assignee: lineEditable ? (
        <Box sx={assigneeSelectSx}>
          <WtSelect
            size="sm"
            options={assigneeOptions}
            value={assigneeValue(item)}
            isDisabled={rowBusy}
            isLoading={directoryLoading}
            isClearable
            isSearchable
            optionVariant="avatar"
            placeholder="Assignee"
            ariaLabel={`Assignee for ${item.description}`}
            // Measure against the window, not the table's scroll port — inside the table the
            // menu only got the sliver below the row (~3 people).
            menuBoundary={null}
            onChange={(next) => {
              const opt = next as WtSelectOption | null;
              const v = opt?.value || null;
              const contactId = v?.startsWith(EXT) ? v.slice(EXT.length) : null;
              stageItem(
                item.id,
                { responsibleUserId: contactId ? null : v, responsibleContactId: contactId },
                { responsibleName: opt?.label || null },
              );
            }}
          />
        </Box>
      ) : (
        <Box component="span" sx={{ fontSize: 13 }}>{item.responsibleName || '—'}</Box>
      ),
      due: lineEditable ? (
        <DatePickerField
          aria-label="Target completion date"
          value={dueVal}
          isDisabled={rowBusy}
          onChange={(v) => {
            stageItem(item.id, { targetCompletionDate: v || null });
          }}
        />
      ) : (
        <Box component="span" sx={{ fontSize: 13 }}>{fmtDate(item.targetCompletionDate)}</Box>
      ),
      status: interactive && statusOptions.length ? (
        <WtSelect
          size="sm"
          options={statusOptions}
          value={statusOptions.find((o) => o.value === item.status) || null}
          isDisabled={rowBusy}
          optionVariant="colour"
          accentColor={statusOptions.find((o) => o.value === item.status)?.color}
          placeholder="Status"
          ariaLabel={`Status of ${item.description}`}
          onChange={(next) => {
            const opt = next as WtSelectOption | null;
            if (!opt) return;
            stageItem(item.id, { status: opt.value }, { statusLabel: opt.label, statusColor: opt.color });
          }}
        />
      ) : (
        statusBadge
      ),
      note: interactive ? (
        <TextField
          // Re-seed when the saved note changes (refresh / another tab).
          key={`${item.id}:${item.remarks ?? ''}`}
          size="small"
          fullWidth
          multiline
          minRows={2}
          // Grow with the note — a capped height puts a scrollbar inside the row and spoils the table.
          placeholder="Description"
          defaultValue={item.remarks || ''}
          disabled={rowBusy}
          inputProps={{ 'aria-label': `Description for ${item.description}` }}
          onBlur={(e) => {
            const remarks = e.target.value.trim() || null;
            if (remarks === (item.remarks || null)) return;
            stageItem(item.id, { remarks });
          }}
          sx={{
            '& .MuiInputBase-root': { fontSize: 13, alignItems: 'flex-start' },
            '& textarea': { overflow: 'hidden' },
          }}
        />
      ) : (
        <Box sx={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.55, color: item.remarks ? C.ink : C.mute }}>
          {item.remarks || '—'}
        </Box>
      ),
      // Agenda items leave the MoM by unticking them on the Agenda tab.
      remove: interactive && item.addedInMom ? (
        <ActionIconButton
          iconName="trash"
          tone="danger"
          size="sm"
          title="Remove topic"
          disabled={rowBusy}
          onClick={() => removeTopic(item.id)}
        />
      ) : null,
    };
  };

  const assignTasks = async () => {
    setAssigning(true);
    try {
      const res = await assignMomTasks(meetingId);
      await onRefresh();
      const skipped: Array<{ description: string; reason: string }> = res?.skipped || [];
      if (skipped.length) {
        onError(
          `${res?.created ? `${res.created} assigned. ` : ''}Not assigned: ${skipped
            .map((x) => `${x.description} (${x.reason})`)
            .join('; ')}`,
        );
      } else if (res?.created) {
        void successConfirmation(
          `${res.created} task${res.created === 1 ? '' : 's'} assigned. They now appear on each person's task board.`,
          'Tasks assigned',
        );
      }
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setAssigning(false);
    }
  };

  useEffect(() => {
    if (!projectId || !rowsEditable) {
      setTeamIds(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await getProjectTeam(projectId);
        const list = res?.members || [];
        const ids = new Set(
          (Array.isArray(list) ? list : [])
            .map((m: any) => String(m.id || m.employeeId || ''))
            .filter(Boolean),
        );
        if (!cancelled) setTeamIds(ids);
      } catch {
        if (!cancelled) setTeamIds(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, rowsEditable]);

  // The MoM's attendees as they stand on screen — seeded from the saved minutes, then kept current
  // by MomAttendees so an attendee added a moment ago is assignable without a reload.
  const savedAttendeesKey = JSON.stringify(minutes?.attendees || []);
  const [liveAttendees, setLiveAttendees] = useState<MomAttendee[]>(() => minutes?.attendees || []);
  useEffect(() => {
    setLiveAttendees(JSON.parse(savedAttendeesKey));
  }, [savedAttendeesKey]);
  const attendeesDirty = JSON.stringify(liveAttendees) !== savedAttendeesKey;

  // Unsaved line edits, per agenda item. Reset when a different meeting is opened.
  const [drafts, setDrafts] = useState<Record<string, { payload: Record<string, unknown>; display: Record<string, unknown> }>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setDrafts({});
    setPendingTopics([]);
  }, [meetingId]);
  const dirtyCount = Object.keys(drafts).length + pendingTopics.length + (attendeesDirty ? 1 : 0);
  const dirty = dirtyCount > 0;
  // A tab close or reload would drop the drafts silently — let the browser ask first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // The project's external team (client stakeholders) — same roster rule as the MoM attendees picker.
  const [externalRoster, setExternalRoster] = useState<ContactOption[]>([]);
  useEffect(() => {
    if (!projectId || !rowsEditable) {
      setExternalRoster([]);
      return;
    }
    let cancelled = false;
    getLeadById(projectId)
      .then((res: any) => {
        if (!cancelled) setExternalRoster(projectContactOptions(res?.data?.data?.lead ?? res?.data?.lead));
      })
      .catch(() => {
        if (!cancelled) setExternalRoster([]);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, rowsEditable]);

  const assigneeOptions: WtSelectOption[] = useMemo(() => {
    const list = projectId && teamIds
      ? directory.filter((e) => teamIds.has(e.id))
      : directory;
    const internal = list
      .map((e) => ({
        value: e.id,
        label: e.name,
        avatar: e.avatar,
        description: e.designation,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
    // External = the project's external team PLUS whoever is recorded as an external attendee of
    // this MoM (a general meeting has no project roster at all). Typed-in names with no contact
    // record have no id to assign to, so they are left out.
    const seen = new Set<string>();
    const external = [
      ...externalRoster.map((c) => ({ id: c.value, label: c.label, avatar: c.avatar ?? null })),
      ...liveAttendees
        .filter((a) => a.side === 'EXTERNAL' && a.contactId)
        .map((a) => ({ id: a.contactId as string, label: a.name, avatar: a.avatar ?? null })),
    ]
      .filter((c) => !seen.has(c.id) && !!seen.add(c.id))
      .map((c) => ({ value: `${EXT}${c.id}`, label: c.label, avatar: c.avatar, description: 'External team' }));
    return external.length
      ? sectioned([['Internal team', internal], ['External team', external]])
      : internal;
  }, [directory, projectId, teamIds, externalRoster, liveAttendees]);

  /** The row's current assignee — kept visible even if they have since left the roster. */
  const assigneeValue = (item: any): WtSelectOption | null => {
    const v = item.responsibleContactId ? `${EXT}${item.responsibleContactId}` : item.responsibleUserId;
    if (!v) return null;
    return assigneeOptions.find((a) => a.value === v)
      || (item.responsibleName ? { value: v, label: item.responsibleName } : null);
  };

  /**
   * Line edits are STAGED, not saved: they show in place and wait for Save. `payload` is what the
   * API gets; `display` only paints the row (names, colours) until the reload after Save.
   * Kept out of the shared cache on purpose — switching meetings must not show unsaved values as saved.
   */
  const stageItem = (itemId: string, payload: Record<string, unknown>, display?: Record<string, unknown>) =>
    setDrafts((d) => ({
      ...d,
      [itemId]: {
        payload: { ...d[itemId]?.payload, ...payload },
        display: { ...d[itemId]?.display, ...payload, ...display },
      },
    }));

  /** Writes every staged line + the attendees, then reloads so every view of this meeting agrees. */
  const saveAll = async () => {
    if (pendingTopics.some((p) => !((drafts[p.id]?.payload?.description as string) || p.description))) {
      onError('Pick a topic for every new row before saving.');
      return;
    }
    let mode: string = 'update';
    if (autoRevised) {
      mode = 'revision';
    } else {
      const choice = await customConfirmation('Save Revision', 'Update Only', {
        title: 'Update Minutes of Meeting',
        noun: 'these minutes',
      });
      if (choice === 'cancelled') return;
      mode = choice;
    }
    setSaving(true);
    try {
      if (mode === 'revision') await reviseMeetingMinutes(meetingId);
      // New topics first — they only exist locally until Save. Drop each from pending as it lands
      // so a mid-save failure does not create the same draft twice on retry.
      for (const pending of pendingTopics) {
        const staged = drafts[pending.id]?.payload || {};
        await createAgendaItem(meetingId, {
          itemMode: 'DISCUSSION',
          addedInMom: true,
          description: (staged.description as string) || pending.description,
          status: (staged.status as string) || pending.status || 'INFORMATION',
          remarks: staged.remarks !== undefined ? staged.remarks : pending.remarks,
          responsibleUserId:
            staged.responsibleUserId !== undefined ? staged.responsibleUserId : pending.responsibleUserId,
          responsibleContactId:
            staged.responsibleContactId !== undefined
              ? staged.responsibleContactId
              : pending.responsibleContactId,
          targetCompletionDate:
            staged.targetCompletionDate !== undefined
              ? staged.targetCompletionDate
              : pending.targetCompletionDate,
        });
        setPendingTopics((rows) => rows.filter((r) => r.id !== pending.id));
        setDrafts(({ [pending.id]: _done, ...rest }) => rest);
      }
      // One at a time: each write rebuilds the MoM lines server-side, so parallel writes would race.
      for (const [itemId, d] of Object.entries(drafts)) {
        if (isPendingTopicId(itemId)) continue;
        await updateAgendaItem(meetingId, itemId, d.payload);
        setDrafts(({ [itemId]: _done, ...rest }) => rest);
      }
      if (attendeesDirty) await updateMeetingMinutesDraft(meetingId, { attendees: liveAttendees });
      await onRefresh();
      setEditing(false);
      setAutoRevised(false);
      toast({ icon: 'success', title: (mode === 'revision' || autoRevised) ? 'New MoM revision saved' : 'MoM saved' });
    } catch (e) {
      // Lines already written are gone from `drafts`; the rest stay staged for another try.
      onError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  /** Drops staged edits and leaves edit mode. */
  const discardAll = () => {
    setDrafts({});
    setPendingTopics([]);
    setLiveAttendees(JSON.parse(savedAttendeesKey));
    setEditing(false);
    setAutoRevised(false);
  };

  /** Stage a topic at the bottom of the table — persisted only on Save. */
  const addTopic = (description = '') => {
    const status =
      statusOptions.find((o) => o.value === 'INFORMATION') || statusOptions[0] || null;
    setPendingTopics((rows) => [
      ...rows,
      {
        id: `pending-${uid()}`,
        description,
        itemMode: 'DISCUSSION',
        addedInMom: true,
        inMom: true,
        status: status?.value || 'INFORMATION',
        statusLabel: status?.label || 'Information',
        statusColor: status?.color || null,
        remarks: null,
        responsibleUserId: null,
        responsibleContactId: null,
        responsibleName: null,
        targetCompletionDate: null,
        taskId: null,
      },
    ]);
  };

  const removeTopic = async (itemId: string) => {
    if (isPendingTopicId(itemId)) {
      setPendingTopics((rows) => rows.filter((r) => r.id !== itemId));
      setDrafts(({ [itemId]: _gone, ...rest }) => rest);
      return;
    }
    setRowBusyId(itemId);
    try {
      await deleteAgendaItem(meetingId, itemId);
      // Its unsaved edits go with it — Save would otherwise write to a row that no longer exists.
      setDrafts(({ [itemId]: _gone, ...rest }) => rest);
      await onRefresh();
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setRowBusyId(null);
    }
  };

  const generate = async () => {
    setBusy(true);
    try {
      await createMeetingMinutesDraft(meetingId);
      await onRefresh();
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const exportPdf = async () => {
    setBusy(true);
    try {
      const res = await downloadMeetingMinutesPdf(meetingId);
      const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${minutes?.documentNo || 'minutes-of-meeting'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  if (!minutes) {
    return (
      <Stack spacing={1.5} alignItems="flex-start">
        <EmptyState
          className="w-full"
          title="No Minutes of Meeting yet"
          description="Tick agenda items on the Agenda tab and choose Convert to MoM, or start the minutes here and add the topics discussed."
        />
        {canEdit && (
          <Button type="button" size="sm" disabled={busy} onClick={generate}>
            Start minutes
          </Button>
        )}
      </Stack>
    );
  }

  return (
    <Stack
      spacing={1.5}
      // Room under the sticky save bar on phones so it does not cover the last points / add-topic row.
      sx={interactive ? { pb: { xs: 8, sm: 0 } } : undefined}
    >
      <Box sx={{ p: 2, bgcolor: C.paper, border: `1px solid ${C.line}`, borderRadius: 2.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" useFlexGap gap={1} sx={{ flexWrap: { xs: 'nowrap', sm: 'wrap' } }}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            {isPhone ? (
              <Box>
                <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: C.mute }}>Document No.</Typography>
                <Stack direction="row" alignItems="center" gap={0.75}>
                  <Typography sx={{ fontSize: 14, fontWeight: 800, color: C.ink, letterSpacing: '0.01em' }}>
                    {momDocNoDisplay(minutes.documentNo)}
                  </Typography>
                  {isFinalized && <DsBadge variant="success">Finalized</DsBadge>}
                </Stack>
              </Box>
            ) : (
              <Stack direction="row" alignItems="center" gap={1}>
                <Typography sx={{ fontSize: 13, color: C.mute }}>
                  Document No. {momDocNoDisplay(minutes.documentNo)}
                </Typography>
                {isFinalized && (
                  <Tooltip>
                    <TooltipTrigger render={<span />}>
                      <DsBadge variant="success">Finalized</DsBadge>
                    </TooltipTrigger>
                    <TooltipContent>
                      Finalized {dayjs(minutes.finalizedAt).format('DD MMM YYYY, h:mm A')}
                      {minutes.finalizedByName ? ` by ${minutes.finalizedByName}` : ''}
                    </TooltipContent>
                  </Tooltip>
                )}
              </Stack>
            )}
          </Stack>
          {/* Phones: the two actions share one row with the document number. */}
          <Stack
            direction="row"
            useFlexGap
            spacing={1}
            sx={{ flexWrap: { xs: 'nowrap', sm: 'wrap' }, flexShrink: 0 }}
          >
            {rowsEditable && (
              <Tooltip>
                {/* span: a disabled button fires no hover, so the tooltip needs a live wrapper. */}
                <TooltipTrigger render={<Box component="span" sx={{ display: { xs: 'flex', sm: 'inline' } }} />}>
                  <Button
                    type="button"
                    size="sm"
                    variant="inverted"
                                        // Assigning reads the SAVED lines — with edits pending it would assign stale ones.
                    disabled={dirty || assigning || allAssigned || !meetingOver || !readyToAssign}
                    onClick={assignTasks}
                  >
                    {allAssigned && <CheckRounded data-icon="inline-start" />}
                    {assigning
                      ? 'Assigning…'
                      : allAssigned
                        ? 'Tasks assigned'
                        : `Assign tasks${readyToAssign ? ` (${readyToAssign})` : ''}`}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {dirty
                    ? 'Save your changes first.'
                    : allAssigned
                    ? 'Tasks have already been assigned. Each person can see theirs on their task board.'
                    : !meetingOver
                      ? 'Available once the meeting has ended.'
                      : !readyToAssign
                        ? 'No line has an assignee yet. Pick an assignee on a line to assign it as a task.'
                        : 'Create a task for each line that has an assignee, on their task board.'}
                </TooltipContent>
              </Tooltip>
            )}
            {canEdit && minutes && !editing && !isFinalized && (
              <Box component="span" sx={{ display: { xs: 'flex', sm: 'inline' } }}>
                <Button type="button" size="sm" variant="inverted" disabled={dirty || finalizing} onClick={handleFinalize}>
                  <Lock data-icon="inline-start" />
                  {finalizing ? 'Finalizing…' : isPhone ? 'Finalize' : 'Finalize & Lock'}
                </Button>
              </Box>
            )}
            {canExport && (
              dirty ? (
                <Tooltip>
                  <TooltipTrigger render={<Box component="span" sx={{ display: { xs: 'flex', sm: 'inline' } }} />}>
                    <Button type="button" size="sm" disabled className="min-[600px]:whitespace-normal">
                      <Download data-icon="inline-start" />
                      {isPhone ? 'PDF' : 'Download PDF'}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Save your changes first — the PDF is built from the saved MoM.</TooltipContent>
                </Tooltip>
              ) : (
                <Box component="span" sx={{ display: { xs: 'flex', sm: 'inline' } }}>
                  <Button type="button" size="sm" disabled={busy} onClick={exportPdf} className="min-[600px]:whitespace-normal">
                    <Download data-icon="inline-start" />
                    {isPhone ? 'PDF' : 'Download PDF'}
                  </Button>
                </Box>
              )
            )}
          </Stack>
        </Stack>
      </Box>

      {/* Attendees edit on their own — the Points Edit toggle does not gate this card. */}
      <MomAttendees
        meetingId={meetingId}
        projectId={projectId}
        attendees={liveAttendees}
        editable={rowsEditable && !saving}
        teamIds={teamIds}
        onError={onError}
        onChange={setLiveAttendees}
        deferSave
      />

      {(() => {
        const momColumns: ColumnDef<any, any>[] = [
          {
            id: 'serial',
            accessorFn: (r) => r.serialNo ?? 0,
            header: '#',
            size: 44,
            cell: ({ row }) => (
              <span className="text-muted-foreground tabular-nums">{row.index + 1}</span>
            ),
          },
          {
            accessorKey: 'description',
            header: 'Tasks',
            size: 220,
            minSize: 180,
            cell: ({ row }) => (
              <div className={editing ? undefined : 'font-semibold'}>{lineFields(row.original).title}</div>
            ),
          },
          {
            accessorKey: 'remarks',
            header: 'Description',
            size: 280,
            minSize: 200,
            cell: ({ row }) => lineFields(row.original).note,
          },
          {
            id: 'assignee',
            accessorFn: (r) => r.responsibleName || '',
            header: 'Assignee',
            size: 200,
            minSize: 180,
            cell: ({ row }) => lineFields(row.original).assignee,
          },
          {
            id: 'due',
            accessorFn: (r) => r.targetCompletionDate || '',
            header: 'Due date',
            // The date field + calendar button need ~165px; narrower and it spills over Assignee.
            size: 175,
            minSize: 165,
            cell: ({ row }) => lineFields(row.original).due,
          },
          {
            id: 'status',
            accessorFn: (r) => r.statusLabel || r.status || '',
            header: 'Status',
            size: 170,
            minSize: 150,
            cell: ({ row }) => lineFields(row.original).status,
          },
          ...(interactive
            ? [
                {
                  id: 'remove',
                  header: '',
                  size: 48,
                  enableSorting: false,
                  enableHiding: false,
                  cell: ({ row }: { row: { original: any } }) => lineFields(row.original).remove,
                } as ColumnDef<any, any>,
              ]
            : []),
        ];
        // Leaving edit mode lives in the save bar (Save / Discard / Close), so only Edit sits here.
        const pointsEditControl = rowsEditable && !editing ? (
          <Button type="button" onClick={() => {
            if (isFinalized) setAutoRevised(true);
            setEditing(true);
          }}>
            <Pencil data-icon="inline-start" />
            {isFinalized ? 'Edit (new revision)' : 'Edit minutes'}
          </Button>
        ) : null;
        return (
          <Box
            sx={{
              bgcolor: C.paper,
              border: `1px solid ${C.line}`,
              borderRadius: 2.5,
              overflow: 'hidden',
            }}
          >
            <Typography sx={{ px: 1.5, pt: 1.25, pb: 0.5, fontWeight: 800, fontSize: 14, color: C.ink }}>
              Points discussed
            </Typography>
            <Box sx={{ px: { xs: 1, sm: 1.25 }, pb: { xs: 1, sm: 1.25 } }}>
              <DataTable
                caption="Points discussed"
                columns={momColumns}
                data={momItems}
                getRowId={(r) => String(r.id)}
                searchPlaceholder="Search agenda items…"
                initialPageSize={25}
                minWidth={720}
                stateKey="meetings.mom.points"
                resizableColumns
                tools={false}
                cellAlign="top"
                toolbar={pointsEditControl}
                rowTone={(r) => {
                  const draft = drafts[r.id];
                  const item = draft ? { ...r, ...draft.display } : r;
                  return (
                    item.statusColor ||
                    statusOptions.find((o) => o.value === item.status)?.color ||
                    undefined
                  );
                }}
                empty={
                  <EmptyState
                    size="sm"
                    title="Nothing in these minutes yet"
                    description={`Convert items from the Agenda tab${interactive ? ', or add a topic discussed below.' : rowsEditable ? '. Click Edit to add a topic.' : '.'}`}
                  />
                }
                renderCard={(item) => {
                  const f = lineFields(item);
                  const draft = drafts[item.id];
                  const live = draft ? { ...item, ...draft.display } : item;
                  const tone =
                    live.statusColor ||
                    statusOptions.find((o) => o.value === live.status)?.color;
                  return (
                    <div
                      className={
                        tone
                          ? 'flex flex-col gap-3 rounded-xl py-3 pr-3 pl-4 shadow-[inset_3px_0_0_var(--tone)] [--row-bg:color-mix(in_oklch,var(--tone)_7%,transparent)] bg-(--row-bg)'
                          : 'flex flex-col gap-3 p-3'
                      }
                      style={tone ? ({ '--tone': tone } as CSSProperties) : undefined}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 break-words font-semibold leading-snug">{f.title}</div>
                        {f.remove}
                      </div>
                      <div className="grid gap-3 text-sm leading-relaxed">
                        <div>
                          <div className="text-muted-foreground text-xs font-semibold">Description</div>
                          {f.note}
                        </div>
                        <div>
                          <div className="text-muted-foreground text-xs font-semibold">Assignee</div>
                          {f.assignee}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="text-muted-foreground text-xs font-semibold">Due date</div>
                            {f.due}
                          </div>
                          <div>
                            <div className="text-muted-foreground text-xs font-semibold">Status</div>
                            {f.status}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
            </Box>
            {interactive && (
              <div className="border-t border-border p-3">
                <Button
                  type="button"
                  variant="tinted"
                  size="lg"
                  disabled={saving}
                  onClick={() => addTopic()}
                  className="w-full border-dashed font-semibold"
                >
                  <Plus data-icon="inline-start" />
                  Add Minutes Of Meeting
                </Button>
              </div>
            )}
          </Box>
        );
      })()}

      {/* Save bar for points edits and/or attendee changes waiting to be written. */}
      {rowsEditable && (interactive || dirty) && (
        // Sits above the phone's floating bottom nav; a compact centred pill instead of a full-width slab.
        <div
          role="region"
          aria-label="Minutes editing"
          className={cn(
            'sticky bottom-app-sticky z-20 mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border bg-background px-4 py-2.5',
            dirty ? 'border-primary/30 shadow-lg' : 'border-border shadow-sm',
          )}
        >
          <p aria-live="polite" className={cn('min-w-0 flex-1 text-sm font-medium leading-tight', dirty ? 'text-foreground' : 'text-muted-foreground')}>
            {dirty ? `${dirtyCount} unsaved change${dirtyCount === 1 ? '' : 's'}` : 'Editing minutes, no changes yet'}
          </p>
          {dirty ? (
            <>
              <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={discardAll}>
                Discard
              </Button>
              <Button type="button" size="sm" loading={saving} onClick={() => void saveAll()}>
                <Check data-icon="inline-start" />
                {saving ? 'Saving…' : 'Save changes'}
              </Button>
            </>
          ) : (
            <Button type="button" size="sm" variant="destructive" onClick={() => setEditing(false)}>
              <X data-icon="inline-start" />
              Close editing
            </Button>
          )}
        </div>
      )}
    </Stack>
  );
}

/**
 * What an agenda item (or a MoM topic) can be: the project's deliverable tasks, or every
 * preset task when the meeting has no project / the project has no deliverables yet.
 */
function useAgendaTaskOptions(projectId: string | null) {
  const presetsQuery = usePresetTasks('PROJECT');
  const deliverables = useProjectDeliverables(projectId);
  const { deliverableTaskIds } = deliverables;
  const options = useMemo(() => {
    const presets = (presetsQuery.data?.presetTaskStatuses ?? []) as PresetTask[];
    if (!projectId || deliverableTaskIds.length === 0) return buildTaskPathOptions(presets);
    const only = new Set<string>();
    deliverableTaskIds.forEach((id) => getPresetSubtreeIds(presets, id).forEach((n) => only.add(n)));
    return buildTaskPathOptions(presets, only);
  }, [presetsQuery.data, projectId, deliverableTaskIds]);
  return { options, loading: presetsQuery.isLoading || (!!projectId && deliverables.isFetching) };
}

function AgendaPanel({
  meetingId,
  meeting,
  items,
  canEdit,
  permsLoaded,
  onRefresh,
  onConverted,
  onError,
  openAddSignal = 0,
}: {
  meetingId: string;
  meeting: any;
  items: any[];
  canEdit: boolean;
  permsLoaded: boolean;
  onRefresh: () => Promise<void>;
  onConverted: () => void;
  onError: (m: string) => void;
  /** Bumped by the tracker's "Add agenda": opens the add dialog. */
  openAddSignal?: number;
}) {
  const [agendaSearch, setAgendaSearch] = useState('');
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [selectedAgenda, setSelectedAgenda] = useState<AgendaRow[]>([]);
  useEffect(() => {
    if (!openAddSignal || !canEdit) return;
    setSelectedAgenda([blankAgendaRow()]);
    setOpen(true);
  }, [openAddSignal, canEdit]);

  // Ticks start from what is already in the MoM, so converting again never drops items silently.
  const savedKey = items.filter((it: any) => it.inMom).map((it: any) => it.id).join('|');
  const [checked, setChecked] = useState<Set<string>>(
    () => new Set(savedKey ? savedKey.split('|') : []),
  );
  useEffect(() => {
    setChecked(new Set(savedKey ? savedKey.split('|') : []));
  }, [savedKey]);

  const visibleItems = useMemo(() => {
    if (!agendaSearch.trim()) return items;
    return items.filter((it: any) => matchesQuery(String(it.description || ''), agendaSearch));
  }, [items, agendaSearch]);

  const visibleChecked = visibleItems.filter((it: any) => checked.has(it.id)).length;
  const allVisibleChecked = visibleItems.length > 0 && visibleChecked === visibleItems.length;

  const toggleAll = () => {
    setChecked((prev) => {
      const next = new Set(prev);
      visibleItems.forEach((it: any) => (allVisibleChecked ? next.delete(it.id) : next.add(it.id)));
      return next;
    });
  };

  const toggleOne = (id: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const projectId = meeting?.projectId || null;
  const { options: agendaOptions, loading: agendaOptionsLoading } = useAgendaTaskOptions(projectId);

  // Topics already on this meeting aren't offered again.
  const agendaPickerOptions = useMemo(() => {
    const onMeeting = new Set(items.map((i) => String(i.description || '')));
    return agendaOptions.filter((o) => !onMeeting.has(o.name));
  }, [agendaOptions, items]);

  const payloads = agendaRowsPayload(selectedAgenda);

  const submit = async () => {
    if (!payloads.length) return;
    setSaving(true);
    try {
      if (payloads.length === 1) {
        await createAgendaItem(meetingId, payloads[0]);
      } else {
        await createAgendaItemsBulk(meetingId, payloads);
      }
      setOpen(false);
      setSelectedAgenda([]);
      await onRefresh();
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const convert = async () => {
    setConverting(true);
    try {
      await convertAgendaToMom(
        meetingId,
        items.filter((it: any) => checked.has(it.id)).map((it: any) => it.id),
      );
      await onRefresh();
      onConverted();
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setConverting(false);
    }
  };

  const onDelete = async (id: string) => {
    try {
      await deleteAgendaItem(meetingId, id);
      await onRefresh();
    } catch (e) {
      onError(errMsg(e));
    }
  };

  return (
    <Stack spacing={1.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
      >
        <TextField
          size="small"
          fullWidth
          placeholder="Search agenda…"
          value={agendaSearch}
          onChange={(e) => setAgendaSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded sx={{ fontSize: 18, color: C.mute }} />
              </InputAdornment>
            ),
          }}
          sx={{ maxWidth: { sm: 320 }, bgcolor: C.paper, borderRadius: 2 }}
        />
        {canEdit ? (
          // Phones: one row — the count on the left, both actions on the right.
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            useFlexGap
            sx={{ width: { xs: '100%', sm: 'auto' }, flexWrap: { xs: 'nowrap', sm: 'wrap' } }}
          >
            {items.length > 0 && (
              <>
                <Typography sx={{ fontSize: 12.5, color: C.mute, whiteSpace: 'nowrap', mr: { xs: 'auto', sm: 0 } }}>
                  {checked.size} of {items.length} selected
                </Typography>
                <Button type="button" size="sm" variant="inverted" loading={converting} onClick={convert} className="min-[600px]:whitespace-normal">
                  {converting ? 'Converting…' : 'Convert to MoM'}
                </Button>
              </>
            )}
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSelectedAgenda([blankAgendaRow()]);
                setOpen(true);
              }}
              aria-label="Add agenda items"
              className={items.length ? 'min-[600px]:whitespace-normal' : 'ml-auto min-[600px]:ml-0 min-[600px]:whitespace-normal'}
            >
              {isPhone ? '+ Add' : '+ Add agenda items'}
            </Button>
          </Stack>
        ) : permsLoaded ? (
          <Typography sx={{ fontSize: 12, color: C.mute, maxWidth: 280, textAlign: { sm: 'right' } }}>
            Only the organizer or a project manager can add agenda items.
          </Typography>
        ) : null}
      </Stack>

      <Box
        sx={{
          bgcolor: C.paper,
          border: `1px solid ${C.line}`,
          borderRadius: 2.5,
          overflow: 'hidden',
        }}
      >
        {items.length === 0 ? (
          <EmptyState
            className="m-3"
            title="No structured agenda items yet"
            description={canEdit
              ? 'Use “+ Add agenda items” to get started.'
              : 'Only the organizer or a project manager can add them.'}
          />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            className="m-3"
            title={`No agenda items match “${agendaSearch.trim()}”`}
            description="Try a different search term."
          />
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Box component="table" sx={agendaTableSx}>
              <Box component="thead">
                <Box component="tr">
                  {canEdit && (
                    <Box component="th" sx={{ width: 44 }}>
                      <WtCheckbox
                        size="sm"
                        checked={allVisibleChecked}
                        indeterminate={visibleChecked > 0 && !allVisibleChecked}
                        onChange={toggleAll}
                        inputProps={{ 'aria-label': 'Select all agenda items' }}
                      />
                    </Box>
                  )}
                  <Box component="th" sx={{ width: 36 }}>#</Box>
                  <Box component="th" sx={{ width: '30%' }}>Agenda item</Box>
                  <Box component="th">Description</Box>
                  {canEdit && <Box component="th" sx={{ width: 44 }} />}
                </Box>
              </Box>
              <Box component="tbody">
                {visibleItems.map((item: any, idx: number) => (
                  <Box
                    component="tr"
                    key={item.id}
                    sx={{ bgcolor: canEdit && checked.has(item.id) ? C.blueSoft : undefined }}
                  >
                    {canEdit && (
                      <Box component="td">
                        <WtCheckbox
                          size="sm"
                          checked={checked.has(item.id)}
                          onChange={() => toggleOne(item.id)}
                          inputProps={{ 'aria-label': `Select ${item.description}` }}
                        />
                      </Box>
                    )}
                    <Box component="td" sx={{ color: C.mute }}>
                      {idx + 1}
                    </Box>
                    <Box component="td" sx={{ fontWeight: 600 }}>
                      <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                        <span>{item.description}</span>
                        {item.inMom && (
                          <DsBadge variant="success">In MoM</DsBadge>
                        )}
                      </Stack>
                    </Box>
                    <Box component="td" sx={{ whiteSpace: 'pre-wrap', color: item.remarks ? C.ink : C.mute }}>
                      {item.remarks || '—'}
                    </Box>
                    {canEdit && (
                      <Box component="td" sx={{ textAlign: 'center' }}>
                        <ActionIconButton
                          iconName="trash"
                          tone="danger"
                          size="sm"
                          title="Remove agenda item"
                          onClick={() => onDelete(item.id)}
                        />
                      </Box>
                    )}
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        )}
      </Box>

      <Dialog open={open} onClose={() => !saving && setOpen(false)} fullWidth maxWidth="md" fullScreen={isPhone}>
        <DialogTitle>Add agenda items</DialogTitle>
        <DialogContent>
          <div className="mt-2">
            <AgendaRowsEditor
              rows={selectedAgenda}
              onChange={setSelectedAgenda}
              options={agendaPickerOptions}
              loading={agendaOptionsLoading}
              disabled={saving}
            />
          </div>
        </DialogContent>
        <DialogActions sx={{ gap: 1.5, px: 2, py: 1.5 }}>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-11 flex-1 sm:flex-none"
            disabled={saving}
            onClick={() => {
              if (saving) return;
              setOpen(false);
              setSelectedAgenda([]);
            }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="lg"
            className="h-11 flex-[2] sm:flex-none"
            disabled={payloads.length === 0}
            loading={saving}
            onClick={submit}
          >
            {saving
              ? 'Saving…'
              : payloads.length > 1
                ? `Add ${payloads.length}`
                : 'Add'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
