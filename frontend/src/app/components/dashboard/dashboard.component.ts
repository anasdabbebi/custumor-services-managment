import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { UserRole, Permission } from '../../models/user.model';
import { HasPermissionDirective } from '../../directives/has-permission.directive';
import { HasRoleDirective } from '../../directives/has-role.directive';
import { HeaderComponent } from '../shared/header.component';

// Export for template use
export { UserRole, Permission };

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    HasPermissionDirective,
    HasRoleDirective,
    HeaderComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent {
  authService = inject(AuthService);
  
  // Export enums for template
  UserRole = UserRole;
  Permission = Permission;
  
  user = computed(() => this.authService.user());
  userRole = computed(() => this.authService.userRole());
  isAdmin = computed(() => this.userRole() === UserRole.ADMIN);
  isRsc = computed(() => this.userRole() === UserRole.RSC);
  isResp = computed(() => this.userRole() === UserRole.RESP);
  isTech = computed(() => this.userRole() === UserRole.TECH);

  // Default empty state; real metrics should come from a backend service once available
  stats = {
    total: 0,
    pending: 0,
    inProgress: 0,
    repaired: 0,
    irreparable: 0,
    completed: 0,
    revenue: 0,
    clients: 0
  };

  recentTickets: Array<{ id: string; client: string; device: string; status: string }> = [];

  urgentTickets: Array<{ id: string; client: string; device: string; dueIn: number | null }> = [];

  logout(): void {
    this.authService.logout();
  }

  getStatusClass(status: string): string {
    const statusMap: Record<string, string> = {
      'Pending': 'status-pending',
      'In Progress': 'status-in-progress',
      'Repaired': 'status-repaired',
      'Completed': 'status-completed',
      'Irreparable': 'status-irreparable'
    };
    return statusMap[status] || '';
  }
}

