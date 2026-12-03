import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { getAllKpiFactors, createKpiScore } from "@services/employee";
import { formatDate } from "@utils/dateFormats";
import eventBus from "@utils/EventBus";
import { EVENT_KEYS } from "@constants/eventKeys";
import { AttendanceCorrectionDialog } from "@app/modules/common/components/attendance/AttendanceCorrectionDialog";

interface RaiseRequestForEmployeeProps {
  show: boolean;
  onHide: () => void;
  selectedDate: string; // YYYY-MM-DD format
}

/**
 * Raise an attendance correction on someone else's behalf.
 *
 * The shared `AttendanceCorrectionDialog` with an employee picker and a status —
 * the two things an admin decides and an employee never does. Everything else is
 * the same form, rules and day the employee's own correction uses.
 *
 * Two behaviours changed by moving onto the shared engine, both corrections:
 *   · times are composed in the chosen EMPLOYEE's branch timezone. This modal
 *     composed them in the admin's browser timezone, so correcting someone in
 *     another branch stored a shifted time;
 *   · a single corrected half is checked against the punch already recorded that
 *     day, so a check-in can no longer be filed after the recorded check-out.
 *
 * What stays here is what is genuinely this screen's: the KPI credit written when
 * a request lands approved, and the event that refreshes the overview tables.
 */
const RaiseRequestForEmployee = ({ show, onHide, selectedDate }: RaiseRequestForEmployeeProps) => {
  const [factors, setFactors] = useState<any[]>([]);

  /* KPI factors — loaded once, on first open. */
  useEffect(() => {
    if (!show || factors.length) return;
    (async () => {
      try {
        const { data: { factors: list } } = await getAllKpiFactors();
        setFactors(list ?? []);
      } catch {
        /* Only affects the KPI score written on approval, never the request itself. */
      }
    })();
  }, [show, factors.length]);

  /** The KPI credit for a raised request, written only when it lands approved. */
  const writeKpiScore = async (targetEmployeeId: string) => {
    const requestRaised = factors.find((el: any) => el?.name?.toLowerCase() === "request raised");
    if (!requestRaised) return;

    // Enforce sign using -Math.abs() instead of mutable conditional negation.
    const weight =
      requestRaised?.type === "NEGATIVE"
        ? -Math.abs(Number(requestRaised?.weightage || 0))
        : Math.abs(Number(requestRaised?.weightage || 0));

    // Cap rawValue by the factor's maxValue; fall back to 30 if missing.
    const maxValue = Number(requestRaised?.maxValue) || 30;
    const normalized = Math.min(1, maxValue);

    try {
      await createKpiScore({
        employeeId: targetEmployeeId,
        factorId: requestRaised?.id,
        value: normalized,
        score: (normalized * weight).toString(),
      });
    } catch (error) {
      console.error("Error creating KPI score:", error);
    }
  };

  return (
    <AttendanceCorrectionDialog
      open={show}
      onClose={onHide}
      date={dayjs(selectedDate).format("YYYY-MM-DD")}
      asAdmin
      pickEmployee
      // `both` stays the default: an admin filling in a whole missing day should
      // still file one request rather than two.
      preferredKind="both"
      title="Raise Attendance Request for Employee"
      subtitle={formatDate(selectedDate)}
      successMessage="Attendance request raised for the employee."
      onSaved={async ({ id, employeeId, status }) => {
        if (status === 1) await writeKpiScore(employeeId);
        eventBus.emit(EVENT_KEYS.attendanceRequestCreated, { id, employeeId });
      }}
    />
  );
};

export default RaiseRequestForEmployee;
