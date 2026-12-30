import { UNITS, kind } from './cost.js'
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export const num = (v, d = 2) => (+v.toFixed(d)).toLocaleString('en', { maximumFractionDigits: d })
export function money(v, code) { const whole = Math.abs(v) >= 1000 || Math.abs(v - Math.round(v)) < 0.005; return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(v) }
export const symbol = (code) => new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency').value
/** Grams, millilitres or pieces, in the size people would say. */
export function amount(base, unit) { const k = kind(unit), big = base >= 1000 && k !== 'n', v = big ? base / 1000 : base; return k === 'n' ? `${num(v)} ${unit === 'portion' ? 'portion' : 'piece'}${Math.abs(v - 1) < 1e-9 ? '' : 's'}` : `${num(v, big ? 2 : v < 10 ? 1 : 0)} ${k === 'm' ? (big ? 'kg' : 'g') : big ? 'l' : 'ml'}` }
export const some = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`
/** An amount in the unit it was written in, moved up to kilos or litres when it gets long. */
export const said = (qty, unit) => (unit === 'piece' ? num(qty) : unit === 'portion' ? some(qty, 'portion') : unit === 'cup' ? some(qty, 'cup') : unit === 'g' || unit === 'ml' ? amount(qty, unit) : `${num(qty)} ${unit}`)
export const each = { g: 'gram', kg: 'kg', oz: 'oz', lb: 'lb', ml: 'ml', l: 'litre', tsp: 'tsp', tbsp: 'tbsp', cup: 'cup', 'fl oz': 'fl oz', piece: 'piece', portion: 'portion', dozen: 'dozen' }
export const pack = (i) => `${num(i.qty)} ${i.unit === 'piece' && i.qty !== 1 ? 'pieces' : i.unit}`
/** Rounds a price up to something you would print on a menu. */
export function nice(v) { if (!(v > 0)) return 0; const s = 10 ** (Math.floor(Math.log10(v)) - 1) / 2; return +(Math.ceil(v / s - 1e-9) * s).toFixed(4) }
export const perBig = (i) => { const k = kind(i.unit); return k === 'm' ? ['kg', 1000] : k === 'v' ? ['litre', 1000] : ['piece', 1] }
export const units = (now) => Object.keys(UNITS).map((u) => `<option ${u === now ? 'selected' : ''}>${u}</option>`).join('')
/** Changes the page to match new HTML without replacing what is already right, so typing and clicking are never interrupted. */
export function patch(el, html) { const t = document.createElement(el.tagName); t.innerHTML = html; children(el, t) }
function children(a, b) { const x = [...a.childNodes], y = [...b.childNodes]; y.forEach((n, i) => { if (!x[i]) a.append(n); else if (x[i].nodeType !== n.nodeType || x[i].nodeName !== n.nodeName || x[i].dataset?.key !== n.dataset?.key) x[i].replaceWith(n); else node(x[i], n) }); x.slice(y.length).forEach((n) => n.remove()) }
function node(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name)
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value)
  children(a, b); const busy = a === document.activeElement && a.dataset.busy
  if (busy) return; if (a.nodeName === 'INPUT') { if (a.type === 'checkbox') a.checked = b.checked; else if (a.value !== b.value) a.value = b.value } else if (a.nodeName === 'TEXTAREA') a.value = b.textContent; else if (a.nodeName === 'SELECT') { const s = [...a.options].findIndex((o) => o.hasAttribute('selected')); a.selectedIndex = s < 0 ? 0 : s }
}
