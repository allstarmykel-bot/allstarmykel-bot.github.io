// ดึงหัวข้อข่าวแพทย์แผนไทยจากหน้าสื่อความรู้ของกรมการแพทย์แผนไทยฯ เก็บเฉพาะหัวข้อ วันที่ และลิงก์ ลง news.json
import { readFileSync, writeFileSync } from 'node:fs';
const URL_ = 'https://www.dtam.moph.go.th/health-knowledge-set/';
const SKIP = /กัญชา|จริยธรรม|สมัคร|จัดซื้อ|จัดจ้าง|ประกวดราคา|พ\.ร\.บ|กฎหมาย|ดำเนินคดี|ร้องเรียน|ITA|รายงานผล|ยาเสพติด/i;
const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export function parse(h, now = Date.now()) {
  const re = /<a class="eael-grid-post-link" href="(https:\/\/www\.dtam\.moph\.go\.th\/[a-z-]+\/\d+\/)" title="([^"]*)"[\s\S]*?<time datetime="([A-Za-z]+) (\d+), (\d{4})"/g;
  const out = [], seen = new Set(); let m;
  while ((m = re.exec(h))) {
    const t = m[2].replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    const mo = MON.indexOf(m[3]) + 1, y = +m[5] > 2400 ? +m[5] - 543 : +m[5];
    if (!mo || !t || seen.has(m[1]) || SKIP.test(t)) continue; seen.add(m[1]);
    const d = `${y}-${String(mo).padStart(2, '0')}-${m[4].padStart(2, '0')}`, age = (now - Date.parse(d + 'T00:00:00+07:00')) / 864e5;
    if (age > 200 || (/เชิญ|แถลงข่าว/.test(t) && age > 30)) continue;
    out.push({ d, t: t.slice(0, 130), u: m[1] });
  }
  return out.sort((a, b) => b.d.localeCompare(a.d)).slice(0, 8);
}
if (process.argv[1]?.endsWith('news.mjs')) {
  let old = { items: [] }; try { old = JSON.parse(readFileSync('news.json', 'utf8')); } catch {}
  let items = [];
  try { const r = await fetch(URL_, { signal: AbortSignal.timeout(40000) }); console.log('HTTP', r.status); const h = await r.text(); if (r.ok) items = parse(h); if (!items.length) console.log('DEBUG', h.length, (h.match(/<title>[^<]*/)||[''])[0], (h.match(/eael-grid-post-link/g)||[]).length, (h.match(/<time/g)||[]).length, h.slice(Math.max(0,h.indexOf('eael-grid-post-link')-40)).slice(0,500).replace(/\s+/g,' ')); } catch (e) { console.log('ดึงไม่สำเร็จ', e.message, e.cause?.code || ''); }
  console.log('ได้', items.length, 'ข่าว');
  if (!items.length) { console.log('คงข่าวชุดเดิมไว้'); process.exitCode = 1; }
  else writeFileSync('news.json', JSON.stringify({ updated: new Date().toISOString(), source: URL_, items }, null, 1) + '\n');
}
