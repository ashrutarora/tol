import { UNITS, kind, rate, costs, dish, circles, usedIn, verdicts, gather, readLine, readPrice, find, typical, fresh, newItem, newRecipe, newId, clean } from './cost.js'
import { esc, num, money, symbol, amount, said, some, each, pack, nice, perBig, units, patch } from './text.js'
import { example } from './starter.js'

const $ = (s) => document.querySelector(s), KEY = 'tol', copy = structuredClone, narrow = matchMedia('(max-width: 800px)')
let book = clean(load()) ?? example(), past = [], ahead = [], view = 'recipes', at = narrow.matches ? null : book.recipes[0]?.id ?? null, shown = null, look = '', sort = 'week', last = null, sums = costs(book)
function load() { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }
const cash = (v) => money(v, book.money), pct = (v) => num(v, v < 10 ? 1 : 0) + '%', today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
const item = (id) => book.items.find((i) => i.id === id), recipe = (id) => book.recipes.find((r) => r.id === id), up = (s) => s.charAt(0).toUpperCase() + s.slice(1)

let timer
function say(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => e.classList.remove('on'), Math.max(3200, t.length * 65)) }
/** Changes the book in a way that can be undone. Whatever `f` does is checked before it is kept. */
function change(f, tag = null) {
  const next = copy(book); f(next); const ok = clean(next), before = JSON.stringify(book); if (!ok || JSON.stringify(ok) === before) return draw()
  if (!tag || tag !== last) { past.push(before); if (past.length > 100) past.shift() } last = tag; ahead = []
  const old = book, was = sums; book = ok; sums = costs(book); save(); draw(); return [old, was]
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(book)) } catch { say('This browser has no room left. Save a file to keep your work.') } }
function step(a, b) { if (!a.length) return; b.push(JSON.stringify(book)); book = JSON.parse(a.pop()); sums = costs(book); last = null; if (at && !recipe(at)) at = narrow.matches ? null : book.recipes[0]?.id ?? null; save(); draw() }

// ---- Pieces used in several places ----
const field = (label, input, more = '') => `<label class="field ${more}"><span>${label}</span>${input}</label>`
const box = (attrs, v, more = '') => `<input type="number" inputmode="decimal" step="any" min="0" ${attrs} value="${v === null || v === undefined ? '' : +(+v).toFixed(4)}" ${more}>`
const ones = { g: 'gram', piece: 'piece' }
function itemForm(i) {
  const k = `data-item="${i.id}" data-k`
  return `<div class="form">${field(`Price, ${esc(symbol(book.money))}`, box(`${k}="price"`, i.price))}${field('For a pack of', `<span class="duo">${box(`${k}="qty"`, i.qty)}<select ${k}="unit" aria-label="Pack unit">${units(i.unit)}</select></span>`, 'wide')}${field('Usable after trimming, %', box(`${k}="usable"`, i.usable, 'max="100"'))}${field('1 cup weighs, g', box(`${k}="cup"`, i.cup, 'placeholder="not set"'))}${field('1 piece weighs, g', box(`${k}="each"`, i.each, 'placeholder="not set"'))}</div>`
}
const share = (d) => (d.share === null ? '<span class="none">no price</span>' : `<span class="${d.share > d.target ? 'bad' : 'good'}">${pct(d.share)}${d.share > d.target ? ' <small>high</small>' : ''}</span>`)
const about = (d, v) => (d.whole ? v : `<span class="none" title="Some prices or weights are missing">over ${v}</span>`)

