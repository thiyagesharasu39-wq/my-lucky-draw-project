import { CommonModule, DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import {
  ProductCategory,
  ProductCategoryService,
} from '../services/product-category.service';

@Component({
  selector: 'app-product-categories',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    ConfirmDialogComponent,
  ],
  templateUrl: './product-categories.component.html',
  styleUrl: './product-categories.component.scss',
})
export class ProductCategoriesComponent implements OnInit {
  private readonly categoryService = inject(ProductCategoryService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = signal<ProductCategory[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notification = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters
  readonly searchTerm = signal('');
  readonly statusFilter = signal('');
  readonly parentFilter = signal('');

  // Drawer state
  readonly drawerOpen = signal(false);
  readonly drawerMode = signal<'create' | 'edit' | 'view'>('create');
  readonly selectedCategory = signal<ProductCategory | null>(null);
  readonly saving = signal(false);
  readonly drawerError = signal<string | null>(null);

  // Delete confirmation state
  readonly deleteDialogOpen = signal(false);
  readonly categoryToDelete = signal<ProductCategory | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  // Summary metrics
  readonly totalCount = computed(() => this.categories().length);
  readonly activeCount = computed(
    () => this.categories().filter((c) => c.status === 'Active').length
  );
  readonly inactiveCount = computed(
    () => this.categories().filter((c) => c.status === 'Inactive').length
  );
  readonly parentCount = computed(
    () => this.categories().filter((c) => c.parent_id === null).length
  );

  // Filtered list
  readonly filteredCategories = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();
    const parent = this.parentFilter();

    return this.categories().filter((cat) => {
      const matchesSearch =
        !search ||
        cat.category_name.toLowerCase().includes(search) ||
        cat.category_code.toLowerCase().includes(search);

      const matchesStatus = !status || cat.status === status;

      const matchesParent =
        !parent ||
        (parent === 'root' && cat.parent_id === null) ||
        String(cat.parent_id) === parent;

      return matchesSearch && matchesStatus && matchesParent;
    });
  });

  // Parent dropdown options (exclude self when editing)
  readonly parentOptions = computed(() => {
    const editingId = this.selectedCategory()?.id;
    return this.categories().filter((c) => c.id !== editingId);
  });

  readonly form = this.fb.nonNullable.group({
    category_code: ['', [Validators.required]],
    category_name: ['', [Validators.required, Validators.maxLength(150)]],
    parent_id: [null as number | null],
    description: [''],
    status: ['Active' as 'Active' | 'Inactive', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.categoryService
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (data) => this.categories.set(data),
        error: (err) => {
          this.errorMessage.set(
            err?.error?.message || 'Failed to load product categories.'
          );
        },
      });
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.statusFilter.set('');
    this.parentFilter.set('');
  }

  openCreateDrawer(): void {
    this.drawerMode.set('create');
    this.selectedCategory.set(null);
    this.drawerError.set(null);
    this.form.reset({
      category_code: '',
      category_name: '',
      parent_id: null,
      description: '',
      status: 'Active',
    });
    this.form.enable();
    this.drawerOpen.set(true);

    this.categoryService
      .getNextCode()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          if (this.drawerMode() === 'create') {
            this.form.patchValue({ category_code: code });
          }
        },
      });
  }

  openEditDrawer(cat: ProductCategory): void {
    this.drawerMode.set('edit');
    this.selectedCategory.set(cat);
    this.drawerError.set(null);
    this.form.reset({
      category_code: cat.category_code,
      category_name: cat.category_name,
      parent_id: cat.parent_id,
      description: cat.description || '',
      status: cat.status,
    });
    this.form.enable();
    this.drawerOpen.set(true);
  }

  openViewDrawer(cat: ProductCategory): void {
    this.drawerMode.set('view');
    this.selectedCategory.set(cat);
    this.drawerError.set(null);
    this.form.reset({
      category_code: cat.category_code,
      category_name: cat.category_name,
      parent_id: cat.parent_id,
      description: cat.description || '',
      status: cat.status,
    });
    this.form.disable();
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    if (!this.saving()) {
      this.drawerOpen.set(false);
    }
  }

  saveCategory(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const selectedId = this.selectedCategory()?.id;

    if (
      this.drawerMode() === 'edit' &&
      raw.parent_id !== null &&
      Number(raw.parent_id) === selectedId
    ) {
      this.drawerError.set('A category cannot be its own parent.');
      return;
    }

    this.saving.set(true);
    this.drawerError.set(null);

    const payload = {
      category_code: raw.category_code,
      category_name: raw.category_name.trim(),
      parent_id: raw.parent_id ? Number(raw.parent_id) : null,
      description: raw.description?.trim() || '',
      status: raw.status,
    };

    const request$ =
      this.drawerMode() === 'create'
        ? this.categoryService.create(payload)
        : this.categoryService.update(selectedId!, payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: () => {
          this.drawerOpen.set(false);
          this.showNotification(
            'success',
            this.drawerMode() === 'create'
              ? 'Category created successfully.'
              : 'Category updated successfully.'
          );
          this.loadCategories();
        },
        error: (err) => {
          this.drawerError.set(
            err?.error?.message || 'Failed to save category. Please try again.'
          );
        },
      });
  }

  confirmDelete(cat: ProductCategory): void {
    this.categoryToDelete.set(cat);
    this.deleteError.set(null);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    this.deleteDialogOpen.set(false);
    this.categoryToDelete.set(null);
  }

  executeDelete(): void {
    const cat = this.categoryToDelete();
    if (!cat) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.categoryService
      .delete(cat.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteDialogOpen.set(false);
          this.categoryToDelete.set(null);
          this.showNotification('success', `Category "${cat.category_name}" deleted.`);
          this.loadCategories();
        },
        error: (err) => {
          this.deleteError.set(
            err?.error?.message || 'Unable to delete category.'
          );
        },
      });
  }

  private showNotification(type: 'success' | 'error', text: string): void {
    this.notification.set({ type, text });
    setTimeout(() => {
      if (this.notification()?.text === text) {
        this.notification.set(null);
      }
    }, 4000);
  }
}
