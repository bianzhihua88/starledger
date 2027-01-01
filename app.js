let STATE = null;
let ACTIVE_FILTER = 'all';
let ACTIVE_PAY_FILTER = 'all';
let STATS_PERIOD = 'month';
let CURRENT_KIND = 'expense';
let TOAST_TIMER = null;
let LAST_REMINDER_DEBT = null;

const CAT_ICONS = {
  '餐饮美食': '🍜', '汽车充电': '⚡', '交通出行': '🚗', '日常购物': '🛍️',
  '居住水电': '🏠', '休闲娱乐': '🎬', '医疗健康': '💊', '人情往来': '🧧',
  '学习办公': '💻', '其他支出': '🧾', '工资佣金': '💰', '转账收款': '📲',
  '退款返现': '♻️', '理财收益': '📈', '副业兼职': '✨', '其他收入': '💵', '负债还款': '💳',
};
const DONUT_COLORS = ['#f5b942', '#34d399', '#60a5fa', '#fb7185', '#a78bfa', '#38bdf8', '#f97316', '#94a3b8'];

function fmt(n) {
  return '¥' + Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function showToast(title, sub = '') {
  const el = document.getElementById('toast');
  el.innerHTML = `<strong>${escapeHtml(title)}</strong>${sub ? `<div style="margin-top:3px;color:var(--muted);font-size:12px">${escapeHtml(sub)}</div>` : ''}`;
  el.classList.remove('hidden');
  clearTimeout(TOAST_TIMER);
  TOAST_TIMER = setTimeout(() => el.classList.add('hidden'), 4500);
}
function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
}

function switchTab(tab) {
  document.querySelectorAll('.tab-view').forEach((el) => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((el) => el.classList.remove('active'));
  document.getElementById(`tab-${tab}`)?.classList.add('active');
  document.querySelector(`.nav-btn[data-tab="${tab}"]`)?.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function refreshUI() {
  STATE = StarEngine.getDashboard();
  const s = STATE.summary;
  const cfg = STATE.settings;
  document.body.dataset.theme = cfg.theme === 'dark' ? 'dark' : 'light';

  const hr = new Date().getHours();
  const hi = hr < 11 ? '早安' : hr < 14 ? '午安' : hr < 19 ? '下午好' : '晚上好';
  const nick = (cfg.owner_name && cfg.owner_name !== '志华') ? `，${cfg.owner_name}` : '';
  document.getElementById('headerGreet').textContent = `${hi}${nick} · ${STATE.today}`;
  const sp = document.getElementById('streakPill');
  if (sp) sp.textContent = `🔥 ${s.streak_days} 天`;
  const lc = document.getElementById('levelChip');
  if (lc) lc.textContent = `Lv.${s.level} ${s.level_title}`;

  document.getElementById('monthNet').textContent = (s.month_net >= 0 ? '+' : '') + fmt(s.month_net);
  document.getElementById('monthExp').textContent = fmt(s.month_expense);
  document.getElementById('monthInc').textContent = fmt(s.month_income);
  document.getElementById('totalDebtHero').textContent = fmt(s.total_debt);

  renderCheckinStrip(s);
  renderWishCard(s, cfg);

  const urgentEl = document.getElementById('urgentDebtCard');
  const up = STATE.upcoming_reminders || [];
  if (up.length > 0 && up[0].days_left <= 7) {
    const u = up[0];
    const dayTxt = u.days_left <= 0 ? '今天到期!' : u.days_left === 1 ? '明天还款!' : `${u.days_left} 天后还款`;
    const dueLabel = u.monthly_payment > 0
      ? `下期应还 <strong class="num">${fmt(u.due_amount)}</strong> <span style="font-size:11.5px;color:var(--muted)">(总欠 ${fmt(u.balance)})</span>`
      : `实时欠款 <strong class="num">${fmt(u.balance)}</strong>`;
    urgentEl.innerHTML = `
      <div class="urgent-left">
        <div><strong>⏰ ${escapeHtml(u.name)}</strong> · ${dueLabel}</div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:2px">还款日 ${u.next_due_date} · 前一天 ${u.reminder_at || ''} 提醒</div>
      </div>
      <div class="urgent-badge">${dayTxt}</div>
    `;
    urgentEl.classList.remove('hidden');
  } else {
    urgentEl.classList.add('hidden');
  }

  const aiEl = document.getElementById('aiInsightText');
  if (aiEl) aiEl.textContent = StarEngine.generateOfflineInsight();
  const rsEl = document.getElementById('refundSavedTag');
  if (rsEl) rsEl.textContent = `自动抵扣已省 ${fmt(s.total_refund_saved)}`;
  const bgEl = document.getElementById('badgesGrid');
  if (bgEl) {
    bgEl.innerHTML = STATE.badges.map((b) => `
      <div class="badge-item ${b.unlocked ? 'unlocked' : ''}">
        <div class="badge-ico">${b.icon}</div>
        <div><div class="badge-name">${escapeHtml(b.name)}</div><div class="badge-desc">${escapeHtml(b.desc)}</div></div>
      </div>
    `).join('');
  }

  renderTxList('recentTxList', STATE.transactions.slice(0, 6), false);
  renderFilteredLedger();
  renderDebts();
  renderTrendChart();
  renderPeriodStats();

  document.getElementById('setOwner').value = (cfg.owner_name && cfg.owner_name !== '志华') ? cfg.owner_name : '';
  document.getElementById('setDailyBudget').value = cfg.daily_budget || 150;
  document.getElementById('setMonthlyBudget').value = cfg.monthly_budget || 4500;
  const baseEl = document.getElementById('ingestBaseUrl');
  if (baseEl) baseEl.textContent = window.location.origin + window.location.pathname;
}

function renderCheckinStrip(s) {
  const titleEl = document.getElementById('checkinTitle');
  const dotsEl = document.getElementById('weekDots');
  const noSpendBtn = document.getElementById('noSpendBtn');
  const noSpendDays = new Set(STATE.settings.no_spend_days || []);
  const txDays = new Set((STATE.transactions || []).map((t) => (t.occurred_at || '').slice(0, 10)));
  const today = STATE.today;
  const hasToday = txDays.has(today) || noSpendDays.has(today);
  const streak = Math.max(s.streak_days || 0, hasToday ? 1 : 0);

  if (titleEl) {
    titleEl.textContent = hasToday
      ? `🔥 已连续打卡 ${streak} 天 · 今日已记`
      : `🔥 已连续打卡 ${streak} 天 · 今天还没记`;
  }
  if (noSpendBtn) {
    const doneNoSpend = noSpendDays.has(today);
    noSpendBtn.textContent = doneNoSpend ? '✅ 今日零消费已打卡' : '✨ 今日零消费打卡';
    noSpendBtn.disabled = doneNoSpend;
  }
  if (dotsEl) {
    const labels = ['日', '一', '二', '三', '四', '五', '六'];
    const items = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const done = txDays.has(iso) || noSpendDays.has(iso);
      const isNoSpend = noSpendDays.has(iso) && !txDays.has(iso);
      const isToday = iso === today;
      items.push(`
        <div class="wday ${done ? 'done' : ''} ${isToday ? 'today' : ''}">
          <span class="wdot">${isNoSpend ? '★' : (done ? '✓' : '')}</span>
          <span class="wlbl">${isToday ? '今' : labels[d.getDay()]}</span>
        </div>`);
    }
    dotsEl.innerHTML = items.join('');
  }
}

function markNoSpendToday() {
  const list = new Set(STATE.settings.no_spend_days || []);
  list.add(STATE.today);
  StarEngine.updateSettings({ no_spend_days: Array.from(list).slice(-60) });
  showToast('🎉 今日零消费自律打卡成功！', '一分钱没花，离目标又近了一步');
  refreshUI();
}

function renderWishCard(s, cfg) {
  const name = cfg.wish_name || '旅行 / 心仪好物基金';
  const target = Math.max(100, Number(cfg.wish_target || 3000));
  const saved = Math.max(0, s.month_net || 0);
  const pct = Math.min(100, Math.round((saved / target) * 100));
  const tEl = document.getElementById('wishTitle');
  const pEl = document.getElementById('wishPct');
  const sEl = document.getElementById('wishSub');
  const bEl = document.getElementById('wishBar');
  if (tEl) tEl.textContent = `🎯 心愿罐 · ${name}`;
  if (pEl) pEl.textContent = `${pct}%`;
  if (sEl) sEl.textContent = `${fmt(saved)} / ¥${target.toLocaleString('zh-CN')} ›`;
  if (bEl) bEl.style.width = `${pct}%`;
}

function editWishGoal() {
  const curName = STATE.settings.wish_name || '旅行 / 心仪好物基金';
  const curTarget = STATE.settings.wish_target || 3000;
  const name = prompt('设一个你想攒钱实现的小心愿（例如：换新手机 / 日本旅行）：', curName);
  if (name === null) return;
  const amtStr = prompt('目标金额是多少元？', String(curTarget));
  if (amtStr === null) return;
  const target = parseFloat(amtStr);
  if (!Number.isNaN(target) && target >= 100) {
    StarEngine.updateSettings({ wish_name: name.trim() || curName, wish_target: target });
    showToast('🎯 心愿罐已更新', `${name.trim() || curName} · 目标 ¥${target}`);
    refreshUI();
  }
}

// ---- Voice Bookkeeping (Web Speech API + Spoken Sentence Parser) ----
let VOICE_REC = null;
let VOICE_LISTENING = false;

function setVoiceUI(listening, liveText = '') {
  VOICE_LISTENING = listening;
  const btn = document.getElementById('voiceBtn');
  const lbl = document.getElementById('voiceBtnLabel');
  const live = document.getElementById('voiceLiveText');
  if (btn) btn.classList.toggle('listening', listening);
  if (lbl) lbl.textContent = listening ? '正在听…（点停）' : '语音记账';
  if (live) {
    if (liveText) { live.textContent = liveText; live.classList.remove('hidden'); }
    else if (!listening) { live.classList.add('hidden'); }
  }
}

function toggleVoiceInput() {
  if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    const httpsUrl = `https://${location.hostname}:8443${location.pathname}`;
    const live = document.getElementById('voiceLiveText');
    if (live) {
      live.innerHTML = `🔒 iPhone Safari 规定只有 <strong>HTTPS</strong> 网页才允许直接调用麦克风。<a href="${httpsUrl}" style="color:var(--blue);font-weight:700;text-decoration:underline;margin-left:4px">点此切换 HTTPS 安全版 ›</a>`;
      live.classList.remove('hidden');
    }
    showToast('需切换 HTTPS 才能直接录音', '已提供一键切换链接（首次点「访问此网站」即可）');
    return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    showToast('当前浏览器不支持网页语音识别', '请使用 iPhone Safari 打开 HTTPS 版');
    return;
  }
  if (VOICE_LISTENING && VOICE_REC) {
    try { VOICE_REC.stop(); } catch (_) {}
    setVoiceUI(false);
    return;
  }
  try {
    const rec = new SR();
    VOICE_REC = rec;
    rec.lang = 'zh-CN';
    rec.interimResults = true;
    rec.continuous = false;
    let finalTranscript = '';

    rec.onstart = () => setVoiceUI(true, '请说出消费或收入，例如「瑞幸咖啡二十六块五」…');
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const txt = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalTranscript += txt;
        else interim += txt;
      }
      const preview = (finalTranscript + interim).trim();
      if (preview) setVoiceUI(true, `听到：「${preview}」`);
    };
    rec.onerror = (e) => {
      setVoiceUI(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        const inp = document.getElementById('quickSentenceInput');
        if (inp) inp.focus();
        showToast('需要 HTTPS 或键盘麦克风', '请点下方输入框直接用 iPhone 键盘 🎙️ 语音输入');
      } else {
        showToast('没听清，再试一次', e.error || '');
      }
    };
    rec.onend = () => {
      setVoiceUI(false);
      const text = finalTranscript.trim();
      if (text) {
        openParsedConfirmModal(text, 'voice');
      }
    };
    rec.start();
  } catch (_) {
    setVoiceUI(false);
    const inp = document.getElementById('quickSentenceInput');
    if (inp) inp.focus();
    showToast('请点下方输入框用键盘 🎙️ 语音记账');
  }
}