// ---- Recipes ----
function recipesView() {
  const q = look.trim().toLowerCase(), hit = (r) => !q || r.name.toLowerCase().includes(q), dishes = book.recipes.filter((r) => r.menu && hit(r)), bases = book.recipes.filter((r) => !r.menu && hit(r))
  const row = (r) => { const d = dish(book, r, sums.get(r.id)); return `<li><button data-open="${r.id}" ${r.id === at ? 'aria-current="true"' : ''}><span>${esc(r.name)}</span>${r.menu ? share(d) : `<span class="none">${d.whole ? `${cash(d.food)}/${r.unit}` : 'unfinished'}</span>`}</button></li>` }
  const list = `<aside class="list"><div class="row"><button class="btn main" data-new="1">New dish</button><button class="btn" data-new="0">New base</button></div>${book.recipes.length > 7 || look ? `<input type="search" id="look" placeholder="Find a recipe" aria-label="Find a recipe" value="${esc(look)}">` : ''}<h2>Dishes</h2><ul>${dishes.map(row).join('') || `<li class="none">${q ? 'No match.' : 'None yet.'}</li>`}</ul><h2>Bases</h2><p class="hintline">Gravies, doughs and mixes that go into other recipes.</p><ul>${bases.map(row).join('') || `<li class="none">${q ? 'No match.' : 'None yet.'}</li>`}</ul></aside>`
  const r = recipe(at); return `${book.example ? `<p class="flag">This is an example kitchen, and its prices are made up. <button class="link" data-do="empty">Start your own book</button></p>` : ''}<div class="split ${r ? 'open' : ''}">${list}<main>${r ? editor(r) : `<div class="blank"><h2>${book.recipes.length ? 'Choose a recipe' : 'Start with one dish'}</h2><p>${book.recipes.length ? 'Pick one from the list, or start a new dish.' : 'Paste its ingredients, fill in what you pay for each, and you will know what it costs.'}</p><button class="btn main" data-new="1">New dish</button></div>`}</main></div>`
}
const WHY = { price: 'Price missing', weight: 'Weight missing', made: 'Units do not match', inside: 'Prices missing inside', loop: 'Goes round in a circle' }
function editor(r) {
  const c = sums.get(r.id), d = dish(book, r, c), one = each[r.unit]
  const lines = r.lines.map((l, n) => {
    const i = item(l.of), s = recipe(l.of), x = c.lines[n], k = `data-line="${n}" data-k`, wide = shown === n || x.why === 'price' || x.why === 'weight', part = c.food > 0 && x.cost ? (x.cost / c.food) * 100 : 0
    const help = x.why === 'made' ? `<p class="fix">${esc(s.name)} is measured in ${s.unit}, so use a ${{ m: 'weight', v: 'volume', n: 'number of pieces' }[kind(s.unit)]} here.</p>` : x.why === 'weight' ? `<p class="fix">To cost ${esc(l.unit)} of ${esc(i.name)}, Tol needs to know ${kind(l.unit) === 'n' || kind(i.unit) === 'n' ? 'what one piece weighs' : 'what a cup of it weighs'}.</p>` : x.why === 'price' ? `<p class="fix">What do you pay for ${esc(i.name)}?</p>` : ''
    return `<li data-key="${l.of}${n}"><div class="line">${box(`${k}="qty" aria-label="Amount"`, l.qty, 'placeholder="to taste"')}<select ${k}="unit" aria-label="Unit">${units(l.unit)}</select><button class="name" data-show="${n}" aria-expanded="${wide}">${esc((i ?? s).name)}${l.note ? ` <small>${esc(l.note)}</small>` : ''}</button><span class="cost">${x.why === 'taste' ? '<span class="none">not costed</span>' : x.cost === null ? `<b class="bad">${WHY[x.why]}</b>` : `${cash(x.cost)}${x.why ? ` <small class="bad">${WHY[x.why]}</small>` : ''}<i style="width:${part.toFixed(1)}%"></i>`}</span><button class="x" data-cut="${n}" aria-label="Remove ${esc((i ?? s).name)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>${wide ? `<div class="more">${help}${i ? itemForm(i) : `<button class="btn" data-open="${s.id}">Open ${esc(s.name)}</button>`}${field('Note', `<input type="text" ${k}="note" maxlength="120" value="${esc(l.note)}">`, 'note')}</div>` : ''}</li>`
  }).join('')
  const k = `data-rec="${r.id}" data-k`, over = d.share !== null && d.share > d.target
  const result = r.menu ? `<section class="sum"><p class="big">${d.whole ? '' : '<small>at least</small> '}${cash(d.food)}</p><p>of ingredients in one ${one}${d.share === null ? '.' : `, <b class="${over ? 'bad' : 'good'}">${pct(d.share)} of the price</b>. Your target is ${pct(d.target)}${over ? ', so it is too high.' : ' or less.'}`}</p>
    ${d.whole ? '' : `<p class="fix">${some(c.gaps.size, 'ingredient')} still need${c.gaps.size === 1 ? 's' : ''} a price or weight.</p>`}
    <div class="form two">${field(`Selling price, ${esc(symbol(book.money))}`, box(`${k}="price"`, r.price))}${field('Target, %', box(`${k}="target"`, r.target, `max="100" placeholder="${num(book.target)}"`))}</div>
    ${d.food > 0 && d.whole && (d.share === null || over) ? `<p>To reach your target, charge <button class="link" data-ask="${nice(d.ask)}">${cash(nice(d.ask))}</button> or more.</p>` : ''}
    ${d.net ? whereItGoes(r, d) : ''}</section>` : `<section class="sum"><p class="big">${d.whole ? '' : '<small>at least</small> '}${cash(d.food)}</p><p>of ingredients in one ${one}.</p>${usedIn(book, r.id).length ? `<p>Used in ${usedIn(book, r.id).map((x) => `<button class="link" data-open="${x.id}">${esc(x.name)}</button>`).join(', ')}.</p>` : '<p>Add it to a dish by typing its name there.</p>'}</section>`
  return `<div class="card" data-key="${r.id}"><div class="top"><button class="plain back" data-back>All recipes</button><input class="title" ${k}="name" maxlength="60" aria-label="Recipe name" value="${esc(r.name)}"></div>
    <div class="cols"><div><div class="makes"><label>This recipe makes ${box(`${k}="makes"`, r.makes)}</label><select ${k}="unit" aria-label="Made in">${units(r.unit)}</select></div>
    <ul class="lines">${lines}</ul>
    <div class="add"><textarea id="add" rows="1" aria-label="Add ingredients" placeholder="${r.lines.length ? 'Add 200 g butter' : 'Type 200 g butter, or paste a recipe'}"></textarea><button class="btn main" id="add-go">Add</button></div><div id="hint" role="status"></div>
    ${field('Method', `<textarea ${k}="method" rows="${Math.min(14, Math.max(3, r.method.split('\n').length + Math.ceil(r.method.length / 70)))}">${esc(r.method)}</textarea>`, 'method')}</div>
    <div class="side">${result}<section><div class="form two">${field('Work, minutes', box(`${k}="minutes"`, r.minutes))}${r.menu ? field('Sold a week', box(`${k}="sold"`, r.sold)) : ''}</div><label class="tick"><input type="checkbox" ${k}="menu" ${r.menu ? 'checked' : ''}> Sold on the menu</label></section>
    <div class="row wrap"><button class="btn" data-print="recipe">Print</button><button class="btn" data-twin="${r.id}">Duplicate</button><button class="btn" data-del="${r.id}">Delete</button></div></div></div></div>`
}
/** One bar for the whole selling price. */
function whereItGoes(r, d) {
  const tax = r.price - d.net, parts = [['food', 'Ingredients', d.food], ['work', 'Work', d.work], ['gain', 'Left for rent, bills and profit', Math.max(0, d.profit)], ['tax', 'Tax', tax]].filter((p) => p[2] > 0.004), all = parts.reduce((t, p) => t + p[2], 0)
  return `<h3>Where ${cash(r.price)} goes</h3><div class="bar" aria-hidden="true">${parts.map((p) => `<i class="${p[0]}" style="flex:${(p[2] / all).toFixed(4)}"></i>`).join('')}</div><dl class="key">${parts.map((p) => `<div><dt><i class="${p[0]}"></i>${p[1]}</dt><dd>${cash(p[2])}</dd></div>`).join('')}</dl>${d.profit < 0 ? `<p class="fix">You lose ${cash(-d.profit)} on every ${each[r.unit]}.</p>` : ''}`
}

