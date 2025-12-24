import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  identifier = '';
  password = '';
  error = '';

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  login(): void {
    this.error = '';
    if (!this.identifier || !this.password) {
      this.error = 'Please enter your email or username and password';
      return;
    }

    this.authService.login(this.identifier, this.password).subscribe({
      next: (success) => {
        if (success) {
          const target = this.authService.getDefaultRouteForRole(this.authService.userRole());
          this.router.navigate([target]);
        }
      },
      error: (err) => {
        this.error = err?.error?.message || 'Login failed. Please try again.';
        console.error('Login error:', err);
      }
    });
  }
}

