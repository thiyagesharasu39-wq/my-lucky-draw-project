import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  PLATFORM_ID,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { AgGridAngular } from 'ag-grid-angular';
import {
  AllCommunityModule,
  ColDef,
  GridApi,
  GridReadyEvent,
  ModuleRegistry,
  themeQuartz,
} from 'ag-grid-community';
import {
  DataTableConfig,
  TableColumnConfig,
} from '../../models/crud-schema.model';
import { ActionCellRendererComponent } from './action-cell-renderer.component';
import { StatusCellRendererComponent } from './status-cell-renderer.component';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [CommonModule, AgGridAngular],
  templateUrl: './data-table.component.html',
  styleUrl: './data-table.component.scss',
})
export class DataTableComponent implements OnChanges {
  private readonly platformId = inject(PLATFORM_ID);

  @Input({ required: true }) config!: DataTableConfig;
  @Input() rowData: Record<string, unknown>[] = [];
  @Input() loading = false;

  @Output() create = new EventEmitter<void>();
  @Output() view = new EventEmitter<Record<string, unknown>>();
  @Output() edit = new EventEmitter<Record<string, unknown>>();
  @Output() delete = new EventEmitter<Record<string, unknown>>();

  readonly isBrowser = isPlatformBrowser(this.platformId);
  readonly quickFilterText = signal('');

  columnDefs: ColDef[] = [];
  private gridApi: GridApi | null = null;

  readonly defaultColDef: ColDef = {
    sortable: true,
    filter: true,
    resizable: true,
    minWidth: 110,
  };

  readonly gridTheme = themeQuartz.withParams({
    accentColor: '#c89b3c',
    backgroundColor: '#ffffff',
    foregroundColor: '#0d1b34',
    headerBackgroundColor: '#082047',
    headerTextColor: '#ffffff',
    headerFontWeight: 600,
    oddRowBackgroundColor: '#f8fafc',
    rowHoverColor: '#fbf5e6',
    borderColor: '#e2e8f0',
    fontFamily: 'Plus Jakarta Sans, Inter, sans-serif',
    fontSize: 14,
    rowHeight: 50,
    headerHeight: 46,
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['config'] && this.config) {
      this.buildColumnDefs();
    }
  }

  onGridReady(event: GridReadyEvent): void {
    this.gridApi = event.api;
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.quickFilterText.set(value);
    this.gridApi?.setGridOption('quickFilterText', value);
  }

  clearSearch(): void {
    this.quickFilterText.set('');
    this.gridApi?.setGridOption('quickFilterText', '');
  }

  onCreateClick(): void {
    this.create.emit();
  }

  private buildColumnDefs(): void {
    const dataCols: ColDef[] = this.config.columns.map((col) =>
      this.mapColumn(col)
    );

    const actions = this.config.actions;
    const hasAnyAction =
      !actions ||
      actions.view !== false ||
      actions.edit !== false ||
      actions.delete !== false;

    if (hasAnyAction) {
      dataCols.push({
        headerName: 'Actions',
        colId: 'actions',
        width: 245,
        minWidth: 235,
        maxWidth: 265,
        sortable: false,
        filter: false,
        pinned: 'right',
        cellRenderer: ActionCellRendererComponent,
        cellRendererParams: {
          actions: actions ?? { view: true, edit: true, delete: true },
          onView: (row: Record<string, unknown>) => this.view.emit(row),
          onEdit: (row: Record<string, unknown>) => this.edit.emit(row),
          onDelete: (row: Record<string, unknown>) => this.delete.emit(row),
        },
      });
    }

    this.columnDefs = dataCols;
  }

  private mapColumn(col: TableColumnConfig): ColDef {
    const def: ColDef = {
      field: col.field,
      headerName: col.headerName,
      sortable: col.sortable ?? true,
      filter: col.filter ?? true,
      width: col.width,
      minWidth: col.minWidth ?? 110,
      flex: col.width ? undefined : (col.flex ?? 1),
    };

    if (col.type === 'boolean') {
      def.cellRenderer = StatusCellRendererComponent;
    } else if (col.type === 'date') {
      def.valueFormatter = (params) => {
        if (!params.value) return '—';
        const parsed = new Date(String(params.value));
        return Number.isNaN(parsed.getTime())
          ? String(params.value)
          : parsed.toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });
      };
    }

    return def;
  }
}
