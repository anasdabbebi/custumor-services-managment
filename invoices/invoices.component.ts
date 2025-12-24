import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { AuthService } from '../../services/auth.service';
import { Permission } from '../../models/user.model';
import { HasPermissionDirective } from '../../directives/has-permission.directive';
import { InvoicesService, Invoice } from '../../services/invoices.service';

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
  router = inject(Router);
  Permission = Permission;

  searchTerm = '';
  statusFilter = 'all';
  loading = signal(false);
  error = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  statusOptions = [
    { value: 'all', label: 'Tous les statuts' },
    { value: 'DRAFT', label: 'Brouillon' },
    { value: 'ISSUED', label: '\u00C9mise' },
    { value: 'PAID', label: 'Pay\u00E9e' }
  ];
  statusLabels: Record<string, string> = {
    DRAFT: 'Brouillon',
    ISSUED: '\u00C9mise',
    PAID: 'Pay\u00E9e'
  };
  statusClassMap: Record<string, string> = {
    DRAFT: 'status-draft',
    ISSUED: 'status-issued',
    PAID: 'status-paid'
  };

  // Invoices data from API
  invoices = signal<Invoice[]>([]);

  ngOnInit(): void {
    this.loadInvoices();
  }

  loadInvoices(): void {
    this.loading.set(true);
    this.error.set(null);
    const params: any = {};
    if (this.statusFilter !== 'all') {
      params.status = this.statusFilter;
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

  onStatusFilterChange(): void {
    this.successMessage.set(null);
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
      result = result.filter(i => i.status === this.statusFilter);
    }

    return result;
  });

  revenueSummary = computed(() => {
    const invoices = this.invoices();
    const total = invoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
    const paid = invoices
      .filter(inv => inv.status === 'PAID')
      .reduce((sum, inv) => sum + (inv.total || 0), 0);
    const outstanding = invoices
      .filter(inv => inv.status !== 'PAID')
      .reduce((sum, inv) => sum + (inv.total || 0), 0);
    const drafts = invoices.filter(inv => inv.status === 'DRAFT').length;
    const issued = invoices.filter(inv => inv.status === 'ISSUED').length;
    
    return { total, paid, outstanding, drafts, issued };
  });

  viewInvoice(invoiceId: string): void {
    this.router.navigate(['/invoices', invoiceId]);
  }

  markAsPaid(invoiceId: string): void {
    this.loading.set(true);
    this.invoicesService.markAsPaid(invoiceId).subscribe({
      next: () => {
        this.error.set(null);
        this.successMessage.set('Facture marquee comme payee.');
        this.loadInvoices();
      },
      error: (err) => {
        console.error('Error marking invoice as paid:', err);
        this.error.set('Failed to update invoice. Please try again.');
        this.loading.set(false);
      }
    });
  }

  downloadInvoice(invoice: Invoice): void {
    const invoiceId = this.getInvoiceId(invoice);
    this.invoicesService.downloadInvoicePdf(invoiceId).subscribe({
      next: (blob) => this.triggerDownload(blob, `facture-${invoiceId}.pdf`),
      error: (err) => {
        console.error('Unable to export invoice', err);
        this.error.set('Impossible de generer le PDF de la facture.');
      }
    });
  }

  emailInvoice(invoice: Invoice): void {
    const invoiceId = this.getInvoiceId(invoice);
    if (!invoice.clientEmail && !invoice.emailedTo) {
      this.error.set('Aucune adresse email disponible pour cette facture.');
      return;
    }
    this.loading.set(true);
    this.invoicesService.sendInvoiceByEmail(invoiceId, {
      to: invoice.clientEmail || invoice.emailedTo,
      subject: `Facture ${invoice.id || invoice._id}`
    }).subscribe({
      next: ({ invoice: updated }) => {
        this.error.set(null);
        this.successMessage.set('Facture envoyee par email.');
        this.loading.set(false);
        this.invoices.update(list => list.map(item => this.getInvoiceId(item) === invoiceId ? updated : item));
      },
      error: (err) => {
        console.error('Unable to email invoice', err);
        this.error.set(err.error?.message || 'L\'envoi par email a echoue.');
        this.loading.set(false);
      }
    });
  }

  getStatusClass(status: string): string {
    return this.statusClassMap[status] || 'status-draft';
  }

  getTicketId(ticketId: any): string {
    if (typeof ticketId === 'object' && ticketId !== null) {
      return ticketId.id || ticketId._id || '';
    }
    return ticketId || '';
  }

  getInvoiceId(invoice: Invoice): string {
    return invoice.id || invoice._id || '';
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);
  }
}
