import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { PLATFORM_ID, computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  user: AuthUser;
}

const TOKEN_STORAGE_KEY = 'vt_auth_token';
const USER_STORAGE_KEY = 'vt_auth_user';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly apiBaseUrl = environment.apiUrl;

  private readonly tokenSignal = signal<string | null>(null);
  private readonly userSignal = signal<AuthUser | null>(null);

  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => {
    const token = this.tokenSignal();
    return Boolean(token && !this.isTokenExpired(token));
  });

  constructor() {
    this.hydrateSession();
  }

  login(credentials: LoginRequest, rememberMe = false): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.apiBaseUrl}/auth/login`, credentials)
      .pipe(
        tap((response) => {
          if (response.success && response.token && response.user) {
            this.persistSession(response.token, response.user, rememberMe);
          }
        }),
        catchError((error: HttpErrorResponse) => {
          const message = this.extractErrorMessage(error);
          return throwError(() => new Error(message));
        })
      );
  }

  getToken(): string | null {
    const token = this.tokenSignal();
    if (!token) {
      return null;
    }
    if (this.isTokenExpired(token)) {
      this.clearSession();
      return null;
    }
    return token;
  }

  logout(redirectToLogin = true): void {
    this.clearSession();
    if (redirectToLogin) {
      void this.router.navigate(['/']);
    }
  }

  private persistSession(
    token: string,
    user: AuthUser,
    rememberMe: boolean
  ): void {
    this.tokenSignal.set(token);
    this.userSignal.set(user);

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      const targetStorage = rememberMe ? localStorage : sessionStorage;
      const otherStorage = rememberMe ? sessionStorage : localStorage;

      otherStorage.removeItem(TOKEN_STORAGE_KEY);
      otherStorage.removeItem(USER_STORAGE_KEY);

      targetStorage.setItem(TOKEN_STORAGE_KEY, token);
      targetStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // Fall back to in-memory signals if web storage is blocked.
    }
  }

  private hydrateSession(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      const token =
        sessionStorage.getItem(TOKEN_STORAGE_KEY) ??
        localStorage.getItem(TOKEN_STORAGE_KEY);
      const rawUser =
        sessionStorage.getItem(USER_STORAGE_KEY) ??
        localStorage.getItem(USER_STORAGE_KEY);

      if (!token || !rawUser || this.isTokenExpired(token)) {
        this.clearSession();
        return;
      }

      const parsedUser = JSON.parse(rawUser) as AuthUser;
      this.tokenSignal.set(token);
      this.userSignal.set(parsedUser);
    } catch {
      this.clearSession();
    }
  }

  private clearSession(): void {
    this.tokenSignal.set(null);
    this.userSignal.set(null);

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors.
    }
  }

  private isTokenExpired(token: string): boolean {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        return true;
      }
      const base64Url = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64Url.padEnd(
        base64Url.length + ((4 - (base64Url.length % 4)) % 4),
        '='
      );
      const payload = JSON.parse(atob(padded)) as { exp?: number };
      if (typeof payload.exp !== 'number') {
        return false;
      }
      return Date.now() >= payload.exp * 1000;
    } catch {
      return true;
    }
  }

  private extractErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'Unable to reach the server. Please ensure the backend service is running.';
    }
    const serverMessage =
      typeof error.error === 'object' && error.error !== null
        ? (error.error as { message?: string }).message
        : undefined;
    return serverMessage || 'Authentication failed. Please check your credentials.';
  }
}
