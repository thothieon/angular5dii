// T10 完整報名表、T11 老學員簡短版、T13 送出後的繳費資訊、T48 附潛水證照
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { HeadComponent } from '../../components/head/head.component';
import { FootComponent } from '../../components/foot/foot.component';
import { ActivityApiService, SessionForm, SubmitResult, errorText } from '../../service/activity/activity-api.service';
import {
  BASIC_FIELDS, CERT_HINT, CERT_REMINDER_TEXT, EXPERIENCE_FIELDS, FieldDef, certFileError, NO_DEPOSIT_TEXT, OTHER, REMARK_FIELD, SHORT_FIELDS, buildSubmitBody, canRegister,
  initialFields, isFieldVisible, missingRequired, needsPlanChoice, needsReviewHint, noDeposit, paymentRows, planLabel, statusLabel,
} from './activity-form';

@Component({
  selector: 'app-activity-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, HeadComponent, FootComponent],
  templateUrl: './activity-register.component.html',
  styleUrls: ['./activity.scss'],
})
export class ActivityRegisterComponent implements OnInit {
  sid = 0;
  form: SessionForm | null = null;
  loading = true;
  errorMsg = '';
  submitting = false;
  result: SubmitResult | null = null;

  isMember: boolean | null = null;          // 「是否為 iDiving 學員且填寫過資料？」
  fields: Record<string, any> = {};
  answers: Record<string, any> = {};
  /** 「其他」的自填內容：固定欄位用 f:欄位，自訂題目用 q:題目 id */
  others: Record<string, string> = {};
  private _pricePlan: string | null = null;
  get pricePlan(): string | null { return this._pricePlan; }
  set pricePlan(v: string | null) { this._pricePlan = v; this.refreshSchedule(); }
  /** 報名頁付款時程（選方案時才重算，不在每次變更偵測都算） */
  scheduleRows: ReturnType<typeof paymentRows> = [];
  agreed: Record<number, boolean> = {};
  missing: string[] = [];
  /** 潛水證照：data URL（同時當縮圖），只有完整版送出（Q63） */
  certImage: string | null = null;
  certError = '';
  readonly certHint = CERT_HINT;
  readonly certReminder = CERT_REMINDER_TEXT;

  readonly basicFields = BASIC_FIELDS;
  readonly expFields = EXPERIENCE_FIELDS;
  readonly shortFields = SHORT_FIELDS;
  readonly remarkField = REMARK_FIELD;
  readonly label = statusLabel;
  readonly OTHER = OTHER;
  readonly visible = isFieldVisible;
  readonly needsPlanChoice = needsPlanChoice;
  readonly needsReviewHint = needsReviewHint;
  readonly planLabel = planLabel;
  readonly noDepositText = NO_DEPOSIT_TEXT;
  /** 不收定金的梯次（Q60-6） */
  get noDeposit() { return !!this.form && noDeposit(this.form.session.payment_plan); }

  private refreshSchedule() {
    if (!this.form) { this.scheduleRows = []; return; }
    const chosen = this.form.session.price_plans.find(p => p.label === this._pricePlan)?.amount ?? null;
    this.scheduleRows = paymentRows(this.form.session.payment_plan, chosen);
  }

  constructor(private api: ActivityApiService, private route: ActivatedRoute, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.sid = Number(this.route.snapshot.paramMap.get('sid'));
    this.api.sessionForm(this.sid).subscribe({
      next: f => {
        this.form = f;
        for (const q of f.questions) if (q.type === 'multi') this.answers[q.id] = [];
        this.fields = initialFields();
        this.pricePlan = f.session.price_plans.length === 1 ? f.session.price_plans[0].label : null;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => { this.errorMsg = errorText(err); this.loading = false; this.cdr.detectChanges(); },
    });
  }

  get canSubmit() { return !!this.form && canRegister(this.form.session.status); }
  get shortForm() { return this.isMember === true; }

  toggleMulti(qid: string, opt: string, checked: boolean) {
    const cur: string[] = this.answers[qid] ?? [];
    this.answers[qid] = checked ? [...cur, opt] : cur.filter(o => o !== opt);
  }

  toggleFieldMulti(f: FieldDef, opt: string, checked: boolean) {
    const cur: string[] = this.fields[f.key] ?? [];
    this.fields[f.key] = checked ? [...cur, opt] : cur.filter(o => o !== opt);
  }

  picked(v: any): boolean { return v === OTHER || (Array.isArray(v) && v.includes(OTHER)); }

  onCertPicked(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';            // 同一張拿掉後可以再選一次
    if (!file) return;
    this.certError = certFileError(file);
    if (this.certError) { this.cdr.detectChanges(); return; }
    const reader = new FileReader();
    reader.onload = () => { this.certImage = String(reader.result); this.cdr.detectChanges(); };
    reader.onerror = () => { this.certError = '證照圖片無法讀取，請換一張或先不上傳'; this.cdr.detectChanges(); };
    reader.readAsDataURL(file);
  }

  removeCert() { this.certImage = null; this.certError = ''; }

  switchToFull() {
    this.isMember = false;
    this.errorMsg = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  submit() {
    if (!this.form) return;
    this.errorMsg = '';
    this.missing = missingRequired({
      shortForm: this.shortForm, fields: this.fields, questions: this.form.questions,
      answers: this.answers, terms: this.form.terms, agreed: this.agreed, others: this.others,
      pricePlans: this.form.session.price_plans, pricePlan: this.pricePlan,
    });
    if (this.missing.length) { this.cdr.detectChanges(); return; }

    this.submitting = true;
    const body = buildSubmitBody({
      shortForm: this.shortForm, fields: this.fields, answers: this.answers, agreed: this.agreed,
      others: this.others, pricePlan: this.pricePlan, certImage: this.certImage,
    });
    this.api.submit(this.sid, body).subscribe({
      next: r => {
        this.result = r;
        this.submitting = false;
        window.scrollTo({ top: 0 });
        this.cdr.detectChanges();
      },
      error: err => {
        this.errorMsg = errorText(err);
        this.submitting = false;
        this.cdr.detectChanges();
      },
    });
  }

  get myLink(): string {
    return this.result ? `${location.origin}${location.pathname}#/activity/my/${this.result.token}` : '';
  }
}
