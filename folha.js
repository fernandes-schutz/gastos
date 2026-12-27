'use strict';
/* Folha que sobe na parte de baixo do formulário: calculadora do valor e escolha de categoria. */
const toque = () => matchMedia('(pointer:coarse)').matches;
let C = null, G = null; // calculadora aberta {campo, ex, novo} | escolha de categoria {i, sel, nova} ou de conta {conta: 'conta'|'destino', sel, nova}
const GRUPOS = ['Contas de banco', 'Dinheiro', 'Cartões de crédito', 'Carteiras', 'Gift cards e pontos']; // os mesmos aceitos pelo banco de dados

function abreFolha(titulo, corpo, mais = '') {
  const f = $('#folha'); f.innerHTML = `<div class="ft"><b>${titulo}</b>${mais}<button type="button" data-ffecha aria-label="Fechar">×</button></div>${corpo}`;
  f.hidden = false; if (history.state?.painel && !history.state.folha) history.pushState({painel: 1, folha: 1}, ''); $('#ficha').classList.add('comfolha');
}
function fechaFolha() { const f = $('#folha'), aberta = !!f && !f.hidden; if (f) { f.hidden = true; f.innerHTML = ''; } $('#ficha').classList.remove('comfolha'); C = G = null; return aberta; }

/* ---------- calculadora ---------- */
function conta(ex) { // "12,99÷2×1,075" -> número; aqui vírgula e ponto são sempre decimais
  const s = ex.replace(/\s/g, '').replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/[-+*/]+$/, ''), n = '(?:\\d+\\.?\\d*|\\.\\d+)';
  if (!new RegExp(`^-?${n}(?:[-+*/]-?${n})*$`).test(s)) return NaN;
  const t = []; for (const [, op, x] of s.matchAll(new RegExp(`([-+*/]?)(-?${n})`, 'g'))) { if (op === '*') t.push(t.pop() * x); else if (op === '/') t.push(t.pop() / x); else t.push(op === '-' ? -x : +x); }
  const r = t.reduce((a, b) => a + b, 0); return isFinite(r) ? r : NaN;
}
const emCent = r => Math.round(+(r * 100).toFixed(6));
const TECLAS = ['AC', '÷', '×', '⌫', '7', '8', '9', '-', '4', '5', '6', '+', '1', '2', '3', '=', '00', '0', ',', 'Feito'];
function abreCalc(campo) {
  if (C?.campo === campo) return; fechaFolha();
  const v = cent(campo.value), i = campo.closest('[data-p]')?.dataset.p;
  C = {campo, ex: isNaN(v) ? '' : semSep(v), novo: true};
  abreFolha(i === undefined ? 'Valor' : `Valor da parte ${+i + 1}`, `<div class="visor"><output id="ex"></output><output id="res"></output></div><div class="teclas">${TECLAS.map(k =>
    `<button type="button" data-tecla="${k}" class="${/[\d,]/.test(k) ? '' : k === 'Feito' ? 'prim' : 'op'}" aria-label="${{'⌫': 'Apagar último', AC: 'Limpar', '-': 'Menos', '×': 'Vezes', '÷': 'Dividir', '+': 'Mais'}[k] || k}">${k === '-' ? '−' : k}</button>`).join('')}</div>`);
  visor(); campo.closest('.val').scrollIntoView({block: 'start'});
}
function visor() {
  const r = conta(C.ex), temConta = /\d.*[-+×÷]/.test(C.ex);
  $('#ex').textContent = C.ex.replace(/(\d|,)([-+×÷])/g, '$1 $2 ').replace(/-/g, '−') || '0';
  $('#res').textContent = temConta && !isNaN(r) ? '= ' + semSep(emCent(r)).replace('-', '−') : '';
}
function tecla(k) {
  const op = '-+×÷';
  if (k === 'Feito') return calcFeito(true);
  if (k === 'AC') C.ex = '';
  else if (k === '⌫') C.ex = C.ex.slice(0, -1);
  else if (k === '=') { const r = conta(C.ex); if (!isNaN(r)) { C.ex = String(+r.toFixed(6)).replace('.', ','); C.novo = true; } return visor(); }
  else if (op.includes(k)) { if (!C.ex || C.ex === '-') C.ex = k === '-' ? '-' : ''; else C.ex = (op.includes(C.ex.at(-1)) ? C.ex.slice(0, -1) : C.ex) + k; }
  else { if (C.novo) C.ex = ''; const n = C.ex.match(/[\d,]*$/)[0]; if (k === ',') { if (!n.includes(',')) C.ex += n ? ',' : '0,'; } else C.ex += k === '00' && !n ? '0' : k; }
  C.novo = false; visor();
}
function calcFeito(avisa) { // passa o resultado para o campo
  const c = C, r = c.ex && c.ex !== '-' ? conta(c.ex) : null;
  if (r !== null && isNaN(r)) { if (avisa) { $('#res').textContent = 'Conta inválida'; return; } return fechaFolha(); }
  const v = r === null ? '' : semSep(emCent(r)); if (v !== c.campo.value) { c.campo.value = v; F.mexeu = true; }
  fechaFolha(); guarda(); falta(); if (avisa) c.campo.blur();
}

