import { apiErrorMessage } from '@utils/apiError';
import { withDeleteSection } from '@app/modules/common/components/ui/DeleteSection';
import { useEffect, useMemo, useState } from 'react';
import { ListOrdered, Plus, Trash2, Wrench } from 'lucide-react';
import { usePermission } from '@hooks/usePermission';
import {
  Alert,
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { WtSwitch, confirmDialog } from '@app/modules/common/components/ui';
import PerOrgPrefixSettings from '@app/modules/common/components/PerOrgPrefixSettings';
import { Button } from '@/ds/ui/button';
import { Skeleton } from '@/ds/ui/skeleton';
import {
  ConfigSectionCard,
  ConfigColorChip,
  ConfigChipGrid,
} from '@app/modules/configuration';
import {
  createCompanyAgendaStatus,
  createCompanyMeetingPurpose,
  createCompanySiteService,
  deleteCompanyAgendaStatus,
  resetCompanyAgendaStatus,
  deleteCompanyMeetingPurpose,
  deleteCompanySiteService,
  resetCompanyMeetingPurpose,
  getCompanyAgendaStatuses,
  getCompanyMeetingPurposes,
  getCompanySiteServices,
  updateCompanyAgendaStatus,
  updateCompanyMeetingPurpose,
  updateCompanySiteService,
} from '@services/meetingAgendaMom';
import { MeetingsAppearancePanel } from '../../calendar/views/CalendarConfigure';

const CHIP_COLORS = [
  '#F59E0B',
  '#8B5CF6',
  '#EF4444',
  '#14B8A6',
  '#3B82F6',
  '#EC4899',
  '#10B981',
  '#6366F1',
];

type EditTarget =
  | { kind: 'status'; id: string; name: string; color: string; isActive: boolean; builtin?: boolean }
  | { kind: PurposeCard; id: string; name: string; isActive: boolean; requiresOther?: boolean; builtin?: boolean }
  | { kind: 'service'; id: string; name: string; isActive: boolean }
  | null;

/** Also the nouns the dialogs use: "New site visit purpose". */
type PurposeCard = 'meeting purpose' | 'site visit purpose';
type CreateKind = 'status' | PurposeCard | 'service';

/** Agenda writes fall back to these codes, so they rename / reset but never delete or switch off. */
const BUILTIN_STATUS_CODES = ['OPEN', 'CLOSED', 'INFORMATION'];
const isBuiltinStatus = (code?: string) => !!code && BUILTIN_STATUS_CODES.includes(code);
/** "Other (please specify)": the free-text box and the title → purpose fill depend on it. */
const BUILTIN_PURPOSE_CODES = ['OTHER', 'SV_OTHER'];
const isBuiltinPurpose = (code?: string) => !!code && BUILTIN_PURPOSE_CODES.includes(code);

function byNameAz<T extends { name: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/**
 * Meetings → Configure: calendar appearance, agenda statuses, meeting and site visit purposes, site visit services.
 */
function MeetingsConfigureTab() {
  const [statuses, setStatuses] = useState<any[]>([]);
  const [purposes, setPurposes] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<EditTarget>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#64748B');
  const [editActive, setEditActive] = useState(true);
  const [createKind, setCreateKind] = useState<CreateKind | null>(null);
  const [createName, setCreateName] = useState('');
  const [createColor, setCreateColor] = useState('#3B82F6');
  // Statuses, purposes and services are company configuration: the server lets only an organization admin
  // change them. A purpose create stays open to everyone (the meeting form adds one inline).
  const canManage = usePermission('settings.manage.all');

  const sortedStatuses = useMemo(() => byNameAz(statuses), [statuses]);
  const purposeLists = useMemo(() => {
    const sorted = byNameAz(purposes);
    return [
      {
        kind: 'meeting purpose' as const,
        title: 'Meeting purposes',
        description: 'Offered when creating a meeting, and on its detail. “Other” lets people write their own.',
        iconColor: 'teal' as const,
        purposes: sorted.filter((p) => p.kind !== 'SITE_VISIT'),
      },
      {
        kind: 'site visit purpose' as const,
        title: 'Site visit purposes',
        description: 'Offered when creating a site visit, on its detail and its report. “Other” lets people write their own.',
        iconColor: 'blue' as const,
        purposes: sorted.filter((p) => p.kind === 'SITE_VISIT'),
      },
    ];
  }, [purposes]);
  const sortedServices = useMemo(() => byNameAz(services), [services]);

  const load = async () => {
    const [sts, purps, svcs] = await Promise.all([
      getCompanyAgendaStatuses(),
      getCompanyMeetingPurposes(),
      getCompanySiteServices(),
    ]);
    setStatuses(sts.statuses || []);
    setPurposes(purps.purposes || []);
    setServices(svcs.services || []);
  };

  useEffect(() => {
    (async () => {
      try {
        await load();
      } catch (e: any) {
        setError(apiErrorMessage(e, 'Could not load configuration'));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const openEdit = (target: NonNullable<EditTarget>) => {
    setEdit(target);
    setEditName(target.name);
    setEditActive(!!target.isActive);
    setEditColor(target.kind === 'status' ? target.color || '#64748B' : '#64748B');
  };

  const saveEdit = async () => {
    if (!edit || !editName.trim()) return;
    setBusy(true);
    try {
      if (edit.kind === 'status') {
        await updateCompanyAgendaStatus(edit.id, {
          name: editName.trim(),
          color: editColor.trim() || '#64748B',
          isActive: editActive,
        });
      } else {
        const update = edit.kind === 'service' ? updateCompanySiteService : updateCompanyMeetingPurpose;
        await update(edit.id, { name: editName.trim(), isActive: editActive });
      }
      setEdit(null);
      await load();
    } catch (e: any) {
      setError(apiErrorMessage(e, 'Could not save'));
    } finally {
      setBusy(false);
    }
  };

  const createItem = async () => {
    if (!createKind || !createName.trim()) return;
    setBusy(true);
    try {
      if (createKind === 'status') {
        await createCompanyAgendaStatus({
          name: createName.trim(),
          color: createColor.trim() || CHIP_COLORS[statuses.length % CHIP_COLORS.length],
        });
      } else if (createKind === 'service') {
        await createCompanySiteService({ name: createName.trim() });
      } else {
        await createCompanyMeetingPurpose({
          name: createName.trim(),
          kind: createKind === 'site visit purpose' ? 'SITE_VISIT' : 'MEETING',
        });
      }
      setCreateKind(null);
      setCreateName('');
      await load();
    } catch (e: any) {
      setError(apiErrorMessage(e, 'Could not create'));
    } finally {
      setBusy(false);
    }
  };

  const removeItem = async (title: string, text: string, remove: () => Promise<unknown>, failure: string) => {
    if (!await confirmDialog({ title, text, confirmText: 'Delete', danger: true })) return;
    setBusy(true);
    try {
      await remove();
      await load();
    } catch (e: any) {
      setError(apiErrorMessage(e, failure));
    } finally {
      setBusy(false);
    }
  };

  const removeStatus = (status: any) => removeItem(
    `Delete status “${status.name}”?`,
    'Existing agenda rows keep the old code until changed.',
    () => deleteCompanyAgendaStatus(status.id),
    'Could not delete status',
  );

  const resetItem = async (name: string, text: string, reset: () => Promise<unknown>) => {
    if (!await confirmDialog({ title: `Restore “${name}”?`, text, confirmText: 'Restore' })) return;
    setBusy(true);
    try {
      await reset();
      await load();
    } catch (e: any) {
      setError(apiErrorMessage(e, 'Could not restore the default'));
    } finally {
      setBusy(false);
    }
  };

  const resetStatus = (status: any) => resetItem(
    status.name,
    'Its default name and colour come back. The status stays — agenda items depend on it.',
    () => resetCompanyAgendaStatus(status.id),
  );

  const resetPurpose = (purpose: any) => resetItem(
    purpose.name,
    'Its default name comes back. The purpose stays — meetings depend on it.',
    () => resetCompanyMeetingPurpose(purpose.id),
  );

  const removePurpose = (purpose: any) => removeItem(
    `Delete purpose “${purpose.name}”?`,
    'This cannot be undone.',
    () => deleteCompanyMeetingPurpose(purpose.id),
    'Could not delete purpose',
  );

  const removeService = (service: any) => removeItem(
    `Delete service “${service.name}”?`,
    'Saved site visit reports keep it; new ones no longer list it.',
    () => deleteCompanySiteService(service.id),
    'Could not delete service',
  );

  // The kinds are the nouns: "New service", "Edit purpose"…
  const createTitle = `New ${createKind ?? ''}`;

  const editTitle = `Edit ${edit?.kind ?? ''}`;

  return (
    <Box className="px-lg-0 px-2 pt-4" sx={{ pb: 4, maxWidth: 1100 }}>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Typography variant="subtitle1" fontWeight={600} gutterBottom>
        Meetings on the calendar
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Visibility, half-day colours, status colours and related calendar appearance for meetings.
      </Typography>
      <Box sx={{ mb: 3 }}>
        <MeetingsAppearancePanel />
      </Box>

      {loading ? (
        <Stack spacing={2.5}>
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </Stack>
      ) : (
        <Stack spacing={2.5}>
          {!canManage && (
            <Typography variant="body2" color="text.secondary">
              Only an organization admin can change agenda statuses and site visit services, or edit and remove purposes. You can still add a purpose.
            </Typography>
          )}
          <ConfigSectionCard
            title="Agenda statuses"
            description="Labels and colours for agenda item status chips (Open, Closed, Information, or your own)."
            icon="bi-flag"
            iconColor="amber"
            primaryAction={canManage ? {
              label: 'New status',
              icon: 'bi-plus-lg',
              onClick: () => {
                setCreateName('');
                setCreateColor(CHIP_COLORS[statuses.length % CHIP_COLORS.length]);
                setCreateKind('status');
              },
              variant: 'primary',
              disabled: busy,
            } : undefined}
          >
            {sortedStatuses.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                No statuses yet — defaults appear when you open this screen.
              </Typography>
            ) : (
              <ConfigChipGrid>
                {sortedStatuses.map((status) => (
                  <ConfigColorChip
                    key={status.id}
                    name={status.name}
                    color={status.color || '#64748B'}
                    caption={status.code}
                    badge={status.isActive ? undefined : 'Inactive'}
                    disabled={busy}
                    onEdit={canManage ? () =>
                      openEdit({
                        kind: 'status',
                        id: status.id,
                        name: status.name,
                        color: status.color || '#64748B',
                        isActive: !!status.isActive,
                        builtin: isBuiltinStatus(status.code),
                      }) : undefined
                    }
                    action={!canManage ? undefined : isBuiltinStatus(status.code)
                      ? {
                        icon: 'bi-arrow-counterclockwise',
                        title: `Built in — restore ${status.name} to its default name and colour`,
                        tone: 'revert',
                        onClick: () => resetStatus(status),
                      }
                      : {
                        icon: 'bi-trash',
                        title: `Delete ${status.name}`,
                        danger: true,
                        onClick: () => removeStatus(status),
                      }}
                  />
                ))}
              </ConfigChipGrid>
            )}
          </ConfigSectionCard>

          {purposeLists.map((list) => (
            <ConfigSectionCard
              key={list.kind}
              title={list.title}
              description={list.description}
              icon="bi-bullseye"
              iconColor={list.iconColor}
              primaryAction={{
                label: 'New purpose',
                icon: 'bi-plus-lg',
                onClick: () => {
                  setCreateName('');
                  setCreateKind(list.kind);
                },
                variant: 'primary',
                disabled: busy,
              }}
            >
              {list.purposes.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                  No purposes yet — add the first one.
                </Typography>
              ) : (
                <ConfigChipGrid>
                  {list.purposes.map((purpose, i) => (
                    <ConfigColorChip
                      key={purpose.id}
                      name={purpose.name}
                      color={CHIP_COLORS[(i + 3) % CHIP_COLORS.length]}
                      caption={purpose.requiresOther ? 'Needs details' : undefined}
                      badge={purpose.isActive ? undefined : 'Inactive'}
                      disabled={busy}
                      onEdit={canManage ? () =>
                        openEdit({
                          kind: list.kind,
                          id: purpose.id,
                          name: purpose.name,
                          isActive: !!purpose.isActive,
                          requiresOther: !!purpose.requiresOther,
                          builtin: isBuiltinPurpose(purpose.code),
                        }) : undefined
                      }
                      action={!canManage ? undefined : isBuiltinPurpose(purpose.code)
                        ? {
                          icon: 'bi-arrow-counterclockwise',
                          title: `Built in — restore ${purpose.name} to its default name`,
                          tone: 'revert',
                          onClick: () => resetPurpose(purpose),
                        }
                        : {
                          icon: 'bi-trash',
                          title: `Delete ${purpose.name}`,
                          danger: true,
                          onClick: () => removePurpose(purpose),
                        }}
                    />
                  ))}
                </ConfigChipGrid>
              )}
            </ConfigSectionCard>
          ))}

          <ConfigSectionCard
            title="Site visit services"
            description="The services a site visit report covers: each gets its observations and a row in the services table."
            icon={Wrench}
            iconColor="blue"
            primaryAction={canManage ? {
              label: 'New service',
              icon: Plus,
              onClick: () => {
                setCreateName('');
                setCreateKind('service');
              },
              variant: 'primary',
              disabled: busy,
            } : undefined}
          >
            {sortedServices.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                No services yet — add the ones your site visits cover.
              </Typography>
            ) : (
              <ConfigChipGrid>
                {sortedServices.map((service, i) => (
                  <ConfigColorChip
                    key={service.id}
                    name={service.name}
                    color={CHIP_COLORS[(i + 5) % CHIP_COLORS.length]}
                    badge={service.isActive ? undefined : 'Inactive'}
                    disabled={busy}
                    onEdit={canManage ? () =>
                      openEdit({ kind: 'service', id: service.id, name: service.name, isActive: !!service.isActive }) : undefined
                    }
                    action={canManage ? {
                      icon: Trash2,
                      title: `Delete ${service.name}`,
                      danger: true,
                      onClick: () => removeService(service),
                    } : undefined}
                  />
                ))}
              </ConfigChipGrid>
            )}
          </ConfigSectionCard>

          {canManage && (
            <ConfigSectionCard
              title="Site visit report numbering"
              description="The prefix each organization's site visit reports carry. The year and the running number are added automatically — WT/SVR/26-27/0001 — and the count restarts at 1 each April."
              icon={ListOrdered}
              iconColor="blue"
            >
              <PerOrgPrefixSettings typeLabel="Site Visit Report" typeValue="SITE_VISIT_REPORT" />
            </ConfigSectionCard>
          )}
        </Stack>
      )}

      <Dialog open={!!createKind} onClose={() => !busy && setCreateKind(null)} fullWidth maxWidth="xs">
        <DialogTitle>{createTitle}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Name"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void createItem();
              }}
            />
            {createKind === 'status' && (
              <Stack direction="row" alignItems="center" spacing={1.5}>
                <Box
                  component="input"
                  type="color"
                  value={createColor}
                  onChange={(e: any) => setCreateColor(e.target.value)}
                  sx={{ width: 40, height: 36, border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 0.25, bgcolor: 'background.paper' }}
                />
                <TextField
                  size="small"
                  label="Colour"
                  value={createColor}
                  onChange={(e) => setCreateColor(e.target.value)}
                  fullWidth
                />
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="outline" type="button" disabled={busy} onClick={() => setCreateKind(null)}>
            Cancel
          </Button>
          <Button size="sm" type="button" loading={busy} disabled={!createName.trim()} onClick={createItem}>
            Add
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!edit} onClose={() => !busy && setEdit(null)} fullWidth maxWidth="xs">
        <DialogTitle>{editTitle}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
            {edit?.kind === 'status' && (
              <Stack direction="row" alignItems="center" spacing={1.5}>
                <Box
                  component="input"
                  type="color"
                  value={editColor}
                  onChange={(e: any) => setEditColor(e.target.value)}
                  sx={{ width: 40, height: 36, border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 0.25, bgcolor: 'background.paper' }}
                />
                <TextField
                  size="small"
                  label="Colour"
                  value={editColor}
                  onChange={(e) => setEditColor(e.target.value)}
                  fullWidth
                />
              </Stack>
            )}
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="body2" color="text.secondary">
                Active
              </Typography>
              <WtSwitch
                checked={editActive}
                disabled={busy || (!!edit && 'builtin' in edit && !!edit.builtin)}
                onChange={() => setEditActive((v) => !v)}
                size="sm"
              />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="outline" type="button" disabled={busy} onClick={() => setEdit(null)}>
            Cancel
          </Button>
          <Button size="sm" type="button" loading={busy} disabled={!editName.trim()} onClick={saveEdit}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default withDeleteSection('meetings', MeetingsConfigureTab);
