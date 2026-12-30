// What a dish costs. Weights are worked out in grams, volumes in millilitres, and everything else in pieces.
export const UNITS = { g: ['m', 1], kg: ['m', 1000], oz: ['m', 28.3495], lb: ['m', 453.592], ml: ['v', 1], l: ['v', 1000], tsp: ['v', 5], tbsp: ['v', 15], cup: ['v', 240], 'fl oz': ['v', 29.5735], piece: ['n', 1], portion: ['n', 1], dozen: ['n', 12] }
export const kind = (u) => UNITS[u][0], CUP = 240
/** Turns an amount into grams, millilitres or pieces, whichever the item is bought or made in. Null when a weight is missing. */
export function convert(qty, unit, to, item = {}) {
  const [a, f] = UNITS[unit], b = kind(to), v = qty * f; if (a === b) return v
  const g = a === 'm' ? v : a === 'v' ? (item.cup ? (v * item.cup) / CUP : null) : item.each ? v * item.each : null; if (g === null) return null
  return b === 'm' ? g : b === 'v' ? (item.cup ? (g * CUP) / item.cup : null) : item.each ? g / item.each : null
}
/** Price of one gram, millilitre or piece that ends up in the food. */
export const rate = (i) => (i.price === null || !(i.qty > 0) ? null : i.price / (i.qty * UNITS[i.unit][1]) / (i.usable / 100))

/** Costs every recipe once. Each line says what it costs, or why that is not known. */
export function costs(book) {
  const items = new Map(book.items.map((i) => [i.id, i])), recipes = new Map(book.recipes.map((r) => [r.id, r])), done = new Map(), open = new Set()
  const one = (r) => {
    if (done.has(r.id)) return done.get(r.id); open.add(r.id)
    const out = { food: 0, minutes: r.minutes, lines: [], gaps: new Set(), made: r.makes * UNITS[r.unit][1] }
    for (const l of r.lines) {
      const item = items.get(l.of), sub = recipes.get(l.of), line = { cost: null, why: null }; out.lines.push(line)
      if (l.qty === null) { line.cost = 0; line.why = 'taste'; continue }
      if (item) { const q = convert(l.qty, l.unit, item.unit, item), p = rate(item); if (p === null) line.why = 'price'; else if (q === null) line.why = 'weight'; else line.cost = q * p; if (line.why) out.gaps.add(item.id) }
      else if (sub && !open.has(sub.id)) { const c = one(sub), q = convert(l.qty, l.unit, sub.unit); for (const g of c.gaps) out.gaps.add(g); if (q === null) { line.why = 'made'; out.gaps.add(sub.id) } else { const k = q / c.made; line.cost = c.food * k; out.minutes += c.minutes * k; if (c.gaps.size) line.why = 'inside' } }
      else { line.why = 'loop'; out.gaps.add(l.of) }
      out.food += line.cost ?? 0
    }
    open.delete(r.id); done.set(r.id, out); return out
  }
  for (const r of book.recipes) one(r); return done
}
/** The selling side of one dish: everything is for one portion, piece or kilo. */
export function dish(book, r, c = costs(book).get(r.id)) {
  const food = c.food / r.makes, work = ((c.minutes / 60) * book.wage) / r.makes, net = r.price === null ? null : r.price / (1 + book.tax / 100), target = r.target ?? book.target
  return { food, work, net, target, share: net ? (food / net) * 100 : null, profit: net === null ? null : net - food - work, ask: (food / (target / 100)) * (1 + book.tax / 100), whole: !c.gaps.size, week: net === null || !r.sold ? null : (net - food - work) * r.sold }
}
/** Would using recipe `child` inside `parent` make a circle? */
export function circles(book, parent, child) { const seen = new Set(), go = (id) => id === parent || (!seen.has(id) && (seen.add(id), book.recipes.find((r) => r.id === id)?.lines.some((l) => go(l.of)) ?? false)); return go(child) }
export const usedIn = (book, id) => book.recipes.filter((r) => r.lines.some((l) => l.of === id))

/** Sorts a menu by how well each dish sells and how much it earns, compared with the rest of the menu. */
export function verdicts(book, all = costs(book)) {
  const on = book.recipes.filter((r) => r.menu && r.sold > 0 && r.price !== null).map((r) => ({ r, d: dish(book, r, all.get(r.id)) })), out = new Map(), sold = on.reduce((t, x) => t + x.r.sold, 0); if (on.length < 3) return out
  const mean = on.reduce((t, x) => t + (x.d.net - x.d.food) * x.r.sold, 0) / sold, popular = (sold / on.length) * 0.7
  for (const { r, d } of on) { const p = r.sold >= popular, m = d.net - d.food >= mean; out.set(r.id, p && m ? 'keep' : p ? 'earn' : m ? 'push' : 'think') } return out
}

