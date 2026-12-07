/*
 * Shared markup renderer for the portfolio.
 *
 * Used in two places so they always agree:
 *   - build.mjs (Node) calls content() to prerender dist/index.html;
 *   - the browser loads this file before app.js, which only refreshes the
 *     experience durations and fills the heatmaps.
 *
 * Plain black-and-white spec sheet: results first, then the details and how
 * they were measured. Nothing here writes style="" (the Worker's CSP forbids it).
 *
 * UMD: a CommonJS module under Node, a global `SiteRender` in the browser.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.SiteRender = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  // New tab for external links and PDFs. In-site pages, fragments and mailto stay in the tab.
  function linkAttrs(url) {
    return /^https?:\/\//.test(url) || /\.pdf$/i.test(url)
      ? ' target="_blank" rel="noopener noreferrer"'
      : '';
  }

  function monthLabel(ym) {
    const [year, month] = ym.split('-');
    return `${MONTHS[Number(month) - 1]} ${year}`;
  }

  function monthName(ym) {
    const [year, month] = ym.split('-');
    return `${MONTH_NAMES[Number(month) - 1]} ${year}`;
  }

  // "Sep 2026" -> "2026-09", "2026" -> "2026", anything else -> null.
  function isoFromDate(text) {
    const value = String(text).trim();
    const m = /^([A-Za-z]{3})[a-z]* (\d{4})$/.exec(value);
    if (m) {
      const idx = MONTHS.indexOf(m[1].toLowerCase());
      if (idx >= 0) return `${m[2]}-${String(idx + 1).padStart(2, '0')}`;
    }
    return /^\d{4}$/.test(value) ? value : null;
  }

  function time(iso, label) {
    return `<time datetime="${esc(iso)}">${esc(label)}</time>`;
  }

  function monthsBetween(start, end, now) {
    const [sy, sm] = start.split('-').map(Number);
    const [ey, em] = end
      ? end.split('-').map(Number)
      : [now.getFullYear(), now.getMonth() + 1];
    return (ey - sy) * 12 + (em - sm) + 1;
  }

  function plural(n, word) {
    return `${n} ${word}${n === 1 ? '' : 's'}`;
  }

  function durationLabel(start, end, now = new Date()) {
    const total = monthsBetween(start, end, now);
    const years = Math.floor(total / 12);
    const months = total % 12;
    const parts = [];
    if (years) parts.push(plural(years, 'year'));
    if (months) parts.push(plural(months, 'month'));
    return parts.join(', ') || 'under a month';
  }

  const pad = (n) => String(n).padStart(2, '0');

  // Section wrapper: a small mono label, then the body.
  function section(id, label, title, body, cls = '') {
    return `
      <section id="${id}" class="block${cls ? ` ${cls}` : ''}" aria-labelledby="${id}-h">
        <h2 id="${id}-h" class="sec mono"><span class="num">${esc(label)}</span> ${esc(title)}</h2>
        ${body}
      </section>`;
  }

  function subhead(title) {
    return `<h3 class="sub mono">${esc(title)}</h3>`;
  }

  // Order and wording of the header links.
  const LINK_ORDER = ['github', 'leetcode', 'linkedin', 'email', 'resume'];
  const LINK_TEXT = { github: 'GitHub', leetcode: 'LeetCode', linkedin: 'LinkedIn', email: 'Email', resume: 'Résumé (PDF)' };

  function header(profile) {
    const links = LINK_ORDER
      .map((label) => profile.links.find((l) => l.label === label))
      .filter(Boolean)
      .map((l) => `<li><a href="${esc(l.url)}"${linkAttrs(l.url)}>${esc(LINK_TEXT[l.label] || l.label)}</a></li>`)
      .join('');
    return `
      <header class="head" id="top">
        <p class="role mono">${esc(profile.role)}</p>
        <h1 class="name">${esc(profile.name)}</h1>
        <p class="tagline">${esc(profile.tagline || profile.bio[0])}</p>
        <p class="status mono"><span class="dot" aria-hidden="true">●</span> ${esc(profile.status)}</p>
        <ul class="links mono" aria-label="Links">${links}</ul>
      </header>`;
  }

  // Every link a project has, in the order the ledger and the detail list show them.
  function linksFor(p) {
    const out = [];
    if (p.caseStudy) out.push(`<a href="${esc(p.caseStudy)}">case study</a>`);
    if (p.paper) out.push(`<a href="${esc(p.paper.url)}"${linkAttrs(p.paper.url)} title="${esc(p.paper.title)}">preprint</a>`);
    (p.links || []).forEach((l) => out.push(`<a href="${esc(l.url)}"${linkAttrs(l.url)}>${esc(l.label)}</a>`));
    if (p.code) {
      out.push(p.url
        ? `<a href="${esc(p.url)}"${linkAttrs(p.url)}>${esc(p.code)}</a>`
        : `<span class="quiet">${esc(p.code)}</span>`);
    }
    return out;
  }

  const inlineList = (items, cls = '') => `<ul class="inline mono${cls ? ` ${cls}` : ''}">${items.map((a) => `<li>${a}</li>`).join('')}</ul>`;

  // The centrepiece: one row per project, headline figure first, then how it was measured.
  // Rows without a key show n/a rather than a figure taken from elsewhere.
  function ledger(list) {
    const rows = list.map((p, i) => {
      const metric = p.key
        ? `<span class="v">${esc(p.key.value)}</span>`
        : '<span class="v na" aria-label="no headline figure">—</span>';
      const measured = `${p.key ? `<span class="on">${esc(p.key.label)}</span>` : ''}<span class="proof">${esc(p.proof)}</span>`;
      return `
          <tr>
            <th scope="row" class="pname"><span class="no mono">${pad(i + 1)}</span> ${esc(p.title)}</th>
            <td class="metric mono">${metric}</td>
            <td class="measured">${measured}</td>
            <td class="verdict mono">${p.tag ? esc(p.tag) : ''}</td>
            <td class="ilinks">${inlineList(linksFor(p))}</td>
          </tr>`;
    }).join('');
    return `
      <div class="ledger-wrap">
        <table class="ledger">
          <caption class="sr">Headline results per project, with how each was measured</caption>
          <thead>
            <tr><th scope="col">Project</th><th scope="col">Headline</th><th scope="col">Measured on</th><th scope="col">Verdict</th><th scope="col">Links</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  // Each project in detail: one sentence, then a spec list, then links.
  function projects(list, more = []) {
    const items = list.map((p, i) => {
      const spec = [
        p.role && ['Role', p.role],
        p.tag && ['Award / tag', p.tag],
        ['Proof', p.proof],
        p.code && ['Status', p.code]
      ].filter(Boolean).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
      return `
          <li class="proj" id="proj-${pad(i + 1)}">
            <h3 class="proj-title"><span class="no mono">${pad(i + 1)}</span> ${esc(p.title)}</h3>
            <p class="what">${esc(p.what)}</p>
            <dl class="spec mono">${spec}</dl>
            ${inlineList(linksFor(p), 'links-row')}
          </li>`;
    }).join('');
    const also = more.length ?`<div class="also"><h3 class="sub mono">Also on GitHub</h3>${inlineList(more.map((r) => `<a href="${esc(r.url)}"${linkAttrs(r.url)}>${esc(r.name)}</a>`))}</div>` : '';
    return section('work', '02', 'Projects', `<ol class="projects">${items}</ol>${also}`);
  }

  // Work in progress: title, what, status in grey mono.
  function building(list) {
    if (!list.length) return '';
    const items = list.map((p) => `
          <li class="build-item">
            <h3 class="build-title">${esc(p.title)}</h3>
            <p class="what">${esc(p.what)}</p>
            <p class="st mono">${esc(p.status)}</p>
            ${p.code ? `<p class="code mono">${p.url ? `<a href="${esc(p.url)}"${linkAttrs(p.url)}>${esc(p.code)}</a>` : `<span class="quiet">${esc(p.code)}</span>`}</p>` : ''}
          </li>`).join('');
    return section('now', '03', 'Building now', `<ul class="build">${items}</ul>`);
  }

  // Key/value list: the date or label on the left, the entry on the right.
  function kv(rows) {
    return `<dl class="kv">${rows.map(([k, v]) => `<div><dt class="mono">${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  }

  function experience(list, now) {
    const rows = list.map((job) => {
      const dates = `${time(job.start, monthName(job.start))} – ${job.end ? time(job.end, monthName(job.end)) : 'now'}`;
      const endAttr = job.end ? ` data-end="${esc(job.end)}"` : '';
      const duration = `<span class="dur" data-start="${esc(job.start)}"${endAttr}>${esc(durationLabel(job.start, job.end, now))}</span>`;
      const body = `<strong class="role-name">${esc(job.role)}</strong><br>${esc(job.company)}${job.description ? `<span class="what">${esc(job.description)}</span>` : ''}`;
      return [`${dates}<br>${duration}`, body];
    });
    return subhead('Experience') + kv(rows);
  }

  // Wins (recognition), newest first, as date | event | result.
  function awards(list) {
    const rows = list.map((win) => {
      const iso = isoFromDate(win.date);
      const date = iso ? time(iso, win.date) : esc(win.date);
      const source = win.source ? ` <a class="mono" href="${esc(win.source)}"${linkAttrs(win.source)}>source ↗</a>` : '';
      return [date, `${esc(win.event)}<span class="result${win.highlight ? ' hi' : ''}">${esc(win.result)}</span>${source}`];
    });
    return subhead('Recognition') + kv(rows);
  }

  function education(list, credentials) {
    const rows = list.map((edu) => [esc(edu.dates), `<strong class="role-name">${esc(edu.title)}</strong><br>${esc(edu.subtitle)}`]);
    const creds = credentials.length
      ? `${subhead('Credentials')}<ul class="plain">${credentials.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`
      : '';
    return `${subhead('Education')}${kv(rows)}${creds}`;
  }

  function skills(groups) {
    const rows = groups.map((g) => [esc(g.group), g.items.map((item) => esc(item)).join(' · ')]);
    return section('stack', '05', 'Skills', kv(rows));
  }

  // Heatmaps are the only parts filled in by app.js. Without JavaScript the link below is what a reader gets.
  function activity(username, leetcodeHandle) {
    const ghUrl = `https://github.com/${encodeURIComponent(username)}`;
    const lcUrl = `https://leetcode.com/u/${encodeURIComponent(leetcodeHandle)}/`;
    const body = `
        <div class="heat-pair">
          <div class="heat-block">
            <h3 class="caption mono">GitHub · last 365 days</h3>
            <div id="contributions" data-handle="${esc(username)}"><p class="muted">The contribution calendar needs JavaScript. <a href="${esc(ghUrl)}"${linkAttrs(ghUrl)}>See activity on GitHub →</a></p></div>
          </div>
          <div class="heat-block">
            <h3 class="caption mono">LeetCode · last 365 days</h3>
            <div id="leetcode" data-handle="${esc(leetcodeHandle)}"><p class="muted">The LeetCode calendar needs JavaScript. <a href="${esc(lcUrl)}"${linkAttrs(lcUrl)}>See it on LeetCode →</a></p></div>
          </div>
        </div>`;
    return section('activity', '06', 'Activity', body);
  }

  function footer(name, now) {
    return `
      <footer class="foot mono">
        <div class="wrap"><p>© ${now.getFullYear()} ${esc(name)} · built from content.json · <a href="/llms.txt">llms.txt</a></p></div>
      </footer>`;
  }

  /*
   * Full page body (everything inside <main id="portfolio">). Pure function of
   * the content data and the date, so build.mjs output matches the browser.
   */
  function content(data, options = {}) {
    const now = options.now || new Date();
    const profile = data.profile;
    const handle = profile.handle;
    return [
      '<div class="wrap">',
      header(profile),
      section('results', '01', 'Results', ledger(data.projects)),
      projects(data.projects, data.moreProjects),
      building(data.building || []),
      section('experience', '04', 'Record',
        `<div class="record-grid">`
        + `<div>${experience(data.experience, now)}</div>`
        + `<div>${awards(data.wins)}</div>`
        + `<div>${education(data.education || [], data.credentials || [])}</div>`
        + `</div>`),
      skills(data.skills),
      activity(handle, profile.leetcodeHandle || handle),
      '</div>',
      footer(profile.name, now)
    ].join('');
  }

  /* Browser only: recompute durations for roles that have no end date. */
  function refreshDurations(scope, now = new Date()) {
    if (!scope) return;
    scope.querySelectorAll('[data-start]:not([data-end])').forEach((el) => {
      el.textContent = durationLabel(el.getAttribute('data-start'), null, now);
    });
  }

  return {
    esc,
    linkAttrs,
    monthLabel,
    durationLabel,
    content,
    refreshDurations
  };
});
