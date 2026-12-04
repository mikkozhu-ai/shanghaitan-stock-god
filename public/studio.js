const AVATARS = [
      { file: 'avatar_heir.png', label: '本地二代' },
      { file: 'avatar_coder.png', label: '张江码农' },
      { file: 'avatar_broker.png', label: '券商牛马' },
      { file: 'avatar_host.png', label: 'KTV男模' },
      { file: 'avatar_female_pro.png', label: '女投研' },
      { file: 'avatar_female_collector.png', label: '女藏家' },
    ];

    const ASSETS = {
      cn: [
        { id: 'cn1', code: '601519', name: '沪江茅韵', sub: '高端白酒', price: 118.4, pct: 2.14, vol: 0.018 },
        { id: 'cn2', code: '301750', name: '浦江宁能', sub: '动力电池', price: 42.8, pct: 3.45, vol: 0.026 },
        { id: 'cn3', code: '601036', name: '申城招商行', sub: '零售银行', price: 16.2, pct: 0.85, vol: 0.012 },
        { id: 'cn4', code: '301760', name: '东方医械', sub: '医疗器械', price: 54.6, pct: -0.62, vol: 0.016 },
        { id: 'cn5', code: '688981', name: '张江晶圆', sub: '半导体制造', price: 31.5, pct: 4.18, vol: 0.032 },
        { id: 'cn6', code: '601888', name: '沪上免税', sub: '消费免税', price: 68.2, pct: -1.42, vol: 0.022 },
        { id: 'cn7', code: '600900', name: '长江水电', sub: '高息公用', price: 12.9, pct: 0.31, vol: 0.008 },
        { id: 'cn8', code: '601919', name: '海通海运', sub: '周期航运', price: 9.75, pct: -2.65, vol: 0.030 },
        { id: 'cn9', code: '601012', name: '华东光伏', sub: '光伏组件', price: 24.1, pct: 1.92, vol: 0.028 },
        { id: 'cn10', code: '600030', name: '申江证券', sub: '头部券商', price: 18.6, pct: 2.75, vol: 0.025 },
        { id: 'cn11', code: '601318', name: '陆家嘴保险', sub: '综合保险', price: 39.4, pct: -0.48, vol: 0.016 },
        { id: 'cn12', code: '002475', name: '江南智造', sub: '精密电子', price: 27.3, pct: 1.38, vol: 0.024 },
      ],
      global: [
        { id: 'gl1', code: 'QGTK', name: '青果科技', sub: '智能生态', price: 64.5, pct: 1.88, vol: 0.019 },
        { id: 'gl2', code: 'YSXP', name: '英算芯片', sub: 'AI算力GPU', price: 38.2, pct: 5.42, vol: 0.038 },
        { id: 'gl3', code: 'WYRJ', name: '微云软件', sub: '企业云软件', price: 82.0, pct: 1.12, vol: 0.016 },
        { id: 'gl4', code: 'QEHL', name: '企鹅互联', sub: '社交游戏', price: 49.6, pct: -1.24, vol: 0.024 },
        { id: 'gl5', code: 'DJQC', name: '电驹汽车', sub: '全球电车', price: 33.4, pct: -3.18, vol: 0.042 },
        { id: 'gl6', code: 'YLDS', name: '雨林电商', sub: '电商+云', price: 91.8, pct: 2.04, vol: 0.022 },
        { id: 'gl7', code: 'JGSS', name: '极光搜索', sub: '搜索广告', price: 76.4, pct: 0.96, vol: 0.018 },
        { id: 'gl8', code: 'MTYL', name: '麦田医疗', sub: '全球创新药', price: 112.0, pct: 1.55, vol: 0.020 },
        { id: 'gl9', code: 'XHGK', name: '星河光刻', sub: '光刻机垄断', price: 145.5, pct: 2.68, vol: 0.026 },
        { id: 'gl10', code: 'GSBK', name: '高盛投行', sub: '海外投行', price: 58.9, pct: -0.95, vol: 0.021 },
        { id: 'gl11', code: 'BKKG', name: '伯克控股', sub: '价值旗舰', price: 188.0, pct: 0.44, vol: 0.010 },
        { id: 'gl12', code: 'HNYL', name: '红牛饮料', sub: '全球消费', price: 46.2, pct: -0.28, vol: 0.011 },
      ],
      fi: [
        { id: 'fi1', code: 'CN02Y', name: '2年期国债', sub: '国债·2.4%', price: 100.12, pct: 0.04, vol: 0.001 },
        { id: 'fi2', code: 'CN10Y', name: '10年期国债', sub: '国债·3.4%', price: 101.45, pct: 0.18, vol: 0.003 },
        { id: 'fi3', code: 'CN30Y', name: '30年超长债', sub: '国债·4.0%', price: 103.8, pct: 0.62, vol: 0.008 },
        { id: 'fi4', code: 'US10Y', name: '10年期美债', sub: '美债·3.8%', price: 100.25, pct: 0.16, vol: 0.004 },
        { id: 'fi5', code: 'US30MBS', name: '30年期MBS', sub: '抵押贷款证券·5.6%', price: 99.85, pct: -0.24, vol: 0.008 },
        { id: 'fi6', code: 'IG-TECH', name: '投资级科技债', sub: '投资级信用债·5.2%', price: 98.9, pct: 0.08, vol: 0.006 },
        { id: 'fi7', code: 'HY-PROP', name: '垃圾级地产债', sub: '高息信用债·11.5%', price: 86.5, pct: -2.15, vol: 0.028 },
        { id: 'fi8', code: 'AUTO-ABS', name: '汽车金融ABS', sub: '车贷资产证券·5.4%', price: 100.3, pct: 0.15, vol: 0.005 },
        { id: 'fi9', code: 'IND-REIT', name: '工业REITs', sub: '工业地产信托·6.8%', price: 97.6, pct: -0.45, vol: 0.014 },
        { id: 'fi10', code: 'TECH-PC', name: '科技私募信贷', sub: '私募信贷·10.8%', price: 93.4, pct: -1.08, vol: 0.022 },
        { id: 'fi11', code: 'CN-CD1Y', name: '1年银行存单', sub: '人民币存单·2.1%', price: 100, pct: 0.01, vol: 0.00035 },
        { id: 'fi12', code: 'US-CD1Y', name: '1年美元存单', sub: '美元存单·3.6%', price: 100, pct: 0.02, vol: 0.00045 },
      ],
      comm: [
        { id: 'cm1', code: 'AU9999', name: '黄金', sub: '避险贵金属 · 盎司/克', price: 218.5, pct: 1.42, vol: 0.015 },
        { id: 'cm2', code: 'OIL888', name: '原油', sub: '国际能源 · 强周期波动', price: 425.0, pct: -2.35, vol: 0.032 },
        { id: 'cm3', code: 'CU8888', name: '铜', sub: '铜博士 · 基建与制造', price: 386.4, pct: 2.18, vol: 0.022 },
        { id: 'cm4', code: 'BTC', name: '比特币', sub: '数字资产 · 超高波动', price: 92.6, pct: 6.84, vol: 0.055 },
      ],
      alt: [
        { id: 'al1', code: 'HOUSE1', name: '张江地铁一居', sub: '房产·首付30%', price: 1200000, pct: 0.45, vol: 0.006 },
        { id: 'al2', code: 'HOUSE2', name: '徐汇学区小户', sub: '房产·首付30%', price: 3200000, pct: 0.82, vol: 0.007 },
        { id: 'al3', code: 'HOUSE3', name: '静安老洋房', sub: '房产·稀缺独栋', price: 6800000, pct: 1.15, vol: 0.008 },
        { id: 'al4', code: 'HOUSE4', name: '陆家嘴大平层', sub: '房产·顶级江景', price: 18000000, pct: 0.94, vol: 0.009 },
        { id: 'al5', code: 'CARD1', name: '初代喷火龙PSA10', sub: '卡牌·PSA10', price: 45000, pct: 2.40, vol: 0.024 },
        { id: 'al6', code: 'CARD2', name: '黑莲花初版', sub: '卡牌·绝版金标', price: 280000, pct: 1.85, vol: 0.020 },
        { id: 'al7', code: 'CARD3', name: '乔丹签名折卡', sub: '卡牌·球星卡', price: 120000, pct: -0.90, vol: 0.022 },
        { id: 'al8', code: 'CARD4', name: '梅西1/1绝版卡', sub: '卡牌·孤品卡', price: 180000, pct: 3.12, vol: 0.028 },
        { id: 'al9', code: 'ART1', name: '海派水墨立轴', sub: '画作·朵云轩', price: 65000, pct: 0.72, vol: 0.012 },
        { id: 'al10', code: 'ART2', name: '民国油画风景', sub: '画作·外滩源', price: 150000, pct: 1.05, vol: 0.014 },
        { id: 'al11', code: 'ART3', name: '当代先锋画作', sub: '画作·西岸拍', price: 420000, pct: -1.45, vol: 0.021 },
        { id: 'al12', code: 'ART4', name: '清代宫廷手卷', sub: '画作·秋拍重器', price: 1800000, pct: 2.20, vol: 0.016 },
      ],
    };

    const CAT_LABELS = { cn: '内股(12)', global: '外股(12)', fi: '固收(12)', comm: '大宗/币(4)', alt: '藏品/房产(12)' };

    const CARD_POOL = [
      { tier: '散牌', cls: '', title: '免佣交易券', desc: '下次买多/做空免除全部手续费与滑点' },
      { tier: '对子', cls: '', title: '融券做空卡', desc: '免息开立一笔定向空单，吃泡沫回调' },
      { tier: '顺子', cls: 'tier-gold', title: '单标的天眼', desc: '预知选中标的未来4周真实涨跌并高亮' },
      { tier: '金花', cls: 'tier-gold', title: '85折扫货令', desc: '对任意股票/卡牌/画作/房产享85折购入' },
      { tier: '顺金', cls: 'tier-red', title: '固收排雷雷达', desc: '揭晓未来1季度固收违约与宏观拐点' },
      { tier: '豹子', cls: 'tier-red', title: '传奇3x杠杆卡', desc: '免息3倍杠杆直推当前选中标的，天胡神卡' },
    ];

    const state = {
      layout: 'A',
      dock: '1',
      crt: true,
      cat: 'cn',
      selectedId: 'cn1',
      size: 0.1,
      lev: 1,
      cash: 150000,
      paused: false,
      week: 1,
      avatar: 'avatar_coder.png',
      positions: {},
      bag: [
        { ...CARD_POOL[2], uid: 1 },
        { ...CARD_POOL[3], uid: 2 },
        { ...CARD_POOL[1], uid: 3 },
      ],
      wires: [
        { dir: 'up', text: '10:15 张江晶圆扩产传闻，半导体板块异动' },
        { dir: 'down', text: '10:02 房企高息债成交折价，留意信用利差' },
        { dir: 'up', text: '09:48 黄金避险买盘升温，沪金突破前高' },
        { dir: '', text: '09:30 私募信贷估值重算，机构调仓明显' },
      ],
    };

    // Init spark histories
    for (const list of Object.values(ASSETS)) {
      for (const a of list) {
        a.hist = [];
        let p = a.price * (1 - a.pct / 100);
        for (let i = 0; i < 12; i++) {
          p = p * (1 + (Math.random() - 0.48) * a.vol);
          a.hist.push(p);
        }
        a.hist.push(a.price);
      }
    }

    const fmtPrice = (v) => v >= 10000 ? '¥' + Math.round(v).toLocaleString() : '¥' + v.toFixed(2);
    const fmtPct = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
    const findAsset = (id) => Object.values(ASSETS).flat().find(x => x.id === id);

    function sparkSvg(hist, isUp, w, h) {
      const min = Math.min(...hist), max = Math.max(...hist), span = max - min || 1;
      const pts = hist.map((v, i) => `${(i / (hist.length - 1)) * w},${h - 2 - ((v - min) / span) * (h - 4)}`).join(' ');
      const col = isUp ? '#e84a3c' : '#24c27c';
      return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline fill="none" stroke="${col}" stroke-width="1.6" points="${pts}"/></svg>`;
    }

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
    }

    function renderGrid(flashed = {}) {
      const grid = document.getElementById('asset-grid');
      const list = ASSETS[state.cat];
      grid.className = state.cat === 'comm' ? 'grid-2x2' : 'grid-4x3';
      grid.innerHTML = list.map(a => {
        const up = a.pct >= 0;
        const pos = state.positions[a.id];
        const flash = flashed[a.id] ? `flash-${flashed[a.id]}` : '';
        return `<button class="tile ${a.id === state.selectedId ? 'selected' : ''} ${flash}" data-id="${a.id}">
          <div class="tile-top">
            <span class="tile-name">${a.name}</span>
            <span class="tile-sub">${a.sub}</span>
          </div>
          <div class="tile-mid">
            <span class="tile-price num ${up ? 'up' : 'down'}">${fmtPrice(a.price)}</span>
            <span class="tile-pct num ${up ? 'up' : 'down'}">${fmtPct(a.pct)}</span>
          </div>
          <div class="tile-foot">
            <small class="num">${a.code}</small>
            ${pos ? `<span class="tile-pos-dot">${pos.side === 'long' ? '多' : '空'} ${pos.qty}</span>` : ''}
            <span class="tile-spark">${sparkSvg(a.hist, up, 52, 14)}</span>
          </div>
        </button>`;
      }).join('');
      grid.querySelectorAll('.tile').forEach(btn => {
        btn.onclick = () => {
          state.selectedId = btn.dataset.id;
          renderDesk();
          renderGrid();
        };
      });
    }

    function renderDesk() {
      const a = findAsset(state.selectedId) || ASSETS[state.cat][0];
      const up = a.pct >= 0;
      document.getElementById('desk-name').textContent = a.name;
      document.getElementById('desk-tag').textContent = a.sub;
      const pEl = document.getElementById('desk-price');
      pEl.textContent = fmtPrice(a.price);
      pEl.className = `desk-price num ${up ? 'up' : 'down'}`;
      const pctEl = document.getElementById('desk-pct');
      pctEl.textContent = fmtPct(a.pct);
      pctEl.className = `desk-pct num ${up ? 'up' : 'down'}`;
      document.getElementById('desk-code').textContent = a.code;
      document.getElementById('desk-extra').textContent = a.price >= 1000000 ? '高阶资产 · 支持按揭' : '实时多空 · 无跳价音效';
      document.getElementById('desk-chart').innerHTML = sparkSvg(a.hist, up, 240, 68);
      const pos = state.positions[a.id];
      document.getElementById('desk-held').textContent = pos ? `${pos.side === 'long' ? '多单' : '空单'} ${pos.qty} 份` : '空仓';
      const pnl = pos ? (pos.side === 'long' ? (a.price - pos.cost) : (pos.cost - a.price)) * pos.qty : 0;
      const pnlEl = document.getElementById('desk-pnl');
      pnlEl.textContent = `浮盈 ${pnl >= 0 ? '+' : ''}¥${Math.round(pnl).toLocaleString()}`;
      pnlEl.className = `num ${pnl > 0 ? 'up' : pnl < 0 ? 'down' : ''}`;
      updateHud();
    }

    function updateHud() {
      let posVal = 0;
      for (const [id, pos] of Object.entries(state.positions)) {
        const a = findAsset(id);
        if (!a) continue;
        const pnl = (pos.side === 'long' ? (a.price - pos.cost) : (pos.cost - a.price)) * pos.qty;
        posVal += pos.margin + pnl;
      }
      document.getElementById('hud-cash').textContent = '¥' + Math.round(state.cash).toLocaleString();
      document.getElementById('hud-net').textContent = '¥' + Math.round(state.cash + posVal).toLocaleString();
      const y = 2008 + Math.floor((10 + Math.floor((state.week - 1) / 4)) / 12);
      const m = ((10 + Math.floor((state.week - 1) / 4)) % 12) + 1;
      const w = ((state.week - 1) % 4) + 1;
      document.getElementById('hud-date').textContent = `${y}.${String(m).padStart(2, '0')} · W${w}`;
    }

    function renderBag() {
      const bag = document.getElementById('item-bag');
      bag.innerHTML = `<span class="bag-label">行动卡</span>` + state.bag.map(c => `
        <button class="item-card ${c.cls}" data-uid="${c.uid}">
          <span class="item-tier">${c.tier}</span>
          <b>${c.title}</b>
          <small>${c.desc}</small>
        </button>
      `).join('');
      bag.querySelectorAll('.item-card').forEach(btn => {
        btn.onclick = () => {
          const uid = Number(btn.dataset.uid);
          const card = state.bag.find(x => x.uid === uid);
          const target = findAsset(state.selectedId);
          state.bag = state.bag.filter(x => x.uid !== uid);
          renderBag();
          showToast(`已对「${target.name}」使用物品卡：${card.title}！`);
        };
      });
    }

    function renderWires() {
      document.getElementById('wire-list').innerHTML = state.wires.slice(0, 8).map(w =>
        `<div class="wire-item ${w.dir}">${w.text}</div>`
      ).join('');
      document.getElementById('ticker-mini').textContent = '⚡ ' + state.wires[0].text;
    }

    const sceneButtons = document.querySelectorAll('.scene-thumbs button');
    const scenePreview = document.getElementById('art-preview');
    sceneButtons.forEach(button => button.addEventListener('click', () => {
      const thumbnail = button.querySelector('img');
      scenePreview.src = thumbnail.getAttribute('src');
      scenePreview.alt = thumbnail.alt;
      sceneButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    }));

    function renderArtAndCatalog() {
      document.getElementById('avatar-strip').innerHTML = AVATARS.map(av => `
        <div class="px-box avatar-tile ${av.file === state.avatar ? 'active' : ''}" data-file="${av.file}">
          <img class="pixel-art" src="./art/${av.file}" alt="${av.label}" />
          <span>${av.label}</span>
        </div>
      `).join('');
      document.querySelectorAll('.avatar-tile').forEach(el => {
        el.onclick = () => {
          state.avatar = el.dataset.file;
          document.getElementById('dock-avatar').src = `./art/${state.avatar}`;
          renderArtAndCatalog();
          showToast('已将主角头像同步到主UI底栏');
        };
      });

      const catGrid = document.getElementById('catalog-grid');
      catGrid.innerHTML = Object.entries(ASSETS).map(([k, list]) => `
        <div class="px-box catalog-card">
          <h3><span>${CAT_LABELS[k]}</span><small style="color:var(--muted)">点击可直接改名</small></h3>
          ${list.map(a => `
            <div class="edit-row">
              <code>${a.code}</code>
              <input value="${a.name}" data-id="${a.id}" data-field="name" />
              <input value="${a.sub}" data-id="${a.id}" data-field="sub" />
            </div>
          `).join('')}
        </div>
      `).join('') + `
        <div class="px-box gold catalog-card">
          <h3><span>扎金花行动卡物品池（示例6档）</span><small style="color:var(--muted)">抽到入包、随时使用</small></h3>
          ${CARD_POOL.map(c => `<div style="font-size:11px;border-bottom:1px solid #22322b;padding-bottom:4px;">
            <b style="color:var(--gold)">[${c.tier}] ${c.title}</b> — <span style="color:#c2d2c8">${c.desc}</span>
          </div>`).join('')}
          <h3 style="margin-top:6px;"><span>4 大开局出身（自填年龄+头像）</span></h3>
          <div style="font-size:11px;line-height:1.55;color:#c2d2c8;">
            • <b>本地二代</b>：现金 ¥80万 + 自带静安老房；无底薪、高消费；偏房产/固收/画作情报。<br/>
            • <b>张江码农</b>：现金 ¥15万 + 稳定高薪；偏外股/内股科技/比特币情报。<br/>
            • <b>券商牛马</b>：现金 ¥12万 + 年底弹性奖金 + 交易佣金5折；偏内股/外股/固收情报。<br/>
            • <b>KTV男模</b>：现金 ¥8万 + 浮动公关收入；偏冷门卡牌/大宗情报 + 扎金花多1次换牌。
          </div>
        </div>
      `;

      catGrid.querySelectorAll('input').forEach(inp => {
        inp.onchange = () => {
          const a = findAsset(inp.dataset.id);
          if (a) {
            a[inp.dataset.field] = inp.value.trim() || a[inp.dataset.field];
            renderGrid();
            renderDesk();
          }
        };
      });
    }

    // Trade simulation in mockup
    function doTrade(side) {
      const a = findAsset(state.selectedId);
      const budget = Math.floor(state.cash * state.size);
      const qty = Math.max(1, Math.floor((budget * state.lev) / a.price));
      const margin = Math.round((qty * a.price) / state.lev);
      if (margin > state.cash || margin <= 0) {
        showToast(`${a.name} 价格较高，当前可用现金不足以建仓`);
        return;
      }
      state.cash -= margin;
      state.positions[a.id] = { side, qty, cost: a.price, margin };
      renderDesk();
      renderGrid();
      showToast(`${side === 'long' ? '做多' : '做空'} ${a.name} ${qty}份（${state.lev}x）`);
    }

    // Zha Jin Hua mini-demo
    function openPokerModal() {
      const suits = ['♠', '♥', '♣', '♦'];
      const ranks = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
      const drawn = [0, 1, 2].map(() => {
        const s = suits[Math.floor(Math.random() * 4)];
        const r = ranks[Math.floor(Math.random() * ranks.length)];
        return { s, r, red: s === '♥' || s === '♦' };
      });
      const reward = CARD_POOL[Math.floor(Math.random() * CARD_POOL.length)];
      const modal = document.getElementById('modal');
      document.getElementById('modal-body').innerHTML = `
        <h3><span>扎金花 · 触发行动卡物品</span><button class="px-btn" id="m-close">关闭</button></h3>
        <p style="font-size:12px;color:var(--muted);">牌型决定行动卡稀有度，抽到的行动卡会收入下方【行动卡物品栏】，由你择机对盘面使用。</p>
        <div class="poker-row">${drawn.map(c => `<div class="p-card ${c.red ? 'red' : ''}"><span>${c.s}</span><span style="text-align:center;font-size:24px;">${c.r}</span><span style="text-align:right">${c.s}</span></div>`).join('')}</div>
        <div class="px-box" style="padding:9px;text-align:center;">
          <b style="color:var(--gold);font-size:14px;">获得行动卡：[${reward.tier}] ${reward.title}</b>
          <p style="font-size:12px;color:#c7d6cd;margin-top:4px;">${reward.desc}</p>
        </div>
        <button class="px-btn primary" id="m-claim" style="width:100%;padding:8px;">收入下方行动卡物品栏</button>
      `;
      modal.classList.add('open');
      document.getElementById('m-close').onclick = () => modal.classList.remove('open');
      document.getElementById('m-claim').onclick = () => {
        state.bag.unshift({ ...reward, uid: Date.now() });
        renderBag();
        modal.classList.remove('open');
        showToast(`已收入物品栏：${reward.title}`);
      };
    }

    function openExportModal() {
      const payload = {
        gameName: '上海滩股神',
        orientation: 'landscape-only',
        visualStyle: '暗夜陆家嘴像素终端 (KTV 1px描边平涂 + STONKS严肃终端)',
        selectedLayout: state.layout,
        selectedLordDockVariant: state.dock,
        crtScanlines: state.crt,
        selectedAvatarPreview: state.avatar,
        assetCounts: Object.fromEntries(Object.entries(ASSETS).map(([k, v]) => [k, v.length])),
        assets: Object.fromEntries(Object.entries(ASSETS).map(([k, v]) => [k, v.map(a => ({ code: a.code, name: a.name, sub: a.sub }))])),
      };
      const modal = document.getElementById('modal');
      document.getElementById('modal-body').innerHTML = `
        <h3><span>我的选型决策单</span><button class="px-btn" id="m-close">关闭</button></h3>
        <p style="font-size:12px;color:var(--muted);">已记录你选中的 <b>布局方案 ${state.layout}</b> + <b>主公底栏变体 ${state.dock}</b> + 修改后的 52 标的名单。复制发给我即可启动 Codex 正式开发！</p>
        <textarea class="export-area" id="export-txt" readonly>${JSON.stringify(payload, null, 2)}</textarea>
        <button class="px-btn primary" id="m-copy" style="width:100%;padding:8px;">一键复制选型结果</button>
      `;
      modal.classList.add('open');
      document.getElementById('m-close').onclick = () => modal.classList.remove('open');
      document.getElementById('m-copy').onclick = async () => {
        try { await navigator.clipboard.writeText(document.getElementById('export-txt').value); showToast('选型单已复制！'); }
        catch { document.getElementById('export-txt').select(); showToast('请手动复制文本框内容'); }
      };
    }

    // Bind Controls
    document.querySelectorAll('[data-view]').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('[data-view]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.view-pane').forEach(p => p.classList.remove('active'));
        document.getElementById('view-' + btn.dataset.view).classList.add('active');
      };
    });
    document.querySelectorAll('[data-layout]').forEach(btn => {
      btn.onclick = () => {
        state.layout = btn.dataset.layout;
        document.querySelectorAll('[data-layout]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const st = document.getElementById('game-stage');
        st.classList.remove('layout-A', 'layout-B', 'layout-C');
        st.classList.add('layout-' + state.layout);
      };
    });
    document.querySelectorAll('[data-dock]').forEach(btn => {
      btn.onclick = () => {
        state.dock = btn.dataset.dock;
        document.querySelectorAll('[data-dock]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const st = document.getElementById('game-stage');
        st.classList.remove('dock-1', 'dock-2', 'dock-3', 'dock3-actions-open');
        st.classList.add('dock-' + state.dock);
      };
    });
    document.getElementById('btn-dock3-swap').onclick = () => {
      document.getElementById('game-stage').classList.toggle('dock3-actions-open');
    };
    document.getElementById('btn-crt').onclick = (e) => {
      state.crt = !state.crt;
      document.body.classList.toggle('crt', state.crt);
      e.target.textContent = 'CRT:' + (state.crt ? '开' : '关');
    };
    document.querySelectorAll('#cat-tabs button').forEach(btn => {
      btn.onclick = () => {
        state.cat = btn.dataset.cat;
        state.selectedId = ASSETS[state.cat][0].id;
        document.querySelectorAll('#cat-tabs button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderGrid();
        renderDesk();
      };
    });
    document.querySelectorAll('#size-btns button').forEach(btn => {
      btn.onclick = () => {
        state.size = Number(btn.dataset.size);
        document.querySelectorAll('#size-btns button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      };
    });
    document.getElementById('btn-long').onclick = () => doTrade('long');
    document.getElementById('btn-short').onclick = () => doTrade('short');
    document.getElementById('btn-lev').onclick = (e) => {
      state.lev = state.lev === 1 ? 2 : state.lev === 2 ? 3 : 1;
      e.target.textContent = `杠杆 ${state.lev}x`;
    };
    document.getElementById('btn-flat').onclick = () => {
      const a = findAsset(state.selectedId);
      const pos = state.positions[a.id];
      if (!pos) return showToast('当前标的无持仓');
      const pnl = (pos.side === 'long' ? (a.price - pos.cost) : (pos.cost - a.price)) * pos.qty;
      state.cash += Math.max(0, pos.margin + pnl);
      delete state.positions[a.id];
      renderDesk(); renderGrid();
      showToast(`已平仓 ${a.name}，盈亏 ${pnl >= 0 ? '+' : ''}¥${Math.round(pnl).toLocaleString()}`);
    };
    document.getElementById('btn-pause').onclick = (e) => {
      state.paused = !state.paused;
      e.target.textContent = state.paused ? '▶ 已暂停' : '⏸ 1x';
    };
    document.getElementById('btn-poker').onclick = openPokerModal;
    document.getElementById('btn-event').onclick = () => {
      const bonus = 8000 + Math.floor(Math.random() * 18000);
      state.cash += bonus;
      updateHud();
      showToast(`触发陆家嘴意外事件：朋友引荐私下咨询费 +¥${bonus.toLocaleString()}`);
    };
    document.getElementById('btn-research').onclick = () => showToast('外出调研完成：发现私募信贷 与外股算力板块存在剪刀差');
    document.getElementById('btn-rest').onclick = () => showToast('休整进修完成：精力恢复，解锁新事件权重');
    document.getElementById('btn-export').onclick = openExportModal;
    document.getElementById('btn-export-2').onclick = openExportModal;

    // Silent Live Dynamic Market Ticker (ZERO SFX!)
    setInterval(() => {
      if (state.paused) return;
      state.week++;
      const flashed = {};
      for (const list of Object.values(ASSETS)) {
        for (const a of list) {
          const delta = (Math.random() - 0.495) * a.vol;
          a.price = Math.max(0.5, a.price * (1 + delta));
          a.pct = Math.max(-18, Math.min(22, a.pct + delta * 100));
          a.hist = [...a.hist.slice(1), a.price];
          if (Math.abs(delta) > a.vol * 0.55) flashed[a.id] = delta > 0 ? 'up' : 'down';
        }
      }
      const curList = ASSETS[state.cat];
      const hot = curList[Math.floor(Math.random() * curList.length)];
      state.wires.unshift({
        dir: hot.pct >= 0 ? 'up' : 'down',
        text: `${hot.name} ${fmtPct(hot.pct)} · 盘中资金${hot.pct >= 0 ? '净流入' : '承压回吐'}`,
      });
      state.wires = state.wires.slice(0, 12);
      renderGrid(flashed);
      renderDesk();
      renderWires();
    }, 1800);

    renderGrid();
    renderDesk();
    renderBag();
    renderWires();
    renderArtAndCatalog();
