'use strict';
/* Configurações: categorias, contas, orçamento, pendentes, cópia dos dados. E o que já se anulou (devoluções e adiantamentos). */
const CFG = {conf: 'Configurações', categ: 'Categorias', cta: 'Contas', orc: 'Orçamento', rep: 'Repetições', ins: 'Pendentes'};
const FORA = ['V', 'P'], ehConf = () => !E.busca && E.sec in CFG;

/* ---------- o que já se anulou ---------- */
function marcaZerados() { // x.z: devolução ou adiantamento que já tem o par negativo
  const quando = (a, b) => (a.d + a.h).localeCompare(b.d + b.h), soma = xs => xs.reduce((s, x) => s + x.v, 0), resta = xs => xs.filter(x => !x.z);
  const trechos = (xs, tol) => { let i = 0, s = 0, saiu = 0; xs.forEach((x, n) => { s += x.v; saiu += Math.max(0, x.v); if (Math.abs(s) <= .005 + tol * saiu) { for (; i <= n; i++) xs[i].z = true; s = saiu = 0; } }); };
  for (const x of L) x.z = false;
  for (const xs of grupo(L.filter(x => x.t === 'V'), x => liso(x.l)).values()) { // por loja: mesmo dia, depois par de valor igual, depois o conjunto
    for (const dia of grupo(xs, x => x.d).values()) if (Math.abs(soma(dia)) < .005) dia.forEach(x => { x.z = true; });
    for (const e of resta(xs).filter(x => x.v < 0)) { const c = xs.find(x => !x.z && Math.abs(x.v + e.v) < .005); if (c) c.z = e.z = true; }
    trechos(resta(xs).sort(quando), 0);
  }
  for (const xs of grupo(L.filter(x => x.t === 'P'), x => x.k + '|' + x.s).values()) trechos(xs.sort(quando), .005); // por assunto; aceita diferença de centavos
}
const escondeZ = () => lembrar('zerados') !== 'mostra', visivel = x => !(x.z && escondeZ());
const emAberto = () => L.filter(x => FORA.includes(x.t) && !x.z);

