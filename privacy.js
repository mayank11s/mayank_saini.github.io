/* Reusable privacy-policy renderer.
   URL:  privacy.html?game=<slug>   ->  loads privacy/<slug>.md
   To add a game: drop privacy/<slug>.md next to the others. No HTML to copy. */

/* Shared across every game. Override per game with `developer:` / `email:` in the .md front matter. */
const PRIVACY_DEFAULTS = {
    developer: 'Mayank Saini',
    email: 'mayank1175s@gmail.com'
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* --- Front matter: simple "key: value" lines plus "key:" followed by "- item" lines --- */
function parseFrontMatter(text) {
    const meta = {};
    const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!m) return { meta, body: text };
    let listKey = null;
    m[1].split(/\r?\n/).forEach((line) => {
        if (/^-\s+/.test(line) && listKey) {
            meta[listKey].push(line.replace(/^-\s+/, ''));
            return;
        }
        const kv = line.match(/^([\w-]+):\s*(.*)$/);
        if (!kv) return;
        if (kv[2] === '') { listKey = kv[1]; meta[listKey] = []; }
        else { listKey = null; meta[kv[1]] = kv[2]; }
    });
    return { meta, body: text.slice(m[0].length) };
}

/* --- Inline markdown: bold, links, bare URLs, emails --- */
function inline(raw) {
    let s = esc(raw);
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/(^|[\s(>])(https?:\/\/[^\s<)]+[^\s<).,;])/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    s = s.replace(/(<strong>)?([\w.+-]+@[\w-]+\.[\w.-]+[\w-])(<\/strong>)?/g,
        (all, a, mail, b) => `${a || ''}<a href="mailto:${mail}">${mail}</a>${b || ''}`);
    return s;
}

