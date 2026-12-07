import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface RoleRecord {
  id: number;
  name: string;
  display_name: string;
  description: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

interface ApiListResponse<T> {
  success: boolean;
  data: T[];
}

interface ApiItemResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

@Injectable({
  providedIn: 'root',
})
export class RolesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/roles`;

  list(): Observable<RoleRecord[]> {
    return this.http.get<ApiListResponse<RoleRecord>>(this.baseUrl).pipe(
      map((res) => res.data),
      catchError(this.handleError)
    );
  }

  create(payload: Partial<RoleRecord>): Observable<RoleRecord> {
    return this.http
      .post<ApiItemResponse<RoleRecord>>(this.baseUrl, payload)
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  update(id: number, payload: Partial<RoleRecord>): Observable<RoleRecord> {
    return this.http
      .put<ApiItemResponse<RoleRecord>>(`${this.baseUrl}/${id}`, payload)
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  remove(id: number): Observable<void> {
    return this.http
      .delete<{ success: boolean }>(`${this.baseUrl}/${id}`)
      .pipe(
        map(() => undefined),
        catchError(this.handleError)
      );
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    const message =
      (error.error as { message?: string } | null)?.message ||
      'Request failed. Please try again.';
    return throwError(() => new Error(message));
  }
}