/* ---------- telas ---------- */
const volta1 = (nome, attr) => `<div class="bloco cfg"><button class="par" ${attr}><span>‹ ${esc(nome)}</span></button></div>`, voltaConf = () => volta1('Configurações', 'data-sec="conf"');
T.conf = () => {
  const n = new Set(emAberto().filter(x => x.t === 'V').concat(L.filter(x => x.q || x.k === 'a inserir')).map(x => x.g)).size;
  const it = (sec, nome, v = '') => `<button class="par" data-sec="${sec}"><span>${nome}</span><i>${v} ›</i></button>`;
  return `<div class="bloco cfg">${it('categ', 'Categorias')}${it('cta', 'Contas')}${it('orc', 'Orçamento')}${it('rep', 'Repetições')}${it('ins', 'Pendentes', n || '')}</div>
    <div class="bloco cfg"><label class="par"><span>Esconder o que já se anulou<small>Devoluções e adiantamentos que somam zero</small></span><input type="checkbox" role="switch" id="zerados" ${escondeZ() ? 'checked' : ''}></label></div>
    <div class="bloco cfg"><button class="par" data-copia><span>Baixar os lançamentos em planilha</span></button>${LOCAL ? '' : '<button class="par" id="sair"><span>Sair da conta</span></button>'}</div>`;
};
T.ins = () => {
  const ord = xs => [...xs].sort((p, q) => q.d.localeCompare(p.d)), ab = ord(emAberto()), ad = ab.filter(x => x.t === 'P'), c = ord(L.filter(x => x.q && !ab.includes(x))), a = ord(L.filter(x => x.k === 'a inserir' && !x.q));
  const bl = (t, sub, xs) => xs.length ? `<div class="bloco"><h2>${t}</h2><p class="sub">${sub}</p>${junta(xs).map(ys => linha(ys, 1)).join('')}</div>` : '', s = xs => num(xs.reduce((s, x) => s + x.v, 0));
  return voltaConf() + (bl('Devoluções sem par', 'Copie a compra e lance com o valor negativo.', ab.filter(x => x.t === 'V')) + bl('A conferir', 'Já contam nos totais. O que falta está na nota.', c) + bl('Sem categoria', `Toque para escolher. Soma ${s(a)}.`, a) + bl('Adiantamentos a receber', `Somem quando o valor de volta for lançado. Soma ${s(ad)}.`, ad) || '<p class="vz">Nada pendente.</p>');
};
const ALCA = nome => `<button type="button" class="alca" data-alca aria-label="Mover ${esc(nome)}: arraste ou use as setas"><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 8h14M5 12h14M5 16h14"/></svg></button>`;
const itemCfg = (attr, nome, sub, chave, seta) => `<div class="itc" data-chave="${esc(chave)}"><button class="nmc" ${attr}><span>${esc(nome)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</button>${seta || ''}${ALCA(nome)}</div>`;
const LAPIS = (attr, nome) => `<button type="button" class="alca" ${attr} aria-label="Editar ${esc(nome)}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 20l1-4L16.5 4.500l3 3L8 19z"/></svg></button>`;
const catsDe = t => { const g = grupo(API.cats.filter(c => (t === 'F' ? FORA : [t]).includes(c.t)), c => c.t + '|' + c.k); return [...g].map(([ch, l]) => ({ch, k: l[0].k, l: l.sort(ordCat), at: l.some(c => c.at), o: Math.min(...l.map(posCat))})).sort((a, b) => a.o - b.o || letras(a.k).localeCompare(letras(b.k))); };
T.categ = () => {
  const t = E.ct || 'D', cs = catsDe(t), pai = E.pai && cs.find(c => c.ch === E.pai);
  const oc = (xs, f) => xs.length ? `<div class="bloco"><h2>Ocultas</h2><p class="sub">Não aparecem na escolha. Os lançamentos antigos continuam com elas.</p>${xs.map(f).join('')}</div>` : '';
  if (pai) { const subs = pai.l.filter(c => c.s), f = c => itemCfg(`data-edcat="${esc(c.id)}"`, c.s, '', c.id);
    return volta1('Categorias', 'data-pai=""') + `<div class="bloco"><div class="itc"><button class="nmc" data-edpai="${esc(pai.ch)}"><b>${esc(pai.k)}</b></button>${LAPIS(`data-edpai="${esc(pai.ch)}"`, pai.k)}</div></div>` +
      (subs.length ? `<div class="bloco" data-lista="sub">${subs.filter(c => c.at).map(f).join('')}</div>` : '<p class="vz">Sem subcategorias. Toque em + para criar.</p>') + (pai.at ? oc(subs.filter(c => !c.at), f) : ''); }
  const f = c => itemCfg(`data-pai="${esc(c.ch)}"`, c.k, c.l.filter(x => x.s && (x.at || !c.at)).map(x => x.s).join(', '), c.ch, LAPIS(`data-edpai="${esc(c.ch)}"`, c.k));
  return voltaConf() + `<div class="seg">${[['D', 'Despesa'], ['R', 'Receita'], ['F', 'Fora do total']].map(([k, n]) => `<button data-ct="${k}" aria-pressed="${t === k}">${n}</button>`).join('')}</div><div class="bloco" data-lista="cat">${cs.filter(c => c.at).map(f).join('')}</div>` + oc(cs.filter(c => !c.at), f);
};
T.cta = () => {
  const f = c => itemCfg(`data-edconta="${esc(c.id)}"`, c.c, '', c.id), oc = API.contas.filter(c => !c.at);
  return voltaConf() + GRUPOS.map(g => { const cs = API.contas.filter(c => c.g === g && c.at).sort(ordConta); return cs.length ? `<div class="bloco"><h2>${g}</h2><div data-lista="conta">${cs.map(f).join('')}</div></div>` : ''; }).join('') +
    (oc.length ? `<div class="bloco"><h2>Ocultas</h2><p class="sub">Não aparecem na escolha. Os lançamentos antigos continuam com elas.</p>${oc.map(f).join('')}</div>` : '');
};
const orcHoje = () => { const per = hojeJa().slice(0, 7).replace('-', ''), m = new Map(); for (const o of [...API.orc].filter(o => o.desde <= per).sort((p, q) => p.desde.localeCompare(q.desde))) m.set(o.cat, o.valor); return [...m].filter(x => x[1] > 0); };
T.orc = () => { const a = orcHoje(); return voltaConf() + (a.length ? `<div class="bloco cfg"><p class="sub" style="padding-top:10px">Por mês. Acompanhe em Lançamentos › Total.</p>${a.map(([k, v]) => `<button class="par" data-edorc="${esc(k)}"><span>${esc(k)}</span><i>${num(v)} ›</i></button>`).join('')}<div class="par"><b>Total</b><b>${num(a.reduce((s, x) => s + x[1], 0))}</b></div></div>` : '<p class="vz">Nenhum orçamento. Toque em + para criar.</p>'); };