/** Everything needed to make these dishes: what to prepare, and what to buy. */
export function gather(book, orders) {
  const items = new Map(book.items.map((i) => [i.id, i])), recipes = new Map(book.recipes.map((r) => [r.id, r])), need = new Map(), make = new Map(), odd = []
  const walk = (r, k, path) => { // k is how many batches
    for (const l of r.lines) {
      const item = items.get(l.of), sub = recipes.get(l.of)
      if (l.qty === null) { if (item && !need.has(item.id)) need.set(item.id, 0); continue }
      if (item) { const q = convert(l.qty, l.unit, item.unit, item); if (q === null) odd.push({ item, qty: l.qty * k, unit: l.unit }); else need.set(item.id, (need.get(item.id) ?? 0) + (q * k) / (item.usable / 100)) }
      else if (sub && !path.includes(sub.id)) { const q = convert(l.qty, l.unit, sub.unit); if (q === null) { odd.push({ item: sub, qty: l.qty * k, unit: l.unit }); continue } const b = (q * k) / (sub.makes * UNITS[sub.unit][1]); make.set(sub.id, (make.get(sub.id) ?? 0) + b); walk(sub, b, [...path, sub.id]) }
    }
  }
  for (const o of orders) { const r = recipes.get(o.id); if (r && o.qty > 0) walk(r, o.qty / r.makes, [r.id]) }
  const buy = [...need].map(([id, base]) => { const item = items.get(id), pack = item.qty * UNITS[item.unit][1], packs = base ? Math.ceil(base / pack - 1e-9) : 0; return { item, base, packs, cost: item.price === null ? null : packs * item.price, used: item.price === null ? null : (base / pack) * item.price } })
  return { buy, odd, prep: [...make].map(([id, batches]) => ({ r: recipes.get(id), batches })) }
}

