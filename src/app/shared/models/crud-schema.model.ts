export type ColumnValueType = 'text' | 'boolean' | 'badge' | 'date';

export interface TableColumnConfig {
  field: string;
  headerName: string;
  type?: ColumnValueType;
  width?: number;
  minWidth?: number;
  flex?: number;
  sortable?: boolean;
  filter?: boolean;
}

export interface TableActionConfig {
  view?: boolean;
  edit?: boolean;
  delete?: boolean;
}

export interface DataTableConfig {
  title: string;
  subtitle?: string;
  addButtonLabel: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  pageSize?: number;
  columns: TableColumnConfig[];
  actions?: TableActionConfig;
}

export type FormMode = 'create' | 'edit' | 'view';

export type FieldType =
  | 'text'
  | 'email'
  | 'password'
  | 'select'
  | 'textarea'
  | 'checkbox';

export interface FormFieldOption {
  label: string;
  value: string | number | boolean;
}

export interface FormFieldConfig {
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  defaultValue?: unknown;
  required?: boolean;
  requiredOnCreate?: boolean;
  email?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  patternMessage?: string;
  options?: FormFieldOption[];
  disabledOnEdit?: boolean;
  hiddenOnEdit?: boolean;
  hint?: string;
  editHint?: string;
  colSpan?: 1 | 2;
}

export interface DynamicFormConfig {
  titles: {
    create: string;
    edit: string;
    view: string;
  };
  subtitles?: {
    create?: string;
    edit?: string;
    view?: string;
  };
  submitLabels?: {
    create?: string;
    edit?: string;
  };
  fields: FormFieldConfig[];
}

export interface CrudPageSchema {
  table: DataTableConfig;
  form: DynamicFormConfig;
}
