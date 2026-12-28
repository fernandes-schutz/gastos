'use strict';
/* Novo lançamento, edição e cópia. Ordem dos campos: Valor, Estabelecimento, Conta, Dia e hora, rateio, Categoria + Nota + Natureza. */
let F = null; // {id, novo, tipo, partes, novas: [blob], tirar: [anexo], mexeu}
const cent = s => { // "1.234,56", "1,234.56", "12.5" ou "-7,45" -> centavos
  s = String(s).replace(/[^\d.,-]/g, ''); const neg = s.startsWith('-'); s = s.replace(/-/g, '');
  const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(',')), dec = i >= 0 && s.length - i - 1 <= 2;
  const n = Math.round(parseFloat((dec ? s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1) : s.replace(/[.,]/g, '')) || 'NaN') * 100);
  return neg ? -n : n;
};
const reais = c => num(c / 100), semSep = c => (c / 100).toFixed(2).replace('.', ',');
const agora = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
const MISTAS = /walmart|target|t\.?j\.? ?maxx|dollar ?tree|marshalls|ross|amazon|temu|costco|sam'?s club|five below/i;

const nomeCat = c => c.k + (c.s ? ' › ' + c.s : '');
const rotCat = id => { const c = API.cats.find(x => x.id === id); return c ? nomeCat(c) : 'a inserir'; };
const rotConta = id => API.contas.find(c => c.id === id)?.c || 'Escolha';
const campoConta = (n, rot) => `<div class="ccat"><span class="rot">${rot}</span><input type="hidden" name="${n}" value="${esc(F[n])}"><button type="button" class="campo" data-abreconta="${n}" aria-label="${rot}: ${esc(rotConta(F[n]))}">${esc(rotConta(F[n]))}</button></div>`;

