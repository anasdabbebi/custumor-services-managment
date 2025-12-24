# Role-Based Access Control (RBAC) Implementation

This document explains the RBAC system implemented for RepairHub.

## User Roles

### ADMIN – Administrateur Système
- **Responsabilités:** gérer les comptes utilisateurs, paramétrer l'application et superviser les tableaux de bord globaux.
- **Permissions clés:** `MANAGE_USERS`, `VIEW_DASHBOARD`, `VIEW_STATISTICS`, `VIEW_URGENT_TICKETS`, `CONFIGURE_SYSTEM`.
- **Restrictions:** aucune action opérationnelle (pas de création de tickets, dépôts ou factures). L'administrateur ne peut plus accéder à la facturation ni aux opérations quotidiennes.

### RSC – Responsable Service Client
- **Responsabilités:** accueil client, création des fiches de réparation, suivi des dépôts et relances urgentes.
- **Permissions clés:** gestion des clients, création/édition de tickets, mise à jour des statuts, création de dépôts, consultation du dashboard opérationnel.
- **Restrictions:** pas d'accès à la facturation, aux revenus ni à la gestion des utilisateurs.

### RESP – Responsable Clientèle (Facturation)
- **Responsabilités:** superviser l'atelier, valider les réparations, piloter la facturation et la visibilité financière.
- **Permissions clés:** tout ce que peut faire un RSC **+** gestion des dépôts, des factures et consultation des revenus/statistiques.
- **Restrictions:** pas de gestion utilisateur ni de configuration système.

### TECH – Technicien Atelier
- **Responsabilités:** intervenir sur les tickets assignés, enregistrer la main d'œuvre et les pièces utilisées.
- **Permissions clés:** consulter les tickets, mettre à jour les statuts, ajouter des notes/diagnostics et visualiser les urgences.
- **Restrictions:** pas de création de tickets, pas d'accès clients ou factures, pas de gestion utilisateur.

## Implementation Details

### Models (`src/app/models/user.model.ts`)
- `UserRole` enum: Defines the three user roles
- `Permission` enum: Defines all system permissions
- `ROLE_PERMISSIONS` mapping: Maps each role to its permissions
- `User` interface: User data structure

### Services (`src/app/services/auth.service.ts`)
- `AuthService`: Manages authentication and authorization
  - `login()`: Authenticate user and set permissions
  - `logout()`: Clear user session
  - `hasPermission()`: Check if user has specific permission
  - `hasRole()`: Check if user has specific role
  - Uses Angular signals for reactive state management

### Guards (`src/app/guards/`)
- `authGuard`: Ensures user is authenticated
- `roleGuard`: Restricts routes to specific roles
- `permissionGuard`: Restricts routes based on permissions

### Directives (`src/app/directives/`)
- `HasPermissionDirective` (`*appHasPermission`): Conditionally render UI based on permissions
- `HasRoleDirective` (`*appHasRole`): Conditionally render UI based on roles

### Usage Examples

#### Route Protection
```typescript
{
  path: 'invoices',
  canActivate: [authGuard, permissionGuard([Permission.MANAGE_INVOICES])]
}
```

#### Template Usage
```html
<!-- Show only if user has permission -->
<div *appHasPermission="Permission.VIEW_REVENUE">
  Revenue: ${{ revenue }}
</div>

<!-- Show only for Admin and Customer Service -->
<div *appHasRole="[UserRole.ADMIN, UserRole.RSC]">
  Action Cards
</div>
```

#### Component Usage
```typescript
if (this.authService.hasPermission(Permission.MANAGE_USERS)) {
  // Allow user management
}
```

## Dashboard Views

### Admin Dashboard
- Full dashboard with all statistics
- Revenue tracking
- All tickets (recent and urgent)
- User management access
- System settings access

### RSC Dashboard
- Reduced statistics (no revenue)
- Client management
- Ticket creation and viewing
- Deposit/device intake
- No user management or system settings

### RESP Dashboard
- Same cards as RSC plus revenue, invoices and ticket management
- Still restricted from user management/system configuration

### Technician Dashboard
- Focused on urgent tickets
- Ticket status updates
- Technical notes and diagnosis
- No client management or ticket creation

## Testing the System

1. **Login as ADMIN (admin/admin123)** – Accès limité à la gestion des utilisateurs et aux tableaux de bord globaux (aucune facturation).
2. **Login as RSC (rsc/rsc123)** – Vue front-office : clients, tickets, dépôts et urgences seulement.
3. **Login as RESP (resp/resp123)** – Vue opérations + facturation : accès exclusif aux factures, revenus et statistiques.
4. **Login as TECH (tech/tech123)** – Vue atelier : tickets assignés, notes techniques et urgences.

## Future Enhancements

- Backend API integration for real authentication
- JWT token management
- Session timeout handling
- Permission caching for performance
- Audit logging for permission checks

