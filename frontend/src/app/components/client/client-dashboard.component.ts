import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { RequestsService } from '../../services/requests.service';
import { RequestModel, RequestStatus } from '../../models/request.model';
import { HeaderComponent } from '../shared/header.component';

interface RequestStats {
  total: number;
  open: number;
  inProgress: number;
  completed: number;
  cancelled: number;
}

@Component({
  selector: 'app-client-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, HeaderComponent],
  templateUrl: './client-dashboard.component.html',
  styleUrl: './client-dashboard.component.css'
})
export class ClientDashboardComponent {
  title = '';
  description = '';
  requests: RequestModel[] = [];
  requestStats: RequestStats = this.createEmptyStats();
  statusLabels: Record<RequestStatus, string> = {
    open: 'Ouverte',
    in_progress: 'En cours',
    completed: 'Terminée',
    cancelled: 'Annulée'
  };

  constructor(public auth: AuthService, private requestsSvc: RequestsService) {
    this.loadRequests();
  }

  create() {
    if (!this.title.trim() || !this.description.trim()) {
      return;
    }
    this.requestsSvc.createRequest({
      title: this.title,
      description: this.description,
      clientId: this.auth.user()?.id || ''
    }).subscribe(() => {
      this.title = '';
      this.description = '';
      this.loadRequests();
    });
  }

  loadRequests() {
    const id = this.auth.user()?.id || '';
    this.requestsSvc.getRequestsForClient(id).subscribe(r => {
      this.requests = r;
      this.requestStats = this.computeStats(r);
    });
  }

  logout() {
    this.auth.logout();
  }

  private createEmptyStats(): RequestStats {
    return { total: 0, open: 0, inProgress: 0, completed: 0, cancelled: 0 };
  }

  private computeStats(requests: RequestModel[]): RequestStats {
    return requests.reduce((stats, request) => {
      stats.total += 1;
      if (request.status === 'open') {
        stats.open += 1;
      } else if (request.status === 'in_progress') {
        stats.inProgress += 1;
      } else if (request.status === 'completed') {
        stats.completed += 1;
      } else if (request.status === 'cancelled') {
        stats.cancelled += 1;
      }
      return stats;
    }, this.createEmptyStats());
  }
}