// no celular o campo abre a calculadora do app (inputmode none segura o teclado do aparelho); no computador, digita-se ou clica-se no ícone
const campoValor = (n, v, c = '') => `<div class="val"><label>Valor<input name="${n}" class="${c}" inputmode="${toque() ? 'none' : 'decimal'}" autocomplete="off" value="${esc(v)}" placeholder="0,00"></label><button type="button" data-calc aria-label="Calculadora"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><path d="M8 7h8M8.2 12h.01M12 12h.01M15.8 12h.01M8.2 16.5h.01M12 16.5h.01M15.8 16.5h.01"/></svg></button></div>`;
function bloco(p, i) {
  const varias = F.rateio;
  return `<fieldset class="pt2" data-p="${i}">${varias ? `<legend>Parte ${i + 1}</legend>${F.partes.length > 1 ? `<button type="button" class="tira" data-tirap="${i}" aria-label="Tirar parte ${i + 1}">×</button>` : ''}
      ${campoValor('v', p.v)}` : ''}
    <div class="ccat"><span class="rot">Categoria</span><input type="hidden" name="k" value="${esc(p.k)}"><button type="button" class="campo" data-abrecat="${i}">${esc(rotCat(p.k))}</button></div>
    <label>Nota<input name="n" autocomplete="off" value="${esc(p.n)}" placeholder="opcional"></label>
    <label>Natureza<select name="u"><option value="">Pessoal</option>${API.unis.filter(u => u.at || u.id === p.u).map(u => `<option value="${esc(u.id)}" ${u.id === p.u ? 'selected' : ''}>Business · ${esc(u.u)}</option>`).join('')}</select></label>
    ${F.tipo === 'D' && !p.u ? `<label class="cx"><input type="checkbox" name="du" ${p.du ? 'checked' : ''}>Dedutível</label>` : ''}
    ${p.tinhaQ ? `<label class="cx"><input type="checkbox" name="q" ${p.q ? 'checked' : ''}>Ainda a conferir</label>` : ''}</fieldset>`;
}
function pintaForm() {
  paraFala();
  const T = F.tipo === 'T';
  $('#ficha').innerHTML = `<form id="form" novalidate autocomplete="off"><button type="button" class="x" data-fecha aria-label="Fechar">×</button><h1 class="tp">${(F.modoRep ? !F.modoRep.unidade : F.novo) ? 'Novo lançamento' : 'Editar lançamento'}</h1>${recadoLeitura()}
    <div class="tres tipo">${[['D','Despesa'],['R','Receita'],['T','Transferência']].map(([k, n]) => `<button type="button" data-ftipo="${k}" aria-pressed="${F.tipo === k}">${n}</button>`).join('')}</div>
    ${campoValor('valor', F.valor, 'gd')}
    ${F.tipo === 'D' ? '<p id="neg" class="sub nx" hidden>Estorno. Use o dia e a categoria da compra original.</p>' : ''}
    <div class="cl"><label>${F.tipo === 'R' ? 'Origem' : 'Estabelecimento'}<input name="loja" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="sug" value="${esc(F.loja)}" ${T ? 'placeholder="opcional"' : ''}></label><div id="sug" role="listbox" hidden></div></div>
    ${campoConta('conta', T ? 'Sai de' : 'Conta')}
    ${T ? `${campoConta('destino', 'Entra em')}` : ''}
    <div class="dq"><label>Dia e hora<input name="quando" type="datetime-local" value="${esc(F.quando)}"></label>${botaoRep()}</div>
    ${T ? `<label>Nota<input name="notaT" value="${esc(F.partes[0].n)}" placeholder="opcional"></label>` : `<label class="cx"><input type="checkbox" name="rateio" ${F.rateio ? 'checked' : ''}>${F.tipo === 'D' ? 'Despesa com rateio?' : 'Com rateio?'}</label>
    <div id="partes">${F.partes.map(bloco).join('')}</div>${F.rateio ? `<button type="button" class="mais" data-maisp>+ outra categoria</button><p id="falta" class="sub nx"></p>` : ''}`}
    <div class="fotos">${F.anexos.map((a, i) => `<span>${/\.pdf$/i.test(a.p) ? 'PDF' : 'Foto'} ${i + 1}<button type="button" data-tiraa="${i}" aria-label="Tirar recibo ${i + 1}">×</button></span>`).join('')}${F.novas.map((b, i) => `<span>${b.type === 'application/pdf' ? 'PDF novo' : `<img alt="Recibo novo" src="${b.u ??= URL.createObjectURL(b)}">`}<button type="button" data-tiran="${i}" aria-label="Tirar recibo novo">×</button></span>`).join('')}</div>
    ${F.modoRep ? '' : `<p class="rot">Recibo</p><div class="tres rec"><label class="cam">Câmera<input type="file" name="foto" accept="image/*" capture="environment" hidden></label><label>Galeria<input type="file" name="foto" accept="image/*" multiple hidden></label><label>PDF<input type="file" name="foto" accept="application/pdf" multiple hidden></label></div>${campoLer()}`}
    <p id="aviso" role="alert" hidden></p>
    <div class="pe2"><button type="submit" class="prim">Salvar</button></div></form><div id="folha" hidden></div>`;
  C = G = null; $('#ficha').classList.remove('comfolha');
  falta();
}
const lojas = () => { const m = new Map(); for (const x of L) if (x.l && (x.t === 'T') === (F.tipo === 'T') && (x.t === 'R') === (F.tipo === 'R')) m.set(x.l, (m.get(x.l) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]); };

function guarda() { // campos -> F
  const f = $('#form'); if (!f) return; const g = n => f.elements[n];
  F.valor = g('valor').value; F.loja = g('loja').value; F.conta = g('conta').value; F.quando = g('quando').value;
  if (g('obs')) F.obs = g('obs').value;
  if (g('destino')) F.destino = g('destino').value; if (g('notaT')) F.partes[0].n = g('notaT').value;
  f.querySelectorAll('[data-p]').forEach(d => { const p = F.partes[+d.dataset.p], e = n => d.querySelector(`[name=${n}]`);
    if (e('v')) p.v = e('v').value; p.k = e('k').value; p.n = e('n').value; p.u = e('u').value; p.du = !!e('du')?.checked; if (e('q')) p.q = e('q').checked; });
}
function restante() { const t = cent(F.valor), s = F.partes.reduce((a, p) => a + (cent(p.v) || 0), 0); return (t || 0) - s; }
function textoFalta() { const v = cent(F.valor) || 0, r = restante(), r2 = v < 0 ? -r : r; return !r ? '' : r2 > 0 ? `faltam $${reais(r2)} para as partes fecharem ${v < 0 ? '-' : ''}$${reais(Math.abs(v))}.` : `as partes passam $${reais(-r2)} de ${v < 0 ? '-' : ''}$${reais(Math.abs(v))}.`; }
function falta() {
  const n = $('#neg'); if (n) n.hidden = !(cent(F.valor) < 0);
  const e = $('#falta'); if (!e) return; const t = textoFalta(); e.textContent = t ? t[0].toUpperCase() + t.slice(1) : 'Fecha com o valor.'; e.className = 'sub nx' + (t ? ' alerta' : '');
}
function aviso(t, campo) { const a = $('#aviso'); a.textContent = t; a.hidden = !t; if (campo) ($(`#form [data-abreconta="${campo}"]`) || $('#form').elements[campo])?.focus(); if (t) a.scrollIntoView({block: 'nearest'}); }

