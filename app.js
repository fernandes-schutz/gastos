'use strict';
let L = []; const $ = q => document.querySelector(q);
const MES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const SEM = ['dom','seg','ter','qua','qui','sex','sáb'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => (Math.abs(v) < .005 ? 0 : v).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const curto = v => Math.round(v).toLocaleString('pt-BR');
const hoje = (d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)(new Date());
let ANO = hoje.slice(0, 4);
const lembrar = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const E = {sec: 'lanc', aba: 'diario', m: +hoje.slice(5,7), filtro: lembrar('filtro') || '', busca: '',
           est: 'mes', tipo: 'D', cat: null, sub: null, conta: null};

const ICO = {lanc: 'M4 3h13a2 2 0 0 1 2 2v14H6a2 2 0 0 1-2-2zM8 7h7M8 11h7', est: 'M4 20h17M7 16V9M12 16V4M17 16v-5',
             contas: 'M3 6h18v13H3zM3 10h18M7 15h4', ins: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v6M12 16.5v.5'};
const SECS = [['lanc','Lançamentos'],['est','Estatística'],['contas','Contas'],['ins','Pendentes']];
const ABAS = [['diario','Diário'],['cal','Calendário'],['mes','Mês'],['total','Total']];

/* ---------- seleção e somas ---------- */
const passa = x => !E.filtro || (E.filtro === 'P' ? !x.b : E.filtro === 'B' ? x.b : x.u === E.filtro.slice(2));
const doMes = (m, y = L) => y.filter(x => +x.d.slice(5,7) === m);
const base = () => L.filter(x => x.d.slice(0, 4) === ANO && passa(x)), todos = () => L.filter(passa);
const anos = () => { const a = L.map(x => +x.d.slice(0, 4)).concat(+hoje.slice(0, 4)); return [Math.min(...a), Math.max(...a)]; };
const soma = (a, t) => a.reduce((s, x) => x.t === t ? s + (t === 'R' ? -x.v : x.v) : s, 0);
const ladoCartao = x => x.t === 'T' && x.s === 'pagamento de cartão' && x.v < 0; // a outra ponta já aparece na conta corrente
const grupo = (a, f) => { const o = new Map(); for (const x of a) { const k = f(x); o.has(k) ? o.get(k).push(x) : o.set(k, [x]); } return o; };

/* ---------- peças ---------- */
const junta = a => [...grupo(a, x => x.g === null ? 'i' + x.i : x.g).values()]; // uma lista por compra
const val = x => x.t === 'R' ? -x.v : x.v;
const cor = xs => xs.every(x => x.t === 'R') ? 'ent' : xs.some(x => x.t === 'D') ? 'sai' : 'neu';
const total = xs => (xs.every(x => x.t === 'R') ? -1 : 1) * xs.reduce((s, x) => s + x.v, 0);
const partes = x => x.g === null ? [x] : L.filter(y => y.g === x.g);
function linha(xs, comData) { // xs: partes da compra que passaram no filtro
  const x = xs[0], n = x.g === null ? 1 : partes(x).length, d = comData ? x.d.slice(8) + '/' + x.d.slice(5,7) + ' · ' : '';
  const us = [...new Set(xs.map(y => y.u).filter(Boolean))].join(', '), so = xs.length === 1;
  const tag = [...grupo(xs, y => y.k + (y.s ? ' › ' + y.s : ''))].map(([k, ys]) => [k, ys.reduce((s, y) => s + val(y), 0)]).sort((p, q) => q[1] - p[1]);
  return `<button class="lc" data-i="${x.i}"><span class="a">${so ? esc(x.k) : 'Rateio'}<small>${so ? esc(x.s) || '&nbsp;' : xs.length + ' partes'}</small></span>
    <span><span class="m">${esc(x.l)}${so ? `<em>${esc(x.n)}</em>` : ''}</span><small>${xs.some(y => y.q) ? '<b class="cf">a conferir</b> · ' : ''}${d}${x.h ? x.h + ' · ' : ''}${esc(x.c)}${x.cd ? ' → ' + esc(x.cd) : ''}${us ? ' · ' + esc(us) : ''}${x.f.length ? ' · recibo' : ''}${parcela(x) ? ' · ' + parcela(x) : ''}</small></span>
    <span class="v ${cor(xs)}">${num(total(xs))}${n > xs.length ? `<small>de ${num(Math.abs(x.x))}</small>` : ''}</span>
    ${so ? '' : `<span class="pt">${tag.map(([k, v]) => `<span>${esc(k)} ${num(v)}</span>`).join('')}</span>`}</button>`;
}
function porDia(a) {
  if (!a.length) return '<p class="vz">Nenhum lançamento.</p>';
  return [...grupo(a, x => x.d)].sort((p, q) => q[0].localeCompare(p[0])).map(([d, xs]) => {
    const w = new Date(d + 'T12:00').getDay();
    return `<div class="bloco"><div class="dia"><b>${d.slice(8)}</b><i class="${w === 0 ? 'dom' : w === 6 ? 'sab' : ''}">${SEM[w]}</i><small class="neu">${d.slice(5,7)}.${d.slice(0,4)}</small>
      <span class="e ent">${num(soma(xs,'R'))}</span><span class="s sai">${num(soma(xs,'D'))}</span></div>${junta(xs).sort((p, q) => q[0].h.localeCompare(p[0].h)).map(ys => linha(ys)).join('')}</div>`;
  }).join('');
}
function barras(a, t, agrupa, cls, chave) {
  const tot = soma(a, t);
  const g = grupo(a.filter(x => x.t === t), agrupa); if (t === 'R' && !cls) [...new Set(API.cats.filter(c => c.t === 'R' && c.at).map(c => c.k))].forEach(k => g.has(k) || g.set(k, []));
  const it = [...g].map(([k, xs]) => [k, soma(xs, t)]).sort((p, q) => q[1] - p[1]);
  const mx = cls ? tot || .01 : Math.max(...it.map(x => x[1]), .01); // subcategoria: fração da categoria
  return it.map(([k, v]) => `<button class="cat ${cls} ${chave(k) ? 'at' : ''}" data-${cls ? 'sub' : 'cat'}="${esc(k)}"><span class="nm">${esc(k) || '(sem subcategoria)'}</span>
    <span class="br"><i style="width:${Math.max(0, v / mx * 100)}%"></i></span><span class="v">${num(v)}</span><span class="p">${tot ? Math.round(v / tot * 100) : 0}%</span></button>`
    + (chave(k) && !cls ? barras(a.filter(x => x.k === k), t, x => x.s, 'f', s => s === E.sub) : '')).join('');
}
function escala(mx) { const p = 10 ** Math.floor(Math.log10(mx || 1)); const s = [1,2,2.5,5,10].map(k => k * p).find(s => mx / s <= 4) || p * 10; return [s, Math.max(1, Math.ceil(mx / s))]; }
function colunas(series, rotulo) { // series: [{nome, cor, v:[12]}]
  const W = innerWidth < 640 ? 400 : 760, H = 210, x0 = W < 500 ? 42 : 52, y0 = 176, h = 156, bw = (W - x0 - 8) / 12;
  const [st, n] = escala(Math.max(...series.flatMap(s => s.v), 1)), top = st * n;
  let s = `<svg class="gr" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(rotulo)}">`;
  for (let i = 0; i <= n; i++) { const y = y0 - h * i / n; s += `<path d="M${x0} ${y}H${W-8}" stroke="var(--linha)"/><text x="${x0-6}" y="${y+4}" text-anchor="end">${curto(st*i)}</text>`; }
  const w = Math.min(22, (bw - (W < 500 ? 8 : 14)) / series.length);
  for (let m = 0; m < 12; m++) {
    const cx = x0 + bw * m + bw / 2;
    series.forEach((q, j) => { const v = Math.max(0, q.v[m]), bh = h * v / top; if (bh < .5) return;
      const x = cx - (w * series.length + 2 * (series.length - 1)) / 2 + j * (w + 2), r = Math.min(4, bh);
      s += `<path d="M${x} ${y0}v${-(bh-r)}q0 ${-r} ${r} ${-r}h${w-2*r}q${r} 0 ${r} ${r}v${bh-r}z" fill="${q.cor}"/>`; });
    const dica = `${MES[m]} ${ANO}\n` + series.map(q => `${q.nome}: ${num(q.v[m])}`).join('\n');
    s += `<text x="${cx}" y="${y0+17}" text-anchor="middle" ${m + 1 === E.m ? 'class="vl" font-weight="600"' : ''}>${MES[m]}</text>
      <rect x="${cx-bw/2}" y="${y0-h}" width="${bw}" height="${h+24}" fill="transparent" data-dica="${esc(dica)}" data-mes="${m+1}" style="cursor:pointer"/>`;
  }
  return s + '</svg>';
}

/* ---------- telas ---------- */
const T = {
  diario: () => porDia(doMes(E.m, base()).filter(x => !ladoCartao(x))),
  cal() {
    const a = grupo(doMes(E.m, base()), x => +x.d.slice(8)), ini = new Date(+ANO, E.m-1, 1).getDay(), n = new Date(+ANO, E.m, 0).getDate();
    let s = '<div class="cal">' + SEM.map(x => `<div class="cab">${x}</div>`).join('') + '<div></div>'.repeat(ini);
    for (let d = 1; d <= n; d++) { const xs = a.get(d) || [], r = soma(xs,'R'), g = soma(xs,'D'), iso = `${ANO}-${String(E.m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      s += `<button data-dia="${iso}" class="${iso === hoje ? 'hoje' : ''}"><b>${d}</b>${r ? `<span class="ent">${curto(r)}</span>` : ''}${g ? `<span class="sai">${curto(g)}</span>` : ''}</button>`; }
    return s + '</div>' + (E.dia ? porDia(base().filter(x => x.d === E.dia && !ladoCartao(x))) : '<p class="sub" style="padding-top:12px">Toque num dia para ver os lançamentos.</p>');
  },
  mes() {
    const b = base(), r = [], g = []; for (let m = 1; m <= 12; m++) { const a = doMes(m, b); r.push(soma(a,'R')); g.push(soma(a,'D')); }
    return `<div class="bloco"><h2>Receita e despesa por mês</h2><div class="leg"><span><i style="background:var(--ent)"></i>Receita</span><span><i style="background:var(--sai)"></i>Despesa</span></div>
      ${colunas([{nome:'Receita',cor:'var(--ent)',v:r},{nome:'Despesa',cor:'var(--sai)',v:g}], 'Receita e despesa por mês')}</div>
      <div class="bloco"><div class="mes neu"><span>Mês</span><span>Receita</span><span>Despesa</span><span>Total</span></div>` +
      MES.map((n, i) => (r[i] || g[i]) ? `<button class="mes" data-mes="${i+1}"><span>${n}</span><span class="ent">${num(r[i])}</span><span class="sai">${num(g[i])}</span><span>${num(r[i]-g[i])}</span></button>` : '').reverse().join('') +
      `<div class="mes"><b>Ano</b><b class="ent">${num(soma(b,'R'))}</b><b class="sai">${num(soma(b,'D'))}</b><b>${num(soma(b,'R')-soma(b,'D'))}</b></div></div>`;
  },
  total() {
    const mAnt = E.m > 1 ? `${ANO}-${String(E.m-1).padStart(2,'0')}` : `${ANO-1}-12`, a = doMes(E.m, base()), ant = todos().filter(x => x.d.slice(0,7) === mAnt), g = soma(a,'D'), ga = soma(ant,'D');
    const per = ANO + String(E.m).padStart(2,'0'), orc = new Map();
    for (const o of API.orc.filter(o => o.desde <= per).sort((p, q) => p.desde.localeCompare(q.desde))) orc.set(o.cat, o.valor);
    const it = [...orc].map(([k, v]) => [k, v, soma(a.filter(x => x.k === k), 'D')]);
    if (it.length > 1) it.unshift(['Total', it.reduce((s, x) => s + x[1], 0), it.reduce((s, x) => s + x[2], 0)]);
    const n = new Date(+ANO, E.m, 0).getDate(), pos = hoje.slice(0,7) === `${ANO}-${per.slice(4)}` ? +hoje.slice(8) / n * 100 : null;
    return `<div class="bloco"><h2>Orçamento</h2>${pos ? '' : '<p class="sub">Gasto de cada categoria no mês.</p>'}` + it.map(([k, o, v], n) => `<div class="orc${pos && !n ? ' com' : ''}"><span>${esc(k)}</span>
        <span class="tr"><i class="${v > o ? 'est' : ''}" style="width:${Math.min(100, Math.max(0, v / o * 100))}%"></i>${pos ? `<u style="left:${pos}%"></u>${n ? '' : `<b class="hj" style="left:clamp(20px,${pos}%,calc(100% - 20px))">hoje</b>`}` : ''}</span>
        <b>${num(o)}</b><span class="pe" style="grid-column:auto"><span>${num(v)} (${Math.round(v/o*100)}%)</span><span>${v > o ? 'estourou ' + num(v-o) : 'resta ' + num(o-v)}</span></span></div>`).join('') + `</div>
      <div class="bloco"><h2>Resumo do mês</h2>
        ${ga ? `<div class="par"><span>Despesa em relação a ${MES[(E.m+10)%12]}</span><span>${Math.round(g/ga*100)}%</span></div>` : ''}
        ${[...grupo(a.filter(x => x.t === 'D'), x => x.c)].map(([c, xs]) => [c, soma(xs,'D')]).sort((p, q) => q[1]-p[1]).map(([c, v]) => `<div class="par"><span>${esc(c)}</span><span>${num(v)}</span></div>`).join('')}</div>
      <div class="bloco"><h2>Fora do total</h2>
        <div class="par"><span>Devolvido (compras menos estornos)</span><span>${num(soma(a,'V'))}</span></div>
        <div class="par"><span>Repasses (saídas menos entradas)</span><span>${num(soma(a,'P'))}</span></div></div>`;
  },
  est() {
    const b = base(), a = E.est === 'ano' ? b : doMes(E.m, b), nome = E.tipo === 'D' ? 'Despesa' : 'Receita';
    const alvo = b.filter(x => x.t === E.tipo && (!E.cat || x.k === E.cat) && (E.sub === null || x.s === E.sub));
    const tit = E.cat ? E.cat + (E.sub !== null ? ' / ' + (E.sub || 'sem subcategoria') : '') : nome;
    const v = MES.map((_, i) => soma(doMes(i+1, alvo), E.tipo));
    return `<div class="seg">${[['mes','Mês'],['ano','Ano']].map(([k, n]) => `<button data-est="${k}" aria-pressed="${E.est === k}">${n}</button>`).join('')}</div>
      <div class="seg">${[['D','Despesa'],['R','Receita']].map(([k, n]) => `<button data-tipo="${k}" aria-pressed="${E.tipo === k}">${n}</button>`).join('')}</div>
      <div class="bloco"><h2>${nome} por categoria</h2><p class="sub">Total ${num(soma(a, E.tipo))}. Toque na categoria para abrir.</p>${barras(a, E.tipo, x => x.k, '', k => k === E.cat) || '<p class="vz">Nada neste período.</p>'}</div>
      <div class="bloco"><h2>${esc(tit)} por mês</h2>${colunas([{nome: tit, cor: 'var(--ent)', v}], tit + ' por mês')}</div>` +
      (E.cat ? porDia(alvo.filter(x => E.est === 'ano' || +x.d.slice(5,7) === E.m)) : '');
  },
  contas() {
    const a = doMes(E.m, base()), por = grupo(a, x => x.c), col = 'style="grid-template-columns:1fr repeat(2,minmax(82px,120px))"';
    const vs = xs => `<span class="ent">${num(soma(xs,'R'))}</span><span class="sai">${num(soma(xs,'D'))}</span>`;
    if (E.conta) return `<div class="bloco"><button class="par" data-conta="" style="width:100%"><span>‹ Todas as contas</span><b>${esc(E.conta)}</b></button></div>` + porDia(a.filter(x => x.c === E.conta || x.cd === E.conta));
    return `<p class="sub" style="padding-top:12px">Receita e despesa do mês. Saldos ainda não entram nesta versão.</p>` + GRUPOS.map(g => {
      const cs = API.contas.filter(x => x.g === g && (x.at || por.has(x.c))).map(x => x.c);
      return `<div class="bloco"><div class="mes gc" ${col}><b>${g}</b>${vs(cs.flatMap(c => por.get(c) || []))}</div>` + cs.map(c =>
        `<button class="mes" ${col.replace('style', por.has(c) ? 'style' : 'data-vazia style')} data-conta="${esc(c)}"><span>${esc(c)}</span>${vs(por.get(c) || [])}</button>`).join('') + '</div>'; }).join('');
  },
  ins() { const ord = f => todos().filter(f).sort((p, q) => q.d.localeCompare(p.d)), a = ord(x => x.k === 'a inserir'), c = ord(x => x.q);
    return `<div class="bloco"><h2>${c.length} lançamentos a conferir</h2><p class="sub">Já têm categoria e contam nos totais. O que falta está na nota.</p>${c.map(x => linha([x], 1)).join('')}</div>
      <div class="bloco"><h2>${a.length} lançamentos a inserir</h2><p class="sub">Toque em Editar para escolher a categoria. Soma ${num(a.reduce((s, x) => s + x.v, 0))}, já descontados os estornos.</p>${junta(a).map(xs => linha(xs, 1)).join('')}</div>`; },
  busca() { const q = E.busca.toLowerCase(), a = todos().filter(x => !ladoCartao(x) && `${x.l} ${x.n} ${x.k} ${x.s} ${x.c} ${x.u} ${num(Math.abs(x.v))} ${Math.abs(x.v).toFixed(2)} ${num(Math.abs(x.x))}`.toLowerCase().includes(q)).sort((p, r) => r.d.localeCompare(p.d)), cs = junta(a), vis = cs.slice(0, 400);
    return `<div class="bloco"><h2>${cs.length} resultado${cs.length === 1 ? '' : 's'}</h2><p class="sub">Despesa ${num(soma(a,'D'))} · Receita ${num(soma(a,'R'))}${cs.length > 400 ? '. Mostrando os 400 mais recentes.' : ''}</p></div>` + (cs.length ? porDia(vis.flat()) : ''); }
};

function desenha(topo) {
  const conf = !E.busca && (E.sec === 'conf' || E.sec === 'rep'), anual = E.busca || E.sec === 'ins' || conf || (E.sec === 'est' && E.est === 'ano') || (E.sec === 'lanc' && E.aba === 'mes');
  const geral = E.busca || E.sec === 'ins' || conf, [a0, a1] = anos();
  $('#periodo').textContent = geral ? (conf ? (E.sec === 'rep' ? 'Repetições' : 'Configurações') : 'Tudo') : anual ? ANO : `${MES[E.m-1]} ${ANO}`;
  $('#ant').disabled = geral || (+ANO <= a0 && (anual || E.m === 1)); $('#prox').disabled = geral || (+ANO >= a1 && (anual || E.m === 12));
  $('#ant').style.opacity = $('#ant').disabled ? .25 : 1; $('#prox').style.opacity = $('#prox').disabled ? .25 : 1;
  $('#nav').innerHTML = SECS.map(([k, n]) => `<button data-sec="${k}" ${E.sec === k ? 'aria-current="page"' : ''}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICO[k]}"/></svg>${n}</button>`).join('');
  $('#abas').innerHTML = E.sec === 'lanc' && !E.busca ? ABAS.map(([k, n]) => `<button role="tab" data-aba="${k}" aria-selected="${E.aba === k}">${n}</button>`).join('') : '';
  const a = anual ? base() : doMes(E.m, base()), r = soma(a,'R'), g = soma(a,'D');
  $('#resumo').hidden = !!E.busca || E.sec === 'ins' || conf; $('#ant').hidden = $('#prox').hidden = $('#filtro').hidden = $('#busca').hidden = $('#conf').hidden = conf; $('#novo').hidden = E.sec === 'conf' && conf;
  $('#resumo').innerHTML = `<div><span>Receita</span><b class="ent">${num(r)}</b></div><div><span>Despesa</span><b class="sai">${num(g)}</b></div><div><span>Total</span><b>${num(r-g)}</b></div>`;
  $('#tela').innerHTML = T[E.busca ? 'busca' : E.sec === 'lanc' ? E.aba : E.sec]();
  if (topo) scrollTo(0, 0);
}
let voltar, aberta = null;
function abre(i) { // i: posição em L, ou as linhas de uma repetição
  const ps = Array.isArray(i) ? i : partes(L[i]), x = ps[0], so = ps.length === 1, dt = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const nome = {D:'Despesa',R:'Receita',T:'Transferência',P:'Repasse',V:'Devolvido'}, ts = [...new Set(ps.map(y => y.t))];
  const cat = y => esc(y.k) + (y.s ? ' › ' + esc(y.s) : ''), nat = y => y.b ? 'Business · ' + esc(y.u) : 'Pessoal' + (y.du ? ' · dedutível' : '');
  const neu = '<span class="neu">—</span>', desp = ts.includes('D');
  // ordem da entrada manual; o rateio só repete o bloco Categoria + Nota + Natureza
  const par = y => `<dl class="ct">${dt('Categoria', `<span>${cat(y)}</span>${so ? '' : `<span>${num(val(y))}</span>`}`)}${dt('Nota', esc(y.n) || neu)}${dt('Natureza', y.t === 'T' ? neu : nat(y))}</dl>`;
  F = null; aberta = ps;
  $('#ficha').innerHTML = `<button class="x" data-fecha aria-label="Fechar">×</button><h1 class="tp t${desp ? 'D' : ts[0]}">${desp ? 'Despesa' : nome[ts[0]]}</h1>
    <dl>${dt('Valor', `${seloRep(x)}<b class="gd">$ ${num(total(ps))}</b>`)}${dt('Estabelecimento', `<h2>${esc(x.l)}</h2>`)}${dt('Conta', esc(x.c) + (x.cd ? ' → ' + esc(x.cd) : ''))}${dt('Dia e hora', `${x.d.slice(8)}/${x.d.slice(5,7)}/${x.d.slice(0,4)} (${SEM[new Date(x.d + 'T12:00').getDay()]})${x.h ? ' ' + x.h : ''}`)}${so ? '' : dt('Rateio', ps.length + ' partes')}</dl>
    ${ps.map(par).join('')}
    <div class="tres"><button class="prim" data-editar>Editar</button><button data-copiar>Copiar</button><button class="sai" data-apagar>Apagar</button></div><div id="rec">${x.f.length ? '<p class="neu">Abrindo recibo…</p>' : ''}</div>`;
  if ($('#ficha').hidden) voltar = i;
  painel(); $('#ficha').scrollTop = 0; $('#ficha .x').focus();
  API.urls(x.f).then(us => { if (aberta === ps && $('#rec')) $('#rec').innerHTML = us.map((u, n) => /\.pdf$/i.test(x.f[n].p) ? `<a class="pdf" href="${esc(u)}" target="_blank" rel="noopener">Abrir recibo (PDF)</a>` : `<img alt="Recibo" src="${esc(u)}">`).join(''); })
    .catch(e => { if (aberta === ps && $('#rec')) $('#rec').innerHTML = `<p class="alerta">Não consegui abrir o recibo. ${esc(erro(e))}</p>`; });
}
/* painel lateral (ficha ou formulário); o botão Voltar do celular fecha o painel em vez de sair do app */
function painel() { $('#recado').hidden = true; $('#ficha').hidden = $('#fundo').hidden = false; document.body.classList.add('trava'); if (!history.state?.painel) history.pushState({painel: 1}, ''); }
function some() { $('#ficha').hidden = $('#fundo').hidden = true; $('#ficha').innerHTML = ''; F = aberta = null; document.body.classList.remove('trava'); $(`#tela [data-i="${voltar}"]`)?.focus({preventScroll: true}); }
const largar = () => !F?.gravando && (!F?.mexeu || confirm('Sair sem salvar?'));
function fecha() { if ($('#ficha').hidden) return; some(); if (history.state?.painel) { pulando = true; history.back(); } }
let pulando = false;
addEventListener('popstate', () => { if (pulando) { pulando = false; return; } if ($('#ficha').hidden) return; if (fechaFolha()) return history.pushState({painel: 1}, ''); if (largar()) some(); else history.pushState({painel: 1}, ''); });

const erro = e => !navigator.onLine || /fetch|network/i.test(e?.message) ? 'Sem internet.' : /jwt|session|refresh/i.test(e?.message) ? 'A sessão expirou: entre de novo.' : e?.message || String(e);
function troca(id, novas) { L = L.filter(x => x.g !== id).concat(novas); indexa(); }
function indexa() { L.forEach((x, i) => { x.i = i; }); }
let rel;
function recado(t, acao, f) { const r = $('#recado'); r.innerHTML = `<span>${esc(t)}</span>${acao ? `<button>${esc(acao)}</button>` : ''}`; r.hidden = false; if (acao) r.querySelector('button').onclick = () => { r.hidden = true; f(); }; clearTimeout(rel); rel = setTimeout(() => { r.hidden = true; }, acao ? 8000 : 2500); }

document.addEventListener('click', ev => {
  const b = ev.target.closest('button,[data-mes],#fundo'); if (!b) return; const d = b.dataset;
  if (b.closest('#login,#recado')) return;
  if (b.id === 'fundo' || 'fecha' in d) { if (largar()) fecha(); return; }
  if (b.id === 'novo') return E.sec === 'rep' ? editaRep() : novoLanc();
  if (b.id === 'conf') { Object.assign(E, {sec: 'conf', busca: ''}); $('#busca').value = ''; return desenha(1); }
  if (b.id === 'sair') { if (confirm('Sair da conta neste aparelho?')) API.sair().finally(() => location.reload()); return; }
  const rep = aberta && API.reps.find(r => r.id === aberta[0].g); // card aberto pela lista de repetições
  if (rep && 'editar' in d) return editaRep(rep);
  if (rep && 'copiar' in d) return editaRep(rep, true);
  if (rep && 'apagar' in d) return apagaRep(rep);
  if (aberta && 'editar' in d) return deLanc(aberta);
  if (aberta && 'copiar' in d) return deLanc(aberta, true);
  if (aberta && 'apagar' in d) return apagarLanc(aberta);
  if (b.closest('#ficha')) return;
  if (d.i) return abre(+d.i);
  if (b.id === 'ant' || b.id === 'prox') {
    const s = b.id === 'ant' ? -1 : 1, anual = (E.sec === 'est' && E.est === 'ano') || (E.sec === 'lanc' && E.aba === 'mes');
    if (anual) ANO = String(+ANO + s); else { E.m += s; if (E.m < 1 || E.m > 12) { ANO = String(+ANO + s); E.m = s < 0 ? 12 : 1; } }
    E.dia = null; return desenha(1); }
  if (d.sec) { Object.assign(E, {sec: d.sec, busca: '', conta: null, cat: null, sub: null}); $('#busca').value = ''; return desenha(1); }
  if (d.aba) { E.aba = d.aba; E.dia = null; return desenha(1); }
  if (d.mes) { E.m = +d.mes; if (E.sec === 'lanc') { E.aba = 'diario'; return desenha(1); } E.est = 'mes'; return desenha(); }
  if (d.dia) { E.dia = d.dia; return desenha(); }
  if (d.est) { E.est = d.est; return desenha(); }
  if (d.tipo) { Object.assign(E, {tipo: d.tipo, cat: null, sub: null}); return desenha(); }
  if ('sub' in d) { E.sub = E.sub === d.sub ? null : d.sub; return desenha(); }
  if (d.cat) { E.cat = E.cat === d.cat ? null : d.cat; E.sub = null; return desenha(); }
  if ('conta' in d) { E.conta = d.conta || null; return desenha(1); }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#ficha').hidden && !fechaFolha() && largar()) fecha(); });
document.addEventListener('pointermove', ev => { const t = ev.target.closest?.('[data-dica]'), k = $('#dica'); k.hidden = !t; if (!t) return;
  k.textContent = t.dataset.dica; k.style.left = Math.min(ev.clientX + 12, innerWidth - k.offsetWidth - 8) + 'px'; k.style.top = Math.max(8, ev.clientY - k.offsetHeight - 10) + 'px'; });
$('#busca').addEventListener('input', ev => { E.busca = ev.target.value.trim(); desenha(); });
function filtros() {
  $('#filtro').innerHTML = [['','Tudo'],['P','Pessoal'],['B','Business']].concat(API.unis.filter(u => u.at).map(u => ['U:' + u.u, '· ' + u.u])).map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
  $('#filtro').value = E.filtro; if ($('#filtro').selectedIndex < 0) $('#filtro').value = E.filtro = '';
}
$('#filtro').addEventListener('change', ev => { E.filtro = ev.target.value; lembrar('filtro', E.filtro); desenha(); });

/* ---------- entrada ---------- */
let lido = 0;
async function carregar() { L = await API.ler(); lido = Date.now(); indexa(); filtros(); desenha(); repeticoesDoDia(); }
async function entrou() {
  $('#login').hidden = true; document.body.classList.remove('fora'); $('#tela').innerHTML = '<p class="vz">Carregando…</p>';
  try { await carregar(); } catch (e) { console.error(e); $('#tela').innerHTML = `<p class="vz">Não consegui carregar. ${esc(erro(e))}</p><p class="vz"><button class="prim" id="denovo">Tentar de novo</button></p>`; $('#denovo').onclick = entrou; }
}
const verSenha = sim => { $('#login').elements.senha.type = sim ? 'text' : 'password'; $('#ver').textContent = sim ? 'Ocultar' : 'Mostrar'; $('#ver').setAttribute('aria-pressed', sim); };
$('#ver').addEventListener('click', () => verSenha($('#login').elements.senha.type === 'password'));
$('#login').addEventListener('submit', async ev => {
  ev.preventDefault(); const f = ev.target, b = f.querySelector('.prim'), a = $('#errologin'), via = f.elements.senha.type === 'text'; verSenha(false); a.hidden = true; b.disabled = true;
  try { await API.entrar(f.elements.email.value.trim(), f.elements.senha.value); f.reset(); await entrou(); }
  catch (e) { a.textContent = /invalid login/i.test(e.message) ? 'E-mail ou senha incorretos.' : erro(e); a.hidden = false; verSenha(via); }
  b.disabled = false;
});
document.addEventListener('visibilitychange', () => { // voltou ao app depois de um tempo: busca o que mudou em outro aparelho
  if (!LOCAL && !document.hidden && lido && Date.now() - lido > 300000 && $('#ficha').hidden) carregar().catch(console.error); });
document.addEventListener('DOMContentLoaded', async () => {
  $('#local').hidden = !LOCAL; 
  if (!LOCAL && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
  try { if (await API.iniciar()) await entrou(); else { $('#login').hidden = false; } } catch (e) { console.error(e); $('#login').hidden = false; $('#errologin').textContent = erro(e); $('#errologin').hidden = false; }
});
