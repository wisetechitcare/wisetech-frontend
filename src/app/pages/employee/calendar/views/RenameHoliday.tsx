import { resolveActiveOrgId } from '@utils/activeOrg';
import { useMemo, useState, useEffect, useCallback } from "react";
import { DataTable, type ColumnDef } from "@/ds/patterns/data-table";
import { DataTableExport } from "@/ds/patterns/data-table-export";
import { RowAction } from "@/ds/patterns/row-action";
import { Pencil, Trash2 } from "lucide-react";
import {
  fetchCompanyOverview,
  fetchHolidays,
  fetchPublicHolidays,
  deleteHolidayById,
} from "@services/company";
import dayjs from "dayjs";
import { usePermission } from "@hooks/usePermission";
import {
  errorConfirmation,
  deleteConfirmation,
} from "@utils/modal";
import { IPublicHolidayUpdate } from "@models/company";
import { hasPermission } from "@utils/authAbac";
import {
  permissionConstToUseWithHasPermission,
  resourceNameMapWithCamelCase,
} from "@constants/statistics";
import eventBus from "../../../../../utils/EventBus";
import { KEYFRAMES } from "@app/modules/configuration";
import Holiday from "@pages/company/Holiday";
import { Box } from "@mui/material";
import { GlassDialog } from "@app/modules/common/components/ui";
import { BrandHeader } from "@/ds/patterns/brand-header";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { AppIcon } from '@app/modules/common/components/ui/AppIcon';
import { Badge } from '@/ds/ui/badge';
import { Button } from '@/ds/ui/button';
import { apiErrorMessage } from '@utils/apiError';

// Interface for the transformed holiday data displayed in the table
interface PublicHoliday {
  id: string;
  date: string;
  day: string;
  name: string;
  type: string;
  /** Human-readable recurrence rule ("15 Aug"), or "" when the date moves yearly. */
  repeatsOn: string;
}

// Interface for holiday dropdown options
interface HolidayOption {
  label: string;
  value: string;
}

// Interface for raw holiday data from API
interface RawHolidayData {
  id: string;
  name: string;
  isFixed: boolean;
  isActive: boolean;
  companyId: string;
  colorCode?: string;
  /** Set together when the holiday lands on the same date every year. */
  recurrenceMonth?: number | null;
  recurrenceDay?: number | null;
}

