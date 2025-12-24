import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';
import { permissionGuard } from './guards/permission.guard';
import { UserRole, Permission } from './models/user.model';

export const routes: Routes = [

  // 🔹 Default redirect
  {
    path: '',
    redirectTo: '/login',
    pathMatch: 'full'
  },

  // 🔹 Auth
  {
    path: 'login',
    loadComponent: () =>
      import('./components/login/login.component')
        .then(m => m.LoginComponent)
  },

  // 🔹 Home / Dashboard
  {
    path: 'home',
    loadComponent: () =>
      import('./components/home/home.component')
        .then(m => m.HomeComponent),
    canActivate: [authGuard]
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./components/dashboard/dashboard.component')
        .then(m => m.DashboardComponent),
    canActivate: [authGuard]
  },

  // 🔹 Client
  {
    path: 'client/register',
    loadComponent: () =>
      import('./components/client/client-register.component')
        .then(m => m.ClientRegisterComponent)
  },
  {
    path: 'client/login',
    loadComponent: () =>
      import('./components/client/client-login.component')
        .then(m => m.ClientLoginComponent)
  },
  {
    path: 'client/dashboard',
    loadComponent: () =>
      import('./components/client/client-dashboard.component')
        .then(m => m.ClientDashboardComponent),
    canActivate: [authGuard, roleGuard([UserRole.RSC])]
  },

  // 🔹 Technician
  {
    path: 'technician/register',
    loadComponent: () =>
      import('./components/technician/technician-register.component')
        .then(m => m.TechnicianRegisterComponent)
  },
  {
    path: 'technician/login',
    loadComponent: () =>
      import('./components/technician/technician-login.component')
        .then(m => m.TechnicianLoginComponent)
  },
  {
    path: 'technician/dashboard',
    loadComponent: () =>
      import('./components/technician/technician-dashboard.component')
        .then(m => m.TechnicianDashboardComponent),
    canActivate: [authGuard, roleGuard([UserRole.TECH])]
  },

  // 🔹 Tickets
  {
    path: 'tickets',
    loadComponent: () =>
      import('./components/tickets/tickets.component')
        .then(m => m.TicketsComponent),
    canActivate: [authGuard, permissionGuard([Permission.VIEW_TICKETS])]
  },
  {
    path: 'tickets/:id',
    loadComponent: () =>
      import('./components/tickets/ticket-detail.component')
        .then(m => m.TicketDetailComponent),
    canActivate: [authGuard, permissionGuard([Permission.VIEW_TICKETS])],
    data: {
      renderMode: 'server'
    }
  },

  // 🔹 Clients
  {
    path: 'clients',
    loadComponent: () =>
      import('./components/clients/clients.component')
        .then(m => m.ClientsComponent),
    canActivate: [authGuard, permissionGuard([Permission.MANAGE_CLIENTS])]
  },

  // 🔹 Deposits
  {
    path: 'deposits',
    loadComponent: () =>
      import('./components/deposits/deposits.component')
        .then(m => m.DepositsComponent),
    canActivate: [authGuard, permissionGuard([Permission.VIEW_TICKETS])]
  },

  // 🔹 Invoices
  {
    path: 'invoices',
    loadComponent: () =>
      import('./components/invoices/invoices.component')
        .then(m => m.InvoicesComponent),
    canActivate: [authGuard, permissionGuard([Permission.MANAGE_INVOICES])]
  },
  {
    path: 'invoices/:id',
    loadComponent: () =>
      import('./components/invoices/invoice-detail.component')
        .then(m => m.InvoiceDetailComponent),
    canActivate: [authGuard, permissionGuard([Permission.MANAGE_INVOICES])]
  },

  // 🔹 Fallback
  {
    path: '**',
    redirectTo: '/login'
  }
];