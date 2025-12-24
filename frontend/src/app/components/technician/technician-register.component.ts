import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { UserRole } from '../../models/user.model';

@Component({
  selector: 'app-technician-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './technician-register.component.html',
  styleUrl: './technician-register.component.css'
})
export class TechnicianRegisterComponent {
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

    this.auth.register(this.name, this.email, this.password, UserRole.TECH).subscribe({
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
