import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ProductImage } from './product-image.service';

export interface ProductAttributeSelection {
  attribute_id: number;
  attribute_value_id: number;
}

export interface Product {
  id: number;
  product_code: string;
  product_name: string;
  category_id: number;
  category_name?: string;
  brand_id?: number | null;
  brand: string;
  uom_id?: number | null;
  uom_name?: string;
  uom_symbol?: string;
  tiles_type?: string;
  description: string;
  purchase_price?: number;
  selling_price?: number;
  image_url?: string;
  size_count?: number;
  status: 'Active' | 'Inactive';
  created_at: string;
  updated_at: string;
  attribute_values?: ProductAttributeSelection[];
  size_ids?: number[];
  texture_ids?: number[];
  images?: ProductImage[];
}

export interface ProductPayload {
  product_code?: string;
  product_name: string;
  category_id: number;
  brand_id?: number | null;
  brand?: string;
  uom_id?: number | null;
  tiles_type?: string;
  description?: string;
  purchase_price?: number;
  selling_price?: number;
  status: 'Active' | 'Inactive';
  attribute_values?: ProductAttributeSelection[];
  size_ids?: number[];
  texture_ids?: number[];
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:5000/api/products';

  getAll(filters?: {
    search?: string;
    categoryId?: string | number | null;
    brand?: string;
    status?: string;
  }): Observable<Product[]> {
    let params = new HttpParams();
    if (filters?.search) {
      params = params.set('search', filters.search);
    }
    if (filters?.categoryId) {
      params = params.set('categoryId', String(filters.categoryId));
    }
    if (filters?.brand) {
      params = params.set('brand', filters.brand);
    }
    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    return this.http
      .get<ApiResponse<Product[]>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getById(id: number): Observable<Product> {
    return this.http
      .get<ApiResponse<Product>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data));
  }

  getNextCode(): Observable<string> {
    return this.http
      .get<ApiResponse<{ product_code: string }>>(`${this.baseUrl}/next-code`)
      .pipe(map((res) => res.data.product_code));
  }

  create(payload: ProductPayload): Observable<Product> {
    return this.http
      .post<ApiResponse<Product>>(this.baseUrl, payload)
      .pipe(map((res) => res.data));
  }

  update(id: number, payload: ProductPayload): Observable<Product> {
    return this.http
      .put<ApiResponse<Product>>(`${this.baseUrl}/${id}`, payload)
      .pipe(map((res) => res.data));
  }

  delete(id: number): Observable<void> {
    return this.http
      .delete<ApiResponse<unknown>>(`${this.baseUrl}/${id}`)
      .pipe(map(() => undefined));
  }
}