function toDateTimeLocal(str) {
  if (!str) {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  return str.replace(' ', 'T').slice(0, 16);
}
function fromDateTimeLocal(val) {
  if (!val) return null;
  return val.replace('T', ' ') + (val.length === 16 ? ':00' : '');
}

function openParsedConfirmModal(text, source = 'screenshot', thumbUrl = null) {
  const parsed = StarEngine.parseOcrText(text, source);
  const kind = (parsed.kind === 'income' || parsed.kind === 'refund' || parsed.kind === 'debt_repay') ? parsed.kind : 'expense';
  document.getElementById('txForm').reset();
  document.getElementById('txEditId').value = '';
  document.getElementById('txSource').value = source;
  document.getElementById('txOccurredAt').value = toDateTimeLocal(parsed.occurred_at);
  document.getElementById('txQuickPresets')?.classList.add('hidden');
  CURRENT_KIND = kind;
  document.querySelectorAll('#txKindTabs .seg').forEach((b) => b.classList.toggle('active', b.dataset.kind === kind));
  populateTxModalFields();

  document.getElementById('txModalTitle').textContent = source === 'voice' ? '🎙️ 语音识别结果（可修改）' : '📷 截图识别结果（可修改）';
  document.getElementById('txSubmitBtn').textContent = '确认入账';
  if (parsed.amount > 0) document.getElementById('txAmount').value = parsed.amount;

  const candEl = document.getElementById('candidateAmtRow');
  if (candEl) {
    const cands = parsed.candidates || [];
    if (cands.length > 1) {
      candEl.innerHTML = `<span class="cand-lbl">备选金额一键切换：</span>` + cands.map((c) =>
        `<button type="button" class="cand-pill" onclick="document.getElementById('txAmount').value='${c.amount}'">${c.label ? c.label + ' ' : ''}¥${c.amount.toFixed(2)}</button>`
      ).join('');
      candEl.classList.remove('hidden');
    } else {
      candEl.classList.add('hidden');
    }
  }

  const catSel = document.getElementById('txCategory');
  if (catSel && parsed.category && Array.from(catSel.options).some((o) => o.value === parsed.category)) {
    catSel.value = parsed.category;
  }
  document.getElementById('txMerchant').value = parsed.merchant || '';
  const pmEl = document.getElementById('txPayMethod');
  if (pmEl) pmEl.value = parsed.payment_method || '';
  document.getElementById('txNote').value = (text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  document.getElementById('txPrepay').checked = Boolean(parsed.is_prepay);

  const banner = document.getElementById('txOcrBanner');
  const bannerTxt = document.getElementById('txOcrBannerText');
  const thumb = document.getElementById('txOcrThumb');
  if (banner && bannerTxt) {
    const dtHint = parsed.occurred_at ? `（已识别消费时间 ${parsed.occurred_at.slice(5, 16)}）` : '';
    bannerTxt.textContent = parsed.amount > 0
      ? `已自动识别${dtHint}，有偏差点上方备选金额或直接修改后点确认。`
      : '未识别到明确金额，请手动填入金额后保存。';
    banner.classList.remove('hidden');
  }
  if (thumb) {
    if (thumbUrl) { thumb.src = thumbUrl; thumb.classList.remove('hidden'); }
    else { thumb.classList.add('hidden'); }
  }
  document.getElementById('quickModal').classList.remove('hidden');
}

function applyQuickPreset(kind, amt, cat, merchant, isPrepay) {
  CURRENT_KIND = kind;
  document.querySelectorAll('#txKindTabs .seg').forEach((b) => b.classList.toggle('active', b.dataset.kind === kind));
  populateTxModalFields();
  document.getElementById('txAmount').value = amt;
  const catSel = document.getElementById('txCategory');
  if (catSel && Array.from(catSel.options).some((o) => o.value === cat)) catSel.value = cat;
  document.getElementById('txMerchant').value = merchant;
  document.getElementById('txPrepay').checked = Boolean(isPrepay);
}

function submitQuickSentence(e) {
  e.preventDefault();
  const inp = document.getElementById('quickSentenceInput');
  const txt = (inp?.value || '').trim();
  if (!txt) return;
  inp.value = '';
  openParsedConfirmModal(txt, 'voice');
}

// ---- Screenshot Auto-OCR Bookkeeping (Local Apple Vision, zero cloud upload) ----
async function compressImageForOcr(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1800;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', 0.86);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

let TESSERACT_LOADING = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (TESSERACT_LOADING) return TESSERACT_LOADING;
  TESSERACT_LOADING = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.onload = () => resolve(window.Tesseract);
    s.onerror = () => reject(new Error('浏览器 OCR 组件加载失败，建议使用 iPhone 快捷指令截屏记账'));
    document.head.appendChild(s);
  });
  return TESSERACT_LOADING;
}

