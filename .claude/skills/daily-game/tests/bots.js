// ほしくずサバイバーのボット。playtest.js（毎日のテスト）と compare.js（バランスの比較）で使う
// ---- 自動操作（ページの中で動く） ----
// smart: 敵と敵の弾から離れつつ、安全なときはほしくずを拾いに行く
const BOTS = `
window.__bots = {
  idle: () => [0, 0],
  smart(G, away = 150) {
    const p = G.player; let fx = 0, fy = 0, threat = 0;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy, R = away + e.r * 2;
      if (d2 < R * R) {
        const d = Math.sqrt(d2) || 1, w = (R - d) / R, m = e.type === 'boss' ? 4 : e.type === 'elite' ? 2 : 1;
        fx += dx / d * w * w * m; fy += dy / d * w * w * m; threat += w * m;
      }
    }
    for (const b of G.ebullets) {
      const dx = p.x - b.x, dy = p.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 < 100 * 100) { const d = Math.sqrt(d2) || 1, w = (100 - d) / 100; fx += dx / d * w * 3; fy += dy / d * w * 3; }
    }
    let best = null, bd = 1e12;
    for (const g of G.gems) { const dx = g.x - p.x, dy = g.y - p.y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = g; } }
    for (const it of G.items) { const dx = it.x - p.x, dy = it.y - p.y, d2 = (dx * dx + dy * dy) * 0.5; if (d2 < bd) { bd = d2; best = it; } }
    if (best && bd < 320 * 320) { const d = Math.sqrt((best.x - p.x) ** 2 + (best.y - p.y) ** 2) || 1, w = threat < 0.6 ? 0.8 : 0.25; fx += (best.x - p.x) / d * w; fy += (best.y - p.y) / d * w; }
    const t = G.t * 0.3; fx += Math.cos(t) * 0.12; fy += Math.sin(t) * 0.12;
    const l = Math.hypot(fx, fy); return l > 0.05 ? [fx / l, fy / l] : [0, 0];
  },
  // near：smart と同じ動きで、敵のそばまで寄る（にげはじめる間合いが 150 → 100）。サターン号のように近くで戦う機体を計るのに使う（Day 62）
  near: G => window.__bots.smart(G, 100),
  // human：「ふつうの人」役（Day 52）。0.2秒ごとに向きを決め、0.2秒おくれて動き、向きが少しぶれる。宝箱は矢印を見て遠くからでも取りに行く。強化は好み（武器と、持っているものがやや好き）で選ぶ
  // 本物の人の腕前に合わせた物ではないので、クリア数は「前の日とくらべる」ためだけに使う（合否には使わない）
  rand(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  human(seed) {
    const r = this.rand(seed * 7919 + 13), q = []; let cur = [0, 0], next = 0;
    return G => {
      if (G.t >= next) {
        next = G.t + 0.2; const p = G.player; let fx = 0, fy = 0, threat = 0;
        for (const e of G.enemies) {
          if (e.dead) continue;
          const dx = p.x - e.x, dy = p.y - e.y, R = 125 + e.r * 2, d = Math.hypot(dx, dy) || 1;
          if (d < R) { const w = (R - d) / R, m = e.type === 'boss' ? 4 : e.type === 'elite' ? 2 : 1; fx += dx / d * w * w * m; fy += dy / d * w * w * m; threat += w * m; }
        }
        for (const b of G.ebullets) { const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 80) { const w = (80 - d) / 80; fx += dx / d * w * 2; fy += dy / d * w * 2; } }
        let best = null, bd = 1e12;
        for (const g of G.gems) { const d = Math.hypot(g.x - p.x, g.y - p.y); if (d < bd && d < 260) { bd = d; best = g; } }
        for (const it of G.items) { const c = it.type === 'chest', d = Math.hypot(it.x - p.x, it.y - p.y) * (c ? 0.3 : 0.6); if (d < bd && (c || d < 260)) { bd = d; best = it; } }
        if (best) { const d = Math.hypot(best.x - p.x, best.y - p.y) || 1, w = threat < 0.6 ? 0.8 : 0.3; fx += (best.x - p.x) / d * w; fy += (best.y - p.y) / d * w; }
        const a = Math.atan2(fy, fx) + (r() + r() - 1) * 0.7;
        q.push(Math.hypot(fx, fy) > 0.05 ? [G.t + 0.2, Math.cos(a), Math.sin(a)] : [G.t + 0.2, 0, 0]);
      }
      while (q.length && q[0][0] <= G.t) { const x = q.shift(); cur = [x[1], x[2]]; }
      return cur;
    };
  },
  taste(seed) {
    const r = this.rand(seed * 104729 + 7);
    return (ids, G) => { let bi = 0, bs = -1; ids.forEach((id, i) => { const s = r() * (['pulse', 'chain', 'nova', 'orbit', 'laser'].includes(id) ? 1.4 : 1) * (G.weapons[id] || G.passives[id] ? 1.3 : 1); if (s > bs) { bs = s; bi = i; } }); return bi; };
  },
  // 選び方：まだ持っていない武器 → 持っている武器 → 補助、の順
  choose(ids, G) {
    const order = ['pulse', 'chain', 'nova', 'orbit', 'laser', 'power', 'cool', 'armor', 'regen', 'thrust', 'magnet', 'heal', 'bonus'];
    let bi = 0, bs = 1e9;
    ids.forEach((id, i) => { const s = order.indexOf(id); if (s < bs) { bs = s; bi = i; } });
    return bi;
  },
};`;
module.exports = { BOTS };
