// Frijolito site kit. Turns site.json into a finished one-page site in dist/:
// index.html, 404.html, sitemap.xml, robots.txt, favicon.svg and og.html
// (the share image, screenshotted to og.png by the publish workflow).
// No dependencies. Every piece of text is escaped: site.json is data, never markup.
// Source of truth lives in the Frijolito Core repo (site-kit/build.js).
const fs = require('fs');
const path = require('path');

const root = __dirname;
const site = JSON.parse(fs.readFileSync(path.join(root, 'site.json'), 'utf8'));
const out = path.join(root, 'dist');
fs.mkdirSync(out, { recursive: true });

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(v || '') ? v : d);
const safeHref = (v) => {
  const s = String(v || '').trim();
  if (/^https:\/\/[^\s"'<>]+$/.test(s)) return s;
  if (/^mailto:[^\s"'<>@]+@[^\s"'<>]+$/.test(s)) return s;
  if (/^tel:\+?[0-9 ().-]{5,24}$/.test(s)) return 'tel:' + s.slice(4).replace(/[^0-9+]/g, '');
  if (/^#[a-z0-9-]{1,40}$/.test(s)) return s;
  return '';
};
const paras = (text) => String(text || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');

const TYPE = {
  editorial: { head: 'Playfair Display', headW: '600', body: 'Inter', q: 'family=Playfair+Display:wght@500;600&family=Inter:wght@400;500;600' },
  modern: { head: 'Inter Tight', headW: '600', body: 'Inter', q: 'family=Inter+Tight:wght@500;600&family=Inter:wght@400;500;600' },
  friendly: { head: 'Fraunces', headW: '600', body: 'DM Sans', q: 'family=Fraunces:opsz,wght@9..144,500;9..144,600&family=DM+Sans:wght@400;500;600' },
  mono: { head: 'IBM Plex Mono', headW: '500', body: 'IBM Plex Sans', q: 'family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600' },
};
const theme = site.theme || {};
const type = TYPE[theme.type] || TYPE.editorial;
const dark = theme.mode === 'dark';
const accent = hex(theme.accent, '#e8590c');
const ink = dark ? '#f3efe8' : '#1b1a18';
const paper = dark ? '#141312' : '#faf8f4';
const muted = dark ? '#a8a29a' : '#6b665f';
const line = dark ? '#2c2a27' : '#e6e1d8';

const url = String(site.site_url || '').replace(/\/?$/, '/');
const name = site.name || 'Untitled';
const description = site.description || site.tagline || '';
const c = site.contact || {};
const year = new Date().getFullYear();

const sectionId = (s, i) => (String(s.title || s.type || 'section').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section') + '-' + (i + 1);

function section(s, i) {
  const id = sectionId(s, i);
  const head = s.title ? `<h2>${esc(s.title)}</h2>` : '';
  let body = '';
  if (s.type === 'text') body = `<div class="prose">${paras(s.body)}</div>`;
  if (s.type === 'list') {
    body = `<ul class="items">${(s.items || []).map((it) => `<li><div class="row"><span class="nm">${esc(it.name)}</span>${it.price ? `<span class="dots" aria-hidden="true"></span><span class="pr">${esc(it.price)}</span>` : ''}</div>${it.detail ? `<p class="dt">${esc(it.detail)}</p>` : ''}</li>`).join('')}</ul>`;
  }
  if (s.type === 'hours') {
    body = `<dl class="hours">${(s.items || []).map((it) => `<div><dt>${esc(it.days)}</dt><dd>${esc(it.time)}</dd></div>`).join('')}</dl>`;
  }
  if (s.type === 'faq') {
    body = `<div class="faq">${(s.items || []).map((it) => `<details><summary>${esc(it.q)}</summary><p>${esc(it.a)}</p></details>`).join('')}</div>`;
  }
  if (s.type === 'quote') {
    return `<section class="quote" id="${id}"><blockquote><p>${esc(s.text)}</p>${s.by ? `<footer>${esc(s.by)}</footer>` : ''}</blockquote></section>`;
  }
  return `<section id="${id}"><div class="label">${head}</div><div class="content">${body}</div></section>`;
}

function contactBlock() {
  const rows = [];
  if (c.email) rows.push(`<a class="big" href="mailto:${esc(c.email)}">${esc(c.email)}</a>`);
  if (c.phone) rows.push(`<a href="tel:${esc(String(c.phone).replace(/[^0-9+]/g, ''))}">${esc(c.phone)}</a>`);
  const place = [c.address, [c.city, c.region].filter(Boolean).join(', '), c.postal].filter(Boolean).join(' · ');
  if (place) rows.push(`<span>${esc(place)}</span>`);
  if (c.instagram) rows.push(`<a href="https://instagram.com/${esc(String(c.instagram).replace(/^@/, ''))}" rel="me">@${esc(String(c.instagram).replace(/^@/, ''))}</a>`);
  if (!rows.length) return '';
  return `<section id="contact"><div class="label"><h2>Contact</h2></div><div class="content contact">${rows.join('')}</div></section>`;
}

function jsonLd() {
  const kind = /^[A-Za-z]{3,40}$/.test(site.kind || '') ? site.kind : 'LocalBusiness';
  const org = { '@context': 'https://schema.org', '@type': kind, name, description, url };
  if (url) org.image = url + 'og.png';
  if (c.email) org.email = c.email;
  if (c.phone) org.telephone = c.phone;
  if (c.address || c.city) org.address = { '@type': 'PostalAddress', streetAddress: c.address || undefined, addressLocality: c.city || undefined, addressRegion: c.region || undefined, postalCode: c.postal || undefined, addressCountry: c.country || undefined };
  if (c.instagram) org.sameAs = ['https://instagram.com/' + String(c.instagram).replace(/^@/, '')];
  const hours = (site.sections || []).find((s) => s.type === 'hours');
  if (hours && kind !== 'Person' && kind !== 'Organization') org.openingHours = (hours.items || []).map((h) => `${h.days} ${h.time}`);
  const blocks = [org, { '@context': 'https://schema.org', '@type': 'WebSite', name, url }];
  const faq = (site.sections || []).find((s) => s.type === 'faq');
  if (faq) blocks.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: (faq.items || []).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  // Escape "<" so no value can close the script tag.
  return blocks.map((b) => `<script type="application/ld+json">${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`).join('\n');
}

const css = `
:root{--ink:${ink};--paper:${paper};--muted:${muted};--line:${line};--accent:${accent};--head:'${type.head}',Georgia,serif;--body:'${type.body}',system-ui,sans-serif}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:400 17px/1.6 var(--body);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration-color:var(--accent);text-underline-offset:3px}a:hover{color:var(--accent)}
.wrap{max-width:1080px;margin:0 auto;padding:0 24px}
header.top{display:flex;justify-content:space-between;align-items:center;padding:28px 0}
.mark{font:${type.headW} 19px/1 var(--head);letter-spacing:-.01em;text-decoration:none;display:flex;align-items:center;gap:10px}
.mark i{width:9px;height:9px;border-radius:50%;background:var(--accent);display:inline-block}
nav a{font-size:14px;color:var(--muted);text-decoration:none;margin-left:22px}nav a:hover{color:var(--ink)}
.hero{padding:12vh 0 14vh;border-bottom:1px solid var(--line)}
.eyebrow{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 22px}
h1{font:${type.headW} clamp(42px,7.4vw,92px)/1.02 var(--head);letter-spacing:-.025em;margin:0;max-width:14ch}
.sub{font-size:clamp(18px,2vw,21px);color:var(--muted);max-width:40ch;margin:28px 0 0}
.cta{display:inline-block;margin-top:40px;background:var(--accent);color:#fff;text-decoration:none;padding:14px 22px;border-radius:999px;font-weight:500;font-size:15px}
.cta:hover{color:#fff;filter:brightness(1.06)}
section{display:grid;grid-template-columns:1fr 2fr;gap:48px;padding:72px 0;border-bottom:1px solid var(--line)}
h2{font:${type.headW} 26px/1.2 var(--head);letter-spacing:-.01em;margin:0;position:sticky;top:24px}
.prose p{margin:0 0 1em;max-width:62ch}.prose p:first-child{font-size:20px;line-height:1.5}
.items{list-style:none;margin:0;padding:0}.items li{padding:16px 0;border-top:1px solid var(--line)}.items li:first-child{border-top:0;padding-top:0}
.row{display:flex;align-items:baseline;gap:12px}.nm{font-weight:500}.dots{flex:1;border-bottom:1px dotted var(--muted);opacity:.5;transform:translateY(-4px)}.pr{font-variant-numeric:tabular-nums}
.dt{margin:4px 0 0;color:var(--muted);font-size:15px;max-width:56ch}
.hours{margin:0}.hours div{display:flex;justify-content:space-between;padding:12px 0;border-top:1px solid var(--line);max-width:460px}.hours div:first-child{border-top:0;padding-top:0}.hours dt{font-weight:500}.hours dd{margin:0;color:var(--muted);font-variant-numeric:tabular-nums}
.faq details{border-top:1px solid var(--line);padding:16px 0}.faq details:first-child{border-top:0;padding-top:0}
.faq summary{cursor:pointer;font-weight:500;list-style:none}.faq summary::-webkit-details-marker{display:none}.faq summary::after{content:'+';float:right;color:var(--accent)}.faq details[open] summary::after{content:'–'}
.faq p{color:var(--muted);margin:10px 0 0;max-width:60ch}
.quote{display:block;padding:96px 0}.quote blockquote{margin:0 auto;max-width:34ch;text-align:center}
.quote p{font:${type.headW} clamp(28px,3.6vw,40px)/1.25 var(--head);letter-spacing:-.015em;margin:0}.quote footer{margin-top:20px;color:var(--muted);font-size:15px}
.contact{display:flex;flex-direction:column;gap:10px;align-items:flex-start}.contact .big{font:${type.headW} clamp(24px,3vw,34px)/1.2 var(--head);text-decoration-thickness:1px}
footer.end{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:36px 0 48px;color:var(--muted);font-size:13px}
footer.end a{text-decoration:none}footer.end a:hover{color:var(--ink)}
@media (max-width:760px){section{grid-template-columns:1fr;gap:20px;padding:52px 0}h2{position:static}nav{display:none}.hero{padding:9vh 0 10vh}}
@media (prefers-reduced-motion:no-preference){.hero>*{animation:rise .7s cubic-bezier(.2,.7,.2,1) both}.hero>*:nth-child(2){animation-delay:.06s}.hero>*:nth-child(3){animation-delay:.12s}.hero>*:nth-child(4){animation-delay:.18s}}
@keyframes rise{from{opacity:0;transform:translateY(10px)}}
`;

const hero = site.hero || {};
// A "#menu" button points at the section the writer meant: section ids carry
// a number ("menu-2"), so match on the name. Unknown anchors go to the top.
const resolveFrag = (h) => {
  if (!h || h[0] !== '#') return h;
  const want = h.slice(1);
  if (want === 'contact') return (c.email || c.phone) ? h : '';
  const ids = (site.sections || []).map((s, i) => sectionId(s, i));
  const hit = ids.find((id) => id === want) || ids.find((id) => id.replace(/-\d+$/, '') === want) || ids.find((id) => id.startsWith(want + '-'));
  return hit ? '#' + hit : '';
};
const ctaHref = resolveFrag(safeHref(hero.cta && hero.cta.href)) || (c.email ? 'mailto:' + c.email : '');
const navLinks = (site.sections || []).filter((s) => s.title && s.type !== 'quote').slice(0, 3)
  .map((s) => `<a href="#${sectionId(s, site.sections.indexOf(s))}">${esc(s.title)}</a>`).join('') + (c.email || c.phone ? '<a href="#contact">Contact</a>' : '');

const head = (title, desc, extra = '') => `<!doctype html>
<html lang="${esc(site.lang || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${url ? `<link rel="canonical" href="${esc(url)}">` : ''}
<meta name="theme-color" content="${paper}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${url ? `<meta property="og:url" content="${esc(url)}">\n<meta property="og:image" content="${esc(url)}og.png">` : ''}
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${(site.keywords || []).length ? `<meta name="keywords" content="${esc(site.keywords.join(', '))}">` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?${type.q}&display=swap" rel="stylesheet">
<style>${css}</style>
${extra}
</head>`;

const title = site.tagline ? `${name} · ${site.tagline}` : name;
const index = `${head(title, description, jsonLd())}
<body>
<div class="wrap">
<header class="top"><a class="mark" href="./"><i></i>${esc(name)}</a><nav>${navLinks}</nav></header>
<main>
<div class="hero">
${hero.eyebrow ? `<p class="eyebrow">${esc(hero.eyebrow)}</p>` : ''}
<h1>${esc(hero.headline || name)}</h1>
${hero.sub ? `<p class="sub">${esc(hero.sub)}</p>` : ''}
${ctaHref && hero.cta && hero.cta.label ? `<a class="cta" href="${esc(ctaHref)}">${esc(hero.cta.label)}</a>` : ''}
</div>
${(site.sections || []).map(section).join('\n')}
${contactBlock()}
</main>
<footer class="end"><span>© ${year} ${esc(name)}</span><a href="https://frijolito.app/make">Made with Frijolito</a></footer>
</div>
</body>
</html>
`;

const notFound = `${head(`Not found · ${name}`, description)}
<body><div class="wrap"><header class="top"><a class="mark" href="./"><i></i>${esc(name)}</a></header>
<main><div class="hero"><p class="eyebrow">404</p><h1>This page wandered off.</h1><a class="cta" href="./">Back home</a></div></main></div></body></html>
`;

const initial = esc((name.match(/[A-Za-z0-9]/) || ['F'])[0].toUpperCase());
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${accent}"/><text x="32" y="43" text-anchor="middle" font-family="Georgia,serif" font-size="32" font-weight="700" fill="#fff">${initial}</text></svg>`;

const og = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?${type.q}&display=swap" rel="stylesheet">
<style>html,body{margin:0;width:1200px;height:630px;overflow:hidden}body{background:${paper};color:${ink};font-family:'${type.body}',sans-serif;display:flex;flex-direction:column;justify-content:space-between;padding:72px 80px;box-sizing:border-box}
.m{display:flex;align-items:center;gap:14px;font:${type.headW} 30px '${type.head}',serif}.m i{width:14px;height:14px;border-radius:50%;background:${accent}}
h1{font:${type.headW} 76px/1.04 '${type.head}',serif;letter-spacing:-.025em;margin:0;max-width:16ch}p{font-size:26px;color:${muted};margin:0}</style></head>
<body><div class="m"><i></i>${esc(name)}</div><h1>${esc(hero.headline || name)}</h1><p>${esc(site.tagline || '')}</p></body></html>`;

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(out, 'index.html'), index);
fs.writeFileSync(path.join(out, '404.html'), notFound);
fs.writeFileSync(path.join(out, 'favicon.svg'), favicon);
fs.writeFileSync(path.join(out, 'og.html'), og);
fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n${url ? `Sitemap: ${url}sitemap.xml\n` : ''}`);
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${esc(url)}</loc><lastmod>${today}</lastmod></url></urlset>\n`);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Built', name, '->', out);