async function recognizeImageText(blob, onProgress) {
  // 1. Try local Mac Vision OCR endpoint if running on LAN/tunnel server
  if (!location.hostname.endsWith('github.io')) {
    try {
      const resp = await fetch('./api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': blob.type || 'image/jpeg' },
        body: blob,
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.ok) return (data.text || '').trim();
      }
    } catch (_) {}
  }
  // 2. Pure client-side in-browser OCR fallback (works 24/7 on GitHub Pages, zero cloud upload!)
  if (onProgress) onProgress('🔍 正在本机浏览器识别中文文字（首次需加载词库几秒）…');
  const T = await loadTesseract();
  const res = await T.recognize(blob, 'chi_sim+eng', {
    logger: (m) => {
      if (onProgress && m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress(`🔍 正在本机识别账单文字 ${Math.round(m.progress * 100)}%…`);
      }
    },
  });
  return (res && res.data && res.data.text ? res.data.text : '').trim();
}

async function handleScreenshotUpload(e) {
  const input = e.target;
  const file = input?.files?.[0];
  if (!file) return;
  input.value = '';

  const shotLbl = document.getElementById('shotBtnLabel');
  const live = document.getElementById('voiceLiveText');
  if (shotLbl) shotLbl.textContent = '识别中…';
  if (live) {
    live.textContent = '🔍 正在本地识别截图中的账单文字（图片不上传云端）…';
    live.classList.remove('hidden');
  }

  try {
    const blob = await compressImageForOcr(file);
    const text = await recognizeImageText(blob, (msg) => {
      if (live) live.textContent = msg;
    });
    if (!text) {
      if (live) live.textContent = '未在截图中识别到文字，请换一张清晰的付款/账单截图。';
      showToast('未识别到文字', '请确认截图包含清晰的消费金额或账单信息');
      return;
    }
    const thumbUrl = URL.createObjectURL(blob);
    if (live) live.classList.add('hidden');
    openParsedConfirmModal(text, 'screenshot', thumbUrl);
  } catch (err) {
    if (live) live.textContent = `识别失败：${err.message || '建议使用快捷指令截屏记账'}`;
    showToast('截图识别失败', err.message || '');
  } finally {
    if (shotLbl) shotLbl.textContent = '截图识别';
  }
}

function setPayMethodFilter(val) {
  ACTIVE_PAY_FILTER = val;
  renderFilteredLedger();
}

function renderPayMethodChips() {
  const wrap = document.getElementById('payMethodFilters');
  if (!wrap) return;
  const txs = STATE.transactions || [];
  const cards = new Set();
  for (const t of txs) {
    if (t.payment_method && t.payment_method.includes('信用卡')) cards.add(t.payment_method);
  }
  const presets = [
    { key: 'all', label: '💳 全部方式' },
    { key: 'all_cc', label: '全部信用卡' },
    ...Array.from(cards).map((c) => ({ key: `pm:${c}`, label: c })),
    { key: 'pm:花呗', label: '花呗' },
    { key: 'pm:零钱', label: '零钱' },
  ];
  wrap.innerHTML = presets.map((p) =>
    `<button type="button" class="chip ${ACTIVE_PAY_FILTER === p.key ? 'active' : ''}" onclick="setPayMethodFilter('${escapeHtml(p.key)}')">${escapeHtml(p.label)}</button>`
  ).join('');
}

function renderFilteredLedger() {
  renderPayMethodChips();
  let list = STATE.transactions || [];
  if (ACTIVE_FILTER === 'expense') list = list.filter((t) => t.kind === 'expense');
  else if (ACTIVE_FILTER === 'income') list = list.filter((t) => t.kind === 'income');
  else if (ACTIVE_FILTER === 'merged') list = list.filter((t) => t.merged_refund_count > 0);
  else if (ACTIVE_FILTER === 'debt_repay') list = list.filter((t) => t.kind === 'debt_repay');
  else if (ACTIVE_FILTER.startsWith('cat:')) {
    const catName = ACTIVE_FILTER.slice(4);
    list = list.filter((t) => t.category === catName);
  }

  if (ACTIVE_PAY_FILTER === 'all_cc') {
    list = list.filter((t) => (t.payment_method || '').includes('信用卡'));
  } else if (ACTIVE_PAY_FILTER.startsWith('pm:')) {
    const targetPm = ACTIVE_PAY_FILTER.slice(3);
    list = list.filter((t) => {
      const pm = t.payment_method || '';
      if (targetPm === '零钱') return pm.includes('零钱') || pm.includes('余额');
      return pm === targetPm || pm.includes(targetPm);
    });
  }

  const q = (document.getElementById('ledgerSearch')?.value || '').trim().toLowerCase();
  if (q) {
    list = list.filter((t) =>
      `${t.merchant || ''} ${t.category || ''} ${t.payment_method || ''} ${t.note || ''}`.toLowerCase().includes(q)
    );
  }

  const sumEl = document.getElementById('ledgerFilterSummary');
  if (sumEl) {
    const exp = list.filter((x) => x.kind === 'expense').reduce((a, b) => a + b.amount, 0);
    const inc = list.filter((x) => x.kind === 'income').reduce((a, b) => a + b.amount, 0);
    sumEl.textContent = `共 ${list.length} 笔 · 支 ${fmt(exp)}${inc > 0 ? ` · 收 ${fmt(inc)}` : ''}`;
  }
  renderGroupedLedger('fullTxList', list);
}

