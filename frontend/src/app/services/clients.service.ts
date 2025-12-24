import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface ClientDevice {
  label?: string;
  type?: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  notes?: string;
  lastServiceDate?: string;
}

export interface Client {
  _id?: string;
  id?: string;
  name: string;
  contactName?: string;
  clientType?: 'INDIVIDUAL' | 'COMPANY';
  companyName?: string;
  email: string;
  phone: string;
  secondaryPhone?: string;
  address: string;
  notes?: string;
  devices?: ClientDevice[];
  ticketCount?: number;
  lastTicketDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClientHistoryItem {
  id: string;
  status: string;
  deviceName: string;
  deviceType: string;
  deviceSerial?: string;
  issueDescription: string;
  depositDate?: string;
  estimatedReturnDate?: string;
  lastUpdate?: string;
  laborDurationHours?: number;
  laborCost?: number;
  partsCost?: number;
  totalCost?: number;
}

export interface ClientDetailsResponse {
  success: boolean;
  data: Client;
  history: ClientHistoryItem[];
  metrics: {
    totalTickets: number;
    activeTickets: number;
    lastTicketDate: string | null;
    totalLaborHours: number;
    totalLaborCost: number;
    totalPartsCost: number;
    totalRevenue: number;
  };
}

export interface AdvancedClientSearch {
  term?: string;
  clientType?: string;
  phone?: string;
  device?: string;
  serialNumber?: string;
  status?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ClientsService {
  constructor(private api: ApiService) {}

  getAllClients(): Observable<Client[]> {
    return this.api.get<Client[]>('/clients');
  }

  getClientById(id: string): Observable<Client> {
    return this.api.get<Client>(`/clients/${id}`);
  }

  createClient(client: Partial<Client>): Observable<Client> {
    const normalize = (value?: string | null) => value?.trim() || undefined;
    const clientData = {
      name: normalize(client.name)!,
      email: normalize(client.email)?.toLowerCase(),
      phone: normalize(client.phone) || '',
      secondaryPhone: normalize(client.secondaryPhone),
      address: normalize(client.address) || '',
      clientType: client.clientType || 'INDIVIDUAL',
      companyName: client.clientType === 'COMPANY' ? normalize(client.companyName) : undefined,
      contactName: normalize(client.contactName) || normalize(client.name),
      notes: normalize(client.notes),
      devices: (client.devices || []).map(device => ({
        label: normalize(device.label),
        type: normalize(device.type),
        brand: normalize(device.brand),
        model: normalize(device.model),
        serialNumber: normalize(device.serialNumber),
        notes: normalize(device.notes),
        lastServiceDate: device.lastServiceDate || undefined
      }))
    };

    return new Observable(observer => {
      this.api.post<any>('/clients', clientData).subscribe({
        next: (response) => {
          const clientResponse = response.data || response;
          observer.next(clientResponse);
          observer.complete();
        },
        error: (err) => observer.error(err)
      });
    });
  }

  updateClient(id: string, client: Partial<Client>): Observable<Client> {
    return this.api.put<Client>(`/clients/${id}`, client);
  }

  deleteClient(id: string): Observable<{ message: string }> {
    return this.api.delete<{ message: string }>(`/clients/${id}`);
  }

  searchClients(filters: AdvancedClientSearch): Observable<Client[]> {
    return this.api.get<Client[]>('/clients/search/advanced', filters);
  }

  getClientDetails(id: string): Observable<ClientDetailsResponse> {
    return this.api.get<ClientDetailsResponse>(`/clients/${id}/details`);
  }
}