// ---- Prices ----
function pricesView() {
  const q = look.trim().toLowerCase(), all = book.items.filter((i) => !q || i.name.toLowerCase().includes(q)).sort((a, b) => (a.price === null ? 0 : 1) - (b.price === null ? 0 : 1) || a.name.localeCompare(b.name)), left = book.items.filter((i) => i.price === null).length
  return `<main class="page"><div class="head"><div><h2>What you pay</h2><p class="lead">Change a price here and every dish that uses it is costed again.${left ? ` <b class="bad">${some(left, 'price')} missing.</b>` : ''}</p></div><div class="row"><button class="btn" id="paste-open">Paste a price list</button><button class="btn main" id="item-new">New ingredient</button></div></div>
  ${book.items.length > 7 || look ? `<input type="search" id="look" placeholder="Find an ingredient" aria-label="Find an ingredient" value="${esc(look)}">` : ''}
  ${all.length ? `<table class="prices"><thead><tr><th>Ingredient</th><th>Price</th><th>Pack</th><th class="r">Usable cost</th><th>Used in</th><th></th></tr></thead><tbody>${all.map((i) => { const n = usedIn(book, i.id), [big, f] = perBig(i), p = rate(i), w = i.was.at(-1), now = p === null ? null : p * (i.usable / 100), ch = w && w.r > 0 && now !== null ? (now / w.r - 1) * 100 : 0, k = `data-item="${i.id}" data-k`
    return `<tr data-key="${i.id}"><td><input type="text" ${k}="name" maxlength="60" aria-label="Name" value="${esc(i.name)}"></td><td class="money" data-l="${esc(symbol(book.money))}">${box(`${k}="price" aria-label="Price of ${esc(i.name)}"`, i.price, `placeholder="${esc(symbol(book.money))}"`)}</td><td class="size" data-l="for"><span class="duo">${box(`${k}="qty" aria-label="Pack size"`, i.qty)}<select ${k}="unit" aria-label="Pack unit">${units(i.unit)}</select></span></td><td class="r">${p === null ? '<span class="bad">no price</span>' : `${cash(p * f)}/${big}`}${Math.abs(ch) >= 0.5 ? `<small class="${ch > 0 ? 'bad' : 'good'}">${ch > 0 ? 'Up' : 'Down'} ${pct(Math.abs(ch))} on ${new Date(w.d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>` : ''}</td><td class="uses">${n.length ? some(n.length, 'recipe') : '<span class="none">nothing</span>'}</td><td class="r"><button class="plain" data-more="${i.id}" aria-expanded="${shown === i.id}">${shown === i.id ? 'Done' : 'More'}</button></td></tr>${shown === i.id ? `<tr class="extra" data-key="${i.id}+"><td colspan="6"><div class="form">${field('Usable after trimming, %', box(`${k}="usable"`, i.usable, 'max="100"'))}${field('1 cup weighs, g', box(`${k}="cup"`, i.cup, 'placeholder="not set"'))}${field('1 piece weighs, g', box(`${k}="each"`, i.each, 'placeholder="not set"'))}<button class="btn" data-gone="${i.id}">Delete</button></div>${n.length ? `<p>Used in ${n.map((x) => `<button class="link" data-open="${x.id}">${esc(x.name)}</button>`).join(', ')}.</p>` : ''}<p class="none">Cup and piece weights start as typical values. Weigh yours once if it matters.</p></td></tr>` : ''}` }).join('')}</tbody></table>` : `<div class="blank"><h2>${q ? 'No match' : 'No ingredients yet'}</h2><p>${q ? 'Try fewer letters.' : 'They appear here as you add recipes. You can also paste a price list to start.'}</p></div>`}</main>`
}

// ---- Menu ----
const ADVICE = { keep: ['Keep it', 'Sells well and earns well'], earn: ['Raise the price or cut the cost', 'Sells well but earns less than most'], push: ['Sell more of it', 'Earns well but few people order it'], think: ['Change it or drop it', 'Sells little and earns little'] }
const MONEY = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'AUD', 'BDT', 'BRL', 'CAD', 'CHF', 'IDR', 'JPY', 'KES', 'LKR', 'MXN', 'MYR', 'NGN', 'NPR', 'NZD', 'PHP', 'PKR', 'SAR', 'SGD', 'THB', 'ZAR']
function menuRows() { const v = verdicts(book, sums), up = { name: 1, share: -1, week: -1, profit: -1 }[sort]; return book.recipes.filter((r) => r.menu).map((r) => ({ r, d: dish(book, r, sums.get(r.id)), v: v.get(r.id) })).sort((a, b) => (sort === 'name' ? a.r.name.localeCompare(b.r.name) : up * ((a.d[sort] ?? -1e15) - (b.d[sort] ?? -1e15)))) }
function menuView() {
  const rows = menuRows(), week = rows.reduce((t, x) => t + (x.d.week ?? 0), 0), high = rows.filter((x) => x.d.share > x.d.target).length, th = (k, t, c = '') => `<th class="${c}" ${sort === k ? `aria-sort="${k === 'name' ? 'ascending' : 'descending'}"` : ''}><button data-sort="${k}">${t}</button></th>`
  return `<main class="page"><div class="head"><div><h2>Your menu</h2><p class="lead">${week ? `It leaves <b>${cash(week)}</b> a week after ingredients${book.wage ? ', work' : ''} and tax. ` : ''}${high ? `<b class="bad">${some(high, 'dish').replace('dishs', 'dishes')} over target.</b>` : rows.some((x) => x.d.share !== null) ? 'Every priced dish is within its target.' : 'Give your dishes a selling price to compare them.'}</p></div></div>
  <div class="form opts">${field('Ingredient target, %', box('data-set="target"', book.target, 'max="100"'))}${field('Tax inside prices, %', box('data-set="tax"', book.tax, 'max="100"'))}${field(`Wage an hour, ${esc(symbol(book.money))}`, box('data-set="wage"', book.wage))}${field('Currency', `<select data-set="money">${[...new Set([...MONEY, book.money])].map((c) => `<option ${c === book.money ? 'selected' : ''}>${c}</option>`).join('')}</select>`)}</div>
  ${rows.length ? `<table class="menu"><thead><tr>${th('name', 'Dish')}<th class="r">Price</th><th class="r">Ingredients</th>${th('share', 'Share of price', 'r')}${th('profit', 'Left from one', 'r')}<th class="r">Sold a week</th>${th('week', 'Left in a week', 'r')}<th>What to do</th></tr></thead><tbody>${rows.map(({ r, d, v }) => `<tr data-key="${r.id}"><td><button class="link" data-open="${r.id}">${esc(r.name)}</button></td><td class="r" data-l="Price">${box(`data-rec="${r.id}" data-k="price" aria-label="Price of ${esc(r.name)}"`, r.price)}</td><td class="r" data-l="Ingredients">${about(d, cash(d.food))}</td><td class="r" data-l="Share of price">${share(d)}</td><td class="r" data-l="Left from one">${d.profit === null ? '' : `<span class="${d.profit < 0 ? 'bad' : ''}">${cash(d.profit)}</span>`}</td><td class="r" data-l="Sold a week">${box(`data-rec="${r.id}" data-k="sold" aria-label="${esc(r.name)} sold a week"`, r.sold)}</td><td class="r" data-l="Left in a week">${d.week === null ? '' : `<b>${cash(d.week)}</b>`}</td><td class="do">${v ? `<b>${ADVICE[v][0]}</b><small>${ADVICE[v][1]}</small>` : ''}</td></tr>`).join('')}</tbody></table>${rows.some((x) => x.v) ? '' : '<p class="none">Fill in the price and weekly sales of three dishes or more to get advice.</p>'}` : '<div class="blank"><h2>No dishes yet</h2><p>Dishes you sell appear here.</p><button class="btn main" data-new="1">New dish</button></div>'}</main>`
}

// ---- Shopping ----
function scaled(r, k) { return `<ul>${r.lines.map((l) => { const x = item(l.of) ?? recipe(l.of); return `<li><b>${l.qty === null ? 'To taste' : said(l.qty * k, l.unit)}</b> ${esc(x.name)}${l.note ? ` <small>${esc(l.note)}</small>` : ''}</li>` }).join('')}</ul>` }
function sheet(paper) {
  const g = gather(book, book.cook), order = [...g.buy].sort((a, b) => a.item.name.localeCompare(b.item.name)), total = order.reduce((t, x) => t + (x.cost ?? 0), 0), used = order.reduce((t, x) => t + (x.used ?? 0), 0), miss = order.filter((x) => x.cost === null).length, todo = [...g.prep.map((p) => [p.r, p.batches]), ...book.cook.filter((o) => o.qty > 0).map((o) => [recipe(o.id), o.qty / recipe(o.id).makes])]
  if (!order.length && !g.odd.length) return `<div class="blank"><h2>Nothing to buy yet</h2><p>Say how many of each dish you are making.</p></div>`
  return `<section class="buy"><div class="head"><div><h2>To buy</h2><p class="lead">Full packs come to <b>${cash(total)}</b>. The food itself uses ${cash(used)} of that.${miss ? ` <b class="bad">${some(miss, 'price')} missing.</b>` : ''}</p></div>${paper ? '' : '<button class="btn main" data-print="shop">Print</button>'}</div><table><thead><tr><th>Ingredient</th><th class="r">Needed</th><th class="r">Buy</th><th class="r">Cost</th></tr></thead><tbody>${order.map((x) => `<tr><td>${esc(x.item.name)}</td><td class="r">${x.base ? amount(x.base, x.item.unit) : 'a little'}</td><td class="r">${x.packs ? `<b>${num(x.packs)} × ${pack(x.item)}</b>` : 'check you have some'}</td><td class="r">${x.cost === null ? '<span class="bad">no price</span>' : x.packs ? cash(x.cost) : ''}</td></tr>`).join('')}${g.odd.map((x) => `<tr><td>${esc(x.item.name)}</td><td class="r">${said(x.qty, x.unit)}</td><td class="r bad" colspan="2">weight missing</td></tr>`).join('')}</tbody></table></section><section class="todo"><h2>To make</h2><div class="cards">${todo.map(([r, k]) => `<article><h3>${esc(r.name)}, ${said(r.makes * k, r.unit)}</h3>${scaled(r, k)}${paper && r.method ? `<p>${esc(r.method).replace(/\n/g, '<br>')}</p>` : ''}</article>`).join('')}</div></section>`
}
function shopView() {
  const want = new Map(book.cook.map((o) => [o.id, o.qty])), list = book.recipes.filter((r) => r.menu || want.get(r.id))
  return `<main class="page shop"><section class="orders"><h2>What are you making?</h2>${list.length ? `<ul>${list.map((r) => `<li data-key="${r.id}"><label><span>${esc(r.name)}</span>${box(`data-cook="${r.id}"`, want.get(r.id) || null, 'placeholder="0"')}<small>${r.unit === 'portion' || r.unit === 'piece' ? r.unit + 's' : r.unit}</small></label></li>`).join('')}</ul>` : '<p class="none">Add a dish first.</p>'}</section><div>${sheet(false)}</div></main>`
}

// ---- Drawing ----
const VIEWS = { recipes: recipesView, prices: pricesView, menu: menuView, shop: shopView }, tabs = Object.keys(VIEWS)
let drawn = ''
function draw() {
  for (const t of tabs) { const e = $('#tab-' + t); e.setAttribute('aria-selected', t === view); e.tabIndex = t === view ? 0 : -1 } $('#view').setAttribute('aria-labelledby', 'tab-' + view)
  $('#undo').disabled = !past.length; $('#redo').disabled = !ahead.length
  const keep = $('#add')?.value, hint = $('#hint')?.innerHTML, now = view + at, html = VIEWS[view](); if (now !== drawn) { $('#view').innerHTML = html; drawn = now } else { patch($('#view'), html); if (keep && $('#add')) { $('#add').value = keep; $('#hint').innerHTML = hint } }
}
function go(v, id = at) { view = v; at = id; shown = null; look = ''; draw(); scrollTo(0, 0) }

// ---- Adding ingredients ----
/** Works out what a typed line means: something already in the book, or something new. */
function meaning(text, b = book) { const l = readLine(text); if (!l) return null; const rec = find(b.recipes, l.name), it = find(b.items, l.name); const round = rec && circles(b, at, rec.id); return { l, hit: rec && !round ? rec : it ?? null, round: round && !it ? rec : null } }
function bought(l) { const t = typical(l.name), k = kind(l.unit), wet = /milk|cream|oil|ghee|water|juice|vinegar|sauce|syrup|essence|extract/i.test(l.name); return l.qty === null ? 'kg' : k === 'm' ? 'kg' : k === 'n' ? (t.each && !/egg/i.test(l.name) ? 'kg' : 'piece') : wet || (!t.cup && ['ml', 'l', 'fl oz'].includes(l.unit)) ? 'l' : 'kg' }
const circle = (r) => (r.id === at ? 'A recipe cannot go into itself.' : `${r.name} is made with ${recipe(at).name}, so it cannot also go into it.`)
function addLines(text) {
  const rows = text.split(/\n+/).filter((s) => s.trim()), bad = []; let round = null, made = 0, n = 0; if (!rows.length) return
  change((b) => { const r = b.recipes.find((x) => x.id === at); for (const s of rows) { const m = meaning(s, b); if (!m || m.round) { bad.push(s.trim()); round ??= m?.round; continue } let of = m.hit?.id; if (!of) { const i = newItem(newId('i'), up(m.l.name)); i.unit = bought(m.l); b.items.push(i); of = i.id; made++ } r.lines.push({ of, qty: m.l.qty, unit: m.l.unit, note: m.l.note }); n++ } })
  $('#add').value = bad.join('\n'); grow(); hint(); $('#add').focus(); if (round) say(circle(round)); else if (bad.length) say(`${some(bad.length, 'line')} could not be read. ${bad.length === 1 ? 'It is' : 'They are'} still in the box.`); else if (n > 1) say(`${n} ingredients added${made ? `, ${made} of them new. Fill in their prices` : ''}.`)
}
function hint() {
  const t = $('#add'), rows = t.value.split('\n').filter((s) => s.trim()); let h = ''
  if (rows.length > 1) { const all = rows.map((s) => meaning(s)); h = `${some(all.filter(Boolean).length, 'ingredient')} read${all.some((x) => !x) ? `, ${some(all.filter((x) => !x).length, 'line')} not understood` : ''}.` }
  else if (rows.length) {
    const m = meaning(rows[0]); if (m) { const w = m.l.name.toLowerCase(), near = [...book.recipes.filter((r) => !circles(book, at, r.id) && !r.menu), ...book.items].filter((x) => x !== m.hit && x.name.toLowerCase().includes(w)).slice(0, 5)
      h = m.round ? esc(circle(m.round)) : `${m.hit ? `${m.l.qty === null ? '' : said(m.l.qty, m.l.unit) + ' of '}<b>${esc(m.hit.name)}</b>` : near.length ? '' : `New ingredient: <b>${esc(up(m.l.name))}</b>`}${near.map((x) => `<button data-near="${esc(x.name)}">${esc(x.name)}</button>`).join('')}` } }
  $('#hint').innerHTML = h
}
const grow = () => { const t = $('#add'); t.style.height = 'auto'; t.style.height = Math.min(260, t.scrollHeight + 2) + 'px' }

// ---- What people do ----
const el = $('#view')
el.addEventListener('input', (e) => { if (e.target.id === 'add') { grow(); hint() } else if (e.target.id === 'look') { look = e.target.value; e.target.dataset.busy = 1; draw() } })
el.addEventListener('keydown', (e) => { if (e.target.id === 'add' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); addLines(e.target.value) } else if (e.key === 'Enter' && e.target.matches('input')) e.target.blur() })
el.addEventListener('focusin', (e) => { if (e.target.type === 'number') e.target.select() })
el.addEventListener('wheel', (e) => { if (e.target.type === 'number' && e.target === document.activeElement) e.target.blur() }, { passive: true })
el.addEventListener('change', (e) => {
  const t = e.target, { item: i, rec, line, set, cook, k } = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value.trim(), blank = v === '', opt = ['price', 'target', 'cup', 'each', 'note', 'method']
  const put = (o, k) => { if (blank && !opt.includes(k)) { if (['minutes', 'sold', 'wage', 'tax'].includes(k)) o[k] = 0; return } if (blank && k !== 'note' && k !== 'method') o[k] = null; else o[k] = t.type === 'number' ? +v : v; if (t.type === 'number' && ['qty', 'makes'].includes(k) && !(o[k] > 0)) o[k] = 1 }
  if (i) price(i, (o) => put(o, k))
  else if (rec) { change((b) => put(b.recipes.find((r) => r.id === rec), k)); if (k === 'unit') { const bad = usedIn(book, rec).filter((r) => sums.get(r.id).lines.some((x, n) => r.lines[n].of === rec && x.why === 'made')); if (bad.length) say(`${bad.map((r) => r.name).join(', ')} measures this another way. Check the amounts there.`) } }
  else if (line) change((b) => { const l = b.recipes.find((r) => r.id === at).lines[line]; if (k === 'qty') l.qty = blank ? null : +v; else l[k] = v })
  else if (set) change((b) => (set === 'money' ? (b.money = v) : set === 'target' && !(+v > 0) ? null : put(b, set)))
  else if (cook) change((b) => { b.cook = b.cook.filter((o) => o.id !== cook); if (+v > 0) b.cook.push({ id: cook, qty: +v }) })
})
/** Changes an ingredient, remembers what it used to cost, and says which dishes that pushes over target. */
function price(id, f) {
  const res = change((b) => { const o = b.items.find((x) => x.id === id), before = rate({ ...o, usable: 100 }), k = kind(o.unit); f(o); const after = o.qty > 0 ? rate({ ...o, usable: 100 }) : null; if (kind(o.unit) !== k) o.was = []; else if (before > 0 && after !== null && Math.abs(after / before - 1) > 0.001) { const d = today(); if (o.was.at(-1)?.d !== d) o.was.push({ d, r: before }) } })
  if (!res) return; const [old, was] = res, over = book.recipes.filter((r) => { const o = old.recipes.find((x) => x.id === r.id); if (!r.menu || !o) return false; const a = dish(old, o, was.get(r.id)), b = dish(book, r, sums.get(r.id)); return b.share > b.target && !(a.share > a.target) })
  if (over.length) say(`That puts ${over.slice(0, 3).map((r) => `${r.name} at ${pct(dish(book, r, sums.get(r.id)).share)}`).join(', ')}${over.length > 3 ? ` and ${over.length - 3} more` : ''}, over target.`)
}
function make(menu) { const id = newId('r'); change((b) => { delete b.example; b.recipes.push({ ...newRecipe(id, menu ? 'New dish' : 'New base', menu) }) }); if (book.recipes.some((r) => r.id === id)) { go('recipes', id); const t = $('.title'); t.focus(); t.select() } else say('This book is full.') }
el.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset
  if (d.open) go('recipes', d.open); else if (d.new) make(d.new === '1'); else if ('back' in d) go('recipes', null)
  else if (d.show) { const n = +d.show; shown = shown === n ? null : n; draw() } else if (d.more) { shown = shown === d.more ? null : d.more; draw() }
  else if (d.cut) { shown = null; change((b) => b.recipes.find((r) => r.id === at).lines.splice(+d.cut, 1)) }
  else if (d.ask) change((b) => (b.recipes.find((r) => r.id === at).price = +d.ask))
  else if (d.sort) { sort = d.sort; draw() }
  else if (d.twin) { const id = newId('r'); change((b) => { const r = copy(b.recipes.find((x) => x.id === d.twin)); r.id = id; r.name = (r.name + ' copy').slice(0, 60); r.sold = 0; b.recipes.push(r) }); go('recipes', id) }
  else if (d.del) { const u = usedIn(book, d.del); if (u.length) return say(`Used in ${u.map((r) => r.name).join(', ')}. Remove it there first.`); const n = recipe(d.del).name; change((b) => (b.recipes = b.recipes.filter((r) => r.id !== d.del))); go('recipes', narrow.matches ? null : book.recipes[0]?.id ?? null); say(`${n} deleted. Undo brings it back.`) }
  else if (d.gone) { const u = usedIn(book, d.gone); if (u.length) return say(`Used in ${u.map((r) => r.name).join(', ')}. Remove it there first.`); shown = null; change((b) => (b.items = b.items.filter((i) => i.id !== d.gone))) }
  else if (d.near) { const l = readLine($('#add').value); if (l && l.qty !== null) addLines(`${+l.qty.toFixed(4)} ${l.unit} ${d.near}`); else { $('#add').value = d.near + ' '; $('#add').focus(); hint() } }
  else if (d.print) paper(d.print); else if (d.do) does[d.do]()
  else if (t.id === 'add-go') addLines($('#add').value)
  else if (t.id === 'item-new') { const id = newId('i'); look = ''; change((b) => b.items.push(newItem(id, 'New ingredient'))); const n = $(`[data-item="${id}"][data-k=name]`); n.scrollIntoView({ block: 'center' }); n.focus(); n.select() }
  else if (t.id === 'paste-open') { $('#paste-text').value = ''; pasted(); $('#paste').showModal() }
})

