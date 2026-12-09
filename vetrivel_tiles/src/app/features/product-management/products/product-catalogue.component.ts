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
import { catchError, finalize, forkJoin, of, switchMap } from 'rxjs';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import {
  AttributeService,
  TileAttributeDetail,
} from '../services/attribute.service';
import { Brand, BrandService } from '../services/brand.service';
import {
  ProductCategory,
  ProductCategoryService,
} from '../services/product-category.service';
import {
  ProductImage,
  ProductImageService,
} from '../services/product-image.service';
import {
  Product,
  ProductAttributeSelection,
  ProductPayload,
  ProductService,
} from '../services/product.service';
import {
  TextureAsset,
  TextureAssetService,
} from '../services/texture-asset.service';
import { TileSize, TileSizeService } from '../services/tile-size.service';
import { UnitOfMeasurement, UomService } from '../services/uom.service';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_IMAGE_EXT = /\.(jpg|jpeg|png|webp)$/i;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface PendingProductImage {
  file: File;
  previewUrl: string;
  sizeLabel: string;
}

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
  private readonly brandService = inject(BrandService);
  private readonly uomService = inject(UomService);
  private readonly attributeService = inject(AttributeService);
  private readonly tileSizeService = inject(TileSizeService);
  private readonly textureService = inject(TextureAssetService);
  private readonly productImageService = inject(ProductImageService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly products = signal<Product[]>([]);
  readonly activeCategories = signal<ProductCategory[]>([]);
  readonly allCategoriesCount = signal(0);
  readonly activeBrands = signal<Brand[]>([]);
  readonly activeUoms = signal<UnitOfMeasurement[]>([]);
  readonly attributeDefs = signal<TileAttributeDetail[]>([]);
  readonly activeSizes = signal<TileSize[]>([]);
  readonly activeTextures = signal<TextureAsset[]>([]);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notification = signal<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters
  readonly searchTerm = signal('');
  readonly categoryFilter = signal('');
  readonly brandFilter = signal('');
  readonly statusFilter = signal('');

  // Drawer & Master Selection State
  readonly drawerOpen = signal(false);
  readonly drawerMode = signal<'create' | 'edit' | 'view'>('create');
  readonly selectedProduct = signal<Product | null>(null);
  readonly detailLoading = signal(false);
  readonly saving = signal(false);
  readonly drawerError = signal<string | null>(null);

  readonly selectedAttrValues = signal<Record<number, number | null>>({});
  readonly selectedSizeIds = signal<number[]>([]);
  readonly selectedTextureIds = signal<number[]>([]);
  readonly existingImages = signal<ProductImage[]>([]);
  readonly pendingImages = signal<PendingProductImage[]>([]);
  readonly pendingPrimaryIndex = signal<number>(0);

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

  readonly form = this.fb.nonNullable.group({
    product_code: ['', [Validators.required]],
    product_name: ['', [Validators.required, Validators.maxLength(200)]],
    category_id: [null as number | null, [Validators.required]],
    brand_id: [null as number | null],
    uom_id: [null as number | null],
    description: [''],
    purchase_price: [0, [Validators.required, Validators.min(0)]],
    selling_price: [0, [Validators.required, Validators.min(0)]],
    status: ['Active' as 'Active' | 'Inactive', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadProducts();
    this.loadMasterData();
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
          this.errorMessage.set(
            err?.error?.message || 'Failed to load products.'
          );
        },
      });
  }

  loadMasterData(): void {
    this.categoryService
      .getActive()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (cats) => this.activeCategories.set(cats) });

    this.categoryService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (cats) => this.allCategoriesCount.set(cats.length) });

    this.brandService
      .getAll({ status: 'active' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (brands) => this.activeBrands.set(brands) });

    this.uomService
      .getAll({ status: 'active' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (uoms) => this.activeUoms.set(uoms) });

    this.tileSizeService
      .getAll({ status: 'active' })
      .pipe(
        catchError(() => of([])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({ next: (sizes) => this.activeSizes.set(sizes) });

    this.textureService
      .getAll({ status: 'active' })
      .pipe(
        catchError(() => of([])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({ next: (textures) => this.activeTextures.set(textures) });

    this.loadActiveAttributeDefs();
  }

  private loadActiveAttributeDefs(): void {
    this.attributeService
      .getAll({ status: 'active' })
      .pipe(
        switchMap((attrs) =>
          attrs.length > 0
            ? forkJoin(
                attrs.map((a) =>
                  this.attributeService
                    .getById(a.id)
                    .pipe(catchError(() => of(null)))
                )
              )
            : of([] as (TileAttributeDetail | null)[])
        ),
        catchError(() => of([] as (TileAttributeDetail | null)[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (details) =>
          this.attributeDefs.set(
            details.filter((d): d is TileAttributeDetail => d !== null)
          ),
      });
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.categoryFilter.set('');
    this.brandFilter.set('');
    this.statusFilter.set('');
  }

  resolveImageUrl(path: string): string {
    return this.productImageService.resolveImageUrl(path);
  }

  resolveTextureUrl(path: string): string {
    return this.textureService.resolveTextureUrl(path);
  }

  getTileSwatchStyle(product: Product): Record<string, string> {
    const name = product.product_name.toLowerCase();
    if (name.includes('black') || name.includes('granite')) {
      return {
        background:
          'linear-gradient(135deg, #1e293b 0%, #334155 50%, #0f172a 100%)',
      };
    }
    if (name.includes('wood') || name.includes('oak')) {
      return {
        background:
          'linear-gradient(135deg, #b45309 0%, #d97706 50%, #92400e 100%)',
      };
    }
    if (name.includes('grey') || name.includes('anti-skid')) {
      return {
        background:
          'linear-gradient(135deg, #64748b 0%, #94a3b8 50%, #475569 100%)',
      };
    }
    return {
      background:
        'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 50%, #f1f5f9 100%)',
    };
  }

  openCreateDrawer(): void {
    this.ensureSpecsAndSizesLoaded();
    this.drawerMode.set('create');
    this.selectedProduct.set(null);
    this.drawerError.set(null);
    this.selectedAttrValues.set({});
    this.selectedSizeIds.set([]);
    this.selectedTextureIds.set([]);
    this.existingImages.set([]);
    this.clearPendingImages();
    this.pendingPrimaryIndex.set(0);

    this.form.reset({
      product_code: '',
      product_name: '',
      category_id: this.activeCategories()[0]?.id ?? null,
      brand_id: this.activeBrands()[0]?.id ?? null,
      uom_id: this.activeUoms()[0]?.id ?? null,
      description: '',
      purchase_price: 0,
      selling_price: 0,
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
    this.openExistingDrawer(prod, 'edit');
    this.form.enable();
  }

  openViewDrawer(prod: Product): void {
    this.openExistingDrawer(prod, 'view');
    this.form.disable();
  }

  closeDrawer(): void {
    if (!this.saving()) {
      this.clearPendingImages();
      this.drawerOpen.set(false);
    }
  }

  compareIds = (a: unknown, b: unknown): boolean => {
    if (a === null || a === undefined || b === null || b === undefined) {
      return a === b;
    }
    return Number(a) === Number(b);
  };

  setAttributeValue(attributeId: number, rawValue: unknown): void {
    const valId = rawValue ? Number(rawValue) : null;
    this.selectedAttrValues.update((map) => ({
      ...map,
      [attributeId]: valId && !Number.isNaN(valId) ? valId : null,
    }));
  }

  isSizeSelected(sizeId: number): boolean {
    const target = Number(sizeId);
    return this.selectedSizeIds().some((id) => Number(id) === target);
  }

  toggleSize(sizeId: number): void {
    if (this.drawerMode() === 'view') return;
    const target = Number(sizeId);
    this.selectedSizeIds.update((ids) =>
      ids.some((id) => Number(id) === target)
        ? ids.filter((id) => Number(id) !== target)
        : [...ids, target]
    );
  }

  isTextureSelected(textureId: number): boolean {
    const target = Number(textureId);
    return this.selectedTextureIds().some((id) => Number(id) === target);
  }

  toggleTexture(textureId: number): void {
    if (this.drawerMode() === 'view') return;
    const target = Number(textureId);
    this.selectedTextureIds.update((ids) =>
      ids.some((id) => Number(id) === target)
        ? ids.filter((id) => Number(id) !== target)
        : [...ids, target]
    );
  }

  onProductImagesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.drawerError.set(null);

    if (files.length === 0) return;

    const accepted: PendingProductImage[] = [];
    for (const file of files) {
      if (
        !ALLOWED_IMAGE_EXT.test(file.name) ||
        (file.type && !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase()))
      ) {
        this.drawerError.set(
          `"${file.name}" is invalid. Only JPG, JPEG, PNG, and WEBP images are allowed.`
        );
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        this.drawerError.set(
          `"${file.name}" exceeds the 5 MB image size limit.`
        );
        continue;
      }
      accepted.push({
        file,
        previewUrl: URL.createObjectURL(file),
        sizeLabel: `${(file.size / 1024).toFixed(0)} KB`,
      });
    }

    this.pendingImages.update((prev) => [...prev, ...accepted]);
    input.value = '';
  }

  removePendingImage(index: number): void {
    this.pendingImages.update((list) => {
      const target = list[index];
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const next = list.filter((_, i) => i !== index);
      if (this.pendingPrimaryIndex() >= next.length) {
        this.pendingPrimaryIndex.set(0);
      }
      return next;
    });
  }

  onSetExistingPrimary(img: ProductImage): void {
    this.productImageService
      .setPrimary(img.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.existingImages.update((list) =>
            list.map((item) => ({ ...item, is_primary: item.id === img.id }))
          );
          this.loadProducts();
        },
        error: (err: Error) => this.drawerError.set(err.message),
      });
  }

  onDeleteExistingImage(img: ProductImage): void {
    this.productImageService
      .remove(img.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.existingImages.update((list) =>
            list.filter((item) => item.id !== img.id)
          );
          this.loadProducts();
        },
        error: (err: Error) => this.drawerError.set(err.message),
      });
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

    const attributeValues: ProductAttributeSelection[] = Object.entries(
      this.selectedAttrValues()
    )
      .filter(([, valId]) => valId !== null && valId !== undefined)
      .map(([attrId, valId]) => ({
        attribute_id: Number(attrId),
        attribute_value_id: Number(valId),
      }));

    const selectedBrand = this.activeBrands().find(
      (b) => b.id === raw.brand_id
    );

    const payload: ProductPayload = {
      product_code: raw.product_code.trim(),
      product_name: raw.product_name.trim(),
      category_id: Number(raw.category_id),
      brand_id: raw.brand_id ? Number(raw.brand_id) : null,
      brand: selectedBrand?.brand_name ?? this.selectedProduct()?.brand ?? 'Vetrivel',
      uom_id: raw.uom_id ? Number(raw.uom_id) : null,
      description: raw.description?.trim() || '',
      purchase_price: Number(raw.purchase_price) || 0,
      selling_price: Number(raw.selling_price) || 0,
      status: raw.status,
      attribute_values: attributeValues,
      size_ids: this.selectedSizeIds(),
      texture_ids: this.selectedTextureIds(),
    };

    this.saving.set(true);
    this.drawerError.set(null);

    const mode = this.drawerMode();
    const request$ =
      mode === 'create'
        ? this.productService.create(payload)
        : this.productService.update(this.selectedProduct()!.id, payload);

    request$
      .pipe(
        switchMap((savedProduct) => {
          const filesToUpload = this.pendingImages().map((p) => p.file);
          if (filesToUpload.length === 0) {
            return of(savedProduct);
          }
          return this.productImageService
            .upload(savedProduct.id, filesToUpload)
            .pipe(
              switchMap((uploaded) => {
                const chosenIdx = this.pendingPrimaryIndex();
                const targetPrimary = uploaded[chosenIdx];
                if (
                  targetPrimary &&
                  !targetPrimary.is_primary &&
                  this.existingImages().length === 0
                ) {
                  return this.productImageService
                    .setPrimary(targetPrimary.id)
                    .pipe(switchMap(() => of(savedProduct)));
                }
                return of(savedProduct);
              })
            );
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: () => {
          this.clearPendingImages();
          this.drawerOpen.set(false);
          this.showNotification(
            'success',
            mode === 'create'
              ? 'Product created successfully.'
              : 'Product updated successfully.'
          );
          this.loadProducts();
        },
        error: (err) => {
          this.drawerError.set(
            err?.error?.message ||
              err?.message ||
              'Failed to save product. Please try again.'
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
          this.showNotification(
            'success',
            `Product "${prod.product_name}" deleted.`
          );
          this.loadProducts();
        },
        error: (err) => {
          this.deleteError.set(
            err?.error?.message || 'Unable to delete product.'
          );
        },
      });
  }

  private ensureSpecsAndSizesLoaded(): void {
    if (this.activeSizes().length === 0) {
      this.tileSizeService
        .getAll({ status: 'active' })
        .pipe(
          catchError(() => of([])),
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe({ next: (sizes) => this.activeSizes.set(sizes) });
    }
    if (this.attributeDefs().length === 0) {
      this.loadActiveAttributeDefs();
    }
  }

  private openExistingDrawer(prod: Product, mode: 'edit' | 'view'): void {
    this.ensureSpecsAndSizesLoaded();
    this.drawerMode.set(mode);
    this.selectedProduct.set(prod);
    this.drawerError.set(null);
    this.selectedAttrValues.set({});
    this.selectedSizeIds.set([]);
    this.selectedTextureIds.set([]);
    this.existingImages.set([]);
    this.clearPendingImages();
    this.pendingPrimaryIndex.set(0);

    const matchedBrandId =
      prod.brand_id ??
      this.activeBrands().find(
        (b) => b.brand_name.toLowerCase() === (prod.brand || '').toLowerCase()
      )?.id ??
      null;

    this.form.reset({
      product_code: prod.product_code,
      product_name: prod.product_name,
      category_id: prod.category_id,
      brand_id: matchedBrandId,
      uom_id: prod.uom_id ?? null,
      description: prod.description || '',
      purchase_price: prod.purchase_price ?? 0,
      selling_price: prod.selling_price ?? 0,
      status: prod.status,
    });

    this.drawerOpen.set(true);
    this.detailLoading.set(true);

    this.productService
      .getById(prod.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.detailLoading.set(false))
      )
      .subscribe({
        next: (detail) => {
          this.selectedProduct.set(detail);
          const resolvedBrandId =
            detail.brand_id ??
            this.activeBrands().find(
              (b) =>
                b.brand_name.toLowerCase() ===
                (detail.brand || '').toLowerCase()
            )?.id ??
            null;

          this.form.patchValue({
            product_code: detail.product_code,
            product_name: detail.product_name,
            category_id: detail.category_id,
            brand_id: resolvedBrandId,
            uom_id: detail.uom_id ?? null,
            description: detail.description || '',
            purchase_price: detail.purchase_price ?? 0,
            selling_price: detail.selling_price ?? 0,
            status: detail.status,
          });

          const attrMap: Record<number, number | null> = {};
          for (const pair of detail.attribute_values ?? []) {
            attrMap[Number(pair.attribute_id)] = Number(pair.attribute_value_id);
          }
          this.selectedAttrValues.set(attrMap);
          this.selectedSizeIds.set((detail.size_ids ?? []).map(Number));
          this.selectedTextureIds.set((detail.texture_ids ?? []).map(Number));
          this.existingImages.set(detail.images ?? []);
        },
        error: (err) => {
          this.drawerError.set(
            err?.error?.message ||
              err?.message ||
              'Failed to load product details.'
          );
        },
      });
  }

  private clearPendingImages(): void {
    for (const item of this.pendingImages()) {
      URL.revokeObjectURL(item.previewUrl);
    }
    this.pendingImages.set([]);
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