function buildTxRowHtml(t, showActions) {
  const ico = CAT_ICONS[t.category] || '🧾';
  const sign = t.kind === 'income' ? '+' : '-';
  const timeShort = (t.occurred_at || '').slice(5, 16);
  const srcTag = t.source === 'shortcut' ? ' · ⚡快捷' : (t.source === 'voice' ? ' · 🎙️语音' : (t.source === 'screenshot' ? ' · 📷截图' : ''));
  const pmTag = t.payment_method ? ` · ${escapeHtml(t.payment_method)}` : '';
  const prepayBadge = (t.is_prepay && !t.merged_refund_count) ? ' · 🔋预付' : '';
  const mergeBanner = t.merged_refund_count > 0 ? `
    <div class="merge-pill">
      <span>⚡ 预付 ${fmt(t.original_amount)} − 退款 ${fmt(t.refunded_amount)} = 实付 ${fmt(t.amount)}</span>
      ${showActions ? `<button class="mini-btn" onclick="unmergeTx(${t.id})">拆分</button>` : ''}
    </div>` : '';
  const actions = `
    <div class="tx-actions">
      <button class="mini-btn" onclick="openEditTxModal(${t.id})">编辑</button>
      ${showActions && t.kind === 'expense' ? `<button class="mini-btn" onclick="openMergeModal(${t.id}, '${escapeHtml(t.merchant)}')">+ 抵扣退款</button>` : ''}
      ${showActions ? `<button class="mini-btn danger" onclick="deleteTx(${t.id})">删除</button>` : ''}
    </div>`;
  return `
    <div class="tx-row">
      <div class="tx-main">
        <div class="tx-left">
          <div class="tx-avatar">${ico}</div>
          <div style="min-width:0">
            <div class="tx-title">${escapeHtml(t.merchant || t.category)}</div>
            <div class="tx-meta">${escapeHtml(t.category)}${pmTag} · ${timeShort}${srcTag}${prepayBadge}</div>
          </div>
        </div>
        <div class="tx-right"><div class="tx-amt num ${t.kind}">${sign}${fmt(t.amount)}</div></div>
      </div>
      ${mergeBanner}${actions}
    </div>`;
}

function renderGroupedLedger(containerId, list) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!list.length) {
    el.innerHTML = `<div class="card empty-state">没有匹配的账目记录 ✨</div>`;
    return;
  }
  const groups = new Map();
  for (const t of list) {
    const day = (t.occurred_at || STATE.today).slice(0, 10);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(t);
  }
  const today = STATE.today;
  const html = [];
  for (const [day, items] of groups.entries()) {
    const dayExp = items.filter((x) => x.kind === 'expense').reduce((a, b) => a + b.amount, 0);
    const dayInc = items.filter((x) => x.kind === 'income').reduce((a, b) => a + b.amount, 0);
    const label = day === today ? `今天 · ${day.slice(5)}` : day;
    const subParts = [];
    if (dayExp > 0) subParts.push(`支 ${fmt(dayExp)}`);
    if (dayInc > 0) subParts.push(`收 ${fmt(dayInc)}`);
    html.push(`
      <div class="card day-card">
        <div class="day-group-head">
          <span class="day-title">${label}</span>
          <span class="day-sub num">${subParts.join('  ')}</span>
        </div>
        <div class="tx-list">${items.map((t) => buildTxRowHtml(t, true)).join('')}</div>
      </div>`);
  }
  el.innerHTML = html.join('');
}

function renderTxList(containerId, list, showActions) {
  const el = document.getElementById(containerId);
  if (!list.length) {
    el.innerHTML = `<div class="empty-state">暂无记录，点底部 <strong>+</strong> 或语音/截图记一笔吧 ✨</div>`;
    return;
  }
  el.innerHTML = list.map((t) => buildTxRowHtml(t, showActions)).join('');
}

function renderDebts() {
  const s = STATE.summary;
  const debts = STATE.debts || [];
  document.getElementById('debtTotalBig').textContent = fmt(s.total_debt);
  const util = s.total_limit > 0 ? Math.round((s.total_debt / s.total_limit) * 100) : 0;
  const monthlySub = s.total_due_monthly > 0 ? ` · 本期应还合计 ${fmt(s.total_due_monthly)}` : '';
  document.getElementById('debtUtilSub').textContent = s.total_limit > 0
    ? `已用总额度 ${util}%（共 ${debts.length} 个账户${monthlySub}）`
    : `共 ${debts.length} 个负债账户${monthlySub}`;

  const el = document.getElementById('debtCardsList');
  if (!debts.length) {
    el.innerHTML = `<div class="card empty-state">当前无负债账户 🎉 点「+ 添加负债」或直接截屏账单自动录入！</div>`;
    return;
  }
  el.innerHTML = debts.map((d) => {
    const typeCn = d.debt_type === 'consumer_loan' ? '消费贷' : '信用卡';
    let dueClass = 'due-safe', dueTxt = '未设还款日';
    if (d.days_left !== null && d.days_left !== undefined) {
      if (d.balance <= 0) { dueTxt = '已还清 ✓'; }
      else if (d.days_left <= 2) { dueTxt = d.days_left <= 0 ? '今天到期!' : `${d.days_left}天后还款`; dueClass = 'due-urgent'; }
      else if (d.days_left <= 7) { dueTxt = `${d.days_left}天后还款`; dueClass = 'due-soon'; }
      else { dueTxt = `${d.days_left}天后还款`; }
    }
    const ratio = d.credit_limit > 0 ? Math.min(100, Math.round((d.balance / d.credit_limit) * 100)) : 0;
    const isCard = d.debt_type === 'credit_card';
    const hasMp = d.monthly_payment > 0;
    let mpLine = '';
    if (isCard) {
      mpLine = `<div class="merge-pill" style="margin-top:8px"><span>💳 下期账单 <strong class="num">${fmt(d.monthly_payment || d.balance)}</strong> · 未出账单 <strong class="num">${fmt(d.unbilled_amount || 0)}</strong></span></div>`;
    } else if (hasMp) {
      mpLine = `<div class="merge-pill" style="margin-top:8px"><span>📅 每期固定月供 <strong class="num">${fmt(d.due_amount)}</strong>${d.remaining_periods ? ` · 约剩 ${d.remaining_periods} 期` : ''}</span></div>`;
    }
    const remAmtTxt = isCard ? `下期账单 ${fmt(d.due_amount)}` : (hasMp ? `月供 ${fmt(d.due_amount)}` : `需还 ${fmt(d.balance)}`);
    return `
      <div class="debt-card">
        <div class="debt-card-top">
          <div><span class="debt-name">${escapeHtml(d.name)}</span><span class="debt-type-tag">${typeCn}</span></div>
          <span class="due-pill ${dueClass}">${dueTxt}</span>
        </div>
        <div class="debt-bal-row">
          <div>
            <div style="font-size:11px;color:var(--muted)">${isCard ? '当前总欠款（已出+未出）' : '剩余总欠款'}</div>
            <span class="debt-bal num">${fmt(d.balance)}</span>
          </div>
          <span class="tx-meta">${d.credit_limit > 0 ? `额度 ${fmt(d.credit_limit)} (${ratio}%)` : escapeHtml(d.note || '')}</span>
        </div>
        ${d.credit_limit > 0 ? `<div class="progress-track"><div class="progress-fill ${ratio > 70 ? 'over' : ''}" style="width:${ratio}%"></div></div>` : ''}
        ${mpLine}
        ${d.next_due_date ? `<div class="debt-rem-line">🔔 ${d.next_due_date} ${remAmtTxt} · 前一天+当天双提醒</div>` : ''}
        <div class="debt-card-btns">
          <button class="primary-btn" style="flex:1;padding:9px" onclick="openRepayModal(${d.id}, '${escapeHtml(d.name)}', ${d.due_amount})">${isCard ? `还下期 (${fmt(d.due_amount)})` : (hasMp ? `还月供 (${fmt(d.due_amount)})` : '还一笔')}</button>
          ${d.next_due_date ? `<button class="pill-btn" onclick="downloadDebtICS(${d.id})">📅 存日历</button>` : ''}
          <button class="pill-btn" onclick="editDebt(${d.id})">编辑</button>
          <button class="pill-btn danger-ghost" onclick="deleteDebt(${d.id})">删除</button>
        </div>
      </div>`;
  }).join('');
}

