// เติมหัวข้อข่าวแพทย์แผนไทยใหม่จาก RSS ของ Hfocus ลง news.json วันละครั้ง (เก็บเฉพาะหัวข้อ วันที่ แหล่งข่าว ลิงก์)
// เพิ่มหรือลบข่าวเองได้ที่ news.json: d = วันที่ (ค.ศ.), t = หัวข้อ, s = แหล่งข่าว, u = ลิงก์, x = วันสุดท้ายที่ให้แสดง (ไม่ใส่ก็ได้)
import { readFileSync, writeFileSync } from 'node:fs';
const RSS = 'https://www.hfocus.org/rss.xml';
const WANT = /แผนไทย|นวดไทย|สมุนไพร|แพทย์พื้นบ้าน|หมอพื้นบ้าน|ภูมิปัญญาไทย/;
const SKIP = /กัญชา|กระท่อม|พ\.ร\.บ|กฎหมาย|คดี|ร้องเรียน|เถื่อน|อนาจาร|ลวนลาม|เสียชีวิต|ตาย|จับกุม|บุกจับ|ผิดกฎ|สมัคร|จัดซื้อ|ประท้วง|คัดค้าน|ลาออก/;
const un = t => t.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
export function parse(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, b]) => {
    const g = k => un((b.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`)) || [])[1] || '');
    const at = Date.parse(g('pubDate')); return { d: isNaN(at) ? '' : new Date(at + 7 * 36e5).toISOString().slice(0, 10), t: g('title').slice(0, 140), s: 'Hfocus', u: g('link') };
  }).filter(x => x.d && x.t && /^https:\/\/www\.hfocus\.org\/content\//.test(x.u));
}
export function merge(old, fresh, today) {
  const seen = new Set(old.map(x => x.u)), add = fresh.filter(x => WANT.test(x.t) && !SKIP.test(x.t) && !seen.has(x.u));
  const live = [...old, ...add].filter(x => (!x.x || x.x >= today) && (Date.parse(today) - Date.parse(x.d)) / 864e5 <= 200).sort((a, b) => b.d.localeCompare(a.d));
  return { add: add.length, items: live.length >= 3 ? live.slice(0, 12) : old };
}
if (process.argv[1]?.endsWith('news.mjs')) {
  const cur = JSON.parse(readFileSync('news.json', 'utf8')), today = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
  let fresh = [];
  try { const r = await fetch(RSS, { signal: AbortSignal.timeout(40000) }); if (r.ok) fresh = parse(await r.text()); console.log('RSS', r.status, 'อ่านได้', fresh.length, 'ข่าว'); } catch (e) { console.log('ดึงไม่สำเร็จ', e.message); }
  const m = merge(cur.items, fresh, today); console.log('ข่าวใหม่ที่เกี่ยวกับแผนไทย', m.add, 'รวมแสดง', m.items.length);
  writeFileSync('news.json', JSON.stringify({ updated: today, items: m.items }, null, 1) + '\n');
}
