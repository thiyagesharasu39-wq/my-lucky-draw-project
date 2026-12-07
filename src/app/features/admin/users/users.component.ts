import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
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
  DynamicFormConfig,
  FormMode,
} from '../../../shared/models/crud-schema.model';
import { RoleRecord, RolesService } from '../services/roles.service';
import { UserRecord, UsersService } from '../services/users.service';
import usersSchemaJson from './users.schema.json';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    CommonModule,
    DataTableComponent,
    DynamicFormComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly rolesService = inject(RolesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly schema = usersSchemaJson as CrudPageSchema;
  readonly rows = signal<Record<string, unknown>[]>([]);
  readonly availableRoles = signal<RoleRecord[]>([]);
  readonly loading = signal(false);

  readonly formConfig = computed<DynamicFormConfig>(() => {
    const roles = this.availableRoles();
    const roleOptions =
      roles.length > 0
        ? roles
            .filter((r) => r.is_active)
            .map((r) => ({ label: `${r.display_name} (${r.name})`, value: r.name }))
        : [{ label: 'Administrator (admin)', value: 'admin' }];

    return {
      ...this.schema.form,
      fields: this.schema.form.fields.map((field) =>
        field.key === 'role' ? { ...field, options: roleOptions } : field
      ),
    };
  });

  readonly modalOpen = signal(false);
  readonly modalMode = signal<FormMode>('create');
  readonly selectedUser = signal<Record<string, unknown> | null>(null);
  readonly submitting = signal(false);
  readonly formError = signal<string | null>(null);

  readonly deleteOpen = signal(false);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);
  readonly userToDelete = signal<UserRecord | null>(null);

  readonly banner = signal<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  ngOnInit(): void {
    this.loadRolesOptions();
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.usersService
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
    this.selectedUser.set(null);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  onView(row: Record<string, unknown>): void {
    this.modalMode.set('view');
    this.selectedUser.set(row);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  onEdit(row: Record<string, unknown>): void {
    this.modalMode.set('edit');
    this.selectedUser.set(row);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  onDeleteRequest(row: Record<string, unknown>): void {
    this.userToDelete.set(row as unknown as UserRecord);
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
    const userId = this.selectedUser()?.['id'] as number | undefined;

    const cleanPayload: Partial<UserRecord> = {
      name: String(payload['name'] ?? '').trim(),
      email: String(payload['email'] ?? '').trim(),
      role: String(payload['role'] ?? 'admin'),
      is_active: Boolean(payload['is_active']),
    };

    const passwordVal = payload['password'];
    if (typeof passwordVal === 'string' && passwordVal.length > 0) {
      cleanPayload.password = passwordVal;
    }

    const request$ =
      mode === 'edit' && userId
        ? this.usersService.update(userId, cleanPayload)
        : this.usersService.create(cleanPayload);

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
              ? 'User updated successfully.'
              : 'User created successfully.'
          );
          this.loadUsers();
        },
        error: (err: Error) => {
          this.formError.set(err.message);
        },
      });
  }

  onDeleteCancelled(): void {
    this.deleteOpen.set(false);
    this.userToDelete.set(null);
    this.deleteError.set(null);
  }

  onDeleteConfirmed(): void {
    const target = this.userToDelete();
    if (!target) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.usersService
      .remove(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteOpen.set(false);
          this.userToDelete.set(null);
          this.showBanner('success', `User "${target.name}" deleted.`);
          this.loadUsers();
        },
        error: (err: Error) => {
          this.deleteError.set(err.message);
        },
      });
  }

  private loadRolesOptions(): void {
    this.rolesService
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (roles) => this.availableRoles.set(roles),
        error: () => {
          // Keep default admin option if roles fetch fails
        },
      });
  }

  private showBanner(type: 'success' | 'error', message: string): void {
    this.banner.set({ type, message });
  }
}
