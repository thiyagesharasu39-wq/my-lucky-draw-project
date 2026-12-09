import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface Brand {
  id: number;
  brand_code: string;
  brand_name: string;
  description: string;
  brand_logo_path: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface BrandPayload {
  brand_code: string;
  brand_name: string;
  description: string;
  is_active: boolean;
  file?: File | null;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

@Injectable({
  providedIn: 'root',
})
export class BrandService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/brands`;
  private readonly backendOrigin = environment.apiUrl.replace(/\/api\/?$/, '');

  resolveLogoUrl(logoPath: string): string {
    if (!logoPath) return '';
    if (/^https?:\/\//i.test(logoPath) || logoPath.startsWith('data:')) {
      return logoPath;
    }
    return `${this.backendOrigin}${logoPath.startsWith('/') ? '' : '/'}${logoPath}`;
  }

  getAll(filters?: { search?: string; status?: string }): Observable<Brand[]> {
    let params = new HttpParams();
    if (filters?.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters?.status?.trim()) {
      params = params.set('status', filters.status.trim());
    }

    return this.http.get<ApiResponse<Brand[]>>(this.baseUrl, { params }).pipe(
      map((res) => res.data),
      catchError(this.handleError)
    );
  }

  getNextCode(): Observable<string> {
    return this.http
      .get<ApiResponse<{ brand_code: string }>>(`${this.baseUrl}/next-code`)
      .pipe(
        map((res) => res.data.brand_code),
        catchError(this.handleError)
      );
  }

  create(payload: BrandPayload): Observable<Brand> {
    return this.http
      .post<ApiResponse<Brand>>(this.baseUrl, this.toFormData(payload))
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  update(id: number, payload: BrandPayload): Observable<Brand> {
    return this.http
      .put<ApiResponse<Brand>>(`${this.baseUrl}/${id}`, this.toFormData(payload))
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

  private toFormData(payload: BrandPayload): FormData {
    const formData = new FormData();
    formData.append('brand_code', payload.brand_code);
    formData.append('brand_name', payload.brand_name);
    formData.append('description', payload.description);
    formData.append('is_active', String(payload.is_active));
    if (payload.file) {
      formData.append('logo', payload.file, payload.file.name);
    }
    return formData;
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    const message =
      (error.error as { message?: string } | null)?.message ||
      'Unable to complete request. Please try again.';
    return throwError(() => new Error(message));
  }
}
