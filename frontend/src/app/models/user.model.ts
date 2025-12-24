export enum UserRole {
  ADMIN = 'ADMIN',
  RSC = 'RSC',
  RESP = 'RESP',
  TECH = 'TECH'
}

export enum Permission {
  // User Management
  MANAGE_USERS = 'manage_users',
  
  // Client Management
  MANAGE_CLIENTS = 'manage_clients',
  
  // Ticket Management
  MANAGE_TICKETS = 'manage_tickets',
  CREATE_TICKETS = 'create_tickets',
  VIEW_TICKETS = 'view_tickets',
  UPDATE_TICKET_STATUS = 'update_ticket_status',
  
  // Deposit/Device Management
  MANAGE_DEPOSITS = 'manage_deposits',
  CREATE_DEPOSITS = 'create_deposits',
  
  // Invoice & Revenue
  MANAGE_INVOICES = 'manage_invoices',
  VIEW_REVENUE = 'view_revenue',
  
  // Dashboard & Statistics
  VIEW_DASHBOARD = 'view_dashboard',
  VIEW_STATISTICS = 'view_statistics',
  VIEW_URGENT_TICKETS = 'view_urgent_tickets',
  
  // System Settings
  CONFIGURE_SYSTEM = 'configure_system'
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  name: string;
  permissions: Permission[];
}

// Role to Permissions mapping
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.ADMIN]: [
    Permission.MANAGE_USERS,
    Permission.MANAGE_CLIENTS,
    Permission.MANAGE_TICKETS,
    Permission.CREATE_TICKETS,
    Permission.VIEW_TICKETS,
    Permission.UPDATE_TICKET_STATUS,
    Permission.MANAGE_DEPOSITS,
    Permission.CREATE_DEPOSITS,
    Permission.MANAGE_INVOICES,
    Permission.VIEW_REVENUE,
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_STATISTICS,
    Permission.VIEW_URGENT_TICKETS,
    Permission.CONFIGURE_SYSTEM
  ],
  [UserRole.RSC]: [
    Permission.MANAGE_CLIENTS,
    Permission.MANAGE_TICKETS,
    Permission.CREATE_TICKETS,
    Permission.VIEW_TICKETS,
    Permission.UPDATE_TICKET_STATUS,
    Permission.MANAGE_DEPOSITS,
    Permission.CREATE_DEPOSITS,
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_URGENT_TICKETS
  ],
  [UserRole.RESP]: [
    Permission.MANAGE_CLIENTS,
    Permission.MANAGE_TICKETS,
    Permission.CREATE_TICKETS,
    Permission.VIEW_TICKETS,
    Permission.UPDATE_TICKET_STATUS,
    Permission.MANAGE_DEPOSITS,
    Permission.CREATE_DEPOSITS,
    Permission.MANAGE_INVOICES,
    Permission.VIEW_REVENUE,
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_STATISTICS,
    Permission.VIEW_URGENT_TICKETS
  ],
  [UserRole.TECH]: [
    Permission.VIEW_TICKETS,
    Permission.UPDATE_TICKET_STATUS,
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_URGENT_TICKETS
  ]
};

