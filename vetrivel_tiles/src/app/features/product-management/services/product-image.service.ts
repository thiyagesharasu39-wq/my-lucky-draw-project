import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface ProductImage {
  id: number;
  product_id: number;
  product_name?: string;
  product_code?: string;
  image_name: string;
  image_path: string;
  is_primary: boolean;
  display_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UpdateProductImagePayload {
  image_name: string;
  display_order: number;
  is_active: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ProductImageService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/product-images`;
  private readonly backendOrigin = environment.apiUrl.replace(/\/api\/?$/, '');

  resolveImageUrl(imagePath: string): string {
    if (!imagePath) return '';
    if (/^https?:\/\//i.test(imagePath) || imagePath.startsWith('data:')) {
      return imagePath;
    }
    return `${this.backendOrigin}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
  }

  getAll(filters?: {
    productId?: number | string | null;
    search?: string;
    status?: string;
  }): Observable<ProductImage[]> {
    let params = new HttpParams();
    if (filters?.productId) {
      params = params.set('productId', String(filters.productId));
    }
    if (filters?.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters?.status?.trim()) {
      params = params.set('status', filters.status.trim());
    }

    return this.http
      .get<ApiResponse<ProductImage[]>>(this.baseUrl, { params })
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  upload(productId: number, files: File[]): Observable<ProductImage[]> {
    const formData = new FormData();
    formData.append('product_id', String(productId));
    for (const file of files) {
      formData.append('images', file, file.name);
    }

    return this.http
      .post<ApiResponse<ProductImage[]>>(`${this.baseUrl}/upload`, formData)
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  update(
    id: number,
    payload: UpdateProductImagePayload
  ): Observable<ProductImage> {
    return this.http
      .put<ApiResponse<ProductImage>>(`${this.baseUrl}/${id}`, payload)
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  setPrimary(id: number): Observable<ProductImage> {
    return this.http
      .patch<ApiResponse<ProductImage>>(`${this.baseUrl}/${id}/primary`, {})
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  reorder(productId: number, orderedIds: number[]): Observable<ProductImage[]> {
    return this.http
      .put<ApiResponse<ProductImage[]>>(`${this.baseUrl}/reorder`, {
        product_id: productId,
        orderedIds,
      })
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  remove(id: number): Observable<void> {
    return this.http.delete<{ success: boolean }>(`${this.baseUrl}/${id}`).pipe(
      map(() => undefined),
      catchError(this.handleError)
    );
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    const message =
      (error.error as { message?: string } | null)?.message ||
      'Unable to complete request. Please try again.';
    return throwError(() => new Error(message));
  }
}
