import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export const WORKFLOW_STATUSES = ['DEPOSE', 'EN_COURS', 'TERMINE', 'RENDU', 'IRREPARABLE', 'PIECE_INTRUVABLE'] as const;

export interface StatusHistory {
  status: string;
  date: string | Date;
  updatedBy: string;
  note?: string;
}

export interface UsedPart {
  name: string;
  partNumber?: string;
  quantity: number;
  unitCost: number;
}

export interface TicketNotification {
  message: string;
  createdAt: string | Date;
  createdFor?: string;
  read: boolean;
}

export interface ActivityEntry {
  action: string;
  field?: string;
  oldValue?: unknown;
  newValue?: unknown;
  performedBy: string;
  timestamp: string | Date;
}

export interface TechnicianRef {
  _id?: string;
  name?: string;
  email?: string;
  username?: string;
  role?: string;
}

export interface Ticket {
  _id?: string;
  id?: string;
  clientId?: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress?: string;
  deviceBrand?: string;
  deviceModel?: string;
  deviceName: string;
  deviceType: string;
  deviceSerial?: string;
  serialNumber?: string;
  issueDescription: string;
  finalDiagnosis?: string;
  status: string;
  estimatedReturnDate: string | Date;
  depositDate: string | Date;
  usedParts?: UsedPart[];
  laborDurationHours?: number;
  partsCost: number;
  laborCost: number;
  totalCost: number;
  workshopComment?: string;
  notes?: string[];
  statusHistory: StatusHistory[];
  assignedTechnician?: string | TechnicianRef;
  technicianName?: string;
  technicianEmail?: string;
  notifications?: TicketNotification[];
  readyNotificationStatus?: 'PENDING' | 'SENT' | 'FAILED';
  readyNotificationSentAt?: string | Date;
  readyNotificationChannel?: string;
  readyNotificationError?: string;
  activityLog?: ActivityEntry[];
  createdAt?: string;
  updatedAt?: string;
}

export interface TechnicianTaskList {
  technicianId: string;
  count: number;
  tickets: Ticket[];
}

@Injectable({
  providedIn: 'root'
})
export class TicketsService {
  constructor(private api: ApiService) {}

  getAllTickets(params?: { status?: string; clientId?: string }): Observable<Ticket[]> {
    return this.api.get<Ticket[]>('/tickets', params);
  }

  getTechnicianTasks(technicianId: string): Observable<TechnicianTaskList> {
    return this.api.get<TechnicianTaskList>(`/tickets/technician/${technicianId}/tasks`);
  }

  getTicketById(id: string): Observable<Ticket> {
    return this.api.get<Ticket>(`/tickets/${id}`);
  }

  createTicket(ticket: Partial<Ticket>): Observable<Ticket> {
    return this.api.post<Ticket>('/tickets', ticket);
  }

  updateTicket(id: string, ticket: Partial<Ticket>): Observable<Ticket> {
    return this.api.put<Ticket>(`/tickets/${id}`, ticket);
  }

  updateStatus(id: string, statusPayload: { status: string; note?: string; updatedBy?: string }): Observable<Ticket> {
    return this.api.patch<Ticket>(`/tickets/${id}/status`, statusPayload);
  }

  assignTechnician(id: string, payload: { technicianId: string; technicianName?: string; technicianEmail?: string; updatedBy?: string }): Observable<Ticket> {
    return this.api.post<Ticket>(`/tickets/${id}/assign-technician`, payload);
  }

  deleteTicket(id: string): Observable<{ message: string }> {
    return this.api.delete<{ message: string }>(`/tickets/${id}`);
  }

  downloadTicketPdf(id: string): Observable<Blob> {
    return this.api.download(`/tickets/${id}/pdf`);
  }

  downloadTicketLabel(id: string): Observable<Blob> {
    return this.api.download(`/tickets/${id}/label`);
  }
}