// ---- Price lists ----
const readAll = () => $('#paste-text').value.split('\n').filter((s) => s.trim()).map((s) => [s, readPrice(s)])
function pasted() { const all = readAll(), ok = all.filter((x) => x[1]), bad = all.filter((x) => !x[1]); $('#paste-yes').disabled = !ok.length; $('#paste-yes').textContent = ok.length ? `Add ${some(ok.length, 'price')}` : 'Add prices'; $('#paste-out').innerHTML = all.length ? `${ok.length ? `<p>${ok.slice(0, 4).map(([, p]) => `<b>${esc(p.name)}</b> ${num(p.qty)} ${p.unit} for ${cash(p.price)}`).join('<br>')}${ok.length > 4 ? `<br>and ${ok.length - 4} more` : ''}</p>` : ''}${bad.length ? `<p class="bad">Not understood, so left out: ${bad.slice(0, 3).map((x) => esc(x[0].trim().slice(0, 40))).join('; ')}${bad.length > 3 ? ` and ${bad.length - 3} more` : ''}</p>` : ''}` : '' }
$('#paste-text').oninput = pasted; $('#paste-no').onclick = () => $('#paste').close()
$('#paste-yes').onclick = () => {
  const ok = readAll().map((x) => x[1]).filter(Boolean); let fresh = 0
  change((b) => { for (const p of ok) { let o = find(b.items, p.name); if (!o) { o = newItem(newId('i'), up(p.name)); b.items.push(o); fresh++ } const was = rate({ ...o, usable: 100 }), k = kind(o.unit); Object.assign(o, { price: p.price, qty: p.qty, unit: p.unit }); const now = rate({ ...o, usable: 100 }); if (kind(o.unit) !== k) o.was = []; else if (was > 0 && Math.abs(now / was - 1) > 0.001 && o.was.at(-1)?.d !== today()) o.was.push({ d: today(), r: was }) } })
  $('#paste').close(); say(`${some(ok.length, 'price')} saved, ${fresh} new.`)
}

