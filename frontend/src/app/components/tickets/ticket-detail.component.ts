import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { AuthService } from '../../services/auth.service';
import { Permission } from '../../models/user.model';
import { HasPermissionDirective } from '../../directives/has-permission.directive';
import { TicketsService, Ticket, WORKFLOW_STATUSES } from '../../services/tickets.service';
import { UsersService, User } from '../../services/users.service';

@Component({
  selector: 'app-ticket-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, HeaderComponent, HasPermissionDirective],
  templateUrl: './ticket-detail.component.html',
  styleUrl: './ticket-detail.component.css'
})
export class TicketDetailComponent implements OnInit {
  route = inject(ActivatedRoute);
  router = inject(Router);
  authService = inject(AuthService);
  ticketsService = inject(TicketsService);
  usersService = inject(UsersService);
  Permission = Permission;

  ticketId = '';
  ticket: Ticket | null = null;
  newStatus = '';
  statusNote = '';
  statusOptions = WORKFLOW_STATUSES;
  technicians: User[] = [];
  selectedTechnician = '';
  technicianEmail = '';
  loading = signal(false);
  savingStatus = signal(false);
  assigningTechnician = signal(false);
  error = signal<string | null>(null);

  statusLabels: Record<string, string> = {
    DEPOSE: 'Déposé',
    EN_COURS: 'En cours',
    TERMINE: 'Terminé',
    RENDU: 'Rendu',
    IRREPARABLE: 'Irréparable',
    PIECE_INTRUVABLE: 'Pièce introuvable'
  };
  technicianTaskCount = 0;
  technicianTasksPreview: Ticket[] = [];

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.ticketId = params['id'];
      this.loadTicket();
      this.loadTechnicians();
    });
  }

  updateStatus(): void {
    if (!this.ticket || this.newStatus === this.ticket.status) {
      return;
    }
    this.savingStatus.set(true);
    this.ticketsService.updateStatus(this.ticketId, {
      status: this.newStatus,
      note: this.statusNote,
      updatedBy: this.authService.user()?.name
    }).subscribe({
      next: (ticket) => {
        this.ticket = ticket;
        this.newStatus = ticket.status;
        this.statusNote = '';
        this.savingStatus.set(false);
      },
      error: () => {
        this.error.set('Impossible de mettre à jour le statut.');
        this.savingStatus.set(false);
      }
    });
  }

  assignTechnician(): void {
    if (!this.ticket || !this.selectedTechnician) {
      return;
    }
    this.assigningTechnician.set(true);
    const technician = this.technicians.find(t => (t._id || t.id) === this.selectedTechnician);
    this.ticketsService.assignTechnician(this.ticketId, {
      technicianId: this.selectedTechnician,
      technicianName: technician?.name,
      technicianEmail: technician?.email,
      updatedBy: this.authService.user()?.name
    }).subscribe({
      next: (ticket) => {
        this.ticket = ticket;
        this.loadTechnicianTasks(this.selectedTechnician);
        this.assigningTechnician.set(false);
      },
      error: () => {
        this.error.set('Impossible d\'assigner le technicien.');
        this.assigningTechnician.set(false);
      }
    });
  }

  downloadPdf(kind: 'ticket' | 'label'): void {
    if (!this.ticket) return;
    const observable = kind === 'label'
      ? this.ticketsService.downloadTicketLabel(this.ticketId)
      : this.ticketsService.downloadTicketPdf(this.ticketId);
    observable.subscribe({
      next: (blob) => {
        const fileName = `${this.ticket?.id || this.ticket?._id}-${kind}.pdf`;
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.target = '_blank';
        link.click();
        window.URL.revokeObjectURL(url);
      }
    });
  }

  generateInvoice(): void {
    this.router.navigate(['/invoices', 'new'], { 
      queryParams: { ticketId: this.ticket?.id } 
    });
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

  technicianName(): string {
    if (!this.ticket) return '';
    const tech = this.ticket.assignedTechnician;
    if (typeof tech === 'object' && tech) {
      return tech.name || this.ticket.technicianName || '';
    }
    return this.ticket.technicianName || '';
  }

  private loadTicket(): void {
    this.loading.set(true);
    this.error.set(null);
    this.ticketsService.getTicketById(this.ticketId).subscribe({
      next: (ticket) => {
        this.ticket = ticket;
        this.newStatus = ticket.status;
        const assignedId = this.getAssignedTechnicianId(ticket);
        if (assignedId) {
          this.selectedTechnician = assignedId;
          this.loadTechnicianTasks(assignedId);
        }
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Ticket introuvable ou indisponible.');
        this.loading.set(false);
      }
    });
  }

  private loadTechnicians(): void {
    this.usersService.getAllUsers().subscribe({
      next: (users) => {
        this.technicians = users.filter(user => user.role?.toUpperCase() === 'TECH');
      }
    });
  }

  private getAssignedTechnicianId(ticket: Ticket): string | null {
    if (!ticket.assignedTechnician) return null;
    if (typeof ticket.assignedTechnician === 'string') {
      return ticket.assignedTechnician;
    }
    return ticket.assignedTechnician._id || null;
  }

  private loadTechnicianTasks(technicianId: string): void {
    this.ticketsService.getTechnicianTasks(technicianId).subscribe({
      next: (response) => {
        this.technicianTaskCount = response.count;
        this.technicianTasksPreview = response.tickets.slice(0, 3);
      },
      error: () => {
        this.technicianTaskCount = 0;
        this.technicianTasksPreview = [];
      }
    });
  }
}

