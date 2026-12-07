import { Component } from '@angular/core';
import { ICellRendererAngularComp } from 'ag-grid-angular';
import { ICellRendererParams } from 'ag-grid-community';
import { TableActionConfig } from '../../models/crud-schema.model';

export interface ActionCellParams extends ICellRendererParams {
  actions?: TableActionConfig;
  onView?: (row: Record<string, unknown>) => void;
  onEdit?: (row: Record<string, unknown>) => void;
  onDelete?: (row: Record<string, unknown>) => void;
}

@Component({
  selector: 'app-action-cell-renderer',
  standalone: true,
  template: `
    <div class="vt-grid-actions">
      @if (actions.view !== false) {
        <button
          type="button"
          class="vt-action-btn vt-action-view"
          title="View"
          (click)="handleView()"
        >
          <i class="pi pi-eye" aria-hidden="true"></i>
          <span>View</span>
        </button>
      }
      @if (actions.edit !== false) {
        <button
          type="button"
          class="vt-action-btn vt-action-edit"
          title="Edit"
          (click)="handleEdit()"
        >
          <i class="pi pi-pencil" aria-hidden="true"></i>
          <span>Edit</span>
        </button>
      }
      @if (actions.delete !== false) {
        <button
          type="button"
          class="vt-action-btn vt-action-delete"
          title="Delete"
          (click)="handleDelete()"
        >
          <i class="pi pi-trash" aria-hidden="true"></i>
          <span>Delete</span>
        </button>
      }
    </div>
  `,
})
export class ActionCellRendererComponent implements ICellRendererAngularComp {
  actions: TableActionConfig = { view: true, edit: true, delete: true };
  private params!: ActionCellParams;

  agInit(params: ActionCellParams): void {
    this.params = params;
    this.actions = params.actions ?? { view: true, edit: true, delete: true };
  }

  refresh(params: ActionCellParams): boolean {
    this.agInit(params);
    return true;
  }

  handleView(): void {
    if (this.params.data && this.params.onView) {
      this.params.onView(this.params.data as Record<string, unknown>);
    }
  }

  handleEdit(): void {
    if (this.params.data && this.params.onEdit) {
      this.params.onEdit(this.params.data as Record<string, unknown>);
    }
  }

  handleDelete(): void {
    if (this.params.data && this.params.onDelete) {
      this.params.onDelete(this.params.data as Record<string, unknown>);
    }
  }
}
