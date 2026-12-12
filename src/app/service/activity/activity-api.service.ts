// 官網活動系統 API（後端 docker-linebot /api/activities…）
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActivityCard, ActivityQuestion, ActivityTerm, MyInstallment, PaymentPlanItem, PricePlan, PublicSession,
} from '../../pages/activity/activity-form';

export interface Catalog {
  categories: { id: number; name: string; locations: { id: number; category_id: number; name: string }[] }[];
  activities: ActivityCard[];
}
export interface ActivityPage {
  id: number; title: string; summary: string | null; days_label: string | null; cover_image: string | null;
  gallery: string[]; intro_html: string | null; itinerary_html: string | null; notes_html: string | null;
  location_name: string; category_name: string; category_id: number; sessions: PublicSession[];
}
export interface SessionForm {
  activity: { id: number; title: string };
  session: PublicSession & {
    fee_note: string | null;
    payment_plan: PaymentPlanItem[];
  };
  questions: ActivityQuestion[];
  terms: ActivityTerm[];
}
export interface Bank { bank_code: string; bank_name: string; account_name: string; account: string; }
export interface SubmitResult {
  id: number; token: string; reg_status: 'registered' | 'waitlist'; waitlist_position: number | null;
  price_plan: PricePlan;
  deposit: number | null; bank: Bank | null;
  installments: { seq: number; label: string; amount: number; due_date: string | null }[];
  /** 完整版沒附證照：完成畫面提醒補傳（Q63-11） */
  cert_missing: boolean;
}
export interface MyRegistration {
  activity: { id: number; title: string };
  session: { start_date: string; end_date: string | null; price: number };
  reg_status: 'registered' | 'waitlist' | 'cancelled'; waitlist_position: number | null;
  name: string; email: string; id_number: string; phone: string; companions: string | null; is_short_form: boolean;
  price_plan: PricePlan | null; remark: string | null;
  answers: { id: string; label: string; value: any }[];
  agreed_terms: { title: string; agreed_at: string }[];
  installments: MyInstallment[]; bank: Bank; created_at: string;
  /** 證照上傳時間；沒上傳是 null（不回傳圖片本身，Q63-6） */
  cert_uploaded_at: string | null;
}

@Injectable({ providedIn: 'root' })
export class ActivityApiService {
  private base = `${environment.apiUrl}/api`;

  constructor(private http: HttpClient) {}

  catalog(): Observable<Catalog> { return this.http.get<Catalog>(`${this.base}/activities/catalog`); }
  activity(id: number): Observable<ActivityPage> { return this.http.get<ActivityPage>(`${this.base}/activities/${id}`); }
  sessionForm(sid: number): Observable<SessionForm> { return this.http.get<SessionForm>(`${this.base}/activity-sessions/${sid}/form`); }
  submit(sid: number, body: any): Observable<SubmitResult> {
    return this.http.post<SubmitResult>(`${this.base}/activity-sessions/${sid}/registrations`, body);
  }
  my(token: string): Observable<MyRegistration> {
    return this.http.get<MyRegistration>(`${this.base}/activity-registrations/${encodeURIComponent(token)}`);
  }
  uploadCert(token: string, file: File): Observable<{ ok: boolean; cert_uploaded_at: string }> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post<{ ok: boolean; cert_uploaded_at: string }>(
      `${this.base}/activity-registrations/${encodeURIComponent(token)}/cert`, fd);
  }
  report(token: string, iid: number, body: { last5: string; amount: number; date: string }): Observable<any> {
    return this.http.post(`${this.base}/activity-registrations/${encodeURIComponent(token)}/installments/${iid}/report`, body);
  }
}

/** 後端錯誤訊息轉成給客人看的文字 */
export function errorText(err: any): string {
  const d = err?.error?.detail;
  if (typeof d === 'string') return d;
  if (err?.status === 0) return '網路連線失敗，請稍後再試';
  return '系統忙碌中，請稍後再試或私訊 iDiving LINE 客服';
}
