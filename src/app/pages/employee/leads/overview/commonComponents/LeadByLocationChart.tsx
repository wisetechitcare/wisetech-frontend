import React, { useMemo, useState } from "react";
import { Box } from "@mui/material";
import { ChartDialogModal } from "../components/ChartDialogModal";
import dayjs from "dayjs";
import { AnalyticsCard, ChartMetric, LeadRankingCard, RankedBarChart, applyMetric } from "@pages/dashboard/leadAnalytics";
import { getCurrencySymbol } from '@utils/currency';
import { canViewCommercial } from '@utils/can';
import { WtField } from "@app/modules/common/components/ui";


type Filters = {
  country: string;
  state: string;
  city: string;
  locality: string;
  status: string;
};

const UNKNOWN = "NA"; // display for null/empty
const NA = "__NA__"; // drill-down sentinel — matches EntityTablePage's NA filter

export interface LocationAnalytics {
  statusId: string;
  status: string;
  color: string;
  // Real master-table ids (or "__NA__" for a null/unmapped value) — see
  // LeadRepository.getAllLeads / getLeadsByLocationAnalytics. Locality has no
  // master table, so its "id" is the raw name (or "__NA__").
  countryId: string;
  stateId: string;
  cityId: string;
  localityId: string;
  country: string | null;
  state: string | null;
  city: string | null;
  locality: string | null;
  count: number;
  budget: number;

}

enum LocationLevel {
  COUNTRY = "country",
  STATE = "state",
  CITY = "city",
  LOCALITY = "locality",
}

const LEVELS = [
  { level: LocationLevel.COUNTRY, label: "Country", color: "#0EA5E9", emptyHint: "No country data." },
  { level: LocationLevel.STATE, label: "State", color: "#10B981", emptyHint: "No state data." },
  { level: LocationLevel.CITY, label: "City", color: "#F59E0B", emptyHint: "No city data." },
  { level: LocationLevel.LOCALITY, label: "Locality", color: "#8B5CF6", emptyHint: "No locality data." },
];

const normalize = (v?: string | null) => {
  if (v === null || v === undefined) return UNKNOWN;
  const s = String(v).trim();
  if (s === "") return UNKNOWN;
  return s;
};

const uniqueSorted = (arr: string[]) =>
  Array.from(new Set(arr)).sort((a, b) => a.localeCompare(b));

