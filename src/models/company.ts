export interface IPublicHoliday {
    date: Date | string,
    holidayId: string,
    isFixed: boolean,
    isActive: boolean,
    isWeekend?: boolean,
    colorCode?: string,
    observedIn?: string,
    companyId?: string;
    from?: string;
    to?: string;
    holiday?: IHoliday;
    /** Branch scope: unset/null = company-wide (all locations); set = this branch only. */
    branchId?: string | null;
}

export interface IHoliday {
    name: string,
    isFixed: boolean,
    isActive: boolean,
    colorCode?: string,
    companyId?: string;
    /**
     * Calendar date this holiday falls on every year (Independence Day = 8/15), used
     * to pre-fill a year's schedule. Both null means the date moves year to year
     * (Diwali, Ganesh Chaturthi, Good Friday) and must be entered for each year.
     */
    recurrenceMonth?: number | null;
    recurrenceDay?: number | null;
}

export interface ICustomField {
    id: string;
    label: string;
    value: string;
    required: boolean;
    type?: 'text' | 'number' | 'date' | 'file';
}

export interface ISystemFieldOverride {
    id: string;       // matches the Formik field name
    type: string;
    required: boolean;
}

export interface ICustomSection {
    id: string;
    title: string;
    fields: ICustomField[];
    builtinKey?: string; // when set, fields are rendered inside the matching built-in section
    systemOverrides?: ISystemFieldOverride[]; // persisted edits to built-in field type/required
}

// ─── Unified, data-driven form schema (the canonical layout store) ─────────────
// A single ordered list of sections describes the entire editable form: section
// order, section titles, field order, field labels, types and required-ness.
// System fields map 1:1 to DB columns (values live in the column via Formik);
// custom fields store their value inline.
export type FormFieldType = 'text' | 'number' | 'date' | 'file';

/**
 * What a BUILT-IN field's bespoke widget actually takes — display only, for Manage fields.
 * `FormFieldType` is the set a CUSTOM field can be (each has a renderer); built-ins render their
 * own widget (phone input, dropdown, toggle…), and showing them all as "Text" misled admins.
 */
export type BuiltinInputKind =
    | 'text' | 'longText' | 'number' | 'phone' | 'email' | 'url'
    | 'select' | 'multiSelect' | 'toggle' | 'date' | 'file' | 'coordinate' | 'referenceList';

export interface IFormField {
    id: string;          // system: the DB column / Formik name; custom: a uuid
    label: string;
    type: FormFieldType;
    required: boolean;
    isSystem: boolean;   // true = built-in column, false = admin-added
    value?: string;      // only custom fields persist their value here
    hidden?: boolean;    // built-in fields can be hidden from the form instead of deleted
                         // (their DB column still exists); custom fields are removed outright
    showOnInfoPage?: boolean; // visible on the read-only Organization Info page.
                              // undefined/true = shown (opt-out only); false = hidden there.
    // Constraints a host form puts on a BUILT-IN field whose widget is bespoke. Derived from
    // the host's defaults on every load, never trusted from a saved config.
    fixedType?: boolean;     // rendered by its own widget (phone, dropdown…) — type can't change
    fixedSection?: boolean;  // part of a composite widget (the address picker) — can't move out
    essential?: boolean;     // always required and can't be hidden (e.g. company name)
    inputKind?: BuiltinInputKind; // what the bespoke widget takes — shown in Manage fields
}

export interface IFormSection {
    id: string;          // system: stable key (e.g. "basic_info"); custom: a uuid
    title: string;
    isSystem: boolean;   // built-in section (cannot be deleted)
    fields: IFormField[];
    showOnInfoPage?: boolean; // whole section visible on the Organization Info page.
                              // undefined/true = shown (opt-out only); false = hidden there.
}

// ─── Multi-organization hierarchy ──────────────────────────────────────────────
export interface IOrgBranchNode {
    id: string;
    name: string;
    address?: string;
    isActive?: boolean;
    companyId: string;
    latitude?: number | string;
    longitude?: number | string;
    employeeCount: number;
}

export interface IOrgNode {
    id: string;
    name: string;
    logo?: string;
    businessType?: string;
    parentOrganizationId?: string | null;
    address?: string;
    contactNumber?: string;
    websiteUrl?: string;
    employeeCount: number;
    branchCount: number;
    childCount: number;
    branches: IOrgBranchNode[];
    children: IOrgNode[];
}

export interface IOrgStats {
    totalOrgs: number;
    rootOrgs: number;
    subOrgs: number;
    totalBranches: number;
    totalEmployees: number;
}

export interface ICompanyOverview {
    name: string,
    fiscalYear: string,
    logo: string,
    /** Splash-screen video (MP4 URL), used on every screen; blank = the splash shows the logo. */
    splashVideoDesktop?: string | null,
    salaryStamp?:string,
    monthlyAnnualLeaveLimit?:string,
    showDateIn12HourFormat?:string,
    // workingHrs: string,
    // workingDays: string,
    address: string,
    foundedIn: string,
    contactNumber: string,
    gstNumber: string,
    numberOfEmployees: string,
    websiteUrl: string,
    superAdminEmail: string,
    certificateOfIncorporation?:string,
    panNo?:string,
    tanNo?:string,
    ptecCertificate?:string,
    hsnSacNo?:string,
    beneficiaryName?:string,
    bankNameAndAddress?:string,
    ifscCode?:string,
    accountNo?:string,
    micrCode?:string,
    contactPerson?:string,
    accountantNo?:string,
    additionalplacesofbusiness?:string,
    businessType?:string,
    founder?:string,
    customSections?: ICustomSection[],
    sectionConfig?: IFormSection[], // canonical data-driven form layout

