// 官網活動頁畫面邏輯（規格：活動系統_規格書.md §3～§6）

export type SessionStatus = 'open' | 'waitlist' | 'full' | 'closed';
export type QuestionType = 'single' | 'multi' | 'text' | 'yesno';

export interface ActivityQuestion {
  id: string; label: string; type: QuestionType; options: string[]; required: boolean;
  allow_other?: boolean; description?: string;
}
export interface PricePlan { label: string; amount: number; }
export interface PaymentPlanItem { label: string; amount: number | null; due_date?: string | null; by_plan?: boolean; }
export interface ActivityTerm { id: number; title: string; body: string; }
export interface ActivityCard {
  id: number; category_id: number; location_id: number; location_name: string; title: string;
  summary: string | null; days_label: string | null; cover_image: string | null;
  next_start_date: string | null; next_status: SessionStatus | null;
}
export interface PublicSession {
  id: number; start_date: string; end_date: string | null;
  price: number | null; price_plans: PricePlan[]; reg_deadline: string | null;
  min_participants: number | null; registered_count: number; status: SessionStatus;
}
export interface MyInstallment {
  id: number; seq: number; label: string; amount: number; due_date: string | null;
  status: 'unpaid' | 'reported' | 'paid'; reported_last5: string | null; reported_amount: number | null; reported_date: string | null;
}

export interface FieldDef {
  key: string; label: string; required: boolean;
  type: 'text' | 'email' | 'date' | 'number' | 'select' | 'multi' | 'textarea';
  options?: string[]; hint?: string;
  /** 可選「其他」並自填（Q48） */
  other?: boolean;
  /** 只在符合條件時顯示（顯示時才算必填） */
  showIf?: (fields: Record<string, any>) => boolean;
}

/** 畫面上「其他」選項的值；送出時轉成後端格式 */
export const OTHER = '__other__';
export const OTHER_PREFIX = '其他：';

const STATUS: Record<SessionStatus, string> = { open: '可報名', waitlist: '額滿可候補', full: '額滿', closed: '停止報名' };

// 卡片的出發日：今年只顯示月日，跨年的梯次加上年份（只看日期部分，避免時區位移）
export function departDate(iso: string, now: Date = new Date()): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return y === now.getFullYear() ? `${m}/${d}` : `${y}/${m}/${d}`;
}

export function statusLabel(s: SessionStatus): string { return STATUS[s] ?? s; }
export function canRegister(s: SessionStatus): boolean { return s === 'open' || s === 'waitlist'; }

// 固定欄位選項（規格附錄 D，Q45）
export const CERT_OPTIONS = ['僅有 OWD 開放水域潛水員', 'AA 或 AOWD 進階', 'DD 深潛專長', 'NL 夜潛專長', 'EAN 高氧專長',
  '領導級（DM 或 Instructor）'];
const MYOPIA_NO_CONTACT = '有近視，不能戴隱形眼鏡';

// 基本資料 16 欄＋條件必填的近視度數（§4.3）
const BASIC: FieldDef[] = [
  { key: 'name', label: '中文姓名', required: true, type: 'text' },
  { key: 'name_en', label: '英文姓名', required: true, type: 'text', hint: '請用護照拼法並全部大寫，例：YANG, TUNG-TUNG' },
  { key: 'email', label: 'Email', required: true, type: 'email', hint: '報名成功與繳費通知會寄到這裡' },
  { key: 'gender', label: '性別', required: true, type: 'select', options: ['男', '女', '非二元性別'], hint: '分房使用' },
  { key: 'id_number', label: '身分證字號', required: true, type: 'text', hint: '保險使用；外籍人士請填護照號碼' },
  { key: 'phone', label: '手機', required: true, type: 'text' },
  { key: 'birthday', label: '生日', required: true, type: 'date' },
  { key: 'address', label: '通訊地址', required: true, type: 'text' },
  { key: 'height', label: '身高（cm）', required: true, type: 'number', hint: '只填數字，例：160' },
  { key: 'weight', label: '體重（kg）', required: true, type: 'number', hint: '只填數字，例：45' },
  { key: 'myopia', label: '是否近視', required: true, type: 'select', options: ['沒有近視', '有近視，可戴隱形眼鏡', MYOPIA_NO_CONTACT] },
  { key: 'myopia_detail', label: '近視度數（左右眼）', required: true, type: 'text', hint: '例：左 300、右 250',
    showIf: f => f['myopia'] === MYOPIA_NO_CONTACT },
  { key: 'shoe_size', label: '鞋號', required: true, type: 'text', hint: '請填日本尺寸，例：23' },
  { key: 'emergency_contact', label: '緊急聯絡人', required: true, type: 'text' },
  { key: 'emergency_phone', label: '緊急聯絡人電話', required: true, type: 'text' },
  { key: 'nationality', label: '國籍', required: true, type: 'select', options: ['中華民國'], other: true },
  { key: 'companions', label: '同行者姓名', required: false, type: 'text', hint: '如有指定室友，請填寫對方姓名' },
];
// 潛水經驗 3 欄（裝備租借改為行程自訂題目，Q48）
const EXPERIENCE: FieldDef[] = [
  { key: 'cert_level', label: '證照資格', required: true, type: 'multi', options: CERT_OPTIONS, other: true, hint: '可複選' },
  { key: 'dive_count', label: '潛水經驗', required: true, type: 'select',
    options: ['10 支以內', '11～30 支', '31～50 支', '51～100 支', '101 支以上'] },
  { key: 'last_dive_date', label: '最後潛水日期', required: true, type: 'select',
    options: ['一個月內', '1～3 個月', '4～6 個月', '7～12 個月', '一年以上'] },
];

