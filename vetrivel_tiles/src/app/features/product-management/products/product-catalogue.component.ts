import { CommonModule } from '@angular/common';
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
import { Product, ProductService } from '../services/product.service';

@Component({
  selector: 'app-product-catalogue',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
  ],
  templateUrl: './product-catalogue.component.html',
  styleUrl: './product-catalogue.component.scss',
})
export class ProductCatalogueComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(ProductCategoryService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly products = signal<Product[]>([]);
  readonly activeCategories = signal<ProductCategory[]>([]);
  readonly allCategoriesCount = signal(0);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notification = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters
  readonly searchTerm = signal('');
  readonly categoryFilter = signal('');
  readonly brandFilter = signal('');
  readonly statusFilter = signal('');

  // Drawer state
  readonly drawerOpen = signal(false);
  readonly drawerMode = signal<'create' | 'edit' | 'view'>('create');
  readonly selectedProduct = signal<Product | null>(null);
  readonly saving = signal(false);
  readonly drawerError = signal<string | null>(null);

  // Delete confirmation
  readonly deleteDialogOpen = signal(false);
  readonly productToDelete = signal<Product | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  // Summary metrics
  readonly totalProducts = computed(() => this.products().length);
  readonly activeProducts = computed(
    () => this.products().filter((p) => p.status === 'Active').length
  );
  readonly inactiveProducts = computed(
    () => this.products().filter((p) => p.status === 'Inactive').length
  );

  // Distinct brands for filter
  readonly availableBrands = computed(() => {
    const brands = new Set(
      this.products()
        .map((p) => p.brand)
        .filter((b): b is string => Boolean(b && b.trim()))
    );
    return Array.from(brands).sort();
  });

  // Filtered products
  readonly filteredProducts = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const catId = this.categoryFilter();
    const brand = this.brandFilter();
    const status = this.statusFilter();

    return this.products().filter((prod) => {
      const matchesSearch =
        !search ||
        prod.product_name.toLowerCase().includes(search) ||
        prod.product_code.toLowerCase().includes(search);

      const matchesCategory = !catId || String(prod.category_id) === catId;
      const matchesBrand = !brand || prod.brand === brand;
      const matchesStatus = !status || prod.status === status;

      return matchesSearch && matchesCategory && matchesBrand && matchesStatus;
    });
  });

  readonly tilesTypes = ['VITRIFIED TILES', 'SEMI VITRIFIED', 'CERAMIC TILES'] as const;

  readonly form = this.fb.nonNullable.group({
    product_code: ['', [Validators.required]],
    product_name: ['', [Validators.required, Validators.maxLength(200)]],
    category_id: [null as number | null, [Validators.required]],
    brand: ['Vetrivel'],
    tiles_type: [''],
    description: [''],
    status: ['Active' as 'Active' | 'Inactive', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
  }

  loadProducts(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.productService
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (data) => this.products.set(data),
        error: (err) => {
          this.errorMessage.set(err?.error?.message || 'Failed to load products.');
        },
      });
  }

  loadCategories(): void {
    this.categoryService
      .getActive()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cats) => this.activeCategories.set(cats),
      });

    this.categoryService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cats) => this.allCategoriesCount.set(cats.length),
      });
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.categoryFilter.set('');
    this.brandFilter.set('');
    this.statusFilter.set('');
  }

  getTileSwatchStyle(product: Product): Record<string, string> {
    const name = product.product_name.toLowerCase();
    if (name.includes('black') || name.includes('granite')) {
      return {
        background: 'linear-gradient(135deg, #1e293b 0%, #334155 50%, #0f172a 100%)',
      };
    }
    if (name.includes('wood') || name.includes('oak')) {
      return {
        background: 'linear-gradient(135deg, #b45309 0%, #d97706 50%, #92400e 100%)',
      };
    }
    if (name.includes('grey') || name.includes('anti-skid')) {
      return {
        background: 'linear-gradient(135deg, #64748b 0%, #94a3b8 50%, #475569 100%)',
      };
    }
    return {
      background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 50%, #f1f5f9 100%)',
    };
  }

  openCreateDrawer(): void {
    this.drawerMode.set('create');
    this.selectedProduct.set(null);
    this.drawerError.set(null);
    this.form.reset({
      product_code: '',
      product_name: '',
      category_id: this.activeCategories()[0]?.id ?? null,
      brand: 'Vetrivel',
      tiles_type: '',
      description: '',
      status: 'Active',
    });
    this.form.enable();
    this.drawerOpen.set(true);

    this.productService
      .getNextCode()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          if (this.drawerMode() === 'create') {
            this.form.patchValue({ product_code: code });
          }
        },
      });
  }

  openEditDrawer(prod: Product): void {
    this.drawerMode.set('edit');
    this.selectedProduct.set(prod);
    this.drawerError.set(null);
    this.form.reset({
      product_code: prod.product_code,
      product_name: prod.product_name,
      category_id: prod.category_id,
      brand: prod.brand || 'Vetrivel',
      tiles_type: prod.tiles_type || '',
      description: prod.description || '',
      status: prod.status,
    });
    this.form.enable();
    this.drawerOpen.set(true);
  }

  openViewDrawer(prod: Product): void {
    this.drawerMode.set('view');
    this.selectedProduct.set(prod);
    this.drawerError.set(null);
    this.form.reset({
      product_code: prod.product_code,
      product_name: prod.product_name,
      category_id: prod.category_id,
      brand: prod.brand || 'Vetrivel',
      tiles_type: prod.tiles_type || '',
      description: prod.description || '',
      status: prod.status,
    });
    this.form.disable();
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    if (!this.saving()) {
      this.drawerOpen.set(false);
    }
  }

  saveProduct(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    if (!raw.category_id) {
      this.drawerError.set('Please select an active category.');
      return;
    }

    this.saving.set(true);
    this.drawerError.set(null);

    const payload = {
      product_code: raw.product_code.trim(),
      product_name: raw.product_name.trim(),
      category_id: Number(raw.category_id),
      brand: raw.brand?.trim() || 'Vetrivel',
      tiles_type: raw.tiles_type?.trim() || '',
      description: raw.description?.trim() || '',
      status: raw.status,
    };

    const request$ =
      this.drawerMode() === 'create'
        ? this.productService.create(payload)
        : this.productService.update(this.selectedProduct()!.id, payload);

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
              ? 'Product created successfully.'
              : 'Product updated successfully.'
          );
          this.loadProducts();
        },
        error: (err) => {
          this.drawerError.set(
            err?.error?.message || 'Failed to save product. Please try again.'
          );
        },
      });
  }

  confirmDelete(prod: Product): void {
    this.productToDelete.set(prod);
    this.deleteError.set(null);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    this.deleteDialogOpen.set(false);
    this.productToDelete.set(null);
  }

  executeDelete(): void {
    const prod = this.productToDelete();
    if (!prod) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.productService
      .delete(prod.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteDialogOpen.set(false);
          this.productToDelete.set(null);
          this.showNotification('success', `Product "${prod.product_name}" deleted.`);
          this.loadProducts();
        },
        error: (err) => {
          this.deleteError.set(err?.error?.message || 'Unable to delete product.');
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
