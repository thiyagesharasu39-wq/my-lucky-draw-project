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
import {
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import {
  UnitOfMeasurement,
  UomPayload,
  UomService,
} from '../services/uom.service';

@Component({
  selector: 'app-uoms',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
  ],
  templateUrl: './uoms.component.html',
  styleUrl: './uoms.component.scss',
})
export class UomsComponent implements OnInit {
  private readonly uomService = inject(UomService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly uoms = signal<UnitOfMeasurement[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notification = signal<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters & Pagination
  readonly searchTerm = signal('');
  readonly statusFilter = signal('');
  readonly pageSize = signal(10);
  readonly currentPage = signal(1);

  // Drawer state
  readonly drawerOpen = signal(false);
  readonly drawerMode = signal<'create' | 'edit' | 'view'>('create');
  readonly selectedUom = signal<UnitOfMeasurement | null>(null);
  readonly saving = signal(false);
  readonly drawerError = signal<string | null>(null);

  // Delete dialog
  readonly deleteDialogOpen = signal(false);
  readonly uomToDelete = signal<UnitOfMeasurement | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  // Summary counts
  readonly totalCount = computed(() => this.uoms().length);
  readonly activeCount = computed(
    () => this.uoms().filter((u) => u.is_active).length
  );
  readonly inactiveCount = computed(
    () => this.uoms().filter((u) => !u.is_active).length
  );

  readonly filteredUoms = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();

    return this.uoms().filter((item) => {
      const matchesSearch =
        !search ||
        item.unit_name.toLowerCase().includes(search) ||
        item.unit_code.toLowerCase().includes(search) ||
        item.unit_symbol.toLowerCase().includes(search);
      const matchesStatus =
        !status ||
        (status === 'active' && item.is_active) ||
        (status === 'inactive' && !item.is_active);

      return matchesSearch && matchesStatus;
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredUoms().length / this.pageSize()))
  );

  readonly paginatedUoms = computed(() => {
    const safePage = Math.min(this.currentPage(), this.totalPages());
    const start = (safePage - 1) * this.pageSize();
    return this.filteredUoms().slice(start, start + this.pageSize());
  });

  readonly form = this.fb.nonNullable.group({
    unit_code: [
      '',
      [
        Validators.required,
        Validators.maxLength(30),
        Validators.pattern(/^[A-Za-z0-9_-]+$/),
      ],
    ],
    unit_name: ['', [Validators.required, Validators.maxLength(100)]],
    unit_symbol: ['', [Validators.required, Validators.maxLength(20)]],
    description: [''],
    is_active: [true],
  });

  ngOnInit(): void {
    this.loadUoms();
  }

  loadUoms(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.uomService
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (rows) => this.uoms.set(rows),
        error: (err: Error) => this.errorMessage.set(err.message),
      });
  }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    this.currentPage.set(1);
  }

  onStatusChange(value: string): void {
    this.statusFilter.set(value);
    this.currentPage.set(1);
  }

  onPageSizeChange(value: number): void {
    this.pageSize.set(Number(value) || 10);
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    const clamped = Math.max(1, Math.min(page, this.totalPages()));
    this.currentPage.set(clamped);
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.statusFilter.set('');
    this.currentPage.set(1);
  }

  openCreateDrawer(): void {
    this.drawerMode.set('create');
    this.selectedUom.set(null);
    this.drawerError.set(null);
    this.form.enable();
    this.form.reset({
      unit_code: '',
      unit_name: '',
      unit_symbol: '',
      description: '',
      is_active: true,
    });
    this.drawerOpen.set(true);

    this.uomService
      .getNextCode()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          if (
            this.drawerMode() === 'create' &&
            !this.form.controls.unit_code.value
          ) {
            this.form.patchValue({ unit_code: code });
          }
        },
      });
  }

  openViewDrawer(item: UnitOfMeasurement): void {
    this.populateDrawer(item, 'view');
    this.form.disable();
  }

  openEditDrawer(item: UnitOfMeasurement): void {
    this.populateDrawer(item, 'edit');
    this.form.enable();
  }

  closeDrawer(): void {
    if (!this.saving()) {
      this.drawerOpen.set(false);
      this.drawerError.set(null);
    }
  }

  onSave(): void {
    if (this.drawerMode() === 'view') {
      this.closeDrawer();
      return;
    }

    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      return;
    }

    const raw = this.form.getRawValue();
    const payload: UomPayload = {
      unit_code: raw.unit_code.trim().toUpperCase(),
      unit_name: raw.unit_name.trim(),
      unit_symbol: raw.unit_symbol.trim(),
      description: raw.description.trim(),
      is_active: Boolean(raw.is_active),
    };

    this.saving.set(true);
    this.drawerError.set(null);

    const mode = this.drawerMode();
    const targetId = this.selectedUom()?.id;

    const req$ =
      mode === 'edit' && targetId
        ? this.uomService.update(targetId, payload)
        : this.uomService.create(payload);

    req$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: () => {
          this.drawerOpen.set(false);
          this.showToast(
            'success',
            mode === 'edit'
              ? 'Unit of measurement updated successfully.'
              : 'Unit of measurement created successfully.'
          );
          this.loadUoms();
        },
        error: (err: Error) => this.drawerError.set(err.message),
      });
  }

  confirmDelete(item: UnitOfMeasurement): void {
    this.uomToDelete.set(item);
    this.deleteError.set(null);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    this.deleteDialogOpen.set(false);
    this.uomToDelete.set(null);
    this.deleteError.set(null);
  }

  executeDelete(): void {
    const target = this.uomToDelete();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.uomService
      .remove(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteDialogOpen.set(false);
          this.uomToDelete.set(null);
          this.showToast('success', `UOM "${target.unit_name}" deleted.`);
          this.loadUoms();
        },
        error: (err: Error) => this.deleteError.set(err.message),
      });
  }

  private populateDrawer(item: UnitOfMeasurement, mode: 'edit' | 'view'): void {
    this.drawerMode.set(mode);
    this.selectedUom.set(item);
    this.drawerError.set(null);

    this.form.reset({
      unit_code: item.unit_code,
      unit_name: item.unit_name,
      unit_symbol: item.unit_symbol,
      description: item.description,
      is_active: item.is_active,
    });
    this.drawerOpen.set(true);
  }

  private showToast(type: 'success' | 'error', text: string): void {
    this.notification.set({ type, text });
    setTimeout(() => {
      this.notification.set(null);
    }, 4500);
  }
}
