// 官網活動頁畫面邏輯（規格：活動系統_規格書.md §3～§6）
import {
  statusLabel, canRegister, missingRequired, buildSubmitBody, FULL_FIELDS, SHORT_FIELDS,
  filterCards, installmentStatusLabel, unpaidTotal, gallerySlides, sessionPriceText, paymentRows,
  noDeposit, NO_DEPOSIT_TEXT, certFileError, CERT_HINT, CERT_REMINDER_TEXT,
} from './activity-form';

describe('官網活動畫面邏輯', () => {
  it('梯次狀態文字', () => {
    expect(statusLabel('open')).toBe('可報名');
    expect(statusLabel('waitlist')).toBe('額滿可候補');
    expect(statusLabel('full')).toBe('額滿');
    expect(statusLabel('closed')).toBe('停止報名');
  });

  it('只有可報名、額滿可候補可以按報名', () => {
    expect(canRegister('open')).toBe(true);
    expect(canRegister('waitlist')).toBe(true);
    expect(canRegister('full')).toBe(false);
    expect(canRegister('closed')).toBe(false);
  });


  it('完整版欄位：基本資料 16 欄＋近視度數（條件必填）＋潛水經驗 3 欄', () => {
    expect(FULL_FIELDS.length).toBe(20);
    expect(FULL_FIELDS.find(f => f.key === 'companions')?.required).toBe(false);
    expect(FULL_FIELDS.find(f => f.key === 'email')?.required).toBe(true);
  });

  it('簡短版只有四個欄位', () => {
    expect(SHORT_FIELDS.map(f => f.key)).toEqual(['name', 'id_number', 'phone', 'email']);
  });

  it('缺少必填欄位、必填題目、未勾條款都要列出', () => {
    const missing = missingRequired({
      shortForm: true,
      fields: { name: '王小明', id_number: '', phone: '0912', email: 'a@b.com' },
      questions: [{ id: 'q1', label: '交通', type: 'single', options: ['共乘'], required: true },
                  { id: 'q2', label: '住宿', type: 'yesno', options: [], required: true }],
      answers: { q2: false },
      terms: [{ id: 1, title: '風險同意書', body: '' }],
      agreed: {},
    });
    expect(missing).toEqual(['身分證字號', '交通', '同意「風險同意書」']);
  });

  it('多選題空陣列視為未填', () => {
    const missing = missingRequired({
      shortForm: true, fields: { name: 'a', id_number: 'b', phone: 'c', email: 'd' },
      questions: [{ id: 'q1', label: '加購', type: 'multi', options: ['夜潛'], required: true }],
      answers: { q1: [] }, terms: [], agreed: {},
    });
    expect(missing).toEqual(['加購']);
  });

  it('送出內容：簡短版只送四個欄位，條款送已勾選的 id', () => {
    const body = buildSubmitBody({
      shortForm: true,
      fields: { name: '王小明', id_number: 'A1', phone: '09', email: 'a@b.com', address: '不該送出' },
      answers: { q1: '共乘' },
      agreed: { 1: true, 2: false, 3: true },
    });
    expect(body).toEqual({
      short_form: true,
      fields: { name: '王小明', id_number: 'A1', phone: '09', email: 'a@b.com' },
      answers: { q1: '共乘' },
      agreed_term_ids: [1, 3],
      price_plan: null,
    });
  });

  it('卡片依分類、地點篩選', () => {
    const cards = [
      { id: 1, category_id: 1, location_id: 10 }, { id: 2, category_id: 1, location_id: 11 },
      { id: 3, category_id: 2, location_id: 20 },
    ] as any[];
    expect(filterCards(cards, 1, null).map(c => c.id)).toEqual([1, 2]);
    expect(filterCards(cards, 1, 11).map(c => c.id)).toEqual([2]);
    expect(filterCards(cards, null, null).map(c => c.id)).toEqual([1, 2, 3]);
  });

  it('付款期別狀態與未繳合計', () => {
    expect(installmentStatusLabel('unpaid')).toBe('未繳');
    expect(installmentStatusLabel('reported')).toBe('已回報，待確認');
    expect(installmentStatusLabel('paid')).toBe('已繳');
    expect(unpaidTotal([{ amount: 2000, status: 'paid' }, { amount: 5000, status: 'reported' }, { amount: 3000, status: 'unpaid' }] as any))
      .toBe(8000);
  });

  it('照片集：封面放第一張且不重複', () => {
    expect(gallerySlides('a.webp', ['b.webp', 'a.webp'])).toEqual(['a.webp', 'b.webp']);
    expect(gallerySlides(null, ['b.webp'])).toEqual(['b.webp']);
  });
});

