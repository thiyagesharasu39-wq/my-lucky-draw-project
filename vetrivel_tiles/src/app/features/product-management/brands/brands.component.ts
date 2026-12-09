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
import { Brand, BrandPayload, BrandService } from '../services/brand.service';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_EXT_REGEX = /\.(jpg|jpeg|png|webp)$/i;
const MAX_LOGO_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-brands',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
  ],
  templateUrl: './brands.component.html',
  styleUrl: './brands.component.scss',
})
export class BrandsComponent implements OnInit {
  private readonly brandService = inject(BrandService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly brands = signal<Brand[]>([]);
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
  readonly selectedBrand = signal<Brand | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly localPreviewUrl = signal<string | null>(null);
  readonly saving = signal(false);
  readonly drawerError = signal<string | null>(null);

  // Delete dialog
  readonly deleteDialogOpen = signal(false);
  readonly brandToDelete = signal<Brand | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  // Summary counts
  readonly totalCount = computed(() => this.brands().length);
  readonly activeCount = computed(
    () => this.brands().filter((b) => b.is_active).length
  );
  readonly inactiveCount = computed(
    () => this.brands().filter((b) => !b.is_active).length
  );

  readonly filteredBrands = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();

    return this.brands().filter((item) => {
      const matchesSearch =
        !search ||
        item.brand_name.toLowerCase().includes(search) ||
        item.brand_code.toLowerCase().includes(search);
      const matchesStatus =
        !status ||
        (status === 'active' && item.is_active) ||
        (status === 'inactive' && !item.is_active);

      return matchesSearch && matchesStatus;
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredBrands().length / this.pageSize()))
  );

  readonly paginatedBrands = computed(() => {
    const safePage = Math.min(this.currentPage(), this.totalPages());
    const start = (safePage - 1) * this.pageSize();
    return this.filteredBrands().slice(start, start + this.pageSize());
  });

  readonly form = this.fb.nonNullable.group({
    brand_code: [
      '',
      [
        Validators.required,
        Validators.maxLength(50),
        Validators.pattern(/^[A-Za-z0-9_-]+$/),
      ],
    ],
    brand_name: ['', [Validators.required, Validators.maxLength(150)]],
    description: [''],
    is_active: [true],
  });

  ngOnInit(): void {
    this.loadBrands();
  }

  getLogoUrl(path: string): string {
    return this.brandService.resolveLogoUrl(path);
  }

  loadBrands(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.brandService
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (rows) => this.brands.set(rows),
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
    this.selectedBrand.set(null);
    this.clearFileSelection();
    this.drawerError.set(null);
    this.form.enable();
    this.form.reset({
      brand_code: '',
      brand_name: '',
      description: '',
      is_active: true,
    });
    this.drawerOpen.set(true);

    this.brandService
      .getNextCode()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          if (
            this.drawerMode() === 'create' &&
            !this.form.controls.brand_code.value
          ) {
            this.form.patchValue({ brand_code: code });
          }
        },
      });
  }

  openViewDrawer(item: Brand): void {
    this.populateDrawer(item, 'view');
    this.form.disable();
  }

  openEditDrawer(item: Brand): void {
    this.populateDrawer(item, 'edit');
    this.form.enable();
  }

  closeDrawer(): void {
    if (!this.saving()) {
      this.clearFileSelection();
      this.drawerOpen.set(false);
      this.drawerError.set(null);
    }
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.drawerError.set(null);

    if (!file) return;

    if (
      !ALLOWED_EXT_REGEX.test(file.name) ||
      (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase()))
    ) {
      this.drawerError.set(
        'Only JPG, JPEG, PNG, and WEBP logo files are allowed.'
      );
      input.value = '';
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      this.drawerError.set('Brand logo size must be 5 MB or smaller.');
      input.value = '';
      return;
    }

    this.clearFileSelection();
    this.selectedFile.set(file);
    this.localPreviewUrl.set(URL.createObjectURL(file));
    input.value = '';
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
    const payload: BrandPayload = {
      brand_code: raw.brand_code.trim().toUpperCase(),
      brand_name: raw.brand_name.trim(),
      description: raw.description.trim(),
      is_active: Boolean(raw.is_active),
      file: this.selectedFile(),
    };

    this.saving.set(true);
    this.drawerError.set(null);

    const mode = this.drawerMode();
    const targetId = this.selectedBrand()?.id;

    const req$ =
      mode === 'edit' && targetId
        ? this.brandService.update(targetId, payload)
        : this.brandService.create(payload);

    req$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: () => {
          this.clearFileSelection();
          this.drawerOpen.set(false);
          this.showToast(
            'success',
            mode === 'edit'
              ? 'Brand updated successfully.'
              : 'Brand created successfully.'
          );
          this.loadBrands();
        },
        error: (err: Error) => this.drawerError.set(err.message),
      });
  }

  confirmDelete(item: Brand): void {
    this.brandToDelete.set(item);
    this.deleteError.set(null);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    this.deleteDialogOpen.set(false);
    this.brandToDelete.set(null);
    this.deleteError.set(null);
  }

  executeDelete(): void {
    const target = this.brandToDelete();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.brandService
      .remove(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteDialogOpen.set(false);
          this.brandToDelete.set(null);
          this.showToast('success', `Brand "${target.brand_name}" deleted.`);
          this.loadBrands();
        },
        error: (err: Error) => this.deleteError.set(err.message),
      });
  }

  private populateDrawer(item: Brand, mode: 'edit' | 'view'): void {
    this.drawerMode.set(mode);
    this.selectedBrand.set(item);
    this.clearFileSelection();
    this.drawerError.set(null);

    this.form.reset({
      brand_code: item.brand_code,
      brand_name: item.brand_name,
      description: item.description,
      is_active: item.is_active,
    });
    this.drawerOpen.set(true);
  }

  private clearFileSelection(): void {
    const preview = this.localPreviewUrl();
    if (preview) {
      URL.revokeObjectURL(preview);
    }
    this.localPreviewUrl.set(null);
    this.selectedFile.set(null);
  }

  private showToast(type: 'success' | 'error', text: string): void {
    this.notification.set({ type, text });
    setTimeout(() => {
      this.notification.set(null);
    }, 4500);
  }
}
