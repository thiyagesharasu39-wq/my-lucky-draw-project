import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { LoginComponent } from './login.component';

function createFakeJwt(expOffsetSeconds = 3600): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: '1',
      email: 'admin@vetriveltiles.com',
      role: 'admin',
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
    })
  );
  return `${header}.${payload}.signature`;
}

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: '', component: LoginComponent },
          { path: 'dashboard', component: LoginComponent },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should create and render Vetrivel Tiles branding and logo', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const logoImg = compiled.querySelector<HTMLImageElement>('.brand-logo');

    expect(component).toBeTruthy();
    expect(logoImg).not.toBeNull();
    expect(logoImg?.getAttribute('src')).toBe(
      'assets/images/vetrivel-tiles-logo.png'
    );
    expect(compiled.querySelector('.brand-heading')?.textContent).toContain(
      'Welcome to Vetrivel Tiles'
    );
    expect(compiled.querySelector('.form-heading')?.textContent).toContain(
      'Welcome Back'
    );
    expect(compiled.querySelector('.form-footer')?.textContent).toContain(
      '© 2026 Vetrivel Tiles. All rights reserved.'
    );
  });

  it('should disable login button when form is invalid and enable when valid', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const submitBtn =
      compiled.querySelector<HTMLButtonElement>('.login-button');

    expect(submitBtn?.disabled).toBeTrue();

    component.loginForm.setValue({
      email: 'invalid-email',
      password: '',
      rememberMe: false,
    });
    fixture.detectChanges();
    expect(submitBtn?.disabled).toBeTrue();

    component.loginForm.setValue({
      email: 'admin@vetriveltiles.com',
      password: 'sample-demo-value',
      rememberMe: false,
    });
    fixture.detectChanges();
    expect(submitBtn?.disabled).toBeFalse();
  });

  it('should display field validation messages for touched invalid fields', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    component.emailControl.setValue('bad-email');
    component.emailControl.markAsTouched();
    component.passwordControl.setValue('');
    component.passwordControl.markAsTouched();
    fixture.detectChanges();

    expect(compiled.querySelector('#email-error')?.textContent).toContain(
      'Please enter a valid email address.'
    );
    expect(compiled.querySelector('#password-error')?.textContent).toContain(
      'Password is required.'
    );
  });

  it('should toggle password visibility', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const passwordInput =
      compiled.querySelector<HTMLInputElement>('#password');
    const toggleBtn =
      compiled.querySelector<HTMLButtonElement>('.visibility-toggle');

    expect(passwordInput?.type).toBe('password');

    toggleBtn?.click();
    fixture.detectChanges();
    expect(passwordInput?.type).toBe('text');

    toggleBtn?.click();
    fixture.detectChanges();
    expect(passwordInput?.type).toBe('password');
  });

  it('should call backend login API, store token, and navigate to /dashboard on success', fakeAsync(() => {
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.loginForm.setValue({
      email: 'manager@vetriveltiles.com',
      password: 'sample-demo-value',
      rememberMe: true,
    });
    fixture.detectChanges();

    component.onSubmit();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.isLoading()).toBeTrue();
    expect(compiled.querySelector('.login-button')?.textContent).toContain(
      'Signing in...'
    );

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'manager@vetriveltiles.com',
      password: 'sample-demo-value',
    });

    const token = createFakeJwt();
    req.flush({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: 1,
        name: 'Admin',
        email: 'manager@vetriveltiles.com',
        role: 'admin',
      },
    });
    fixture.detectChanges();

    expect(component.isLoading()).toBeFalse();
    expect(localStorage.getItem('vt_auth_token')).toBe(token);
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);

    tick(5000);
    fixture.detectChanges();
    expect(component.feedback()).toBeNull();
  }));

  it('should display backend error message when login API fails', fakeAsync(() => {
    component.loginForm.setValue({
      email: 'admin@vetriveltiles.com',
      password: 'wrong-password',
      rememberMe: false,
    });
    fixture.detectChanges();

    component.onSubmit();
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    req.flush(
      { success: false, message: 'Invalid email or password.' },
      { status: 401, statusText: 'Unauthorized' }
    );
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.isLoading()).toBeFalse();
    expect(component.feedback()?.type).toBe('error');
    expect(compiled.querySelector('.status-banner')?.textContent).toContain(
      'Invalid email or password.'
    );

    tick(5000);
  }));

  it('should show info feedback when Forgot Password is clicked', fakeAsync(() => {
    const compiled = fixture.nativeElement as HTMLElement;
    const forgotLink =
      compiled.querySelector<HTMLAnchorElement>('.forgot-link');

    forgotLink?.click();
    fixture.detectChanges();

    expect(component.feedback()?.type).toBe('info');
    expect(compiled.querySelector('.status-banner')?.textContent).toContain(
      'Password recovery is managed'
    );

    tick(5000);
  }));
});
