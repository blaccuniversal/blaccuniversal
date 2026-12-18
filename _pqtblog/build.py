#!/usr/bin/env python3
"""Builds /pqt/blog/ from _pqtblog/posts/*.md (front matter, then paragraphs; '> ' = pull quote, '## ' = heading)."""
import os, re, glob, html, datetime, json
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VER = '1'
SITE = 'https://blaccuniversal.com'
e = lambda s: html.escape(s, quote=True)

def parse(p):
    raw = open(p, encoding='utf-8').read()
    fm, body = raw.split('\n---\n', 1)
    m = dict(l.split(': ', 1) for l in fm.strip().split('\n'))
    m['date'] = datetime.date.fromisoformat(m['date'])
    m['blocks'] = [b.strip() for b in re.split(r'\n\s*\n', body.strip()) if b.strip()]
    m['words'] = len(re.findall(r"\S+", body))
    m['mins'] = max(1, round(m['words'] / 230))
    return m

def nice(d): return d.strftime('%-d %B %Y')

def inline(s):
    s = e(s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'~~(.+?)~~', r'<del>\1</del>', s)
    s = re.sub(r'(?<!\*)\*(?!\*)(.+?)\*', r'<em>\1</em>', s)
    return s

def render_body(blocks):
    out = []
    for i, b in enumerate(blocks):
        if b.startswith('> '): out.append('<blockquote><p>%s</p></blockquote>' % inline(b[2:]))
        elif b.startswith('## '): out.append('<h2>%s</h2>' % inline(b[3:]))
        else: out.append('<p%s>%s</p>' % (' class="qbl-lede"' if i == 0 else '', inline(b).replace('\n', '<br>')))
    return '\n        '.join(out)

def stat_html(m):
    if not m.get('stat'): return ''
    n, cap = m['stat'].split('|', 1)
    return '<div class="qbl-stat"><b class="dot">%s</b><span>%s</span></div>\n      ' % (e(n.strip()), e(cap.strip()))

def meta(m):
    return '<b>%s</b><span aria-hidden="true">·</span><time datetime="%s">%s</time><span aria-hidden="true">·</span><span>%d min read</span>' % (e(m['author']), m['date'].isoformat(), nice(m['date']), m['mins'])