function renderTrendChart() {
  const data = STATE.trend || [];
  const maxVal = Math.max(100, ...data.map((d) => Math.max(d.expense, d.income)));
  const W = 440, H = 165, padL = 10, padR = 10, padT = 18, padB = 26;
  const gw = (W - padL - padR) / data.length;
  const bars = data.map((d, i) => {
    const x = padL + i * gw;
    const eh = Math.round((d.expense / maxVal) * (H - padT - padB));
    const ih = Math.round((d.income / maxVal) * (H - padT - padB));
    const showLbl = i % 2 === 0 || i === data.length - 1;
    return `
      <rect x="${x + 4}" y="${H - padB - eh}" width="8" height="${Math.max(2, eh)}" rx="4" fill="#f5b942" opacity="0.92"/>
      ${ih > 0 ? `<rect x="${x + 14}" y="${H - padB - ih}" width="8" height="${Math.max(2, ih)}" rx="4" fill="#34d399" opacity="0.9"/>` : ''}
      ${showLbl ? `<text x="${x + 11}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-size="9">${d.label}</text>` : ''}`;
  }).join('');
  document.getElementById('trendChart').innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="rgba(148,163,184,0.25)"/>${bars}
    </svg>`;
}

function setStatsPeriod(period) {
  STATS_PERIOD = period;
  document.querySelectorAll('#statsPeriodTabs .seg').forEach((b) => b.classList.toggle('active', b.dataset.period === period));
  renderPeriodStats();
}

function renderPeriodStats() {
  const txs = STATE.transactions || [];
  const today = STATE.today;
  const now = new Date();
  const dayOfWeek = (now.getDay() + 6) % 7; // Mon=0..Sun=6
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
  const mondayISO = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
  const monthPrefix = today.slice(0, 7);
  const yearPrefix = today.slice(0, 4);

  const labelMap = { today: '今日', week: '本周', month: '本月', year: '全年' };
  const lbl = labelMap[STATS_PERIOD] || '本月';

  const filtered = txs.filter((t) => {
    const d = (t.occurred_at || '').slice(0, 10);
    if (!d) return false;
    if (STATS_PERIOD === 'today') return d === today;
    if (STATS_PERIOD === 'week') return d >= mondayISO && d <= today;
    if (STATS_PERIOD === 'month') return d.startsWith(monthPrefix);
    if (STATS_PERIOD === 'year') return d.startsWith(yearPrefix);
    return true;
  });

  const exp = filtered.filter((t) => t.kind === 'expense').reduce((a, b) => a + b.amount, 0);
  const inc = filtered.filter((t) => t.kind === 'income').reduce((a, b) => a + b.amount, 0);
  const net = inc - exp;

  const expLbl = document.getElementById('kpiExpLbl');
  const incLbl = document.getElementById('kpiIncLbl');
  const netLbl = document.getElementById('kpiNetLbl');
  if (expLbl) expLbl.textContent = `${lbl}支出`;
  if (incLbl) incLbl.textContent = `${lbl}收入`;
  if (netLbl) netLbl.textContent = `${lbl}结余`;

  const expEl = document.getElementById('kpiPeriodExp');
  const incEl = document.getElementById('kpiPeriodInc');
  const netEl = document.getElementById('kpiPeriodNet');
  if (expEl) expEl.textContent = fmt(exp);
  if (incEl) incEl.textContent = fmt(inc);
  if (netEl) netEl.textContent = (net >= 0 ? '+' : '') + fmt(net);

  const catMap = {};
  for (const t of filtered) {
    if (t.kind === 'expense') catMap[t.category] = (catMap[t.category] || 0) + t.amount;
  }
  const cats = Object.entries(catMap)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => ({
      category, amount, ratio: exp > 0 ? Math.round((amount / exp) * 1000) / 10 : 0,
    }));
  renderDonutAndCats(cats, exp, lbl);
}

function renderDonutAndCats(catsInput = null, totalExpInput = null, periodLbl = '本月') {
  const cats = catsInput || STATE.categories || [];
  const totalExp = totalExpInput !== null ? totalExpInput : STATE.summary.month_expense;
  const donutEl = document.getElementById('donutChart');
  const barsEl = document.getElementById('categoryBars');
  if (!cats.length) { donutEl.innerHTML = `<div class="empty-state">${periodLbl}暂无支出</div>`; barsEl.innerHTML = ''; return; }
  const R = 48, C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = cats.map((c, idx) => {
    const seg = (c.ratio / 100) * C;
    const el = `<circle cx="64" cy="64" r="${R}" fill="none" stroke="${DONUT_COLORS[idx % DONUT_COLORS.length]}" stroke-width="14" stroke-dasharray="${seg} ${C}" stroke-dashoffset="${-offset}" transform="rotate(-90 64 64)"/>`;
    offset += seg; return el;
  }).join('');
  donutEl.innerHTML = `
    <svg viewBox="0 0 128 128" width="128" height="128">
      <circle cx="64" cy="64" r="${R}" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="14"/>${arcs}
      <text x="64" y="61" text-anchor="middle" fill="currentColor" font-size="11" font-weight="700">${periodLbl}支出</text>
      <text x="64" y="76" text-anchor="middle" fill="#f5b942" font-size="11" font-weight="800">¥${Math.round(totalExp)}</text>
    </svg>`;
  barsEl.innerHTML = cats.slice(0, 6).map((c, idx) => `
    <div class="cat-row">
      <div class="cat-row-top">
        <span>${CAT_ICONS[c.category] || '🧾'} ${escapeHtml(c.category)}</span>
        <strong class="num">${fmt(c.amount)} <span style="color:var(--muted);font-weight:500">(${c.ratio}%)</span></strong>
      </div>
      <div class="cat-bar-bg"><div class="cat-bar-fill" style="width:${c.ratio}%;background:${DONUT_COLORS[idx % DONUT_COLORS.length]}"></div></div>
    </div>`).join('');
}

function handleIngestResult(res) {
  showToast(res.title || '完成', res.summary || '');
  const banner = document.getElementById('reminderActionBanner');
  if (res.has_reminder && res.debt) {
    LAST_REMINDER_DEBT = res.debt;
    banner.innerHTML = `
      <div class="urgent-left">
        <div><strong>📅 已识别还款日：${escapeHtml(res.debt.name)}</strong></div>
        <div style="font-size:12px;color:var(--muted);margin-top:2px">点右侧一键写入苹果日历（前一天 ${res.reminder_date} 提醒）</div>
      </div>
      <button class="primary-btn" onclick="downloadSingleReminder()">存入日历</button>
    `;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
  refreshUI();
}

function runSim(text) {
  const res = StarEngine.ingestText(text, 'shortcut');
  handleIngestResult(res);
}

async function pasteFromClipboard() {
  try {
    const txt = await navigator.clipboard.readText();
    if (!txt || !txt.trim()) return showToast('剪贴板为空');
    handleIngestResult(StarEngine.ingestText(txt.trim(), 'shortcut'));
  } catch (_) {
    showToast('无法读取剪贴板', '请切到「指令」页直接粘贴测试文本');
  }
}

function submitOcrTest() {
  const txt = document.getElementById('ocrTestInput').value.trim();
  if (!txt) return showToast('请输入测试文本');
  const res = StarEngine.ingestText(txt, 'shortcut');
  const out = document.getElementById('ocrTestOutput');
  out.textContent = JSON.stringify(res, null, 2);
  out.classList.remove('hidden');
  handleIngestResult(res);
}

function copyBaseUrl() {
  const txt = document.getElementById('ingestBaseUrl').textContent;
  navigator.clipboard?.writeText(txt).then(() => showToast('已复制直连地址', txt));
}

function downloadCSV() { downloadFile(StarEngine.buildCSV(), `星记账_${STATE.today}.csv`, 'text/csv;charset=utf-8'); }
function downloadICS() { downloadFile(StarEngine.buildICS(), '星记账还款提醒.ics', 'text/calendar;charset=utf-8'); }
function downloadDebtICS(id) {
  const d = STATE.debts.find((x) => x.id === id);
  if (!d) return;
  downloadFile(StarEngine.buildICS(d), `${d.name}_还款提醒.ics`, 'text/calendar;charset=utf-8');
  showToast('📅 已生成日历提醒', `点打开即可把 ${d.name} 的前一天+当天提醒写入苹果日历`);
}
function downloadSingleReminder() {
  if (!LAST_REMINDER_DEBT) return;
  downloadFile(StarEngine.buildICS(LAST_REMINDER_DEBT), `${LAST_REMINDER_DEBT.name}_还款提醒.ics`, 'text/calendar;charset=utf-8');
  document.getElementById('reminderActionBanner').classList.add('hidden');
}
function downloadBackup() { downloadFile(StarEngine.exportBackupJSON(), `星记账备份_${STATE.today}.json`, 'application/json'); }
function handleImportFile(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try { StarEngine.importBackupJSON(r.result); showToast('✅ 备份已恢复'); refreshUI(); }
    catch (err) { showToast('恢复失败', err.message); }
  };
  r.readAsText(f);
}

// Modals
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
function populateTxModalFields() {
  const cats = CURRENT_KIND === 'income' ? STATE.meta.income_categories : STATE.meta.expense_categories;
  document.getElementById('txCategory').innerHTML = cats.map((c) => `<option value="${c}">${CAT_ICONS[c] || ''} ${c}</option>`).join('');
  document.getElementById('txDebtAccount').innerHTML = `<option value="">不关联负债</option>` +
    STATE.debts.map((d) => `<option value="${d.id}">${escapeHtml(d.name)} (欠${fmt(d.balance)})</option>`).join('');
  document.getElementById('txCategoryWrap').classList.toggle('hidden', CURRENT_KIND === 'debt_repay' || CURRENT_KIND === 'refund');
  document.getElementById('txPrepayWrap').classList.toggle('hidden', CURRENT_KIND !== 'expense');
  document.getElementById('txDebtWrap').classList.toggle('hidden', CURRENT_KIND === 'income' || CURRENT_KIND === 'refund');
}
function openQuickModal() {
  document.getElementById('txForm').reset();
  document.getElementById('txEditId').value = '';
  document.getElementById('txSource').value = 'manual';
  document.getElementById('txOccurredAt').value = toDateTimeLocal('');
  document.getElementById('txModalTitle').textContent = '记一笔';
  document.getElementById('txSubmitBtn').textContent = '保存到本机账本';
  document.getElementById('txOcrBanner')?.classList.add('hidden');
  document.getElementById('candidateAmtRow')?.classList.add('hidden');
  document.getElementById('txQuickPresets')?.classList.remove('hidden');
  CURRENT_KIND = 'expense';
  document.querySelectorAll('#txKindTabs .seg').forEach((b) => b.classList.toggle('active', b.dataset.kind === 'expense'));
  populateTxModalFields();
  document.getElementById('quickModal').classList.remove('hidden');
}

function openEditTxModal(id) {
  const tx = STATE.transactions.find((x) => x.id === id);
  if (!tx) return;
  document.getElementById('txForm').reset();
  document.getElementById('txEditId').value = tx.id;
  document.getElementById('txSource').value = tx.source || 'manual';
  document.getElementById('txOccurredAt').value = toDateTimeLocal(tx.occurred_at);
  document.getElementById('txModalTitle').textContent = '✏️ 修改这笔账目';
  document.getElementById('txSubmitBtn').textContent = '保存修改';
  document.getElementById('txOcrBanner')?.classList.add('hidden');
  document.getElementById('candidateAmtRow')?.classList.add('hidden');
  document.getElementById('txQuickPresets')?.classList.add('hidden');
  CURRENT_KIND = tx.kind === 'income' ? 'income' : (tx.kind === 'debt_repay' ? 'debt_repay' : 'expense');
  document.querySelectorAll('#txKindTabs .seg').forEach((b) => b.classList.toggle('active', b.dataset.kind === CURRENT_KIND));
  populateTxModalFields();
  document.getElementById('txAmount').value = tx.amount;
  const catSel = document.getElementById('txCategory');
  if (catSel && tx.category && Array.from(catSel.options).some((o) => o.value === tx.category)) {
    catSel.value = tx.category;
  }
  document.getElementById('txMerchant').value = tx.merchant || '';
  const pmEl = document.getElementById('txPayMethod');
  if (pmEl) pmEl.value = tx.payment_method || '';
  document.getElementById('txNote').value = tx.note || '';
  document.getElementById('txPrepay').checked = Boolean(tx.is_prepay);
  document.getElementById('quickModal').classList.remove('hidden');
}

function syncDebtFormMode() {
  const isCard = document.getElementById('debtType').value === 'credit_card';
  document.getElementById('ccFieldsRow')?.classList.toggle('hidden', !isCard);
  document.getElementById('loanFieldsRow')?.classList.toggle('hidden', isCard);
}
async function handleDebtScreenshotUpload(e) {
  const input = e.target;
  const file = input?.files?.[0];
  if (!file) return;
  input.value = '';

  const btn = document.getElementById('debtShotBtn');
  const statusEl = document.getElementById('debtOcrStatus');
  if (btn) btn.textContent = '📷 识别中…';
  if (statusEl) {
    statusEl.textContent = '🔍 正在本地识别信用卡/消费贷截图（提取总欠款、月供与还款日）…';
    statusEl.classList.remove('hidden');
  }

  try {
    const blob = await compressImageForOcr(file);
    const text = await recognizeImageText(blob, (msg) => {
      if (statusEl) statusEl.textContent = msg;
    });
    if (!text) {
      if (statusEl) statusEl.textContent = '未识别到文字，请换一张清晰的账单/还款计划截图。';
      showToast('未识别到文字');
      return;
    }

    const parsed = StarEngine.parseDebtScreenshot(text);
    const existing = STATE.debts.find((d) => d.name === parsed.name || d.name.includes(parsed.name) || parsed.name.includes(d.name));

    document.getElementById('debtForm').reset();
    document.getElementById('debtId').value = existing ? existing.id : '';
    document.getElementById('debtModalTitle').textContent = existing ? `更新负债 · ${existing.name}` : '📷 截图识别负债（确认保存）';
    document.getElementById('debtName').value = existing ? existing.name : parsed.name;
    document.getElementById('debtType').value = parsed.debt_type;
    syncDebtFormMode();
    if (parsed.debt_type === 'credit_card') {
      document.getElementById('debtBilled').value = parsed.monthly_payment || parsed.balance || (existing ? existing.monthly_payment : '');
      document.getElementById('debtUnbilled').value = parsed.unbilled_amount || (existing ? (existing.unbilled_amount || '') : '');
    } else {
      document.getElementById('debtBalance').value = parsed.balance || (existing ? existing.balance : '');
      document.getElementById('debtMonthlyPayment').value = parsed.monthly_payment || (existing && existing.monthly_payment > 0 ? existing.monthly_payment : '');
    }
    document.getElementById('debtLimit').value = parsed.credit_limit || (existing && existing.credit_limit > 0 ? existing.credit_limit : '');
    document.getElementById('debtDueDate').value = parsed.next_due_date || (existing ? (existing.next_due_date || '') : '');
    document.getElementById('debtRemindDays').value = existing ? (existing.remind_days_before ?? 1) : 1;
    document.getElementById('debtNote').value = existing ? (existing.note || parsed.note) : parsed.note;

    const tip = document.getElementById('debtModalOcrTip');
    if (tip) {
      tip.textContent = `📷 已自动填入识别结果，核对无误后点「保存负债账户」即可（也可微调任意数字）`;
      tip.classList.remove('hidden');
    }
    if (statusEl) statusEl.classList.add('hidden');
    document.getElementById('debtModal').classList.remove('hidden');
  } catch (err) {
    if (statusEl) statusEl.textContent = `识别失败：${err.message || '请确认服务运行中'}`;
    showToast('负债截图识别失败', err.message || '');
  } finally {
    if (btn) btn.textContent = '📷 截图录入负债';
  }
}

function openDebtModal() {
  document.getElementById('debtForm').reset();
  document.getElementById('debtId').value = '';
  document.getElementById('debtModalTitle').textContent = '添加负债账户';
  document.getElementById('debtModalOcrTip')?.classList.add('hidden');
  syncDebtFormMode();
  document.getElementById('debtModal').classList.remove('hidden');
}
function editDebt(id) {
  const d = STATE.debts.find((x) => x.id === id);
  if (!d) return;
  document.getElementById('debtId').value = d.id;
  document.getElementById('debtModalTitle').textContent = `编辑负债 · ${d.name}`;
  document.getElementById('debtModalOcrTip')?.classList.add('hidden');
  document.getElementById('debtName').value = d.name;
  document.getElementById('debtType').value = d.debt_type;
  syncDebtFormMode();
  if (d.debt_type === 'credit_card') {
    document.getElementById('debtBilled').value = d.monthly_payment > 0 ? d.monthly_payment : d.balance;
    document.getElementById('debtUnbilled').value = d.unbilled_amount > 0 ? d.unbilled_amount : '';
  } else {
    document.getElementById('debtBalance').value = d.balance;
    document.getElementById('debtMonthlyPayment').value = d.monthly_payment > 0 ? d.monthly_payment : '';
  }
  document.getElementById('debtLimit').value = d.credit_limit || '';
  document.getElementById('debtDueDate').value = d.next_due_date || '';
  document.getElementById('debtRemindDays').value = d.remind_days_before ?? 1;
  document.getElementById('debtNote').value = d.note || '';
  document.getElementById('debtModal').classList.remove('hidden');
}
function openRepayModal(id, name, bal) {
  document.getElementById('repayDebtId').value = id;
  document.getElementById('repayTitle').textContent = `还一笔 · ${name}`;
  document.getElementById('repayAmount').value = bal > 0 ? bal : '';
  document.getElementById('repayModal').classList.remove('hidden');
}
function openMergeModal(txId, merchant) {
  document.getElementById('mergeTxId').value = txId;
  document.getElementById('mergeTitle').textContent = `抵扣退款 · ${merchant}`;
  document.getElementById('mergeAmount').value = '';
  document.getElementById('mergeModal').classList.remove('hidden');
}
function deleteTx(id) { StarEngine.deleteTx(id); showToast('已删除'); refreshUI(); }
function unmergeTx(id) { StarEngine.unmergeRefund(id); showToast('已拆分退款'); refreshUI(); }
function deleteDebt(id) { if (!confirm('确定删除该负债账户？')) return; StarEngine.deleteDebt(id); showToast('已删除负债账户'); refreshUI(); }
function confirmResetData() { if (!confirm('确定清空演示账单与负债，从零开始记录你的真实账本吗？')) return; StarEngine.resetAll(); showToast('已清空账本'); refreshUI(); }
function seedDemo() { StarEngine.seedDemo(); showToast('已加载演示数据'); refreshUI(); }

// Events
document.getElementById('themeBtn').addEventListener('click', () => {
  const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
  StarEngine.updateSettings({ theme: next });
  refreshUI();
});
document.getElementById('refreshInsightBtn')?.addEventListener('click', () => {
  const aiEl = document.getElementById('aiInsightText');
  if (aiEl) aiEl.textContent = StarEngine.generateOfflineInsight();
  showToast('✨ 已刷新今日财商简评');
});
document.querySelectorAll('#txFilters .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#txFilters .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    ACTIVE_FILTER = btn.dataset.filter;
    renderFilteredLedger();
  });
});
document.querySelectorAll('#txKindTabs .seg').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#txKindTabs .seg').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    CURRENT_KIND = btn.dataset.kind;
    populateTxModalFields();
  });
});
document.getElementById('txForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const editId = document.getElementById('txEditId').value;
  const payload = {
    kind: CURRENT_KIND,
    amount: parseFloat(document.getElementById('txAmount').value),
    category: document.getElementById('txCategory').value,
    merchant: document.getElementById('txMerchant').value.trim(),
    payment_method: (document.getElementById('txPayMethod')?.value || '').trim(),
    note: document.getElementById('txNote').value.trim(),
    is_prepay: document.getElementById('txPrepay').checked,
    debt_account_id: document.getElementById('txDebtAccount').value || null,
    source: document.getElementById('txSource').value || 'manual',
    occurred_at: fromDateTimeLocal(document.getElementById('txOccurredAt').value),
  };
  if (editId) {
    StarEngine.updateTx(editId, payload);
    closeModal('quickModal');
    showToast('✅ 账目已修改');
    refreshUI();
    return;
  }
  const res = StarEngine.addManualTx(payload);
  closeModal('quickModal');
  if (res.action === 'refund_merged') showToast('⚡ 已自动抵扣合并退款', `实付净额已更新为 ${fmt(res.transaction.amount)}`);
  else showToast('✅ 已保存到本机账本');
  refreshUI();
});
document.getElementById('debtForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const due = document.getElementById('debtDueDate').value;
  const rawId = document.getElementById('debtId').value;
  const dtype = document.getElementById('debtType').value;
  const isCard = dtype === 'credit_card';
  const billed = parseFloat(document.getElementById('debtBilled').value || 0);
  const unbilled = parseFloat(document.getElementById('debtUnbilled').value || 0);
  const loanBal = parseFloat(document.getElementById('debtBalance').value || 0);
  const loanMp = parseFloat(document.getElementById('debtMonthlyPayment').value || 0);
  StarEngine.saveDebt({
    id: rawId ? Number(rawId) : null,
    name: document.getElementById('debtName').value.trim(),
    debt_type: dtype,
    balance: isCard ? (billed + unbilled) : loanBal,
    monthly_payment: isCard ? billed : loanMp,
    unbilled_amount: isCard ? unbilled : 0,
    credit_limit: parseFloat(document.getElementById('debtLimit').value || 0),
    next_due_date: due || null,
    due_day: due ? parseInt(due.split('-')[2], 10) : null,
    remind_days_before: parseInt(document.getElementById('debtRemindDays').value || 1, 10),
    note: document.getElementById('debtNote').value.trim(),
  });
  closeModal('debtModal');
  showToast('💳 负债账户已保存', isCard ? '下期账单与未出账单已同步更新' : '总欠款与固定月供已同步更新');
  refreshUI();
});
document.getElementById('repayForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const res = StarEngine.repayDebt(
    document.getElementById('repayDebtId').value,
    parseFloat(document.getElementById('repayAmount').value),
    document.getElementById('repayNote').value.trim(),
    document.getElementById('repayAdvanceMonth').checked,
  );
  closeModal('repayModal');
  if (res.ok) showToast('🎉 还款已记录', `剩余总欠款 ${fmt(res.debt.balance)}${res.debt.next_due_date ? ` · 下期还款日 ${res.debt.next_due_date}` : ''}`);
  refreshUI();
});
document.getElementById('mergeForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const res = StarEngine.mergeRefund(
    document.getElementById('mergeTxId').value,
    parseFloat(document.getElementById('mergeAmount').value),
    document.getElementById('mergeNote').value.trim(),
  );
  closeModal('mergeModal');
  if (res.ok) showToast('⚡ 退款合并成功', `原付 ${fmt(res.transaction.original_amount)} − 退 ${fmt(res.transaction.refunded_amount)} = 实付 ${fmt(res.transaction.amount)}`);
  refreshUI();
});
document.getElementById('budgetForm').addEventListener('submit', (e) => {
  e.preventDefault();
  StarEngine.updateSettings({
    owner_name: document.getElementById('setOwner').value.trim(),
    daily_budget: parseFloat(document.getElementById('setDailyBudget').value || 150),
    monthly_budget: parseFloat(document.getElementById('setMonthlyBudget').value || 4500),
  });
  showToast('✅ 预算设置已保存');
  refreshUI();
});
document.querySelectorAll('.modal-backdrop').forEach((el) => {
  el.addEventListener('click', (e) => { if (e.target === el) el.classList.add('hidden'); });
});

async function forceCheckUpdate() {
  showToast('↻ 正在检查最新功能…', '你的账本数据保存在手机本地，更新不会丢失');
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update()));
    }
  } catch (_) {}
  const sep = window.location.search ? '&' : '?';
  window.location.replace(window.location.pathname + window.location.search + sep + '_r=' + Date.now());
}

// Register Service Worker (Network-First: 联网优先拉最新版，断网自动回退缓存)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    reg.update().catch(() => {});
  }).catch(() => {});
}

// Sync any silent background Shortcut entries (only on LAN/tunnel server; skipped on static GitHub Pages)
async function syncSilentInbox() {
  if (location.hostname.endsWith('github.io')) return;
  try {
    const resp = await fetch('./api/inbox', { cache: 'no-store' });
    if (!resp.ok) return;
    const data = await resp.json();
    const items = data.items || [];
    if (!items.length) return;
    let maxId = 0;
    let lastRes = null;
    let failedText = '';
    for (const it of items) {
      if (it.id > maxId) maxId = it.id;
      if (it.text && it.text.trim()) {
        const res = StarEngine.ingestText(it.text.trim(), 'shortcut');
        lastRes = res;
        if (!res.ok) failedText = it.text.trim();
      }
    }
    if (maxId > 0) {
      fetch('./api/inbox/ack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ max_id: maxId }),
      }).catch(() => {});
    }
    refreshUI();
    if (failedText) {
      openParsedConfirmModal(failedText, 'shortcut');
      return;
    }
    if (items.length === 1 && lastRes) {
      const txDate = lastRes.transaction?.occurred_at ? `（${lastRes.transaction.occurred_at.slice(5, 16)}）` : '';
      showToast(`⚡ 已同步静默记账${txDate}`, `${lastRes.title || ''} · ${lastRes.summary || ''}`);
    } else if (items.length > 1) {
      showToast(`⚡ 已同步 ${items.length} 笔静默记账`, '已按截图支付时间归档到「账单」页');
    }
  } catch (_) {}
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncSilentInbox();
});

let AUTH_MODE = 'login';

function updateAccountBadge(statusTxt = '') {
  const btn = document.getElementById('accountBtn');
  if (!btn || !window.StarCloud) return;
  const u = StarCloud.getUser();
  if (u) {
    const shortName = (u.email || '已登录').split('@')[0].slice(0, 8);
    btn.textContent = statusTxt || `☁️ ${shortName}`;
  } else {
    btn.textContent = '👤 登录云同步';
  }
}

window.onCloudSyncState = (st) => {
  if (st === 'synced') updateAccountBadge();
};

function setAuthMode(mode) {
  AUTH_MODE = mode;
  document.querySelectorAll('#authModeTabs .seg').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  const btn = document.getElementById('authSubmitBtn');
  if (btn) btn.textContent = mode === 'signup' ? '注册新账号并开启云同步' : '登录并同步云端账本';
  document.getElementById('authErrorMsg')?.classList.add('hidden');
}

function openAuthModal() {
  const u = window.StarCloud ? StarCloud.getUser() : null;
  document.getElementById('authLoggedOutView')?.classList.toggle('hidden', Boolean(u));
  document.getElementById('authLoggedInView')?.classList.toggle('hidden', !u);
  if (u) {
    const em = document.getElementById('authUserEmail');
    if (em) em.textContent = u.email || u.id;
  } else {
    setAuthMode('login');
  }
  document.getElementById('authModal')?.classList.remove('hidden');
}

async function syncAfterAuth(user) {
  StarEngine.setUserScope(user.id);
  updateAccountBadge('☁️ 同步中…');
  try {
    const pulled = await StarCloud.pullVault();
    if (pulled.ok && pulled.hasCloud) {
      StarEngine.saveStore(pulled.payload, true);
      showToast('☁️ 云端账本已同步', `欢迎回来，${user.email}`);
    } else {
      const localStore = StarEngine.loadStore();
      await StarCloud.pushVault(localStore);
      showToast('☁️ 已创建专属云端账本', '后续每次记账自动加密云同步');
    }
  } catch (err) {
    showToast('云同步提示', err.message || '将先使用本地账本');
  }
  updateAccountBadge();
  refreshUI();
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  const errEl = document.getElementById('authErrorMsg');
  const btn = document.getElementById('authSubmitBtn');
  errEl?.classList.add('hidden');
  if (btn) btn.disabled = true;
  try {
    if (AUTH_MODE === 'signup') {
      const res = await StarCloud.signUp(email, password);
      if (res.needsConfirm) {
        if (errEl) {
          errEl.style.color = 'var(--green)';
          errEl.textContent = '✅ 注册成功！请去邮箱点击确认链接后再回到这里登录。';
          errEl.classList.remove('hidden');
        }
        return;
      }
      closeModal('authModal');
      await syncAfterAuth(res.user);
    } else {
      const res = await StarCloud.signIn(email, password);
      closeModal('authModal');
      await syncAfterAuth(res.user);
    }
  } catch (err) {
    if (errEl) {
      errEl.style.color = 'var(--coral)';
      errEl.textContent = err.message || '操作失败，请重试';
      errEl.classList.remove('hidden');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function manualCloudSync() {
  const u = StarCloud.getUser();
  if (!u) return;
  try {
    const store = StarEngine.loadStore();
    const r = await StarCloud.pushVault(store);
    if (r.ok) showToast('☁️ 同步成功', '最新账目已安全存入你的专属云端');
    else showToast('同步失败', '请检查网络后重试');
  } catch (err) {
    showToast('同步失败', err.message || '');
  }
}

async function handleSignOut() {
  await StarCloud.signOut();
  closeModal('authModal');
  updateAccountBadge();
  refreshUI();
  showToast('已退出登录', '可随时登录另一个账号，数据完全隔离');
}

function hideBootSplash() {
  const sp = document.getElementById('bootSplash');
  if (sp && !sp.classList.contains('done')) {
    sp.classList.add('done');
    setTimeout(() => sp.remove(), 280);
  }
}

// Handle iPhone Shortcut deep-link: /?ingest=<URL-encoded OCR text>
(async function checkShortcutIngest() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('ingest') || params.get('text') || params.get('ocr_text');

  if (window.StarCloud) {
    const u = StarCloud.getUser();
    if (u) {
      StarEngine.setUserScope(u.id);
      updateAccountBadge();
      if (!raw) {
        StarCloud.pullVault().then((pulled) => {
          if (pulled.ok && pulled.hasCloud) {
            StarEngine.saveStore(pulled.payload, true);
            refreshUI();
          }
        }).catch(() => {});
      }
    } else {
      updateAccountBadge();
    }
  }

  if (raw && raw.trim()) {
    window.history.replaceState({}, document.title, window.location.pathname);
    const res = StarEngine.ingestText(raw.trim(), 'shortcut');
    refreshUI();
    hideBootSplash();
    if (res.ok) {
      const txDate = res.transaction?.occurred_at ? `（${res.transaction.occurred_at.slice(5, 16)}）` : '';
      showToast(`⚡ 已自动入账${txDate}`, `${res.title || ''} · ${res.summary || ''}（点记录「编辑」可修改）`);
      if (res.has_reminder && res.debt) handleIngestResult(res);
    } else {
      openParsedConfirmModal(raw.trim(), 'shortcut');
    }
    return;
  }
  if (params.has('_r')) {
    window.history.replaceState({}, document.title, window.location.pathname);
  }
  refreshUI();
  hideBootSplash();
  syncSilentInbox();
})();
