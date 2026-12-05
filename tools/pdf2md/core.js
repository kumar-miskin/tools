// pdf2md core: runs in the browser with pdf.js (vendored). Text PDFs only. No network, no upload.
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const HYPHEN = '[\\u002D\\u2010\\u2011]';
const joinLines = (a, b) => (new RegExp('[A-Za-z]' + HYPHEN + '$').test(a) && /^[a-z]/.test(b) ? a.slice(0, -1) + b : a + ' ' + b);
export async function pdfToMarkdown(pdfjsLib, data, onProgress) {
  const doc = await pdfjsLib.getDocument({ data }).promise;
  const lines = []; // {page, y, size, text, x}
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = tc.items.filter(i => i.str !== undefined && i.transform).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], size: Math.hypot(i.transform[0], i.transform[1]) || Math.abs(i.transform[3]), w: i.width }));
    items.sort((a, b) => (Math.abs(b.y - a.y) > 2 ? b.y - a.y : a.x - b.x));
    let cur = null;
    for (const it of items) {
      if (!it.s.trim() && !cur) continue;
      const avg = cur ? cur.sizeSum / (cur.chars || 1) : 0;
      if (cur && Math.abs(it.y - cur.y) <= Math.max(1.5, avg * 0.25)) {
        const gap = it.x - cur.endX;
        cur.text += (gap > avg * 0.2 && !cur.text.endsWith(' ') && !it.s.startsWith(' ') ? ' ' : '') + it.s;
        cur.endX = Math.max(cur.endX, it.x + (it.w || 0)); cur.chars += it.s.length; cur.sizeSum += it.size * it.s.length;
      } else {
        if (cur) lines.push(cur);
        cur = { page: p, y: it.y, x: it.x, text: it.s, endX: it.x + (it.w || 0), chars: it.s.length, sizeSum: it.size * it.s.length };
      }
    }
    if (cur) lines.push(cur);
    onProgress && onProgress(p, doc.numPages);
  }
  const dehy = new RegExp('([a-z])' + HYPHEN + ' (?=[a-z])', 'g');
  const L = lines.map(l => ({ ...l, text: l.text.replace(/\s+/g, ' ').replace(dehy, '$1').trim(), size: l.chars ? l.sizeSum / l.chars : 0 })).filter(l => l.text);
  if (!L.length) return { markdown: '', pages: doc.numPages, note: 'No selectable text found. This looks like a scanned PDF. OCR is not supported.' };
  // body size = size carrying the most characters
  const bySize = new Map();
  for (const l of L) { const k = Math.round(l.size * 2) / 2; bySize.set(k, (bySize.get(k) || 0) + l.text.length); }
  const body = [...bySize.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const minX = Math.min(...L.map(l => l.x));
  const out = []; let para = null, prev = null;
  const flush = () => { if (para) { out.push(para.prefix + para.text); para = null; } };
  const bullet = /^([•‣◦·–—\-*])\s+/, numbered = /^(\d{1,3})[.)]\s+/;
  for (const l of L) {
    const ratio = l.size / body;
    const heading = ratio >= 1.15 && l.text.length <= 140 && l.x - minX < 15;
    const gap = prev && prev.page === l.page ? prev.y - l.y : null;
    const newPara = !prev || prev.page !== l.page ? false : gap > Math.max(prev.size, l.size) * 1.7;
    const isBul = bullet.test(l.text), isNum = numbered.test(l.text), isInd = !heading && l.x - minX >= 15 && l.text.length <= 200;
    if (heading) {
      flush();
      const lvl = ratio >= 1.8 ? '# ' : ratio >= 1.4 ? '## ' : '### ';
      const last = out[out.length - 1];
      if (last && last.startsWith(lvl) && prev && prev.heading && gap !== null && gap < l.size * 1.8) out[out.length - 1] = last + ' ' + l.text; // wrapped heading
      else out.push(lvl + l.text);
    } else if (isBul || isNum || isInd) {
      if (isInd && !isBul && !isNum && para && para.prefix && para.text.length >= 60 && prev && !newPara && !prev.heading) {
        para.text = joinLines(para.text, l.text); // wrapped list-item line
      } else {
        flush();
        const nb = numbered.exec(l.text);
        para = { prefix: nb ? nb[1] + '. ' : '- ', text: l.text.replace(bullet, '').replace(numbered, '') };
      }
    } else if (para && !newPara && prev && !prev.heading) {
      para.text = joinLines(para.text, l.text);
    } else { flush(); para = { prefix: '', text: l.text }; }
    prev = { ...l, heading };
  }
  flush();
  // join list items separated by blank lines only when consecutive
  const md = out.reduce((acc, line, i) => acc + (i ? (/^(- |\d+\. )/.test(line) && /^(- |\d+\. )/.test(out[i - 1]) ? '\n' : '\n\n') : '') + line, '');
  return { markdown: md + '\n', pages: doc.numPages, note: null };
}
