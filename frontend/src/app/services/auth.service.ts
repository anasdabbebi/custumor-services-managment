import { Injectable, signal, computed, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { User, UserRole, Permission, ROLE_PERMISSIONS } from '../models/user.model';
import { ApiService } from './api.service';

type ApiUserPayload = {
  id?: string;
  _id?: string;
  username: string;
  email: string;
  name: string;
  role: string | UserRole;
  permissions?: Permission[];
};

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUser = signal<User | null>(null);
  public readonly user = this.currentUser.asReadonly();
  
  // Computed signals for easy access
  public readonly isAuthenticated = computed(() => this.currentUser() !== null);
  public readonly userRole = computed(() => this.currentUser()?.role ?? null);
  public readonly userPermissions = computed(() => this.currentUser()?.permissions ?? []);

  constructor(
    private api: ApiService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    // Check for stored user session on service initialization (only in browser)
    if (isPlatformBrowser(this.platformId)) {
      this.loadStoredUser();
    }
  }

  /**
   * Login user using backend credentials (username/email + password)
   */
  login(identifier: string, password: string): Observable<boolean> {
    const payload = { identifier: identifier.trim(), password };
    return this.api.post<ApiUserPayload>('/users/login', payload).pipe(
      tap(payload => {
        const user = this.mapApiUser(payload);
        this.persistUser(user);
      }),
      map(() => true)
    );
  }

  /**
   * Register a user via backend and auto-login on success
   */
  register(name: string, email: string, password: string, role: UserRole): Observable<boolean> {
    const normalizedEmail = email.trim().toLowerCase();
    const payload = {
      name,
      email: normalizedEmail,
      password,
      role,
      username: normalizedEmail.split('@')[0],
      permissions: ROLE_PERMISSIONS[role] ?? []
    };

    return this.api.post<ApiUserPayload>('/users', payload).pipe(
      tap(response => {
        const user = this.mapApiUser(response);
        this.persistUser(user);
      }),
      map(() => true)
    );
  }

  /**
   * Logout current user
   */
  logout(): void {
    this.currentUser.set(null);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('repairhub_user');
    }
    this.router.navigate(['/login']);
  }

  /**
   * Check if user has a specific permission
   */
  hasPermission(permission: Permission): boolean {
    const user = this.currentUser();
    if (!user) return false;
    return user.permissions.includes(permission);
  }

  /**
   * Check if user has any of the specified permissions
   */
  hasAnyPermission(permissions: Permission[]): boolean {
    return permissions.some(permission => this.hasPermission(permission));
  }

  /**
   * Check if user has all of the specified permissions
   */
  hasAllPermissions(permissions: Permission[]): boolean {
    return permissions.every(permission => this.hasPermission(permission));
  }

  /**
   * Check if user has a specific role
   */
  hasRole(role: UserRole): boolean {
    const currentRole = this.userRole();
    if (!currentRole) {
      return false;
    }
    return currentRole === role || currentRole === UserRole.ADMIN;
  }

  /**
   * Check if user has any of the specified roles
   */
  hasAnyRole(roles: UserRole[]): boolean {
    const userRole = this.userRole();
    if (userRole === UserRole.ADMIN) {
      return true;
    }
    return userRole !== null && roles.includes(userRole);
  }

  /**
   * Returns the default route for a specific role
   */
  getDefaultRouteForRole(role: UserRole | null): string {
    switch (role) {
      case UserRole.TECH:
        return '/technician/dashboard';
      case UserRole.RSC:
        return '/client/dashboard';
      case UserRole.RESP:
      case UserRole.ADMIN:
      default:
        return '/dashboard';
    }
  }

  /**
   * Store user in localStorage
   */
  private storeUser(user: User): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      localStorage.setItem('repairhub_user', JSON.stringify(user));
    } catch (error) {
      console.error('Failed to store user:', error);
    }
  }

  /**
   * Load user from localStorage
   */
  private loadStoredUser(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      const stored = localStorage.getItem('repairhub_user');
      if (stored) {
        const payload = JSON.parse(stored) as ApiUserPayload;
        const user = this.mapApiUser(payload);
        this.currentUser.set(user);
      }
    } catch (error) {
      console.error('Failed to load stored user:', error);
    }
  }
  /**
   * Get display name for user when backend does not send one
   */
  private getDisplayName(username: string, role: UserRole): string {
    const roleNames: Record<UserRole, string> = {
      [UserRole.ADMIN]: 'Administrateur',
      [UserRole.RSC]: 'Responsable Service Client',
      [UserRole.RESP]: 'Responsable Opérations',
      [UserRole.TECH]: 'Technicien'
    };
    return roleNames[role] || username;
  }

  private persistUser(user: User): void {
    this.currentUser.set(user);
    this.storeUser(user);
  }

  private mapApiUser(response: ApiUserPayload | { user: ApiUserPayload }): User {
    if (!response) {
      throw new Error('Invalid user payload');
    }
    const payload: ApiUserPayload = (response as any).user ?? response;
    const normalizedRole = this.normalizeRole(payload.role);
    const username = (payload.username || payload.email?.split('@')[0] || '').toString().toLowerCase();
    const payloadPermissions = payload.permissions?.length ? payload.permissions : [];
    const roleDefaults = ROLE_PERMISSIONS[normalizedRole] ?? [];
    const permissions = Array.from(new Set<Permission>([
      ...roleDefaults,
      ...payloadPermissions
    ]));
    const fallbackId = (payload.id ?? payload._id) as unknown;
    const id = fallbackId ? `${fallbackId}` : `user-${Date.now()}`;

    return {
      id,
      username,
      email: payload.email || '',
      role: normalizedRole,
      name: payload.name || this.getDisplayName(username, normalizedRole),
      permissions
    };
  }

  private normalizeRole(role: string | UserRole | null | undefined): UserRole {
    const value = role ? role.toString().toUpperCase() : '';
    switch (value) {
      case 'ADMIN':
        return UserRole.ADMIN;
      case 'RESP':
        return UserRole.RESP;
      case 'TECH':
      case 'TECHNICIAN':
        return UserRole.TECH;
      case 'RSC':
      case 'CUSTOMER_SERVICE':
        return UserRole.RSC;
      default:
        return UserRole.RSC;
    }
  }
}

