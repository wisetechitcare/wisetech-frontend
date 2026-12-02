import { useState, useMemo } from 'react'
import { isYearless } from "@utils/birthday";
import dayjs from 'dayjs';
import './upcomingContactsBirthdays.css';
import { DataTable } from '@/ds/patterns/data-table';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardAction,
} from '@/ds/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ds/ui/select';

interface ContactBirthday {
  id: string;
  name: string;
  dateOfBirth: string;
  company: string;
  companyLogo: string;
  age: number;
}

function UpcomingContactsBirthdays({ data }: { data: ContactBirthday[] }) {
  const formatBirthday = (dateString: string): string => {
    try {
      const date = dayjs(dateString);
      return date.format('D MMM, ddd');
    } catch {
      return dateString;
    }
  };

  const calculateAge = (dateOfBirth: string): number => {
    try {
      const today = dayjs();
      const birthDate = dayjs(dateOfBirth);
      return today.diff(birthDate, 'year');
    } catch {
      return 0;
    }
  };

  const [filterData, setFilterData] = useState("birthday");

  const isAnniversary = filterData === 'aniversary';

  // Flattened to real values (age as a number, the raw date of birth) so the shared
  // table sorts and searches on those rather than on the formatted strings.
  const rows = useMemo(
    () => (data || []).map((contact) => ({
      id: contact.id,
      name: contact.name,
      company: contact.company,
      companyLogo: contact.companyLogo,
      // No age for a birthday saved without its year (it would read as ~120).
      age: isAnniversary ? 0 : isYearless(contact.dateOfBirth) ? '—' : calculateAge(contact.dateOfBirth),
      dateOfBirth: isAnniversary ? 0 : contact.dateOfBirth,
    })),
    [data, isAnniversary],
  );

  const columns = useMemo(
    () => [
      { accessorKey: 'name', header: 'Name' },
      {
        accessorKey: 'company',
        header: 'Company',
        cell: ({ row }: any) => (
          <div className="company-cell">
            {row.original.companyLogo && (
              <img
                src={row.original.companyLogo}
                alt={row.original.company}
                className="company-logo"
              />
            )}
            <span>{row.original.company}</span>
          </div>
        ),
      },
      { accessorKey: 'age', header: isAnniversary ? 'Date Of Join' : 'Age' },
      {
        accessorKey: 'dateOfBirth',
        header: isAnniversary ? 'Anniversary' : 'Birthday',
        cell: ({ cell }: any) => (isAnniversary ? 0 : formatBirthday(cell.getValue())),
      },
    ],
    [isAnniversary],
  );

  return (
    <Card variant="panel" className="h-full gap-0 py-0">
      <CardHeader className="flex-row items-center justify-between gap-3 px-6 pt-6 pb-2">
        <CardTitle>
          {isAnniversary ? 'Upcoming Anniversaries' : 'Upcoming Birthdays'}
        </CardTitle>
        <CardAction className="static col-auto row-auto self-auto justify-self-auto">
          <Select value={filterData} onValueChange={(v) => setFilterData(v ?? 'birthday')}>
            <SelectTrigger className="h-8 w-[8.5rem]" aria-label="Birthday or anniversary">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="birthday">Birthday</SelectItem>
              <SelectItem value="aniversary">Anniversary</SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-2">
        {rows.length > 0 ? (
          <DataTable
            caption="Upcoming Contacts Birthdays"
            data={rows}
            columns={columns}
            getRowId={(r: any) => r.id}
            stateKey="crm.upcomingBirthdays"
            groupableColumns={false}
            tools={false}
            initialPageSize={100}
            searchPlaceholder="Search…"
          />
        ) : (
          <p className="m-0 text-center text-sm text-muted-foreground">No upcoming birthdays</p>
        )}
      </CardContent>
    </Card>
  );
}

export default UpcomingContactsBirthdays
