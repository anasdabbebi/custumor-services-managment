import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  _id?: string;
  id?: string;
  ticketId: string | any;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  deviceName: string;
  deviceType?: string;
  currency?: string;
  invoiceDate: string | Date;
  dueDate: string | Date;
  items: InvoiceItem[];
  subtotal: number;
  vatRate?: number;
  tax: number;
  total: number;
  status: 'DRAFT' | 'ISSUED' | 'PAID';
  paymentStatus?: 'Paid' | 'Pending';
  paidDate?: string | Date;
  emailedAt?: string | Date;
  emailedTo?: string;
  createdAt?: string;
  updatedAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class InvoicesService {
  constructor(private api: ApiService) {}

  getAllInvoices(params?: { paymentStatus?: string; ticketId?: string }): Observable<Invoice[]> {
    return this.api.get<Invoice[]>('/invoices', params);
  }

  getInvoiceById(id: string): Observable<Invoice> {
    return this.api.get<Invoice>(`/invoices/${id}`);
  }

  createInvoice(invoice: Partial<Invoice>): Observable<Invoice> {
    return this.api.post<Invoice>('/invoices', invoice);
  }

  updateInvoice(id: string, invoice: Partial<Invoice>): Observable<Invoice> {
    return this.api.put<Invoice>(`/invoices/${id}`, invoice);
  }

  markAsPaid(id: string): Observable<Invoice> {
    return this.api.patch<Invoice>(`/invoices/${id}/pay`);
  }

  downloadInvoicePdf(id: string): Observable<Blob> {
    return this.api.download(`/invoices/${id}/pdf`);
  }

  sendInvoiceByEmail(id: string, payload: { to?: string; cc?: string; subject?: string; message?: string }): Observable<{ message: string; invoice: Invoice }> {
    return this.api.post<{ message: string; invoice: Invoice }>(`/invoices/${id}/email`, payload);
  }

  deleteInvoice(id: string): Observable<{ message: string }> {
    return this.api.delete<{ message: string }>(`/invoices/${id}`);
  }
}