/* lista própria de estabelecimentos: a do navegador não abre em todo aparelho */
const liso = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function mostraLojas() {
  const c = $('#form').elements.loja, s = $('#sug'), q = liso(c.value.trim()), ls = lojas().filter(l => liso(l).includes(q)).sort((a, b) => liso(b).startsWith(q) - liso(a).startsWith(q)).slice(0, 30);
  s.innerHTML = ls.map(l => `<button type="button" role="option" tabindex="-1" data-loja="${esc(l)}">${esc(l)}</button>`).join('');
  s.hidden = !ls.length || (ls.length === 1 && ls[0] === c.value); s.scrollTop = 0; c.setAttribute('aria-expanded', !s.hidden);
}
function escondeLojas() { const s = $('#sug'); if (s) { s.hidden = true; $('#form').elements.loja.setAttribute('aria-expanded', false); } }
function sugere() { // categoria do último lançamento da loja, só se ainda não foi escolhida; a conta fica sempre em branco
  if (!F.novo || F.tipo === 'T') return; const q = F.loja.trim().toLowerCase(); if (!q) return;
  const cs = junta(L.filter(x => x.l.toLowerCase() === q && x.v !== 0 && (x.t === 'R') === (F.tipo === 'R'))).filter(ps => ps[0].t !== 'T').sort((a, b) => (b[0].d + b[0].h).localeCompare(a[0].d + a[0].h));
  if (!cs.length) return; const u = cs[0][0], f = $('#form').elements; f.loja.value = F.loja = u.l; // muda os campos no lugar: redesenhar tudo perderia o toque em Salvar
  const rec = cs.slice(0, 10), igual = rec.filter(ps => ps.length === 1 && ps[0].ki === u.ki).length / rec.length;
  if (!F.tocou.cat && !F.rateio && !MISTAS.test(q) && igual >= .8 && u.ki) { Object.assign(F.partes[0], {k: u.ki, u: u.ui || '', du: !!u.du}); $('#partes').innerHTML = bloco(F.partes[0], 0); }
}
const vazia = () => ({v: '', k: '', n: '', u: '', du: false, q: false});
function novoLanc() {
  F = {id: uuid(), novo: true, tipo: 'D', valor: '', loja: '', conta: '', destino: '', quando: agora(), rateio: false, partes: [vazia()], anexos: [], novas: [], tirar: [], tocou: {}, mexeu: false};
  pintaForm(); painel(); $('#form').elements.valor.focus(); if (toque()) abreCalc($('#form').elements.valor);
}
function deLanc(ps, copia) {
  const x = ps[0], t = ps.every(y => y.t === 'R') ? 'R' : ps.every(y => y.t === 'T') ? 'T' : 'D', tot = Math.round(ps.reduce((s, y) => s + y.v, 0) * 100);
  const sn = t === 'R' ? -1 : 1;
  F = {id: copia ? uuid() : x.g, novo: !!copia, tipo: t, valor: semSep(tot * sn), loja: x.l, conta: x.ci, destino: x.cdi || '', quando: copia ? agora() : `${x.d}T${x.h}`, rateio: ps.length > 1,
    partes: ps.map(y => ({v: semSep(Math.round(y.v * 100) * sn), k: y.ki || '', n: y.n, u: y.ui || '', du: !!y.du, q: !copia && !!y.q, tinhaQ: !copia && !!y.q})), anexos: copia ? [] : [...x.f], novas: [], tirar: [], tocou: {cat: 1}, mexeu: false, antigaT: !copia && t === 'T' && !x.cdi};
  if (!copia) ligaRep(x);
  pintaForm(); painel(); $('#ficha').scrollTop = 0;
  if (F.rep) { guarda(); const j = montar(); F.modeloAntes = j ? JSON.stringify(modeloDe(j)) : ''; aviso(''); $('#ficha').scrollTop = 0; }
}
function montar() { // valida e devolve o que vai para o banco, ou null com aviso
  const v = cent(F.valor), T = F.tipo === 'T', sn = F.tipo === 'R' ? -1 : 1;
  if (isNaN(v)) return aviso('Preencha o valor.', 'valor');
  if (!T && !F.loja.trim()) return aviso(F.tipo === 'R' ? 'Preencha a origem.' : 'Preencha o estabelecimento.', 'loja');
  if (!F.conta) return aviso('Escolha a conta.', 'conta');
  if (T && !F.destino && !F.antigaT) return aviso('Escolha a conta que recebe.', 'destino');
  if (T && F.destino === F.conta) return aviso('As duas contas são iguais.', 'destino');
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(F.quando)) return aviso('Preencha o dia e a hora.', 'quando');
  if (F.rateio && !T) {
    if (F.partes.some(p => isNaN(cent(p.v)))) return aviso('Há parte sem valor.');
    const t = textoFalta(); if (t) return aviso('Não salvei: ' + t);
  }
  let ps = T || !F.rateio ? [F.partes[0]] : F.partes;
  const partes = ps.map(p => { const c = API.cats.find(k => k.id === p.k);
    return {valor: (F.rateio && !T ? cent(p.v) : v) * sn / 100, tipo: T ? 'T' : c ? c.t : F.tipo, categoria_id: p.k || null, nota: p.n.trim(), natureza: p.u && !T ? 'B' : 'P', unidade_id: T ? null : p.u || null, dedutivel: F.tipo === 'D' && !p.u && !!p.du, conferir: !!p.q}; });
  if (T && F.destino) { const g = API.contas.find(c => c.id === F.destino).g, s = g === 'Cartões de crédito' ? 'pagamento de cartão' : /Carteiras|Gift/.test(g) ? 'carteira' : null;
    partes[0].categoria_id = (s && API.cats.find(c => c.t === 'T' && c.s === s)?.id) || (F.novo ? null : F.partes[0].k || null); }
  return {id: F.id, valor: v * sn / 100, estabelecimento: F.loja.trim() || (T && F.destino ? API.contas.find(c => c.id === F.destino).c : ''), conta_id: F.conta, conta_destino_id: T ? F.destino || null : null, quando: F.quando.slice(0, 16), partes};
}
async function salvarForm() {
  if (F.gravando || F.lendo) return; const f0 = F; if (f0.espera) { const ok = await f0.espera; f0.espera = null; if (!ok || F !== f0) return; } // foto ainda comprimindo
  guarda(); aviso(''); const j = montar(); if (!j || F.gravando) return;
  if (F.modoRep && j.quando.slice(0, 10) < hojeJa()) return aviso('A próxima data já passou.', 'quando');
  if (!F.modoRep && !alcanceOk(j)) return;
  const f = F, b = $('#form .prim'); f.gravando = true; b.disabled = true; b.textContent = 'Salvando…';
  let gravou = false;
  try {
    if (f.modoRep) return await salvaModoRep(f, j);
    await API.salvar(j); gravou = 'o recibo não subiu'; f.novo = false; aprendeFinal(f);
    while (f.novas.length) { await API.anexar(j.id, f.novas[0]); f.novas.shift(); }
    while (f.tirar.length) { await API.tirar(f.tirar[0]); f.tirar.shift(); }
    gravou = 'a repetição não'; await salvaRepDoLanc(f, j); f.rep = null; f.repAntes = f.repete;
    troca(j.id, await API.um(j.id)); f.mexeu = false; E.m = +j.quando.slice(5, 7); ANO = j.quando.slice(0, 4); fecha(); desenha(); recado('Salvo.');
  } catch (e) {
    f.gravando = false; b.disabled = false; b.textContent = 'Salvar'; console.error(e);
    aviso((gravou ? `O lançamento foi salvo, mas ${gravou}. ` : 'Não salvei. ') + erro(e) + ' Toque em Salvar para tentar de novo.');
  }
}
async function apagarLanc(ps) {
  const id = ps[0].g; if (!confirm(`Apagar ${ps[0].l} de $${num(Math.abs(total(ps)))}?`)) return;
  try { await API.apagar(id); troca(id, []); fecha(); desenha();
    recado(repDe(ps[0])?.r.ativa ? 'Apagado. A repetição continua.' : 'Apagado.', 'Desfazer', async () => { try { await API.apagar(id, false); troca(id, ps); desenha(); recado('Voltou.'); } catch (e) { recado('Não consegui desfazer. ' + erro(e)); } });
  } catch (e) { recado('Não apaguei. ' + erro(e)); }
}

