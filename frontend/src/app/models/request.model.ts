export type RequestStatus = 'open' | 'in_progress' | 'completed' | 'cancelled';

export interface RequestModel {
  id: string;
  title: string;
  description?: string;
  status: RequestStatus;
  clientId: string;
  technicianId?: string | null;
  createdAt: string;
}
