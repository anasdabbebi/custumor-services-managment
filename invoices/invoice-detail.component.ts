import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HeaderComponent } from '../shared/header.component';
import { AuthService } from '../../services/auth.service';
import { Permission } from '../../models/user.model';
import { HasPermissionDirective } from '../../directives/has-permission.directive';
import { InvoicesService, Invoice } from '../../services/invoices.service';

@Component({
  selector: 'app-invoice-detail',
  standalone: true,
  imports: [CommonModule, HeaderComponent, HasPermissionDirective],
  templateUrl: './invoice-detail.component.html',
  styleUrl: './invoice-detail.component.css'
})
export class InvoiceDetailComponent implements OnInit {
  route = inject(ActivatedRoute);
  router = inject(Router);
  authService = inject(AuthService);
  invoicesService = inject(InvoicesService);
  Permission = Permission;

  invoiceId = '';
  invoice = signal<Invoice | null>(null);
  loading = signal(false);
  error = signal<string | null>(null);
  successMessage = signal<string | null>(null);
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

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.invoiceId = params['id'];
      this.fetchInvoice();
    });
  }

  fetchInvoice(): void {
    this.loading.set(true);
    this.error.set(null);
    this.successMessage.set(null);
    this.invoicesService.getInvoiceById(this.invoiceId).subscribe({
      next: (invoice) => {
        this.invoice.set(invoice);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Facture introuvable.');
        this.loading.set(false);
      }
    });
  }

  downloadInvoice(): void {
    const invoice = this.invoice();
    if (!invoice) return;
    const invoiceId = invoice.id || invoice._id || this.invoiceId;
    this.invoicesService.downloadInvoicePdf(invoiceId).subscribe({
      next: (blob) => this.triggerDownload(blob, `facture-${invoiceId}.pdf`),
      error: () => this.error.set('Impossible de generer le PDF.')
    });
  }

  emailInvoice(): void {
    const invoice = this.invoice();
    if (!invoice) return;
    if (!invoice.clientEmail && !invoice.emailedTo) {
      this.error.set('Aucune adresse email n\'est disponible.');
      return;
    }
    const invoiceId = invoice.id || invoice._id || this.invoiceId;
    this.loading.set(true);
    this.invoicesService.sendInvoiceByEmail(invoiceId, {
      to: invoice.clientEmail || invoice.emailedTo,
      subject: `Facture ${invoiceId}`
    }).subscribe({
      next: ({ invoice: updated }) => {
        this.invoice.set(updated);
        this.error.set(null);
        this.successMessage.set('Facture envoyee par email.');
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.message || 'Impossible d\'envoyer la facture.');
        this.loading.set(false);
      }
    });
  }

  markAsPaid(): void {
    const invoice = this.invoice();
    if (!invoice || invoice.status === 'PAID') {
      return;
    }
    const invoiceId = invoice.id || invoice._id || this.invoiceId;
    this.loading.set(true);
    this.invoicesService.markAsPaid(invoiceId).subscribe({
      next: (updated) => {
        this.invoice.set(updated);
        this.error.set(null);
        this.successMessage.set('Facture marquee comme payee.');
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de mettre a jour le statut.');
        this.loading.set(false);
      }
    });
  }

  getStatusClass(status?: string): string {
    if (!status) return 'status-draft';
    return this.statusClassMap[status] || 'status-draft';
  }

  getTicketRef(invoice: Invoice | null): string {
    if (!invoice) {
      return '';
    }
    if (typeof invoice.ticketId === 'object' && invoice.ticketId !== null) {
      return invoice.ticketId.id || invoice.ticketId._id || '';
    }
    return invoice.ticketId || '';
  }

  formatCurrency(amount?: number): string {
    const invoice = this.invoice();
    const currency = invoice?.currency || 'TND';
    return `${currency} ${(Number(amount) || 0).toFixed(2)}`;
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