$('#ficha').addEventListener('submit', ev => { ev.preventDefault(); salvarForm(); });
$('#ficha').addEventListener('mousedown', ev => { if (ev.target.closest('#sug')) ev.preventDefault(); }); // não tira o foco do campo antes do toque
$('#ficha').addEventListener('focusin', ev => { if (F && ev.target.name === 'loja') mostraLojas(); });
$('#ficha').addEventListener('focusout', ev => { if (F && ev.target.name === 'loja') escondeLojas(); });
$('#ficha').addEventListener('keydown', ev => {
  const s = $('#sug'); if (!F || ev.target.name !== 'loja' || !s || s.hidden) return; const o = [...s.children], i = o.findIndex(x => x.ariaSelected === 'true');
  if (ev.key === 'Escape') { ev.stopPropagation(); escondeLojas(); }
  else if (ev.key === 'Enter' && i >= 0) { ev.preventDefault(); o[i].click(); }
  else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); const n = o[(i + (ev.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + o.length) % o.length]; if (i >= 0) o[i].ariaSelected = 'false'; n.ariaSelected = 'true'; n.scrollIntoView({block: 'nearest'}); }
});
$('#ficha').addEventListener('input', ev => { if (!F) return; if (ev.target.name === 'loja') mostraLojas(); F.mexeu = true; guarda(); falta(); if ($('#aviso') && !$('#aviso').hidden) aviso(''); });
$('#ficha').addEventListener('change', async ev => {
  const n = ev.target.name; if (!F || !n) return; guarda();
  if (n === 'loja') return sugere();
  if (n === 'u') return pintaForm();
  if (n === 'rateio') { F.rateio = ev.target.checked;
    if (F.rateio) { if (!F.partes[0].v) F.partes[0].v = F.partes.length === 1 ? '' : F.partes[0].v; if (F.partes.length === 1) F.partes.push(vazia()); }
    else { if (F.partes.slice(1).some(p => p.k || p.n || p.v) && !confirm('Tirar o rateio apaga as outras partes.')) F.rateio = true; else F.partes.length = 1; }
    return pintaForm(); }
  if (n === 'foto') { const arqs = [...ev.target.files], f = F; $('#form .rot').textContent = 'Preparando recibo…';
    f.espera = (f.espera || Promise.resolve()).then(async () => { let ruim = '';
      for (const a of arqs) try { f.novas.push(await comprimir(a)); } catch (e) { ruim = erro(e); }
      if (F === f && $('#form')) { guarda(); pintaForm(); if (ruim) aviso('Recibo não anexado. ' + ruim); } return !ruim; }); }
});
$('#ficha').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || !F) return; const d = b.dataset;
  if (d.ftipo) { guarda(); if (d.ftipo !== F.tipo) { F.partes.forEach(p => { (p.antes ??= {})[F.tipo] = [p.k, p.du]; [p.k, p.du] = p.antes[d.ftipo] || ['', false]; }); /* voltar ao tipo devolve a categoria */ F.tipo = d.ftipo; F.mexeu = true; F.antigaT = false; if (d.ftipo === 'T') { F.rateio = false; F.partes.length = 1; } } pintaForm(); }
  else if (d.loja) { $('#form').elements.loja.value = d.loja; F.mexeu = true; guarda(); escondeLojas(); sugere(); }
  else if ('maisp' in d) { guarda(); const r = restante(); F.partes.push({...vazia(), v: r && r > 0 === cent(F.valor) > 0 ? semSep(r) : ''}); pintaForm(); }
  else if (d.tirap) { guarda(); F.partes.splice(+d.tirap, 1); F.mexeu = true; pintaForm(); }
  else if (d.tiraa) { guarda(); F.tirar.push(...F.anexos.splice(+d.tiraa, 1)); F.mexeu = true; pintaForm(); }
  else if (d.tiran) { guarda(); F.novas.splice(+d.tiran, 1); pintaForm(); }
});
