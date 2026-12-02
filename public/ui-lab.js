'use strict';

const $ = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const write = (id, value) => { $(id).textContent = value; };
let seed = Number(new URLSearchParams(location.search).get('seed') ?? Date.now()) >>> 0;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const pick = list => list[Math.floor(random() * list.length)];
const volumeFor = change => Math.round(30 + 900 * Math.abs(change) + random() * 160);
const quotes = labAssets.map(([market, code, name, sector, close, vol]) => {
  const history = [close], volume = [0];
  for (let n = 1; n < 48; n++) {
    const step = random() - .5;
    history.push(history[n - 1] * (1 + step * vol * .6));
    volume.push(volumeFor(step));
  }
  return { market, code, name, sector, close, vol, history, volume, price: history.at(-1),
    next: Array.from({ length: 3 }, () => random() - .5), shield: 0 };
});
const inventory = Object.fromEntries(items.map(item => [item.id, 1]));
const positions = new Map();
let market = 'cn', selected = quotes[0], size = 25, lever = 1, cash = 180000, energy = 24;
let seconds = 34200, scene = 4, avatar = 0, roomScene = 0, consoleScene = 4, round = null;
const money = value => '¥' + Math.round(value).toLocaleString('zh-CN');
const price = value => value >= 10000 ? (value / 10000).toFixed(2) + '万' : value.toFixed(2);
const pct = q => Number(((q.price / q.close - 1) * 100).toFixed(2));
const signed = n => (n > 0 ? '+' : '') + n.toFixed(2) + '%';
const direction = value => value > 0 ? 'up' : value < 0 ? 'down' : 'even';
const clock = time => new Date(time * 1000).toISOString().slice(11, 19);
const pnl = (q, pos) => pos.side * pos.units * (q.price - pos.entry);
const visible = () => quotes.filter(q => q.market === market);
const buttons = (parent, attr, value) => all('#' + parent + ' button').forEach(b =>
  b.setAttribute('aria-pressed', String(b.dataset[attr] === String(value))));
let toastTimer;
function notice(message) {
  write('toast', message);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => write('toast', ''), 3200);
}
function dialog(title, html) {
  write('modalTitle', title);
  $('modalBody').innerHTML = html;
  if (!$('modal').open) $('modal').showModal();
}
function showScene() {
  const [file, label] = scenes[scene];
  $('sceneImg').src = './art/' + file;
  $('sceneImg').alt = label;
  document.body.style.setProperty('--scene', 'url("./art/' + file + '")');
  write('landmark', label);
  write('sceneCount', (scene + 1) + '/5');
}
function showAvatar() {
  const [file, name] = avatars[avatar];
  $('avatarImg').src = './art/' + file;
  $('avatarImg').alt = name;
  $('avatarSwitch').title = '切换主角头像(6立绘) · ' + name;
  write('avatarCount', (avatar + 1) + '/6');
}

