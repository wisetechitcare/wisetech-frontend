import { RootState } from "@redux/store";
import { useSelector } from "react-redux";
import { fetchAddressDetails } from "@services/location";
import { fetchEmpAttendanceStatistics } from "@services/employee";
import { useEffect, useState } from "react";
import { useAttendanceRealtime } from "@hooks/useAttendanceRealtime";
import dayjs from "dayjs";
import { Briefcase, Clock, LogOut, MapPin } from "lucide-react";
import { StatCard } from "@/ds/patterns/stat-card";
import { getTimeTokens } from "@utils/timeFormat";
import { selectCurrentSession } from "@utils/currentSession";

interface AttendanceData {
  checkInTime: string;
  checkOutTime: string;
  workingMethod: string;
  location: string;
}

interface AttendanceRecord {
  checkIn: string;
  checkOut: string;
  workingMethod?: {
    type: string;
  };
  latitude?: number;
  longitude?: number;
}

const emptyAttendance: AttendanceData = {
  checkInTime: "",
  checkOutTime: "",
  workingMethod: "",
  location: "",
};

function clock(value: string): string {
  if (!value || value === "-NA-") return "—";
  return dayjs(value).format(getTimeTokens().TIME_WITH_SECONDS);
}

export default function AttendanceOverview({ notificationToggle, dashboard = true }: { notificationToggle: boolean; dashboard?: boolean }) {
  const employeeId = useSelector((state: RootState) => state?.employee?.currentEmployee?.id);

  const [dailyAttendance, setDailyAttendance] = useState<AttendanceRecord[]>([]);
  const [dailyLatitude, setDailyLatitude] = useState<number | null>(null);
  const [dailyLongitude, setDailyLongitude] = useState<number | null>(null);
  const [data, setData] = useState<AttendanceData>(emptyAttendance);

  const fetchAttendanceData = async () => {
    if (!employeeId) return;
    try {
      // Yesterday is included so a shift that started before midnight is still
      // in the payload. selectCurrentSession decides whether it is still open.
      const endDate = dayjs().format("YYYY-MM-DD");
      const startDate = dayjs().subtract(1, "day").format("YYYY-MM-DD");
      const { data: { empAttendanceStatistics } } = await fetchEmpAttendanceStatistics(employeeId, startDate, endDate);
      setDailyAttendance(empAttendanceStatistics ?? []);
    } catch (err) {
      console.error("Failed to fetch attendance statistics:", err);
    }
  };

  useEffect(() => {
    fetchAttendanceData();
  }, [employeeId]);

  useEffect(() => {
    fetchAttendanceData();
  }, [notificationToggle]);

  useAttendanceRealtime(() => fetchAttendanceData());

  useEffect(() => {
    const current = selectCurrentSession(dailyAttendance);
    if (!current) {
      setData(emptyAttendance);
      setDailyLatitude(null);
      setDailyLongitude(null);
      return;
    }
    setDailyLatitude(current.latitude || null);
    setDailyLongitude(current.longitude || null);
    setData((prev) => ({
      checkInTime: current.checkIn || "",
      checkOutTime: current.checkOut || "",
      workingMethod: current.workingMethod?.type || "",
      location: prev.checkInTime === (current.checkIn || "") ? prev.location : "",
    }));
  }, [dailyAttendance]);

  useEffect(() => {
    async function fetchLocation() {
      if (!dailyLatitude || !dailyLongitude) return;
      try {
        const { data: { address } } = await fetchAddressDetails(dailyLatitude, dailyLongitude);
        setData((prev) => ({
          ...prev,
          location: address || "",
        }));
      } catch (err) {
        console.error("Failed to fetch location:", err);
      }
    }
    fetchLocation();
  }, [dailyLatitude, dailyLongitude]);

  const checkInTimeParsed = data.checkInTime ? dayjs(data.checkInTime) : null;
  const hasCheckedIn = Boolean(data.checkInTime && data.checkInTime !== "-NA-");
  const hasCheckedOut = Boolean(data.checkOutTime && data.checkOutTime !== "-NA-" && data.checkOutTime !== "");
  const attendanceStatus = hasCheckedIn && !hasCheckedOut
    ? checkInTimeParsed && dayjs().isBefore(checkInTimeParsed.add(30, "second"))
      ? "Checked in"
      : "Working now"
    : "";

  return (
    <div className="mt-2 grid grid-cols-2 gap-3">
      <StatCard
        label="Check In"
        value={clock(data.checkInTime)}
        tone={hasCheckedIn ? "success" : "brand"}
        icon={<Clock aria-hidden />}
        hint={attendanceStatus
          ? <span role="status">{attendanceStatus === "Working now" ? "You are working now.." : attendanceStatus}</span>
          : undefined}
      />
      <StatCard
        label="Check Out"
        value={clock(data.checkOutTime)}
        tone={hasCheckedOut ? "success" : "brand"}
        icon={<LogOut aria-hidden />}
        hint={hasCheckedOut ? "Session completed" : undefined}
      />
      {dashboard && (
        <StatCard
          label="Method"
          value={data.workingMethod && data.workingMethod !== "-NA-" ? data.workingMethod : "—"}
          tone={data.workingMethod && data.workingMethod !== "-NA-" ? "warning" : "brand"}
          icon={<Briefcase aria-hidden />}
        />
      )}
      {dashboard && (
        <StatCard
          label="Location"
          value={data.location || "—"}
          title={data.location || undefined}
          tone={data.location ? "success" : "brand"}
          icon={<MapPin aria-hidden />}
        />
      )}
    </div>
  );
}
