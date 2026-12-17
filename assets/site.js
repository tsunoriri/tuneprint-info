// info.md（かんたんな Markdown）を読んで、お知らせのページに組み立てる。
// # 見出し … 節（お知らせ・更新履歴・よくある質問 など）
// ## 見出し … 節の中の 1 件（日付・v1.0.0 などは見出しから自動で拾う）
(() => {
  const NEW_DAYS = 14;
  const main = document.getElementById('main');
  const nav = document.querySelector('.tabs .wrap');
  const upd = document.querySelector('.top .upd');
  const src = document.body.dataset.src || 'info.md';

  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inline = s => {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    s = s.replace(/\[([^\]]+)\]\(([^\s)]+)\)/g, '<a href="$2">$1</a>');
    s = s.replace(/(^|[^"=>])(https?:\/\/[^\s<）」]+)/g, '$1<a href="$2">$2</a>');
    return s;
  };

  // 段落・箇条書き・「> 」の注意書き
  const blocks = lines => {
    const out = [];
    let para = [], list = null, note = [];
    const flush = () => {
      if (para.length) out.push('<p>' + para.map(inline).join('<br>') + '</p>');
      if (list) out.push(`<${list.tag}>` + list.items.map(i => '<li>' + i.map(inline).join('<br>') + '</li>').join('') + `</${list.tag}>`);
      if (note.length) out.push('<div class="note">' + note.map(inline).join('<br>') + '</div>');
      para = []; list = null; note = [];
    };
    for (const raw of lines) {
      const l = raw.replace(/\s+$/, '');
      let m;
      if (!l.trim()) { flush(); continue; }
      if ((m = l.match(/^>\s?(.*)$/))) {
        if (para.length || list) flush();
        note.push(m[1]); continue;
      }
      if ((m = l.match(/^\s*([-*・]|\d+[.．])\s*(.*)$/))) {
        const tag = /\d/.test(m[1]) ? 'ol' : 'ul';
        if (para.length || note.length || (list && list.tag !== tag)) flush();
        if (!list) list = { tag, items: [] };
        list.items.push([m[2]]); continue;
      }
      if (list && /^\s+\S/.test(l)) { list.items[list.items.length - 1].push(l.trim()); continue; }
      if (list || note.length) flush();
      para.push(l.trim());
    }
    flush();
    return out.join('');
  };

  const parse = text => {
    text = text.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
    const doc = { intro: [], secs: [] };
    let sec = null, item = null;
    for (const l of text.split('\n')) {
      let m;
      if ((m = l.match(/^#\s+(.+)$/))) { sec = { title: m[1].trim(), intro: [], items: [] }; doc.secs.push(sec); item = null; }
      else if (sec && (m = l.match(/^##\s+(.+)$/))) { item = { title: m[1].trim(), body: [] }; sec.items.push(item); }
      else if (item) item.body.push(l);
      else if (sec) sec.intro.push(l);
      else doc.intro.push(l);
    }
    return doc;
  };

  // 見出しから日付と版を拾う（2026-12-20・2026/12/20・2026.12.20、v1.0.0）
  // まだ決まっていない日は 2026-12-xx のように書ける（そのまま出す）
  const DATE = /(\d{4})[-\/.年](\d{1,2}|xx)[-\/.月](\d{1,2}|xx)日?/i;
  const VER = /\bv\d+(?:\.\d+)+\b/i;
  const meta = title => {
    let t = title, date = null, dtext = null, ver = null, m;
    if ((m = t.match(DATE))) {
      if (/x/i.test(m[2] + m[3])) dtext = `${m[1]}.${m[2].padStart(2, '0')}.${m[3].padStart(2, '0')}`;
      else date = new Date(+m[1], +m[2] - 1, +m[3]);
      t = t.replace(m[0], '');
    }
    if ((m = t.match(VER))) { ver = m[0]; t = t.replace(m[0], ''); }
    t = t.replace(/[（(]\s*[)）]/g, '').replace(/^[\s｜|:：・\-–—]+|[\s｜|:：・\-–—]+$/g, '');
    return { date, dtext, ver, text: t };
  };
  const fmt = d => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  const kind = title => /質問|FAQ|Q\s*&\s*A/i.test(title) ? 'faq' : /更新|履歴|変更/.test(title) ? 'history' : /お知らせ|ニュース|news/i.test(title) ? 'news' : 'other';

  const render = doc => {
    const now = new Date();
    let latest = null;
    const used = {};
    const html = [];
    const intro = blocks(doc.intro);
    if (intro) html.push(`<div class="intro">${intro}</div>`);
    nav.innerHTML = '';
    doc.secs.forEach((sec, si) => {
      const k = kind(sec.title);
      let id = k === 'other' ? 'sec' + (si + 1) : k;
      if (used[id]) id += si + 1;
      used[id] = 1;
      nav.insertAdjacentHTML('beforeend', `<a href="#${id}">${esc(sec.title)}<span>${sec.items.length || ''}</span></a>`);
      const parts = [`<section class="sec ${k}" id="${id}"><h2>${esc(sec.title)}</h2>`];
      const sIntro = blocks(sec.intro);
      if (sIntro) parts.push(`<div class="sintro">${sIntro}</div>`);
      sec.items.forEach((it, ii) => {
        const body = blocks(it.body);
        if (k === 'faq') {
          parts.push(`<details class="qa" id="${id}-${ii + 1}"><summary><i>Q</i><span>${inline(it.title)}</span></summary><div class="a"><i>A</i><div>${body}</div></div></details>`);
          return;
        }
        const m = meta(it.title);
        if (m.date && (!latest || m.date > latest)) latest = m.date;
        const isNew = m.date && (now - m.date) / 864e5 <= NEW_DAYS && (now - m.date) >= -864e5;
        parts.push(`<article class="ent"><header>` +
          (m.date ? `<time>${fmt(m.date)}</time>` : m.dtext ? `<time>${esc(m.dtext)}</time>` : '') +
          (m.ver ? `<span class="ver">${esc(m.ver)}</span>` : '') +
          (isNew ? '<span class="new">NEW</span>' : '') +
          (m.text ? `<h3>${inline(m.text)}</h3>` : '') +
          `</header>${body ? `<div class="bd">${body}</div>` : ''}</article>`);
      });
      parts.push('</section>');
      html.push(parts.join(''));
    });
    main.innerHTML = html.join('');
    main.querySelectorAll('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
    if (latest) upd.textContent = '最終更新 ' + fmt(latest);
    // #faq-2 のように開いたときは、その質問を開いて見せる
    const h = decodeURIComponent(location.hash.slice(1));
    const el = h && document.getElementById(h);
    if (el) { if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView(); }
  };

  fetch(src, { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(t => render(parse(t)))
    .catch(() => { main.innerHTML = '<p class="err">読み込めませんでした。時間をおいて開き直してください。</p>'; });
})();
