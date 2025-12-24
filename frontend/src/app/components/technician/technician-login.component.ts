import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-technician-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './technician-login.component.html',
  styleUrl: './technician-login.component.css'
})
export class TechnicianLoginComponent {
  email = '';
  password = '';
  error = '';

  constructor(private auth: AuthService, private router: Router) {}

  login() {
    this.error = '';
    if (!this.email || !this.password) {
      this.error = 'Please enter email and password';
      return;
    }

    this.auth.login(this.email, this.password).subscribe({
      next: (ok) => {
        if (ok) {
          const target = this.auth.getDefaultRouteForRole(this.auth.userRole());
          this.router.navigate([target]);
        }
      },
      error: (err) => {
        this.error = err?.error?.message || 'Login failed.';
        console.error(err);
      }
    });
  }
}
