import { Directive, Input, TemplateRef, ViewContainerRef, inject, effect } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { Permission } from '../models/user.model';

@Directive({
  selector: '[appHasPermission]',
  standalone: true
})
export class HasPermissionDirective {
  private authService = inject(AuthService);
  private templateRef = inject(TemplateRef<any>);
  private viewContainer = inject(ViewContainerRef);

  private requiredPermissions: Permission[] = [];
  private requireAll = false;

  constructor() {
    // React to auth changes
    effect(() => {
      this.updateView();
    });
  }

  @Input() set appHasPermission(permissions: Permission | Permission[]) {
    this.requiredPermissions = Array.isArray(permissions) ? permissions : [permissions];
    this.updateView();
  }

  @Input() set appHasPermissionRequireAll(value: boolean) {
    this.requireAll = value;
    this.updateView();
  }

  private updateView(): void {
    // Always clear first to prevent duplicates
    this.viewContainer.clear();
    
    const hasAccess = this.requireAll
      ? this.authService.hasAllPermissions(this.requiredPermissions)
      : this.authService.hasAnyPermission(this.requiredPermissions);

    if (hasAccess) {
      this.viewContainer.createEmbeddedView(this.templateRef);
    }
  }
}

