import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '@utils/socketClient';
import eventBus from '@utils/EventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { store, type RootState } from '@redux/store';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { setCustomColors, type ICustomColorCode } from '@redux/slices/customColors';
import { saveCurrentCompanyInfo } from '@redux/slices/company';
import { saveCurrentEmployee } from '@redux/slices/employee';
import { invalidateRequestCache } from '@services/_requestCache';
import { configSyncPlan } from '@utils/configSync';

/**
 * Mounted once at the App root when authenticated.
 * Bridges backend socket events → eventBus so every subscribed
 * component refetches without a hard refresh.
 *
 * ─── TWO IDs, TWO ROOMS ──────────────────────────────────────────────────────
 * The parameter was historically the logged-in USER id, but every targeted emit on the server
 * addresses the room by EMPLOYEE id — `notificationRepo.createNotification`, the email worker's
 * `triggeredBy`, and `SocketGateway.toEmployee` all do. Those are different uuids on different
 * tables, so a client that joined only the user room received none of them: the notification row
 * was written correctly and simply never arrived until the next refetch, which is exactly what
 * "I got no notification" looks like from the outside.
 *
 * Both are joined now. Joining a room nobody emits to costs nothing; missing the one that
 * carries every personal notification costs the whole feature.
 */
export function useRealtimeSync(
  userId: string | null | undefined,
  employeeId?: string | null,
) {
  const queryClient = useQueryClient();
  // Access decides what every screen shows (sidebar, tabs, buttons, money columns), and `can()`
  // reads it from the store without subscribing. Subscribing here, at the root, redraws the app
  // when it changes — what a reload used to do.
  useSelector((state: RootState) => (state as any).authz);

  // Billing lists carry lead fields (project name, organization, PO status, client) and are cached
  // for 5 minutes, so a lead save must drop them or Billing / Invoices read stale until a reload.
  // Local saves and socket syncs both emit these events, so one subscription covers both.
  useEffect(() => {
    const refreshBilling = () =>
      ['billing-tracker', 'proforma-tracker', 'invoice-tracker', 'billing-dashboard', 'project-billing', 'billing-document']
        .forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
    eventBus.on(EVENT_KEYS.leadUpdated, refreshBilling);
    eventBus.on(EVENT_KEYS.projectUpdated, refreshBilling);
    return () => {
      eventBus.off(EVENT_KEYS.leadUpdated, refreshBilling);
      eventBus.off(EVENT_KEYS.projectUpdated, refreshBilling);
    };
  }, [queryClient]);

  useEffect(() => {
    const rooms = [userId, employeeId].filter(Boolean) as string[];
    if (!rooms.length) return;

    const socket = getSocket();

    const join = () => rooms.forEach((room) => socket.emit('joinRoom', room));
    const onConnect = () => join();

    // If already connected, join immediately — `connect` has already fired and will not fire
    // again for this socket.
    if (socket.connected) join();

    // lead ↔ project data synced (field update propagated)
    // Emit both leadUpdated AND projectUpdated so both tables refresh.
    // sourceType tells us which side was the initiator; targetType/targetId is the other side.
    const onLeadProjectSynced = (payload: {
      sourceType?: string;
      sourceId?: string;
      targetType?: string;
      targetId?: string;
    }) => {
      const leadId    = payload.sourceType === 'lead'    ? payload.sourceId : payload.targetId;
      const projectId = payload.sourceType === 'project' ? payload.sourceId : payload.targetId;
      if (leadId)    eventBus.emit(EVENT_KEYS.leadUpdated,    { id: leadId });
      if (projectId) eventBus.emit(EVENT_KEYS.projectUpdated, { id: projectId });
    };

    // lead status → Received: project was auto-created and linked
    const onProjectLinked = (payload: { leadId?: string; projectId?: string }) => {
      if (payload.leadId)    eventBus.emit(EVENT_KEYS.leadUpdated,   { id: payload.leadId });
      if (payload.projectId) eventBus.emit(EVENT_KEYS.projectCreated, { id: payload.projectId });
    };

    // lead status changed away from Received: project deleted
    const onProjectUnlinkedDeleted = (payload: { leadId?: string; projectId?: string }) => {
      if (payload.leadId)    eventBus.emit(EVENT_KEYS.leadUpdated,   { id: payload.leadId });
      if (payload.projectId) eventBus.emit(EVENT_KEYS.projectDeleted, { id: payload.projectId });
    };

    // biometric device sync-status / CRUD change (broadcast). Carries the affected
    // branch ids so an open Devices modal refetches only when relevant.
    const onBiometricDeviceUpdated = (payload: { branchIds?: string[] }) => {
      eventBus.emit(EVENT_KEYS.biometricDeviceUpdated, { branchIds: payload?.branchIds });
    };

    // reimbursement mutations (create / update / delete / approve / payment)
    const onReimbursementChanged = (payload: { action: string; employeeId?: string }) => {
      eventBus.emit(EVENT_KEYS.reimbursementChanged, payload);
      // Also wake up table views that listen to the legacy event key
      eventBus.emit(EVENT_KEYS.reimbursementRecords, { records: [] });
    };

    // attendance changed (biometric push/pull, manual admin edit, or self check-in/out).
    // Live "today" boards subscribe via useAttendanceRealtime and debounce-refetch.
    const onAttendanceUpdated = (payload: { date?: string; employeeId?: string; branchIds?: string[]; source?: string }) => {
      eventBus.emit(EVENT_KEYS.attendanceUpdated, payload || {});
    };

    // leave mutations (apply/edit/delete/per-segment) + approval decisions/cancellations. The
    // Balance board (BalanceProgress) subscribes to the eventBus leaveRequestUpdated key but NOT to
    // sockets directly, so without this bridge the balance card stayed stale after an approver acted
    // while the leave list beside it updated live. One bridge covers it.
    const onLeaveChanged = () => {
      eventBus.emit(EVENT_KEYS.leaveRequestUpdated, { leaveId: '' });
    };

    const onApprovalChanged = (payload?: { instanceId?: string }) => {
      onLeaveChanged();
      eventBus.emit(EVENT_KEYS.approvalUpdated, { instanceId: payload?.instanceId });
    };

    // A request has just landed with this approver. No leave data changed, so only the approval key.
    const onApprovalPending = (payload?: { instanceId?: string }) => {
      eventBus.emit(EVENT_KEYS.approvalUpdated, { instanceId: payload?.instanceId });
    };

    // Attendance-request queue changed somewhere (raised, approved, rejected). The
    // eventBus key already existed and OpenAttendanceRequests already subscribed to it,
    // but nothing ever emitted it from a SOCKET — only the acting component emitted it
    // locally. So an approver saw their own action instantly while every other open
    // board stayed stale until a full reload. This bridge closes that.
    const onAttendanceRequestChanged = (payload: any) => {
      eventBus.emit(EVENT_KEYS.attendanceRequestUpdated, { id: payload?.id ?? '' });
    };

    // recruitment pipeline changed (application created, stage moved, archived, restored).
    // Bridges to recruitmentUpdated so RecruitmentMain's shell-level hook refetches the
    // board without every recruiter having to reload.
    const onRecruitmentUpdated = (payload: { action?: string; applicationId?: string; requisitionId?: string }) => {
      eventBus.emit(EVENT_KEYS.recruitmentUpdated, {
        action: payload?.action ?? '',
        applicationId: payload?.applicationId,
        requisitionId: payload?.requisitionId,
      });
    };

    // FAQ content changed (HR/admin created, edited or deleted one). Bridges to
    // the faq* eventBus keys that already existed but were only ever emitted
    // locally by the acting component — so before this, an HR edit reached
    // nobody else's screen until they reloaded.
    const onFaqsUpdated = (payload: { action?: string; id?: string }) => {
      const key =
        payload?.action === 'created' ? EVENT_KEYS.faqCreated :
        payload?.action === 'deleted' ? EVENT_KEYS.faqDeleted :
        EVENT_KEYS.faqUpdated;
      eventBus.emit(key, { id: payload?.id ?? '' });
    };

    /**
     * Appearance colours changed — an admin saved the Appearance Settings
     * screen. Applied STRAIGHT to the store rather than bridged to the
     * eventBus, because there is nothing to refetch: every themed surface reads
     * these colours from Redux, so the payload is already the new state.
     *
     * Company-wide config, so this is the one class of change where the person
     * who made it is the least affected — before this, everyone else kept the
     * old palette until they happened to reload.
     */
    const onColorsUpdated = (payload: { colors?: ICustomColorCode }) => {
      if (payload?.colors) store.dispatch(setCustomColors(payload.colors));
    };

    /**
     * The 12/24h format is app-wide, so a change has to reach every open session, not
     * just the tab that saved it. The personal layer already broadcasts through
     * localStorage; this carries the org and branch layers.
     *
     * Both slices are REPLACED rather than merged by their reducers, so each patch
     * spreads the current value. `null` is passed straight through: it means the layer
     * has no opinion and defers to the one below, which is not the same as 24-hour.
     */
    const onTimeFormatUpdated = (payload: {
      scope?: 'org' | 'branch';
      id?: string;
      showDateIn12HourFormat?: boolean | null;
    }) => {
      const state: any = store.getState();
      const flag = payload?.showDateIn12HourFormat ?? null;

      if (payload?.scope === 'org') {
        const company = state?.company?.currentCompany;
        // Ignore another tenant's org.
        if (!company?.id || company.id !== payload.id) return;
        store.dispatch(saveCurrentCompanyInfo({ ...company, showDateIn12HourFormat: flag }));
        return;
      }

      if (payload?.scope === 'branch') {
        const employee = state?.employee?.currentEmployee;
        // Only this employee's own branch changes what this employee reads.
        if (!employee?.branchId || employee.branchId !== payload.id) return;
        store.dispatch(saveCurrentEmployee({
          ...employee,
          branches: { ...employee.branches, showDateIn12HourFormat: flag },
        }));
      }
    };

    // The organization's Interface Style default changed. Same rules as above: ignore
    // another tenant's org, spread (the reducer replaces), and keep `null` as "no opinion".
    const onInterfaceStyleUpdated = (payload: { id?: string; interfaceStyle?: string | null }) => {
      const company = (store.getState() as any)?.company?.currentCompany;
      if (!company?.id || company.id !== payload?.id) return;
      store.dispatch(saveCurrentCompanyInfo({ ...company, interfaceStyle: payload?.interfaceStyle ?? null }));
    };

    // An admin changed this person's access: re-read it first (so hidden columns and tabs update),
    // then refetch whatever is on screen — lead / project lists and details, and every active query.
    const onAccessChanged = async () => {
      await store.dispatch(fetchAuthzCapabilities());
      queryClient.invalidateQueries();
      eventBus.emit(EVENT_KEYS.accessChanged, {});
      eventBus.emit(EVENT_KEYS.leadUpdated, { id: '' });
      eventBus.emit(EVENT_KEYS.projectUpdated, { id: '' });
    };

    // A configuration list changed (statuses, categories, holidays, settings…) — sent by the server
    // for every successful write, whoever made it. Drop the cached list, wake the screens that show
    // it, and refetch the lead / project tables when they render the value inline (name, colour).
    const onConfigChanged = (payload: { kind?: string; action?: string }) => {
      if (!payload?.kind) return;
      const plan = configSyncPlan(payload.kind, payload.action ?? 'updated');
      plan.cacheKeys.forEach((key) => invalidateRequestCache(key));
      queryClient.invalidateQueries();
      if (plan.event) eventBus.emit(plan.event, { id: '' } as never);
      if (plan.refetchRecords) {
        eventBus.emit(EVENT_KEYS.leadUpdated, { id: '' });
        eventBus.emit(EVENT_KEYS.projectUpdated, { id: '' });
      }
    };

    socket.on('connect', onConnect);
    socket.on('recruitment:updated', onRecruitmentUpdated);
    socket.on('config:changed', onConfigChanged);
    socket.on('access:changed', onAccessChanged);
    socket.on('colors_updated', onColorsUpdated);
    socket.on('settings:time_format_updated', onTimeFormatUpdated);
    socket.on('settings:interface_style_updated', onInterfaceStyleUpdated);
    socket.on('faqs_updated', onFaqsUpdated);
    socket.on('attendanceRequests:updated', onAttendanceRequestChanged);
    socket.on('lead_project_synced', onLeadProjectSynced);
    socket.on('project_linked', onProjectLinked);
    socket.on('project_unlinked_deleted', onProjectUnlinkedDeleted);
    socket.on('biometric_device_updated', onBiometricDeviceUpdated);
    socket.on('reimbursement_changed', onReimbursementChanged);
    socket.on('attendance_updated', onAttendanceUpdated);
    socket.on('leaveRequests:updated', onLeaveChanged);
    // Approval events ALSO carry the leave key, because leave screens have listened on it
    // since before approvals had their own — removing that would silently stop those
    // refreshing. The dedicated key is for listeners that care about approvals as such,
    // like the sidebar badge, which must not refetch on every leave edit.
    socket.on('approval:updated', onApprovalChanged);
    socket.on('approval:cancelled', onApprovalChanged);
    socket.on('approval:pending', onApprovalPending);

    return () => {
      socket.off('connect', onConnect);
      socket.off('recruitment:updated', onRecruitmentUpdated);
      socket.off('config:changed', onConfigChanged);
      socket.off('access:changed', onAccessChanged);
      socket.off('colors_updated', onColorsUpdated);
      socket.off('settings:time_format_updated', onTimeFormatUpdated);
      socket.off('settings:interface_style_updated', onInterfaceStyleUpdated);
      socket.off('faqs_updated', onFaqsUpdated);
      socket.off('attendanceRequests:updated', onAttendanceRequestChanged);
      socket.off('lead_project_synced', onLeadProjectSynced);
      socket.off('project_linked', onProjectLinked);
      socket.off('project_unlinked_deleted', onProjectUnlinkedDeleted);
      socket.off('biometric_device_updated', onBiometricDeviceUpdated);
      socket.off('reimbursement_changed', onReimbursementChanged);
      socket.off('attendance_updated', onAttendanceUpdated);
      socket.off('leaveRequests:updated', onLeaveChanged);
      socket.off('approval:updated', onApprovalChanged);
      socket.off('approval:cancelled', onApprovalChanged);
      socket.off('approval:pending', onApprovalPending);
    };
  }, [userId, employeeId, queryClient]);
}
