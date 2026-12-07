import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss',
})
export class ConfirmDialogComponent {
  @Input() open = false;
  @Input() title = 'Confirm Delete';
  @Input() message = 'Are you sure you want to delete this record?';
  @Input() confirmLabel = 'Delete';
  @Input() loading = false;
  @Input() errorMessage: string | null = null;

  @Output() cancelled = new EventEmitter<void>();
  @Output() confirmed = new EventEmitter<void>();

  onCancel(): void {
    if (!this.loading) {
      this.cancelled.emit();
    }
  }

  onConfirm(): void {
    if (!this.loading) {
      this.confirmed.emit();
    }
  }
}