/* ---------- categoria: primeiro a categoria, depois a subcategoria ---------- */
const letras = t => liso(t).replace(/^[^a-z0-9]+(?=.*[a-z0-9])/, ''); // ordem alfabética sem contar o emoji
const ordCat = (a, b) => (a.o || 0) - (b.o || 0) || letras(a.s).localeCompare(letras(b.s)), ordConta = (a, b) => (a.o || 0) - (b.o || 0) || a.c.localeCompare(b.c);
const chaveCat = c => c.t + '|' + c.k, foraTotal = c => c.t !== F.tipo;
const valeCat = c => c.t === F.tipo || (F.tipo === 'D' && ('VP'.includes(c.t) || (c.t === 'T' && c.s === 'carteira')));
function abreCat(i) {
  fechaFolha(); const at = API.cats.find(c => c.id === F.partes[i].k);
  G = {i, sel: at ? chaveCat(at) : null, nova: false}; pintaCat(); $(`[data-abrecat="${i}"]`).scrollIntoView({block: 'start'}); $('#folha .on')?.scrollIntoView({block: 'nearest'});
}
function pintaCat() {
  const atual = F.partes[G.i].k, cs = API.cats.filter(c => valeCat(c) && (c.at || c.id === atual)), pos0 = new Map([...grupo(API.cats, chaveCat)].map(([k, l]) => [k, Math.min(...l.map(posCat))])); cs.sort((a, b) => foraTotal(a) - foraTotal(b) || pos0.get(chaveCat(a)) - pos0.get(chaveCat(b)) || letras(a.k).localeCompare(letras(b.k)) || ordCat(a, b)); const g = grupo(cs, chaveCat);
  const pos = $('#folha .c1')?.scrollTop || 0;
  if (G.nova) {
    abreFolha('Nova categoria', `<div class="nova"><label>Criar como<select id="onde"><option value="">Categoria principal</option>${[...g].filter(([, l]) => !foraTotal(l[0])).map(([k, l]) => `<option value="${esc(k)}" ${k === G.sel ? 'selected' : ''}>Subcategoria de ${esc(l[0].k)}</option>`).join('')}</select></label>
      <label>Nome<input id="nomecat" maxlength="40" autocomplete="off" placeholder="pode ter emoji"></label><p id="errocat" class="alerta" role="alert" hidden></p><button type="button" class="prim" data-criacat>Adicionar</button></div>`);
    return $('#nomecat').focus();
  }
  let f = false; const esq = [...g].map(([k, l]) => { const sep = foraTotal(l[0]) && !f ? (f = true, '<p>Fora do total</p>') : ''; return `${sep}<button type="button" data-cat1="${esc(k)}" class="${k === G.sel ? 'on' : ''}"><span>${esc(l[0].k)}</span>${l.length > 1 || l[0].s ? '<i>›</i>' : ''}</button>`; }).join('');
  const l = g.get(G.sel) || [], dir = l.length > 1 || l[0]?.s ? l.map(c => `<button type="button" data-cat2="${esc(c.id)}" class="${c.id === atual ? 'on' : ''}">${esc(c.s || 'Sem subcategoria')}</button>`).join('') : '';
  abreFolha('Categoria', `<div class="cols"><div class="c1"><button type="button" data-cat2="">a inserir</button>${esq}</div><div class="c2">${dir}</div></div>`, '<button type="button" data-novacat>+ Nova</button>');
  $('#folha .c1').scrollTop = pos;
}
function escolheCat(id) { const i = G.i; F.partes[i].k = id; F.tocou.cat = 1; F.mexeu = true; fechaFolha(); const b = $(`[data-abrecat="${i}"]`); b.parentNode.querySelector('[name=k]').value = id; b.textContent = rotCat(id); if ($('#aviso') && !$('#aviso').hidden) aviso(''); }
async function criaCat() {
  const b = $('[data-criacat]'), e = $('#errocat'), nome = $('#nomecat').value.trim().replace(/\s+/g, ' '), pai = $('#onde').value, g = G;
  const erra = t => { e.textContent = t; e.hidden = false; b.disabled = false; };
  if (!nome) return erra('Escreva o nome.'); if (b.disabled) return; b.disabled = true;
  const tipo = F.tipo, k = pai ? pai.slice(2) : nome, s = pai ? nome : '', igual = (a, c) => liso(a) === liso(c);
  if (API.cats.some(c => c.t === tipo && (pai ? c.k === k && igual(c.s, s) : igual(c.k, k)))) return erra('Já existe com esse nome.');
  try { const c = await API.novaCat(tipo, k, s); if (G === g) escolheCat(c.id); recado('Categoria criada.'); } catch (x) { console.error(x); if (G === g) erra('Não criei. ' + erro(x)); }
}

