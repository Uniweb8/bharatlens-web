/**
 * BharatLens HQ — Official AI Support Chatbot Widget (v1.0)
 * - Powered securely via Cloudflare Worker (/api/chat -> Gemini 2.5 Flash; ZERO API keys in frontend!)
 * - Auto-Language Match (English, Hindi, Hinglish, all regional languages)
 * - Sleek animated Navy + Gold floating launcher, typing dots, Markdown point-wise renderer,
 *   Quick-Action Chips & Direct In-Chat Grievance Filing (instant Reference ID + Auto-Email!)
 */
(function (window, document) {
  'use strict';
  if (window.__BL_CHATBOT_INIT__) return;
  window.__BL_CHATBOT_INIT__ = true;

  const style = document.createElement('style');
  style.textContent = `
    @keyframes blPopIn { from { opacity:0; transform:translateY(18px) scale(0.94); } to { opacity:1; transform:translateY(0) scale(1); } }
    @keyframes blPulseRing { 0% { box-shadow:0 0 0 0 rgba(250,204,21,0.55); } 70% { box-shadow:0 0 0 12px rgba(250,204,21,0); } 100% { box-shadow:0 0 0 0 rgba(250,204,21,0); } }
    @keyframes blDot { 0%,80%,100%{transform:scale(0.6);opacity:0.4;} 40%{transform:scale(1);opacity:1;} }
    #bl-chat-fab { position:fixed; right:20px; bottom:20px; z-index:9998; width:56px; height:56px; border-radius:50%; border:2px solid #FACC15; background:linear-gradient(135deg,#0B2545,#1E3A5F); color:#FACC15; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 8px 24px rgba(11,37,69,0.35); animation:blPulseRing 2.6s infinite; transition:transform .2s ease; }
    #bl-chat-fab:hover { transform:scale(1.08); }
    #bl-chat-fab svg { width:26px; height:26px; }
    #bl-chat-box { position:fixed; right:20px; bottom:86px; z-index:9999; width:365px; max-width:calc(100vw - 24px); height:520px; max-height:calc(100vh - 110px); background:#FFF; border:1.5px solid #CBD5E1; border-radius:16px; box-shadow:0 18px 48px rgba(11,37,69,0.28); display:none; flex-direction:column; overflow:hidden; font-family:'Plus Jakarta Sans','Noto Sans Devanagari',sans-serif; animation:blPopIn .22s ease-out; }
    #bl-chat-box.open { display:flex; }
    .blc-head { background:linear-gradient(135deg,#0B2545,#163B6B); color:#FFF; padding:13px 16px; display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #FACC15; }
    .blc-title { font-weight:800; font-size:14.5px; display:flex; align-items:center; gap:8px; }
    .blc-dot { width:9px; height:9px; border-radius:50%; background:#10B981; box-shadow:0 0 8px #10B981; }
    .blc-sub { font-size:11px; color:#CBD5E1; margin-top:2px; }
    .blc-close { background:rgba(255,255,255,0.14); border:none; color:#FFF; width:28px; height:28px; border-radius:50%; font-size:18px; cursor:pointer; line-height:1; }
    .blc-msgs { flex:1; overflow-y:auto; padding:14px; background:#F8FAFC; display:flex; flex-direction:column; gap:10px; }
    .blc-m { max-width:88%; padding:10px 13px; border-radius:12px; font-size:13px; line-height:1.52; word-wrap:break-word; }
    .blc-m.bot { align-self:flex-start; background:#FFF; color:#0F172A; border:1px solid #E2E8F0; border-bottom-left-radius:4px; box-shadow:0 2px 8px rgba(15,23,42,0.04); }
    .blc-m.user { align-self:flex-end; background:#0B2545; color:#FFF; border-bottom-right-radius:4px; }
    .blc-m ul { margin:6px 0 2px 16px; padding:0; } .blc-m li { margin-bottom:4px; }
    .blc-m a { color:#0B5ED7; font-weight:700; text-decoration:underline; }
    .blc-chips { display:flex; flex-wrap:wrap; gap:6px; padding:8px 12px; background:#FFF; border-top:1px solid #E2E8F0; }
    .blc-chip { font-size:11.5px; font-weight:700; background:#EFF6FF; color:#1E3A8A; border:1px solid #BFDBFE; border-radius:99px; padding:5px 10px; cursor:pointer; transition:all .15s; }
    .blc-chip:hover { background:#0B2545; color:#FACC15; border-color:#0B2545; }
    .blc-form { display:flex; gap:8px; padding:10px 12px; background:#FFF; border-top:1px solid #E2E8F0; }
    .blc-inp { flex:1; border:1.5px solid #CBD5E1; border-radius:99px; padding:9px 14px; font-size:13px; outline:none; font-family:inherit; }
    .blc-inp:focus { border-color:#0B2545; }
    .blc-send { background:#0B2545; color:#FACC15; border:none; border-radius:99px; padding:0 16px; font-weight:800; font-size:13px; cursor:pointer; }
    .blc-typing span { display:inline-block; width:7px; height:7px; border-radius:50%; background:#64748B; margin:0 2px; animation:blDot 1.2s infinite; }
    .blc-typing span:nth-child(2){animation-delay:.2s;} .blc-typing span:nth-child(3){animation-delay:.4s;}
    .blc-grv-btn { margin-top:8px; display:inline-block; background:#D97706; color:#FFF; border:none; padding:7px 12px; border-radius:7px; font-size:12px; font-weight:800; cursor:pointer; }
    .blc-grv-card { background:#FFFBEB; border:1.5px solid #F59E0B; border-radius:10px; padding:11px; margin-top:4px; }
    .blc-grv-card input, .blc-grv-card textarea { width:100%; margin-bottom:7px; padding:7px 9px; border:1px solid #CBD5E1; border-radius:6px; font-size:12.5px; font-family:inherit; }
  `;
  document.head.appendChild(style);

  const fab = document.createElement('button');
  fab.id = 'bl-chat-fab';
  fab.setAttribute('aria-label', 'BharatLens HQ AI Support');
  fab.title = 'BharatLens HQ AI Support';
  fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';

  const box = document.createElement('div');
  box.id = 'bl-chat-box';
  box.innerHTML = `
    <div class="blc-head">
      <div>
        <div class="blc-title"><span class="blc-dot"></span> BharatLens HQ AI Support</div>
        <div class="blc-sub">Hindi • English • Hinglish • Instant Help</div>
      </div>
      <button type="button" class="blc-close" id="blc-close-btn">&times;</button>
    </div>
    <div class="blc-msgs" id="blc-msgs"></div>
    <div class="blc-chips">
      <button type="button" class="blc-chip" data-q="What ₹5 and ₹19 PDF reports are available right now?">🔥 ₹5 / ₹19 PDFs</button>
      <button type="button" class="blc-chip" data-q="How does Quick Payment and PDF download work?">💳 Payment Help</button>
      <button type="button" class="blc-chip" data-action="grievance">📝 File Grievance</button>
    </div>
    <form class="blc-form" id="blc-form">
      <input class="blc-inp" id="blc-inp" type="text" placeholder="Ask in Hindi, English or Hinglish..." autocomplete="off" />
      <button class="blc-send" type="submit">Send</button>
    </form>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(box);

  const msgsEl = document.getElementById('blc-msgs');
  const inpEl = document.getElementById('blc-inp');
  const history = [];

  function fmt(text) {
    let s = String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    const lines = s.split('\n');
    let out = '', inList = false;
    for (const ln of lines) {
      const m = ln.match(/^\s*[-•*]\s+(.*)$/);
      if (m) {
        if (!inList) { out += '<ul>'; inList = true; }
        out += '<li>' + m[1] + '</li>';
      } else {
        if (inList) { out += '</ul>'; inList = false; }
        if (ln.trim()) out += '<div>' + ln + '</div>';
      }
    }
    if (inList) out += '</ul>';
    return out;
  }

  function addMsg(role, htmlOrText, isRawHtml) {
    const d = document.createElement('div');
    d.className = 'blc-m ' + role;
    d.innerHTML = isRawHtml ? htmlOrText : fmt(htmlOrText);
    msgsEl.appendChild(d);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return d;
  }

  function openInChatGrievance() {
    const id = 'grv_' + Date.now();
    const card = addMsg('bot', `
      <div class="blc-grv-card" id="${id}">
        <div style="font-weight:800;color:#0B2545;margin-bottom:6px;">📝 Direct Grievance / Support Ticket</div>
        <input id="${id}_name" type="text" placeholder="Your Name *" />
        <input id="${id}_email" type="email" placeholder="Your Email Address *" />
        <input id="${id}_order" type="text" placeholder="Order / Razorpay Payment ID (Optional)" />
        <textarea id="${id}_msg" rows="2" placeholder="Describe your issue (min 10 chars) *"></textarea>
        <button type="button" class="blc-grv-btn" id="${id}_btn" style="width:100%;">Submit &amp; Get Reference ID →</button>
      </div>`, true);
    document.getElementById(id + '_btn').addEventListener('click', async function () {
      const btn = this;
      const name = document.getElementById(id + '_name').value.trim();
      const email = document.getElementById(id + '_email').value.trim();
      const orderId = document.getElementById(id + '_order').value.trim();
      const message = document.getElementById(id + '_msg').value.trim();
      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
        alert('Please enter valid Name, Email, and Issue (min 10 characters).');
        return;
      }
      btn.disabled = true; btn.textContent = 'Registering Ticket...';
      try {
        const res = await fetch('https://bharatlenshq.com/api/submit-grievance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, orderId, category: 'AI Chatbot Escalation', message })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Failed');
        card.innerHTML = `<div style="color:#065F46;font-weight:800;">✅ Ticket Registered!</div><div>Reference ID: <strong>${data.referenceId}</strong></div><div style="font-size:12px;margin-top:4px;">Confirmation email sent to <strong>${email}</strong> &amp; our support desk.</div>`;
      } catch (err) {
        btn.disabled = false; btn.textContent = 'Retry Submit →';
        alert('Error: ' + err.message);
      }
    });
  }

  async function sendMessage(text) {
    addMsg('user', text);
    const typing = addMsg('bot', '<div class="blc-typing"><span></span><span></span><span></span></div>', true);
    try {
      const res = await fetch('https://bharatlenshq.com/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, messages: history.slice(-6) })
      });
      const data = await res.json();
      typing.remove();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Busy');
      history.push({ role: 'user', text });
      history.push({ role: 'assistant', text: data.reply });
      const msgNode = addMsg('bot', data.reply);
      if (data.suggestGrievance) {
        const gb = document.createElement('button');
        gb.type = 'button';
        gb.className = 'blc-grv-btn';
        gb.textContent = '📝 File Grievance Ticket Now';
        gb.onclick = openInChatGrievance;
        msgNode.appendChild(gb);
      }
    } catch (e) {
      typing.remove();
      addMsg('bot', 'Sorry, AI support is temporarily busy. You can file a ticket directly at https://bharatlenshq.com/grievance.html or email contact@bharatlenshq.com.');
    }
  }

  let greeted = false;
  fab.addEventListener('click', function () {
    box.classList.toggle('open');
    if (box.classList.contains('open') && !greeted) {
      greeted = true;
      addMsg('bot', '**नमस्ते! Welcome to BharatLens HQ Support 👋**\n- मैं **Hindi, English और Hinglish** में आपकी मदद कर सकता हूँ।\n- ₹5 / ₹19 PDF रिपोर्ट्स, 35% ऑफर, पेमेंट या शिकायत — कुछ भी पूछिए!');
    }
    if (box.classList.contains('open')) inpEl.focus();
  });
  document.getElementById('blc-close-btn').addEventListener('click', function () { box.classList.remove('open'); });
  box.querySelectorAll('.blc-chip').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.dataset.action === 'grievance') openInChatGrievance();
      else if (btn.dataset.q) sendMessage(btn.dataset.q);
    });
  });
  document.getElementById('blc-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const t = inpEl.value.trim();
    if (!t) return;
    inpEl.value = '';
    sendMessage(t);
  });
})(window, document);
