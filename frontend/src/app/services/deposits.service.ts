import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface Deposit {
  _id?: string;
  id?: string;
  ticketId: string | any;
  clientName: string;
  deviceName: string;
  deviceType: string;
  depositDate: string | Date;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class DepositsService {
  constructor(private api: ApiService) {}

  getAllDeposits(params?: { status?: string; ticketId?: string }): Observable<Deposit[]> {
    return this.api.get<Deposit[]>('/deposits', params);
  }

  getDepositById(id: string): Observable<Deposit> {
    return this.api.get<Deposit>(`/deposits/${id}`);
  }

  createDeposit(deposit: Partial<Deposit>): Observable<Deposit> {
    return this.api.post<Deposit>('/deposits', deposit);
  }

  updateDeposit(id: string, deposit: Partial<Deposit>): Observable<Deposit> {
    return this.api.put<Deposit>(`/deposits/${id}`, deposit);
  }

  deleteDeposit(id: string): Observable<{ message: string }> {
    return this.api.delete<{ message: string }>(`/deposits/${id}`);
  }
}

