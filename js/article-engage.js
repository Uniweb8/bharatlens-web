/* BharatLens HQ — Interactive Article Engagement Engine (v1.0)
 * 1) Free 1-Click Printable/Saveable Key-Stats Cheat-Sheet (Lead Magnet — ₹0)
 * 2) Interactive 3-Question Strategic IQ Quiz (Dwell Time Booster for SEO & AdSense)
 */
(function () {
  const articleEl = document.querySelector('article');
  if (!articleEl) return;
  const title = (document.querySelector('h1')?.textContent || 'BharatLens HQ Report').trim();
  const cat = (document.querySelector('.cat')?.textContent || 'STRATEGIC INTELLIGENCE').trim();
  const bodyText = articleEl.innerText || '';
  const nums = (bodyText.match(/(?:₹[\d,\.]+\s*(?:Cr|Crore|Lakh Crore)|\$[\d,\.]+\s*(?:B|Billion|M|Million|Trillion)|\d+(?:\.\d+)?\s*(?:km|GW|MW|MMT|Million|Billion|%))/gi) || [])
    .filter((v, i, a) => a.indexOf(v) === i).slice(0, 4);

  // 1. FREE Lead-Magnet Bar (1-Click Printable Key-Stats Cheat-Sheet — ₹0)
  const freeBox = document.createElement('div');
  freeBox.style.cssText = 'margin:20px 0 24px;padding:16px 20px;border-radius:12px;background:linear-gradient(135deg,#ECFDF5,#F0FDF4);border:1.5px solid #6EE7B7;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;';
  freeBox.innerHTML =
    '<div>' +
      '<div style="font-size:11.5px;font-weight:800;color:#047857;letter-spacing:.6px;text-transform:uppercase;">🎁 FREE READER RESOURCE • ₹0 INSTANT ACCESS</div>' +
      '<div style="font-size:15px;font-weight:800;color:#0B2545;margin-top:2px;">Save or Print This Report\'s 1-Page Executive Cheat-Sheet</div>' +
    '</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" id="bl-free-sheet-btn" style="background:#059669;color:#fff;border:none;padding:9px 15px;border-radius:8px;font-weight:800;font-size:13px;cursor:pointer;">📄 Free 1-Page Cheat-Sheet</button>' +
      '<a href="/tracker.html" style="background:#1D4ED8;color:#fff;text-decoration:none;padding:9px 13px;border-radius:8px;font-weight:800;font-size:13px;">📊 Live Tracker</a>' +
      '<a href="/compare.html" style="background:#B45309;color:#fff;text-decoration:none;padding:9px 13px;border-radius:8px;font-weight:800;font-size:13px;">⚔️ India vs World</a>' +
      '<a href="/tools.html" style="background:#0B2545;color:#fff;text-decoration:none;padding:9px 13px;border-radius:8px;font-weight:800;font-size:13px;">🧮 ₹⇄$</a>' +
    '</div>';
  const h1 = articleEl.querySelector('h1');
  if (h1 && h1.nextElementSibling) h1.nextElementSibling.insertAdjacentElement('afterend', freeBox);

  document.getElementById('bl-free-sheet-btn')?.addEventListener('click', function () {
    const w = window.open('', '_blank', 'width=820,height=900');
    if (!w) { window.print(); return; }
    const pills = nums.length ? nums.map(n => '<span style="display:inline-block;background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;padding:6px 12px;border-radius:8px;font-weight:800;margin:4px;">' + n + '</span>').join('') : '<span style="color:#475569;">Verified Primary-Source Intelligence</span>';
    const paras = Array.from(articleEl.querySelectorAll('p')).slice(0, 4).map(p => '<p style="margin:10px 0;font-size:14px;color:#1E293B;line-height:1.65;">' + p.textContent + '</p>').join('');
    w.document.write(
      '<!DOCTYPE html><html><head><title>FREE Cheat-Sheet — ' + title + '</title>' +
      '<style>body{font-family:Segoe UI,Arial,sans-serif;max-width:740px;margin:28px auto;padding:24px;color:#0F172A;}' +
      '.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0B2545;padding-bottom:12px;margin-bottom:18px;}' +
      '.btn{background:#0B2545;color:#fff;border:none;padding:10px 18px;border-radius:8px;font-weight:700;cursor:pointer;}@media print{.btn{display:none;}}</style></head><body>' +
      '<div class="hdr"><div><strong style="font-size:18px;color:#0B2545;">BHARAT LENS HQ</strong><div style="font-size:12px;color:#64748B;">bharatlenshq.com • FREE Executive Cheat-Sheet</div></div>' +
      '<button class="btn" onclick="window.print()">Print / Save as PDF</button></div>' +
      '<div style="font-size:12px;font-weight:800;color:#D97706;">' + cat + '</div>' +
      '<h1 style="font-size:24px;color:#0B2545;margin:6px 0 14px;">' + title + '</h1>' +
      '<div style="margin-bottom:14px;">' + pills + '</div>' + paras +
      '<div style="margin-top:22px;padding:12px 14px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;font-size:12.5px;color:#334155;">Want the full 6-page Global Intelligence Dossier? Visit <strong>bharatlenshq.com/#store</strong> (Flat 35% OFF Launch Offer).</div>' +
      '</body></html>'
    );
    w.document.close();
  });

  // 2. Interactive 3-Question Strategic IQ Quiz (Dwell Time Booster)
  const keyMetric = nums[0] || 'Multi-Billion Dollar Scale';
  const questions = [
    {
      q: 'Which primary verification standard underpins BharatLens HQ reports on ' + cat + '?',
      opts: ['Official primary sources (PIB, ISRO, RBI, MoD, IMF)', 'Unverified social media rumors', 'Anonymous blog speculation'],
      ans: 0
    },
    {
      q: 'Which headline benchmark is highlighted in this report?',
      opts: [keyMetric, 'Zero capital allocation', 'Discontinued legacy pilot'],
      ans: 0
    },
    {
      q: 'Why does BharatLens HQ present budgets in both INR Crore and USD Billion?',
      opts: ['To benchmark India\'s strategic scale for both Indian & global analysts', 'Only for currency trading', 'Because INR figures are unavailable'],
      ans: 0
    }
  ];

  const quizBox = document.createElement('section');
  quizBox.style.cssText = 'margin:28px 0;padding:22px;border-radius:14px;background:#F8FAFC;border:1.5px solid #CBD5E1;';
  quizBox.innerHTML =
    '<div style="font-size:12px;font-weight:800;color:#1D4ED8;letter-spacing:.6px;text-transform:uppercase;margin-bottom:4px;">🧠 INTERACTIVE CHECK • 60-SECOND STRATEGIC IQ QUIZ</div>' +
    '<h3 style="font-family:Outfit,sans-serif;font-size:20px;color:#0B2545;margin:0 0 14px;">Test Your Takeaways from This Report</h3>' +
    '<div id="bl-quiz-body"></div>' +
    '<div id="bl-quiz-res" style="display:none;margin-top:14px;padding:14px;border-radius:10px;background:#ECFDF5;border:1px solid #10B981;color:#065F46;font-weight:800;"></div>';

  const cta = articleEl.querySelector('.cta, .cta-box');
  if (cta) cta.insertAdjacentElement('beforebegin', quizBox);
  else articleEl.appendChild(quizBox);

  // 3. Sunday Intelligence Brief 1-Click Signup Strip (Cloudflare KV ₹0/mo)
  const briefBox = document.createElement('section');
  briefBox.style.cssText = 'margin:24px 0;padding:20px 22px;border-radius:14px;background:linear-gradient(135deg,#0B2545,#173F73);color:#fff;';
  briefBox.innerHTML =
    '<div style="font-size:11.5px;font-weight:800;color:#FACC15;letter-spacing:.7px;text-transform:uppercase;">📬 BHARATLENS SUNDAY INTELLIGENCE BRIEF • FREE</div>' +
    '<div style="font-size:18px;font-weight:800;margin:4px 0 8px;">Get 1 Verified 3-Min Strategic Brief + Free CSV/Infographic Every Sunday</div>' +
    '<form id="bl-art-brief-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
      '<input id="bl-art-brief-email" type="email" required placeholder="Enter your email..." style="flex:1 1 220px;padding:10px 14px;border-radius:8px;border:none;font-size:14px;font-weight:600;" />' +
      '<button type="submit" style="background:#FACC15;color:#0B2545;border:none;padding:10px 18px;border-radius:8px;font-weight:900;font-size:13.5px;cursor:pointer;">Join Free Brief →</button>' +
    '</form>' +
    '<div id="bl-art-brief-msg" style="font-size:12.5px;color:#A7F3D0;font-weight:700;margin-top:8px;"></div>';
  quizBox.insertAdjacentElement('afterend', briefBox);
  document.getElementById('bl-art-brief-form')?.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    const em = document.getElementById('bl-art-brief-email').value.trim();
    const msg = document.getElementById('bl-art-brief-msg');
    msg.textContent = 'Subscribing...';
    try {
      const r = await fetch('/api/subscribe-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em, topic: cat, source: 'article_page' })
      });
      const j = await r.json();
      msg.textContent = j.ok ? ('✓ Subscribed! Welcome email + Free Sample PDF sent to ' + em) : ('⚠ ' + (j.error || 'Try again.'));
      if (j.ok) document.getElementById('bl-art-brief-email').value = '';
    } catch (e) {
      msg.textContent = '⚠ Connection busy — please try again.';
    }
  });

  const qBody = document.getElementById('bl-quiz-body');
  let answered = 0, score = 0;
  questions.forEach((item, qi) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-bottom:14px;padding:12px 14px;background:#fff;border:1px solid #E2E8F0;border-radius:10px;';
    wrap.innerHTML = '<div style="font-weight:700;font-size:14.5px;color:#0F172A;margin-bottom:8px;">Q' + (qi + 1) + '. ' + item.q + '</div>';
    item.opts.forEach((opt, oi) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = opt;
      b.style.cssText = 'display:block;width:100%;text-align:left;padding:9px 12px;margin:5px 0;border:1px solid #CBD5E1;border-radius:8px;background:#F8FAFC;color:#1E293B;font-weight:600;font-size:13.5px;cursor:pointer;';
      b.onclick = function () {
        if (wrap.dataset.done) return;
        wrap.dataset.done = '1';
        answered++;
        if (oi === item.ans) {
          score++;
          b.style.background = '#DCFCE7'; b.style.borderColor = '#16A34A'; b.style.color = '#14532D';
          b.textContent = '✅ ' + opt;
        } else {
          b.style.background = '#FEE2E2'; b.style.borderColor = '#DC2626'; b.style.color = '#7F1D1D';
          b.textContent = '❌ ' + opt;
        }
        if (answered === questions.length) {
          const r = document.getElementById('bl-quiz-res');
          r.style.display = 'block';
          r.innerHTML = '🏆 Your Strategic IQ Score: ' + score + '/' + questions.length + ' — ' +
            (score === 3 ? 'Elite Global Analyst!' : 'Great effort! Explore our Free & ₹5/₹19 Dossiers in HQ Store.') +
            ' <a href="/#store" style="color:#0B5ED7;margin-left:8px;">Open HQ Store →</a>';
        }
      };
      wrap.appendChild(b);
    });
    qBody.appendChild(wrap);
  });
})();
