import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';

export type MeasurementUnit = 'MM' | 'CM';

export interface TileSize {
  id: number;
  size_code: string;
  size_name: string;
  length: number;
  width: number;
  measurement_unit: MeasurementUnit;
  description: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TileSizePayload {
  size_code: string;
  size_name: string;
  length: number;
  width: number;
  measurement_unit: MeasurementUnit;
  description: string;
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
export class TileSizeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/tile-sizes`;

  getAll(filters?: {
    search?: string;
    status?: string;
    unit?: string;
  }): Observable<TileSize[]> {
    let params = new HttpParams();
    if (filters?.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters?.status?.trim()) {
      params = params.set('status', filters.status.trim());
    }
    if (filters?.unit?.trim()) {
      params = params.set('unit', filters.unit.trim());
    }

    return this.http
      .get<ApiResponse<TileSize[]>>(this.baseUrl, { params })
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  getNextCode(): Observable<string> {
    return this.http
      .get<ApiResponse<{ size_code: string }>>(`${this.baseUrl}/next-code`)
      .pipe(
        map((res) => res.data.size_code),
        catchError(this.handleError)
      );
  }

  create(payload: TileSizePayload): Observable<TileSize> {
    return this.http.post<ApiResponse<TileSize>>(this.baseUrl, payload).pipe(
      map((res) => res.data),
      catchError(this.handleError)
    );
  }

  update(id: number, payload: TileSizePayload): Observable<TileSize> {
    return this.http
      .put<ApiResponse<TileSize>>(`${this.baseUrl}/${id}`, payload)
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