export const FULL_FIELDS: FieldDef[] = [...BASIC, ...EXPERIENCE];
export const BASIC_FIELDS = BASIC;
export const EXPERIENCE_FIELDS = EXPERIENCE;
export const SHORT_FIELDS: FieldDef[] = ['name', 'id_number', 'phone', 'email'].map(k => BASIC.find(f => f.key === k)!);
/** 所有活動共用的選填備註，簡短版也有（Q48） */
// 打開報名表時的預設值：大多數客人是本國籍
export function initialFields(): Record<string, any> {
  return { cert_level: [], nationality: '中華民國' };
}

export const REMARK_FIELD: FieldDef = { key: 'remark', label: '備註', required: false, type: 'textarea', hint: '如有任何額外需求，請填寫於此' };

export function isFieldVisible(f: FieldDef, fields: Record<string, any>): boolean {
  return !f.showIf || f.showIf(fields);
}

export function needsReviewHint(lastDive: string | null | undefined): boolean {
  return lastDive === '7～12 個月' || lastDive === '一年以上';
}

export function needsPlanChoice(plans: PricePlan[] | null | undefined): boolean {
  return (plans?.length ?? 0) > 1;
}

const ntd = (n: number) => `NT$ ${n.toLocaleString('en-US')}`;

export function planLabel(p: PricePlan): string {
  return `${p.label} ${ntd(p.amount)}`;
}

/** 行程頁梯次的價錢（Q57：第二層顯示）：最低價用後端的 price；一個方案顯示金額，多個顯示「起」；免費顯示「免費」 */
export function sessionPriceText(s: Pick<PublicSession, 'price' | 'price_plans'>): string {
  const n = s.price_plans?.length ?? 0;
  if (!n || s.price == null) return '';
  if (s.price === 0) return n === 1 ? '免費' : '';   // 多方案含免費時不顯示「NT$ 0 起」，看報名頁的方案列表
  return ntd(s.price) + (n > 1 ? ' 起' : '');
}

/** 不收定金的梯次（Q60-6，東北角岸潛）：沒有付款計畫，報名後不用匯款。文字與報名成功信相同 */
export const NO_DEPOSIT_TEXT = '此梯次不需預繳定金，活動費用請於現場繳交。如需繳交定金，客服會另行通知您。';
export function noDeposit(plan: PaymentPlanItem[] | null | undefined): boolean {
  return !plan?.length;
}

/** 報名頁付款時程：「依方案計算」的那期＝所選方案金額扣掉前面各期；還沒選方案時留空；
 *  算出來不大於 0 時不列（和後端 build_installments 一致） */
export function paymentRows(plan: PaymentPlanItem[] | null | undefined, chosenAmount: number | null):
    { label: string; amount: number | null; due_date: string | null }[] {
  let paid = 0;
  const rows: { label: string; amount: number | null; due_date: string | null }[] = [];
  for (const i of plan ?? []) {
    const amount = i.by_plan ? (chosenAmount == null ? null : chosenAmount - paid) : i.amount;
    if (i.by_plan && amount !== null && amount <= 0) continue;
    paid += amount ?? 0;
    rows.push({ label: i.label, amount, due_date: i.due_date ?? null });
  }
  return rows;
}

function isEmpty(v: any): boolean {
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
}

/** 選了「其他」但沒填內容 */
function otherMissing(v: any, text: string | undefined): boolean {
  const picked = v === OTHER || (Array.isArray(v) && v.includes(OTHER));
  return picked && !(text ?? '').trim();
}

