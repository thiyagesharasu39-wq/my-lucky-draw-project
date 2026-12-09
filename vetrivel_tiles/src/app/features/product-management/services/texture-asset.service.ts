import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';

export type TextureMapType =
  | 'Albedo'
  | 'Normal'
  | 'Roughness'
  | 'Bump'
  | 'Ambient Occlusion'
  | 'Specular';

export interface TextureAsset {
  id: number;
  texture_code: string;
  texture_name: string;
  texture_path: string;
  texture_type: string;
  description: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TextureAssetPayload {
  texture_code: string;
  texture_name: string;
  texture_type: string;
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
export class TextureAssetService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/texture-assets`;
  private readonly backendOrigin = environment.apiUrl.replace(/\/api\/?$/, '');

  /**
   * Resolves a full HTTP URL for <img> previews and future Three.js TextureLoader calls.
   */
  resolveTextureUrl(texturePath: string): string {
    if (!texturePath) return '';
    if (/^https?:\/\//i.test(texturePath) || texturePath.startsWith('data:')) {
      return texturePath;
    }
    return `${this.backendOrigin}${texturePath.startsWith('/') ? '' : '/'}${texturePath}`;
  }

  getAll(filters?: {
    search?: string;
    type?: string;
    status?: string;
  }): Observable<TextureAsset[]> {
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
      .get<ApiResponse<TextureAsset[]>>(this.baseUrl, { params })
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  getNextCode(): Observable<string> {
    return this.http
      .get<ApiResponse<{ texture_code: string }>>(`${this.baseUrl}/next-code`)
      .pipe(
        map((res) => res.data.texture_code),
        catchError(this.handleError)
      );
  }

  create(payload: TextureAssetPayload): Observable<TextureAsset> {
    return this.http
      .post<ApiResponse<TextureAsset>>(this.baseUrl, this.toFormData(payload))
      .pipe(
        map((res) => res.data),
        catchError(this.handleError)
      );
  }

  update(id: number, payload: TextureAssetPayload): Observable<TextureAsset> {
    return this.http
      .put<ApiResponse<TextureAsset>>(
        `${this.baseUrl}/${id}`,
        this.toFormData(payload)
      )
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

  private toFormData(payload: TextureAssetPayload): FormData {
    const formData = new FormData();
    formData.append('texture_code', payload.texture_code);
    formData.append('texture_name', payload.texture_name);
    formData.append('texture_type', payload.texture_type);
    formData.append('description', payload.description);
    formData.append('is_active', String(payload.is_active));
    if (payload.file) {
      formData.append('texture', payload.file, payload.file.name);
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
