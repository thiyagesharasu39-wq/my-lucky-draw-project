import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  ShowroomBrand,
  ShowroomCategory,
  ShowroomProduct,
  ShowroomService
} from '../services/showroom.service';

@Component({
  selector: 'app-showroom-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './showroom-home.component.html',
  styleUrl: './showroom-home.component.scss'
})
export class ShowroomHomeComponent implements OnInit {
  private readonly showroomService = inject(ShowroomService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = signal<ShowroomCategory[]>([]);
  readonly brands = signal<ShowroomBrand[]>([]);
  readonly featuredProducts = signal<ShowroomProduct[]>([]);
  readonly latestProducts = signal<ShowroomProduct[]>([]);
  readonly allProducts = signal<ShowroomProduct[]>([]);

  readonly searchTerm = signal('');
  readonly selectedCategoryId = signal<number | null>(null);
  readonly selectedBrand = signal('');

  readonly loading = signal(true);
  readonly errorMessage = signal('');

  readonly hasActiveFilter = computed(
    () =>
      Boolean(this.searchTerm().trim()) ||
      this.selectedCategoryId() !== null ||
      Boolean(this.selectedBrand().trim())
  );

  readonly selectedCategoryName = computed(() => {
    const id = this.selectedCategoryId();
    if (!id) {
      return '';
    }
    return this.categories().find((cat) => cat.id === id)?.category_name ?? '';
  });

  readonly filteredProducts = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const categoryId = this.selectedCategoryId();
    const brand = this.selectedBrand().trim().toLowerCase();

    return this.allProducts().filter((product) => {
      if (categoryId !== null && product.category_id !== categoryId) {
        return false;
      }
      if (brand && (product.brand || '').toLowerCase() !== brand) {
        return false;
      }
      if (query) {
        const nameMatch = (product.product_name || '').toLowerCase().includes(query);
        const codeMatch = (product.product_code || '').toLowerCase().includes(query);
        const catMatch = (product.category_name || '').toLowerCase().includes(query);
        return nameMatch || codeMatch || catMatch;
      }
      return true;
    });
  });

  ngOnInit(): void {
    this.loadShowroom();
  }

  loadShowroom(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.showroomService
      .getHome()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const data = res.data;
          this.categories.set(data.categories ?? []);
          this.brands.set(data.brands ?? []);
          this.featuredProducts.set(data.featured_products ?? []);
          this.latestProducts.set(data.latest_products ?? []);
          this.allProducts.set(data.products ?? []);
          this.loading.set(false);
        },
        error: (err) => {
          this.errorMessage.set(
            err?.error?.message || 'Unable to load the showroom catalogue right now. Please try again.'
          );
          this.loading.set(false);
        }
      });
  }

  selectCategory(categoryId: number | null): void {
    this.selectedCategoryId.set(this.selectedCategoryId() === categoryId ? null : categoryId);
    const el = document.getElementById('showroom-catalogue-grid');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
  }

  onCategoryDropdownChange(value: string): void {
    this.selectedCategoryId.set(value ? Number(value) : null);
  }

  onBrandChange(value: string): void {
    this.selectedBrand.set(value);
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.selectedCategoryId.set(null);
    this.selectedBrand.set('');
  }

  openProduct(product: ShowroomProduct): void {
    this.router.navigate(['/showroom/product', product.id]);
  }

  assetUrl(path: string | null | undefined): string {
    return this.showroomService.resolveAssetUrl(path);
  }
}