// The same price series drives the board's sparklines and the larger intraday tape.
function drawChart(canvas, q, detailed, colors) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(width * scale), h = Math.round(height * scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const series = detailed ? q.history : q.history.slice(-26);
  const low = Math.min(...series), high = Math.max(...series);
  const axis = detailed && width > 185 ? 48 : 0;
  const right = width - axis - 3, top = detailed ? 7 : 3;
  const bottom = Math.max(top + 1, height * (detailed ? .76 : .92) - 2);
  const x = i => 2 + i / (series.length - 1) * (right - 2);
  const y = p => bottom - (p - low) / (high - low || 1) * (bottom - top);
  const color = colors[direction(pct(q))];
  if (detailed) {
    ctx.strokeStyle = '#405643'; ctx.lineWidth = .55;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const gx = 2 + (right - 2) * i / 4;
      ctx.moveTo(gx, top); ctx.lineTo(gx, height);
      const gy = top + (bottom - top) * i / 4;
      ctx.moveTo(2, gy); ctx.lineTo(right, gy);
    }
    ctx.stroke();
    if (axis) {
      ctx.fillStyle = '#c4c9a6'; ctx.font = '10px Consolas, monospace';
      ctx.fillText(price(high), right + 4, top + 4);
      if (bottom - top > 15) ctx.fillText(price(low), right + 4, bottom + 2);
    }
    const peak = Math.max(...q.volume, 1);
    q.volume.forEach((volume, i) => {
      ctx.fillStyle = series[i] >= series[i - 1] ? colors.up : colors.down;
      ctx.globalAlpha = .55;
      const bar = Math.max(1, volume / peak * height * .17);
      ctx.fillRect(x(i), height - bar, Math.max(1, right / series.length - 1), bar);
    });
    ctx.globalAlpha = 1;
  }
  ctx.beginPath();
  series.forEach((p, i) => i ? ctx.lineTo(x(i), y(p)) : ctx.moveTo(x(i), y(p)));
  ctx.strokeStyle = color; ctx.lineWidth = detailed ? 1.8 : 1.4; ctx.stroke();
  ctx.lineTo(right, bottom); ctx.lineTo(2, bottom); ctx.closePath();
  ctx.globalAlpha = .11; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillRect(right - 1, y(series.at(-1)) - 1, 3, 3);
}
function chartColors() {
  const style = getComputedStyle(document.body);
  return Object.fromEntries(['up', 'down', 'even'].map(k =>
    [k, style.getPropertyValue('--' + (k === 'even' ? 'soft' : k)).trim()]));
}
function buildBoard() {
  buttons('tabs', 'market', market);
  $('quotes').classList.toggle('four', market === 'comm');
  $('quotes').innerHTML = visible().map(q => `<button class="tile" data-code="${q.code}">
    <span class="tile-meta"><span>${q.code}</span><i class="marker"></i></span>
    <span class="tile-name">${q.name}</span><canvas class="trace" aria-hidden="true"></canvas>
    <span class="tile-foot"><b class="tile-price"></b><b class="tile-pct"></b></span></button>`).join('');
}
function renderMarket() {
  const colors = chartColors(), group = visible();
  const tiles = $('quotes').children;
  let rising = 0, falling = 0;
  group.forEach((q, i) => {
    const tile = tiles[i], n = pct(q), dir = direction(n);
    rising += Number(n > 0); falling += Number(n < 0);
    tile.dataset.dir = dir;
    tile.setAttribute('aria-pressed', String(q === selected));
    const strength = Math.min(Math.abs(n) / 7, 1);
    tile.style.setProperty('--strength', (12 + 88 * strength) + '%');
    const heat = n === 0 ? '#343a31' : n > 0
      ? `hsl(7 53% ${21 + 18 * strength}%)` : `hsl(151 46% ${15 + 14 * strength}%)`;
    tile.style.setProperty('--heat', heat);
    tile.querySelector('.tile-price').textContent = price(q.price);
    tile.querySelector('.tile-pct').textContent = signed(n);
    tile.title = `${q.name} · ${q.code} · ${q.price.toFixed(2)} · ${signed(n)}`;
    drawChart(tile.querySelector('canvas'), q, false, document.body.dataset.theme === 'heat'
      ? { up:'#f9c9a9', down:'#aee4c0', even:colors.even } : colors);
  });
  write('breadth', `涨 ${rising} / 平 ${group.length - rising - falling} / 跌 ${falling}`);
  const q = selected, n = pct(q);
  write('deskCode', '[' + q.code + ']'); write('deskName', q.name);
  write('sector', markets[market] + ' · ' + q.sector);
  write('price', price(q.price)); $('price').title = q.price.toFixed(2);
  write('change', signed(n)); $('price').className = $('change').className = direction(n);
  write('clock', clock(seconds));
  const gains = q.history.slice(1).filter((v, i) => v > q.history[i]).length;
  $('pressure').style.width = (100 * gains / (q.history.length - 1)) + '%';
  const spread = Math.max(.01, q.price * .00015);
  write('bid', (q.price - spread).toFixed(2)); write('ask', (q.price + spread).toFixed(2));
  write('chartSpan', clock(seconds - q.history.length + 1) + ' – ' + clock(seconds));
  drawChart($('chart'), q, true, colors);
  renderAccount();
}
function renderAccount() {
  let equity = cash;
  for (const [q, pos] of positions) equity += Math.max(0, pos.margin + pnl(q, pos));
  write('equity', money(equity)); write('cash', money(cash));
  const p = positions.get(selected);
  write('position', p ? (p.side > 0 ? '多仓' : '空仓') + ' · 保证金 ' + money(p.margin) : '当前空仓');
  const gain = p ? pnl(selected, p) : 0;
  write('pnl', p ? '浮盈亏 ' + (gain >= 0 ? '+' : '') + money(gain) : '');
  $('pnl').className = direction(gain); $('flat').disabled = !p;
  write('energy', energy + '/24'); $('energyFill').style.width = (energy / 24 * 100) + '%';
}
function recordPrice(q, next, volume) {
  q.price = Math.max(.02, next);
  if (volume !== undefined) {
    q.history.shift(); q.history.push(q.price);
    q.volume.shift(); q.volume.push(volume);
  } else {
    // An action card trades in the current second, between natural ticks.
    q.history[q.history.length - 1] = q.price;
    q.volume[q.volume.length - 1] += volumeFor(1);
  }
  const p = positions.get(q);
  if (p && p.margin + pnl(q, p) <= 0) {
    positions.delete(q);
    notice(q.name + ' 保证金耗尽，已强制平仓');
  }
}
function trade(side) {
  const q = selected, p = positions.get(q);
  if (p && p.side !== side) return notice('请先平掉该标的现有持仓');
  const budget = cash * size / 100, feeRate = q.freeFee ? 0 : .001;
  const margin = budget / (1 + lever * feeRate);
  if (margin < .01) return notice('可用资金不足');
  const entry = q.price * (q.discount && side === 1 ? .85 : 1);
  const units = margin * lever / entry;
  if (p) {
    p.entry = (p.units * p.entry + units * entry) / (p.units + units);
    p.units += units; p.margin += margin;
  } else positions.set(q, { side, entry, units, margin });
  cash -= budget; q.freeFee = false;
  if (side === 1) q.discount = false;
  renderAccount();
  notice(`${q.name} · ${lever}x ${side === 1 ? '买多' : '做空'}成交 · 佣金 ${money(margin * lever * feeRate)}`);
}
function flatten() {
  const q = selected, p = positions.get(q);
  if (!p) return;
  const gain = pnl(q, p);
  cash += Math.max(0, p.margin + gain); positions.delete(q);
  renderAccount(); notice(q.name + ' 已平仓 · 结算盈亏 ' + money(gain));
}
function renderHand() {
  const total = Object.values(inventory).reduce((a, b) => a + b, 0);
  write('stockCount', '行动卡 ' + total + ' 张');
  $('use').disabled = total === 0;
  items.forEach((item, i) => {
    const button = $('hand').children[i], count = inventory[item.id];
    button.disabled = count === 0;
    button.querySelector('.qty').textContent = '×' + count;
    button.title = `${ranks[item.tier]} · ${item.name} ×${count} · ${item.desc}`;
    button.setAttribute('aria-label', button.title);
  });
}
function preview(item) {
  const q = selected;
  const prior = (item.id === 'fee' && q.freeFee) || (item.id === 'discount' && q.discount);
  dialog(item.name, `<p>${ranks[item.tier]} · ${q.name} [${q.code}]</p><p>${item.desc}</p>
    <button id="playCard" class="primary" ${prior ? 'disabled' : ''}>${prior ? '已有同类委托生效中' : '对' + q.name + '用卡'}</button>`);
  $('playCard').onclick = () => {
    if (!inventory[item.id]) return;
    inventory[item.id]--;
    let result = item.name + ' 已对' + q.name + '生效';
    const arrow = (asset, i) => asset.next[i] > 0 ? '↑' : i < asset.shield ? '→' : '↓';
    switch (item.id) {
      case 'brief': result = q.name + ' 后三跳 ' + q.next.map((_, i) => arrow(q, i)).join(' '); break;
      case 'fee': q.freeFee = true; break;
      case 'radar': result = visible().map(a => a.name + arrow(a, 0)).join('　'); break;
      case 'discount': q.discount = true; break;
      case 'support': q.shield = 5; break;
      case 'eye': recordPrice(q, q.price * 1.08); break;
      case 'bear': recordPrice(q, q.price * .91); break;
      case 'block': recordPrice(q, q.price * 1.15); break;
    }
    renderHand(); renderMarket();
    if (item.id === 'radar' || item.id === 'brief') {
      dialog(item.name, `<p>采样时间 ${clock(seconds)}</p><p>${result}</p><button class="primary">收起研报</button>`);
      $('modalBody').lastElementChild.onclick = () => $('modal').close();
    } else { $('modal').close(); notice(result); }
  };
}
function selectItem() {
  dialog('选择行动卡', `<p>当前标的 · ${selected.name}</p><div class="dialog-choices">${items.map((item, i) =>
    `<button data-item="${i}" ${inventory[item.id] ? '' : 'disabled'}>${item.name} ×${inventory[item.id]}</button>`).join('')}</div>`);
}
function handRank(cards) {
  const [a, b, c] = cards.map(card => card % 13 + 2).sort((x, y) => x - y);
  const suit = Math.floor(cards[0] / 13);
  const flush = cards.every(card => Math.floor(card / 13) === suit);
  const straight = b === a + 1 && (c === b + 1 || (a === 2 && c === 14));
  if (a === c) return 5;
  if (straight && flush) return 4;
  if (flush) return 3;
  if (straight) return 2;
  return a === b || b === c ? 1 : 0;
}
function takeCard() { return round.deck.splice(Math.floor(random() * round.deck.length), 1)[0]; }
function poker() {
  if (!round) {
    if (energy < 3) return notice('开桌需 3 点精力，可先休整进修');
    energy -= 3; renderAccount();
    round = { deck: Array.from({ length: 52 }, (_, i) => i), swapped: false };
    round.cards = [takeCard(), takeCard(), takeCard()];
  }
  const faces = round.cards.map(card => {
    const suit = ['♠','♥','♣','♦'][Math.floor(card / 13)], rank = '23456789TJQKA'[card % 13];
    const face = (rank === 'T' ? '10' : rank) + suit;
    return `<b class="${'♥♦'.includes(suit) ? 'red' : ''}">${face}</b>`;
  });
  const choices = faces.map((face, i) => `<button data-swap="${i}" aria-label="换下第 ${i + 1} 张牌" ${round.swapped ? 'disabled' : ''}>${face}</button>`);
  dialog('扎金花抽卡', `<p>${round.swapped ? '已换牌，可开牌领取行动卡。' : '点一张牌可免费换一次，也可直接开牌。'}</p>
    <div class="playing">${choices.join('')}</div><button id="reveal" class="primary">开牌入栏</button>`);
  all('[data-swap]').forEach(b => b.onclick = () => {
    if (round.swapped) return;
    round.cards[Number(b.dataset.swap)] = takeCard(); round.swapped = true; poker();
  });
  $('reveal').onclick = () => {
    const tier = handRank(round.cards), reward = pick(items.filter(item => item.tier === tier));
    inventory[reward.id]++; round = null; renderHand();
    dialog(ranks[tier] + ' · ' + reward.name, `<div class="playing">${faces.join('')}</div>
      <p>已收入行动卡物品栏。 ${reward.desc}</p><button class="primary">收牌</button>`);
    $('modalBody').lastElementChild.onclick = () => $('modal').close();
  };
}
function act(action) {
  if (action === 'draw') return poker();
  if (action === 'rest') { energy = Math.min(24, energy + 6); notice('休整完毕 · 当前精力 ' + energy); }
  else {
    if (energy < 2) return notice('精力不足，可先休整进修');
    energy -= 2;
    if (action === 'event') {
      const bonus = 1000 + Math.floor(random() * 30) * 100;
      cash += bonus; notice('受邀为商会解盘 · 酬金 +' + money(bonus));
    } else {
      inventory.brief++; renderHand(); notice(selected.name + ' 调研完成 · 获得研报简讯');
    }
  }
  renderAccount();
}
$('tabs').innerHTML = Object.entries(markets).map(([key, name]) => `<button data-market="${key}">${name}</button>`).join('');
$('hand').innerHTML = items.map((item, i) => `<button class="item" data-item="${i}" data-red="${'♥♦'.includes(item.suit)}" style="--rarity:${rarityColors[item.tier]}">
  <span class="qty"></span><span class="pip">${item.suit}</span><strong>${item.name}</strong><small>${ranks[item.tier]}</small></button>`).join('');
