// T09 行程完整說明＋梯次列表
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { HeadComponent } from '../../components/head/head.component';
import { FootComponent } from '../../components/foot/foot.component';
import { ActivityApiService, ActivityPage, errorText } from '../../service/activity/activity-api.service';
import { PublicSession, canRegister, gallerySlides, sessionPriceText, statusLabel } from './activity-form';

@Component({
  selector: 'app-activity-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, HeadComponent, FootComponent],
  template: `
<div class="container-fluid">
  <app-head></app-head>
  <div class="act-page">
    <nav aria-label="breadcrumb"><ol class="breadcrumb">
      <li class="breadcrumb-item">首頁</li><li class="breadcrumb-item"><a routerLink="/activity">活動</a></li>
      <li class="breadcrumb-item active" *ngIf="act">{{ act.title }}</li>
    </ol></nav>

    <div class="alert alert-danger" *ngIf="errorMsg">{{ errorMsg }} <a routerLink="/activity">回活動列表</a></div>
    <div class="text-center text-muted py-5" *ngIf="loading">讀取中…</div>

    <ng-container *ngIf="act">
      <div class="small text-muted">{{ act.category_name }}・{{ act.location_name }}<span *ngIf="act.days_label">・{{ act.days_label }}</span></div>
      <h3 class="act-title mb-2">{{ act.title }}</h3>
      <p class="text-secondary" *ngIf="act.summary">{{ act.summary }}</p>

      <div class="gallery mb-4" *ngIf="slides.length"><img *ngFor="let g of slides" [src]="g" [alt]="act.title" loading="lazy" /></div>

      <!-- 梯次 -->
      <div class="card mb-4" id="sessions">
        <div class="card-header fw-bold">出發梯次</div>
        <div class="card-body" *ngIf="!act.sessions.length">目前沒有開放梯次，歡迎私訊 iDiving LINE 詢問</div>
        <ul class="list-group list-group-flush" *ngIf="act.sessions.length">
          <li class="list-group-item d-flex flex-wrap align-items-center gap-2" *ngFor="let s of act.sessions">
            <div class="flex-grow-1">
              <strong>{{ s.start_date | date:'yyyy/M/d' }}<span *ngIf="s.end_date && s.end_date !== s.start_date"> ～ {{ s.end_date | date:'M/d' }}</span></strong>
              <div class="price" *ngIf="price(s) as p">{{ p }}</div>
              <div class="small text-muted">
                <span *ngIf="s.reg_deadline">報名截止 {{ s.reg_deadline | date:'M/d HH:mm' }}</span>
                <span *ngIf="s.min_participants">・已報名 {{ s.registered_count }} 人／{{ s.min_participants }} 人成團</span>
                <span *ngIf="!s.min_participants">・已報名 {{ s.registered_count }} 人</span>
              </div>
            </div>
            <span class="status" [ngClass]="s.status">{{ label(s.status) }}</span>
            <button class="btn btn-sm" [ngClass]="s.status === 'waitlist' ? 'btn-warning' : 'btn-primary'"
                    [disabled]="!can(s.status)" (click)="register(s)">
              {{ s.status === 'waitlist' ? '登記候補' : '報名' }}
            </button>
          </li>
        </ul>
      </div>

      <section class="mb-4" *ngIf="act.intro_html"><h4 class="act-title">【景點介紹】</h4><div class="rich" [innerHTML]="act.intro_html"></div></section>
      <section class="mb-4" *ngIf="act.itinerary_html"><h4 class="act-title">【行程安排】</h4><div class="rich" [innerHTML]="act.itinerary_html"></div></section>
      <section class="mb-4" *ngIf="act.notes_html"><h4 class="act-title">【注意事項】</h4><div class="rich" [innerHTML]="act.notes_html"></div></section>

      <div class="text-center my-4" *ngIf="act.sessions.length">
        <a class="btn btn-outline-primary" href="javascript:void(0)" (click)="scrollToSessions()">選擇梯次報名 ↑</a>
      </div>
    </ng-container>
  </div>
  <app-foot></app-foot>
</div>`,
  styleUrls: ['./activity.scss'],
})
export class ActivityDetailComponent implements OnInit {
  act: ActivityPage | null = null;
  loading = true;
  errorMsg = '';
  readonly label = statusLabel;
  readonly can = canRegister;
  readonly price = sessionPriceText;   // Q57：第二層顯示價錢（sessionPriceText(s)）

  constructor(private api: ActivityApiService, private route: ActivatedRoute, private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.api.activity(id).subscribe({
      next: a => { this.act = a; this.loading = false; this.cdr.detectChanges(); },
      error: err => { this.errorMsg = errorText(err); this.loading = false; this.cdr.detectChanges(); },
    });
  }

  get slides() { return this.act ? gallerySlides(this.act.cover_image, this.act.gallery) : []; }

  register(s: PublicSession) { this.router.navigate(['/activity/session', s.id, 'register']); }

  scrollToSessions() { document.getElementById('sessions')?.scrollIntoView({ behavior: 'smooth' }); }
}
