import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { TicketsService, Ticket, UsedPart } from '../../services/tickets.service';
import { AuthService } from '../../services/auth.service';
import { PartsCatalogService, CatalogPart } from '../../services/catalog.service';

interface EditablePart extends Partial<UsedPart> {
  name: string;
  quantity: number;
  unitCost: number;
}

interface TicketWorkForm {
  status: string;
  laborDurationHours: number;
  laborCost: number;
  partsCost: number;
  workshopComment: string;
  usedParts: EditablePart[];
}

@Component({
  selector: 'app-technician-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, HeaderComponent],
  templateUrl: './technician-dashboard.component.html',
  styleUrl: './technician-dashboard.component.css'
})
export class TechnicianDashboardComponent implements OnInit, OnDestroy {
  private ticketsService = inject(TicketsService);
  private authService = inject(AuthService);
  private catalogService = inject(PartsCatalogService);

  loading = signal(false);
  error = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  tickets = signal<Ticket[]>([]);
  forms = signal<Record<string, TicketWorkForm>>({});
  savingMap = signal<Record<string, boolean>>({});
  partSuggestions = signal<Record<string, CatalogPart[]>>({});
  suggestionLoading = signal<Record<string, boolean>>({});
  private suggestionTimers = new Map<string, ReturnType<typeof setTimeout>>();

  stats = computed(() => {
    const list = this.tickets();
    const urgentTickets = list.filter(ticket => this.isUrgent(ticket));
    const dueSoonTickets = list.filter(ticket => !this.isUrgent(ticket) && this.isDueSoon(ticket));
    return {
      total: list.length,
      urgent: urgentTickets.length,
      dueSoon: dueSoonTickets.length,
      inProgress: list.filter(ticket => ticket.status === 'EN_COURS').length
    };
  });

  ngOnInit(): void {
    this.loadTickets();
  }

  ngOnDestroy(): void {
    this.clearAllSuggestionTimers();
  }

  get technicianName(): string {
    return this.authService.user()?.name || 'Technicien';
  }

  formatStatus(status: string): string {
    const map: Record<string, string> = {
      DEPOSE: 'Déposé',
      EN_COURS: 'En cours',
      TERMINE: 'Terminé',
      RENDU: 'Rendu',
      IRREPARABLE: 'Irréparable',
      PIECE_INTRUVABLE: 'Pièce introuvable'
    };
    return map[status] || status;
  }

  getStatusClass(status: string) {
    return {
      'status-chip--depose': status === 'DEPOSE',
      'status-chip--progress': status === 'EN_COURS',
      'status-chip--done': status === 'TERMINE',
      'status-chip--delivered': status === 'RENDU',
      'status-chip--failed': status === 'IRREPARABLE',
      'status-chip--missing': status === 'PIECE_INTRUVABLE'
    };
  }

  estimatedTotal(form: TicketWorkForm): string {
    const labor = Number(form.laborCost) || 0;
    const parts = Number(form.partsCost) || this.calculatePartsTotal(form.usedParts);
    return (labor + parts).toFixed(2);
  }

  formFor(ticket: Ticket): TicketWorkForm | null {
    const map = this.forms();
    const identifier = this.getTicketIdentifier(ticket);
    return identifier ? map[identifier] ?? null : null;
  }