    accountant?:string
}

export interface ICompanyBranch {
    name: string;
    cityId: string;
    stateId: string;
    address: string;
    postalCode: string;
    latitude: number;
    longitude: number;
}

export interface ICompanyDepartment {
    name: string;
    code: string;
    description?: string;
    /**
     * Both are REQUIRED by the create/update schemas (`departmentsSchema` and
     * `updateDepartmentSchema` are `.strict(true)`), so a payload without them is
     * rejected. They were missing here, which let callers type-check a request the
     * server always refused — matching ICompanyDesignation, which already carries them.
     */
    companyId?: string;
    isActive?: boolean;
}

export interface ICompanyDesignation {
    name?: string;
    code?: string;
    description?: string;
    role?: string;
    companyId?: string;
    isActive?: boolean;
    /**
     * Files this profile under another one — job profiles are a tree, the same shape
     * preset tasks use.
     *
     * On UPDATE the three states are distinct and all three are used: omitted leaves
     * the current parent alone (so a rename cannot silently promote a nested profile
     * to the top level), `null` moves it to the top level, and an id moves it under
     * that node. The server rejects a parent that would create a cycle.
     */
    parentId?: string | null;
}

export interface ICompanyEmployeeTypeUpdate {
    employeeType?: string;
    id?: string;
    companyId?: string;
}

export interface IFaqs {
    id: string,
    question: string,
    answer: string,
    companyId: string,
    type?: string;
}

export interface IConfiguration {
    module: string,
    configuration: any,
    // Scope of the write (group → org → branch). When set, the backend UPSERTS the row for
    // exactly this scope instead of editing whatever row the read resolved — a resolved read
    // can return an INHERITED parent row, so writing back by its id would silently overwrite
    // the org/global default for every sibling. Omit both for a legacy global write.
    companyId?: string,
    branchId?: string,
}
export interface IBranchWorkingAndOffDays {
    monday: string,
    tuesday: string,
    wednesday: string,
    thursday: string,
    friday: string,
    saturday: string,
    sunday: string,
}

export interface ICompanyBranchUpdate {
    name?: string;
    /** With a new `name`: past attendance takes it too. */
    renamePastAttendance?: boolean;
    cityId?: string;
    stateId?: string;
    address?: string;
    postalCode?: string;
    latitude?: number;
    longitude?: number;
    workingAndOffDays?: IBranchWorkingAndOffDays;
}
export interface IWeekend {
    monday: boolean,
    tuesday: boolean,
    wednesday: boolean,
    thursday: boolean,
    friday: boolean,
    saturday: boolean,
    sunday: boolean,
}

export interface IPublicHolidayUpdate {
    id: string,
    date: Date | string,
    holidayId: string,
    isFixed: boolean,
    isActive: boolean,
    colorCode?: string,
    observedIn?: string,
    companyId?: string;
    from?: string;
    to?: string;
    branchId?: string | null;
}

export interface IShareWith {
    EVERYONE?: string;
    SELECTED_MEMBERS?: string;
}

export interface IAnnouncementCreate {
    title: string;
    description: string;
    imageUrl?: string;
    shareWith: IShareWith;
    fromDate: string;
    toDate: string;
    /** Repeat rule (same shape as a meeting's); null = does not repeat. */
    recurrence?: unknown;
    selectedUsers?: any[];
  }
  
  export interface IAnnouncement {
    id: string,
    title: string,
    description: string,
    imageUrl: string,
    shareWith: string,
    departmentId?: string | null,
    fromDate: string,
    toDate: string,
    /** Repeat rule as stored (JSON text); null = does not repeat. */
    recurrence?: string | null,
    createdAt?: string,
    isActive?: boolean,
    selectedUsers?: any[];
    department?: null
}

export interface resourseAndView {
    resource: string;
    viewOwn: boolean;
    viewOthers: boolean;
}


// Define the type for the sandwich rules configuration
export interface SandwichRulesConfig {
    isSandwichLeaveFirstEnabled: boolean;   // Friday (Paid) + Monday (Paid) = Weekend (Paid)
    isSandwichLeaveSecondEnabled: boolean;  // Friday (Unpaid) + Monday (Unpaid) = Weekend (Unpaid)
    isSandwichLeaveThirdEnabled: boolean;   // Friday (Paid) + Monday (Unpaid) = Weekend (Paid)
    isSandwichLeaveFourthEnabled: boolean;  // Friday (Unpaid) + Monday (Paid) = Weekend (Paid)
    isSandwichLeaveFifthEnabled?: boolean;  // Optional additional rule
    isSandwichLeaveSixthEnabled?: boolean;  // Optional additional rule
}