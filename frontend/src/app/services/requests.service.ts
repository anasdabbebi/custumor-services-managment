import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { RequestModel } from '../models/request.model';

const KEY = 'repairhub_requests';

@Injectable({ providedIn: 'root' })
export class RequestsService {
  private load(): RequestModel[] {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) as RequestModel[] : [];
    } catch (e) { console.error(e); return []; }
  }

  private save(data: RequestModel[]) {
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  createRequest(payload: Partial<RequestModel>): Observable<RequestModel> {
    const data = this.load();
    const req: RequestModel = {
      id: `r-${Date.now()}`,
      title: payload.title || 'Untitled',
      description: payload.description || '',
      status: 'open',
      clientId: payload.clientId || '',
      technicianId: payload.technicianId || null,
      createdAt: new Date().toISOString()
    };
    data.unshift(req);
    this.save(data);
    return of(req);
  }

  getRequestsForClient(clientId: string): Observable<RequestModel[]> {
    const data = this.load().filter(r => r.clientId === clientId);
    return of(data);
  }

  getRequestsForTechnician(technicianId: string): Observable<RequestModel[]> {
    const data = this.load().filter(r => r.technicianId === technicianId || !r.technicianId);
    return of(data);
  }

  updateStatus(id: string, status: RequestModel['status']): Observable<boolean> {
    const data = this.load();
    const idx = data.findIndex(r => r.id === id);
    if (idx === -1) return of(false);
    data[idx].status = status as any;
    this.save(data);
    return of(true);
  }

  assignToTechnician(id: string, technicianId: string): Observable<boolean> {
    const data = this.load();
    const idx = data.findIndex(r => r.id === id);
    if (idx === -1) return of(false);
    data[idx].technicianId = technicianId;
    this.save(data);
    return of(true);
  }
}