/* ---------- edição no painel ---------- */
let P = null; // o que está sendo editado: {tipo, ...}
function painelCfg(titulo, campos, extra = '') {
  F = null; aberta = null;
  $('#ficha').innerHTML = `<button class="x" data-fecha aria-label="Fechar">×</button><h1 class="tp">${titulo}</h1><div class="edc">${campos}<p id="errocfg" class="alerta" role="alert" hidden></p><div class="tres"><button type="button" class="prim" data-cfgok>Salvar</button>${extra}</div></div>`;
  painel(); const i = $('#ficha input'); if (!P.id) i?.focus();
}
const campoNome = v => `<label>Nome<input id="cfgnome" maxlength="40" autocomplete="off" value="${esc(v)}" placeholder="pode ter emoji"></label>`, botaoOculta = at => `<button type="button" data-cfgoculta>${at ? 'Ocultar' : 'Mostrar'}</button>`;
function novoCfg() {
  if (E.sec === 'cta') { P = {tipo: 'conta'}; return painelCfg('Nova conta', campoNome('') + campoGrupo('Cartões de crédito')); }
  if (E.sec === 'orc') { P = {tipo: 'orc'}; const ja = new Set(orcHoje().map(x => x[0])); return painelCfg('Novo orçamento', `<label>Categoria<select id="cfgcat">${catsDe('D').filter(c => c.at && !ja.has(c.k)).map(c => `<option>${esc(c.k)}</option>`).join('')}</select></label>${campoOrc('')}`); }
  if (E.pai) { P = {tipo: 'sub', pai: E.pai}; return painelCfg('Nova subcategoria', campoNome('')); }
  P = {tipo: 'pai', t: E.ct || 'D'}; painelCfg('Nova categoria', campoNome('') + (P.t === 'F' ? '<p class="sub nx">Fica fora do total: use para o que sai e volta.</p>' : ''));
}
const campoGrupo = g => `<label>Grupo<select id="cfggrupo">${GRUPOS.map(x => `<option ${x === g ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`, campoOrc = v => `<label>Valor por mês<input id="cfgvalor" inputmode="decimal" autocomplete="off" value="${v}" placeholder="0,00"></label>`;
function erraCfg(t) { const e = $('#errocfg'); if (e) { e.textContent = t; e.hidden = !t; } }
async function gravaCfg(f, msg) {
  if (P.indo) return; P.indo = true; erraCfg(''); const p = P;
  try { await f(); await carregar(); if (P === p) fecha(); recado(msg); } catch (e) { console.error(e); if (P === p) erraCfg('Não consegui gravar. ' + erro(e)); } finally { p.indo = false; }
}
function salvaCfg() {
  const nome = $('#cfgnome')?.value.trim().replace(/\s+/g, ' '), igual = (a, b) => letras(a) === letras(b); if (nome === '') return erraCfg('Escreva o nome.');
  if (P.tipo === 'conta') { const g = $('#cfggrupo').value; if (API.contas.some(c => c.id !== P.id && igual(c.c, nome))) return erraCfg('Já existe com esse nome.');
    const c = API.contas.find(c => c.id === P.id); return gravaCfg(() => c ? API.salvarContas([{...c, c: nome, g, o: g === c.g ? c.o : proxOrdem(API.contas.filter(x => x.g === g))}]) : API.novaConta(nome, g), 'Salvo.'); }
  if (P.tipo === 'orc') { const v = cent($('#cfgvalor').value); if (!(v > 0)) return erraCfg('Preencha o valor.'); const cat = P.id || $('#cfgcat').value; return gravaCfg(() => API.salvarOrc(cat, hojeJa().slice(0, 7) + '-01', v / 100), 'Salvo.'); }
  if (P.tipo === 'pai') { const t = P.id ? P.id[0] : P.t === 'F' ? 'P' : P.t, velho = P.id?.slice(2); if (API.cats.some(c => c.t === t && c.k !== velho && igual(c.k, nome))) return erraCfg('Já existe com esse nome.');
    if (!P.id) return gravaCfg(() => API.novaCat(t, nome, ''), 'Categoria criada.');
    return gravaCfg(async () => { await API.salvarCats(API.cats.filter(c => c.t === t && c.k === velho).map(c => ({...c, k: nome}))); if (t === 'D' && nome !== velho) await API.renomearOrc(velho, nome); if (E.pai === P.id) E.pai = t + '|' + nome; }, 'Salvo.'); }
  const c = API.cats.find(c => c.id === P.id), [t, k] = c ? [c.t, c.k] : [P.pai[0], P.pai.slice(2)]; if (API.cats.some(x => x.id !== P.id && x.t === t && x.k === k && igual(x.s, nome))) return erraCfg('Já existe com esse nome.');
  gravaCfg(() => c ? API.salvarCats([{...c, s: nome}]) : API.novaCat(t, k, nome), 'Salvo.');
}
function ocultaCfg() {
  if (P.tipo === 'conta') { const c = API.contas.find(c => c.id === P.id); return gravaCfg(() => API.salvarContas([{...c, at: !c.at}]), c.at ? 'Conta oculta.' : 'Conta de volta.'); }
  if (P.tipo === 'orc') return gravaCfg(() => API.salvarOrc(P.id, hojeJa().slice(0, 7) + '-01', 0), 'Orçamento tirado.'); // os meses anteriores ficam como estavam
  const cs = P.tipo === 'pai' ? API.cats.filter(c => c.t + '|' + c.k === P.id) : API.cats.filter(c => c.id === P.id), at = cs.some(c => c.at);
  gravaCfg(async () => { await API.salvarCats(cs.map(c => ({...c, at: !at}))); if (P.tipo === 'pai' && at) E.pai = null; }, at ? 'Categoria oculta.' : 'Categoria de volta.');
}

/* ---------- ordem ---------- */
async function gravaOrdem(lista) {
  const ks = [...lista.querySelectorAll('.itc')].map(x => x.dataset.chave), tipo = lista.dataset.lista; let mud = [];
  if (tipo === 'conta') mud = ks.map((id, i) => ({...API.contas.find(c => c.id === id), o: i + 1}));
  else if (tipo === 'sub') { const cs = ks.map(id => API.cats.find(c => c.id === id)), base = Math.min(...API.cats.filter(c => c.t === cs[0].t && c.k === cs[0].k).map(posCat)) * 1000; mud = cs.map((c, i) => ({...c, o: base + i + 1})); }
  else ks.forEach((ch, i) => API.cats.filter(c => c.t + '|' + c.k === ch).sort(ordCat).forEach((c, j) => mud.push({...c, o: (i + 1) * 1000 + j})));
  try { await (tipo === 'conta' ? API.salvarContas(mud) : API.salvarCats(mud)); } catch (e) { console.error(e); recado('Não gravei a ordem. ' + erro(e)); desenha(); }
}
let arrasta = null;
document.addEventListener('pointerdown', ev => { const h = ev.target.closest('[data-alca]'), it = h?.closest('.itc'), lista = it?.closest('[data-lista]'); if (!lista || ev.button) return;
  ev.preventDefault(); h.setPointerCapture(ev.pointerId); arrasta = {it, lista, h}; it.classList.add('indo'); });
document.addEventListener('pointermove', ev => { if (!arrasta) return; const {it, lista} = arrasta;
  if (ev.clientY > innerHeight - 110) scrollBy(0, 12); else if (ev.clientY < 90) scrollBy(0, -12);
  const alvo = [...lista.children].find(x => { if (x === it) return false; const r = x.getBoundingClientRect(); return ev.clientY > r.top && ev.clientY < r.bottom; }); if (!alvo) return;
  const r = alvo.getBoundingClientRect(), desce = !!(it.compareDocumentPosition(alvo) & 4); if (desce ? ev.clientY > r.top + r.height / 2 : ev.clientY < r.top + r.height / 2) { // move os vizinhos, nunca o item segurado: no toque, tirá-lo da página solta o dedo
    if (desce) while (it.previousElementSibling !== alvo) lista.insertBefore(it.nextElementSibling, it); else while (it.nextElementSibling !== alvo) lista.insertBefore(it.previousElementSibling, it.nextSibling); arrasta.mudou = true; } });
const soltou = () => { if (!arrasta) return; const a = arrasta; arrasta = null; a.it.classList.remove('indo'); if (a.mudou) gravaOrdem(a.lista); };
document.addEventListener('pointerup', soltou); document.addEventListener('pointercancel', soltou);

/* ---------- cópia dos dados ---------- */
function planilha() {
  const t = v => { v = String(v ?? ''); if (/^[=+@-]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }, nome = {D: 'Despesa', R: 'Receita', T: 'Transferência', V: 'Fora do total', P: 'Fora do total'};
  return '\ufeff' + [['Data', 'Hora', 'Tipo', 'Valor', 'Total da compra', 'Estabelecimento', 'Conta', 'Conta de destino', 'Categoria', 'Subcategoria', 'Nota', 'Natureza', 'Unidade', 'Dedutível', 'Recibos'].join(',')]
    .concat([...L].sort((a, b) => (a.d + a.h + a.g).localeCompare(b.d + b.h + b.g)).map(x => [x.d, x.h, nome[x.t], val(x).toFixed(2), Math.abs(x.x).toFixed(2), t(x.l), t(x.c), t(x.cd), t(x.k), t(x.s), t(x.n), x.b ? 'Business' : 'Pessoal', t(x.u), x.du ? 'sim' : '', x.f.length || ''].join(','))).join('\r\n');
}
function baixaCopia() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([planilha()], {type: 'text/csv'})); a.download = `gastos-${hojeJa()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); recado('Planilha baixada.'); }

