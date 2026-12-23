// ORÁCULO 20 — BOT DE INTERFAZ: juega partidas COMPLETAS como humano usando solo lo que la interfaz real ofrece (botones [data-act] y casillas [data-z]).
// Verifica: (1) ningún error de JavaScript ni excepción del motor; (2) SIN CALLEJONES: en cada prompt humano la interfaz permite avanzar (≥1 respuesta aceptada)
// con los controles visibles; (3) toda respuesta construida por la interfaz con un botón activo es aceptada o recibe un mensaje de error legible (nunca 'Respuesta no válida.' ni vacío);
// (4) la interfaz no cambia el estado de la partida salvo mediante respuestas aceptadas (el registro crece exactamente 1 por respuesta); (5) todos los tipos de prompt se atienden.
// Uso: node oracle20.js [partidas=6] [semilla=1]   (requiere: cd /home/claude/stronghold/out && python3 -m http.server 8765)
const { chromium } = require('playwright');
const N = +process.argv[2] || 6, S0 = +process.argv[3] || 1;
(async () => {
  const b = await chromium.launch(); const bad = new Map(); const types = {};
  const V = (id, msg, ctx) => { const k = id + '|' + String(msg).slice(0, 120); const e = bad.get(k) || { id, msg, n: 0, ctx }; e.n++; bad.set(k, e); };
  const rejAll = {}; let totalClicks = 0, totalResp = 0;
  for (let i = 0; i < N; i++) {
    const side = process.env.SIDE || (i % 2 ? 'D' : 'I'), seed = S0 * 1000 + i * 37 + 5;
    const ctx = await b.newContext({ viewport: { width: 430, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' }); const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/favicon|net::|Failed to load resource/.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0, 150)); });
    await pg.addInitScript(() => { try { localStorage.setItem('sh-v3', '0'); localStorage.removeItem('sh-confirm'); } catch (e) {} });
    await pg.goto('http://localhost:'+(process.env.PORT||8765)+'/index.html'); await pg.waitForTimeout(1200);
    const res = await pg.evaluate(async ([side, seed, rseed, DEADLINE]) => {
      let rs = rseed; const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
      startGame(side, seed); UI.speed = 3; UI.handoff = false; const out = { types: {}, stuck: [], rej: {}, clicks: 0, resp: 0, ended: false, exc: [] };
      const BL = /^(polsum|v3|newgame|menu|quit|undo|watch|speed|pdf|rules|rulesCtx|online|onCreate|onJoin|onResign|onResume|onView|omode|tab|aiLevel|aiReset|aicam|delSave|loadSave|mode|scMode|handoff|zin|zout|view|uxconfirm|uxtrail|uxui|drawer|guideSec|rtc|closeLobby|closeRules|zoomcard|closeCard|reasignaciones|sudor|vset|vsplit|vstep|pieces|learn.*)$/;
      const g0 = () => UI.game; const T = p => { const o = out.types[p.type] = out.types[p.type] || { inst: 0, ok: 0, rej: 0, stuck: 0 }; return o; };
      const origRespond = UI.game.respond.bind(UI.game); let lastErr = null, lastR = null, accepted = 0;
      const wrap = g => { const o = g.respond.bind(g); g.respond = r => { const n0 = g.responses.length; let err; try { err = o(r); } catch (e) { out.exc.push(String(e.message).slice(0, 100)); throw e; } if (!err && g.responses.length !== n0 + 1) out.exc.push('registro no crece 1 (' + n0 + '→' + g.responses.length + ')'); lastErr = err; lastR = r; if (!err) accepted++; else { const k = (g.prompt && g.prompt.type) + '|' + err; out.rej[k] = (out.rej[k] || 0) + 1; if (err === 'Respuesta no válida.' || !err.trim()) out.exc.push('UI envía respuesta no válida: ' + JSON.stringify(r).slice(0, 100)); } return err; }; };
      wrap(UI.game);
      let guard = 0; const T0 = performance.now(); const CAP = (+DEADLINE) || 90000;
      while (guard++ < 6000 && performance.now() - T0 < CAP) {
        const g = UI.game; if (g !== g0()) break; const p = g.prompt; if (!p) break; if (p.type === 'over') { out.ended = true; break; }
        if (!(p.player && UI.human[p.player])) { const r = AI.respond(g.G, p); const e = g.respond(r); if (e) { out.exc.push('IA rechazada: ' + e); break; } continue; }
        T(p).inst++; render();
        const n0 = g.responses.length; let adv = false, tries = 0;
        for (; tries < 330 && !adv; tries++) {
          const els = [...document.querySelectorAll('[data-act]')].filter(e => !e.classList.contains('dis') && !e.disabled && !BL.test(e.dataset.act) && e.offsetParent !== null);
          const zs = [...document.querySelectorAll('#map [data-z]')];
          const conf = els.filter(e => /^(pOk|pkOk|oOk|vOk|scOk|hospOk|ddone|briefOk|fordOk|detOk|plgo|mnext|continue|hgo|cardUse|cardSkip|plpass|dinv|call|farlorn)$/.test(e.dataset.act));
          let pick; const q = rnd();
          if (conf.length && q < 0.45) { pick = conf[Math.floor(rnd() * conf.length)]; }
          else if (zs.length && q < 0.7) { const z = zs[Math.floor(rnd() * zs.length)]; try { onZone(z.dataset.z); } catch (e) { out.exc.push('onZone: ' + String(e.message).slice(0, 80)); } out.clicks++; if (g.responses.length > n0) adv = true; render(); continue; }
          else if (els.length) pick = els[Math.floor(rnd() * els.length)];
          else if (zs.length) { const z = zs[Math.floor(rnd() * zs.length)]; try { onZone(z.dataset.z); } catch (e) { out.exc.push('onZone: ' + String(e.message).slice(0, 80)); } out.clicks++; if (g.responses.length > n0) adv = true; render(); continue; }
          else break;
          try { pick.click(); } catch (e) { out.exc.push('click ' + pick.dataset.act + ': ' + String(e.message).slice(0, 80)); } out.clicks++;
          if (g.responses.length > n0) adv = true; if (UI.game !== g) break;
          const ac = document.querySelector('#uxok,[data-act=uxok]'); if (ac) ac.click();
        }
        if (UI.game !== g) { out.exc.push('la partida cambió durante el bot'); break; }
        if (adv) { T(p).ok++; out.resp++; }
        else { T(p).stuck++; const els = [...document.querySelectorAll('[data-act]')].filter(e => e.offsetParent !== null).map(e => e.dataset.act + (e.classList.contains('dis') ? '(dis)' : '')); out.stuck.push({ type: p.type, player: p.player, controls: els.slice(0, 25).join(','), zones: document.querySelectorAll('#map [data-z]').length }); // callejón: se resuelve con la IA para seguir
          const r = AI.respond(g.G, p); const e = g.respond(r); if (e) { out.exc.push('callejón irresoluble'); break; } }
      }
      out.turn = UI.game.G.turn; out.over = !!(UI.game.prompt && UI.game.prompt.type === 'over'); out.win = UI.game.G.winner;
      return out; }, [side, seed, seed * 7 + 3, +process.env.CAP || 90000]).catch(e => ({ crash: String(e.message).slice(0, 200) }));
    if (res.crash) { V('O20-CRASH', res.crash, { seed, side }); }
    else { totalClicks += res.clicks; totalResp += res.resp; for (const t in res.types) { const o = types[t] = types[t] || { inst: 0, ok: 0, rej: 0, stuck: 0 }; for (const k in res.types[t]) o[k] += res.types[t][k]; }
      for (const s of res.stuck) V('O20-CALLEJON', `prompt ${s.type} (${s.player}): ninguna acción de la interfaz avanza. Controles: ${s.controls}; casillas: ${s.zones}`, { seed, side });
      for (const e of res.exc) V('O20-EXC', e, { seed, side });
      if (!res.over && !process.env.NOFIN) V('O20-NOFIN', 'la partida no llegó al final', { seed, side, turn: res.turn });
      for (const k in res.rej) { if (/^undefined/.test(k)) V('O20-RECHAZO', k, { seed }); }
      for (const k in res.rej) { rejAll[k] = (rejAll[k] || 0) + res.rej[k]; }
      console.log(`partida ${i + 1}/${N} (${side}, semilla ${seed}): ${res.resp} respuestas por la interfaz, ${res.clicks} clics, turno ${res.turn}, fin ${res.over}, rechazos ${Object.values(res.rej).reduce((a, b) => a + b, 0)}`); }
    for (const e of errs) V('O20-JS', e, { seed, side });
    await ctx.close();
  }
  console.log('\nprompts atendidos por la interfaz:'); for (const t of Object.keys(types).sort()) console.log(`  ${t.padEnd(16)} instancias ${types[t].inst}, avanzó ${types[t].ok}, callejones ${types[t].stuck}`);
  console.log('\nrechazos del motor ante clics de la interfaz (mensajes mostrados al jugador):'); for (const k of Object.keys(rejAll).sort((a, b) => rejAll[b] - rejAll[a]).slice(0, 14)) console.log('  ' + rejAll[k] + '× ' + k);
  console.log(`\nOráculo 20: ${N} partidas, ${totalResp} respuestas construidas por la interfaz, ${totalClicks} clics`); console.log('violaciones distintas: ' + bad.size);
  for (const e of bad.values()) console.log(` ×${e.n} [${e.id}] ${e.msg} (${JSON.stringify(e.ctx)})`);
  await b.close(); process.exit(bad.size ? 1 : 0);
})();