  isSaving(ticket: Ticket): boolean {
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) {
      return false;
    }
    return !!this.savingMap()[identifier];
  }

  addPartRow(ticket: Ticket): void {
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) return;
    this.forms.update(current => ({
      ...current,
      [identifier]: {
        ...current[identifier],
        usedParts: [...current[identifier].usedParts, this.createEmptyPart()]
      }
    }));
    this.clearTicketSuggestions(identifier);
  }

  removePartRow(ticket: Ticket, index: number): void {
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) return;
    this.forms.update(current => {
      const form = current[identifier];
      if (!form || form.usedParts.length === 1) {
        return current;
      }
      const updatedParts = form.usedParts.filter((_, idx) => idx !== index);
      return {
        ...current,
        [identifier]: {
          ...form,
          usedParts: updatedParts,
          partsCost: this.calculatePartsTotal(updatedParts)
        }
      };
    });
    this.clearTicketSuggestions(identifier);
  }

  onPartChange(ticket: Ticket): void {
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) return;
    this.forms.update(current => {
      const form = current[identifier];
      if (!form) return current;
      const partsCost = this.calculatePartsTotal(form.usedParts);
      return {
        ...current,
        [identifier]: { ...form, partsCost }
      };
    });
  }

  onPartNameChange(ticket: Ticket, index: number, value: string): void {
    this.onPartChange(ticket);
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) {
      return;
    }
    this.queueCatalogLookup(identifier, index, value ?? '');
  }

  save(ticket: Ticket): void {
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) {
      return;
    }
    const form = this.forms()[identifier];
    if (!form) {
      return;
    }

    const cleanedParts = form.usedParts
      .filter(part => part.name?.trim())
      .map(part => ({
        name: part.name.trim(),
        partNumber: part.partNumber?.trim(),
        quantity: Number(part.quantity) || 0,
        unitCost: Number(part.unitCost) || 0
      }));

    const partsCost = this.calculatePartsTotal(cleanedParts);
    const laborCost = Number(form.laborCost) || 0;
    const payload = {
      status: form.status,
      laborDurationHours: Number(form.laborDurationHours) || 0,
      laborCost,
      usedParts: cleanedParts,
      partsCost,
      totalCost: Number((laborCost + partsCost).toFixed(2)),
      workshopComment: form.workshopComment?.trim() || undefined,
      updatedBy: this.technicianName
    };

    this.setSaving(identifier, true);
    this.ticketsService.updateTicket(identifier, payload).subscribe({
      next: (updated) => {
        this.tickets.update(list => list.map(item => this.getTicketIdentifier(item) === identifier ? updated : item));
        this.forms.update(current => ({
          ...current,
          [identifier]: this.buildForm(updated)
        }));
        this.successMessage.set('Ticket mis à jour.');
        this.setSaving(identifier, false);
      },
      error: (err) => {
        console.error('Failed to update ticket', err);
        this.error.set(err.error?.message || 'Impossible de mettre à jour le ticket.');
        this.setSaving(identifier, false);
      }
    });
  }

  trackPart(index: number): number {
    return index;
  }

  private loadTickets(): void {
    const technicianId = this.authService.user()?.id;
    if (!technicianId) {
      this.error.set('Technicien non identifié.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.ticketsService.getTechnicianTasks(technicianId).subscribe({
      next: (response) => {
        const tickets = response.tickets || [];
        this.tickets.set(tickets);
        this.forms.set(this.buildFormsMap(tickets));
        this.partSuggestions.set({});
        this.suggestionLoading.set({});
        this.clearAllSuggestionTimers();
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load tickets', err);
        this.error.set('Impossible de charger les tickets assignés.');
        this.loading.set(false);
      }
    });
  }

  private buildFormsMap(tickets: Ticket[]): Record<string, TicketWorkForm> {
    return tickets.reduce<Record<string, TicketWorkForm>>((acc, ticket) => {
      const identifier = this.getTicketIdentifier(ticket);
      if (identifier) {
        acc[identifier] = this.buildForm(ticket);
      }
      return acc;
    }, {});
  }

  catalogSuggestions(ticket: Ticket, index: number): CatalogPart[] {
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) {
      return [];
    }
    const key = this.suggestionKey(identifier, index);
    return this.partSuggestions()[key] || [];
  }

  hasCatalogSuggestions(ticket: Ticket, index: number): boolean {
    return this.catalogSuggestions(ticket, index).length > 0;
  }

  isCatalogLoading(ticket: Ticket, index: number): boolean {
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) {
      return false;
    }
    const key = this.suggestionKey(identifier, index);
    return Boolean(this.suggestionLoading()[key]);
  }

  applyCatalogSuggestion(ticket: Ticket, index: number, suggestion: CatalogPart): void {
    const identifier = this.getTicketIdentifier(ticket);
    if (!identifier) {
      return;
    }
    this.forms.update(current => {
      const form = current[identifier];
      if (!form) {
        return current;
      }
      const updatedParts = form.usedParts.map((part, idx) => {
        if (idx !== index) {
          return part;
        }
        return {
          ...part,
          name: suggestion.name || part.name,
          partNumber: suggestion.partNumber || part.partNumber || '',
          unitCost: suggestion.unitCost ?? part.unitCost ?? 0,
          quantity: part.quantity ?? 1
        };
      });
      const partsCost = this.calculatePartsTotal(updatedParts);
      return {
        ...current,
        [identifier]: {
          ...form,
          usedParts: updatedParts,
          partsCost
        }
      };
    });
    this.clearSuggestionKey(this.suggestionKey(identifier, index));
  }

  private buildForm(ticket: Ticket): TicketWorkForm {
    const normalizedParts: EditablePart[] = (ticket.usedParts?.length ? ticket.usedParts : [this.createEmptyPart()])
      .map(part => ({
        name: part.name || '',
        partNumber: part.partNumber || '',
        quantity: part.quantity ?? 1,
        unitCost: part.unitCost ?? 0
      }));
    const partsCost = ticket.partsCost ?? this.calculatePartsTotal(normalizedParts);
    return {
      status: ticket.status,
      laborDurationHours: ticket.laborDurationHours || 0,
      laborCost: ticket.laborCost || 0,
      partsCost,
      workshopComment: ticket.workshopComment || '',
      usedParts: normalizedParts
    };
  }

  private calculatePartsTotal(parts: EditablePart[] | UsedPart[]): number {
    return Number(parts.reduce((sum, part) => sum + ((Number(part.quantity) || 0) * (Number(part.unitCost) || 0)), 0).toFixed(2));
  }

  private createEmptyPart(): EditablePart {
    return { name: '', quantity: 1, unitCost: 0, partNumber: '' };
  }

  private getTicketIdentifier(ticket: Ticket): string | null {
    return (ticket._id || ticket.id) ?? null;
  }

  private isDueSoon(ticket: Ticket): boolean {
    if (!ticket.estimatedReturnDate) {
      return false;
    }
    const dueDate = new Date(ticket.estimatedReturnDate);
    if (Number.isNaN(dueDate.getTime())) {
      return false;
    }
    const diffDays = (dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 2;
  }

  private isUrgent(ticket: Ticket): boolean {
    if (!ticket.estimatedReturnDate) {
      return false;
    }
    const dueDate = new Date(ticket.estimatedReturnDate);
    if (Number.isNaN(dueDate.getTime())) {
      return false;
    }
    return dueDate.getTime() < Date.now();
  }

  private setSaving(ticketId: string, value: boolean): void {
    this.savingMap.update(current => ({ ...current, [ticketId]: value }));
  }

  private suggestionKey(ticketId: string, index: number): string {
    return `${ticketId}:${index}`;
  }

  private queueCatalogLookup(ticketId: string, index: number, rawValue: string): void {
    const key = this.suggestionKey(ticketId, index);
    const normalized = rawValue?.toString().trim() || '';
    const previousTimer = this.suggestionTimers.get(key);
    if (previousTimer) {
      clearTimeout(previousTimer);
    }
    if (normalized.length < 2) {
      this.clearSuggestionKey(key);
      return;
    }
    const timer = setTimeout(() => {
      this.fetchCatalogOptions(normalized, key);
    }, 200);
    this.suggestionTimers.set(key, timer);
  }

  private fetchCatalogOptions(term: string, key: string): void {
    this.suggestionTimers.delete(key);
    this.suggestionLoading.update(current => ({ ...current, [key]: true }));
    this.catalogService.searchParts(term, 8).subscribe({
      next: (items) => {
        this.partSuggestions.update(current => ({ ...current, [key]: items }));
        this.suggestionLoading.update(current => ({ ...current, [key]: false }));
      },
      error: () => {
        this.partSuggestions.update(current => ({ ...current, [key]: [] }));
        this.suggestionLoading.update(current => ({ ...current, [key]: false }));
      }
    });
  }

  private clearSuggestionKey(key: string): void {
    this.partSuggestions.update(current => {
      if (!(key in current)) {
        return current;
      }
      const { [key]: _discard, ...rest } = current;
      return rest;
    });
    this.suggestionLoading.update(current => {
      if (!(key in current)) {
        return current;
      }
      const { [key]: _discard, ...rest } = current;
      return rest;
    });
    const timer = this.suggestionTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.suggestionTimers.delete(key);
    }
  }

  private clearTicketSuggestions(ticketId: string): void {
    const prefix = `${ticketId}:`;
    const filterByPrefix = <T>(source: Record<string, T>): Record<string, T> => {
      return Object.entries(source).reduce<Record<string, T>>((acc, [key, value]) => {
        if (!key.startsWith(prefix)) {
          acc[key] = value;
        }
        return acc;
      }, {});
    };
    this.partSuggestions.update(current => filterByPrefix(current));
    this.suggestionLoading.update(current => filterByPrefix(current));
    Array.from(this.suggestionTimers.entries()).forEach(([key, timer]) => {
      if (key.startsWith(prefix)) {
        clearTimeout(timer);
        this.suggestionTimers.delete(key);
      }
    });
  }

  private clearAllSuggestionTimers(): void {
    this.suggestionTimers.forEach(timer => clearTimeout(timer));
    this.suggestionTimers.clear();
  }
}
