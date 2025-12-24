import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HeaderComponent } from '../shared/header.component';

interface Invoice {
  id: string;
  ticketId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  deviceName: string;
  deviceType: string;
  invoiceDate: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  total: number;
  paymentStatus: 'Paid' | 'Pending';
  paidDate?: string;
}

interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

@Component({
  selector: 'app-invoice-detail',
  standalone: true,
  imports: [CommonModule, HeaderComponent],
  templateUrl: './invoice-detail.component.html',
  styleUrl: './invoice-detail.component.css'
})
export class InvoiceDetailComponent implements OnInit {
  route = inject(ActivatedRoute);
  router = inject(Router);

  invoiceId = '';
  invoice: Invoice | null = null;

  // Mock data
  private invoicesData: Invoice[] = [
    {
      id: 'INV-00001237',
      ticketId: 'TKT-00001237',
      clientName: 'John Smith',
      clientEmail: 'john.smith@email.com',
      clientPhone: '(555) 123-4567',
      clientAddress: '123 Main St, City, State 12345',
      deviceName: 'HP EliteBook 840',
      deviceType: 'Laptop',
      invoiceDate: '2024-01-15',
      dueDate: '2024-01-29',
      items: [
        { description: 'Screen Replacement', quantity: 1, unitPrice: 150, total: 150 },
        { description: 'Battery Replacement', quantity: 1, unitPrice: 75, total: 75 }
      ],
      subtotal: 225,
      tax: 18,
      total: 243,
      paymentStatus: 'Paid',
      paidDate: '2024-01-16'
    },
    {
      id: 'INV-00001235',
      ticketId: 'TKT-00001235',
      clientName: 'Sarah Johnson',
      clientEmail: 'sarah.johnson@email.com',
      clientPhone: '(555) 345-6789',
      clientAddress: '789 Pine Rd, City, State 12345',
      deviceName: 'HP LaserJet Pro M404n',
      deviceType: 'Printer',
      invoiceDate: '2024-01-14',
      dueDate: '2024-01-28',
      items: [
        { description: 'Print Head Cleaning', quantity: 1, unitPrice: 45, total: 45 },
        { description: 'Roller Replacement', quantity: 1, unitPrice: 60, total: 60 }
      ],
      subtotal: 105,
      tax: 8.40,
      total: 113.40,
      paymentStatus: 'Pending'
    }
  ];

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.invoiceId = params['id'];
      this.invoice = this.invoicesData.find(i => i.id === this.invoiceId) || null;
    });
  }

  printInvoice(): void {
    window.print();
  }

  getStatusClass(status: string): string {
    return status === 'Paid' ? 'status-paid' : 'status-pending';
  }
}
