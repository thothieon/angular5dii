// T08 活動列表：大分類分頁 → 地點篩選 → 行程卡片
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HeadComponent } from '../../components/head/head.component';
import { FootComponent } from '../../components/foot/foot.component';
import { ActivityApiService, Catalog, errorText } from '../../service/activity/activity-api.service';
import { ActivityCard, departDate, filterCards, statusLabel } from './activity-form';

@Component({
  selector: 'app-activity-list',
  standalone: true,
  imports: [CommonModule, HeadComponent, FootComponent],
  template: `
<div class="container-fluid">
  <app-head></app-head>
  <div class="act-page">
    <nav aria-label="breadcrumb"><ol class="breadcrumb"><li class="breadcrumb-item">首頁</li><li class="breadcrumb-item active">活動</li></ol></nav>
    <h3 class="act-title mb-3">潛水活動</h3>

    <div class="alert alert-danger" *ngIf="errorMsg">{{ errorMsg }}</div>
    <div class="text-center text-muted py-5" *ngIf="loading">讀取中…</div>

    <ng-container *ngIf="catalog && !loading">
      <div class="cat-tabs">
        <button *ngFor="let c of catalog.categories" [class.active]="cat === c.id" (click)="selectCat(c.id)">{{ c.name }}</button>
      </div>
      <div class="loc-chips" *ngIf="locations.length > 1">
        <button [class.active]="loc === null" (click)="loc = null">全部</button>
        <button *ngFor="let l of locations" [class.active]="loc === l.id" (click)="loc = l.id">{{ l.name }}</button>
      </div>

      <div class="text-center text-muted py-5" *ngIf="!cards.length">目前沒有活動，歡迎私訊 iDiving LINE 詢問</div>

      <div class="row g-3">
        <div class="col-12 col-sm-6 col-lg-4" *ngFor="let a of cards">
          <div class="card act-card" (click)="open(a)">
            <img class="cover" *ngIf="a.cover_image" [src]="a.cover_image" [alt]="a.title" loading="lazy" />
            <div class="cover-empty" *ngIf="!a.cover_image">🤿</div>
            <div class="card-body">
              <div class="small text-muted mb-1">{{ a.location_name }}<span *ngIf="a.days_label">・{{ a.days_label }}</span></div>
              <h5 class="card-title mb-1">{{ a.title }}</h5>
              <p class="card-text small text-secondary mb-2" *ngIf="a.summary">{{ a.summary }}</p>
              <div class="d-flex align-items-center flex-wrap gap-2">
                <span class="small text-muted" *ngIf="a.next_start_date">最近出發 {{ departDate(a.next_start_date) }}</span>
                <span class="status" [ngClass]="a.next_status" *ngIf="a.next_status === 'waitlist' || a.next_status === 'full'">{{ label(a.next_status) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ng-container>
  </div>
  <app-foot></app-foot>
</div>`,
  styleUrls: ['./activity.scss'],
})
export class ActivityListComponent implements OnInit {
  catalog: Catalog | null = null;
  cat: number | null = null;
  loc: number | null = null;
  loading = true;
  errorMsg = '';
  readonly label = statusLabel;
  readonly departDate = departDate;

  constructor(private api: ActivityApiService, private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.api.catalog().subscribe({
      next: c => {
        this.catalog = c;
        // 預設停在第一個有活動的分類
        const first = c.categories.find(x => c.activities.some(a => a.category_id === x.id)) ?? c.categories[0];
        this.cat = first?.id ?? null;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => { this.errorMsg = errorText(err); this.loading = false; this.cdr.detectChanges(); },
    });
  }

  get locations() { return this.catalog?.categories.find(c => c.id === this.cat)?.locations ?? []; }
  get cards(): ActivityCard[] { return this.catalog ? filterCards(this.catalog.activities, this.cat, this.loc) : []; }

  selectCat(id: number) { this.cat = id; this.loc = null; }
  open(a: ActivityCard) { this.router.navigate(['/activity', a.id]); }
}
