import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { UserRole } from '../../models/user.model';

@Component({
  selector: 'app-client-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './client-register.component.html',
  styleUrl: './client-register.component.css'
})
export class ClientRegisterComponent {
  name = '';
  email = '';
  password = '';
  error = '';

  constructor(private auth: AuthService, private router: Router) {}

  register() {
    this.error = '';
    if (!this.name || !this.email || !this.password) {
      this.error = 'All fields are required.';
      return;
    }

    this.auth.register(this.name, this.email, this.password, UserRole.RSC).subscribe({
      next: (ok) => {
        if (ok) {
          const target = this.auth.getDefaultRouteForRole(this.auth.userRole());
          this.router.navigate([target]);
        }
      },
      error: (err) => {
        this.error = err?.error?.message || 'Registration failed.';
        console.error(err);
      }
    });
  }
}
