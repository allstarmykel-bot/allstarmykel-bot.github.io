// เติมหัวข้อข่าวแพทย์แผนไทยใหม่จาก RSS ของเว็บข่าวใน FEEDS ลง news.json วันละครั้ง (เก็บเฉพาะหัวข้อ วันที่ แหล่งข่าว ลิงก์)
// เพิ่มหรือลบข่าวเองได้ที่ news.json: d = วันที่ (ค.ศ.), t = หัวข้อ, s = แหล่งข่าว, u = ลิงก์, x = วันสุดท้ายที่ให้แสดง, k = ชื่อภาพใน nt/, i = ลิงก์ภาพของข่าวเอง ใส่เฉพาะภาพที่ได้รับอนุญาตแล้ว (x k i ไม่ใส่ก็ได้)
import { readFileSync, writeFileSync } from 'node:fs';
const T = t => encodeURIComponent(t);
const FEEDS = [
  ['Hfocus', 'https://www.hfocus.org/rss.xml', /^https:\/\/www\.hfocus\.org\//],
  ['มติชน', `https://www.matichon.co.th/tag/${T('แพทย์แผนไทย')}/feed`, /^https:\/\/www\.matichon\.co\.th\//],
  ['มติชน', `https://www.matichon.co.th/tag/${T('สมุนไพร')}/feed`, /^https:\/\/www\.matichon\.co\.th\//],
  ['ข่าวสด', `https://www.khaosod.co.th/tag/${T('แพทย์แผนไทย')}/feed`, /^https:\/\/www\.khaosod\.co\.th\//],
  ['ประชาชาติธุรกิจ', `https://www.prachachat.net/tag/${T('สมุนไพร')}/feed`, /^https:\/\/www\.prachachat\.net\//],
  ['เทคโนโลยีชาวบ้าน', `https://www.technologychaoban.com/tag/${T('สมุนไพร')}/feed`, /^https:\/\/www\.technologychaoban\.com\//],
];
const MAX_NEW = 3; // ข่าวใหม่ต่อเว็บต่อวัน
const WANT = /แผนไทย|นวดไทย|สมุนไพร|แพทย์พื้นบ้าน|หมอพื้นบ้าน|ภูมิปัญญาไทย/;
const SKIP = /กัญชา|กระท่อม|พ\.ร\.บ|กฎหมาย|คดี|ร้องเรียน|เถื่อน|อนาจาร|ลวนลาม|เสียชีวิต|ตาย|จับกุม|บุกจับ|ผิดกฎ|สมัคร|จัดซื้อ|ประท้วง|คัดค้าน|ลาออก|พรรค|เลือกตั้ง|หวย|เลขเด็ด|โปรโมชั่น|ลดราคา|แจก|ศพ|ยาเสพติด|อันตราย|เตือนภัย|แฉ|ดราม่า/;
const un = t => t.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
export function parse(xml, src = 'Hfocus', ok = /^https:\/\/www\.hfocus\.org\//) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, b]) => {
    const g = k => un((b.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`)) || [])[1] || '');
    const at = Date.parse(g('pubDate')); return { d: isNaN(at) ? '' : new Date(at + 7 * 36e5).toISOString().slice(0, 10), t: g('title').slice(0, 140), s: src, u: g('link') };
  }).filter(x => x.d && x.t && ok.test(x.u));
}
export function merge(old, fresh, today) {
  const seen = new Set(old.map(x => x.u)), add = fresh.filter(x => WANT.test(x.t) && !SKIP.test(x.t) && !seen.has(x.u));
  const live = [...old, ...add].filter(x => (!x.x || x.x >= today) && (Date.parse(today) - Date.parse(x.d)) / 864e5 <= 200).sort((a, b) => b.d.localeCompare(a.d));
  return { add: add.length, items: live.length >= 3 ? live.slice(0, 14) : old };
}
if (process.argv[1]?.endsWith('news.mjs')) {
  const cur = JSON.parse(readFileSync('news.json', 'utf8')), today = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
  const fresh = [], n = {};
  for (const [src, url, ok] of FEEDS) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }), L = r.ok ? parse(await r.text(), src, ok) : [];
      const pick = L.filter(x => WANT.test(x.t) && !SKIP.test(x.t) && Date.parse(today) - Date.parse(x.d) < 60 * 864e5 && !fresh.some(y => y.u === x.u));
      for (const x of pick) if ((n[src] = (n[src] || 0) + 1) <= MAX_NEW) { fresh.push(x); console.log('  +', x.d, src, x.t); }
      console.log(src, r.status, 'อ่านได้', L.length, 'เข้าเกณฑ์', pick.length);
    } catch (e) { console.log(src, 'ดึงไม่สำเร็จ', e.message); }
  }
  const m = merge(cur.items, fresh, today); console.log('ข่าวใหม่ที่เกี่ยวกับแผนไทย', m.add, 'รวมแสดง', m.items.length);
  if (process.env.DRY) process.exit(0);
  writeFileSync('news.json', JSON.stringify({ updated: today, items: m.items }, null, 1) + '\n');
}