export function missingRequired(p: {
  shortForm: boolean; fields: Record<string, any>; questions: ActivityQuestion[];
  answers: Record<string, any>; terms: ActivityTerm[]; agreed: Record<number, boolean>;
  others?: Record<string, string>; pricePlans?: PricePlan[]; pricePlan?: string | null;
}): string[] {
  const out: string[] = [];
  const others = p.others ?? {};
  if (needsPlanChoice(p.pricePlans) && !p.pricePlan) out.push('價格方案');
  for (const f of p.shortForm ? SHORT_FIELDS : FULL_FIELDS) {
    if (!isFieldVisible(f, p.fields)) continue;
    const v = p.fields[f.key];
    if ((f.required && isEmpty(v)) || otherMissing(v, others['f:' + f.key])) out.push(f.label);
  }
  for (const q of p.questions) {
    // 是非題選「否」(false) 也算有回答
    const v = p.answers[q.id];
    if ((q.required && isEmpty(v)) || otherMissing(v, others['q:' + q.id])) out.push(q.label);
  }
  for (const t of p.terms) {
    if (!p.agreed[t.id]) out.push(`同意「${t.title}」`);
  }
  return out;
}

// ── 潛水證照（規格 §4.3.1，Q63）────────────────────────────────
export const CERT_MAX_BYTES = 5 * 1024 * 1024;
const CERT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const CERT_HINT =
  '第一次報名請上傳潛水證照；有多張證照請上傳最高等級那張。若現在不方便上傳，請於出發前至專屬報名頁補傳或傳至官方 LINE。';
export const CERT_REMINDER_TEXT = '您尚未上傳潛水證照，請於出發前至專屬報名頁補傳（或傳至官方 LINE）。';

/** 選圖當下檢查；回傳空字串表示可以用 */
export function certFileError(f: { type: string; size: number }): string {
  if (!CERT_TYPES.includes(f.type)) return '請上傳 JPG、PNG 或 WebP 圖片';
  if (f.size > CERT_MAX_BYTES) return '證照圖片不可超過 5MB';
  return '';
}

export function buildSubmitBody(p: {
  shortForm: boolean; fields: Record<string, any>; answers: Record<string, any>; agreed: Record<number, boolean>;
  others?: Record<string, string>; pricePlan?: string | null;
  /** 證照圖 data URL，只有完整版送 */
  certImage?: string | null;
}): Record<string, any> {
  const others = p.others ?? {};
  const fields: Record<string, any> = {};
  for (const f of [...(p.shortForm ? SHORT_FIELDS : FULL_FIELDS), REMARK_FIELD]) {
    if (!isFieldVisible(f, p.fields)) continue;
    let v = p.fields[f.key];
    if (v === undefined) continue;
    const text = (others['f:' + f.key] ?? '').trim();
    // 固定欄位：單選的「其他」直接送自填內容；複選送「其他：內容」
    if (v === OTHER) v = text;
    else if (Array.isArray(v)) v = v.map(x => (x === OTHER ? OTHER_PREFIX + text : x));
    fields[f.key] = v;
  }
  // 自訂題目：「其他」送 {other: 內容}，由後端存成「其他：內容」
  const answers: Record<string, any> = {};
  for (const [qid, v] of Object.entries(p.answers)) {
    const other = { other: (others['q:' + qid] ?? '').trim() };
    answers[qid] = v === OTHER ? other : Array.isArray(v) ? v.map(x => (x === OTHER ? other : x)) : v;
  }
  return {
    short_form: p.shortForm,
    fields,
    answers,
    agreed_term_ids: Object.entries(p.agreed).filter(([, v]) => v).map(([k]) => Number(k)),
    price_plan: p.pricePlan ?? null,
    ...(!p.shortForm && p.certImage ? { cert_image: p.certImage } : {}),
  };
}

export function filterCards<T extends { category_id: number; location_id: number }>(cards: T[], cat: number | null, loc: number | null): T[] {
  return cards.filter(c => (cat == null || c.category_id === cat) && (loc == null || c.location_id === loc));
}

export function installmentStatusLabel(s: MyInstallment['status']): string {
  return { unpaid: '未繳', reported: '已回報，待確認', paid: '已繳' }[s];
}

export function unpaidTotal(insts: Pick<MyInstallment, 'amount' | 'status'>[]): number {
  return insts.filter(i => i.status !== 'paid').reduce((s, i) => s + i.amount, 0);
}

export function gallerySlides(cover: string | null, gallery: string[]): string[] {
  const all = [...(cover ? [cover] : []), ...gallery];
  return all.filter((u, i) => all.indexOf(u) === i);
}

/** 送往 Google Analytics／頁面分析前，遮掉專屬報名頁網址裡的 token（token 等同存取權） */
export function redactPath(path: string): string {
  return path.replace(/^(\/activity\/my\/)[^/?#]+.*$/, '$1:token');
}