/* --- Block markdown: ## sections, ### subheads, lists, tables, paragraphs --- */
function renderBody(md) {
    const lines = md.split(/\r?\n/);
    const sections = [];            // { id, num, title, html }
    let cur = { id: 'intro', num: '', title: '', html: '' };
    let i = 0;

    const flushPara = (buf) => buf.length ? `<p>${buf.map(inline).join('<br>')}</p>` : '';

    while (i < lines.length) {
        const line = lines[i];

        if (/^##\s+/.test(line)) {
            sections.push(cur);
            const text = line.replace(/^##\s+/, '');
            const nm = text.match(/^(\d+)\.\s+(.*)$/);
            cur = { id: 's' + (sections.length), num: nm ? nm[1] : '', title: nm ? nm[2] : text, html: '' };
            i++;
        } else if (/^###\s+/.test(line)) {
            cur.html += `<h3>${inline(line.replace(/^###\s+/, '').replace(/^\d+(\.\d+)*\s+/, ''))}</h3>`;
            i++;
        } else if (/^\s*-\s+/.test(line)) {
            let items = '';
            while (i < lines.length && /^\s*-\s+/.test(lines[i])) {
                items += `<li>${inline(lines[i].replace(/^\s*-\s+/, ''))}</li>`;
                i++;
            }
            cur.html += `<ul>${items}</ul>`;
        } else if (/^\|/.test(line)) {
            const rows = [];
            while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
            const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
            const head = cells(rows[0]);
            const bodyRows = rows.slice(2).map(cells);
            cur.html += '<div class="table-wrap"><table><thead><tr>' +
                head.map((h) => `<th>${inline(h)}</th>`).join('') + '</tr></thead><tbody>' +
                bodyRows.map((r) => '<tr>' + r.map((c, k) => `<td data-label="${esc(head[k] || '')}">${inline(c)}</td>`).join('') + '</tr>').join('') +
                '</tbody></table></div>';
        } else if (line.trim() === '') {
            i++;
        } else {
            const buf = [];
            while (i < lines.length && lines[i].trim() !== '' && !/^(#{2,3}\s|\s*-\s|\|)/.test(lines[i])) {
                buf.push(lines[i]); i++;
            }
            cur.html += flushPara(buf);
        }
    }
    sections.push(cur);
    return sections.filter((s) => s.html || s.title);
}

function formatDate(iso) {
    const d = new Date(iso + 'T00:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function renderPage(meta, sections) {
    const intro = sections.find((s) => s.id === 'intro');
    const numbered = sections.filter((s) => s.id !== 'intro');

    const highlights = (meta.highlights || []).map((h) => {
        const [icon, title, text] = h.split('|').map((x) => x.trim());
        return `<div class="hl-card"><div class="hl-icon">${esc(icon || '')}</div>
                <h3>${esc(title || '')}</h3><p>${esc(text || '')}</p></div>`;
    }).join('');

    const toc = numbered.map((s) =>
        `<a href="#${s.id}" data-target="${s.id}"><span>${s.num}</span>${esc(s.title)}</a>`).join('');

    const cards = numbered.map((s) => `
        <section class="policy-section" id="${s.id}">
            <h2>${s.num ? `<span class="sec-num">${s.num}</span>` : ''}${esc(s.title)}</h2>
            ${s.html}
        </section>`).join('');

    return `
        <div class="privacy-hero">
            <p class="eyebrow">Privacy Policy</p>
            <h1>${esc(meta.title)}</h1>
            <div class="meta-chips">
                <span class="chip">Last updated: ${esc(formatDate(meta.updated))}</span>
                <span class="chip">By ${esc(meta.developer)}</span>
                <a class="chip chip-link" href="mailto:${esc(meta.email)}">${esc(meta.email)}</a>
            </div>
        </div>
        ${highlights ? `<div class="hl-grid">${highlights}</div>` : ''}
        <div class="privacy-layout">
            <nav class="privacy-toc" aria-label="Contents"><p>Contents</p>${toc}</nav>
            <div class="privacy-content">
                ${intro && intro.html ? `<div class="policy-intro">${intro.html}</div>` : ''}
                ${cards}
            </div>
        </div>`;
}

function scrollSpy() {
    const links = [...document.querySelectorAll('.privacy-toc a')];
    const secs = links.map((a) => document.getElementById(a.dataset.target));
    const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
            if (e.isIntersecting) {
                links.forEach((a) => a.classList.toggle('active', a.dataset.target === e.target.id));
            }
        });
    }, { rootMargin: '-20% 0px -70% 0px' });
    secs.forEach((s) => s && io.observe(s));
}

async function initPrivacy() {
    const root = document.getElementById('privacy-root');
    const slug = (new URLSearchParams(location.search).get('game') || '').toLowerCase();

    if (!/^[a-z0-9-]+$/.test(slug)) {
        root.innerHTML = '<div class="privacy-error"><h1>Policy not found</h1><p>This link is missing a game name.</p></div>';
        return;
    }

    try {
        const res = await fetch(`privacy/${slug}.md`, { cache: 'no-cache' });
        if (!res.ok) throw new Error(res.status);
        const { meta: fm, body } = parseFrontMatter(await res.text());

        const meta = { ...PRIVACY_DEFAULTS, title: slug, updated: '', ...fm };
        const filled = body
            .replace(/\{\{DEVELOPER\}\}/g, meta.developer)
            .replace(/\{\{EMAIL\}\}/g, meta.email)
            .replace(/\{\{DATE\}\}/g, formatDate(meta.updated));

        document.title = `${meta.title} Privacy Policy | ${meta.developer}`;
        root.innerHTML = renderPage(meta, renderBody(filled));
        document.getElementById('privacy-footer').textContent =
            `© ${new Date().getFullYear()} ${meta.developer}`;
        scrollSpy();
    } catch (err) {
        root.innerHTML = '<div class="privacy-error"><h1>Policy not found</h1><p>We could not find a privacy policy for this game.</p></div>';
    }
}

document.addEventListener('DOMContentLoaded', initPrivacy);
