import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { DynamicFormComponent } from '../../../shared/components/dynamic-form/dynamic-form.component';
import {
  CrudPageSchema,
  FormMode,
} from '../../../shared/models/crud-schema.model';
import { RoleRecord, RolesService } from '../services/roles.service';
import rolesSchemaJson from './roles.schema.json';

@Component({
  selector: 'app-roles',
  standalone: true,
  imports: [
    CommonModule,
    DataTableComponent,
    DynamicFormComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './roles.component.html',
  styleUrl: './roles.component.scss',
})
export class RolesComponent implements OnInit {
  private readonly rolesService = inject(RolesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly schema = rolesSchemaJson as CrudPageSchema;
  readonly rows = signal<Record<string, unknown>[]>([]);
  readonly loading = signal(false);

  readonly modalOpen = signal(false);
  readonly modalMode = signal<FormMode>('create');
  readonly selectedRole = signal<Record<string, unknown> | null>(null);
  readonly submitting = signal(false);
  readonly formError = signal<string | null>(null);

  readonly deleteOpen = signal(false);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);
  readonly roleToDelete = signal<RoleRecord | null>(null);

  readonly banner = signal<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  ngOnInit(): void {
    this.loadRoles();
  }

  loadRoles(): void {
    this.loading.set(true);
    this.rolesService
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (data) => {
          this.rows.set(data as unknown as Record<string, unknown>[]);
        },
        error: (err: Error) => {
          this.showBanner('error', err.message);
        },
      });
  }

  onCreate(): void {
    this.modalMode.set('create');
    this.selectedRole.set(null);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  onView(row: Record<string, unknown>): void {
    this.modalMode.set('view');
    this.selectedRole.set(row);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  onEdit(row: Record<string, unknown>): void {
    this.modalMode.set('edit');
    this.selectedRole.set(row);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  onDeleteRequest(row: Record<string, unknown>): void {
    this.roleToDelete.set(row as unknown as RoleRecord);
    this.deleteError.set(null);
    this.deleteOpen.set(true);
  }

  onFormClosed(): void {
    this.modalOpen.set(false);
    this.formError.set(null);
  }

  onFormSubmit(payload: Record<string, unknown>): void {
    this.submitting.set(true);
    this.formError.set(null);

    const mode = this.modalMode();
    const roleId = this.selectedRole()?.['id'] as number | undefined;

    const request$ =
      mode === 'edit' && roleId
        ? this.rolesService.update(roleId, payload as Partial<RoleRecord>)
        : this.rolesService.create(payload as Partial<RoleRecord>);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false))
      )
      .subscribe({
        next: () => {
          this.modalOpen.set(false);
          this.showBanner(
            'success',
            mode === 'edit'
              ? 'Role updated successfully.'
              : 'Role created successfully.'
          );
          this.loadRoles();
        },
        error: (err: Error) => {
          this.formError.set(err.message);
        },
      });
  }

  onDeleteCancelled(): void {
    this.deleteOpen.set(false);
    this.roleToDelete.set(null);
    this.deleteError.set(null);
  }

  onDeleteConfirmed(): void {
    const target = this.roleToDelete();
    if (!target) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.rolesService
      .remove(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteOpen.set(false);
          this.roleToDelete.set(null);
          this.showBanner('success', `Role "${target.display_name}" deleted.`);
          this.loadRoles();
        },
        error: (err: Error) => {
          this.deleteError.set(err.message);
        },
      });
  }

  private showBanner(type: 'success' | 'error', message: string): void {
    this.banner.set({ type, message });
  }
}
