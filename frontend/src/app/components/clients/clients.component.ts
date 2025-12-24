import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { Permission } from '../../models/user.model';
import { HasPermissionDirective } from '../../directives/has-permission.directive';
import { ClientsService, Client, AdvancedClientSearch, ClientHistoryItem } from '../../services/clients.service';

interface ClientFormDevice {
  label: string;
  type: string;
  brand: string;
  model: string;
  serialNumber: string;
  notes: string;
}

interface ClientForm {
  name: string;
  contactName: string;
  clientType: 'INDIVIDUAL' | 'COMPANY';
  companyName: string;
  email: string;
  phone: string;
  secondaryPhone: string;
  address: string;
  notes: string;
  devices: ClientFormDevice[];
}

interface ClientMetrics {
  totalTickets: number;
  activeTickets: number;
  lastTicketDate: string | null;
  totalLaborHours: number;
  totalLaborCost: number;
  totalPartsCost: number;
  totalRevenue: number;
}

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, HeaderComponent, HasPermissionDirective],
  templateUrl: './clients.component.html',
  styleUrl: './clients.component.css'
})
export class ClientsComponent implements OnInit {
  clientsService = inject(ClientsService);
  router = inject(Router);
  Permission = Permission;

  searchTerm = '';
  showAddForm = false;
  loading = signal(false);
  searchLoading = signal(false);
  detailLoading = signal(false);
  showAdvancedFilters = signal(false);
  error = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  selectedClient = signal<Client | null>(null);
  clientHistory = signal<ClientHistoryItem[]>([]);
  clientMetrics = signal<ClientMetrics>(this.createEmptyMetrics());
  advancedFilters = signal<AdvancedClientSearch>({
    term: '',
    clientType: '',
    phone: '',
    device: '',
    serialNumber: '',
    status: ''
  });
  ticketStatuses = ['Pending', 'In Progress', 'Repaired', 'Completed', 'Irreparable'];
  clientTypeOptions = [
    { label: 'Particulier', value: 'INDIVIDUAL' },
    { label: 'Entreprise', value: 'COMPANY' }
  ];

  newClient: ClientForm = this.createEmptyClientForm();
  clients = signal<Client[]>([]);

  ngOnInit(): void {
    this.loadClients();
  }

  private createEmptyDevice(): ClientFormDevice {
    return {
      label: '',
      type: '',
      brand: '',
      model: '',
      serialNumber: '',
      notes: ''
    };
  }

  private createEmptyClientForm(): ClientForm {
    return {
      name: '',
      contactName: '',
      clientType: 'INDIVIDUAL',
      companyName: '',
      email: '',
      phone: '',
      secondaryPhone: '',
      address: '',
      notes: '',
      devices: [this.createEmptyDevice()]
    };
  }

  loadClients(): void {
    this.loading.set(true);
    this.error.set(null);
    this.clientsService.getAllClients().subscribe({
      next: (clients) => {
        this.clients.set(clients);
        this.loading.set(false);
        this.searchLoading.set(false);
        this.ensureSelection(clients);
      },
      error: (err) => {
        console.error('Error loading clients:', err);
        this.error.set('Failed to load clients. Please try again.');
        this.loading.set(false);
        this.searchLoading.set(false);
      }
    });
  }

  private ensureSelection(clients: Client[]): void {
    const current = this.selectedClient();
    if (!current) {
      return;
    }

    const identifier = current.id || current._id;
    const updated = clients.find(client => (client.id || client._id) === identifier);
    if (!updated) {
      this.selectedClient.set(null);
      this.resetClientInsights();
      return;
    }

    this.selectedClient.set(updated);
  }

  filteredClients = computed(() => {
    const clients = this.clients();
    if (!this.searchTerm) {
      return clients;
    }

    const term = this.searchTerm.toLowerCase();
    return clients.filter(client => {
      const textMatches = [client.name, client.contactName, client.companyName, client.email]
        .filter(Boolean)
        .some(value => value!.toLowerCase().includes(term));
      const phoneMatches = [client.phone, client.secondaryPhone]
        .filter(Boolean)
        .some(phone => phone!.toLowerCase().includes(term));
      const deviceMatches = (client.devices || [])
        .filter(Boolean)
        .some(device =>
          (device.label && device.label.toLowerCase().includes(term)) ||
          (device.serialNumber && device.serialNumber.toLowerCase().includes(term))
        );
      return textMatches || phoneMatches || deviceMatches;
    });
  });

  toggleAdvancedSearch(): void {
    this.showAdvancedFilters.update(value => !value);
  }

  updateAdvancedFilter<K extends keyof AdvancedClientSearch>(key: K, value: string): void {
    this.advancedFilters.update(current => ({
      ...current,
      [key]: value
    }));
  }

