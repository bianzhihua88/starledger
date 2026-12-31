/**
 * StarLedger 100% Offline Local Engine (localStorage + Chinese OCR Parser + Auto Refund Merger + Debt/Reminder Engine)
 * Zero backend server required — works even in airplane mode on iPhone Home Screen PWA!
 */
(function (global) {
  let ACTIVE_STORAGE_KEY = 'starledger_v1_store';

  function setUserScope(userId) {
    ACTIVE_STORAGE_KEY = userId ? `starledger_v1_user_${userId}` : 'starledger_v1_store';
  }

  const EXPENSE_CATS = [
    '餐饮美食', '汽车充电', '交通出行', '日常购物', '居住水电',
    '休闲娱乐', '医疗健康', '人情往来', '学习办公', '其他支出',
  ];
  const INCOME_CATS = ['工资佣金', '转账收款', '退款返现', '理财收益', '副业兼职', '其他收入'];

  const CHARGE_HINTS = [
    '充电', '特来电', '星星充电', '国网', 'e充电', '云快充', '小桔充电',
    '蔚来充电', '小鹏充电', '理想超充', '特斯拉超充', '快充', '慢充', '电桩', '预充', '预付',
  ];
  const REFUND_HINTS = [
    '退款', '退回', '原路退回', '已退', '退还', '余额退回', '结算退回',
    '充电退费', '退费', '返还', '撤销退回', '部分退款',
  ];
  const DEBT_BILL_HINTS = [
    '应还', '本期应还', '剩余应还', '待还', '账单金额', '最后还款日', '还款日',
    '信用卡', '花呗', '借呗', '白条', '金条', '微粒贷', '消费贷', '分期乐',
    '招行', '招商银行', '中信', '广发', '交通银行', '工商银行', '建设银行', '农业银行',
    '中国银行', '浦发', '平安银行', '兴业银行', '光大银行',
  ];
  const REPAY_ACTION_HINTS = ['还款成功', '已还款', '信用卡还款', '花呗还款', '借呗还款', '白条还款', '还清'];
  const VOICE_INCOME_HINTS = ['工资', '佣金', '提成', '奖金', '薪资', '转入', '收到转账', '收益', '分红', '报销', '进账', '收入'];
  const EXPENSE_OVERRIDE_HINTS = ['支付成功', '付款成功', '实际付款', '实付', '扣款', '消费', '交易成功', '花了', '买了', '付了'];

  const CATEGORY_RULES = [
    ['汽车充电', CHARGE_HINTS],
    ['餐饮美食', [
      '美团外卖', '饿了么', '瑞幸', '库迪', '星巴克', '霸王茶姬', '喜茶', '奈雪', '蜜雪', '马伍旺',
      '肯德基', '麦当劳', '汉堡王', '塔斯汀', '华莱士', '必胜客', '达美乐', '海底捞', '茶颜悦色',
      '汉堡', '火锅', '烧烤', '奶茶', '咖啡', '早餐', '午餐', '晚餐', '餐饮', '饭店', '面馆', '饮品',
      '小吃', '餐厅', '菜市场', '盒马', '叮咚', '外卖', '烤肉', '茶百道', '古茗', '沪上阿姨', '一点点', '爷爷不泡茶', '老娘舅',
    ]],
    ['交通出行', [
      '滴滴', '高德打车', '哈啰', '曹操', 'T3出行', '地铁', '公交', '高铁', '12306', '铁路',
      '加油', '中石化', '中石油', '停车', '高速', 'ETC', '过路费', '洗车', '保养', '航空', '机票',
    ]],
    ['居住水电', ['房租', '物业', '水费', '电费', '燃气', '宽带', '话费', '中国移动', '中国联通', '中国电信', '房贷']],
    ['日常购物', [
      '淘宝', '天猫', '京东', '拼多多', '抖音商城', '得物', '山姆', '沃尔玛', '永辉', '超市',
      '便利店', '罗森', '全家', '7-11', '屈臣氏', '名创优品', '优衣库', '小米', 'Apple', '苹果',
    ]],
    ['休闲娱乐', ['电影', '猫眼', '淘票票', 'KTV', '网吧', '游戏', 'Steam', '腾讯视频', '爱奇艺', '网易云', 'QQ音乐', '旅游', '酒店', '携程', '门票']],
    ['医疗健康', ['医院', '药房', '药店', '诊所', '体检', '牙科', '美年', '大参林', '益丰']],
    ['人情往来', ['红包', '礼金', '份子钱', '转账给', '发红包', '送礼', '鲜花']],
    ['学习办公', ['书店', '课程', '打印', '文具', '云服务', '火山引擎', 'DeepSeek', '阿里云', '腾讯云', '服务器', '软件']],
  ];

  const MERCHANT_BRANDS = [
    '特来电充电', '特来电', '星星充电', '国网e充电', '云快充', '小桔充电', '蔚来充电', '小鹏充电', '理想超充', '特斯拉超充',
    '麦当劳', '肯德基', '汉堡王', '塔斯汀', '华莱士', '必胜客', '达美乐', '海底捞', '老娘舅',
    '马伍旺', '瑞幸咖啡', '瑞幸', '库迪咖啡', '星巴克', '霸王茶姬', '茶颜悦色', '喜茶', '奈雪的茶', '蜜雪冰城', '古茗', '茶百道', '沪上阿姨', '一点点', '爷爷不泡茶',
    '美团外卖', '饿了么', '盒马', '山姆会员店', '永辉超市', '大润发', '罗森', '全家', '7-11',
    '滴滴出行', '高德打车', '中石化', '中石油', '拼多多', '淘宝', '天猫', '京东', '抖音商城', '得物', '美团', '优衣库', '名创优品',
  ];

  const BANK_INSTITUTIONS = [
    '招商银行信用卡', '工商银行信用卡', '建设银行信用卡', '农业银行信用卡', '中国银行信用卡',
    '交通银行信用卡', '广发信用卡', '中信信用卡', '平安信用卡', '浦发信用卡', '兴业信用卡', '光大信用卡', '民生信用卡', '华夏信用卡', '邮储信用卡',
    '建行快贷', '招行闪电贷', '中银E贷', '工行融e借', '网商贷', '招联好期贷', '度小满', '有钱花', '安逸花', '360借条', '美团借钱', '放心借', '分期乐',
    '招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '广发银行', '中信银行', '平安银行', '浦发银行', '兴业银行', '光大银行', '民生银行', '华夏银行', '邮储银行',
    '支付宝花呗', '花呗', '借呗', '京东白条', '白条', '京东金条', '微粒贷', '美团月付', '抖音月付', '建行快贷消费贷', '消费贷',
  ];

  function pad2(n) { return String(n).padStart(2, '0'); }
  function todayISO(d = new Date()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function nowStr(d = new Date()) {
    return `${todayISO(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }
  function addDaysISO(isoDate, delta) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta);
    return todayISO(dt);
  }
  function diffDays(targetISO, baseISO = todayISO()) {
    const [ty, tm, td] = targetISO.split('-').map(Number);
    const [by, bm, bd] = baseISO.split('-').map(Number);
    return Math.round((new Date(ty, tm - 1, td) - new Date(by, bm - 1, bd)) / 86400000);
  }
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function defaultStore() {
    return {
      nextId: 100,
      settings: {
        owner_name: '',
        daily_budget: 150,
        monthly_budget: 4500,
        theme: 'light',
      },
      debts: [],
      transactions: [],
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(ACTIVE_STORAGE_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && Array.isArray(obj.transactions) && Array.isArray(obj.debts)) {
          if (obj.settings && obj.settings.theme === 'obsidian') obj.settings.theme = 'light';
          if (obj.settings && obj.settings.owner_name === '志华') obj.settings.owner_name = '';
          return obj;
        }
      }
    } catch (_) {}
    const s = defaultStore();
    if (ACTIVE_STORAGE_KEY === 'starledger_v1_store') {
      seedDemoInto(s);
    }
    saveStore(s, true);
    return s;
  }

  function saveStore(store, skipCloud = false) {
    localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(store));
    if (!skipCloud && global.StarCloud && typeof global.StarCloud.schedulePush === 'function') {
      global.StarCloud.schedulePush(store);
    }
  }

  function seedDemoInto(store) {
    const today = todayISO();
    const ts = (daysAgo, hhmm) => `${addDaysISO(today, -daysAgo)} ${hhmm}:00`;
    store.debts = [
      {
        id: 1, name: '招商银行信用卡', debt_type: 'credit_card', balance: 4280.50, monthly_payment: 2680.50, unbilled_amount: 1600.00,
        credit_limit: 30000, due_day: Number(addDaysISO(today, 2).split('-')[2]),
        next_due_date: addDaysISO(today, 2), remind_days_before: 1, note: '日常主刷卡', updated_at: nowStr(),
      },
      {
        id: 2, name: '支付宝花呗', debt_type: 'credit_card', balance: 1650.00, monthly_payment: 1120.00, unbilled_amount: 530.00,
        credit_limit: 12000, due_day: Number(addDaysISO(today, 6).split('-')[2]),
        next_due_date: addDaysISO(today, 6), remind_days_before: 1, note: '外卖与日常消费', updated_at: nowStr(),
      },
      {
        id: 3, name: '建行快贷消费贷', debt_type: 'consumer_loan', balance: 18500.00, monthly_payment: 1680.00, unbilled_amount: 0,
        credit_limit: 50000, due_day: Number(addDaysISO(today, 14).split('-')[2]),
        next_due_date: addDaysISO(today, 14), remind_days_before: 1, note: '每月等额本息', updated_at: nowStr(),
      },
    ];
    store.transactions = [
      {
        id: 10, kind: 'expense', amount: 30.00, original_amount: 50.00, refunded_amount: 20.00,
        category: '汽车充电', merchant: '特来电充电', note: '预充¥50，退回¥20自动抵扣',
        occurred_at: ts(0, '09:20'), source: 'shortcut', is_prepay: true, merged_refund_count: 1,
        refund_history: [{ amount: 20.0, merchant: '特来电充电', note: '结束充电余额原路退回', at: ts(0, '10:15') }],
      },
      {
        id: 11, kind: 'expense', amount: 26.50, original_amount: 26.50, refunded_amount: 0,
        category: '餐饮美食', merchant: '瑞幸咖啡', note: '生椰拿铁+牛角包',
        occurred_at: ts(0, '08:45'), source: 'shortcut', is_prepay: false, merged_refund_count: 0, refund_history: [],
      },
      {
        id: 12, kind: 'income', amount: 4800.00, original_amount: 4800.00, refunded_amount: 0,
        category: '工资佣金', merchant: '本月薪资', note: '月度工资到账',
        occurred_at: ts(1, '17:30'), source: 'shortcut', is_prepay: false, merged_refund_count: 0, refund_history: [],
      },
      {
        id: 13, kind: 'expense', amount: 68.00, original_amount: 68.00, refunded_amount: 0,
        category: '餐饮美食', merchant: '老娘舅午饭', note: '带看客户后吃午饭',
        occurred_at: ts(1, '12:35'), source: 'shortcut', is_prepay: false, merged_refund_count: 0, refund_history: [],
      },
      {
        id: 14, kind: 'expense', amount: 198.00, original_amount: 198.00, refunded_amount: 0,
        category: '日常购物', merchant: '山姆会员店', note: '零食水果日用品',
        occurred_at: ts(2, '19:10'), source: 'shortcut', is_prepay: false, merged_refund_count: 0, refund_history: [],
      },
      {
        id: 15, kind: 'debt_repay', amount: 1200.00, original_amount: 1200.00, refunded_amount: 0,
        category: '负债还款', merchant: '招商银行信用卡', note: '提前还了一笔账单',
        occurred_at: ts(3, '14:20'), source: 'manual', is_prepay: false, merged_refund_count: 0, refund_history: [],
      },
      {
        id: 16, kind: 'expense', amount: 42.00, original_amount: 42.00, refunded_amount: 0,
        category: '交通出行', merchant: '高速ETC', note: '高速过路费',
        occurred_at: ts(4, '16:05'), source: 'shortcut', is_prepay: false, merged_refund_count: 0, refund_history: [],
      },
      {
        id: 17, kind: 'expense', amount: 135.00, original_amount: 135.00, refunded_amount: 0,
        category: '休闲娱乐', merchant: '万达影城', note: '周末电影票+爆米花',
        occurred_at: ts(5, '20:00'), source: 'manual', is_prepay: false, merged_refund_count: 0, refund_history: [],
      },
    ];
    store.nextId = 100;
  }

  // ---- Spoken Chinese Number Normalizer (for Voice Bookkeeping) ----
  function cnNumToFloat(cn) {
    const map = { '零': 0, '〇': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
    const unit = { '十': 10, '百': 100, '千': 1000, '万': 10000 };
    let total = 0, section = 0, num = 0;
    for (const ch of cn) {
      if (ch in map) {
        num = map[ch];
      } else if (ch in unit) {
        const u = unit[ch];
        if (u === 10000) {
          section = (section + (num || 0)) * 10000;
          total += section;
          section = 0;
          num = 0;
        } else {
          if (num === 0 && u === 10 && section === 0) num = 1;
          section += num * u;
          num = 0;
        }
      }
    }
    return total + section + num;
  }

  function normalizeSpokenNumbers(text) {
    let t = (text || '').replace(/[,，]/g, '');
    // e.g. "二十六块五" / "26块5" / "九块九"
    t = t.replace(/([零〇一二两三四五六七八九十百千万]+|\d+)\s*[块元]\s*([一二三四五六七八九\d])(?!\d)/g, (_, a, b) => {
      const iv = /^\d+$/.test(a) ? Number(a) : cnNumToFloat(a);
      const dv = /^\d+$/.test(b) ? b : String(cnNumToFloat(b));
      return `${iv}.${dv}元`;
    });
    // e.g. "五十块" / "一千二百元" / "三十八"
    t = t.replace(/([零〇一二两三四五六七八九十百千万]{1,7})\s*([块元]?)/g, (full, a, suffix) => {
      if (!/[十百千万一二两三四五六七八九]/.test(a)) return full;
      if (a.length === 1 && !suffix) return full; // avoid converting standalone "一" in "一起/一下"
      const v = cnNumToFloat(a);
      return v > 0 ? `${v}${suffix ? '元' : ''}` : full;
    });
    return t;
  }

  function stripNonAmountNoise(text) {
    return (text || '')
      .replace(/20\d{2}\s*[年\-/.]\s*\d{1,2}\s*[月\-/.]\s*\d{1,2}\s*日?/g, ' ')
      .replace(/\d{1,2}\s*月\s*\d{1,2}\s*日/g, ' ')
      .replace(/\b\d{1,2}\s*[:：]\s*\d{2}(?:\s*[:：]\s*\d{2})?\b/g, ' ')
      .replace(/\b\d{8,}\b/g, ' ')
      .replace(/[（(]\s*(?:尾号)?\s*\d{4}\s*[）)]/g, ' ')
      .replace(/\d+\s*%/g, ' ');
  }

  // ---- Offline Smart Chinese Bill Parser ----
  function extractAmount(text) {
    const t = normalizeSpokenNumbers(stripNonAmountNoise(text));
    const numPat = '[¥￥\\-+]?\\s*(\\d{1,7}(?:\\.\\d{1,2})?)';

    // Tier 1: Explicit actual paid / actual refunded labels (highest priority, supports same-line or next-line)
    const tier1 = new RegExp(
      '(?:实际付款金额|实际付款|实际支付金额|实际支付|实付金额|实付款|实付|实扣金额|实扣|共支付|合计实付|最终实付|到账金额|实收金额|实退金额|实际退款|退款金额)[\\s：:]*' + numPat,
      'g'
    );
    let m;
    while ((m = tier1.exec(t)) !== null) {
      const val = parseFloat(m[1]);
      if (val >= 0.01 && val <= 5000000) return round2(val);
    }

    // Tier 2: Payment / bill / prepay labels (excluding discount/original-price lines)
    const discountLineRe = /(?:优惠|立减|满减|折扣|抵扣|红包|代金券|原价|积分|省了|已省)/;
    const cleanLines = t.split(/[\r\n]+/).filter((line) => !discountLineRe.test(line));
    const cleanText = cleanLines.join('\n');

    const tier2 = new RegExp(
      '(?:支付金额|付款金额|本期应还|下期应还|应还金额|应还|待还金额|待还|账单金额|预充金额|预充|充值金额|充值|总计|合计)[\\s：:]*' + numPat,
      'g'
    );
    while ((m = tier2.exec(cleanText)) !== null) {
      const val = parseFloat(m[1]);
      if (val >= 0.01 && val <= 5000000) return round2(val);
    }

    // Tier 3: Currency-prefixed or signed decimal amounts on non-discount lines
    const fallbackPatterns = [
      /[¥￥]\s*[\-+]?\s*(\d{1,7}(?:\.\d{1,2})?)/g,
      /(?:^|\s)[\-+]\s*(\d{1,7}\.\d{2})\b/g,
      /(\d{1,7}(?:\.\d{1,2})?)\s*元/g,
      /(?<![:\d.])(\d{1,6}\.\d{2})(?![:\d.])/g,
      /(?<![:\d.])(\d{1,6})(?![:\d.])/g,
    ];
    for (let i = 0; i < fallbackPatterns.length; i++) {
      const re = fallbackPatterns[i];
      while ((m = re.exec(cleanText)) !== null) {
        const val = parseFloat(m[1]);
        if (val >= 0.01 && val <= 5000000) {
          if (i === fallbackPatterns.length - 1 && val >= 2020 && val <= 2035) continue;
          return round2(val);
        }
      }
    }
    return 0;
  }

  function extractDueDate(text) {
    const t = text || '';
    const now = new Date();
    let m = t.match(/(?:最后还款日|还款日|还款日期|到期日|截止)[^\d]{0,12}(20\d{2})[年\-/.](\d{1,2})[月\-/.](\d{1,2})/);
    if (m) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return { due_date: `${y}-${pad2(mo)}-${pad2(d)}`, due_day: d };
      }
    }
    m = t.match(/(?:最后还款日|还款日|还款日期|到期日|截止)[^\d]{0,12}(\d{1,2})[月\-/.](\d{1,2})日?/);
    if (m) {
      const mo = Number(m[1]), d = Number(m[2]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        let y = now.getFullYear();
        let iso = `${y}-${pad2(mo)}-${pad2(d)}`;
        if (diffDays(iso) < -3) iso = `${y + 1}-${pad2(mo)}-${pad2(d)}`;
        return { due_date: iso, due_day: d };
      }
    }
    m = t.match(/(?:每月|每期)[^\d]{0,6}(\d{1,2})[日号]/);
    if (m) {
      const d = Math.max(1, Math.min(28, Number(m[1])));
      let y = now.getFullYear(), mo = now.getMonth() + 1;
      let iso = `${y}-${pad2(mo)}-${pad2(d)}`;
      if (diffDays(iso) < 0) {
        mo += 1;
        if (mo > 12) { mo = 1; y += 1; }
        iso = `${y}-${pad2(mo)}-${pad2(d)}`;
      }
      return { due_date: iso, due_day: d };
    }
    return { due_date: null, due_day: null };
  }

  function extractCandidateAmounts(text) {
    const t = normalizeSpokenNumbers(stripNonAmountNoise(text));
    const seen = new Set();
    const out = [];
    const pushVal = (v, label = '') => {
      const r = round2(v);
      if (r < 0.01 || r > 5000000) return;
      const key = r.toFixed(2);
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ amount: r, label });
      }
    };
    const numPat = '[¥￥\\-+]?\\s*(\\d{1,7}(?:\\.\\d{1,2})?)';
    const groups = [
      { label: '实付', re: new RegExp('(?:实际付款金额|实际付款|实际支付金额|实际支付|实付金额|实付款|实付|实扣金额|实扣|共支付|合计实付|最终实付|到账金额|实收金额|实退金额|实际退款|退款金额)[\\s：:]*' + numPat, 'g') },
      { label: '账单', re: new RegExp('(?:支付金额|付款金额|本期应还|下期应还|应还金额|应还|待还金额|待还|账单金额|预充金额|预充|充值金额|充值|总计|合计)[\\s：:]*' + numPat, 'g') },
      { label: '', re: /[¥￥]\s*[\-+]?\s*(\d{1,7}(?:\.\d{1,2})?)/g },
      { label: '', re: /(?:^|\s)[\-+]\s*(\d{1,7}\.\d{2})\b/gm },
      { label: '', re: /(?<![:\d.])(\d{1,6}\.\d{2})(?![:\d.])/g },
    ];
    for (const g of groups) {
      let m;
      while ((m = g.re.exec(t)) !== null) {
        const val = parseFloat(m[1]);
        if (val >= 2020 && val <= 2035 && Number.isInteger(val)) continue;
        pushVal(val, g.label);
        if (out.length >= 4) return out;
      }
    }
    return out;
  }

  function extractTxDate(text) {
    const t = (text || '').replace(/：/g, ':');
    const now = new Date();
    const fmtHM = (hm) => {
      if (!hm) return '12:00:00';
      const parts = hm.split(':').map((x) => pad2(Number(x)));
      return parts.length === 2 ? `${parts[0]}:${parts[1]}:00` : `${parts[0]}:${parts[1]}:${parts[2]}`;
    };

    // 1. Highest priority: explicit payment/transaction time label (NEVER '退款时间'!)
    let m = t.match(/(?:支付时间|付款时间|交易时间|下单时间|创建时间|消费时间)[\s:]*?(20\d{2})\s*[年\-/.]\s*(\d{1,2})\s*[月\-/.]\s*(\d{1,2})\s*日?[\s]*(\d{1,2}:\d{2}(?::\d{2})?)?/);
    if (m) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${pad2(mo)}-${pad2(d)} ${fmtHM(m[4])}`;
      }
    }

    // 2. Explicit payment time label with short MM月DD日 or MM-DD
    m = t.match(/(?:支付时间|付款时间|交易时间|下单时间|创建时间|消费时间)[\s:]*?(\d{1,2})\s*[月\-/.]\s*(\d{1,2})\s*日?[\s]*(\d{1,2}:\d{2}(?::\d{2})?)?/);
    if (m) {
      const mo = Number(m[1]), d = Number(m[2]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        let y = now.getFullYear();
        if (diffDays(`${y}-${pad2(mo)}-${pad2(d)}`) > 5) y -= 1;
        return `${y}-${pad2(mo)}-${pad2(d)} ${fmtHM(m[3])}`;
      }
    }

    // 3. Collect ALL full YYYY-MM-DD / YYYY年MM月DD日 dates (handles 2-column OCR where label & value are separated);
    //    when multiple dates exist (e.g. refund date vs payment date), pick the EARLIEST valid date (payment date <= refund date).
    const fullDates = [];
    const fullRe = /(20\d{2})\s*[年\-/.]\s*(\d{1,2})\s*[月\-/.]\s*(\d{1,2})\s*日?[\s]*(\d{1,2}:\d{2}(?::\d{2})?)?/g;
    while ((m = fullRe.exec(t)) !== null) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        fullDates.push(`${y}-${pad2(mo)}-${pad2(d)} ${fmtHM(m[4])}`);
      }
    }
    if (fullDates.length > 0) {
      fullDates.sort();
      return fullDates[0];
    }

    // 4. Short MM月DD日 (with or without time) or MM-DD HH:MM
    m = t.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日[\s]*(\d{1,2}:\d{2}(?::\d{2})?)?/)
      || t.match(/(?:^|\s)(\d{1,2})[\-/.](\d{1,2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/);
    if (m) {
      const mo = Number(m[1]), d = Number(m[2]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        let y = now.getFullYear();
        if (diffDays(`${y}-${pad2(mo)}-${pad2(d)}`) > 5) y -= 1;
        return `${y}-${pad2(mo)}-${pad2(d)} ${fmtHM(m[3])}`;
      }
    }

    // 5. Relative Chinese dates: 昨天 / 前天
    if (t.includes('前天')) {
      const hm = (t.match(/前天[\s]*(\d{1,2}:\d{2})/) || [])[1];
      return `${addDaysISO(todayISO(), -2)} ${fmtHM(hm)}`;
    }
    if (t.includes('昨天')) {
      const hm = (t.match(/昨天[\s]*(\d{1,2}:\d{2})/) || [])[1];
      return `${addDaysISO(todayISO(), -1)} ${fmtHM(hm)}`;
    }
    return null;
  }

  function extractMerchant(text, preferBank = false) {
    const t = text || '';
    if (preferBank) {
      for (const name of BANK_INSTITUTIONS) {
        if (t.includes(name)) return name;
      }
    }
    // Always prioritize real consumer merchants (e.g. 麦当劳 / 马伍旺 / 拼多多) over payment-method banks!
    for (const name of MERCHANT_BRANDS) {
      if (t.includes(name)) return name;
    }
    const bankNoiseRe = /(?:银行|信用卡|储蓄卡|借记卡|花呗|白条|零钱|余额宝|微信支付|支付宝)/;
    const m = t.match(/(?:商户全称|收款方全称|商户名称|对方账户|收款方|商户|交易对象|商品说明|商品|门店|商家|店铺)[：:\s]*([^\n\r,，。]{2,20})/);
    if (m) {
      const cleaned = m[1].trim().replace(/^(?:付款给|向)\s*/, '');
      if (cleaned.length >= 2 && !/^(?:支付成功|付款成功|账单详情|交易成功)$/.test(cleaned) && (preferBank || !bankNoiseRe.test(cleaned))) {
        return cleaned;
      }
    }
    const skip = new Set([
      '支付成功', '付款成功', '账单详情', '全部账单', '交易成功', '退款成功', '完成', '已全额退款',
      '当前状态', '支付方式', '付款方式', '支付时间', '交易时间', '交易单号', '商户单号', '常见问题',
      '对此订单有疑问', '查看往来记录', '账单服务', '账单分类', '标签和备注', '账单管理', '商品说明',
      '收款方备注', '联系商家', '开发票', '删除', '中国移动', '中国联通', '中国电信',
    ]);
    for (const line of t.split(/[\r\n]+/)) {
      const s = line.replace(/[¥￥\d.,:：\-+\s%<>›»·•()（）]+/g, '').trim();
      if (
        s.length >= 2 && s.length <= 16 &&
        !skip.has(s) &&
        !/^(?:订单|实付|实际付款|优惠|立减|满减|零钱|银行卡|信用卡|已退款|退还)/.test(s) &&
        (preferBank || !bankNoiseRe.test(s))
      ) {
        return s;
      }
    }
    return '日常消费';
  }

  function classifyExpense(text, merchant) {
    const combined = `${merchant} ${text}`;
    for (const [cat, words] of CATEGORY_RULES) {
      if (words.some((w) => combined.includes(w))) return cat;
    }
    return '其他支出';
  }

  function extractPaymentMethod(text) {
    const t = (text || '').replace(/：/g, ':');
    // 1. Explicit 支付方式 / 付款方式 line
    const m = t.match(/(?:支付方式|付款方式|扣款方式)[\s:]*([^\n\r,，。]{2,22})/);
    const probe = m ? m[1].trim() : t;
    const banks = ['招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '广发银行', '广发', '中信银行', '中信', '平安银行', '平安', '浦发银行', '浦发', '兴业银行', '兴业', '光大银行', '光大', '民生银行', '民生', '华夏银行', '华夏', '邮储银行', '南京银行', '江苏银行'];
    if (/花呗/.test(probe)) return '花呗';
    if (/白条/.test(probe)) return '京东白条';
    if (/美团月付/.test(probe)) return '美团月付';
    if (/抖音月付/.test(probe)) return '抖音月付';
    for (const b of banks) {
      if (probe.includes(b)) {
        const shortB = b.endsWith('银行') ? b : `${b}银行`;
        if (/储蓄卡|借记卡/.test(probe)) return `${shortB}储蓄卡`;
        if (/信用卡|贷记卡/.test(probe) || m) return `${shortB}信用卡`;
      }
    }
    if (/信用卡/.test(probe)) return '信用卡';
    if (/零钱通/.test(probe)) return '零钱通';
    if (/零钱/.test(probe)) return '零钱';
    if (/余额宝/.test(probe)) return '余额宝';
    if (/微信余额|支付宝余额|账户余额/.test(probe)) return '零钱';
    return '';
  }

  function parseOcrText(text, source = 'screenshot') {
    const t = (text || '').trim();
    const amount = extractAmount(t);
    const candidates = extractCandidateAmounts(t);
    const occurred_at = extractTxDate(t);
    const payment_method = extractPaymentMethod(t);
    const merchant = extractMerchant(t, false);
    const { due_date, due_day } = extractDueDate(t);

    if (REFUND_HINTS.some((k) => t.includes(k))) {
      const normT = normalizeSpokenNumbers(stripNonAmountNoise(t));
      const numPat = '[¥￥\\-+]?\\s*(\\d{1,7}(?:\\.\\d{1,2})?)';
      const mRef = normT.match(new RegExp('(?:退还支付卡|退还至|已退款|退款金额|已退回|退回金额|实际退款|退还金额|退还|退款|退回|退费)[^\\d]{0,14}' + numPat));
      const mOrig = normT.match(new RegExp('(?:付款金额|支付金额|原支付金额|订单金额|商品金额|交易金额|消费金额|预充金额|充值金额|总金额|原价)[^\\d]{0,10}' + numPat))
        || normT.match(/(?:^|\s)[¥￥]?\-\s*(\d{1,7}(?:\.\d{1,2})?)/m);
      const refVal = mRef ? round2(parseFloat(mRef[1])) : 0;
      let origVal = mOrig ? round2(parseFloat(mOrig[1])) : 0;
      // Fallback: if two distinct amounts appear on a bill-detail screenshot with refund/退还支付卡, the larger is original payment and smaller is refund
      if (refVal > 0 && origVal <= refVal && candidates.length >= 2) {
        const larger = candidates.map((c) => c.amount).find((v) => v > refVal + 0.009);
        if (larger) origVal = larger;
      }
      const isCharge = CHARGE_HINTS.some((k) => t.includes(k));
      if (refVal > 0 && origVal > refVal + 0.009) {
        const netAmt = round2(origVal - refVal);
        const cat = isCharge ? '汽车充电' : classifyExpense(t, merchant);
        return {
          kind: 'net_expense',
          amount: netAmt,
          original_amount: origVal,
          refunded_amount: refVal,
          candidates: [{ amount: netAmt, label: '实付净额' }, { amount: origVal, label: '原付' }, { amount: refVal, label: '退款' }],
          occurred_at,
          payment_method,
          category: cat,
          merchant: merchant !== '日常消费' ? merchant : (isCharge ? '汽车充电' : '消费'),
          is_prepay: isCharge,
          debt_name: null, due_date: null, due_day: null,
          note: `原付¥${origVal.toFixed(2)}，退回¥${refVal.toFixed(2)}，实付¥${netAmt.toFixed(2)}`,
        };
      }
      return {
        kind: 'refund', amount: refVal || amount, candidates, occurred_at, payment_method,
        category: isCharge ? '汽车充电' : '退款返现',
        merchant: merchant !== '日常消费' ? merchant : (isCharge ? '充电退款' : '消费退款'),
        is_prepay: false, debt_name: null, due_date: null, due_day: null, note: t.slice(0, 80),
      };
    }

    if (REPAY_ACTION_HINTS.some((k) => t.includes(k))) {
      return {
        kind: 'debt_repay', amount, candidates, occurred_at, category: '负债还款', merchant,
        is_prepay: false, debt_name: merchant, due_date, due_day, note: t.slice(0, 80),
      };
    }

    const isPaymentReceipt = ['实际付款', '实付金额', '实付款', '支付成功', '付款成功', '交易成功', '支付方式', '付款方式', '商品说明', '收款方'].some((k) => t.includes(k));
    const hasDebt = DEBT_BILL_HINTS.some((k) => t.includes(k));
    const hasBill = ['应还', '待还', '欠款', '最后还款', '还款日', '未出账', '月供'].some((k) => t.includes(k));
    if (!isPaymentReceipt && hasDebt && (hasBill || due_date)) {
      const debtType = ['借呗', '消费贷', '微粒贷', '金条', '分期', '月供'].some((k) => t.includes(k)) ? 'consumer_loan' : 'credit_card';
      const debtName = merchant !== '日常消费' ? merchant : (debtType === 'consumer_loan' ? '消费贷' : '信用卡');
      const mPay = t.replace(/[,，]/g, '').match(/(?:月供|每月应还|每月还款|本期应还|下期应还|每期应还)[：:\s]*[¥￥]?\s*(\d{1,7}(?:\.\d{1,2})?)/);
      const mTot = t.replace(/[,，]/g, '').match(/(?:总欠款|剩余欠款|剩余本金|总待还|全部待还)[：:\s]*[¥￥]?\s*(\d{1,7}(?:\.\d{1,2})?)/);
      const monthlyPayment = mPay ? round2(parseFloat(mPay[1])) : 0;
      const totalBalance = mTot ? round2(parseFloat(mTot[1])) : amount;
      return {
        kind: 'debt_bill', amount: totalBalance, candidates, occurred_at, monthly_payment: monthlyPayment, category: '负债账单', merchant: debtName,
        is_prepay: false, debt_name: debtName, debt_type: debtType, due_date, due_day, note: t.slice(0, 80),
      };
    }

    // Strict income rule:
    // - For screenshots / shortcuts: ONLY explicit '+' before amount counts as income (never '收款方' or '优惠红包'!)
    // - For voice: '+' OR explicit spoken income words without expense words
    const hasExplicitPlus = /(?:^|[\s：:])\+\s*[¥￥]?\s*\d/.test(t);
    const hasExpenseCue = EXPENSE_OVERRIDE_HINTS.some((k) => t.includes(k));
    const isIncome = hasExplicitPlus || (source === 'voice' && !hasExpenseCue && VOICE_INCOME_HINTS.some((k) => t.includes(k)));
    if (isIncome) {
      const cat = ['工资', '佣金', '提成', '奖金', '薪资'].some((k) => t.includes(k))
        ? '工资佣金'
        : (['收益', '利息', '分红', '基金'].some((k) => t.includes(k)) ? '理财收益' : '转账收款');
      return {
        kind: 'income', amount, candidates, occurred_at, category: cat,
        merchant: merchant !== '日常消费' ? merchant : cat,
        is_prepay: false, debt_name: null, due_date: null, due_day: null, note: t.slice(0, 80),
      };
    }

    const cat = classifyExpense(t, merchant);
    const finalMerchant = (merchant === '日常消费' && cat !== '其他支出') ? cat : merchant;
    const isPrepay = cat === '汽车充电' || ['预充', '预付', '押金', '预授权', '充值'].some((k) => t.includes(k));
    return {
      kind: 'expense', amount, candidates, occurred_at, payment_method, category: cat, merchant: finalMerchant,
      is_prepay: isPrepay, debt_name: null, due_date: null, due_day: null, note: t.slice(0, 80),
    };
  }

  function normTokens(s) {
    let x = (s || '').toLowerCase().replace(/[\s()（）\-_·.,，。]+/g, '');
    for (const w of ['充值', '预充', '退款', '退费', '有限公司', '科技', '平台', '充电站', '充电桩', '充电', '账单']) {
      x = x.split(w).join('');
    }
    const set = new Set();
    if (x.length >= 2) {
      set.add(x);
      for (let i = 0; i < x.length - 1; i++) set.add(x.slice(i, i + 2));
    }
    return set;
  }

  function findMergeableExpense(store, refundAmount, merchant, category, note, refundTimeStr = null) {
    const refMs = refundTimeStr ? new Date(refundTimeStr.replace(' ', 'T')).getTime() : Date.now();
    const baseMs = Number.isNaN(refMs) ? Date.now() : refMs;
    const refTokens = normTokens(`${merchant} ${note}`);
    const isCharge = category === '汽车充电' || CHARGE_HINTS.some((k) => `${merchant}${note}`.includes(k));

    let best = null, bestScore = 0;
    for (const tx of store.transactions) {
      if (tx.kind !== 'expense') continue;
      if (tx.amount < refundAmount - 0.001) continue;
      const tMs = new Date((tx.occurred_at || '').replace(' ', 'T')).getTime();
      if (tMs) {
        // Strict time order: a refund CANNOT merge into an expense that happened AFTER the refund, or >72h earlier!
        const deltaMs = baseMs - tMs;
        if (deltaMs < -3600 * 1000 || deltaMs > 72 * 3600 * 1000) continue;
      }

      // Strict category isolation: non-charging refunds (e.g. 马伍旺) MUST NEVER merge into 汽车充电!
      if (!isCharge && tx.category === '汽车充电') continue;
      if (isCharge && tx.category !== '汽车充电' && !tx.is_prepay) continue;

      let score = 0;
      const rowTokens = normTokens(`${tx.merchant} ${tx.note}`);
      let overlap = 0;
      for (const tok of refTokens) if (rowTokens.has(tok)) overlap++;
      if (overlap > 0) score += 50 + Math.min(30, overlap * 10);
      if (tx.merchant && merchant && (tx.merchant.includes(merchant) || merchant.includes(tx.merchant))) score += 50;
      if (isCharge && (tx.category === '汽车充电' || tx.is_prepay)) score += 45;
      // Non-charging refunds MUST have explicit merchant overlap to merge
      if (!isCharge && score < 50) continue;
      if (score > bestScore) { bestScore = score; best = tx; }
    }
    return bestScore >= 45 ? best : null;
  }

  function computeDebtDecorated(d) {
    const due = d.next_due_date || null;
    let days_left = null, reminder_at = null;
    if (due) {
      days_left = diffDays(due);
      const remDay = addDaysISO(due, -(d.remind_days_before ?? 1));
      reminder_at = `${remDay} 09:30`;
    }
    const mp = round2(d.monthly_payment || 0);
    const unbilled = round2(d.unbilled_amount || 0);
    const isCard = d.debt_type === 'credit_card';
    const bal = (isCard && (mp > 0 || unbilled > 0)) ? round2(mp + unbilled) : round2(d.balance || 0);
    const due_amount = isCard
      ? (mp > 0 ? mp : bal)
      : (mp > 0 ? round2(Math.min(mp, bal > 0 ? bal : mp)) : bal);
    const remaining_periods = (!isCard && mp > 0 && bal > 0) ? Math.ceil(bal / mp) : null;
    return { ...d, balance: bal, monthly_payment: mp, unbilled_amount: unbilled, due_amount, remaining_periods, days_left, reminder_at };
  }

  function addOneMonthISO(isoDate, preferredDay = null) {
    const [y, m, d] = isoDate.split('-').map(Number);
    let ny = y, nm = m + 1;
    if (nm > 12) { nm = 1; ny += 1; }
    const lastDay = new Date(ny, nm, 0).getDate();
    const nd = Math.min(preferredDay || d, lastDay);
    return `${ny}-${pad2(nm)}-${pad2(nd)}`;
  }

  function upsertDebt(store, data) {
    const name = (data.name || '信用卡').trim();
    let existing = (data.id ? store.debts.find((d) => d.id === Number(data.id)) : null) ||
      store.debts.find((d) => d.name === name) ||
      store.debts.find((d) => d.name.includes(name) || name.includes(d.name));
    if (existing) {
      if (data.id && name) existing.name = name;
      if (data.debt_type) existing.debt_type = data.debt_type;
      if (data.monthly_payment !== undefined && data.monthly_payment !== null && !Number.isNaN(data.monthly_payment)) {
        existing.monthly_payment = round2(Math.max(0, data.monthly_payment));
      }
      if (data.unbilled_amount !== undefined && data.unbilled_amount !== null && !Number.isNaN(data.unbilled_amount)) {
        existing.unbilled_amount = round2(Math.max(0, data.unbilled_amount));
      }
      if (existing.debt_type === 'credit_card' && ((existing.monthly_payment || 0) > 0 || (existing.unbilled_amount || 0) > 0)) {
        existing.balance = round2((existing.monthly_payment || 0) + (existing.unbilled_amount || 0));
      } else if (data.balance !== undefined && data.balance !== null && !Number.isNaN(data.balance)) {
        existing.balance = round2(data.balance);
      }
      if (data.credit_limit !== undefined && data.credit_limit !== null && !Number.isNaN(data.credit_limit) && data.credit_limit >= 0) {
        if (data.id || data.credit_limit > 0) existing.credit_limit = round2(data.credit_limit);
      }
      if (data.next_due_date !== undefined) {
        if (data.id || data.next_due_date) existing.next_due_date = data.next_due_date || null;
      }
      if (data.due_day) existing.due_day = data.due_day;
      if (data.remind_days_before !== undefined) existing.remind_days_before = Number(data.remind_days_before);
      if (data.note !== undefined && (data.id || data.note)) existing.note = data.note;
      existing.updated_at = nowStr();
      return computeDebtDecorated(existing);
    }
    const dtype = data.debt_type || 'credit_card';
    const mp = round2(Math.max(0, data.monthly_payment || 0));
    const unbilled = round2(Math.max(0, data.unbilled_amount || 0));
    const bal = (dtype === 'credit_card' && (mp > 0 || unbilled > 0)) ? round2(mp + unbilled) : round2(data.balance || 0);
    const item = {
      id: store.nextId++,
      name,
      debt_type: dtype,
      balance: bal,
      monthly_payment: mp,
      unbilled_amount: unbilled,
      credit_limit: round2(data.credit_limit || 0),
      due_day: data.due_day || null,
      next_due_date: data.next_due_date || null,
      remind_days_before: data.remind_days_before ?? 1,
      note: data.note || '',
      updated_at: nowStr(),
    };
    store.debts.push(item);
    return computeDebtDecorated(item);
  }

  function mergeRefundIntoTx(store, txId, refundAmount, merchant = '', note = '') {
    const tx = store.transactions.find((t) => t.id === Number(txId) && t.kind === 'expense');
    if (!tx) return null;
    const amt = round2(refundAmount);
    if (amt <= 0) return null;
    tx.refunded_amount = round2((tx.refunded_amount || 0) + amt);
    tx.amount = round2(Math.max(0, tx.original_amount - tx.refunded_amount));
    tx.refund_history = tx.refund_history || [];
    tx.refund_history.push({ amount: amt, merchant: merchant || tx.merchant, note: note || '退款自动抵扣', at: nowStr() });
    tx.merged_refund_count = tx.refund_history.length;
    return tx;
  }

  function unmergeRefundFromTx(store, txId) {
    const tx = store.transactions.find((t) => t.id === Number(txId) && t.kind === 'expense');
    if (!tx || !tx.refund_history || !tx.refund_history.length) return tx;
    const hist = [...tx.refund_history];
    tx.amount = tx.original_amount;
    tx.refunded_amount = 0;
    tx.merged_refund_count = 0;
    tx.refund_history = [];
    for (const h of hist) {
      if (h.amount > 0) {
        store.transactions.unshift({
          id: store.nextId++,
          kind: 'income', amount: round2(h.amount), original_amount: round2(h.amount), refunded_amount: 0,
          category: '退款返现', merchant: h.merchant || tx.merchant, note: `拆出退款：${h.note || ''}`,
          occurred_at: h.at || nowStr(), source: 'unmerged', is_prepay: false, merged_refund_count: 0, refund_history: [],
        });
      }
    }
    return tx;
  }

  function ingestText(text, source = 'shortcut') {
    const store = loadStore();
    const parsed = parseOcrText(text, source);
    const { kind, amount, category, merchant, note } = parsed;
    const txTime = parsed.occurred_at || nowStr();

    if (kind === 'net_expense' && amount > 0) {
      const orig = round2(parsed.original_amount || amount);
      const ref = round2(parsed.refunded_amount || 0);
      const tx = {
        id: store.nextId++, kind: 'expense', amount, original_amount: orig, refunded_amount: ref,
        category, merchant, note, occurred_at: txTime, source, payment_method: parsed.payment_method || '',
        is_prepay: Boolean(parsed.is_prepay), merged_refund_count: ref > 0 ? 1 : 0,
        refund_history: ref > 0 ? [{ amount: ref, merchant, note: '账单内含退款自动净额结算', at: txTime }] : [],
      };
      store.transactions.unshift(tx);
      saveStore(store);
      return {
        ok: true, action: 'refund_merged',
        title: `⚡ 已按净额入账 · ${tx.merchant}`,
        summary: `原付 ¥${orig.toFixed(2)} − 退款 ¥${ref.toFixed(2)} = 实付 ¥${amount.toFixed(2)}`,
        has_reminder: false, transaction: tx, parsed,
      };
    }

    if (kind === 'refund' && amount > 0) {
      const target = findMergeableExpense(store, amount, merchant, category, note, txTime);
      if (target) {
        const tx = mergeRefundIntoTx(store, target.id, amount, merchant, note);
        saveStore(store);
        return {
          ok: true, action: 'refund_merged',
          title: `⚡ 已自动合并退款 · ${tx.merchant}`,
          summary: `原预付 ¥${tx.original_amount.toFixed(2)} − 退款 ¥${tx.refunded_amount.toFixed(2)} = 实付 ¥${tx.amount.toFixed(2)}`,
          has_reminder: false, transaction: tx, parsed,
        };
      }
      const tx = {
        id: store.nextId++, kind: 'income', amount, original_amount: amount, refunded_amount: 0,
        category: '退款返现', merchant, note, occurred_at: txTime, source,
        is_prepay: false, merged_refund_count: 0, refund_history: [],
      };
      store.transactions.unshift(tx);
      saveStore(store);
      return {
        ok: true, action: 'income_logged',
        title: `退款收入 +¥${amount.toFixed(2)}`,
        summary: `${merchant}（72小时内未找到对应预付，已记为退款收入）`,
        has_reminder: false, transaction: tx, parsed,
      };
    }

    if (kind === 'debt_bill') {
      const debt = upsertDebt(store, {
        name: parsed.debt_name || merchant,
        balance: amount > 0 ? amount : undefined,
        monthly_payment: parsed.monthly_payment > 0 ? parsed.monthly_payment : undefined,
        debt_type: parsed.debt_type || 'credit_card',
        due_day: parsed.due_day,
        next_due_date: parsed.due_date,
        remind_days_before: 1,
        note,
      });
      saveStore(store);
      const hasRem = Boolean(debt.reminder_at && debt.balance > 0);
      const dueTxt = debt.monthly_payment > 0
        ? `下期应还 ¥${debt.due_amount.toFixed(2)}（剩余总欠款 ¥${debt.balance.toFixed(2)}）`
        : `实时欠款 ¥${debt.balance.toFixed(2)}`;
      return {
        ok: true, action: 'debt_updated',
        title: `💳 负债已更新 · ${debt.name}`,
        summary: `${dueTxt}${hasRem ? ` · 还款日 ${debt.next_due_date}（前一天 ${debt.reminder_at} 提醒）` : ''}`,
        has_reminder: hasRem,
        reminder_title: hasRem ? `明天还款：${debt.name} ¥${debt.due_amount.toFixed(2)}` : '',
        reminder_date: debt.reminder_at || '',
        debt, parsed,
      };
    }

    if (kind === 'debt_repay' && amount > 0) {
      const debtName = parsed.debt_name || merchant;
      const existing = store.debts.find((d) => d.name === debtName || d.name.includes(debtName) || debtName.includes(d.name));
      let balTxt = '';
      if (existing) {
        existing.balance = round2(Math.max(0, existing.balance - amount));
        existing.updated_at = nowStr();
        balTxt = `，剩余欠款 ¥${existing.balance.toFixed(2)}`;
      }
      const tx = {
        id: store.nextId++, kind: 'debt_repay', amount, original_amount: amount, refunded_amount: 0,
        category: '负债还款', merchant: debtName, note, occurred_at: txTime, source,
        is_prepay: false, merged_refund_count: 0, refund_history: [],
      };
      store.transactions.unshift(tx);
      saveStore(store);
      return {
        ok: true, action: 'debt_repaid',
        title: `🎉 已还 ${debtName} ¥${amount.toFixed(2)}`,
        summary: `实时负债已扣减${balTxt}`,
        has_reminder: false, transaction: tx, parsed,
      };
    }

    if (amount <= 0) {
      return {
        ok: false, action: 'parse_failed',
        title: '未识别到有效金额',
        summary: '文字里没有找到清晰的人民币金额，请手动补录一下。',
        has_reminder: false, parsed,
      };
    }

    const txKind = kind === 'income' ? 'income' : 'expense';
    const isPrepay = txKind === 'expense' && Boolean(parsed.is_prepay);
    const tx = {
      id: store.nextId++, kind: txKind, amount, original_amount: amount, refunded_amount: 0,
      category, merchant, note, occurred_at: txTime, source, payment_method: parsed.payment_method || '',
      is_prepay: isPrepay, merged_refund_count: 0, refund_history: [],
    };
    store.transactions.unshift(tx);
    saveStore(store);
    return {
      ok: true, action: `${txKind}_logged`,
      title: `${category} ${txKind === 'income' ? '+' : '-'}¥${amount.toFixed(2)}`,
      summary: `${merchant}${isPrepay ? '（已标记预付，后续退款将自动合体抵扣）' : ''}`,
      has_reminder: false, transaction: tx, parsed,
    };
  }

  function calcStreak(txs) {
    const days = new Set(txs.map((t) => (t.occurred_at || '').slice(0, 10)).filter(Boolean));
    if (!days.size) return 0;
    let cur = todayISO();
    if (!days.has(cur)) {
      cur = addDaysISO(cur, -1);
      if (!days.has(cur)) return 0;
    }
    let streak = 0;
    while (days.has(cur)) {
      streak++;
      cur = addDaysISO(cur, -1);
    }
    return streak;
  }

  function getDashboard() {
    const store = loadStore();
    const today = todayISO();
    const monthPrefix = today.slice(0, 7);
    const txs = [...store.transactions].sort((a, b) => (b.occurred_at || '').localeCompare(a.occurred_at || ''));
    const debts = store.debts.map(computeDebtDecorated).sort((a, b) => b.balance - a.balance);

    const todayExp = round2(txs.filter((t) => t.kind === 'expense' && t.occurred_at.startsWith(today)).reduce((a, b) => a + b.amount, 0));
    const monthExp = round2(txs.filter((t) => t.kind === 'expense' && t.occurred_at.startsWith(monthPrefix)).reduce((a, b) => a + b.amount, 0));
    const monthInc = round2(txs.filter((t) => t.kind === 'income' && t.occurred_at.startsWith(monthPrefix)).reduce((a, b) => a + b.amount, 0));
    const monthRepay = round2(txs.filter((t) => t.kind === 'debt_repay' && t.occurred_at.startsWith(monthPrefix)).reduce((a, b) => a + b.amount, 0));
    const totalRefundSaved = round2(txs.filter((t) => t.kind === 'expense').reduce((a, b) => a + (b.refunded_amount || 0), 0));
    const mergedCount = txs.filter((t) => (t.merged_refund_count || 0) > 0).length;
    const totalDebt = round2(debts.reduce((a, b) => a + b.balance, 0));
    const totalLimit = round2(debts.reduce((a, b) => a + (b.credit_limit || 0), 0));
    const totalDueMonthly = round2(debts.filter((d) => d.balance > 0).reduce((a, b) => a + (b.due_amount || 0), 0));

    const catMap = {};
    for (const t of txs) {
      if (t.kind === 'expense' && t.occurred_at.startsWith(monthPrefix)) {
        catMap[t.category] = round2((catMap[t.category] || 0) + t.amount);
      }
    }
    const categories = Object.entries(catMap)
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount]) => ({
        category, amount, ratio: monthExp > 0 ? Math.round((amount / monthExp) * 1000) / 10 : 0,
      }));

    const trend = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDaysISO(today, -i);
      const expense = round2(txs.filter((t) => t.kind === 'expense' && t.occurred_at.startsWith(d)).reduce((a, b) => a + b.amount, 0));
      const income = round2(txs.filter((t) => t.kind === 'income' && t.occurred_at.startsWith(d)).reduce((a, b) => a + b.amount, 0));
      trend.push({ date: d, label: d.slice(5), expense, income });
    }

    const upcoming = debts.filter((d) => d.balance > 0 && d.days_left !== null).sort((a, b) => a.days_left - b.days_left);
    const streak = calcStreak(txs);
    const dailyBudget = Number(store.settings.daily_budget || 150);
    const monthlyBudget = Number(store.settings.monthly_budget || 4500);
    const xp = txs.length * 15 + streak * 35 + mergedCount * 40 + (monthRepay > 0 ? 50 : 0);
    const level = Math.max(1, Math.floor(xp / 150) + 1);
    const titles = ['记账萌新', '控支达人', '现金流掌门', '控债先锋', '财富自由预备役', '财务自由大师'];

    return {
      today, month: monthPrefix,
      settings: { ...store.settings },
      summary: {
        today_expense: todayExp,
        month_expense: monthExp,
        month_income: monthInc,
        month_net: round2(monthInc - monthExp),
        month_repay: monthRepay,
        total_debt: totalDebt,
        total_limit: totalLimit,
        total_due_monthly: totalDueMonthly,
        total_refund_saved: totalRefundSaved,
        merged_count: mergedCount,
        streak_days: streak,
        level,
        level_title: titles[Math.min(level - 1, titles.length - 1)],
        daily_budget: dailyBudget,
        monthly_budget: monthlyBudget,
        daily_left: round2(dailyBudget - todayExp),
        monthly_left: round2(monthlyBudget - monthExp),
      },
      badges: [
        { icon: '🔥', name: `连记 ${streak} 天`, desc: '连续记账打卡', unlocked: streak >= 1 },
        { icon: '⚡', name: '退款合体大师', desc: `自动抵扣合并 ${mergedCount} 笔`, unlocked: mergedCount >= 1 },
        { icon: '🛡️', name: '今日守财神', desc: `今日支出未超 ¥${dailyBudget}`, unlocked: todayExp <= dailyBudget },
        { icon: '💎', name: '信用守护者', desc: '已设还款日前一天提醒', unlocked: upcoming.length > 0 || monthRepay > 0 },
      ],
      categories, trend, debts, upcoming_reminders: upcoming.slice(0, 5), transactions: txs,
      meta: { expense_categories: EXPENSE_CATS, income_categories: INCOME_CATS },
    };
  }

  function generateOfflineInsight() {
    const dash = getDashboard();
    const s = dash.summary;
    const u = dash.upcoming_reminders[0];
    const parts = [];
    if (s.today_expense <= s.daily_budget) {
      parts.push(`${dash.settings.owner_name}今天花销控制得超棒喔！净支出 ¥${s.today_expense.toFixed(1)}，还省下 ¥${s.daily_left.toFixed(0)} 预算，连记 ${s.streak_days} 天很有毅力啦。`);
    } else {
      parts.push(`${dash.settings.owner_name}今天稍微超预算 ¥${Math.abs(s.daily_left).toFixed(0)} 啦，明天餐饮和冲动消费收一收就平衡回来啰。`);
    }
    if (s.total_refund_saved > 0) {
      parts.push(`充电/预付自动抵扣已经帮你精准剔除 ¥${s.total_refund_saved.toFixed(0)} 虚高账目。`);
    }
    if (u) {
      const when = u.days_left <= 0 ? '今天到期' : u.days_left === 1 ? '明天就要还' : `还有 ${u.days_left} 天要还`;
      const amtDesc = u.monthly_payment > 0
        ? `下期月供应还 ¥${u.due_amount.toFixed(0)}（总欠款 ¥${u.balance.toFixed(0)}）`
        : `实时欠款 ¥${u.balance.toFixed(0)}`;
      parts.push(`重点盯紧：${u.name} ${amtDesc}（${when}），记得点「导入苹果日历提醒」稳稳守住信用喔！`);
    } else if (s.total_debt > 0) {
      parts.push(`当前总负债 ¥${s.total_debt.toFixed(0)}，按节奏稳步降债就对了。`);
    }
    return parts.join('');
  }

  function buildCSV() {
    const dash = getDashboard();
    const kindCn = { expense: '支出', income: '收入', debt_repay: '还负债' };
    const rows = [['ID', '时间', '类型', '分类', '商户/账户', '实付净额(元)', '原始金额(元)', '已抵扣退款(元)', '来源', '备注']];
    for (const t of dash.transactions) {
      rows.push([
        t.id, t.occurred_at, kindCn[t.kind] || t.kind, t.category, t.merchant,
        t.amount.toFixed(2), t.original_amount.toFixed(2), (t.refunded_amount || 0).toFixed(2),
        t.source, (t.note || '').replace(/[\r\n,]+/g, ' '),
      ]);
    }
    return '\ufeff' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  }

  function buildICS(singleDebt = null) {
    const dash = getDashboard();
    const targets = singleDebt ? [computeDebtDecorated(singleDebt)] : dash.debts.filter((d) => d.balance > 0 && d.next_due_date);
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//StarLedger Offline//CN',
      'CALSCALE:GREGORIAN', 'X-WR-CALNAME:星记账·还款日前一天提醒',
    ];
    for (const d of targets) {
      if (!d.next_due_date) continue;
      const dueDayStr = d.next_due_date.replace(/-/g, '');
      const remDay = addDaysISO(d.next_due_date, -(d.remind_days_before ?? 1)).replace(/-/g, '');
      const payAmt = d.due_amount ?? d.balance;
      const isCard = d.debt_type === 'credit_card';
      const kindLabel = isCard ? '下期账单' : '下期月供';
      const summaryLine = `还款提醒：${d.name} ${kindLabel} ¥${payAmt.toFixed(2)}`;
      const extraDesc = isCard && d.unbilled_amount > 0
        ? `（另有未出账单 ¥${d.unbilled_amount.toFixed(2)}，总欠款 ¥${d.balance.toFixed(2)}）`
        : `（当前剩余总欠款 ¥${d.balance.toFixed(2)}）`;
      const descLine = `最后还款日 ${d.next_due_date}，${kindLabel} ¥${payAmt.toFixed(2)}${extraDesc}。由星记账生成。`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:starledger-${d.id}-${dueDayStr}@offline`,
        `DTSTART;TZID=Asia/Shanghai:${dueDayStr}T090000`,
        `DTEND;TZID=Asia/Shanghai:${dueDayStr}T093000`,
        `SUMMARY:${summaryLine}`,
        `DESCRIPTION:${descLine}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY',
        `DESCRIPTION:明天还款：${d.name} ¥${payAmt.toFixed(2)}`,
        'TRIGGER:-P1D', 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:DISPLAY',
        `DESCRIPTION:今天到期：${d.name} ¥${payAmt.toFixed(2)}`,
        'TRIGGER:-PT0M', 'END:VALARM',
        'END:VEVENT',
      );
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  function parseDebtScreenshot(text) {
    const raw = text || '';
    const t = normalizeSpokenNumbers(stripNonAmountNoise(raw));
    const numPat = '[¥￥\\-+]?\\s*(\\d{1,7}(?:\\.\\d{1,2})?)';
    const matchFirst = (re) => {
      const m = t.match(re);
      if (!m) return 0;
      const v = parseFloat(m[1]);
      return (v >= 0.01 && v <= 5000000) ? round2(v) : 0;
    };

    const merchant = extractMerchant(raw, true);
    const loanHints = ['借呗', '消费贷', '微粒贷', '金条', '快贷', '闪电贷', '融e借', 'E贷', '网商贷', '借条', '借钱', '放心借', '好期贷', '有钱花', '安逸花', '度小满', '分期乐', '月供', '分期'];
    const debt_type = loanHints.some((k) => raw.includes(k)) ? 'consumer_loan' : 'credit_card';
    const name = merchant !== '日常消费' ? merchant : (debt_type === 'consumer_loan' ? '消费贷' : '信用卡');

    const totalBal = matchFirst(new RegExp('(?:总欠款|剩余欠款|剩余本金|剩余应还|全部待还|总待还|待还总额|当前欠款|未还本金|账单欠款|总计应还|已用额度)[^\\d]{0,10}' + numPat));
    const monthlyPay = matchFirst(new RegExp('(?:下期应还|下期还款|下期账单|本期应还|本期账单|已出账单|每月应还|每期应还|每月还款|月供|应还金额|本期需还|剩余应还)[^\\d]{0,10}' + numPat));
    const unbilledAmt = matchFirst(new RegExp('(?:预估未出账单|预估未出账|未出账单|未出账金额|未出账|本期未出账|下下期应还|未出账消费)[^\\d]{0,12}' + numPat));
    const creditLimit = matchFirst(new RegExp('(?:总额度|信用额度|固定额度|授信额度|通用额度|总授信)[^\\d]{0,10}' + numPat));
    const fallbackAmt = extractAmount(raw);

    let balance = totalBal || (monthlyPay && debt_type === 'credit_card' ? round2(monthlyPay + unbilledAmt) : 0) || fallbackAmt;
    let monthly_payment = monthlyPay;
    if (debt_type === 'credit_card' && monthly_payment === 0 && balance > 0) {
      monthly_payment = round2(Math.max(0, balance - unbilledAmt));
    }
    if (balance === 0 && (monthly_payment > 0 || unbilledAmt > 0)) balance = round2(monthly_payment + unbilledAmt);

    const { due_date, due_day } = extractDueDate(raw);
    return {
      name,
      debt_type,
      balance,
      monthly_payment,
      unbilled_amount: debt_type === 'credit_card' ? unbilledAmt : 0,
      credit_limit: creditLimit,
      next_due_date: due_date || '',
      due_day: due_day || null,
      remind_days_before: 1,
      note: (text || '').replace(/\s+/g, ' ').trim().slice(0, 50),
    };
  }

  global.StarEngine = {
    setUserScope, loadStore, saveStore, getDashboard, ingestText, parseOcrText, parseDebtScreenshot, generateOfflineInsight, buildCSV, buildICS,
    addManualTx(payload) {
      const store = loadStore();
      const amount = round2(payload.amount);
      if (amount <= 0) return { ok: false, error: '金额必须大于 0' };
      let kind = payload.kind || 'expense';
      if (kind === 'refund') {
        const target = findMergeableExpense(store, amount, payload.merchant || '', payload.category || '', payload.note || '');
        if (target) {
          const tx = mergeRefundIntoTx(store, target.id, amount, payload.merchant, payload.note);
          saveStore(store);
          return { ok: true, action: 'refund_merged', transaction: tx };
        }
        kind = 'income';
      }
      if (payload.debt_account_id) {
        const d = store.debts.find((x) => x.id === Number(payload.debt_account_id));
        if (d) {
          if (kind === 'expense') d.balance = round2(d.balance + amount);
          if (kind === 'debt_repay') d.balance = round2(Math.max(0, d.balance - amount));
          d.updated_at = nowStr();
        }
      }
      const tx = {
        id: store.nextId++, kind, amount, original_amount: amount, refunded_amount: 0,
        category: kind === 'debt_repay' ? '负债还款' : (payload.category || '其他支出'),
        merchant: (payload.merchant || payload.category || '日常记录').trim(),
        note: (payload.note || '').trim(),
        occurred_at: payload.occurred_at || nowStr(), source: payload.source || 'manual',
        payment_method: (payload.payment_method || '').trim(),
        is_prepay: kind === 'expense' && Boolean(payload.is_prepay),
        merged_refund_count: 0, refund_history: [],
      };
      store.transactions.unshift(tx);
      saveStore(store);
      return { ok: true, transaction: tx };
    },
    updateTx(id, patch) {
      const store = loadStore();
      const tx = store.transactions.find((t) => t.id === Number(id));
      if (!tx) return { ok: false };
      if (patch.kind) tx.kind = patch.kind;
      if (patch.amount !== undefined && !Number.isNaN(patch.amount) && patch.amount > 0) {
        tx.amount = round2(patch.amount);
        if (!tx.merged_refund_count) tx.original_amount = tx.amount;
      }
      if (patch.category) tx.category = patch.category;
      if (patch.merchant !== undefined) tx.merchant = patch.merchant.trim() || tx.merchant;
      if (patch.note !== undefined) tx.note = patch.note.trim();
      if (patch.payment_method !== undefined) tx.payment_method = patch.payment_method.trim();
      if (patch.occurred_at) tx.occurred_at = patch.occurred_at;
      if (patch.is_prepay !== undefined) tx.is_prepay = Boolean(patch.is_prepay);
      saveStore(store);
      return { ok: true, transaction: tx };
    },
    deleteTx(id) {
      const store = loadStore();
      store.transactions = store.transactions.filter((t) => t.id !== Number(id));
      saveStore(store);
    },
    mergeRefund(txId, amount, note) {
      const store = loadStore();
      const tx = mergeRefundIntoTx(store, txId, amount, '', note);
      saveStore(store);
      return { ok: Boolean(tx), transaction: tx };
    },
    unmergeRefund(txId) {
      const store = loadStore();
      const tx = unmergeRefundFromTx(store, txId);
      saveStore(store);
      return { ok: Boolean(tx), transaction: tx };
    },
    saveDebt(data) {
      const store = loadStore();
      const debt = upsertDebt(store, data);
      saveStore(store);
      return { ok: true, debt };
    },
    repayDebt(debtId, amount, note, advanceMonth = false) {
      const store = loadStore();
      const d = store.debts.find((x) => x.id === Number(debtId));
      if (!d) return { ok: false };
      const amt = round2(amount);
      if (d.debt_type === 'credit_card' && (d.monthly_payment > 0 || d.unbilled_amount > 0)) {
        const payBilled = Math.min(amt, d.monthly_payment || 0);
        d.monthly_payment = round2(Math.max(0, (d.monthly_payment || 0) - payBilled));
        const rem = round2(amt - payBilled);
        if (rem > 0) d.unbilled_amount = round2(Math.max(0, (d.unbilled_amount || 0) - rem));
        d.balance = round2((d.monthly_payment || 0) + (d.unbilled_amount || 0));
      } else {
        d.balance = round2(Math.max(0, d.balance - amt));
      }
      if (advanceMonth && d.next_due_date && d.balance > 0) {
        d.next_due_date = addOneMonthISO(d.next_due_date, d.due_day || null);
      }
      d.updated_at = nowStr();
      store.transactions.unshift({
        id: store.nextId++, kind: 'debt_repay', amount: amt, original_amount: amt, refunded_amount: 0,
        category: '负债还款', merchant: d.name, note: note || '按时还款', occurred_at: nowStr(),
        source: 'manual', is_prepay: false, merged_refund_count: 0, refund_history: [],
      });
      saveStore(store);
      return { ok: true, debt: computeDebtDecorated(d) };
    },
    deleteDebt(id) {
      const store = loadStore();
      store.debts = store.debts.filter((d) => d.id !== Number(id));
      saveStore(store);
    },
    updateSettings(patch) {
      const store = loadStore();
      store.settings = { ...store.settings, ...patch };
      saveStore(store);
    },
    resetAll() {
      const s = defaultStore();
      saveStore(s);
    },
    seedDemo() {
      const s = defaultStore();
      seedDemoInto(s);
      saveStore(s);
    },
    exportBackupJSON() {
      return JSON.stringify(loadStore(), null, 2);
    },
    importBackupJSON(jsonText) {
      const obj = JSON.parse(jsonText);
      if (!obj || !Array.isArray(obj.transactions) || !Array.isArray(obj.debts)) {
        throw new Error('备份文件格式不正确');
      }
      saveStore(obj);
    },
  };
})(window);
