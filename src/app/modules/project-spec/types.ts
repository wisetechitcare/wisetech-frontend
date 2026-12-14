export type AreaUnit = 'SQFT' | 'SQM';

export type SpecSection =
  | 'plotArea'
  | 'structure'
  | 'parking'
  | 'services'
  | 'waterDrainage'
  | 'envelopeOccupancy'
  | 'lifts'
  | 'regulatory'
  | 'areaUnit';

/** The sheet as the API returns it; columns are read by the paths named in `cards.ts`. */
export interface ProjectSpec extends Record<string, unknown> {
  leadId: string;
  areaUnit: AreaUnit;
  revisionCount: number;
  /** The template picked on the lead; the sheet then shows only its items. */
  template?: { id: string; name: string; fields: string[] } | null;
}

export interface SpecTemplateInput {
  name: string;
  categoryIds: string[];
  fields: string[];
  defaults: Partial<Record<SpecSection, Record<string, unknown>>>;
  areaUnit: AreaUnit;
}

export interface SpecTemplate extends SpecTemplateInput {
  id: string;
}

export interface Option {
  value: string;
  label: string;
}

export type FieldType = 'number' | 'text' | 'notes' | 'select' | 'multi' | 'date' | 'bool';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  /** `area` follows the sheet's area unit. */
  unit?: string;
  options?: Option[];
  integer?: boolean;
  /** Numbers must be 0 or more unless `signed` (levels) or `positive`. */
  signed?: boolean;
  positive?: boolean;
  min?: number;
  max?: number;
  required?: boolean;
  /** A level code such as B2, G, P1 or 12. */
  level?: boolean;
  /** Suggestions for a free-text field. */
  suggestions?: string[];
}

export interface FieldGroup {
  /** Where the fields live; empty = columns of the sheet itself. */
  path: string[];
  title?: string;
  fields: FieldDef[];
}

export interface ListDef {
  path: string[];
  title: string;
  itemName: string;
  fields: FieldDef[];
}

export interface CardDef {
  section: Exclude<SpecSection, 'areaUnit'>;
  title: string;
  groups: FieldGroup[];
  lists: ListDef[];
}

export type DraftValue = string | string[] | DraftRow[] | { [key: string]: DraftValue };
export interface DraftRow {
  _key: string;
  [key: string]: string | string[];
}
export type Draft = { [key: string]: DraftValue };
/** Messages by dotted path, e.g. `floors.0.count`. */
export type FieldErrors = Record<string, string>;
