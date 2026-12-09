import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface UnitOfMeasurement {
  id: number;
  unit_code: string;
  unit_name: string;
  unit_symbol: string;
  description: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UomPayload {
  unit_code: string;
  unit_name: string;
  unit_symbol: string;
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
export class UomService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/uoms`;

  getAll(filters?: {
    search?: string;
    status?: string;
  }): Observable<UnitOfMeasurement[]> {
    let params = new HttpParams();
    if (filters?.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters?.status?.trim()) {
      params = params.set('status', filters.status.trim());
    }

    return this.http
      .get<ApiResponse<UnitOfMeasurement[]>>(this.baseUrl, { params })
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  getNextCode(): Observable<string> {
    return this.http
      .get<ApiResponse<{ unit_code: string }>>(`${this.baseUrl}/next-code`)
      .pipe(
        map((res) => res.data.unit_code),
        catchError(this.handleError)
      );
  }

  create(payload: UomPayload): Observable<UnitOfMeasurement> {
    return this.http
      .post<ApiResponse<UnitOfMeasurement>>(this.baseUrl, payload)
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  update(id: number, payload: UomPayload): Observable<UnitOfMeasurement> {
    return this.http
      .put<ApiResponse<UnitOfMeasurement>>(`${this.baseUrl}/${id}`, payload)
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
