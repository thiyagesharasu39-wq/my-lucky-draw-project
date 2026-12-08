import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const isApiRequest = req.url.startsWith(environment.apiUrl);
  const isLoginRequest = req.url.endsWith('/auth/login');

  let outgoingReq = req;
  if (isApiRequest && !isLoginRequest) {
    const token = authService.getToken();
    if (token) {
      outgoingReq = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      });
    }
  }

  return next(outgoingReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (isApiRequest && !isLoginRequest && error.status === 401) {
        authService.logout(true);
      }
      return throwError(() => error);
    })
  );
};