// ---- Files and paper ----
const file = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4) }
const cell = (v) => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
const swap = (b, t) => { change((x) => { for (const k of Object.keys(x)) delete x[k]; Object.assign(x, b) }); go('recipes', narrow.matches ? null : book.recipes[0]?.id ?? null); say(t) }
const does = {
  save: () => file(`tol-${today()}.json`, JSON.stringify(book), 'application/json'), open: () => $('#file').click(),
  empty: () => swap({ ...fresh(book.money), target: book.target, tax: book.tax, wage: book.wage }, 'An empty book. Undo brings the last one back.'), example: () => swap(example(), 'Example loaded. Undo brings your book back.'),
  sheet: () => file(`tol-costs-${today()}.csv`, '\ufeff' + [['Dish', 'Price', 'Ingredients', 'Ingredients % of price', 'Work', 'Left from one', 'Sold a week', 'Left in a week', 'Complete'], ...menuRows().map(({ r, d }) => [r.name, r.price, +d.food.toFixed(2), d.share === null ? '' : +d.share.toFixed(1), +d.work.toFixed(2), d.profit === null ? '' : +d.profit.toFixed(2), r.sold, d.week === null ? '' : +d.week.toFixed(2), d.whole ? 'yes' : 'prices missing'])].map((r) => r.map(cell).join(',')).join('\r\n'), 'text/csv'),
}
$('#menu').onclick = (e) => { const d = e.target.dataset.do; if (d) { $('#menu').hidePopover(); does[d]() } }
$('#file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let b = null; try { b = clean(JSON.parse(await f.text())) } catch {} if (b) swap(b, 'Opened. Undo brings your last book back.'); else say('That file is not a Tol book.') }
let what = null
function fill() { const r = recipe(at); $('#paper').innerHTML = (what ?? (view === 'shop' ? 'shop' : 'recipe')) === 'shop' ? `<h1>${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h1><p>${book.cook.map((o) => `${esc(recipe(o.id).name)}, ${said(o.qty, recipe(o.id).unit)}`).join('; ')}</p>${sheet(true)}` : r ? `<h1>${esc(r.name)}</h1><p>Makes ${said(r.makes, r.unit)}${r.makes === 1 && r.unit === 'piece' ? ' piece' : r.unit === 'piece' ? ' pieces' : ''}</p>${scaled(r, 1)}${r.method ? `<h2>Method</h2><p>${esc(r.method).replace(/\n/g, '<br>')}</p>` : ''}` : '' }
async function paper(w) { what = w; await document.fonts.ready; fill(); window.print() }
addEventListener('beforeprint', () => { if (!$('#paper').innerHTML) fill() }); addEventListener('afterprint', () => { $('#paper').innerHTML = ''; what = null })

$('#undo').onclick = () => step(past, ahead); $('#redo').onclick = () => step(ahead, past)
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); $(e.shiftKey ? '#redo' : '#undo').click() } })
$('nav').onclick = (e) => { const t = e.target.id?.slice(4); if (tabs.includes(t)) go(t, t === 'recipes' && !narrow.matches && !recipe(at) ? book.recipes[0]?.id ?? null : t === 'recipes' && narrow.matches && view === 'recipes' ? null : at) }
$('nav').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { go(tabs[(tabs.indexOf(view) + d + 4) % 4]); $('#tab-' + view).focus() } }
narrow.onchange = () => { if (!narrow.matches && !recipe(at)) at = book.recipes[0]?.id ?? null; draw() }
draw()
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js')
