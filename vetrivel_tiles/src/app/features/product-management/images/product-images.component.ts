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
  ProductImage,
  ProductImageService,
} from '../services/product-image.service';
import { Product, ProductService } from '../services/product.service';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_EXT_REGEX = /\.(jpg|jpeg|png|webp)$/i;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export interface PendingUploadFile {
  file: File;
  previewUrl: string;
  sizeLabel: string;
}

@Component({
  selector: 'app-product-images',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
  ],
  templateUrl: './product-images.component.html',
  styleUrl: './product-images.component.scss',
})
export class ProductImagesComponent implements OnInit {
  private readonly imageService = inject(ProductImageService);
  private readonly productService = inject(ProductService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly images = signal<ProductImage[]>([]);
  readonly products = signal<Product[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notification = signal<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters
  readonly searchTerm = signal('');
  readonly productFilter = signal('');
  readonly statusFilter = signal('');

  // Upload drawer
  readonly uploadDrawerOpen = signal(false);
  readonly uploadProductId = signal<number | null>(null);
  readonly pendingFiles = signal<PendingUploadFile[]>([]);
  readonly uploadError = signal<string | null>(null);
  readonly uploading = signal(false);

  // Edit drawer
  readonly editDrawerOpen = signal(false);
  readonly editingImage = signal<ProductImage | null>(null);
  readonly editSaving = signal(false);
  readonly editError = signal<string | null>(null);

  // Preview modal
  readonly previewImage = signal<ProductImage | null>(null);

  // Delete dialog
  readonly deleteDialogOpen = signal(false);
  readonly imageToDelete = signal<ProductImage | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  readonly editForm = this.fb.nonNullable.group({
    image_name: ['', [Validators.required, Validators.maxLength(255)]],
    display_order: [0, [Validators.required, Validators.min(0)]],
    is_active: [true],
  });

  readonly filteredImages = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const prodId = this.productFilter();
    const status = this.statusFilter();

    return this.images().filter((img) => {
      const matchesProduct = !prodId || String(img.product_id) === prodId;
      const matchesSearch =
        !search ||
        img.image_name.toLowerCase().includes(search) ||
        (img.product_name ?? '').toLowerCase().includes(search) ||
        (img.product_code ?? '').toLowerCase().includes(search);
      const matchesStatus =
        !status ||
        (status === 'active' && img.is_active) ||
        (status === 'inactive' && !img.is_active);

      return matchesProduct && matchesSearch && matchesStatus;
    });
  });

  readonly totalCount = computed(() => this.images().length);
  readonly primaryCount = computed(
    () => this.images().filter((img) => img.is_primary).length
  );
  readonly activeCount = computed(
    () => this.images().filter((img) => img.is_active).length
  );

  ngOnInit(): void {
    this.loadProducts();
    this.loadImages();
  }

  getImageUrl(imagePath: string): string {
    return this.imageService.resolveImageUrl(imagePath);
  }

