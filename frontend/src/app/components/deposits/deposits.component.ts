import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { AuthService } from '../../services/auth.service';
import { Permission } from '../../models/user.model';
import { HasPermissionDirective } from '../../directives/has-permission.directive';
import { DepositsService, Deposit } from '../../services/deposits.service';
import { TicketsService } from '../../services/tickets.service';

@Component({
  selector: 'app-deposits',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, HeaderComponent, HasPermissionDirective],
  templateUrl: './deposits.component.html',
  styleUrl: './deposits.component.css'
})
export class DepositsComponent implements OnInit {
  authService = inject(AuthService);
  depositsService = inject(DepositsService);
  ticketsService = inject(TicketsService);
  router = inject(Router);
  Permission = Permission;

  searchTerm = '';
  showCreateForm = false;
  loading = signal(false);
  error = signal<string | null>(null);

  // Form fields
  newDeposit = {
    ticketId: '',
    clientName: '',
    deviceName: '',
    deviceType: '',
    depositDate: new Date().toISOString().split('T')[0]
  };

  // Deposits data from API
  deposits = signal<Deposit[]>([]);
  tickets = signal<any[]>([]);

  ngOnInit(): void {
    this.loadDeposits();
    this.loadTickets();
  }

  loadDeposits(): void {
    this.loading.set(true);
    this.error.set(null);
    this.depositsService.getAllDeposits().subscribe({
      next: (deposits) => {
        this.deposits.set(deposits);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading deposits:', err);
        this.error.set('Failed to load deposits. Please try again.');
        this.loading.set(false);
      }
    });
  }

  loadTickets(): void {
    this.ticketsService.getAllTickets().subscribe({
      next: (tickets) => {
        this.tickets.set(tickets);
      },
      error: (err) => {
        console.error('Error loading tickets:', err);
      }
    });
  }

  filteredDeposits = computed(() => {
    const deposits = this.deposits();
    if (!this.searchTerm) return deposits;
    const term = this.searchTerm.toLowerCase();
    return deposits.filter(d => {
      const depositId = (d.id || d._id || '').toString().toLowerCase();
      const ticketId = this.getTicketId(d.ticketId).toLowerCase();
      return depositId.includes(term) ||
        ticketId.includes(term) ||
        d.clientName.toLowerCase().includes(term) ||
        d.deviceName.toLowerCase().includes(term);
    });
  });

  createDeposit(): void {
    if (this.newDeposit.ticketId && this.newDeposit.clientName && this.newDeposit.deviceName) {
      this.loading.set(true);
      this.error.set(null);
      // Find the ticket to get the ticketId object
      const ticket = this.tickets().find(t => (t.id || t._id) === this.newDeposit.ticketId);
      const depositData = {
        ...this.newDeposit,
        ticketId: ticket?._id || this.newDeposit.ticketId,
        status: 'Pending'
      };
      this.depositsService.createDeposit(depositData).subscribe({
        next: (newDeposit) => {
          this.deposits.update(deposits => [...deposits, newDeposit]);
          this.resetForm();
          this.showCreateForm = false;
          this.loading.set(false);
        },
        error: (err) => {
          console.error('Error creating deposit:', err);
          this.error.set('Failed to create deposit. Please try again.');
          this.loading.set(false);
        }
      });
    }
  }

  printLabel(depositId: string): void {
    // In real app, this would print a label
    alert('Printing label for ' + depositId);
  }

  viewLabel(depositId: string): void {
    // In real app, this would show label preview
    alert('Viewing label for ' + depositId);
  }

  getDeviceIcon(deviceType: string): string {
    const icons: Record<string, string> = {
      'Laptop': '💻',
      'Printer': '🖨️',
      'Shredder': '🗑️',
      'Monitor': '🖥️',
      'Desktop': '🖥️'
    };
    return icons[deviceType] || '📱';
  }

  getStatusClass(status: string): string {
    const statusMap: Record<string, string> = {
      'Pending': 'status-pending',
      'In Progress': 'status-in-progress',
      'Completed': 'status-completed'
    };
    return statusMap[status] || '';
  }

  getTicketId(ticketId: any): string {
    if (typeof ticketId === 'object' && ticketId !== null) {
      return ticketId.id || ticketId._id || '';
    }
    return ticketId || '';
  }

  getDepositId(deposit: Deposit): string {
    return deposit.id || deposit._id || '';
  }

  resetForm(): void {
    this.newDeposit = {
      ticketId: '',
      clientName: '',
      deviceName: '',
      deviceType: '',
      depositDate: new Date().toISOString().split('T')[0]
    };
  }

  cancelCreate(): void {
    this.resetForm();
    this.showCreateForm = false;
  }
}