/* ---------- conta: primeiro o grupo, depois a conta ---------- */
function abreConta(n) {
  fechaFolha(); G = {conta: n, sel: API.contas.find(c => c.id === F[n])?.g || 'Cartões de crédito', nova: false}; // sem conta ainda, já mostra os cartões, os mais usados
  pintaConta(); $(`[data-abreconta="${n}"]`).scrollIntoView({block: 'start'}); $('#folha .c2 .on')?.scrollIntoView({block: 'nearest'});
}
function pintaConta() {
  const atual = F[G.conta];
  if (G.nova) {
    abreFolha('Nova conta', `<div class="nova"><label>Grupo<select id="onde">${GRUPOS.map(g => `<option ${g === G.sel ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
      <label>Nome<input id="nomecat" maxlength="40" autocomplete="off" placeholder="nome e final do cartão"></label><p id="errocat" class="alerta" role="alert" hidden></p><button type="button" class="prim" data-criacat>Adicionar</button></div>`);
    return $('#nomecat').focus();
  }
  const cs = API.contas.filter(c => c.g === G.sel && (c.at || c.id === atual)).sort(ordConta);
  abreFolha({conta: F.tipo === 'T' ? 'Sai de' : 'Conta', destino: 'Entra em'}[G.conta], `<div class="cols"><div class="c1">${GRUPOS.map(g => `<button type="button" data-grupo="${g}" class="${g === G.sel ? 'on' : ''}"><span>${g}</span><i>›</i></button>`).join('')}</div>
    <div class="c2">${cs.map(c => `<button type="button" data-conta2="${esc(c.id)}" class="${c.id === atual ? 'on' : ''}">${esc(c.c)}</button>`).join('') || '<p>Nenhuma conta neste grupo.</p>'}</div></div>`, '<button type="button" data-novacat>+ Nova</button>');
}
function escolheConta(id) {
  const n = G.conta, b = $(`[data-abreconta="${n}"]`); F[n] = id; F.mexeu = true; fechaFolha(); b.parentNode.querySelector('input').value = id; b.textContent = rotConta(id);
  b.setAttribute('aria-label', b.parentNode.querySelector('.rot').textContent + ': ' + rotConta(id)); if ($('#aviso') && !$('#aviso').hidden) aviso('');
}
async function criaConta() {
  const b = $('[data-criacat]'), e = $('#errocat'), nome = $('#nomecat').value.trim().replace(/\s+/g, ' '), g = G;
  const erra = t => { e.textContent = t; e.hidden = false; b.disabled = false; };
  if (!nome) return erra('Escreva o nome.'); if (b.disabled) return; b.disabled = true;
  if (API.contas.some(c => liso(c.c) === liso(nome))) return erra('Já existe com esse nome.');
  try { const c = await API.novaConta(nome, $('#onde').value); if (G === g) escolheConta(c.id); recado('Conta criada.'); } catch (x) { console.error(x); if (G === g) erra('Não criei. ' + erro(x)); }
}

/* ---------- toques ---------- */
const pinta = () => G.conta ? pintaConta() : pintaCat();
$('#ficha').addEventListener('pointerdown', ev => { // tocar fora da folha: a calculadora passa o valor; a categoria só fecha
  if ((!C && !G) || ev.target.closest('#folha')) return; if (C) { if (C.campo.closest('.val').contains(ev.target)) return; calcFeito(); } else fechaFolha();
});
$('#ficha').addEventListener('click', ev => {
  const t = ev.target, b = t.closest('button'), d = b?.dataset || {}; if (!F) return;
  if (t.matches('.val input') && toque()) return abreCalc(t);
  if ('calc' in d) return abreCalc(b.parentNode.querySelector('input'));
  if (d.abreconta) { guarda(); return abreConta(d.abreconta); }
  if (d.abrecat) { guarda(); return abreCat(+d.abrecat); }
  if ('ffecha' in d) { if (G?.nova) { G.nova = false; return pinta(); } return C ? calcFeito() : fechaFolha(); }
  if (d.tecla) return tecla(d.tecla);
  if ('novacat' in d) { G.nova = true; return pinta(); }
  if ('criacat' in d) return G.conta ? criaConta() : criaCat();
  if (d.grupo) { G.sel = d.grupo; return pintaConta(); }
  if (d.conta2) return escolheConta(d.conta2);
  if ('cat2' in d) return escolheCat(d.cat2);
  if (d.cat1) { const l = API.cats.filter(c => c.at && valeCat(c) && chaveCat(c) === d.cat1); if (l.length === 1 && !l[0].s) return escolheCat(l[0].id); G.sel = d.cat1; pintaCat(); }
});
$('#ficha').addEventListener('focusin', ev => { if (F && toque() && ev.target.matches('.val input')) abreCalc(ev.target); });
$('#ficha').addEventListener('keydown', ev => {
  if (ev.target.id === 'nomecat' && ev.key === 'Enter') { ev.preventDefault(); return G.conta ? criaConta() : criaCat(); }
  if (!C) return; const k = {Enter: 'Feito', Backspace: '⌫', '*': '×', '/': '÷', '.': ',', Delete: 'AC'}[ev.key] || ev.key;
  if (TECLAS.includes(k)) { ev.preventDefault(); tecla(k); }
});