describe('分析用網址遮蔽專屬報名頁 token', () => {
  it('遮掉 /activity/my/ 後面的 token', async () => {
    const { redactPath } = await import('./activity-form');
    expect(redactPath('/activity/my/AbC-123_xyz')).toBe('/activity/my/:token');
    expect(redactPath('/activity/my/AbC?x=1')).toBe('/activity/my/:token');
    expect(redactPath('/activity/12')).toBe('/activity/12');
  });
});

// ── 第二版（規格 Q43～Q48；任務 T28、T29）──
import {
  OTHER, REMARK_FIELD, CERT_OPTIONS, needsReviewHint, isFieldVisible, needsPlanChoice, planLabel,
} from './activity-form';

describe('第二版報名表', () => {
  const full = {
    name: '王小明', name_en: 'WANG, XIAO-MING', email: 'a@b.com', gender: '男', id_number: 'A1', phone: '09',
    birthday: '1990-01-01', address: '台北', height: 170, weight: 60, myopia: '沒有近視', shoe_size: 26,
    emergency_contact: '媽', emergency_phone: '09', nationality: '中華民國',
    cert_level: ['AA 或 AOWD 進階'], dive_count: '31～50 支', last_dive_date: '1～3 個月',
  };
  const base = { shortForm: false, questions: [], answers: {}, terms: [], agreed: {} };

  it('固定欄位：裝備租借移除，證照、經驗、最後潛水、近視、國籍改成選項', () => {
    const keys = FULL_FIELDS.map(f => f.key);
    expect(keys).not.toContain('rental_needs');
    const by = (k: string) => FULL_FIELDS.find(f => f.key === k)!;
    expect(by('cert_level').type).toBe('multi');
    expect(by('cert_level').options).toEqual(CERT_OPTIONS);
    expect(by('cert_level').other).toBe(true);
    expect(by('dive_count').options).toEqual(['10 支以內', '11～30 支', '31～50 支', '51～100 支', '101 支以上']);
    expect(by('last_dive_date').options).toEqual(['一個月內', '1～3 個月', '4～6 個月', '7～12 個月', '一年以上']);
    expect(by('myopia').options).toEqual(['沒有近視', '有近視，可戴隱形眼鏡', '有近視，不能戴隱形眼鏡']);
    expect(by('nationality').options).toEqual(['中華民國']);
    expect(by('gender').options).toEqual(['男', '女', '非二元性別']);
    expect(by('companions').hint).toBe('如有指定室友，請填寫對方姓名');
    expect(by('nationality').other).toBe(true);
    expect(by('name_en').hint).toContain('YANG, TUNG-TUNG');
    expect(by('id_number').hint).toContain('護照');
    expect(REMARK_FIELD.required).toBe(false);
    expect(REMARK_FIELD.hint).toBe('如有任何額外需求，請填寫於此');
  });

  it('近視度數只在「不能戴隱形眼鏡」時出現且必填', () => {
    const detail = FULL_FIELDS.find(f => f.key === 'myopia_detail')!;
    expect(isFieldVisible(detail, { myopia: '沒有近視' })).toBe(false);
    expect(isFieldVisible(detail, { myopia: '有近視，不能戴隱形眼鏡' })).toBe(true);
    expect(missingRequired({ ...base, fields: full })).toEqual([]);
    expect(missingRequired({ ...base, fields: { ...full, myopia: '有近視，不能戴隱形眼鏡' } })).toEqual(['近視度數（左右眼）']);
  });

  it('選了「其他」沒填內容算未填', () => {
    const fields = { ...full, nationality: OTHER, cert_level: [OTHER] };
    expect(missingRequired({ ...base, fields, others: {} })).toEqual(['國籍', '證照資格']);
    expect(missingRequired({ ...base, fields, others: { 'f:nationality': '日本', 'f:cert_level': 'Rescue' } })).toEqual([]);
  });

  it('題目選了「其他」要填內容', () => {
    const q = { id: 'q1', label: '交通', type: 'single' as const, options: ['交通車'], required: true, allow_other: true, description: '' };
    expect(missingRequired({ ...base, shortForm: true, fields: { name: 'a', id_number: 'b', phone: 'c', email: 'd' },
      questions: [q], answers: { q1: OTHER }, others: {} })).toEqual(['交通']);
  });

  it('多個價格方案時必須選一個', () => {
    const plans = [{ label: '下艙', amount: 1 }, { label: '上艙', amount: 2 }];
    expect(needsPlanChoice(plans)).toBe(true);
    expect(needsPlanChoice([plans[0]])).toBe(false);
    expect(missingRequired({ ...base, fields: full, pricePlans: plans, pricePlan: null })).toEqual(['價格方案']);
    expect(missingRequired({ ...base, fields: full, pricePlans: plans, pricePlan: '上艙' })).toEqual([]);
  });

  it('送出內容：其他轉成後端格式、帶方案與備註', () => {
    const body = buildSubmitBody({
      shortForm: false,
      fields: { ...full, nationality: OTHER, cert_level: ['AA 或 AOWD 進階', OTHER], remark: '想同房' },
      answers: { q1: OTHER, q2: ['重裝', OTHER], q3: '交通車' },
      others: { 'f:nationality': ' 日本 ', 'f:cert_level': 'Rescue', 'q:q1': '板橋出發', 'q:q2': '浮力帶' },
      agreed: {}, pricePlan: '下艙',
    });
    expect(body.fields['nationality']).toBe('日本');
    expect(body.fields['cert_level']).toEqual(['AA 或 AOWD 進階', '其他：Rescue']);
    expect(body.fields['remark']).toBe('想同房');
    expect(body.answers).toEqual({ q1: { other: '板橋出發' }, q2: ['重裝', { other: '浮力帶' }], q3: '交通車' });
    expect(body.price_plan).toBe('下艙');
  });

  it('簡短版也可以填備註', () => {
    const body = buildSubmitBody({ shortForm: true, fields: { name: 'a', remark: '晚到' }, answers: {}, agreed: {} });
    expect(body.fields).toEqual({ name: 'a', remark: '晚到' });
  });

  it('最後潛水較久時提示複習課', () => {
    expect(needsReviewHint('7～12 個月')).toBe(true);
    expect(needsReviewHint('6～12 個月')).toBe(false);
    expect(needsReviewHint('一年以上')).toBe(true);
    expect(needsReviewHint('1～3 個月')).toBe(false);
  });

  it('方案文字', () => {
    expect(planLabel({ label: '下艙房', amount: 120200 })).toBe('下艙房 NT$ 120,200');
  });
});

