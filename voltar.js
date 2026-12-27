'use strict';
/* Botão Voltar: fecha o que estiver aberto, volta à tela anterior e só sai do app no segundo toque.
   Cada tela mais funda empilha uma entrada no histórico; trocar de aba no mesmo nível só substitui. */
const NIVEL = {est: 1, contas: 1, conf: 1, categ: 2, cta: 2, orc: 2, rep: 2, ins: 2};
const nivel = () => E.busca ? 9 : (E.sec === 'lanc' ? +(E.aba !== 'diario') : NIVEL[E.sec]) + +!!(E.sec === 'est' ? E.cat : E.sec === 'contas' ? E.conta : E.sec === 'categ' && E.pai);
const chaveTela = () => E.busca ? 'busca' : [E.sec, E.sec === 'lanc' ? E.aba : '', E.sec === 'est' ? E.cat : '', E.sec === 'contas' ? E.conta : '', E.sec === 'categ' ? E.pai : ''].join('|');
const foto = () => ({E: {...E}, ANO, y: scrollY});
let pilha = [{n: 0, k: 'lanc|diario|||'}], pulo = null, restaurando = false, relSair;
const pular = (n, f) => { pulo = f || (() => {}); history.go(-n); };
function marcaTela(y) { // chamada a cada desenho
  if (restaurando || !history.state) return; if (pulo) { const f = pulo; pulo = () => { f(); marcaTela(y); }; return; } if (history.state.painel) return;
  if (history.state.raiz) history.pushState({v: foto(), p: pilha}, '');
  const t = pilha.at(-1), n = nivel(), k = chaveTela(), troca = () => history.replaceState({v: foto(), p: pilha}, '');
  if (k === t.k) return troca();
  if (n > t.n) { history.replaceState({...history.state, v: {...history.state.v, y}}, ''); pilha = [...pilha, {n, k}]; return history.pushState({v: foto(), p: pilha}, ''); }
  const j = Math.max(n ? 1 : 0, pilha.findIndex(x => x.n >= n)), sobra = pilha.length - 1 - j; pilha = [...pilha.slice(0, j), {n, k}];
  if (sobra > 0) pular(sobra, troca); else if (sobra < 0) history.pushState({v: foto(), p: pilha}, ''); else troca();
}
function restaura(s) { // volta a uma tela guardada
  pilha = s.p; const {filtro} = E; Object.assign(E, s.v.E, {filtro}); ANO = s.v.ANO; $('#busca').value = E.busca; if (!lido) return;
  restaurando = true; try { desenha(); } finally { restaurando = false; } scrollTo(0, s.v.y || 0);
}
function iniciaHistorico() {
  history.scrollRestoration = 'manual'; const s = history.state;
  if (s?.v) { pilha = s.p; const {filtro} = E; Object.assign(E, s.v.E, {filtro}); ANO = s.v.ANO; $('#busca').value = E.busca; }
  else if (s?.painel) pular(s.folha ? 2 : 1, () => history.state?.v && restaura(history.state));
  else { history.replaceState({raiz: 1}, ''); history.pushState({v: foto(), p: pilha}, ''); }
}
addEventListener('popstate', ev => {
  if (pulo) { const f = pulo; pulo = null; f(); return; }
  const s = ev.state || {}, folha = $('#folha');
  if (!$('#ficha').hidden) {
    if (folha && !folha.hidden) { fechaFolha(); if (!s.painel) history.pushState({painel: 1}, ''); return; }
    if (largar()) { some(); if (s.painel) pular(1); } else if (!s.painel) history.pushState({painel: 1}, '');
    return;
  }
  if (s.painel) return pular(1);
  if (s.v) return restaura(s);
  if (s.raiz) { recado('Toque em voltar de novo para sair.'); clearTimeout(relSair); relSair = setTimeout(() => { if (history.state?.raiz) history.pushState({v: foto(), p: pilha}, ''); }, 2500); }
});
