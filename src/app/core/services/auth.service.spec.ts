import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

function makeJwt(expOffsetSeconds = 3600): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: '1',
      email: 'admin@vetriveltiles.com',
      role: 'admin',
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
    })
  );
  return `${header}.${payload}.sig`;
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should store JWT in sessionStorage when rememberMe is false', () => {
    const token = makeJwt();
    service
      .login({ email: 'admin@vetriveltiles.com', password: 'secret' }, false)
      .subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    req.flush({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: 1,
        name: 'Admin',
        email: 'admin@vetriveltiles.com',
        role: 'admin',
      },
    });

    expect(service.isAuthenticated()).toBeTrue();
    expect(sessionStorage.getItem('vt_auth_token')).toBe(token);
    expect(localStorage.getItem('vt_auth_token')).toBeNull();
  });

  it('should clear token on logout', () => {
    const token = makeJwt();
    service
      .login({ email: 'admin@vetriveltiles.com', password: 'secret' }, true)
      .subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    req.flush({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: 1,
        name: 'Admin',
        email: 'admin@vetriveltiles.com',
        role: 'admin',
      },
    });

    expect(localStorage.getItem('vt_auth_token')).toBe(token);
    service.logout(false);

    expect(service.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('vt_auth_token')).toBeNull();
    expect(sessionStorage.getItem('vt_auth_token')).toBeNull();
  });
});
