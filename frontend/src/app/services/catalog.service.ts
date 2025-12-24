import { Injectable } from '@angular/core';
import { Observable, of, map, tap } from 'rxjs';
import { ApiService } from './api.service';

export interface CatalogPart {
  id?: string;
  name: string;
  partNumber?: string;
  category?: string;
  unitCost?: number;
  supplier?: string;
  stock?: number;
  leadTimeDays?: number;
  currency?: string;
}

interface CatalogResponse {
  items: CatalogPart[];
  total: number;
  source?: string;
  refreshedAt?: number;
}

@Injectable({
  providedIn: 'root'
})
export class PartsCatalogService {
  private cache = new Map<string, CatalogPart[]>();

  constructor(private api: ApiService) {}

  searchParts(term: string, limit = 6): Observable<CatalogPart[]> {
    const normalized = term.trim().toLowerCase();
    if (!normalized) {
      return of([]);
    }
    const cacheKey = `${normalized}:${limit}`;
    if (this.cache.has(cacheKey)) {
      return of(this.cache.get(cacheKey)!);
    }
    return this.api
      .get<CatalogResponse>('/catalog/parts', { search: normalized, limit })
      .pipe(
        map(response => response?.items ?? []),
        tap(items => this.cache.set(cacheKey, items))
      );
  }

  clearCache(): void {
    this.cache.clear();
  }
}
