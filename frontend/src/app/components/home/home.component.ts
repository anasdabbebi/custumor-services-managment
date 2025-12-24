// src/app/components/home/home.component.ts
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="home">
      <h1>Customer Service Management</h1>
      
      <div class="role-selection">
        <div class="role-card">
          <h2>Client</h2>
          <p>Create and track service requests</p>
          <div class="buttons">
            <a routerLink="/client/login" class="btn">Login</a>
            <a routerLink="/client/register" class="btn outline">Register</a>
          </div>
        </div>
        
        <div class="role-card">
          <h2>Technician</h2>
          <p>Manage assigned tickets</p>
          <div class="buttons">
            <a routerLink="/technician/login" class="btn">Login</a>
            <a routerLink="/technician/register" class="btn outline">Register</a>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .home {
      padding: 2rem;
      text-align: center;
    }
    
    .role-selection {
      display: flex;
      justify-content: center;
      gap: 2rem;
      margin-top: 3rem;
    }
    
    .role-card {
      border: 1px solid #ddd;
      border-radius: 10px;
      padding: 2rem;
      width: 300px;
    }
    
    .buttons {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-top: 1rem;
    }
    
    .btn {
      padding: 0.75rem;
      background: #007bff;
      color: white;
      text-decoration: none;
      border-radius: 5px;
    }
    
    .outline {
      background: white;
      color: #007bff;
      border: 1px solid #007bff;
    }
  `]
})
export class HomeComponent {}