document.addEventListener('click', event => {
  const b = event.target.closest('button');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.market) { market = d.market; selected = visible()[0]; buildBoard(); renderMarket(); }
  if (d.code) { selected = quotes.find(q => q.code === d.code); renderMarket(); }
  if (d.item !== undefined) preview(items[Number(d.item)]);
  if (d.order) trade(Number(d.order));
  if (d.act) act(d.act);
  if (d.value) {
    if (b.parentElement.id === 'sizes') size = Number(d.value); else lever = Number(d.value);
    buttons(b.parentElement.id, 'value', d.value);
  }
  if (d.theme) {
    if (document.body.dataset.theme === 'room') roomScene = scene; else consoleScene = scene;
    document.body.dataset.theme = d.theme;
    scene = d.theme === 'room' ? roomScene : consoleScene;
    buttons('themes', 'theme', d.theme); showScene(); renderMarket();
  }
});
$('sceneSwitch').onclick = () => { scene = (scene + 1) % scenes.length; showScene(); };
$('avatarSwitch').onclick = () => { avatar = (avatar + 1) % avatars.length; showAvatar(); };
$('crt').onclick = () => {
  const active = document.body.classList.toggle('crt');
  $('crt').setAttribute('aria-pressed', String(active)); $('crt').lastElementChild.textContent = active ? '开' : '关';
};
function fold(hidden) {
  $('ribbon').hidden = hidden; $('unfold').hidden = !hidden;
  $(hidden ? 'unfold' : 'fold').focus();
}
$('fold').onclick = () => fold(true); $('unfold').onclick = () => fold(false);
$('flat').onclick = flatten; $('use').onclick = selectItem;
buttons('sizes', 'value', size); buttons('levers', 'value', lever); buttons('themes', 'theme', 'pc98');
showScene(); showAvatar(); buildBoard(); renderHand(); renderMarket();
new ResizeObserver(renderMarket).observe($('chart'));
setInterval(() => {
  seconds++;
  for (const q of quotes) {
    let step = q.next.shift(); q.next.push(random() - .5);
    if (q.shield > 0) { step = Math.max(0, step); q.shield--; }
    recordPrice(q, q.price * (1 + step * q.vol * .6), volumeFor(step));
  }
  renderMarket();
}, 1000);
