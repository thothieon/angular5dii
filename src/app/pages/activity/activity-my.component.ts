// T14 專屬報名頁（免登入、只能查看、個資遮罩）、T15 回報匯款、T49 補傳潛水證照
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { HeadComponent } from '../../components/head/head.component';
import { FootComponent } from '../../components/foot/foot.component';
import { ActivityApiService, MyRegistration, errorText } from '../../service/activity/activity-api.service';
import { MyInstallment, NO_DEPOSIT_TEXT, certFileError, installmentStatusLabel, unpaidTotal } from './activity-form';

@Component({
  selector: 'app-activity-my',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, HeadComponent, FootComponent],
  template: `
<div class="container-fluid">
  <app-head></app-head>
  <div class="act-page" style="max-width: 760px">
    <h3 class="act-title mb-3">我的活動報名</h3>
    <div class="text-center text-muted py-5" *ngIf="loading">讀取中…</div>
    <div class="alert alert-danger" *ngIf="loadError">{{ loadError }}</div>

    <ng-container *ngIf="reg">
      <div class="card mb-3">
        <div class="card-body">
          <h5 class="mb-1">{{ reg.activity.title }}</h5>
          <div>{{ reg.session.start_date | date:'yyyy/M/d' }}<span *ngIf="reg.session.end_date && reg.session.end_date !== reg.session.start_date"> ～ {{ reg.session.end_date | date:'M/d' }}</span></div>
          <div class="mt-2">
            <span class="status open" *ngIf="reg.reg_status === 'registered'">正取</span>
            <span class="status waitlist" *ngIf="reg.reg_status === 'waitlist'">候補第 {{ reg.waitlist_position }} 位</span>
            <span class="status closed" *ngIf="reg.reg_status === 'cancelled'">已取消</span>
          </div>
        </div>
      </div>

      <!-- 付款 -->
      <div class="card mb-3" *ngIf="reg.reg_status === 'registered'">
        <div class="card-header fw-bold d-flex">付款進度<span class="ms-auto text-danger" *ngIf="unpaid">尚未繳清 NT$ {{ unpaid | number }}</span></div>
        <ul class="list-group list-group-flush">
          <li class="list-group-item" *ngFor="let i of reg.installments">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <div class="flex-grow-1">
                <strong>{{ i.label }}</strong> NT$ {{ i.amount | number }}
                <div class="small text-muted" *ngIf="i.due_date">期限 {{ i.due_date | date:'yyyy/M/d' }}</div>
                <div class="small text-muted" *ngIf="i.status === 'reported'">已回報：後五碼 {{ i.reported_last5 }}・NT$ {{ i.reported_amount | number }}・{{ i.reported_date }}</div>
              </div>
              <span class="status" [ngClass]="i.status === 'paid' ? 'open' : i.status === 'reported' ? 'waitlist' : 'closed'">{{ statusLabel(i.status) }}</span>
              <button class="btn btn-sm btn-outline-primary" *ngIf="i.status !== 'paid'" (click)="openReport(i)">
                {{ i.status === 'reported' ? '重新回報' : '回報匯款' }}
              </button>
            </div>
            <form class="row g-2 mt-2" *ngIf="reporting?.id === i.id" (ngSubmit)="submitReport()">
              <div class="col-6 col-md-3"><input class="form-control form-control-sm" name="last5" [(ngModel)]="rep.last5" placeholder="帳號後五碼" maxlength="5" inputmode="numeric" /></div>
              <div class="col-6 col-md-3"><input class="form-control form-control-sm" name="amount" type="number" [(ngModel)]="rep.amount" placeholder="匯款金額" /></div>
              <div class="col-6 col-md-3"><input class="form-control form-control-sm" name="date" type="date" [(ngModel)]="rep.date" /></div>
              <div class="col-6 col-md-3 d-flex gap-1">
                <button class="btn btn-sm btn-primary" type="submit" [disabled]="sending">{{ sending ? '送出中…' : '送出' }}</button>
                <button class="btn btn-sm btn-light" type="button" (click)="reporting = null">取消</button>
              </div>
              <div class="col-12 small text-danger" *ngIf="reportError">{{ reportError }}</div>
            </form>
          </li>
        </ul>
        <div class="card-body" *ngIf="!reg.installments.length">{{ noDepositText }}</div>
        <div class="card-body bank-box m-3" *ngIf="reg.installments.length">
          <div>銀行代號：<strong>{{ reg.bank.bank_code }}</strong>（{{ reg.bank.bank_name }}）</div>
          <div>帳號：<span class="big">{{ reg.bank.account }}</span></div>
          <div>戶名：{{ reg.bank.account_name }}</div>
        </div>
      </div>
      <div class="alert alert-success py-2" *ngIf="okMsg">{{ okMsg }}</div>

      <!-- 潛水證照：只顯示上傳時間，不顯示圖片（連結可能被轉寄，Q63-6） -->
      <div class="card mb-3" *ngIf="!reg.is_short_form && reg.reg_status !== 'cancelled'">
        <div class="card-header fw-bold">潛水證照</div>
        <div class="card-body d-flex flex-wrap align-items-center gap-2">
          <span class="flex-grow-1" *ngIf="reg.cert_uploaded_at">已上傳（{{ reg.cert_uploaded_at | date:'yyyy/M/d' }}）</span>
          <span class="flex-grow-1 text-danger" *ngIf="!reg.cert_uploaded_at">尚未上傳證照</span>
          <label class="btn btn-sm btn-outline-primary mb-0" [class.disabled]="certSending">
            {{ certSending ? '上傳中…' : (reg.cert_uploaded_at ? '更換' : '上傳') }}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden #certInput
                   [disabled]="certSending" (change)="uploadCert(certInput)" />
          </label>
          <div class="w-100 small text-muted">只收 1 張 JPG、PNG 或 WebP，5MB 以內；有多張證照請上傳最高等級那張。</div>
          <div class="w-100 small text-danger" *ngIf="certError">{{ certError }}</div>
        </div>
      </div>

      <!-- 報名內容（只能查看） -->
      <div class="card mb-3">
        <div class="card-header fw-bold">報名資料</div>
        <div class="card-body small">
          <div>姓名：{{ reg.name }}</div>
          <div>身分證：{{ reg.id_number }}</div>
          <div>手機：{{ reg.phone }}</div>
          <div>Email：{{ reg.email }}</div>
          <div *ngIf="reg.price_plan">價格方案：{{ reg.price_plan.label }} NT$ {{ reg.price_plan.amount | number }}</div>
          <div *ngIf="reg.companions">同行者：{{ reg.companions }}</div>
          <div *ngIf="reg.remark">備註：{{ reg.remark }}</div>
          <div *ngFor="let a of reg.answers">{{ a.label }}：{{ answerText(a.value) }}</div>
          <div class="mt-2 text-muted">已同意：<span *ngFor="let t of reg.agreed_terms; let last = last">{{ t.title }}{{ last ? '' : '、' }}</span></div>
          <div class="alert alert-light border mt-3 mb-0">如需修改報名資料或取消報名，請聯絡 iDiving LINE 客服。</div>
        </div>
      </div>
    </ng-container>
  </div>
  <app-foot></app-foot>
</div>`,
  styleUrls: ['./activity.scss'],
})
export class ActivityMyComponent implements OnInit {
  token = '';
  reg: MyRegistration | null = null;
  loading = true;
  loadError = '';
  okMsg = '';