import { initialFields } from './activity-form';

describe('報名表初始值', () => {
  it('國籍預設中華民國、證照為空陣列', () => {
    expect(initialFields()).toEqual({ cert_level: [], nationality: '中華民國' });
  });

  it('每次都是新的物件，不會共用陣列', () => {
    expect(initialFields().cert_level).not.toBe(initialFields().cert_level);
  });
});

import { departDate } from './activity-form';

describe('卡片出發日', () => {
  const now = new Date(2026, 10, 8);
  it('今年的梯次只顯示月日', () => {
    expect(departDate('2026-12-05', now)).toBe('12/5');
  });
  it('跨年的梯次加上年份', () => {
    expect(departDate('2027-07-05', now)).toBe('2027/7/5');
  });
  it('帶時間的日期字串也只看日期部分', () => {
    expect(departDate('2027-07-05T00:00:00', now)).toBe('2027/7/5');
  });
});

// Q57（T39）：只有活動卡片不顯示價錢，行程頁、報名頁顯示（檢查元件原始碼）
import { readFileSync } from 'node:fs';

describe('價錢只在卡片隱藏（Q57）', () => {
  const src = (f: string) => readFileSync(`src/app/pages/activity/${f}`, 'utf8');
  const PRICE = /NT\$|\.amount|min_price|payment_plan|s\.price\b|price\(/;

  it('活動列表卡片不顯示價錢', () => {
    expect(src('activity-list.component.ts')).not.toMatch(PRICE);
  });
  it('行程說明頁的梯次顯示價錢', () => {
    expect(src('activity-detail.component.ts')).toMatch(/sessionPriceText\(/);
  });
  it('報名頁顯示方案金額與付款時程', () => {
    const html = src('activity-register.component.html');
    const formPart = html.slice(html.indexOf('<!-- ── 報名表 ── -->'));
    expect(formPart).toMatch(/planLabel\(pp\)/);
    expect(formPart).toMatch(/let r of scheduleRows/);
  });
});

describe('梯次價錢文字', () => {
  // 最低價用後端給的 price（同一條規則不在前端重算）
  it('一個方案顯示金額，多個方案顯示最低價起，沒有方案不顯示', () => {
    expect(sessionPriceText({ price: 12000, price_plans: [{ label: '團費', amount: 12000 }] })).toBe('NT$ 12,000');
    expect(sessionPriceText({ price: 9500, price_plans: [{ label: '定價', amount: 12000 }, { label: '會員', amount: 9500 }] })).toBe('NT$ 9,500 起');
    expect(sessionPriceText({ price: null, price_plans: [] })).toBe('');
  });
  it('免費活動顯示「免費」；有免費方案的多方案梯次不顯示「NT$ 0 起」', () => {
    expect(sessionPriceText({ price: 0, price_plans: [{ label: '免費', amount: 0 }] })).toBe('免費');
    expect(sessionPriceText({ price: 0, price_plans: [{ label: '免費', amount: 0 }, { label: '加購', amount: 500 }] })).toBe('');
  });
});

describe('付款時程', () => {
  const plan = [{ label: '定金', amount: 2000, due_date: null }, { label: '尾款', amount: null, due_date: '2026-12-01', by_plan: true }];
  it('依所選方案算出尾款', () => {
    expect(paymentRows(plan, 12000)).toEqual([
      { label: '定金', amount: 2000, due_date: null },
      { label: '尾款', amount: 10000, due_date: '2026-12-01' },
    ]);
  });
  it('還沒選方案時尾款金額留空', () => {
    expect(paymentRows(plan, null)[1].amount).toBeNull();
  });
  it('方案金額不超過前面各期時，和後端一樣不列尾款', () => {
    expect(paymentRows(plan, 2000).map(r => r.label)).toEqual(['定金']);
    expect(paymentRows(plan, 1500).map(r => r.label)).toEqual(['定金']);
  });
});

describe('不收定金的梯次（Q60-6）', () => {
  it('沒有付款計畫就是不收定金', () => {
    expect(noDeposit([])).toBe(true);
    expect(noDeposit(null)).toBe(true);
    expect(noDeposit([{ label: '定金', amount: 500, due_date: null }])).toBe(false);
  });
  it('說明文字和信件一致', () => {
    expect(NO_DEPOSIT_TEXT).toBe('此梯次不需預繳定金，活動費用請於現場繳交。如需繳交定金，客服會另行通知您。');
  });
});


describe('上傳潛水證照（Q63）', () => {
  it('只收 JPG、PNG、WebP，5MB 以內', () => {
    expect(certFileError({ type: 'image/jpeg', size: 1000 })).toBe('');
    expect(certFileError({ type: 'image/png', size: 5 * 1024 * 1024 })).toBe('');
    expect(certFileError({ type: 'image/webp', size: 10 })).toBe('');
    expect(certFileError({ type: 'image/jpeg', size: 5 * 1024 * 1024 + 1 })).toBe('證照圖片不可超過 5MB');
    expect(certFileError({ type: 'image/gif', size: 10 })).toBe('請上傳 JPG、PNG 或 WebP 圖片');
    expect(certFileError({ type: 'application/pdf', size: 10 })).toBe('請上傳 JPG、PNG 或 WebP 圖片');
  });

  it('完整版有附證照才送 cert_image', () => {
    const base = { fields: {}, answers: {}, agreed: {} };
    expect(buildSubmitBody({ ...base, shortForm: false, certImage: 'data:image/jpeg;base64,AA' }).cert_image)
      .toBe('data:image/jpeg;base64,AA');
    expect('cert_image' in buildSubmitBody({ ...base, shortForm: false })).toBe(false);
    expect('cert_image' in buildSubmitBody({ ...base, shortForm: true, certImage: 'data:x' })).toBe(false);
  });

  it('提示與提醒文字', () => {
    expect(CERT_HINT).toContain('最高等級');
    expect(CERT_REMINDER_TEXT).toBe('您尚未上傳潛水證照，請於出發前至專屬報名頁補傳（或傳至官方 LINE）。');
  });
});
