import test from 'node:test'
import assert from 'node:assert/strict'
import { convert, rate, costs, dish, circles, verdicts, gather, readLine, readPrice, number, find, typical, fresh, clean, UNITS } from '../js/cost.js'
const close = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`)
const item = (id, price, qty, unit, o = {}) => ({ id, name: id, price, qty, unit, usable: 100, was: [], ...o })
const rec = (id, makes, unit, lines, o = {}) => ({ id, name: id, menu: true, makes, unit, price: null, target: null, minutes: 0, sold: 0, method: '', lines: lines.map(([of, qty, unit]) => ({ of, qty, unit, note: '' })), ...o })
const book = (items, recipes, o = {}) => ({ ...fresh(), items, recipes, ...o })

test('amounts convert, and say so when a weight is missing', () => {
  close(convert(2, 'kg', 'g'), 2000); close(convert(1, 'tbsp', 'l'), 15); close(convert(1, 'cup', 'kg', { cup: 125 }), 125); close(convert(250, 'g', 'ml', { cup: 125 }), 480); close(convert(3, 'piece', 'kg', { each: 50 }), 150); close(convert(1, 'dozen', 'piece'), 12); close(convert(1, 'cup', 'piece', { cup: 240, each: 60 }), 4)
  assert.equal(convert(1, 'cup', 'kg'), null); assert.equal(convert(2, 'piece', 'g'), null); assert.equal(convert(1, 'piece', 'ml', { each: 50 }), null)
  for (const a of Object.keys(UNITS)) for (const b of Object.keys(UNITS)) { const i = { cup: 130, each: 45 }, there = convert(7, a, b, i); close(convert(there / UNITS[b][1], b, a, i), 7 * UNITS[a][1], 1e-6) }
})
test('peel and trimming make the usable part dearer', () => { close(rate(item('a', 40, 1, 'kg')), 0.04); close(rate(item('a', 40, 1, 'kg', { usable: 80 })), 0.05); assert.equal(rate(item('a', null, 1, 'kg')), null) })
test('a dish worked out by hand', () => {
  // Gravy: 1 kg tomatoes at 40/kg, 80% usable, is 50. 100 g butter at 275 for 500 g is 55. Makes 1.5 kg for 105, so 70 a kilo.
  // Dish: 300 g gravy is 21, 200 g paneer at 400/kg is 80. Makes 2 portions at 50.50 each.
  const b = book([item('tomato', 40, 1, 'kg', { usable: 80 }), item('butter', 275, 500, 'g'), item('paneer', 400, 1, 'kg')], [rec('dish', 2, 'portion', [['gravy', 300, 'g'], ['paneer', 200, 'g']], { price: 210, minutes: 10 }), rec('gravy', 1.5, 'kg', [['tomato', 1, 'kg'], ['butter', 100, 'g']], { menu: false, minutes: 30 })], { tax: 5, wage: 120, target: 30 })
  const c = costs(b); close(c.get('gravy').food, 105); close(c.get('dish').food, 101); close(c.get('dish').minutes, 16)
  const d = dish(b, b.recipes[0]); close(d.food, 50.5); close(d.net, 200); close(d.share, 25.25); close(d.work, 16); close(d.profit, 133.5); close(d.ask, (50.5 / 0.3) * 1.05); assert.equal(d.whole, true)
})
test('unknown prices are pointed out, never counted as free', () => {
  const b = book([item('a', null, 1, 'kg'), item('b', 10, 1, 'kg'), item('salt', 20, 1, 'kg')], [rec('x', 1, 'portion', [['a', 1, 'g'], ['b', 1, 'cup'], ['b', 100, 'g'], ['salt', null, 'g']]), rec('y', 1, 'portion', [['x', 1, 'portion'], ['x', 5, 'g']])]), c = costs(b)
  assert.deepEqual(c.get('x').lines.map((l) => l.why), ['price', 'weight', null, 'taste']); assert.deepEqual([...c.get('x').gaps], ['a', 'b']); assert.deepEqual(c.get('y').lines.map((l) => l.why), ['inside', 'made']); assert.equal(dish(b, b.recipes[1]).whole, false)
})
test('recipes cannot contain themselves', () => {
  const b = book([], [rec('a', 1, 'kg', [['b', 1, 'kg']]), rec('b', 1, 'kg', [['c', 1, 'kg']]), rec('c', 1, 'kg', [])]); assert.equal(circles(b, 'c', 'a'), true); assert.equal(circles(b, 'a', 'c'), false); assert.equal(circles(b, 'a', 'a'), true)
  b.recipes[2].lines.push({ of: 'a', qty: 1, unit: 'kg', note: '' }); assert.ok(costs(b).get('a').gaps.size); gather(b, [{ id: 'a', qty: 1 }]); const c = clean(b); assert.equal(c.recipes.flatMap((r) => r.lines).length, 2); assert.equal(costs(c).get('a').lines[0].why, null)
})
test('the shopping list adds everything up and buys whole packs', () => {
  const b = book([item('tomato', 40, 1, 'kg', { usable: 80 }), item('butter', 275, 500, 'g'), item('egg', 84, 12, 'piece')], [rec('gravy', 1.5, 'kg', [['tomato', 1, 'kg'], ['butter', 100, 'g']]), rec('one', 4, 'portion', [['gravy', 600, 'g'], ['butter', 40, 'g']]), rec('two', 1, 'portion', [['gravy', 150, 'g'], ['egg', 2, 'piece']])])
  const g = gather(b, [{ id: 'one', qty: 20 }, { id: 'two', qty: 10 }]), of = (id) => g.buy.find((x) => x.item.id === id) // gravy: 3 kg and 1.5 kg, so 3 batches
  close(g.prep[0].batches, 3); close(of('tomato').base, 3750); assert.equal(of('tomato').packs, 4); close(of('butter').base, 500); assert.equal(of('butter').packs, 1); assert.equal(of('egg').packs, 2); close(of('egg').cost, 168)
  const c = costs(b); close(g.buy.reduce((t, x) => t + x.used, 0), (c.get('one').food / 4) * 20 + c.get('two').food * 10)
})
test('menu advice compares dishes with the rest of the menu', () => {
  const b = book([item('x', 1, 1, 'piece')], [['a', 100, 100], ['b', 20, 100], ['c', 120, 5], ['d', 10, 5]].map(([id, price, sold]) => rec(id, 1, 'portion', [['x', 1, 'piece']], { price, sold }))); assert.deepEqual(Object.fromEntries(verdicts(b)), { a: 'keep', b: 'earn', c: 'push', d: 'think' }); b.recipes.length = 2; assert.equal(verdicts(b).size, 0)
})
test('reads recipes the way people write them', () => {
  const is = (s, qty, unit, name, note = '') => { const r = readLine(s); assert.ok(r, s); assert.deepEqual([r.qty === null ? null : +r.qty.toFixed(3), r.unit, r.name, r.note], [qty, unit, name, note], s) }
  is('200 g butter', 200, 'g', 'butter'); is('200g butter', 200, 'g', 'butter'); is('1 1/2 cups all-purpose flour, sifted', 1.5, 'cup', 'all-purpose flour', 'sifted'); is('1½ tbsp of oil', 1.5, 'tbsp', 'oil'); is('½ tsp salt', 0.5, 'tsp', 'salt'); is('3 eggs', 3, 'piece', 'eggs'); is('2-3 tomatoes', 3, 'piece', 'tomatoes'); is('2 to 3 green chillies (slit)', 3, 'piece', 'green chillies', 'slit')
  is('Butter 200 g', 200, 'g', 'Butter'); is('Paneer - 1.5 kg', 1.5, 'kg', 'Paneer'); is('Eggs: 6', 6, 'piece', 'Eggs'); is('salt to taste', null, 'g', 'salt', 'to taste'); is('a pinch of saffron', null, 'g', 'saffron', 'a little'); is('• 1,250 g maida', 1250, 'g', 'maida'); is('8 fl oz milk', 8, 'fl oz', 'milk'); is('1 l water', 1, 'l', 'water'); is('2 lemons', 2, 'piece', 'lemons'); is('1 large onion, chopped', 1, 'piece', 'large onion', 'chopped'); is('1 T sugar', 1, 'tbsp', 'sugar'); is('7up 200 ml', 200, 'ml', '7up'); is('Coriander', null, 'g', 'Coriander')
  for (const s of ['', '  ', '5', '200 g', '0 g salt', '1/0 cup oil']) assert.equal(readLine(s), null, s)
})
test('reads price lists, typed or copied from a spreadsheet', () => {
  const is = (s, name, qty, unit, price) => assert.deepEqual(readPrice(s), { name, qty, unit, price }, s)
  is('Butter 500 g 275', 'Butter', 500, 'g', 275); is('Butter, 500 g, ₹275', 'Butter', 500, 'g', 275); is('Basmati rice\t25\tkg\t2,450.50', 'Basmati rice', 25, 'kg', 2450.5); is('Eggs 30 pcs Rs. 210/-', 'Eggs', 30, 'piece', 210); is('Onion 40/kg', 'Onion', 1, 'kg', 40); is('Milk 60 per litre', 'Milk', 1, 'l', 60); is('Oil 15 l - 1,20,000', 'Oil', 15, 'l', 120000); is('Flour 1 lb $1.20', 'Flour', 1, 'lb', 1.2)
  for (const s of ['Butter', 'Item Qty Unit Price', '', 'Butter 275']) assert.equal(readPrice(s), null, s)
  close(number('1 3/4'), 1.75); close(number('2½'), 2.5)
})
test('names match whatever the number or capitals', () => { const l = ['Onion', 'Tomato', 'Curry leaf', 'Cherry', 'Molasses', 'जीरा'].map((name) => ({ name })); for (const [a, b] of [['onions', 0], ['TOMATOES', 1], ['cherries', 3], ['molasses', 4], ['जीरा', 5]]) assert.equal(find(l, a), l[b], a); assert.equal(find(l, 'Spring onion'), undefined); assert.equal(find(l, '!'), undefined) })
test('typical weights only for the plain thing', () => { assert.equal(typical('All-purpose flour').cup, 125); assert.equal(typical('Corn flour').cup, 128); assert.equal(typical('Brown sugar').cup, 220); assert.equal(typical('Icing sugar').cup, 120); assert.equal(typical('Eggs').each, 50); assert.equal(typical('Sunflower oil').cup, 218); assert.equal(typical('Baking powder').cup, 221); assert.equal(typical('Cocoa powder').cup, 86); for (const n of ['Onion powder', 'Tomato ketchup sauce', 'Coconut milk', 'Milk powder', 'Garlic paste', 'Paneer', 'Eggplant']) assert.deepEqual(typical(n), {}, n) })
test('files from elsewhere are checked', () => {
  const b = book([item('a', 5, 1, 'kg', { cup: 100 })], [rec('r', 2, 'portion', [['a', 100, 'g']], { price: 50 })]); b.cook = [{ id: 'r', qty: 3 }]; assert.deepEqual(clean(JSON.parse(JSON.stringify(b))), b); for (const bad of [null, 1, {}, [], { items: {} }]) assert.equal(clean(bad), null)
  const c = clean({ money: '<b>', target: 0, items: [null, { id: '__proto__' }, { id: 'a', name: {}, price: 'x', qty: 0, unit: 'constructor', usable: 0, cup: -1 }, { id: 'a' }], recipes: [{ id: 'r', makes: 0, unit: 'toString', lines: [{ of: 'zzz' }, { of: 'a', qty: 'NaN', unit: 1 }, null] }] }); assert.equal(c.items.length, 1); assert.equal(c.recipes[0].lines.length, 1); assert.equal(c.items[0].unit, 'kg'); assert.ok(!('cup' in c.items[0])); costs(c); dish(c, c.recipes[0]); gather(c, [{ id: 'r', qty: 2 }])
})
