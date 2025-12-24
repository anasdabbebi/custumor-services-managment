import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { AuthService } from '../../services/auth.service';
import { Permission } from '../../models/user.model';
import { HasPermissionDirective } from '../../directives/has-permission.directive';
import { InvoicesService, Invoice } from '../../services/invoices.service';
import { TicketsService, Ticket } from '../../services/tickets.service';

type NewInvoiceForm = {
  ticketId: string;
  invoiceDate: string;
  dueDate: string;
  sendEmail: boolean;
  emailTo: string;
  emailSubject: string;
  emailBody: string;
};

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, HeaderComponent, HasPermissionDirective],
  templateUrl: './invoices.component.html',
  styleUrl: './invoices.component.css'
})
export class InvoicesComponent implements OnInit {
  authService = inject(AuthService);
  invoicesService = inject(InvoicesService);
  ticketsService = inject(TicketsService);
  router = inject(Router);
  Permission = Permission;

  searchTerm = '';
  statusFilter = 'all';
  loading = signal(false);
  error = signal<string | null>(null);
  createError = signal<string | null>(null);
  showCreateForm = signal(false);
  creating = signal(false);

  // Invoices data from API
  invoices = signal<Invoice[]>([]);
  tickets = signal<Ticket[]>([]);
  newInvoiceForm = signal<NewInvoiceForm>({
    ticketId: '',
    invoiceDate: new Date().toISOString().substring(0, 10),
    dueDate: this.computeFutureDate(7),
    sendEmail: false,
    emailTo: '',
    emailSubject: 'Votre facture est disponible',
    emailBody: ''
  });

  ngOnInit(): void {
    this.loadInvoices();
    this.loadTickets();
  }

  loadInvoices(): void {
    this.loading.set(true);
    this.error.set(null);
    const params: any = {};
    if (this.statusFilter !== 'all') {
      params.paymentStatus = this.statusFilter;
    }
    this.invoicesService.getAllInvoices(params).subscribe({
      next: (invoices) => {
        this.invoices.set(invoices);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading invoices:', err);
        this.error.set('Failed to load invoices. Please try again.');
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
        console.error('Failed to load tickets for invoices', err);
      }
    });
  }

  onStatusFilterChange(): void {
    this.loadInvoices();
  }

  filteredInvoices = computed(() => {
    let result = [...this.invoices()];

    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      result = result.filter(i => {
        const invoiceId = (i.id || i._id || '').toString().toLowerCase();
        const ticketId = this.getTicketId(i.ticketId).toLowerCase();
        return invoiceId.includes(term) ||
          ticketId.includes(term) ||
          i.clientName.toLowerCase().includes(term);
      });
    }

    if (this.statusFilter !== 'all') {
      result = result.filter(i => i.paymentStatus === this.statusFilter);
    }

    return result;
  });

  revenueSummary = computed(() => {
    const invoices = this.invoices();
    const total = invoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
    const paid = invoices
      .filter(inv => inv.paymentStatus === 'Paid')
      .reduce((sum, inv) => sum + (inv.total || 0), 0);
    const pending = invoices
      .filter(inv => inv.paymentStatus === 'Pending')
      .reduce((sum, inv) => sum + (inv.total || 0), 0);
    
    return { total, paid, pending };
  });

  selectedTicket = computed(() => {
    const id = this.newInvoiceForm().ticketId;
    if (!id) {
      return null;
    }
    return this.tickets().find(ticket => this.getTicketValue(ticket) === id) || null;
  });

  viewInvoice(invoiceId: string): void {
    this.router.navigate(['/invoices', invoiceId]);
  }

  markAsPaid(invoiceId: string): void {
    this.loading.set(true);
    this.invoicesService.markAsPaid(invoiceId).subscribe({
      next: () => {
        this.loadInvoices();
      },
      error: (err) => {
        console.error('Error marking invoice as paid:', err);
        this.error.set('Failed to update invoice. Please try again.');
        this.loading.set(false);
      }
    });
  }

  printInvoice(invoiceId: string): void {
    // In real app, this would open print dialog
    this.viewInvoice(invoiceId);
    setTimeout(() => window.print(), 100);
  }

  getStatusClass(status?: string | null): string {
    return (status || '') === 'Paid' ? 'status-paid' : 'status-pending';
  }

  getTicketId(ticketId: any): string {
    if (typeof ticketId === 'object' && ticketId !== null) {
      return ticketId.id || ticketId._id || '';
    }
    return ticketId || '';
  }

  getTicketValue(ticket: Ticket): string {
    return ticket._id || ticket.id || '';
  }

  getTicketLabel(ticket: Ticket): string {
    return ticket.id || ticket._id || '';
  }

  getInvoiceId(invoice: Invoice): string {
    return invoice.id || invoice._id || '';
  }

  toggleCreateForm(): void {
    this.showCreateForm.update(current => !current);
    this.createError.set(null);
  }

  updateFormField<K extends keyof NewInvoiceForm>(field: K, value: NewInvoiceForm[K]): void {
    this.newInvoiceForm.update(form => ({ ...form, [field]: value }));
  }

  onTicketChange(ticketId: string): void {
    this.newInvoiceForm.update(form => ({ ...form, ticketId }));
    const ticket = this.tickets().find(t => this.getTicketValue(t) === ticketId);
    if (ticket) {
      this.newInvoiceForm.update(form => ({
        ...form,
        emailTo: ticket.clientEmail || form.emailTo
      }));
    }
  }

  submitInvoice(): void {
    const form = this.newInvoiceForm();
    if (!form.ticketId) {
      this.createError.set('Sélectionnez un ticket à facturer.');
      return;
    }
    const payload: any = {
      ticketId: form.ticketId,
      invoiceDate: form.invoiceDate,
      dueDate: form.dueDate,
      sendEmail: form.sendEmail,
      emailTo: form.sendEmail ? form.emailTo : undefined,
      emailSubject: form.sendEmail ? form.emailSubject : undefined,
      emailBody: form.sendEmail ? form.emailBody : undefined
    };
    this.creating.set(true);
    this.createError.set(null);
    this.invoicesService.createInvoice(payload).subscribe({
      next: () => {
        this.creating.set(false);
        this.showCreateForm.set(false);
        this.resetForm();
        this.loadInvoices();
      },
      error: (err) => {
        console.error('Failed to create invoice', err);
        this.createError.set(err.error?.message || 'Impossible de créer la facture.');
        this.creating.set(false);
      }
    });
  }

  private resetForm(): void {
    this.newInvoiceForm.set({
      ticketId: '',
      invoiceDate: new Date().toISOString().substring(0, 10),
      dueDate: this.computeFutureDate(7),
      sendEmail: false,
      emailTo: '',
      emailSubject: 'Votre facture est disponible',
      emailBody: ''
    });
  }

  private computeFutureDate(offsetDays: number): string {
    const date = new Date();
    date.setDate(date.getDate() + offsetDays);
    return date.toISOString().substring(0, 10);
  }
}
