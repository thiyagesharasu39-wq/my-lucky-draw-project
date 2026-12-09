import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface TileAttributeValue {
  id: number;
  attribute_id: number;
  value_label: string;
  value_code: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TileAttribute {
  id: number;
  attribute_code: string;
  attribute_name: string;
  attribute_type: string;
  description: string;
  is_active: boolean;
  values_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface TileAttributeDetail extends TileAttribute {
  values: TileAttributeValue[];
}

export interface TileAttributePayload {
  attribute_code: string;
  attribute_name: string;
  attribute_type: string;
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
export class AttributeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/attributes`;

  getAll(filters?: {
    search?: string;
    type?: string;
    status?: string;
  }): Observable<TileAttribute[]> {
    let params = new HttpParams();
    if (filters?.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters?.type?.trim()) {
      params = params.set('type', filters.type.trim());
    }
    if (filters?.status?.trim()) {
      params = params.set('status', filters.status.trim());
    }

    return this.http
      .get<ApiResponse<TileAttribute[]>>(this.baseUrl, { params })
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  getTypes(): Observable<string[]> {
    return this.http.get<ApiResponse<string[]>>(`${this.baseUrl}/types`).pipe(
      map((res) => res.data),
      catchError(this.handleError)
    );
  }

  getNextCode(): Observable<string> {
    return this.http
      .get<ApiResponse<{ attribute_code: string }>>(`${this.baseUrl}/next-code`)
      .pipe(
        map((res) => res.data.attribute_code),
        catchError(this.handleError)
      );
  }

  getById(id: number): Observable<TileAttributeDetail> {
    return this.http
      .get<ApiResponse<TileAttributeDetail>>(`${this.baseUrl}/${id}`)
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  create(payload: TileAttributePayload): Observable<TileAttribute> {
    return this.http
      .post<ApiResponse<TileAttribute>>(this.baseUrl, payload)
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  update(id: number, payload: TileAttributePayload): Observable<TileAttribute> {
    return this.http
      .put<ApiResponse<TileAttribute>>(`${this.baseUrl}/${id}`, payload)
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

  addValue(
    attributeId: number,
    valueLabel: string
  ): Observable<TileAttributeValue> {
    return this.http
      .post<ApiResponse<TileAttributeValue>>(
        `${this.baseUrl}/${attributeId}/values`,
        { value_label: valueLabel }
      )
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  toggleValueStatus(
    attributeId: number,
    valueId: number,
    isActive: boolean
  ): Observable<TileAttributeValue> {
    return this.http
      .patch<ApiResponse<TileAttributeValue>>(
        `${this.baseUrl}/${attributeId}/values/${valueId}`,
        { is_active: isActive }
      )
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  removeValue(attributeId: number, valueId: number): Observable<void> {
    return this.http
      .delete<{ success: boolean }>(
        `${this.baseUrl}/${attributeId}/values/${valueId}`
      )
      .pipe(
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