  applyAdvancedSearch(): void {
    const filters = this.advancedFilters();
    const hasFilter = Object.values(filters).some(value => !!value);

    if (!hasFilter) {
      this.error.set('Add at least one filter before running an advanced search.');
      return;
    }

    this.searchLoading.set(true);
    this.error.set(null);
    this.clientsService.searchClients(filters).subscribe({
      next: (clients) => {
        this.clients.set(clients);
        this.searchLoading.set(false);
        if (clients.length === 1) {
          this.selectClient(clients[0]);
        } else {
          this.ensureSelection(clients);
        }
      },
      error: (err) => {
        console.error('Error searching clients:', err);
        this.error.set('Failed to execute advanced search.');
        this.searchLoading.set(false);
      }
    });
  }

  resetAdvancedFilters(): void {
    this.advancedFilters.set({ term: '', clientType: '', phone: '', device: '', serialNumber: '', status: '' });
    this.loadClients();
  }

  addDeviceRow(): void {
    this.newClient.devices.push(this.createEmptyDevice());
  }

  removeDeviceRow(index: number): void {
    if (this.newClient.devices.length === 1) {
      return;
    }
    this.newClient.devices.splice(index, 1);
  }

  handleClientTypeChange(): void {
    if (this.newClient.clientType !== 'COMPANY') {
      this.newClient.companyName = '';
    }
  }

  addClient(): void {
    if (!this.newClient.name || !this.newClient.email || !this.newClient.phone || !this.newClient.address) {
      this.error.set('Name, Email, Phone, and Address are required fields.');
      return;
    }

    if (this.newClient.clientType === 'COMPANY' && !this.newClient.companyName) {
      this.error.set('Company name is required for enterprise clients.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.newClient.email)) {
      this.error.set('Please enter a valid email address.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.clientsService.createClient(this.newClient).subscribe({
      next: (createdClient) => {
        this.clients.update(clients => [createdClient, ...clients]);
        this.resetForm();
        this.showAddForm = false;
        this.loading.set(false);
        this.successMessage.set(`Client "${createdClient.name}" created successfully.`);
        setTimeout(() => this.successMessage.set(null), 5000);
        const identifier = createdClient.id || createdClient._id;
        if (identifier) {
          this.verifyClientInDatabase(identifier);
        }
      },
      error: (err) => {
        console.error('Error creating client:', err);
        this.error.set(err.error?.message || 'Failed to create client. Please try again.');
        this.loading.set(false);
      }
    });
  }

  editClient(clientId: string): void {
    this.router.navigate(['/clients', clientId, 'edit']);
  }

  deleteClient(clientId: string): void {
    if (!confirm('Are you sure you want to delete this client?')) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.clientsService.deleteClient(clientId).subscribe({
      next: () => {
        this.clients.update(clients => clients.filter(client => (client.id || client._id) !== clientId));
        if (this.selectedClient() && (this.selectedClient()!.id || this.selectedClient()!._id) === clientId) {
          this.selectedClient.set(null);
          this.resetClientInsights();
        }
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error deleting client:', err);
        this.error.set('Failed to delete client. Please try again.');
        this.loading.set(false);
      }
    });
  }

  selectClient(client: Client): void {
    this.selectedClient.set(client);
    const identifier = client.id || client._id;
    if (!identifier) {
      return;
    }
    this.loadClientDetails(identifier);
  }

  clearSelection(): void {
    this.selectedClient.set(null);
    this.resetClientInsights();
  }

  private loadClientDetails(id: string): void {
    this.detailLoading.set(true);
    this.clientsService.getClientDetails(id).subscribe({
      next: (response) => {
        this.selectedClient.set(response.data);
        this.clientHistory.set(response.history || []);
        const mergedMetrics: ClientMetrics = {
          ...this.createEmptyMetrics(),
          ...(response.metrics || {})
        };
        this.clientMetrics.set(mergedMetrics);
        this.detailLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading client details:', err);
        this.error.set('Unable to load client history.');
        this.detailLoading.set(false);
      }
    });
  }

  resetForm(): void {
    this.newClient = this.createEmptyClientForm();
  }

  cancelAdd(): void {
    this.resetForm();
    this.showAddForm = false;
    this.error.set(null);
    this.successMessage.set(null);
  }

  private verifyClientInDatabase(clientId: string): void {
    setTimeout(() => {
      this.clientsService.getClientById(clientId).subscribe({
        next: (client) => {
          console.log('Verified: Client exists in database:', client.id || client._id, client.name);
        },
        error: (err) => {
          console.warn('Warning: Could not verify client in database:', err);
        }
      });
    }, 500);
  }

  formattedDate(date?: string | null): string {
    if (!date) {
      return 'N/A';
    }
    return new Date(date).toLocaleDateString();
  }

  trackDevice(index: number): number {
    return index;
  }

  private createEmptyMetrics(): ClientMetrics {
    return {
      totalTickets: 0,
      activeTickets: 0,
      lastTicketDate: null,
      totalLaborHours: 0,
      totalLaborCost: 0,
      totalPartsCost: 0,
      totalRevenue: 0
    };
  }

  private resetClientInsights(): void {
    this.clientHistory.set([]);
    this.clientMetrics.set(this.createEmptyMetrics());
  }
}