export default function LeadByLocationAndStatus({data, startDate, endDate, entityScope = "lead", receivedOnly = false, metric = "count"}: {data: LocationAnalytics[], startDate?: dayjs.Dayjs, endDate?: dayjs.Dayjs, entityScope?: "lead" | "project", receivedOnly?: boolean, metric?: ChartMetric}) {
  // default filters
  const [openLocation, setOpenLocation] = useState(false);
  // Which dimension was clicked (Country/State/City/Locality) — each maps to a
  // distinct EntityTablePage/ChartDialogModal prop so drilling into "By City"
  // never gets confused with "By Country" (see handleLevelClick below).
  const [drillLevel, setDrillLevel] = useState<LocationLevel | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [locationLabel, setLocationLabel] = useState<string | null>(null);

  

  const [filters, setFilters] = useState<Filters>({
    country: "All",
    state: "All",
    city: "All",
    locality: "All",
    status: "All",
  });


  // Filter data based on current filters
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const matchesStatus = filters.status === "All" || item.status === filters.status;
      const matchesCountry = filters.country === "All" || normalize(item.country) === filters.country;
      const matchesState = filters.state === "All" || normalize(item.state) === filters.state;
      const matchesCity = filters.city === "All" || normalize(item.city) === filters.city;
      const matchesLocality = filters.locality === "All" || normalize(item.locality) === filters.locality;

      return matchesStatus && matchesCountry && matchesState && matchesCity && matchesLocality;
    });
  }, [data, filters]);

  // Get unique options for dropdowns based on current filters
  const countryOptions = useMemo(() => {
    const statusFiltered = filters.status === "All"
      ? data
      : data.filter(item => item.status === filters.status);
    return ["All", ...uniqueSorted(statusFiltered.map((item) => normalize(item.country)))];
  }, [data, filters.status]);

  const stateOptions = useMemo(() => {
    const filtered = data.filter(item =>
      (filters.status === "All" || item.status === filters.status) &&
      (filters.country === "All" || normalize(item.country) === filters.country)
    );
    return ["All", ...uniqueSorted(filtered.map((item) => normalize(item.state)))];
  }, [data, filters.status, filters.country]);

  const cityOptions = useMemo(() => {
    const filtered = data.filter(item =>
      (filters.status === "All" || item.status === filters.status) &&
      (filters.country === "All" || normalize(item.country) === filters.country) &&
      (filters.state === "All" || normalize(item.state) === filters.state)
    );
    return ["All", ...uniqueSorted(filtered.map((item) => normalize(item.city)))];
  }, [data, filters.status, filters.country, filters.state]);

  const localityOptions = useMemo(() => {
    const filtered = data.filter(item =>
      (filters.status === "All" || item.status === filters.status) &&
      (filters.country === "All" || normalize(item.country) === filters.country) &&
      (filters.state === "All" || normalize(item.state) === filters.state) &&
      (filters.city === "All" || normalize(item.city) === filters.city)
    );
    return ["All", ...uniqueSorted(filtered.map((item) => normalize(item.locality)))];
  }, [data, filters.status, filters.country, filters.state, filters.city]);

  const statusOptions = useMemo(() => {
    return ["All", ...uniqueSorted(data.map((item) => item.status))];
  }, [data]);

  // Clicking a bar in "By Country" only ever filters by country, and an N/A bar shows exactly the leads
  // with no value on that level.
  const handleLevelClick = (level: LocationLevel, rows: ReturnType<typeof groupByLevel>) => (selectedLabel: string) => {
    const found = rows.find(({ name }) => name === selectedLabel);
    setDrillLevel(level);
    setLocationId(found?.id ?? NA);
    setLocationLabel(selectedLabel);
    setOpenLocation(true);
  };

  // Keyed by the real backend id (or "__NA__") rather than the display name: two different records that
  // happen to share a name (possible for city and locality) never get merged into one bar.
  const groupByLevel = (level: LocationLevel) => {
    const map: Record<string, {
      id: string;
      name: string;
      totalBudget: number;
      totalCount: number;
      color?: string;
    }> = {};

    filteredData.forEach((item) => {
      const id = item[`${level}Id`];
      const label = normalize(item[level]);
      const color = item.color;

      if (!map[id]) {
        map[id] = {
          id,
          name: label,
          totalBudget: 0,
          totalCount: 0,
          color: color
        };
      }

      map[id].totalBudget += item.budget;
      map[id].totalCount += item.count;
    });

    return Object.values(map).sort((a, b) => b.totalCount - a.totalCount);
  };

  // Change handlers with cascading resets (WtField onChange → string value)
  const handleChange = (key: keyof Filters) => (val: string) => {
    if (key === "status") {
      setFilters({
        country: "All",
        state: "All",
        city: "All",
        locality: "All",
        status: val,
      });
    } else if (key === "country") {
      setFilters((prev) => ({
        ...prev,
        country: val,
        state: "All",
        city: "All",
        locality: "All",
      }));
    } else if (key === "state") {
      setFilters((prev) => ({
        ...prev,
        state: val,
        city: "All",
        locality: "All",
      }));
    } else if (key === "city") {
      setFilters((prev) => ({
        ...prev,
        city: val,
        locality: "All"
      }));
    } else {
      setFilters((prev) => ({
        ...prev,
        [key]: val
      }));
    }
  };

  const toFieldOptions = (values: string[]) =>
    values.map((v) => ({ value: v, label: v }));

  // Projects Overview still draws its own cards with this component.
  const isProject = entityScope === "project";
  const measure = `${isProject ? "projects" : "leads"} ${metric === "amount" ? "value" : "volume"}`;
  const showMoney = canViewCommercial(isProject ? "projects" : "crm.leads");
  const renderLevel = ({ level, label, color, emptyHint }: (typeof LEVELS)[number], index: number) => {
    const rows = groupByLevel(level);
    const chartData = applyMetric(
      rows.map(({ id, name, totalCount, totalBudget }) => ({
        id,
        label: name,
        value: totalCount,
        totalCost: Math.round(totalBudget),
      })),
      metric,
    );
    const subtitle = `Top ${level === LocationLevel.LOCALITY ? "neighborhoods" : "locations"} by ${measure}`;

    if (!isProject) {
      return (
        <LeadRankingCard
          key={level}
          title={`Leads By ${label}`}
          description={subtitle}
          data={chartData}
          metric={metric}
          showValue={showMoney}
          tone={color}
          emptyMessage={emptyHint}
          onSelect={handleLevelClick(level, rows)}
        />
      );
    }

    const tooltipNote = metric === "amount" ? " · count in tooltip" : showMoney ? " · revenue in tooltip" : "";
    return (
      <AnalyticsCard
        key={level}
        title={`By ${label}`}
        subtitle={`${subtitle}${tooltipNote}`}
        index={index}
        isEmpty={chartData.length === 0}
        emptyHint={emptyHint}
      >
        <RankedBarChart
          data={chartData}
          onSelect={handleLevelClick(level, rows)}
          showRevenue={showMoney && metric !== "amount"}
          metric={metric}
          entityLabel="Projects"
          barColor={color}
          height={380}
          valueLabel
          title={`Leads by ${label}`}
        />
      </AnalyticsCard>
    );
  };

  return (
    <>
      <div
        style={{
          background: "#fff",
          borderRadius: 20,
          boxShadow: "0 8px 30px rgba(0,0,0,0.08)",
          padding: "22px 24px",
        }}
      >
        <div>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 3 }}>
            <div>
              <h2
                style={{
                  fontFamily: "Barlow, sans-serif",
                  fontWeight: 600,
                  fontSize: 18,
                  margin: 0,
                  color: "#0F172A",
                }}
              >
                Geographic Distribution
              </h2>
              <span
                style={{
                  fontFamily: "Barlow, sans-serif",
                  fontWeight: 400,
                  fontSize: 14,
                  margin: 0,
                  color: "#64748B",
                  display: "block",
                  marginTop: 4,
                }}
              >
                View leads by location
              </span>
            </div>
            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "nowrap", justifyContent: "flex-end", minWidth: "fit-content" }}>
              <WtField
                label="Status"
                size="sm"
                minWidth={140}
                value={filters.status}
                onChange={handleChange("status")}
                options={toFieldOptions(statusOptions)}
              />
              <WtField
                label="Country"
                size="sm"
                minWidth={140}
                value={filters.country}
                onChange={handleChange("country")}
                options={toFieldOptions(countryOptions)}
              />
              <WtField
                label="State"
                size="sm"
                minWidth={140}
                value={filters.state}
                onChange={handleChange("state")}
                options={toFieldOptions(stateOptions)}
              />
              <WtField
                label="City"
                size="sm"
                minWidth={140}
                value={filters.city}
                onChange={handleChange("city")}
                options={toFieldOptions(cityOptions)}
              />
              <WtField
                label="Locality"
                size="sm"
                minWidth={140}
                value={filters.locality}
                onChange={handleChange("locality")}
                options={toFieldOptions(localityOptions)}
              />
            </Box>
          </Box>

          <Box sx={{ borderRadius: 2 }}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>{LEVELS.map(renderLevel)}</Box>
            {filteredData.length > 0 && (
              <Box
                sx={{ mt: 3, display: "flex", gap: 3, justifyContent: "center" }}
                style={{ fontFamily: "Inter, sans-serif", fontSize: 13, color: "#64748B" }}
              >
                <span>
                  <strong>Total Leads:</strong>{" "}
                  {filteredData.reduce((sum, item) => sum + item.count, 0)}
                </span>
                {showMoney && (
                <span>
                  <strong>Total Budget:</strong> {getCurrencySymbol()}
                  {filteredData.reduce((sum, item) => sum + item.budget, 0).toLocaleString()}
                </span>
                )}
              </Box>
            )}
          </Box>
        </div>
      </div>

      {/* Location Modal — routed to the ONE prop matching the clicked level, so
          "By City" never leaks into a country-wide filter or vice versa. */}
      <ChartDialogModal
        open={openLocation}
        onClose={() => setOpenLocation(false)}
        title={locationLabel ? `Location · ${locationLabel}` : undefined}
        locationCountryId={drillLevel === "country" ? locationId || undefined : undefined}
        locationCountryName={drillLevel === "country" ? locationLabel || undefined : undefined}
        locationStateId={drillLevel === "state" ? locationId || undefined : undefined}
        locationStateName={drillLevel === "state" ? locationLabel || undefined : undefined}
        locationCityId={drillLevel === "city" ? locationId || undefined : undefined}
        locationCityName={drillLevel === "city" ? locationLabel || undefined : undefined}
        locationLocalityId={drillLevel === "locality" ? locationId || undefined : undefined}
        locationLocalityName={drillLevel === "locality" ? locationLabel || undefined : undefined}
        startDate={startDate || undefined}
        endDate={endDate || undefined}
        receivedOnly={receivedOnly || undefined}
        entityScope={entityScope}
      />


    </>
  );
}