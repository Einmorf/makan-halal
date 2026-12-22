// Memperbarui komunitas.json dari OpenStreetMap (ODbL). Dijalankan otomatis oleh GitHub Actions.
import fs from "node:fs";
const HOST = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
// area: [selatan, barat, utara, timur]. Urutan penting: yang lebih sempit dulu.
export const BOX = { okubo: [35.6975, 139.695, 35.7045, 139.7055], shinjuku: [35.682, 139.68, 35.716, 139.735], asakusa: [35.704, 139.788, 35.726, 139.806], ueno: [35.695, 139.763, 35.724, 139.788], fuji: [35.44, 138.68, 35.56, 138.83], sapporo: [42.97, 141.25, 43.13, 141.45], otaru: [43.14, 140.95, 43.23, 141.06], furano: [43.28, 142.33, 43.65, 142.55], asahikawa: [43.7, 142.28, 43.83, 142.5], chitose: [42.76, 141.6, 42.86, 141.72] };
const norm = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const DAY = { Su: 0, Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6 };
export function hours(s) {
  if (!s) return null;
  if (s.trim() === "24/7") return [["0123456", "00:00-24:00"]];
  const week = Array(7).fill(null);
  for (let part of s.split(";").map(x => x.trim()).filter(Boolean)) {
    if (/^(PH|SH)\b[^,]*$/.test(part)) continue;
    part = part.replace(/,?\s*(PH|SH)\b/g, "").replace(/"[^"]*"/g, "").trim();
    const m = part.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*[-,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))*)?\s*:?\s*(.*)$/);
    const days = new Set();
    if (!m[1]) for (let i = 0; i < 7; i++) days.add(i);
    else for (const r of m[1].replace(/\s/g, "").split(",")) { const [a, b] = r.split("-"); let i = DAY[a]; days.add(i); while (b && i !== DAY[b]) days.add(i = (i + 1) % 7); }
    const t = m[2].trim();
    if (/^(off|closed)$/i.test(t)) { for (const d of days) week[d] = []; continue; }
    const out = [];
    for (const x of t.split(",").map(y => y.trim())) {
      const h = x.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/); if (!h) return null;
      let [, a, b, c, d] = h.map(Number); if (c * 60 + d <= a * 60 + b) c += 24;
      if (a > 24 || c > 36 || b > 59 || d > 59) return null;
      const p = n => String(n).padStart(2, "0"); out.push(`${p(a)}:${p(b)}-${p(c)}:${p(d)}`);
    }
    for (const d of days) week[d] = out;
  }
  const g = new Map();
  week.forEach((w, d) => { if (w?.length) { const k = w.join("|"); g.set(k, (g.get(k) || "") + d); } });
  return g.size ? [...g].map(([k, d]) => [d, ...k.split("|")]) : null;
}
const FOOD = [[/chicken|karaage/, "chicken", "Ayam"], [/ramen|noodle|udon|soba/, "ramen", "Ramen dan mi"], [/kebab|turkish|arab|lebanese|middle/, "kebab", "Kebab dan Timur Tengah"], [/pizza|italian/, "pizza", "Pizza"], [/sushi|seafood|tempura|japanese/, "don", "Masakan Jepang"], [/hot_?pot|sukiyaki|shabu/, "hoto", "Hot pot"], [/barbecue|yakiniku|steak|grill/, "grill", "Daging panggang"], [/coffee|cafe|burger|dessert/, "cafe", "Kafe"], [/.*/, "curry", "Masakan Asia"]];
export function build(els, data, today) {
  const known = data.places.map(r => ({ r, n: norm(r.n) })), gone = (data.removed || []).map(norm), hrs = {}, places = [], used = new Set();
  for (const e of els) {
    const t = e.tags || {}, la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon, name = t["name:en"] || t.name;
    if (!name || la == null || t.disused || t["opening_hours"] === "closed") continue;
    const a = Object.keys(BOX).find(k => la >= BOX[k][0] && la <= BOX[k][2] && lo >= BOX[k][1] && lo <= BOX[k][3]); if (!a) continue;
    const ns = [t.name, t["name:en"], t["name:ja_rm"], t.brand].map(norm).filter(x => x.length > 3), h = hours(t.opening_hours);
    if (ns.some(n => gone.some(g => g.includes(n) || n.includes(g)))) continue;
    const near = new Set([a, ...(a === "okubo" ? ["shinjuku"] : a === "shinjuku" ? ["okubo"] : a === "asakusa" ? ["ueno"] : a === "ueno" ? ["asakusa"] : [])]);
    const k = known.find(x => near.has(x.r.a) && ns.some(n => n === x.n || (Math.min(n.length, x.n.length) >= 5 && (n.includes(x.n) || x.n.includes(n)))));
    if (k) { if (h && !k.r.h) hrs[k.r.id] = h; continue; }
    const id = `osm-${e.type[0]}${e.id}`; if (used.has(id)) continue; used.add(id);
    const [, ic, w] = FOOD.find(x => x[0].test((t.cuisine || "").toLowerCase() + (t.amenity === "cafe" ? " cafe" : "")));
    const i = []; if (t["diet:halal"] === "only") i.push("Ditandai semua menunya halal"); if (h) i.push("Jam dari OpenStreetMap, cek dulu");
    places.push({ id, a, ic, n: name.slice(0, 60), w, t: 4, h, i, m: [], q: `${name} ${data.places.find(r => r.a === a)?.ad?.split(", ").at(-1) || "Japan"}`, ll: `${la.toFixed(6)},${lo.toFixed(6)}`, ad: [t["addr:block_number"] && [t["addr:block_number"], t["addr:housenumber"]].filter(Boolean).join("-"), t["addr:quarter"] || t["addr:neighbourhood"], t["addr:city"]].filter(Boolean).join(", "), j: "", s: `https://www.openstreetmap.org/${e.type}/${e.id}`, ...(t["drink:alcohol"] === "yes" || t.bar === "yes" ? { al: 1 } : {}) });
  }
  places.sort((x, y) => x.id < y.id ? -1 : 1);
  return { checked: today, hours: hrs, places };
}
async function main() {
  const D = JSON.parse(fs.readFileSync("data.json", "utf8"));
  const q = `[out:json][timeout:90];(${Object.values(BOX).map(b => `nwr["amenity"~"^(restaurant|fast_food|cafe)$"]["diet:halal"~"^(yes|only)$"](${b});`).join("")});out center tags;`;
  let els = null;
  for (let k = 0; k < 12 && !els; k++) {
    const u = HOST[k % HOST.length];
    try {
      const r = await fetch(u, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "makan-halal/1.0 (github.com/Einmorf/makan-halal)" }, body: "data=" + encodeURIComponent(q), signal: AbortSignal.timeout(100000) });
      const j = JSON.parse(await r.text()); if (j.elements?.length) els = j.elements; else console.log(u, "kosong", j.remark || "");
    } catch (e) { console.log(u, String(e).slice(0, 120)); }
    if (!els) await new Promise(r => setTimeout(r, 5000 * (k + 1)));
  }
  if (!els) { console.error("OpenStreetMap tidak bisa dihubungi. Data lama dibiarkan."); process.exit(1); }
  const o = build(els, D, new Date().toISOString().slice(0, 10));
  fs.writeFileSync("komunitas.json", JSON.stringify(o, null, 1) + "\n");
  console.log(`${els.length} tempat dibaca, ${o.places.length} tambahan, ${Object.keys(o.hours).length} jam terisi`);
}
if (process.argv[1]?.endsWith("perbarui.mjs")) main();
