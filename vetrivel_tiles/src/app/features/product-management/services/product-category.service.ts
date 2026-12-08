import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export interface ProductCategory {
  id: number;
  category_code: string;
  category_name: string;
  parent_id: number | null;
  parent_name?: string | null;
  description: string;
  status: 'Active' | 'Inactive';
  created_at: string;
  updated_at: string;
  product_count?: number;
}

export interface ProductCategoryPayload {
  category_code?: string;
  category_name: string;
  parent_id?: number | null;
  description?: string;
  status: 'Active' | 'Inactive';
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ProductCategoryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:5000/api/product-categories';

  getAll(filters?: {
    search?: string;
    status?: string;
    parentId?: string | number | null;
  }): Observable<ProductCategory[]> {
    let params = new HttpParams();
    if (filters?.search) {
      params = params.set('search', filters.search);
    }
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.parentId !== undefined && filters?.parentId !== null && filters?.parentId !== '') {
      params = params.set('parentId', String(filters.parentId));
    }

    return this.http
      .get<ApiResponse<ProductCategory[]>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getActive(): Observable<ProductCategory[]> {
    return this.http
      .get<ApiResponse<ProductCategory[]>>(`${this.baseUrl}/active`)
      .pipe(map((res) => res.data));
  }

  getNextCode(): Observable<string> {
    return this.http
      .get<ApiResponse<{ category_code: string }>>(`${this.baseUrl}/next-code`)
      .pipe(map((res) => res.data.category_code));
  }

  create(payload: ProductCategoryPayload): Observable<ProductCategory> {
    return this.http
      .post<ApiResponse<ProductCategory>>(this.baseUrl, payload)
      .pipe(map((res) => res.data));
  }

  update(id: number, payload: ProductCategoryPayload): Observable<ProductCategory> {
    return this.http
      .put<ApiResponse<ProductCategory>>(`${this.baseUrl}/${id}`, payload)
      .pipe(map((res) => res.data));
  }

  delete(id: number): Observable<void> {
    return this.http
      .delete<ApiResponse<unknown>>(`${this.baseUrl}/${id}`)
      .pipe(map(() => undefined));
  }
}