document.addEventListener('click', ev => {
  const b = ev.target.closest('button'), d = b?.dataset; if (!b || b.closest('#login,#recado')) return;
  if ('cfgok' in d) return salvaCfg(); if ('cfgoculta' in d) return ocultaCfg();
  if (d.ct) { Object.assign(E, {ct: d.ct, pai: null}); return desenha(); }
  if ('pai' in d) { E.pai = d.pai || null; return desenha(1); }
  if (d.edpai) { const c = catsDe(FORA.includes(d.edpai[0]) ? 'F' : d.edpai[0]).find(c => c.ch === d.edpai); P = {tipo: 'pai', id: d.edpai}; return painelCfg('Editar categoria', campoNome(c.k), botaoOculta(c.at)); }
  if (d.edcat) { const c = API.cats.find(c => c.id === d.edcat); P = {tipo: 'sub', id: c.id}; return painelCfg('Editar subcategoria', campoNome(c.s), botaoOculta(c.at)); }
  if (d.edconta) { const c = API.contas.find(c => c.id === d.edconta); P = {tipo: 'conta', id: c.id}; return painelCfg('Editar conta', campoNome(c.c) + campoGrupo(c.g), botaoOculta(c.at)); }
  if (d.edorc) { P = {tipo: 'orc', id: d.edorc}; return painelCfg('Orçamento', `<p class="nomeorc">${esc(d.edorc)}</p>` + campoOrc(semSep(Math.round(orcHoje().find(x => x[0] === d.edorc)[1] * 100))), '<button type="button" data-cfgoculta>Tirar</button>'); }
  if ('copia' in d) return baixaCopia();
});
document.addEventListener('change', ev => { if (ev.target.id === 'zerados') lembrar('zerados', ev.target.checked ? 'esconde' : 'mostra'); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && (ev.target.id === 'cfgnome' || ev.target.id === 'cfgvalor')) { ev.preventDefault(); return salvaCfg(); }
  const h = ev.target.closest?.('[data-alca]'), lista = h?.closest('[data-lista]'); if (!lista || !/^Arrow(Up|Down)$/.test(ev.key)) return; ev.preventDefault();
  const it = h.closest('.itc'), v = ev.key === 'ArrowUp' ? it.previousElementSibling : it.nextElementSibling; if (!v) return; lista.insertBefore(it, ev.key === 'ArrowUp' ? v : v.nextSibling); h.focus(); gravaOrdem(lista);
});