function RenameHoliday({ getNotification }: { getNotification?: any }) {
  // Redux selectors
  const isAdmin = usePermission('settings.manage.all');

  // State management
  const [refetch, setRefetch] = useState<boolean>(false);
  const [holidays, setHolidays] = useState<PublicHoliday[]>([]);
  const [rawHolidaysData, setRawHolidaysData] = useState<RawHolidayData[]>([]);
  const [publicHolidaysData, setPublicHolidaysData] = useState<
    IPublicHolidayUpdate[]
  >([]);
  const [currentEditHolidayData, setCurrentEditHolidayData] =
    useState<RawHolidayData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [currentYear, setCurrentYear] = useState<string>(
    new Date().getFullYear().toString()
  );
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [holidaysList, setHolidaysList] = useState<HolidayOption[]>([]);

  const country = "India";

  // Transform raw holiday data to display format
  const transformHolidayData = useCallback(
    (
      rawHolidays: RawHolidayData[],
      publicHolidays: IPublicHolidayUpdate[] = []
    ): PublicHoliday[] => {
      return rawHolidays.map((holiday) => {
        // Try to find matching public holiday data for additional info
        const publicHoliday = publicHolidays.find(
          (ph) => ph.holidayId === holiday.id
        );

        return {
          id: holiday.id,
          name: holiday.name,
          date: publicHoliday?.date
            ? dayjs(publicHoliday.date).format("YYYY-MM-DD")
            : "",
          day: publicHoliday?.date
            ? dayjs(publicHoliday.date).format("dddd")
            : "",
          type: holiday.isFixed ? "Fixed" : "Variable",
          // Both parts are needed to date anything, so only a complete rule is shown.
          repeatsOn:
            holiday.recurrenceMonth != null && holiday.recurrenceDay != null
              ? dayjs()
                  .month(holiday.recurrenceMonth - 1)
                  .date(holiday.recurrenceDay)
                  .format("D MMM")
              : "",
        };
      });
    },
    []
  );

  // Fetch all holidays data
  const fetchAllHolidays = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch company overview to get company ID
      const {
        data: { companyOverview },
      } = await fetchCompanyOverview();
      const companyId = (resolveActiveOrgId(companyOverview) ?? '');

      if (!companyId) {
        throw new Error("Company ID not found");
      }

      // Fetch holidays list
      const {
        data: { holidays: rawHolidays },
      } = await fetchHolidays(companyId);
      setRawHolidaysData(rawHolidays);

      // Fetch public holidays for additional data (dates, etc.)
      try {
        const publicHolidaysResponse = await fetchPublicHolidays(
          currentYear,
          country
        );
        const publicHolidays =
          publicHolidaysResponse?.data?.publicHolidays || [];
        setPublicHolidaysData(publicHolidays);

        // Transform and set display data
        const transformedHolidays = transformHolidayData(
          rawHolidays,
          publicHolidays
        );
        setHolidays(transformedHolidays);
      } catch (publicHolidayError) {
        console.warn(
          "Failed to fetch public holidays, using holidays data only:",
          publicHolidayError
        );

        // Transform with just basic holiday data
        const transformedHolidays = transformHolidayData(rawHolidays);
        setHolidays(transformedHolidays);
      }
    } catch (error) {
      console.error("Error fetching holidays:", error);
      errorConfirmation("Failed to fetch holidays data!");
    } finally {
      setLoading(false);
    }
  }, [currentYear, country, transformHolidayData]);

  // Handle edit action
  const handleEdit = useCallback(
    (row: PublicHoliday) => {
      setShowEditModal(true);
      const { id } = row;
      const holiday = rawHolidaysData.find((holiday) => holiday.id === id);

      if (holiday) {
        setCurrentEditHolidayData(holiday);
      }
    },
    [rawHolidaysData]
  );

  // Handle delete action
  const handleDelete = useCallback(async (row: PublicHoliday) => {
    try {
      const confirmed = await deleteConfirmation(
        "Are you sure you want to delete this holiday?"
      );

      if (confirmed) {
        setLoading(true);
        const res = await deleteHolidayById(row.id);

        if (!res?.hasError) {
          // Update local state by removing the deleted holiday
          setHolidays((prevHolidays) =>
            prevHolidays.filter((h) => h.id !== row.id)
          );
          setRawHolidaysData((prevRaw) =>
            prevRaw.filter((h) => h.id !== row.id)
          );

        //   successConfirmation("Holiday deleted.");
          eventBus.emit("holidayDeleted", { id: row.id });
        } else {
          throw new Error(res?.message || "Failed to delete holiday");
        }
      }
    } catch (error: any) {
      console.error("Error deleting holiday:", error);
      // The server refuses a holiday that still has scheduled dates — show why.
      errorConfirmation(apiErrorMessage(error, "Failed to delete public holiday!"));
    } finally {
      setLoading(false);
    }
  }, []);

  // Refresh holiday list for dropdown
  const refreshHolidayList = useCallback(async () => {
    try {
      const {
        data: { companyOverview },
      } = await fetchCompanyOverview();
      const {
        data: { holidays },
      } = await fetchHolidays((resolveActiveOrgId(companyOverview) ?? ''));
      const transformedRes = holidays.map((holiday: RawHolidayData) => ({
        label: holiday.name,
        value: holiday.id,
      }));
      setHolidaysList(transformedRes);
    } catch (error) {
      console.error("Failed to refresh holiday list:", error);
    }
  }, []);

  // Fetch holidays on component mount and when dependencies change
  useEffect(() => {
    fetchAllHolidays();
  }, [fetchAllHolidays, refetch]);

  // Refresh holiday list on mount
  useEffect(() => {
    refreshHolidayList();
  }, [refreshHolidayList]);

  // Shared post-save refresh for both Add and Edit: refetches the table + the
  // holiday-name dropdown list. Edit additionally emits "holidayUpdated" so
  // other holiday views (e.g. PublicHolidayListTwo's own listener) pick up the
  // rename/re-type/re-color immediately instead of showing stale data.
  const handleAddSaved = useCallback(() => {
    refreshHolidayList();
    setRefetch((prev) => !prev);
  }, [refreshHolidayList]);

  const handleEditSaved = useCallback(() => {
    if (currentEditHolidayData) {
      eventBus.emit("holidayUpdated", { id: currentEditHolidayData.id });
    }
    refreshHolidayList();
    setRefetch((prev) => !prev);
  }, [currentEditHolidayData, refreshHolidayList]);

  // Handle modal close
  const handleCloseModal = useCallback(() => {
    setShowEditModal(false);
    setCurrentEditHolidayData(null);
  }, []);

  // Define table columns
  const columns = useMemo<ColumnDef<PublicHoliday>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Holiday Name",
        size: 250,
        cell: ({ getValue }) => (
          <span style={{ fontWeight: 600, color: '#1B2230' }}>
            {String(getValue() ?? "")}
          </span>
        ),
      },
      {
        accessorKey: "date",
        header: "Date",
        size: 150,
        cell: ({ getValue }) => String(getValue() || "-"),
      },
      {
        accessorKey: "day",
        header: "Day",
        size: 150,
        cell: ({ getValue }) => String(getValue() || "-"),
      },
      {
        accessorKey: "repeatsOn",
        header: "Repeats On",
        size: 160,
        meta: {
          exportValue: (r: any) =>
            r.repeatsOn ? `${r.repeatsOn} · every year` : r.type === 'Fixed' ? 'No date set' : 'Date changes yearly',
        },
        cell: ({ getValue, row }) => {
          const renderedCellValue = getValue();
          if (renderedCellValue) {
            return (
              <span style={{
                backgroundColor: '#F0FDF4',
                color: '#166534',
                padding: '4px 10px',
                borderRadius: '20px',
                fontSize: '12px',
                fontWeight: 600,
              }}>
                {String(renderedCellValue)} · every year
              </span>
            );
          }
          // A Fixed holiday with no date can't be auto-generated — flag it as needing
          // one rather than showing the same neutral text as a genuinely moving holiday.
          return row.original.type === 'Fixed' ? (
            <span
              style={{ color: '#B45309', fontSize: '12px', fontWeight: 600 }}
              title="Marked Fixed but has no repeat date — edit it to set one, or mark it Floating"
            >
              No date set
            </span>
          ) : (
            <span
              style={{ color: '#94A3B8', fontSize: '12px' }}
              title="The date changes each year, so it must be set per year on the Holidays tab"
            >
              Date changes yearly
            </span>
          );
        },
      },
      {
        accessorKey: "type",
        header: "Type",
        size: 150,
        cell: ({ getValue }) => {
          const renderedCellValue = getValue();
          const isFixed = renderedCellValue === 'Fixed';
          return (
            <span style={{
              backgroundColor: isFixed ? '#F0F4FF' : '#FFF3CD',
              color: isFixed ? '#1E3A8A' : '#856404',
              padding: '4px 10px',
              borderRadius: '20px',
              fontSize: '12px',
              fontWeight: 600,
            }}>
              {String(renderedCellValue ?? "")}
            </span>
          );
        }
      },
      ...(isAdmin
        ? [
            {
              id: "actions",
              header: "Actions",
              size: 120,
              enableSorting: false,
              meta: { export: false, pin: "end" as const },
              cell: ({ row }: { row: { original: PublicHoliday } }) => {
                const allowEdit = hasPermission(
                  resourceNameMapWithCamelCase.holiday,
                  permissionConstToUseWithHasPermission.editOthers
                );
                const allowDelete = hasPermission(
                  resourceNameMapWithCamelCase.holiday,
                  permissionConstToUseWithHasPermission.deleteOthers
                );

                if (!allowEdit && !allowDelete) {
                  return <span className="text-muted">Not Allowed</span>;
                }

                return (
                  <div className="flex gap-1">
                    {allowEdit && (
                      <RowAction
                        label="Edit Holiday"
                        size="icon-sm"
                        disabled={loading}
                        onClick={() => handleEdit(row.original)}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </RowAction>
                    )}
                    {allowDelete && (
                      <RowAction
                        label="Delete Holiday"
                        size="icon-sm"
                        tint="danger"
                        disabled={loading}
                        onClick={() => handleDelete(row.original)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </RowAction>
                    )}
                  </div>
                );
              },
            } as ColumnDef<PublicHoliday>,
          ]
        : []),
    ],
    [isAdmin, loading, handleEdit, handleDelete]
  );

  // Check if user has permission to view holidays
  const canViewHolidays = hasPermission(
    resourceNameMapWithCamelCase.holiday,
    permissionConstToUseWithHasPermission.readOthers
  );

  if (!canViewHolidays) {
    return (
      <div className="text-center py-5">
        <p className="text-muted">
          You don't have permission to view holidays.
        </p>
      </div>
    );
  }

