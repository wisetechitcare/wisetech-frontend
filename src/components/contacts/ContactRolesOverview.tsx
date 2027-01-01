import { Award, BriefcaseBusiness, UsersRound } from "lucide-react";

import SelectField from "@/components/form/select-field";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { HorizontalBarChart } from "@/ds/patterns/cartesian-chart";
import { ChartCard, ChartCardStatus } from "@/ds/patterns/chart-card";
import { StatCard } from "@/ds/patterns/stat-card";
import { Skeleton } from "@/ds/ui/skeleton";

import { useRememberedChoice } from "@/hooks/useRememberedChoice";

const TITLE = "Contacts By Designation";

/** The live chart's key and values, so a choice people have already saved still applies. */
const SORT_STORAGE_KEY = "barchart-sort:contactsByRoles";

enum ContactRoleSort {
  COUNT_ASC = "count-asc",
  COUNT_DESC = "count-desc",
  TITLE_ASC = "title-asc",
  TITLE_DESC = "title-desc",
}

const SORT_OPTIONS = [
  { value: ContactRoleSort.COUNT_ASC, label: "Count (Low → High)" },
  { value: ContactRoleSort.COUNT_DESC, label: "Count (High → Low)" },
  { value: ContactRoleSort.TITLE_ASC, label: "Title (A → Z)" },
  { value: ContactRoleSort.TITLE_DESC, label: "Title (Z → A)" },
];

/** One role of `contactCountByRole` in `GET …/company/overview/contacts-count-by-role`. */
export interface ContactRoleCount {
  id: string;
  name: string;
  color?: string | null;
  contactCount: number;
}

const COMPARE_ROLES: Record<
  ContactRoleSort,
  (a: ContactRoleCount, b: ContactRoleCount) => number
> = {
  [ContactRoleSort.COUNT_ASC]: (a, b) => a.contactCount - b.contactCount,
  [ContactRoleSort.COUNT_DESC]: (a, b) => b.contactCount - a.contactCount,
  [ContactRoleSort.TITLE_ASC]: (a, b) => a.name.localeCompare(b.name),
  [ContactRoleSort.TITLE_DESC]: (a, b) => b.name.localeCompare(a.name),
};

const formatCount = (count: number) => count.toLocaleString("en-IN");

export interface ContactRolesOverviewProps {
  /** Every active role, in the order the server returned them. Leave it out while they load. */
  roles?: ContactRoleCount[];
  /** Why the roles could not be loaded. Shown, with Retry, when there are no roles to show. */
  errorMessage?: string;
  onRetry: () => void;
  /** Opens the contacts behind a role. */
  onSelectRole: (role: ContactRoleCount) => void;
}

const ContactRolesOverview = ({
  roles,
  errorMessage,
  onRetry,
  onSelectRole,
}: ContactRolesOverviewProps) => {
  const [sort, setSort] = useRememberedChoice(
    SORT_STORAGE_KEY,
    Object.values(ContactRoleSort),
    ContactRoleSort.COUNT_DESC,
  );

  if (!roles && errorMessage) {
    return (
      <ChartCard
        title={TITLE}
        status={ChartCardStatus.ERROR}
        message={errorMessage}
        onRetry={onRetry}
      />
    );
  }

  if (!roles) {
    return (
      <div
        role="status"
        aria-label="Loading contacts by roles"
        className="space-y-4"
      >
        <Skeleton className="h-20 rounded-2xl" />
        <ChartCard title={TITLE} status={ChartCardStatus.LOADING} />
      </div>
    );
  }

  const totalContacts = roles.reduce(
    (sum, { contactCount }) => sum + contactCount,
    0,
  );
  const rolesInUse = roles.filter(
    ({ contactCount }) => contactCount > 0,
  ).length;
  const [largestRole] = [...roles].sort(
    COMPARE_ROLES[ContactRoleSort.COUNT_DESC],
  );
  const bars = [...roles].sort(COMPARE_ROLES[sort]).map((role) => ({
    role,
    label: role.name,
    value: role.contactCount,
    tone: role.color || undefined,
  }));

  return (
    <div className="space-y-4">
      <AutoGrid min={200} stretch>
        <StatCard
          label="Contacts"
          value={formatCount(totalContacts)}
          hint="With an active role"
          icon={<UsersRound />}
          tone="blue"
          hoverable={false}
        />
        <StatCard
          label="Designations"
          value={formatCount(roles.length)}
          hint={`${formatCount(rolesInUse)} in use`}
          icon={<BriefcaseBusiness />}
          tone="purple"
          hoverable={false}
        />
        {totalContacts > 0 && (
          <StatCard
            label="Largest Role"
            value={largestRole.name}
            hint={`${formatCount(largestRole.contactCount)} contacts · ${Math.round((largestRole.contactCount / totalContacts) * 100)}%`}
            icon={<Award />}
            tone={largestRole.color || undefined}
            hoverable={false}
          />
        )}
      </AutoGrid>

      {totalContacts > 0 ? (
        <ChartCard
          title={TITLE}
          description="Select a bar to see its contacts."
          action={
            <SelectField
              label="Sort By"
              options={SORT_OPTIONS}
              value={sort}
              onValueChange={(next) => setSort(next as ContactRoleSort)}
              searchable={false}
              className="w-52 max-sm:mt-2"
            />
          }
        >
          <HorizontalBarChart
            aria-label={TITLE}
            items={bars}
            total={totalContacts}
            formatValue={formatCount}
            onSelect={({ role }) => onSelectRole(role)}
          />
        </ChartCard>
      ) : (
        <ChartCard
          title={TITLE}
          status={ChartCardStatus.EMPTY}
          message="Give your contacts a role to see how many each role has."
        />
      )}
    </div>
  );
};

export default ContactRolesOverview;
