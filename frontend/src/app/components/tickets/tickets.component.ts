import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { AuthService } from '../../services/auth.service';
import { Permission } from '../../models/user.model';
import { HasPermissionDirective } from '../../directives/has-permission.directive';
import { TicketsService, Ticket, WORKFLOW_STATUSES } from '../../services/tickets.service';
import { UsersService, User } from '../../services/users.service';
import { ClientsService, Client } from '../../services/clients.service';

interface TicketForm {
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  deviceBrand: string;
  deviceModel: string;
  deviceName: string;
  deviceType: string;
  deviceSerial: string;
  issueDescription: string;
  status: string;
  depositDate: string;
  estimatedReturnDate: string;
  laborDurationHours: number;
  partsCost: number;
  laborCost: number;
  totalCost: number;
  notes: string;
}

@Component({
  selector: 'app-tickets',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, HeaderComponent, HasPermissionDirective],
  templateUrl: './tickets.component.html',
  styleUrl: './tickets.component.css'
})
export class TicketsComponent implements OnInit {
  authService = inject(AuthService);
  ticketsService = inject(TicketsService);
  usersService = inject(UsersService);
  clientsService = inject(ClientsService);
  router = inject(Router);
  Permission = Permission;

  searchTerm = '';
  statusFilter = 'all';
  technicianFilter = 'all';
  sortBy = 'date';
  loading = signal(false);
  savingTicket = signal(false);
  error = signal<string | null>(null);
  technicians = signal<User[]>([]);
  clients = signal<Client[]>([]);
  statusOptions = WORKFLOW_STATUSES;
  showCreateForm = false;
  selectedClientId = '';
  newTicket: TicketForm = this.createEmptyTicketForm();

  statusLabels: Record<string, string> = {
    DEPOSE: 'Déposé',
    EN_COURS: 'En cours',
    TERMINE: 'Terminé',
    RENDU: 'Rendu',
    IRREPARABLE: 'Irréparable',
    PIECE_INTRUVABLE: 'Pièce introuvable'
  };

  // Tickets data from API
  tickets = signal<Ticket[]>([]);

  ngOnInit(): void {
    this.loadTickets();
    this.loadTechnicians();
    this.loadClients();
  }

  loadTickets(): void {
    this.loading.set(true);
    this.error.set(null);
    const params: any = {};
    if (this.statusFilter !== 'all') {
      params.status = this.statusFilter;
    }
    if (this.technicianFilter !== 'all') {
      params.technicianId = this.technicianFilter;
    }
    this.ticketsService.getAllTickets(params).subscribe({
      next: (tickets) => {
        this.tickets.set(tickets);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading tickets:', err);
        this.error.set('Failed to load tickets. Please try again.');
        this.loading.set(false);
      }
    });
  }

  onStatusFilterChange(): void {
    this.loadTickets();
  }

  onTechnicianFilterChange(): void {
    this.loadTickets();
  }

  loadTechnicians(): void {
    this.usersService.getAllUsers().subscribe({
      next: (users) => {
        const technicians = users.filter(user => user.role?.toUpperCase() === 'TECH');
        this.technicians.set(technicians);
      },
      error: () => {
        // non-blocking
      }
    });
  }

  loadClients(): void {
    this.clientsService.getAllClients().subscribe({
      next: (clients) => this.clients.set(clients),
      error: () => {
        // Non-blocking but log for debugging
        console.warn('Failed to load clients for ticket creation');
      }
    });
  }

