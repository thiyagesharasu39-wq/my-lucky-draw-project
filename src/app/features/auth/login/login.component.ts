import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';

export type AuthFeedbackType = 'success' | 'error' | 'info';

export interface AuthFeedback {
  type: AuthFeedbackType;
  message: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REMEMBERED_EMAIL_KEY = 'vetrivel_tiles_remembered_email';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  readonly logoPath = 'assets/images/vetrivel-tiles-logo.png';
  readonly showPassword = signal(false);
  readonly isLoading = signal(false);
  readonly submitted = signal(false);
  readonly feedback = signal<AuthFeedback | null>(null);

  readonly loginForm = this.fb.nonNullable.group({
    email: [
      '',
      [Validators.required, Validators.email, Validators.pattern(EMAIL_PATTERN)],
    ],
    password: ['', [Validators.required]],
    rememberMe: [false],
  });

  readonly passwordInputType = computed(() =>
    this.showPassword() ? 'text' : 'password'
  );

  constructor() {
    this.restoreRememberedEmail();

    this.destroyRef.onDestroy(() => {
      this.clearTimers();
    });
  }

  get emailControl() {
    return this.loginForm.controls.email;
  }

  get passwordControl() {
    return this.loginForm.controls.password;
  }

  get showEmailError(): boolean {
    return (
      this.emailControl.invalid &&
      (this.emailControl.dirty || this.emailControl.touched || this.submitted())
    );
  }

  get showPasswordError(): boolean {
    return (
      this.passwordControl.invalid &&
      (this.passwordControl.dirty ||
        this.passwordControl.touched ||
        this.submitted())
    );
  }

  get emailErrorMessage(): string {
    if (this.emailControl.hasError('required')) {
      return 'Email address is required.';
    }
    if (
      this.emailControl.hasError('email') ||
      this.emailControl.hasError('pattern')
    ) {
      return 'Please enter a valid email address.';
    }
    return '';
  }

  get passwordErrorMessage(): string {
    if (this.passwordControl.hasError('required')) {
      return 'Password is required.';
    }
    return '';
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  onForgotPassword(): void {
    this.setTemporaryFeedback({
      type: 'info',
      message:
        'Password recovery is managed by your Vetrivel Tiles system administrator.',
    });
  }

  dismissFeedback(): void {
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
    this.feedback.set(null);
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.loginForm.markAllAsTouched();

    if (this.loginForm.invalid || this.isLoading()) {
      this.setTemporaryFeedback({
        type: 'error',
        message: 'Please correct the highlighted fields before signing in.',
      });
      return;
    }

    this.dismissFeedback();
    this.isLoading.set(true);

    const { email, password, rememberMe } = this.loginForm.getRawValue();
    const normalizedEmail = email.trim();
    this.persistRememberedEmail(normalizedEmail, rememberMe);

    this.authService
      .login({ email: normalizedEmail, password }, rememberMe)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false))
      )
      .subscribe({
        next: (response) => {
          this.setTemporaryFeedback({
            type: 'success',
            message: response.message || 'Login successful.',
          });
          void this.router.navigate(['/dashboard']);
        },
        error: (err: Error) => {
          this.setTemporaryFeedback({
            type: 'error',
            message: err.message || 'Login failed. Please try again.',
          });
        },
      });
  }

  private setTemporaryFeedback(nextFeedback: AuthFeedback): void {
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
    }
    this.feedback.set(nextFeedback);
    this.feedbackTimer = setTimeout(() => {
      this.feedback.set(null);
      this.feedbackTimer = null;
    }, 5000);
  }

  private restoreRememberedEmail(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (savedEmail) {
        this.loginForm.patchValue({
          email: savedEmail,
          rememberMe: true,
        });
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }

  private persistRememberedEmail(email: string, remember: boolean): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      if (remember && email) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }

  private clearTimers(): void {
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
  }
}
