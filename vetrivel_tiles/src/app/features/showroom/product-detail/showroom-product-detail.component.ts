import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ShowroomProductDetail,
  ShowroomProductImage,
  ShowroomService,
  ShowroomSpecification
} from '../services/showroom.service';

export interface ShowroomSpecDisplay {
  label: string;
  value: string;
}

/**
 * Future showroom extension hooks (do not implement in this phase):
 * - Three.js 3D tile visualization viewer bound to `product().textures` and `product().sizes`
 * - Room-based tile preview simulator
 * - QR code generator for mobile share at the showroom kiosk
 * - Walk-in customer enquiry drawer
 */
@Component({
  selector: 'app-showroom-product-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './showroom-product-detail.component.html',
  styleUrl: './showroom-product-detail.component.scss'
})
export class ShowroomProductDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly showroomService = inject(ShowroomService);
  private readonly destroyRef = inject(DestroyRef);

  readonly product = signal<ShowroomProductDetail | null>(null);
  readonly activeImageIndex = signal(0);
  readonly loading = signal(true);
  readonly errorMessage = signal('');

  readonly galleryImages = computed<ShowroomProductImage[]>(() => {
    const item = this.product();
    if (!item) {
      return [];
    }
    if (item.images && item.images.length > 0) {
      return item.images;
    }
    if (item.image_url) {
      return [
        {
          id: 0,
          image_name: item.product_name,
          image_path: item.image_url,
          is_primary: true,
          display_order: 0
        }
      ];
    }
    return [];
  });

  readonly activeImage = computed<ShowroomProductImage | null>(() => {
    const images = this.galleryImages();
    if (images.length === 0) {
      return null;
    }
    const idx = this.activeImageIndex();
    return images[idx] ?? images[0];
  });

  readonly formattedSpecifications = computed<ShowroomSpecDisplay[]>(() => {
    const item = this.product();
    const specs: ShowroomSpecification[] = item?.specifications ?? [];
    const preferredOrder = ['Material', 'Colour', 'Finish', 'Thickness', 'Surface', 'Usage'];

    const grouped = new Map<string, string[]>();
    for (const spec of specs) {
      const key = (spec.attribute_type || spec.attribute_name || '').trim();
      const val = (spec.value_label || '').trim();
      if (!key || !val) {
        continue;
      }
      const normalizedKey =
        preferredOrder.find((p) => p.toLowerCase() === key.toLowerCase() || key.toLowerCase().includes(p.toLowerCase())) ??
        spec.attribute_name ??
        key;
      const existing = grouped.get(normalizedKey) ?? [];
      if (!existing.includes(val)) {
        existing.push(val);
      }
      grouped.set(normalizedKey, existing);
    }

    const ordered: ShowroomSpecDisplay[] = [];
    for (const label of preferredOrder) {
      const values = grouped.get(label);
      if (values && values.length > 0) {
        ordered.push({ label, value: values.join(', ') });
        grouped.delete(label);
      }
    }

    for (const [label, values] of grouped.entries()) {
      ordered.push({ label, value: values.join(', ') });
    }

    return ordered;
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = Number(params.get('id'));
      if (!Number.isInteger(id) || id <= 0) {
        this.errorMessage.set('Invalid tile product selected.');
        this.loading.set(false);
        return;
      }
      this.loadProduct(id);
    });
  }

  loadProduct(id: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.activeImageIndex.set(0);

    this.showroomService
      .getProductById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.product.set(res.data);
          const primaryIdx = (res.data.images ?? []).findIndex((img) => img.is_primary);
          this.activeImageIndex.set(primaryIdx >= 0 ? primaryIdx : 0);
          this.loading.set(false);
        },
        error: (err) => {
          this.product.set(null);
          this.errorMessage.set(
            err?.status === 404
              ? 'This tile collection is currently unavailable or inactive in the showroom.'
              : err?.error?.message || 'Unable to load tile details. Please try again.'
          );
          this.loading.set(false);
        }
      });
  }

  selectImage(index: number): void {
    const count = this.galleryImages().length;
    if (count === 0) {
      return;
    }
    this.activeImageIndex.set(((index % count) + count) % count);
  }

  previousImage(): void {
    this.selectImage(this.activeImageIndex() - 1);
  }

  nextImage(): void {
    this.selectImage(this.activeImageIndex() + 1);
  }

  goBack(): void {
    this.router.navigate(['/showroom']);
  }

  assetUrl(path: string | null | undefined): string {
    return this.showroomService.resolveAssetUrl(path);
  }
}