  filteredTickets = computed(() => {
    let result = [...this.tickets()];

    // Filter by search term
    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      result = result.filter(t => {
        const ticketId = (t.id || t._id || '').toString().toLowerCase();
        return ticketId.includes(term) ||
          t.clientName.toLowerCase().includes(term) ||
          t.deviceName.toLowerCase().includes(term);
      });
    }

    // Filter by status
    if (this.statusFilter !== 'all') {
      result = result.filter(t => t.status === this.statusFilter);
    }

    // Filter by technician
    if (this.technicianFilter !== 'all') {
      result = result.filter(t => this.getAssignedTechnicianId(t) === this.technicianFilter);
    }

    // Sort
    if (this.sortBy === 'date') {
      result.sort((a, b) => {
        const dateA = typeof a.depositDate === 'string' ? new Date(a.depositDate) : a.depositDate;
        const dateB = typeof b.depositDate === 'string' ? new Date(b.depositDate) : b.depositDate;
        return dateB.getTime() - dateA.getTime();
      });
    } else if (this.sortBy === 'status') {
      result.sort((a, b) => a.status.localeCompare(b.status));
    } else if (this.sortBy === 'client') {
      result.sort((a, b) => a.clientName.localeCompare(b.clientName));
    }

    return result;
  });

  viewTicket(ticketId: string): void {
    this.router.navigate(['/tickets', ticketId]);
  }

  getTicketId(ticket: Ticket): string {
    return ticket.id || ticket._id || '';
  }

  getStatusClass(status: string): string {
    const statusMap: Record<string, string> = {
      DEPOSE: 'status-depose',
      EN_COURS: 'status-en-cours',
      TERMINE: 'status-termine',
      RENDU: 'status-rendu',
      IRREPARABLE: 'status-irreparable',
      PIECE_INTRUVABLE: 'status-piece'
    };
    return statusMap[status] || '';
  }

  formatStatus(status: string): string {
    return this.statusLabels[status] || status;
  }

  getTechnicianName(technicianId: string): string {
    const technician = this.technicians().find(t => (t._id || t.id) === technicianId);
    return technician?.name || '';
  }

  getTicketTechnicianName(ticket: Ticket): string {
    if (typeof ticket.assignedTechnician === 'object' && ticket.assignedTechnician) {
      return ticket.assignedTechnician.name || ticket.technicianName || '';
    }
    if (typeof ticket.assignedTechnician === 'string') {
      return this.getTechnicianName(ticket.assignedTechnician) || ticket.technicianName || '';
    }
    return ticket.technicianName || '';
  }

  private getAssignedTechnicianId(ticket: Ticket): string | null {
    if (!ticket.assignedTechnician) return null;
    if (typeof ticket.assignedTechnician === 'string') {
      return ticket.assignedTechnician;
    }
    return ticket.assignedTechnician._id || null;
  }

  downloadTicket(ticket: Ticket, kind: 'ticket' | 'label'): void {
    const observable = kind === 'label'
      ? this.ticketsService.downloadTicketLabel(this.getTicketId(ticket))
      : this.ticketsService.downloadTicketPdf(this.getTicketId(ticket));
    observable.subscribe({
      next: (blob) => {
        const fileName = `${this.getTicketId(ticket)}-${kind}.pdf`;
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.target = '_blank';
        link.click();
        window.URL.revokeObjectURL(url);
      },
      error: (err) => {
        console.error('PDF download failed', err);
      }
    });
  }

  toggleCreateForm(): void {
    this.showCreateForm = !this.showCreateForm;
    if (!this.showCreateForm) {
      this.resetTicketForm();
    }
  }

  onClientSelection(clientId: string): void {
    this.selectedClientId = clientId;
    const client = this.clients().find(c => (c.id || c._id) === clientId);
    if (!client) {
      this.newTicket.clientId = '';
      return;
    }
    this.newTicket.clientId = client._id || client.id || '';
    this.newTicket.clientName = client.name;
    this.newTicket.clientEmail = client.email;
    this.newTicket.clientPhone = client.phone;
    this.newTicket.clientAddress = client.address;
  }

  updateCostTotals(): void {
    const labor = Number(this.newTicket.laborCost) || 0;
    const parts = Number(this.newTicket.partsCost) || 0;
    this.newTicket.totalCost = Number((labor + parts).toFixed(2));
  }

  createTicket(): void {
    if (!this.newTicket.clientId || !this.newTicket.clientName || !this.newTicket.deviceName || !this.newTicket.deviceType || !this.newTicket.issueDescription) {
      this.error.set('Completez les informations obligatoires (client, appareil, description).');
      return;
    }

    this.savingTicket.set(true);
    this.error.set(null);

    const payload: Partial<Ticket> = {
      clientId: this.newTicket.clientId,
      clientName: this.newTicket.clientName,
      clientEmail: this.newTicket.clientEmail,
      clientPhone: this.newTicket.clientPhone,
      clientAddress: this.newTicket.clientAddress,
      deviceBrand: this.newTicket.deviceBrand,
      deviceModel: this.newTicket.deviceModel,
      deviceName: this.newTicket.deviceName,
      deviceType: this.newTicket.deviceType,
      deviceSerial: this.newTicket.deviceSerial,
      issueDescription: this.newTicket.issueDescription,
      status: this.newTicket.status,
      depositDate: new Date(this.newTicket.depositDate).toISOString(),
      estimatedReturnDate: new Date(this.newTicket.estimatedReturnDate).toISOString(),
      laborDurationHours: this.newTicket.laborDurationHours,
      laborCost: Number(this.newTicket.laborCost) || 0,
      partsCost: Number(this.newTicket.partsCost) || 0,
      totalCost: Number(this.newTicket.totalCost) || 0,
      notes: this.newTicket.notes ? [this.newTicket.notes] : []
    } as Partial<Ticket>;

    this.ticketsService.createTicket(payload).subscribe({
      next: (ticket) => {
        this.tickets.update(tickets => [ticket, ...tickets]);
        this.resetTicketForm();
        this.showCreateForm = false;
        this.savingTicket.set(false);
      },
      error: (err) => {
        console.error('Error creating ticket:', err);
        this.error.set(err.error?.message || 'Impossible de créer le ticket.');
        this.savingTicket.set(false);
      }
    });
  }

  private resetTicketForm(): void {
    this.newTicket = this.createEmptyTicketForm();
    this.selectedClientId = '';
  }

  private createEmptyTicketForm(): TicketForm {
    const today = new Date();
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    return {
      clientId: '',
      clientName: '',
      clientEmail: '',
      clientPhone: '',
      clientAddress: '',
      deviceBrand: '',
      deviceModel: '',
      deviceName: '',
      deviceType: '',
      deviceSerial: '',
      issueDescription: '',
      status: 'DEPOSE',
      depositDate: today.toISOString().split('T')[0],
      estimatedReturnDate: nextWeek.toISOString().split('T')[0],
      laborDurationHours: 0,
      partsCost: 0,
      laborCost: 0,
      totalCost: 0,
      notes: ''
    };
  }
}