const PREMIUM_TABLE_CSS = `
  .prem-table-container {
    background: #ffffff;
    border: 1px solid #E6E9EE;
    border-radius: 16px;
    box-shadow: 0 4px 12px rgba(27, 34, 48, 0.03);
    overflow: hidden;
    margin-bottom: 24px;
  }
  .prem-table-header {
    padding: 24px;
    border-bottom: 1px solid #E6E9EE;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 16px;
  }
  .prem-icon-box {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #F4F6FB;
    color: #1E3A8A;
    font-size: 22px;
    flex-shrink: 0;
  }
  /* Overrides for MaterialTable to look more premium */
  .prem-table-container .MuiPaper-root {
    box-shadow: none !important;
    border-radius: 0 !important;
  }
  .prem-table-container .MuiTableHead-root .MuiTableRow-root .MuiTableCell-head {
    background-color: #F8FAFC !important;
    color: #5A6573 !important;
    font-weight: 700 !important;
    font-size: 12px !important;
    letter-spacing: 0.05em !important;
    border-bottom: 1px solid #E6E9EE !important;
    text-transform: uppercase;
  }
  .prem-table-container .MuiTableBody-root .MuiTableRow-root:hover {
    background-color: #F8FAFC !important;
  }
  .prem-table-container .MuiTableCell-body {
    border-bottom: 1px solid #F1F3F5 !important;
    color: #1B2230 !important;
    font-size: 14px !important;
  }
  
  /* Overrides for Add Holiday Modal */
  .prem-holiday-modal .btn-primary, 
  .prem-holiday-modal button[type="submit"] {
    background: linear-gradient(180deg, #1E3A8A 0%, #152960 100%) !important;
    border: none !important;
    box-shadow: 0 4px 12px rgba(30, 58, 138, 0.4) !important;
    color: #fff !important;
    font-weight: 600 !important;
    opacity: 1 !important;
  }
  .prem-holiday-modal .btn-primary:disabled,
  .prem-holiday-modal button[type="submit"]:disabled {
    opacity: 0.6 !important;
    box-shadow: none !important;
  }
  
  /* Toggle buttons in the modal */
  .prem-holiday-modal .btn-check:checked + .btn,
  .prem-holiday-modal .btn.active,
  .prem-holiday-modal .bg-primary,
  .prem-holiday-modal [class*="bg-[#"] {
    background-color: #1E3A8A !important;
    border-color: #1E3A8A !important;
    color: #fff !important;
  }
`;

  return (
    <>
      <style>{KEYFRAMES}</style>
      <style>{PREMIUM_TABLE_CSS}</style>

      <div className="prem-table-container cfg-fade-in">
        <div className="prem-table-header">
          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="prem-icon-box">
              <AppIcon name="bi-calendar-heart" />
            </div>
            <div>
              <h2 style={{ fontWeight: 700, fontSize: '18px', color: '#1B2230', margin: '0 0 4px 0', letterSpacing: '-0.3px', display: 'flex', alignItems: 'center' }}>
                Public Holidays
                <Badge variant="info-solid" className="ms-2 align-middle">{holidays.length}</Badge>
              </h2>
              <p style={{ fontSize: '13.5px', color: '#5A6573', margin: 0, fontWeight: 400 }}>
                Rename holidays as they appear on the company calendar
              </p>
            </div>
          </div>
          
          <div>
            {hasPermission(resourceNameMapWithCamelCase.holiday, permissionConstToUseWithHasPermission.create) && (
              <Button size="sm" onClick={() => setShowAddModal(true)}>
                <span data-icon="inline-start" className="inline-flex"><AppIcon name="bi-plus-lg" className="fs-6" /></span>
                Add Holiday
              </Button>
            )}
          </div>
        </div>

        <DataTable
          caption="Public Holidays List"
          columns={columns}
          data={[...holidays].sort((a, b) => a.name.localeCompare(b.name))}
          getRowId={(r) => r.id}
          stateKey="Public Holidays List"
          loading={loading && holidays.length === 0}
          groupableColumns={false}
          searchPlaceholder="Search holidays…"
          toolbar={(ctx) => (
            <DataTableExport columns={columns} ctx={ctx} filename="Public Holidays" />
          )}
        />
      </div>

      {/* Edit Holiday — same name/type/status/color fields as Add (shared <Holiday> form). */}
      <GlassDialog
        open={showEditModal}
        onClose={handleCloseModal}
        maxWidth="sm"
        plain
        header={
          <BrandHeader
            size="compact"
            title="Edit Holiday"
            subtitle="Update this holiday's details"
            icon={<DynamicIcon name="pencil" />}
            onClose={handleCloseModal}
          />
        }
      >
        <Box sx={{ px: { xs: 2, sm: 3 }, pb: 3, pt: 1 }}>
          {currentEditHolidayData && (
            <Holiday
              isEditMode
              editData={{
                id: currentEditHolidayData.id,
                name: currentEditHolidayData.name,
                isFixed: currentEditHolidayData.isFixed,
                isActive: currentEditHolidayData.isActive,
                colorCode: currentEditHolidayData.colorCode ?? '',
                // Carried through so opening Edit doesn't silently wipe an existing
                // recurrence rule when the form saves.
                recurrenceMonth: currentEditHolidayData.recurrenceMonth ?? null,
                recurrenceDay: currentEditHolidayData.recurrenceDay ?? null,
              }}
              onCloseHolidayForm={handleCloseModal}
              refreshHolidayList={handleEditSaved}
            />
          )}
        </Box>
      </GlassDialog>

      <GlassDialog
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        maxWidth="sm"
        plain
        header={
          <BrandHeader
            size="compact"
            title="Add Holiday"
            subtitle="Add a new holiday to the master list"
            icon={<DynamicIcon name="plus" />}
            onClose={() => setShowAddModal(false)}
          />
        }
      >
        <Box sx={{ px: { xs: 2, sm: 3 }, pb: 3, pt: 1 }}>
          <Holiday
            onCloseHolidayForm={() => setShowAddModal(false)}
            refreshHolidayList={handleAddSaved}
          />
        </Box>
      </GlassDialog>
    </>
  );
}

export default RenameHoliday;
