import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  password?: string;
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
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/users`;

  list(): Observable<UserRecord[]> {
    return this.http.get<ApiListResponse<UserRecord>>(this.baseUrl).pipe(
      map((res) => res.data),
      catchError(this.handleError)
    );
  }

  create(payload: Partial<UserRecord>): Observable<UserRecord> {
    return this.http
      .post<ApiItemResponse<UserRecord>>(this.baseUrl, payload)
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  update(id: number, payload: Partial<UserRecord>): Observable<UserRecord> {
    return this.http
      .put<ApiItemResponse<UserRecord>>(`${this.baseUrl}/${id}`, payload)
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