// ---- Reading what people type or paste ----
const NAMES = { g: 'g gm gms gram grams gr', kg: 'kg kgs kilo kilos kilogram kilograms', oz: 'oz ounce ounces', lb: 'lb lbs pound pounds', ml: 'ml mls millilitre millilitres milliliter milliliters', l: 'l lt ltr ltrs litre litres liter liters', tsp: 'tsp tsps teaspoon teaspoons', tbsp: 'tbsp tbsps tbs tablespoon tablespoons', cup: 'cup cups', piece: 'piece pieces pc pcs no nos', portion: 'portion portions serving servings plate plates', dozen: 'dozen dozens doz' }
const WORD = new Map(Object.entries(NAMES).flatMap(([u, s]) => s.split(' ').map((w) => [w, u]))), FRAC = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 }
const tidy = (s) => s.replace(/(\d),(?=\d{2,3}(\D|$|,\d))/g, '$1').replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/⁄/g, '/').trim()
const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+\s?[½¼¾⅓⅔⅛⅜⅝⅞]|[½¼¾⅓⅔⅛⅜⅝⅞]|\d*\.?\d+)`
export function number(s) { s = s.trim(); const f = s.match(/[½¼¾⅓⅔⅛⅜⅝⅞]$/); if (f) return (+s.slice(0, -1) || 0) + FRAC[f[0]]; const m = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/); if (m) return +m[3] ? +(m[1] ?? 0) + m[2] / m[3] : NaN; return +s }
const unitAt = (s) => { const two = s.match(/^(fl\.?\s*oz|fluid ounces?)\b\.?\s*/i); if (two) return ['fl oz', s.slice(two[0].length)]; const m = s.match(/^([a-z]+)\b\.?\s*/i); const u = m && (m[1] === 'T' ? 'tbsp' : WORD.get(m[1].toLowerCase())); return u ? [u, s.slice(m[0].length)] : [null, s] }
/** Reads "1½ cups flour, sifted", "Butter 200 g" or "salt to taste". */
export function readLine(text) {
  let s = tidy(text).replace(/^[-•*▢☐]\s*/, ''), note = ''; if (!s) return null
  s = s.replace(/\(([^)]*)\)/g, (_, a) => { note = [note, a.trim()].filter(Boolean).join(', '); return ' ' }).replace(/\s+/g, ' ').trim()
  const cut = s.match(/^(.*?[^\d\s].*?),\s*(.+)$/); if (cut) { s = cut[1]; note = [cut[2], note].filter(Boolean).join(', ') }
  let qty = null, unit = null, name = s, m = s.match(new RegExp(`^(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?\\s*(.*)$`, 'i'))
  if (m && m[3] && (/^\s/.test(s.slice(s.length - m[3].length - 1)) || unitAt(m[3])[0])) { qty = number(m[2] ?? m[1]); [unit, name] = unitAt(m[3]) }
  else if ((m = s.match(new RegExp(`^(.*?\\D)\\s*[-:]?\\s(${NUM})\\s*([a-z. ]*)$`, 'i')))) { const [u, rest] = unitAt(m[3]); if (!rest) { qty = number(m[2]); unit = u; name = m[1] } }
  if (qty === null) { const t = name.match(/^(.*?)\s*,?\s*(to taste|as needed|as required|for garnish|optional)$/i) ?? name.match(/^()(?:a )?(?:pinch|dash|handful)(?: of)?\s+/i); if (t) { note = [t[2] ?? 'a little', note].filter(Boolean).join(', '); name = t[2] ? t[1] : name.slice(t[0].length) } }
  name = name.replace(/^of\s+/i, '').replace(/[\s:–-]+$/, '').trim(); if (!/\p{L}/u.test(name) || !(qty === null || (qty > 0 && isFinite(qty)))) return null
  return { qty, unit: qty === null ? 'g' : unit ?? 'piece', name: name.slice(0, 60), note: note.slice(0, 120) }
}
/** Reads "Butter 500 g ₹275", or the same split over cells copied from a spreadsheet. */
export function readPrice(text) {
  const s = tidy(text).replace(/₹|rs\.?(?=\s*\d)|inr|[$€£]/gi, ' ').replace(/[\t,;|]+/g, ' ').replace(/\s[-–=@:]+\s/g, ' ').replace(/\/-/g, '').replace(/\s+/g, ' ').trim()
  let m = s.match(new RegExp(`^(.+?)\\s+(${NUM})\\s*([a-z. ]+?)\\s+(\\d*\\.?\\d+)$`, 'i')); if (m) { const [unit, rest] = unitAt(m[3] + ' '); if (unit && !rest.trim()) return { name: m[1].slice(0, 60), qty: number(m[2]), unit, price: +m[4] } }
  m = s.match(/^(.+?)\s+(\d*\.?\d+)\s*(?:per|a|\/)?\s*([a-z]+)$/i); if (m) { const u = WORD.get(m[3].toLowerCase()); if (u && /(?:per|\/)\s*[a-z]+$/i.test(s)) return { name: m[1].slice(0, 60), qty: 1, unit: u, price: +m[2] } } return null
}
const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}\p{M} ]+/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').map((w) => (/^[a-z]{4,}$/.test(w) ? w.replace(/ies$/, 'y').replace(/(o|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1') : w)).join(' ')
export const same = (a, b) => plain(a) === plain(b)
export const find = (list, name) => { const p = plain(name); return p ? list.find((x) => plain(x.name) === p) : undefined }

// ---- Typical weights, in grams for a level 240 ml cup and for one piece ----
const TYPICAL = [['flour maida', 125], ['atta', 120], ['besan', 92], ['corn flour cornflour cornstarch', 128], ['semolina rava suji sooji', 167], ['sugar', 200], ['brown sugar', 220], ['icing sugar powdered sugar', 120], ['jaggery', 200], ['butter', 227], ['ghee oil', 218], ['milk', 244], ['cream', 240], ['curd yogurt yoghurt dahi', 245], ['honey', 340], ['cocoa powder', 86], ['rice', 185], ['salt', 288], ['baking powder', 221], ['baking soda', 221], ['oat', 81], ['water', 240], ['egg', 243, 50], ['onion', 160, 110], ['tomato', 180, 120], ['potato', 150, 170], ['lemon', 244, 60], ['garlic clove', 136, 3], ['banana', 150, 118]]
/** A usual weight for something, by its name. Longest match wins, and it is only ever a starting point. */
export function typical(name) {
  const w = ` ${plain(name)} `; let best = null, long = 0
  for (const [names, cup, each] of TYPICAL) { const p = plain(names), tries = /^(corn flour|icing|brown|cocoa|baking|garlic)/.test(p) ? (p.startsWith('corn') ? ['corn flour', 'cornflour', 'cornstarch'] : p.startsWith('icing') ? ['icing sugar', 'powdered sugar'] : [p]) : p.split(' '); for (const t of tries) if (w.includes(` ${t} `) && t.length > long) { long = t.length; best = { cup, ...(each && { each }) } } }
  return /powder|flake|paste|sauce|puree|chip|bread|noodle|vinegar|seed|leaf|leave|juice|essence|extract|dried/.test(w) && !/ (cocoa|baking|milk) powder /.test(w) ? {} : / milk powder | condensed | ice cream | coconut | peanut butter /.test(w) ? {} : best ?? {}
}

// ---- The book ----
export const fresh = (money = 'INR') => ({ v: 1, name: '', money, target: 32, tax: 0, wage: 0, items: [], recipes: [], cook: [] })
export const newItem = (id, name) => ({ id, name, price: null, qty: 1, unit: 'kg', usable: 100, ...typical(name), was: [] })
export const newRecipe = (id, name, menu = true) => ({ id, name, menu, makes: menu ? 1 : 1, unit: menu ? 'portion' : 'kg', lines: [], price: null, target: null, minutes: 0, sold: 0, method: '' })
let count = 0; export const newId = (p) => p + Date.now().toString(36) + (count++).toString(36)
/** Checks a book that came from a file. */
export function clean(d) {
  try {
    if (!d || typeof d !== 'object' || !Array.isArray(d.items) || !Array.isArray(d.recipes)) return null
    const num = (v, lo, hi, or) => (v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : or), text = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, n) : ''), unit = (u, or) => (Object.hasOwn(UNITS, u) ? u : or), few = 1e-4, lots = 1e7, seen = new Set()
    const ok = (id) => typeof id === 'string' && /^[a-z0-9]{1,30}$/i.test(id) && !(id in {}) && !seen.has(id) && seen.add(id)
    const items = d.items.filter((i) => i && ok(i.id)).slice(0, 3000).map((i) => { const o = { id: i.id, name: text(i.name, 60) || 'Ingredient', price: num(i.price, 0, lots, null), qty: num(i.qty, few, lots, 1), unit: unit(i.unit, 'kg'), usable: num(i.usable, 1, 100, 100), was: (Array.isArray(i.was) ? i.was : []).filter((w) => w && /^\d{4}-\d\d-\d\d$/.test(w.d)).slice(-24).map((w) => ({ d: w.d, r: num(w.r, 0, lots, 0) })) }; for (const k of ['cup', 'each']) { const v = num(i[k], few, lots, null); if (v !== null && +i[k] > 0) o[k] = v } return o })
    const recipes = d.recipes.filter((r) => r && ok(r.id)).slice(0, 2000).map((r) => ({ id: r.id, name: text(r.name, 60) || 'Recipe', menu: r.menu !== false, makes: num(r.makes, few, lots, 1), unit: unit(r.unit, 'portion'), lines: (Array.isArray(r.lines) ? r.lines : []).filter((l) => l).slice(0, 200).map((l) => ({ of: l.of, qty: l.qty === null ? null : num(l.qty, 0, lots, 0), unit: unit(l.unit, 'g'), note: text(l.note, 120) })), price: num(r.price, 0, lots, null), target: num(r.target, 1, 100, null), minutes: num(r.minutes, 0, 1e5, 0), sold: num(r.sold, 0, 1e6, 0), method: text(r.method, 8000) }))
    const known = new Set([...items, ...recipes].map((x) => x.id)), book = { v: 1, name: text(d.name, 60), money: /^[A-Z]{3}$/.test(d.money) ? d.money : 'INR', target: num(d.target, 1, 100, 32), tax: num(d.tax, 0, 100, 0), wage: num(d.wage, 0, lots, 0), items, recipes, cook: [], ...(d.example === true && { example: true }) }
    const all = recipes.map((r) => r.lines.filter((l) => known.has(l.of))); for (const r of recipes) r.lines = []; recipes.forEach((r, i) => { for (const l of all[i]) if (!circles(book, r.id, l.of)) r.lines.push(l) })
    const cooks = new Set(); book.cook = (Array.isArray(d.cook) ? d.cook : []).filter((o) => o && recipes.some((r) => r.id === o.id) && !cooks.has(o.id) && cooks.add(o.id)).map((o) => ({ id: o.id, qty: num(o.qty, 0, 1e6, 0) }))
    return book
  } catch { return null }
}