  loadProducts(): void {
    this.productService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.products.set(list),
      });
  }

  loadImages(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.imageService
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (rows) => this.images.set(rows),
        error: (err: Error) => this.errorMessage.set(err.message),
      });
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.productFilter.set('');
    this.statusFilter.set('');
  }

  openUploadDrawer(): void {
    const selectedFilterId = Number(this.productFilter());
    const defaultId =
      Number.isInteger(selectedFilterId) && selectedFilterId > 0
        ? selectedFilterId
        : (this.products()[0]?.id ?? null);

    this.uploadProductId.set(defaultId);
    this.clearPendingFiles();
    this.uploadError.set(null);
    this.uploadDrawerOpen.set(true);
  }

  closeUploadDrawer(): void {
    if (!this.uploading()) {
      this.clearPendingFiles();
      this.uploadDrawerOpen.set(false);
    }
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.uploadError.set(null);

    if (files.length === 0) return;

    const accepted: PendingUploadFile[] = [];
    for (const file of files) {
      if (
        !ALLOWED_EXT_REGEX.test(file.name) ||
        (file.type && !ALLOWED_TYPES.has(file.type.toLowerCase()))
      ) {
        this.uploadError.set(
          `"${file.name}" is invalid. Only JPG, JPEG, PNG, and WEBP files are allowed.`
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        this.uploadError.set(
          `"${file.name}" exceeds the 5 MB file size limit.`
        );
        continue;
      }

      accepted.push({
        file,
        previewUrl: URL.createObjectURL(file),
        sizeLabel: `${(file.size / 1024).toFixed(0)} KB`,
      });
    }

    this.pendingFiles.update((prev) => [...prev, ...accepted]);
    input.value = '';
  }

  removePendingFile(index: number): void {
    this.pendingFiles.update((list) => {
      const target = list[index];
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return list.filter((_, i) => i !== index);
    });
  }

  submitUpload(): void {
    const productId = this.uploadProductId();
    const files = this.pendingFiles().map((item) => item.file);

    if (!productId) {
      this.uploadError.set('Please select a product.');
      return;
    }
    if (files.length === 0) {
      this.uploadError.set('Please select at least one valid image.');
      return;
    }

    this.uploading.set(true);
    this.uploadError.set(null);

    this.imageService
      .upload(productId, files)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.uploading.set(false))
      )
      .subscribe({
        next: (created) => {
          this.clearPendingFiles();
          this.uploadDrawerOpen.set(false);
          this.showToast(
            'success',
            `${created.length} image(s) uploaded successfully.`
          );
          this.loadImages();
        },
        error: (err: Error) => this.uploadError.set(err.message),
      });
  }

  openPreview(img: ProductImage): void {
    this.previewImage.set(img);
  }

  closePreview(): void {
    this.previewImage.set(null);
  }

  openEditDrawer(img: ProductImage): void {
    this.editingImage.set(img);
    this.editError.set(null);
    this.editForm.reset({
      image_name: img.image_name,
      display_order: img.display_order,
      is_active: img.is_active,
    });
    this.editDrawerOpen.set(true);
  }

  closeEditDrawer(): void {
    if (!this.editSaving()) {
      this.editDrawerOpen.set(false);
    }
  }

  saveEdit(): void {
    const target = this.editingImage();
    if (!target || this.editForm.invalid || this.editSaving()) {
      this.editForm.markAllAsTouched();
      return;
    }

    const raw = this.editForm.getRawValue();
    this.editSaving.set(true);
    this.editError.set(null);

    this.imageService
      .update(target.id, {
        image_name: raw.image_name.trim(),
        display_order: Number(raw.display_order),
        is_active: Boolean(raw.is_active),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.editSaving.set(false))
      )
      .subscribe({
        next: () => {
          this.editDrawerOpen.set(false);
          this.showToast('success', 'Image details updated.');
          this.loadImages();
        },
        error: (err: Error) => this.editError.set(err.message),
      });
  }

  onSetPrimary(img: ProductImage): void {
    this.imageService
      .setPrimary(img.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.showToast(
            'success',
            `"${img.image_name}" set as primary image.`
          );
          this.loadImages();
        },
        error: (err: Error) => this.showToast('error', err.message),
      });
  }

  moveImage(img: ProductImage, direction: -1 | 1): void {
    const productImages = this.images().filter(
      (item) => item.product_id === img.product_id
    );
    const index = productImages.findIndex((item) => item.id === img.id);
    const targetIndex = index + direction;

    if (index < 0 || targetIndex < 0 || targetIndex >= productImages.length) {
      return;
    }

    const reordered = [...productImages];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    this.imageService
      .reorder(
        img.product_id,
        reordered.map((item) => item.id)
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.showToast('success', 'Image display order updated.');
          this.loadImages();
        },
        error: (err: Error) => this.showToast('error', err.message),
      });
  }

  confirmDelete(img: ProductImage): void {
    this.imageToDelete.set(img);
    this.deleteError.set(null);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    this.deleteDialogOpen.set(false);
    this.imageToDelete.set(null);
    this.deleteError.set(null);
  }

  executeDelete(): void {
    const target = this.imageToDelete();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.imageService
      .remove(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteDialogOpen.set(false);
          this.imageToDelete.set(null);
          this.showToast('success', 'Image deleted.');
          this.loadImages();
        },
        error: (err: Error) => this.deleteError.set(err.message),
      });
  }

  private clearPendingFiles(): void {
    for (const item of this.pendingFiles()) {
      URL.revokeObjectURL(item.previewUrl);
    }
    this.pendingFiles.set([]);
  }

  private showToast(type: 'success' | 'error', text: string): void {
    this.notification.set({ type, text });
    setTimeout(() => {
      this.notification.set(null);
    }, 4500);
  }
}
