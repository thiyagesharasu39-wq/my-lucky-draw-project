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
  MeasurementUnit,
  TileSize,
  TileSizePayload,
  TileSizeService,
} from '../services/tile-size.service';

@Component({
  selector: 'app-tile-sizes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
  ],
  templateUrl: './tile-sizes.component.html',
  styleUrl: './tile-sizes.component.scss',
})
export class TileSizesComponent implements OnInit {
  private readonly tileSizeService = inject(TileSizeService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly units: MeasurementUnit[] = ['MM', 'CM'];

  readonly sizes = signal<TileSize[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notification = signal<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters
  readonly searchTerm = signal('');
  readonly statusFilter = signal('');
  readonly unitFilter = signal('');

  // Drawer state
  readonly drawerOpen = signal(false);
  readonly drawerMode = signal<'create' | 'edit' | 'view'>('create');
  readonly selectedSize = signal<TileSize | null>(null);
  readonly saving = signal(false);
  readonly drawerError = signal<string | null>(null);

  // Delete confirmation
  readonly deleteDialogOpen = signal(false);
  readonly sizeToDelete = signal<TileSize | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  // Summary metrics
  readonly totalCount = computed(() => this.sizes().length);
  readonly activeCount = computed(
    () => this.sizes().filter((s) => s.is_active).length
  );
  readonly inactiveCount = computed(
    () => this.sizes().filter((s) => !s.is_active).length
  );

  // Filtered rows
  readonly filteredSizes = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();
    const unit = this.unitFilter();

    return this.sizes().filter((item) => {
      const matchesSearch =
        !search ||
        item.size_name.toLowerCase().includes(search) ||
        item.size_code.toLowerCase().includes(search);
      const matchesStatus =
        !status ||
        (status === 'active' && item.is_active) ||
        (status === 'inactive' && !item.is_active);
      const matchesUnit = !unit || item.measurement_unit === unit;

      return matchesSearch && matchesStatus && matchesUnit;
    });
  });

  readonly form = this.fb.nonNullable.group({
    size_code: [
      '',
      [
        Validators.required,
        Validators.maxLength(50),
        Validators.pattern(/^[A-Za-z0-9_-]+$/),
      ],
    ],
    size_name: ['', [Validators.required, Validators.maxLength(100)]],
    length: [0, [Validators.required, Validators.min(0.01)]],
    width: [0, [Validators.required, Validators.min(0.01)]],
    measurement_unit: ['MM' as MeasurementUnit, [Validators.required]],
    description: [''],
    is_active: [true],
  });

  ngOnInit(): void {
    this.loadSizes();
  }

  loadSizes(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.tileSizeService
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (rows) => this.sizes.set(rows),
        error: (err: Error) => this.errorMessage.set(err.message),
      });
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.statusFilter.set('');
    this.unitFilter.set('');
  }

  openCreateDrawer(): void {
    this.drawerMode.set('create');
    this.selectedSize.set(null);
    this.drawerError.set(null);
    this.form.enable();
    this.form.reset({
      size_code: '',
      size_name: '',
      length: 600,
      width: 600,
      measurement_unit: 'MM',
      description: '',
      is_active: true,
    });
    this.drawerOpen.set(true);

    this.tileSizeService
      .getNextCode()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          if (
            this.drawerMode() === 'create' &&
            !this.form.controls.size_code.value
          ) {
            this.form.patchValue({ size_code: code });
          }
        },
      });
  }

  openViewDrawer(item: TileSize): void {
    this.populateDrawer(item, 'view');
    this.form.disable();
  }

  openEditDrawer(item: TileSize): void {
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
    const payload: TileSizePayload = {
      size_code: raw.size_code.trim().toUpperCase(),
      size_name: raw.size_name.trim(),
      length: Number(raw.length),
      width: Number(raw.width),
      measurement_unit: raw.measurement_unit,
      description: raw.description.trim(),
      is_active: Boolean(raw.is_active),
    };

    this.saving.set(true);
    this.drawerError.set(null);

    const mode = this.drawerMode();
    const targetId = this.selectedSize()?.id;

    const req$ =
      mode === 'edit' && targetId
        ? this.tileSizeService.update(targetId, payload)
        : this.tileSizeService.create(payload);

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
              ? 'Tile size updated successfully.'
              : 'Tile size created successfully.'
          );
          this.loadSizes();
        },
        error: (err: Error) => this.drawerError.set(err.message),
      });
  }

  confirmDelete(item: TileSize): void {
    this.sizeToDelete.set(item);
    this.deleteError.set(null);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    this.deleteDialogOpen.set(false);
    this.sizeToDelete.set(null);
    this.deleteError.set(null);
  }

  executeDelete(): void {
    const target = this.sizeToDelete();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.tileSizeService
      .remove(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteDialogOpen.set(false);
          this.sizeToDelete.set(null);
          this.showToast('success', `Tile size "${target.size_name}" deleted.`);
          this.loadSizes();
        },
        error: (err: Error) => this.deleteError.set(err.message),
      });
  }

  private populateDrawer(item: TileSize, mode: 'edit' | 'view'): void {
    this.drawerMode.set(mode);
    this.selectedSize.set(item);
    this.drawerError.set(null);

    this.form.reset({
      size_code: item.size_code,
      size_name: item.size_name,
      length: item.length,
      width: item.width,
      measurement_unit: item.measurement_unit,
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