BRAND = '<svg viewBox="0 0 563 418" aria-hidden="true"><g fill="#ffffff"><rect x="0" y="0" width="128" height="128" rx="3"/><rect x="0" y="145" width="128" height="128" rx="3"/><rect x="145" y="145" width="128" height="128" rx="3"/><rect x="435" y="145" width="128" height="128" rx="3"/><rect x="0" y="290" width="128" height="128" rx="3"/><rect x="145" y="290" width="128" height="128" rx="3"/><rect x="290" y="290" width="128" height="128" rx="3"/><rect x="435" y="290" width="128" height="128" rx="3"/></g></svg>'
BACK_ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
FWD_ARROW = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
SH = {
 'x': ('Share on X', '<path fill="currentColor" stroke="none" transform="translate(2.4 2.4) scale(.8)" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>'),
 'whatsapp': ('Share on WhatsApp', '<path d="M3.5 20.5l1.2-4.1a8.6 8.6 0 1 1 3.3 3.1z"/><path d="M9.2 8.6c.2 2.9 2.6 5.3 5.5 5.6l1.1-1.2-1.8-1-.8.7a4.4 4.4 0 0 1-2.4-2.4l.7-.8-1-1.8z"/>'),
 'copy': ('Copy link', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
}
def share(url, title):
    u, t = quote(url, safe=''), quote(title, safe='')
    href = {'x': 'https://x.com/intent/post?text=%s&url=%s' % (t, u), 'whatsapp': 'https://wa.me/?text=%s%%20%s' % (t, u)}
    out = []
    for k, (lab, path) in SH.items():
        svg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%s</svg>' % path
        if k == 'copy': out.append('<button class="qbl-share__b" type="button" data-copy="%s" aria-label="%s">%s</button>' % (e(url), lab, svg))
        else: out.append('<a class="qbl-share__b" href="%s" target="_blank" rel="noopener" aria-label="%s">%s</a>' % (e(href[k]), lab, svg))
    return '<div class="qbl-share" aria-label="Share">' + ''.join(out) + '<span class="qbl-share__ok" role="status" hidden>Link copied</span></div>'

def shell(title, desc, url, main, ogtype='website', headx=''):
    return '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://zpdwbajmwmiafosdbttp.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%s</title>
<meta name="description" content="%s">
<meta name="theme-color" content="#0b0b0b">
<link rel="canonical" href="%s">
<meta property="og:type" content="%s">
<meta property="og:site_name" content="PQT">
<meta property="og:title" content="%s">
<meta property="og:description" content="%s">
<meta property="og:url" content="%s">
<meta property="og:image" content="https://blaccuniversal.com/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@blvccuniversal">%s
<link rel="manifest" href="/pqt/manifest.webmanifest">
<link rel="icon" type="image/png" href="/assets/pqt/pqt-icon.png">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/pqt/pqt-apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Doto:wght@700;900&amp;family=Open+Sans:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/pqt/pqt.css?v=2612041800">
<link rel="stylesheet" href="/assets/pqt/pqt-blog.css?v=%s">
</head>
<body>
<div class="pq-land2">
  <div class="pq-blur" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
  <header class="pq-top"><a class="pq-brand" href="/">%s<span>BLACC Universal</span></a></header>
%s
  <footer class="pq-foot">PQT · People, Quests &amp; Triumphs · by BLACC Universal</footer>
</div>
<script src="/assets/pqt/pqt-blog.js?v=%s"></script>
<script src="/assets/pqt/pqt-offline.js?v=261112171"></script>
</body>
</html>
''' % (e(title), e(desc), url, ogtype, e(title), e(desc), url, headx, VER, BRAND, main, VER)

def write(path, content):
    full = os.path.join(ROOT, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, 'w', encoding='utf-8').write(content)

posts = sorted((parse(p) for p in glob.glob(os.path.join(ROOT, '_pqtblog/posts/*.md'))), key=lambda m: m['date'], reverse=True)

# post pages
for i, m in enumerate(posts):
    url = '%s/pqt/blog/%s/' % (SITE, m['slug'])
    nxt = posts[i + 1] if i + 1 < len(posts) else None
    more = ('<a class="qbl-more" href="/pqt/blog/%s/">More from the PQT blog %s</a>' % (nxt['slug'], FWD_ARROW)) if nxt else ('<a class="qbl-more" href="/pqt/blog/">Back to the PQT blog %s</a>' % FWD_ARROW)
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'BlogPosting', 'headline': m['title'], 'datePublished': m['date'].isoformat(),
                     'author': {'@type': 'Organization', 'name': m['author']}, 'publisher': {'@type': 'Organization', 'name': 'BLACC Universal'}, 'mainEntityOfPage': url}, ensure_ascii=False)
    main = '''  <main class="pq-board">
    <div class="pq-lbtop"><a class="pq-back" href="/pqt/blog/">%s Blog</a></div>
    <article class="qbl-art">
      <p class="eyebrow">%s</p>
      <h1 class="qbl-art__title">%s</h1>
      <p class="qbl-meta">%s</p>
      %s<div class="qbl-body">
        %s
      </div>
      <footer class="qbl-art__foot">
        <span class="qbl-by">Written by <b>%s</b></span>
        %s
      </footer>
      <section class="qbl-cm" data-comments data-post="%s" aria-labelledby="cm-%s">
        <h2 class="qbl-cm__h" id="cm-%s"><span data-cm-count>Comments</span></h2>
        <form class="qbl-cm__form" data-cm-form novalidate>
          <input class="qbl-cm__in" name="name" maxlength="40" autocomplete="nickname" placeholder="Your name" aria-label="Your name" required>
          <textarea class="qbl-cm__in qbl-cm__ta" name="body" maxlength="1000" rows="3" placeholder="Join the conversation" aria-label="Your comment" required></textarea>
          <input class="qbl-cm__hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <div class="qbl-cm__row"><span class="qbl-cm__note" data-cm-note>Be kind. No links.</span><button class="qbl-cm__go" type="submit">Post</button></div>
        </form>
        <ol class="qbl-cm__list" data-cm-list></ol>
        <p class="qbl-cm__empty" data-cm-empty hidden>No comments yet. Start the conversation.</p>
      </section>
    </article>
    %s
  </main>''' % (BACK_ARROW, e(m['category']), e(m['title']), meta(m), stat_html(m), render_body(m['blocks']), e(m['author']), share(url, m['title']), m['slug'], m['slug'], m['slug'], more)
    headx = '\n<meta property="article:published_time" content="%s">\n<meta name="author" content="%s">\n<script type="application/ld+json">%s</script>' % (m['date'].isoformat(), e(m['author']), ld.replace('</', '<\\/'))
    write('pqt/blog/%s/index.html' % m['slug'], shell(m['title'] + ' · PQT Blog', m['excerpt'], url, main, 'article', headx))

# index
def card(m):
    return '''<li class="qbl-item"><a class="qbl-card" href="/pqt/blog/%s/">
          <span class="qbl-card__cat">%s</span>
          <span class="qbl-card__t">%s</span>
          <span class="qbl-card__x">%s</span>
          <span class="qbl-meta">%s</span>
        </a></li>''' % (m['slug'], e(m['category']), e(m['title']), e(m['excerpt']), meta(m))

main = '''  <main class="pq-board">
    <div class="pq-lbtop"><a class="pq-back" href="/pqt/">%s PQT</a></div>
    <p class="lb-season">PQT</p>
    <h1 class="lb-h">Blog</h1>
    <p class="qbl-sub"><span>%d %s</span></p>
    <ul class="qbl-list">
      %s
    </ul>
  </main>''' % (BACK_ARROW, len(posts), 'post' if len(posts) == 1 else 'posts', '\n      '.join(card(m) for m in posts))
write('pqt/blog/index.html', shell('Blog · PQT', 'News, recaps and stories from PQT: People, Quests & Triumphs.', SITE + '/pqt/blog/', main))

# feed
items = ''.join('<item><title>%s</title><link>%s/pqt/blog/%s/</link><guid>%s/pqt/blog/%s/</guid><pubDate>%s</pubDate><dc:creator>%s</dc:creator><description>%s</description></item>' % (
    e(m['title']), SITE, m['slug'], SITE, m['slug'], m['date'].strftime('%a, %d %b %Y 09:00:00 +0100'), e(m['author']), e(m['excerpt'])) for m in posts)
write('pqt/blog/feed.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>PQT Blog</title><link>%s/pqt/blog/</link><description>News, recaps and stories from PQT: People, Quests &amp; Triumphs.</description><language>en</language>%s</channel></rss>\n' % (SITE, items))
print('built', len(posts), 'posts')
