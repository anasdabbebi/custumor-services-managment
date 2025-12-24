import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { Permission } from '../models/user.model';

export const permissionGuard = (requiredPermissions: Permission[]): CanActivateFn => {
  return (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isAuthenticated()) {
      router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
      return false;
    }

    if (authService.hasAllPermissions(requiredPermissions)) {
      return true;
    }

    // User doesn't have required permissions, redirect to dashboard
    router.navigate(['/dashboard']);
    return false;
  };
};