  reporting: MyInstallment | null = null;
  rep: { last5: string; amount: number | null; date: string } = { last5: '', amount: null, date: '' };
  reportError = '';
  sending = false;
  certSending = false;
  certError = '';

  readonly statusLabel = installmentStatusLabel;
  readonly noDepositText = NO_DEPOSIT_TEXT;

  constructor(private api: ActivityApiService, private route: ActivatedRoute, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    this.load();
  }

  load() {
    this.api.my(this.token).subscribe({
      next: r => { this.reg = r; this.loading = false; this.cdr.detectChanges(); },
      error: err => { this.loadError = errorText(err); this.loading = false; this.cdr.detectChanges(); },
    });
  }

  get unpaid() { return this.reg ? unpaidTotal(this.reg.installments) : 0; }

  answerText(v: any) {
    if (Array.isArray(v)) return v.join('、');
    if (typeof v === 'boolean') return v ? '是' : '否';
    return v;
  }

  uploadCert(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.certError = certFileError(file);
    if (this.certError) { this.cdr.detectChanges(); return; }
    this.certSending = true;
    this.api.uploadCert(this.token, file).subscribe({
      next: () => { this.certSending = false; this.okMsg = '已收到您的潛水證照，謝謝！'; this.load(); },
      error: err => { this.certSending = false; this.certError = errorText(err); this.cdr.detectChanges(); },
    });
  }

  openReport(i: MyInstallment) {
    this.reporting = i;
    this.reportError = '';
    const d = new Date();   // 用本地日期（toISOString 是 UTC，台灣早上 8 點前會變成昨天）
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    this.rep = { last5: '', amount: i.amount, date: today };
  }

  submitReport() {
    if (!/^\d{5}$/.test(this.rep.last5)) { this.reportError = '帳號後五碼需為 5 位數字'; return; }
    if (!this.rep.amount || this.rep.amount <= 0) { this.reportError = '請填寫匯款金額'; return; }
    if (!this.rep.date) { this.reportError = '請填寫匯款日期'; return; }
    this.sending = true;
    this.api.report(this.token, this.reporting!.id, { last5: this.rep.last5, amount: this.rep.amount, date: this.rep.date }).subscribe({
      next: () => {
        this.sending = false;
        this.reporting = null;
        this.okMsg = '已收到您的匯款回報，我們確認後會寄信通知您。';
        this.load();
      },
      error: err => { this.sending = false; this.reportError = errorText(err); this.cdr.detectChanges(); },
    });
  }
}
