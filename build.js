#!/usr/bin/env node
// Vantage static site builder. No dependencies. Run: node build.js
// Reads site.json and content/articles/*.json, writes the website to dist/.
const fs = require('fs'), path = require('path');
const R = __dirname, D = path.join(R, 'dist');
const site = JSON.parse(fs.readFileSync(path.join(R, 'site.json'), 'utf8'));
const base = (process.env.SITE_URL || site.siteUrl || '').replace(/\/+$/, '');
const cats = site.categories, problems = [];
const contact = site.contact || {};
const hasContact = !!(contact.email || contact.formUrl);
const contactMd = hasContact
  ? [contact.formUrl ? `[Open the contact form](${contact.formUrl})` : '', contact.email ? `Email: [${contact.email}](mailto:${contact.email})` : ''].filter(Boolean).join('\n\n')
  : '**Temporary notice:** contact details are not published yet. A contact form or email address will appear here soon.';
const authorOf = a => (!a.author || a.author === 'Editorial desk') ? site.author : a.author;
let owner = 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const fd = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const fdt = d => /T\d/.test(String(d)) ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).replace(/\b(am|pm)\b/i, m => m.toLowerCase()) + ' IST' : fd(d);
const isDate = d => typeof d === 'string' && !isNaN(new Date(d));
const inl = t => esc(t)
  .replace(/\[\[OWNER:(.*?)\]\]/g, (_, m) => { owner++; return `<mark>Owner input needed:${m}</mark>`; })
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+|\/[^\s)]*)\)/g, '<a href="$2" rel="noopener">$1</a>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
function md(t) {
  let h = '', ul = false, p = [];
  const fl = () => { if (p.length) { h += `<p>${inl(p.join(' '))}</p>`; p = []; } };
  const cu = () => { if (ul) { h += '</ul>'; ul = false; } };
  for (const l of String(t || '').replace(/\r/g, '').split('\n')) {
    let m;
    if (!l.trim()) { fl(); cu(); continue; }
    if ((m = l.match(/^(#{2,3})\s+(.*)/))) { fl(); cu(); h += `<h${m[1].length} id="${slug(m[2])}">${inl(m[2])}</h${m[1].length}>`; }
    else if ((m = l.match(/^[-*]\s+(.*)/))) { fl(); if (!ul) { h += '<ul>'; ul = true; } h += `<li>${inl(m[1])}</li>`; }
    else { cu(); p.push(l.trim()); }
  }
  fl(); cu(); return h;
}
// ---------- load and validate articles ----------
const dir = path.join(R, 'content', 'articles');
const all = [];
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
  if (!f.endsWith('.json') || f.startsWith('_')) continue;
  let a;
  try { a = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { problems.push(`${f}: not valid JSON (${e.message})`); continue; }
  if (a.status !== 'published') continue;
  const e = [];
  if (typeof a.title !== 'string' || !a.title.trim()) e.push('title is required');
  const cm = cats.find(c => c.slug === a.category || c.name === a.category);
  if (!cm) e.push('category must be one of: ' + cats.map(c => c.slug).join(', ')); else a.category = cm.slug;
  if (typeof a.body !== 'string' || !a.body.trim()) e.push('body is required');
  if (!isDate(a.publishedAt)) e.push('publishedAt must be a date like 2026-11-29');
  if ((a.contentType || 'article') === 'news' && !(Array.isArray(a.sources) && a.sources.some(s => s && /^https?:\/\//.test(s.url || '')))) e.push('news stories need at least one source with an http(s) url');
  if (e.length) { problems.push(`${f}: skipped, ${e.join('; ')}`); continue; }
  a.slug = slug(a.slug || a.title);
  if (all.some(x => x.slug === a.slug)) { problems.push(`${f}: skipped, duplicate slug ${a.slug}`); continue; }
  a.words = a.body.split(/\s+/).length; a.mins = Math.max(1, Math.round(a.words / 200));
  a.excerpt = a.excerpt || a.body.replace(/[#*\[\]()]/g, '').slice(0, 155);
  all.push(a);
}
all.sort((x, y) => new Date(y.publishedAt) - new Date(x.publishedAt));
const catOf = s => cats.find(c => c.slug === s);
// ---------- templates ----------
const CSS = `:root{--bg:#F7F9FC;--surf:#fff;--ink:#182230;--mute:#5B6678;--line:#DDE3EC;--acc:#0B7F73;--navy:#101B2D;--amber:#F2B65D;color-scheme:light}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#101B2D;--surf:#17243A;--ink:#F7F9FC;--mute:#A3AFC2;--line:#2A3A55;--acc:#16B8A6;color-scheme:dark}}
:root[data-theme=dark]{--bg:#101B2D;--surf:#17243A;--ink:#F7F9FC;--mute:#A3AFC2;--line:#2A3A55;--acc:#16B8A6;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:400 17px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
a{color:inherit}a:hover{color:var(--acc)}:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.w{max-width:1080px;margin:0 auto;padding:0 18px}.sr{position:absolute;left:-9999px}
header{border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg);z-index:5}
.bar{display:flex;align-items:center;gap:14px;min-height:56px;flex-wrap:wrap}
.logo{font:800 22px/1 Georgia,serif;text-decoration:none;letter-spacing:-.02em}.logo i{color:var(--acc);font-style:normal}
header nav{display:flex;gap:4px;overflow-x:auto;flex:1;min-width:0}@media(max-width:700px){.bar{min-height:0;padding:8px 18px}header nav{order:3;flex-basis:100%}.sp{flex:1}}header nav a{padding:8px 10px;text-decoration:none;font-size:15px;color:var(--mute);white-space:nowrap;border-radius:8px}header nav a:hover{background:var(--surf)}
button{font:inherit;color:inherit;min-height:40px;min-width:40px;border:1px solid var(--line);background:var(--surf);border-radius:8px;cursor:pointer}
h1{font:800 clamp(32px,6vw,54px)/1.05 Georgia,serif;letter-spacing:-.03em;margin:.3em 0 .2em}h2{font:700 26px/1.2 Georgia,serif;margin:1.6em 0 .4em}h3{font-size:20px;line-height:1.25;margin:.4em 0}
.hero{padding:44px 0 24px}.lede{font:20px/1.5 Georgia,serif;color:var(--mute);max-width:44ch}
.tag{font-size:13px;font-weight:700;color:var(--cc,var(--acc));text-transform:uppercase;letter-spacing:.04em}.meta{font-size:14px;color:var(--mute)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:26px 22px;margin:18px 0 40px}
.card{border-top:3px solid var(--cc,var(--ink));padding-top:10px}.card p{color:var(--mute);margin:.3em 0}.card a{text-decoration:none}
.empty{border:1px dashed var(--line);border-radius:10px;padding:28px;color:var(--mute);margin:24px 0}
.art{overflow-wrap:anywhere;max-width:700px;margin:0 auto;padding:24px 0 56px}.art .dek{font:21px/1.45 Georgia,serif;color:var(--mute)}.body{font:19px/1.75 Georgia,serif}.body h2,.body h3{font-family:system-ui,sans-serif}
.crumb{font-size:14px;color:var(--mute);padding-top:18px}.pill{display:inline-block;font-size:12px;font-weight:700;border:1px solid var(--line);border-radius:6px;padding:1px 8px;margin-right:6px}
.box{border:1px solid var(--line);background:var(--surf);border-radius:10px;padding:4px 18px 12px;margin:28px 0}.box h2{font-size:20px}
img{max-width:100%;height:auto;border-radius:10px}mark{background:#F2B65D;color:#101B2D;padding:0 4px;border-radius:3px}
form.s{display:flex;gap:8px;max-width:560px;width:100%}.hero>*{min-width:0}form.s input{flex:1;min-width:0;width:100%;min-height:46px;padding:0 12px;border:1.5px solid var(--ink);border-radius:10px;background:var(--surf);color:var(--ink);font:inherit}
form.s{margin-bottom:6px}.strip{background:var(--navy);border-bottom:1px solid var(--line);color:#F7F9FC;font-size:13px}.strip .w{display:flex;justify-content:space-between;gap:12px;padding-top:6px;padding-bottom:6px;flex-wrap:wrap}.strip b{color:var(--amber)}
.cv{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:10px;margin:0 0 10px}.lab{display:inline-block;background:#C62828;color:#fff;font-size:11px;letter-spacing:.06em;padding:2px 7px;border-radius:4px;margin-right:6px}
header nav a[class*="cat-"]::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--cc);margin-right:6px}.chd{border-left:6px solid var(--cc);padding-left:14px;margin:18px 0}.top{display:grid;grid-template-columns:1.6fr 1fr;gap:34px;margin:22px 0 10px}.lead h2{font:800 clamp(28px,4.5vw,42px)/1.1 Georgia,serif;letter-spacing:-.02em;margin:.2em 0 .4em}.lead h2 a{text-decoration:none}.more h2{font-size:20px;margin:0 0 6px;border-top:2px solid var(--ink);padding-top:10px}.cmp{padding:12px 0;border-bottom:1px solid var(--line)}.cmp h3{font-size:18px;margin:.2em 0}.cmp h3 a{text-decoration:none}.cmp h3 a:hover,.lead h2 a:hover{color:var(--acc)}
@media(max-width:800px){.top{grid-template-columns:1fr}}
.share{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}.share a,.share button{display:inline-block;min-height:40px;padding:8px 14px;border:1px solid var(--line);background:var(--surf);border-radius:8px;text-decoration:none;font-size:15px}.share a:hover,.share button:hover{border-color:var(--acc)}
footer{border-top:1px solid var(--line);padding:28px 0;color:var(--mute);font-size:15px;margin-top:40px}footer .fl{display:flex;flex-wrap:wrap;gap:6px 16px;margin-bottom:10px}`;
const catCss = cats.map(c => `.cat-${c.slug}{--cc:${c.color || '#0B7F73'}}`).join('') + '@media(prefers-color-scheme:dark){' + cats.map(c => `:root:not([data-theme=light]) .cat-${c.slug}{--cc:${c.colorDark || c.color || '#2DD4BF'}}`).join('') + '}' + cats.map(c => `:root[data-theme=dark] .cat-${c.slug}{--cc:${c.colorDark || c.color || '#2DD4BF'}}`).join('');
const coverOf = a => (a.coverImage && a.coverImage.src) ? a.coverImage.src : `/covers/${a.slug}.svg`;
const lab = a => a.label ? `<span class="lab">${esc(a.label)}</span>` : '';
const tagOf = a => `<div class="tag cat-${a.category}">${lab(a)}${esc(catOf(a.category).name)}</div>`;
function coverSvg(a) {
  const c = catOf(a.category), col = c.color || '#0B7F73'; let h = 0; for (const ch of a.slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = n => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296 * n; }; let sh = '';
  for (let i = 0; i < 9; i++) sh += `<circle cx="${Math.round(r(1200))}" cy="${Math.round(r(675))}" r="${Math.round(60 + r(220))}" fill="#fff" fill-opacity="${(0.04 + r(0.10)).toFixed(2)}"/>`;
  for (let i = 0; i < 5; i++) { const x = Math.round(r(1200)); sh += `<line x1="${x}" y1="0" x2="${x - 300}" y2="675" stroke="#fff" stroke-opacity="0.12" stroke-width="2"/>`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col}"/><stop offset="1" stop-color="#101B2D"/></linearGradient></defs><rect width="1200" height="675" fill="url(#g)"/>${sh}<rect y="615" width="1200" height="60" fill="#101B2D" fill-opacity=".55"/><text x="40" y="656" fill="#fff" font-family="Georgia,serif" font-size="28" font-weight="700">Vantage</text><text x="1160" y="654" text-anchor="end" fill="#F2B65D" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="2">${esc(c.name.toUpperCase())}</text></svg>`;
}
const nav = () => `<a href="/articles/">Latest</a>` + cats.map(c => `<a class="cat-${c.slug}" href="/category/${c.slug}/">${esc(c.name)}</a>`).join('');
function layout({ title, desc, p, body, type = 'website', ld = [], noindex = false, img = '' }) {
  const full = title === site.name ? `${site.name}: ${site.tagline}` : `${title} | ${site.name}`;
  const url = base ? base + p : '';
  return `<!DOCTYPE html><html lang="${site.language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title><meta name="description" content="${esc(desc)}">${noindex ? '<meta name="robots" content="noindex">' : ''}
${url ? `<link rel="canonical" href="${esc(url)}">` : ''}<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="/feed.xml">
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(site.name)}">${url ? `<meta property="og:url" content="${esc(url)}">` : ''}${img && base ? `<meta property="og:image" content="${esc(base + img)}">` : ''}
<meta name="theme-color" content="#101B2D">${site.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(site.googleSiteVerification)}">` : ''}${site.headHtml || ''}
<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
<style>${CSS}${catCss}</style>${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('')}</head><body>
<div class="strip"><div class="w"><span id="dt"></span><span><b>Vantage</b> · technology, AI and science news</span></div></div><script>(function(){var e=document.getElementById('dt');if(e)e.textContent=new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})})()</script>
<header><div class="w bar"><a class="logo" href="/">${esc(site.name)}<i>.</i></a><span class="sp"></span><nav aria-label="Main">${nav()}<a href="/search/">Search</a></nav><button id="th" aria-label="Switch light or dark theme"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/></svg></button></div></header>
<main class="w">${body}</main>
<footer><div class="w"><div class="fl"><a href="/about/">About</a><a href="/editorial-policy/">Editorial Policy</a><a href="/corrections-policy/">Corrections</a><a href="/contact/">Contact</a><a href="/privacy/">Privacy</a><a href="/feed.xml">RSS</a></div>© ${new Date().getFullYear()} ${esc(site.name)}. ${esc(site.description)}</div></footer>
<script>document.getElementById('th').onclick=function(){var d=document.documentElement,c=d.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'),n=c==='dark'?'light':'dark';d.dataset.theme=n;try{localStorage.setItem('theme',n)}catch(e){}}</script></body></html>`;
}
const card = a => `<article class="card cat-${a.category}"><a href="/articles/${a.slug}/" tabindex="-1" aria-hidden="true"><img class="cv" src="${coverOf(a)}" alt="" loading="lazy" width="600" height="338"></a>${tagOf(a)}<h3><a href="/articles/${a.slug}/">${esc(a.title)}</a></h3><p>${esc(a.excerpt)}</p><div class="meta">${esc(authorOf(a))} · ${fdt(a.publishedAt)} · ${a.mins} min read</div></article>`;
const list = l => l.length ? `<div class="grid">${l.map(card).join('')}</div>` : `<div class="empty">No stories here yet.</div>`;
const leadA = all.find(a => a.featured) || all[0];
const others = all.filter(a => a !== leadA);
const files = {};
const out = (p, c) => { files[p] = c; };
// ---------- pages ----------
out('index.html', layout({ title: site.name, desc: site.description, p: '/', ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: base || undefined }],
  body: `<section class="hero"><h1>${esc(site.tagline)}</h1><p class="lede">${esc(site.description)}</p><form class="s" action="/search/" role="search"><label class="sr" for="q">Search</label><input id="q" name="q" type="search" placeholder="Search stories"><button>Search</button></form></section>
${all.length ? `<section class="top"><article class="lead cat-${leadA.category}"><a href="/articles/${leadA.slug}/" tabindex="-1" aria-hidden="true"><img class="cv" src="${coverOf(leadA)}" alt="" width="1200" height="675"></a>${tagOf(leadA)}<h2><a href="/articles/${leadA.slug}/">${esc(leadA.title)}</a></h2><p class="lede" style="font-size:19px">${esc(leadA.excerpt)}</p><div class="meta">${esc(authorOf(leadA))} · ${fdt(leadA.publishedAt)} · ${leadA.mins} min read</div></article>${others.length ? `<aside class="more"><h2>More top stories</h2>${others.slice(0, 4).map(a => `<div class="cmp cat-${a.category}">${tagOf(a)}<h3><a href="/articles/${a.slug}/">${esc(a.title)}</a></h3><div class="meta">${fdt(a.publishedAt)} · ${a.mins} min read</div></div>`).join('')}</aside>` : ''}</section>${others.length > 4 ? `<h2>Latest</h2>${list(others.slice(4, 13))}` : ''}` : `<h2 style="margin-top:12px">Latest</h2><div class="empty"><strong>Our first stories are being prepared.</strong><br>Until then, read how we work in our <a href="/editorial-policy/">Editorial Policy</a>, or follow the <a href="/feed.xml">RSS feed</a>.</div>`}
<h2>Browse by topic</h2><div class="grid">${cats.map(c => `<article class="card cat-${c.slug}"><h3><a href="/category/${c.slug}/">${esc(c.name)}</a></h3><p>${esc(c.description)}</p><div class="meta">${all.filter(a => a.category === c.slug).length} stories</div></article>`).join('')}</div>
<h2>How we work</h2><div class="grid">
<article class="card"><h3>Sources you can check</h3><p>News stories link to their original sources so you can read them yourself.</p></article>
<article class="card"><h3>Our own words</h3><p>We write original summaries and analysis, and label what is news, analysis or opinion.</p></article>
<article class="card"><h3>Open about AI and mistakes</h3><p>We say when AI helped with a draft, and we show corrections openly. <a href="/editorial-policy/">Read our policy</a>.</p></article></div>` }));
out('articles/index.html', layout({ title: 'All stories', desc: 'Every story published on ' + site.name + '.', p: '/articles/', body: `<h1>All stories</h1>${list(all)}` }));
for (const c of cats) {
  const l = all.filter(a => a.category === c.slug);
  out(`category/${c.slug}/index.html`, layout({ title: c.name, desc: c.description, p: `/category/${c.slug}/`,
    ld: [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' }, { '@type': 'ListItem', position: 2, name: c.name }] }],
    body: `<div class="chd cat-${c.slug}"><h1>${esc(c.name)}</h1><p class="lede">${esc(c.description)}</p></div>${list(l)}` }));
}
for (const a of all) {
  const c = catOf(a.category), url = base + `/articles/${a.slug}/`, img = a.coverImage && a.coverImage.src;
  const rel = [...all.filter(x => x !== a && x.category === a.category), ...all.filter(x => x !== a && x.category !== a.category)].slice(0, 3);
  const heads = [...a.body.matchAll(/^##\s+(.*)$/gm)].map(m => m[1]);
  const upd = a.updatedAt && fdt(a.updatedAt) !== fdt(a.publishedAt);
  out(`articles/${a.slug}/index.html`, layout({ title: a.seoTitle || a.title, desc: a.seoDescription || a.excerpt, p: `/articles/${a.slug}/`, type: 'article', img: img || '',
    ld: [{ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.title, description: a.seoDescription || a.excerpt, datePublished: a.publishedAt, dateModified: a.updatedAt || a.publishedAt, author: { '@type': authorOf(a) === site.author ? 'Organization' : 'Person', name: authorOf(a) }, publisher: { '@type': 'Organization', name: site.name }, mainEntityOfPage: base ? url : undefined, image: img && base ? base + img : undefined },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' }, { '@type': 'ListItem', position: 2, name: c.name, item: base + `/category/${c.slug}/` }, { '@type': 'ListItem', position: 3, name: a.title }] }],
    body: `<article class="art"><nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/category/${c.slug}/">${esc(c.name)}</a></nav>
<div style="margin-top:14px"><span class="pill">${esc(({ news: 'News', analysis: 'Analysis', opinion: 'Opinion', explainer: 'Explainer' })[a.contentType] || 'Article')}</span><span class="tag cat-${a.category}">${lab(a)}${esc(c.name)}</span></div>
<h1>${esc(a.title)}</h1><p class="dek">${esc(a.excerpt)}</p>
<div class="meta">By ${esc(authorOf(a))} · Published ${fdt(a.publishedAt)}${upd ? ` · Updated ${fdt(a.updatedAt)}` : ''} · ${a.mins} min read</div>
${a.aiGenerated || a.aiAssisted ? `<p class="meta"><em>${esc(site.aiDisclosure)}</em></p>` : ''}
${base ? `<div class="share"><a href="https://wa.me/?text=${encodeURIComponent(a.title + ' ' + url)}" rel="noopener">WhatsApp</a><a href="https://twitter.com/intent/tweet?text=${encodeURIComponent(a.title)}&amp;url=${encodeURIComponent(url)}" rel="noopener">Post on X</a><button type="button" id="cp" data-u="${esc(url)}">Copy link</button></div><script>document.getElementById('cp').onclick=function(){var b=this;try{navigator.clipboard.writeText(b.dataset.u).then(function(){b.textContent='Link copied'})}catch(e){b.textContent='Copy not supported'}}</script>` : ''}
${!img ? `<p><img class="cv" src="${coverOf(a)}" alt="" width="1200" height="675"></p>` : ''}${img ? `<p><img src="${esc(img)}" alt="${esc(a.coverImage.alt || '')}" loading="eager"></p>` : ''}
${a.contentType !== 'news' && heads.length >= 4 ? `<nav class="box" aria-label="Contents"><h2>In this article</h2>${heads.map(h => `<div><a href="#${slug(h)}">${esc(h)}</a></div>`).join('')}</nav>` : ''}
<div class="body">${md(a.body)}</div>
${Array.isArray(a.corrections) && a.corrections.length ? `<aside class="box"><h2>Corrections and updates</h2><ul>${a.corrections.map(x => `<li><strong>${esc(fd(x.date))}:</strong> ${esc(x.text)}</li>`).join('')}</ul></aside>` : ''}
${Array.isArray(a.sources) && a.sources.length ? `<section class="box"><h2>Sources and references</h2><ol>${a.sources.map(s => `<li>${esc(s.publisher || 'Source')}${s.publishedAt && isDate(s.publishedAt) ? `, ${fd(s.publishedAt)}` : ''}${/^https?:\/\//.test(s.url || '') ? ` · <a href="${esc(s.url)}" rel="noopener">${esc(s.url)}</a>` : ''}</li>`).join('')}</ol></section>` : ''}
${rel.length ? `<h2>Related stories</h2>${list(rel)}` : ''}</article>` }));
}
for (const [k, pg] of Object.entries(site.pages))
  out(`${k}/index.html`, layout({ title: pg.title, desc: pg.title + ' at ' + site.name, p: `/${k}/`, body: `<article class="art"><h1>${esc(pg.title)}</h1><div class="body">${md(pg.body.replace('{{CONTACT}}', contactMd) + (k === 'privacy' && contact.formUrl ? '\n\n## Contact form\n\nOur contact form is provided by a third party. What you submit there is handled by that provider under its own privacy terms.' : ''))}</div></article>` }));
out('search/index.html', layout({ title: 'Search', desc: 'Search stories on ' + site.name, p: '/search/', noindex: true,
  body: `<h1>Search</h1><form class="s" role="search"><label class="sr" for="q">Search</label><input id="q" type="search" placeholder="Search titles, summaries and tags" autofocus><button type="button" id="clr">Clear</button></form><div id="r" aria-live="polite" style="margin-top:20px"></div>
<script>(function(){var q=document.getElementById('q'),r=document.getElementById('r'),d=[];function e(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function go(){var v=q.value.trim().toLowerCase();if(!v){r.innerHTML='<div class="empty">Type a word to search '+d.length+' stories.</div>';return}
var m=d.filter(function(x){return(x.t+' '+x.e+' '+x.c+' '+x.g.join(' ')).toLowerCase().indexOf(v)>-1});
r.innerHTML=m.length?'<div class="grid">'+m.map(function(x){return'<article class="card"><div class="tag">'+e(x.c)+'</div><h3><a href="'+x.u+'">'+e(x.t)+'</a></h3><p>'+e(x.e)+'</p></article>'}).join('')+'</div>':'<div class="empty">No stories match “'+e(q.value.trim())+'”. Try a broader word.</div>'}
fetch('/search.json').then(function(x){return x.json()}).then(function(j){d=j;q.value=new URLSearchParams(location.search).get('q')||'';go()}).catch(function(){r.innerHTML='<div class="empty">Search is unavailable right now.</div>'});
q.oninput=go;document.getElementById('clr').onclick=function(){q.value='';go();q.focus()}})()</script>` }));
for (const a of all) if (!(a.coverImage && a.coverImage.src)) out(`covers/${a.slug}.svg`, coverSvg(a));
out('404.html', layout({ title: 'Page not found', desc: 'Page not found', p: '/404.html', noindex: true, body: `<article class="art"><h1>Page not found</h1><p>That page does not exist. Try the <a href="/">home page</a> or <a href="/search/">search</a>.</p></article>` }));
out('search.json', JSON.stringify(all.map(a => ({ t: a.title, e: a.excerpt, c: catOf(a.category).name, g: a.tags || [], u: `/articles/${a.slug}/` }))));
out('robots.txt', `User-agent: *\nAllow: /\n${base ? `Sitemap: ${base}/sitemap.xml\n` : ''}`);
out('_headers', `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n`);
const urls = ['/', '/articles/', ...cats.map(c => `/category/${c.slug}/`), ...Object.keys(site.pages).map(k => `/${k}/`), ...all.map(a => `/articles/${a.slug}/`)];
if (base) out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => { const a = all.find(x => u === `/articles/${x.slug}/`); return `<url><loc>${esc(base + u)}</loc>${a ? `<lastmod>${esc((a.updatedAt || a.publishedAt).slice(0, 10))}</lastmod>` : ''}</url>`; }).join('')}</urlset>`);
out('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${esc(site.name)}</title><link>${esc(base || '/')}</link><description>${esc(site.description)}</description><language>${site.language}</language>${all.slice(0, 30).map(a => `<item><title>${esc(a.title)}</title><link>${esc(base + `/articles/${a.slug}/`)}</link><guid isPermaLink="true">${esc(base + `/articles/${a.slug}/`)}</guid><pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate><category>${esc(catOf(a.category).name)}</category><description>${esc(a.excerpt)}</description></item>`).join('')}</channel></rss>`);
// ---------- write ----------
fs.rmSync(D, { recursive: true, force: true });
for (const [p, c] of Object.entries(files)) { const f = path.join(D, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, c); }
if (fs.existsSync(path.join(R, 'images'))) fs.cpSync(path.join(R, 'images'), path.join(D, 'images'), { recursive: true });
console.log(`Built ${all.length} article(s) and ${Object.keys(files).length} files into dist/`);
if (!base) console.log('NOTE: siteUrl is empty. Add your site address to site.json for sitemap and canonical links.');
if (owner) console.log(`NOTE: ${owner} "Owner input needed" placeholder(s) are still visible on the site pages.`);
if (!hasContact) console.log('NOTE: no contact email or form set yet (site.json > contact). The Contact page shows a temporary notice.');
problems.forEach(p => console.log('PROBLEM: ' + p));
