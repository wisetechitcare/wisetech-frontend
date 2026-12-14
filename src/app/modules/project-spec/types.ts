export type SpecItemType = 'text' | 'number' | 'select' | 'multi' | 'date' | 'bool';

export interface SpecItem {
  id: string;
  label: string;
  type: SpecItemType;
  unit?: string;
  options: string[];
}

export interface SpecHeading {
  id: string;
  title: string;
  items: SpecItem[];
}

export interface SpecTemplateInput {
  name: string;
  categoryIds: string[];
  headings: SpecHeading[];
}

export interface SpecTemplate extends SpecTemplateInput {
  id: string;
}

export type SpecValue = string | number | boolean | string[];
/** A value as a form holds it. */
export type SpecInput = string | string[];
export type SpecInputs = Record<string, SpecInput>;

export interface LeadSpec {
  leadId: string;
  template: { id: string; name: string; headings: SpecHeading[] } | null;
  values: Record<string, SpecValue>;
  revisionCount: number;
}

export interface Option {
  value: string;
  label: string;
}
