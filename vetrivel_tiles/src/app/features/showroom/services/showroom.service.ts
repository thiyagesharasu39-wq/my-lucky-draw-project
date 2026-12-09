import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface ShowroomCategory {
  id: number;
  category_code: string;
  category_name: string;
  description: string;
  product_count: number;
  preview_image: string;
}

export interface ShowroomBrand {
  id: number;
  brand_code: string;
  brand_name: string;
  brand_logo_path: string;
}

export interface ShowroomProduct {
  id: number;
  product_code: string;
  product_name: string;
  category_id: number;
  category_name: string;
  brand: string;
  brand_logo_path: string;
  uom_name: string;
  uom_symbol: string;
  description: string;
  image_url: string;
  size_count: number;
  created_at: string;
}

export interface ShowroomProductImage {
  id: number;
  image_name: string;
  image_path: string;
  is_primary: boolean;
  display_order: number;
}

export interface ShowroomSpecification {
  attribute_name: string;
  attribute_type: string;
  value_label: string;
}

export interface ShowroomSize {
  id: number;
  size_code: string;
  size_name: string;
  length: number;
  width: number;
  measurement_unit: string;
}

export interface ShowroomTexture {
  id: number;
  texture_code: string;
  texture_name: string;
  texture_path: string;
  texture_type: string;
  description: string;
}

export interface ShowroomProductDetail extends ShowroomProduct {
  images: ShowroomProductImage[];
  specifications: ShowroomSpecification[];
  sizes: ShowroomSize[];
  textures: ShowroomTexture[];
}

export interface ShowroomHomeData {
  categories: ShowroomCategory[];
  brands: ShowroomBrand[];
  featured_products: ShowroomProduct[];
  latest_products: ShowroomProduct[];
  products: ShowroomProduct[];
}

export interface ShowroomResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface ShowroomFilterParams {
  search?: string;
  categoryId?: number | null;
  brand?: string;
  sort?: 'featured' | 'latest' | 'name';
}

@Injectable({ providedIn: 'root' })
export class ShowroomService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiUrl}/showroom`;
  private readonly assetBase = environment.apiUrl.replace(/\/api\/?$/, '');

  getHome(): Observable<ShowroomResponse<ShowroomHomeData>> {
    return this.http.get<ShowroomResponse<ShowroomHomeData>>(`${this.apiBase}/home`);
  }

  getProducts(filters: ShowroomFilterParams = {}): Observable<ShowroomResponse<ShowroomProduct[]>> {
    let params = new HttpParams();
    if (filters.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters.categoryId) {
      params = params.set('categoryId', String(filters.categoryId));
    }
    if (filters.brand?.trim()) {
      params = params.set('brand', filters.brand.trim());
    }
    if (filters.sort) {
      params = params.set('sort', filters.sort);
    }
    return this.http.get<ShowroomResponse<ShowroomProduct[]>>(`${this.apiBase}/products`, { params });
  }

  getProductById(id: number): Observable<ShowroomResponse<ShowroomProductDetail>> {
    return this.http.get<ShowroomResponse<ShowroomProductDetail>>(`${this.apiBase}/products/${id}`);
  }

  resolveAssetUrl(path: string | null | undefined): string {
    if (!path) {
      return '';
    }
    if (/^https?:\/\//i.test(path) || path.startsWith('data:') || path.startsWith('assets/')) {
      return path;
    }
    const normalized = path.startsWith('/') ? path : `/${path}`;
    return `${this.assetBase}${normalized}`;
  }
}
