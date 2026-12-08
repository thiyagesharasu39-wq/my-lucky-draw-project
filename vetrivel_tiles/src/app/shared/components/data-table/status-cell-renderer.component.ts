import { Component } from '@angular/core';
import { ICellRendererAngularComp } from 'ag-grid-angular';
import { ICellRendererParams } from 'ag-grid-community';

@Component({
  selector: 'app-status-cell-renderer',
  standalone: true,
  template: `
    <span
      class="vt-status-badge"
      [class.vt-status-active]="isActive"
      [class.vt-status-inactive]="!isActive"
    >
      {{ isActive ? 'Active' : 'Inactive' }}
    </span>
  `,
})
export class StatusCellRendererComponent implements ICellRendererAngularComp {
  isActive = false;

  agInit(params: ICellRendererParams): void {
    this.isActive = Boolean(params.value);
  }

  refresh(params: ICellRendererParams): boolean {
    this.agInit(params);
    return true;
  }
}
