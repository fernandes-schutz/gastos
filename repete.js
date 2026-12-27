'use strict';
/* Repetições: escolha da frequência no formulário, lançamento na data e tela Repetições. */
const FREQ = [['dia', 1, 'Diária'], ['dia_util', 1, 'Dias úteis'], ['fim_de_semana', 1, 'Fim de semana'], ['semana', 1, 'Semanal'], ['semana', 2, 'A cada 2 semanas'], ['semana', 4, 'A cada 4 semanas'], ['mes', 1, 'Mensal'], ['fim_do_mes', 1, 'Fim do mês'],
  ['mes', 2, 'A cada 2 meses'], ['mes', 3, 'A cada 3 meses'], ['mes', 4, 'A cada 4 meses'], ['mes', 6, 'A cada 6 meses'], ['mes', 12, 'Anual']];
const nomeFreq = r => FREQ.find(f => f[0] === r.unidade && f[1] === r.cada)?.[2] || `A cada ${r.cada} (${r.unidade})`;
const dataBR = d => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`, hojeJa = () => agora().slice(0, 10); // o app pode ficar aberto de um dia para o outro

/* ---------- datas ---------- */
function seguinte(data, unidade, cada, dia) { // dia: o dia original, para 31 voltar a 31 depois de fevereiro
  const d = new Date(data + 'T00:00Z'), y = d.getUTCFullYear(), m = d.getUTCMonth(), iso = x => x.toISOString().slice(0, 10), fim = n => new Date(Date.UTC(y, m + n + 1, 0));
  if (unidade === 'mes') { const f = fim(cada); return f.getUTCDate() > dia ? iso(new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), dia))) : iso(f); }
  if (unidade === 'fim_do_mes') return iso(fim(0)) > data ? iso(fim(0)) : iso(fim(cada));
  const soma = n => d.setUTCDate(d.getUTCDate() + n), folga = () => d.getUTCDay() % 6 === 0;
  if (unidade === 'dia_util') do soma(1); while (folga()); else if (unidade === 'fim_de_semana') do soma(1); while (!folga()); else soma(cada * (unidade === 'semana' ? 7 : 1));
  return iso(d);
}
const passo = (r, p) => seguinte(p, r.unidade, r.cada, +r.inicio.slice(8));
function depoisDe(data, n, q) { // de um lançamento já feito (parcela n) até a primeira data depois de hoje
  const r = {...q, inicio: data}, h = hojeJa(); let p = data, k = n; do { p = passo(r, p); k++; } while (p <= h);
  return q.parcelas && k > q.parcelas ? {inicio: data, proxima: p, feitas: q.parcelas, ativa: false} : {inicio: data, proxima: p, feitas: k - 1, ativa: true};
}
function ultima(data, n, q) { let p = data; for (let k = n; k < q.parcelas; k++) p = passo({...q, inicio: data}, p); return p; }

/* ---------- lançar o que venceu ---------- */
let lancando = null;
const lancarVencidas = () => lancando ||= (async () => {
  const h = hojeJa(), js = [], ups = [];
  for (const r of API.reps) { if (!r.ativa) continue; let {proxima, feitas} = r, n = 0;
    while (proxima <= h && (!r.parcelas || feitas < r.parcelas) && n++ < 400) {
      const {hora, de, den, fim, ...m} = r.modelo; feitas++;
      js.push({...m, id: uuid(), quando: `${proxima}T${hora || '12:00'}`, ref: `rep:${r.id}:${feitas}:${proxima}`}); proxima = passo(r, proxima); }
    if (n) ups.push([r, {proxima, feitas, ativa: !r.parcelas || feitas < r.parcelas}]); }
  if (!js.length) return 0;
  const novas = await API.lancarRep(js); // pula o que outro aparelho já lançou
  for (const [r, u] of ups) await API.andarRep(r, u);
  const ja = new Set(L.map(x => x.g)); L = L.concat(novas.filter(x => !ja.has(x.g))); indexa(); return js.length;
})().finally(() => { lancando = null; });
async function repeticoesDoDia() {
  try { const n = await lancarVencidas(); if (n) { desenha(); recado(n === 1 ? '1 repetição lançada.' : `${n} repetições lançadas.`); } } catch (e) { console.error(e); recado('Não consegui lançar as repetições. ' + erro(e)); }
}

/* ---------- vínculo entre lançamento e repetição ---------- */
function repDe(x) { const r = API.reps.find(r => x.rp ? r.id === x.rp.id : r.modelo.de === x.g); return r && {r, n: x.rp ? x.rp.n : r.modelo.den || 1}; }
const parcela = x => { const q = repDe(x); return q?.r.parcelas ? `${q.n}/${q.r.parcelas}` : ''; };
const situacao = r => r.modelo.fim ? 'encerrada' : r.parcelas && r.feitas >= r.parcelas ? 'concluída' : r.ativa ? 'próxima em ' + dataBR(r.proxima) : 'pausada';
function textoRep(x) { const q = repDe(x); return q ? `${nomeFreq(q.r)}${q.r.parcelas ? ` · parcela ${q.n} de ${q.r.parcelas}` : ''}<br><small class="neu">${situacao(q.r)}</small>` : ''; }
const modeloDe = j => ({valor: j.valor, estabelecimento: j.estabelecimento, conta_id: j.conta_id, conta_destino_id: j.conta_destino_id, partes: j.partes.map(p => ({...p, conferir: false}))});

/* ---------- escolha no formulário ---------- */
const botaoRep = () => `<button type="button" class="rp${F.repete ? ' on' : ''}" data-repete aria-label="Repetir: ${F.repete ? nomeFreq(F.repete) : 'não'}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4M21 6H7a4 4 0 0 0-4 4v1M7 22l-4-4 4-4M3 18h14a4 4 0 0 0 4-4v-1"/></svg><span>${F.repete ? nomeFreq(F.repete) + (F.repete.parcelas ? ` ${F.repete.n}/${F.repete.parcelas}` : '') : 'Repetir'}</span></button>`;
function abreRep() { fechaFolha(); G = {rep: F.repete ? {...F.repete} : {unidade: null, cada: 1, parcelas: null, n: 1}}; G.rep.tem = !!G.rep.parcelas; pintaRep(); }
function pintaRep() {
  const r = G.rep;
  abreFolha('Repetir', `<div class="freq">${F.modoRep ? '' : `<button type="button" data-freq="" class="${r.unidade ? '' : 'on'}">Não repetir</button>`}${FREQ.map(([u, c, n], i) => `<button type="button" data-freq="${i}" class="${r.unidade === u && r.cada === c ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${r.unidade ? `<div class="fimrep"><div class="tres"><button type="button" data-termina="" aria-pressed="${!r.tem}">Sem fim</button><button type="button" data-termina="1" aria-pressed="${r.tem}">Parcelas</button></div>
    ${r.tem ? `<div class="pdn"><label>${F.modoRep ? 'A próxima é a' : 'Esta é a'}<input id="pn" inputmode="numeric" maxlength="3" value="${r.n || ''}"></label><label>de quantas<input id="pt" inputmode="numeric" maxlength="3" value="${r.parcelas || ''}"></label></div>` : ''}<p id="previa" class="sub nx"></p></div>` : ''}
    <div class="pr"><p id="errorep" class="alerta" role="alert" hidden></p><button type="button" class="prim" data-reppronto>Pronto</button></div>`);
  previa();
}
function lerRep() { const r = G.rep; if ($('#pn')) { r.n = parseInt($('#pn').value) || 0; r.parcelas = parseInt($('#pt').value) || 0; } return {unidade: r.unidade, cada: r.cada, parcelas: r.tem ? r.parcelas : null, n: r.tem ? r.n : 1}; }
function previa() {
  const e = $('#previa'); if (!e) return; const q = lerRep(), d = F.quando.slice(0, 10); if (!/^\d{4}-\d\d-\d\d$/.test(d) || (G.rep.tem && !(q.n > 0 && q.parcelas >= q.n))) { e.textContent = ''; return; }
  const a = F.modoRep ? {proxima: d, ativa: true} : depoisDe(d, q.n, q); e.textContent = (a.ativa ? 'Próxima em ' + dataBR(a.proxima) : 'Sem próximas') + (q.parcelas ? `. Última em ${dataBR(ultima(d, q.n, q))}.` : '.');
}
function repPronto() {
  const q = lerRep(), e = $('#errorep');
  if (q.unidade && G.rep.tem && !(q.n > 0 && q.parcelas >= q.n)) { e.textContent = 'Confira o número da parcela e o total.'; e.hidden = false; return; }
  F.repete = q.unidade ? q : null; F.mexeu = true; fechaFolha(); $('#form [data-repete]').outerHTML = botaoRep();
}
const mesmaRep = (a, b) => JSON.stringify(a && [a.unidade, a.cada, a.parcelas, a.n]) === JSON.stringify(b && [b.unidade, b.cada, b.parcelas, b.n]);
function ligaRep(x) { const q = repDe(x); if (!q || q.r.modelo.fim) return; F.rep = q.r; F.repete = {unidade: q.r.unidade, cada: q.r.cada, parcelas: q.r.parcelas, n: q.n}; F.repAntes = {...F.repete}; }
/* antes de salvar um lançamento repetido que mudou: só este ou também os próximos? devolve true se já dá para salvar */
function alcanceOk(j) {
  if (!F.rep || F.alcance || !F.repete || JSON.stringify(modeloDe(j)) === F.modeloAntes || (F.rep.parcelas && F.rep.feitas >= F.rep.parcelas)) return true;
  fechaFolha(); G = {alcance: true}; abreFolha('Esta despesa se repete', '<div class="alc"><p class="sub nx">Os lançamentos anteriores não mudam.</p><div class="tres"><button type="button" data-alcance="1">Só este</button><button type="button" class="prim" data-alcance="2">Este e os próximos</button></div></div>'); $('#folha b').textContent = {D: 'Esta despesa se repete', R: 'Esta receita se repete', T: 'Esta transferência se repete'}[F.tipo];
  return false;
}
async function salvaRepDoLanc(f, j) { // depois que o lançamento foi gravado
  const muda = !mesmaRep(f.repete, f.repAntes), data = j.quando.slice(0, 10), hora = j.quando.slice(11, 16);
  if (f.rep) {
    const r = {...f.rep};
    if (f.alcance === '2') r.modelo = {...r.modelo, ...modeloDe(j), hora};
    if (muda && !f.repete) Object.assign(r, {ativa: false, modelo: {...r.modelo, fim: true}});
    else if (muda) Object.assign(r, {unidade: f.repete.unidade, cada: f.repete.cada, parcelas: f.repete.parcelas}, depoisDe(data, f.repete.n, f.repete), {modelo: {...r.modelo, de: j.id, den: f.repete.n}});
    if (muda || f.alcance === '2') await API.salvarRep(r);
  } else if (f.repete) await API.salvarRep({id: f.repId ||= uuid(), unidade: f.repete.unidade, cada: f.repete.cada, parcelas: f.repete.parcelas, ...depoisDe(data, f.repete.n, f.repete), modelo: {...modeloDe(j), hora, de: j.id, den: f.repete.n}});
}
async function salvaModoRep(f, j) { // formulário aberto pela tela Repetições
  const data = j.quando.slice(0, 10), v = f.modoRep;
  await API.salvarRep({id: v.id, unidade: f.repete.unidade, cada: f.repete.cada, parcelas: f.repete.parcelas, inicio: v.proxima === data && v.unidade === f.repete.unidade ? v.inicio : data, proxima: data, feitas: f.repete.parcelas ? f.repete.n - 1 : v.feitas || 0, ativa: v.ativa ?? true, modelo: {...v.modelo, ...modeloDe(j), hora: j.quando.slice(11, 16)}});
  f.mexeu = false; fecha(); desenha(); recado('Repetição salva.'); await repeticoesDoDia();
}

/* ---------- tela Repetições ---------- */
const listaReps = () => API.reps.filter(r => !r.modelo.fim).sort((a, b) => a.proxima.localeCompare(b.proxima) || a.modelo.estabelecimento.localeCompare(b.modelo.estabelecimento));
const tipoRep = r => r.modelo.partes.every(p => p.tipo === 'R') ? 'R' : r.modelo.partes.every(p => p.tipo === 'T') ? 'T' : 'D', valRep = r => (tipoRep(r) === 'R' ? -1 : 1) * r.modelo.valor;
function linhaRep(r) {
  const m = r.modelo, p = m.partes[0], t = tipoRep(r), acabou = r.parcelas && r.feitas >= r.parcelas;
  return `<button class="lc" data-rep="${esc(r.id)}"><span class="a">${acabou ? 'Concluída' : dataBR(r.proxima)}<small>${nomeFreq(r)}</small></span>
    <span><span class="m">${esc(m.estabelecimento)}<em>${esc(p.nota)}</em></span><small>${esc(rotConta(m.conta_id))}${m.conta_destino_id ? ' → ' + esc(rotConta(m.conta_destino_id)) : ''} · ${m.partes.length > 1 ? m.partes.length + ' partes' : t === 'T' ? 'Transferência' : esc(rotCat(p.categoria_id))}${r.parcelas && !acabou ? ` · parcela ${r.feitas + 1}/${r.parcelas}` : ''}</small></span>
    <span class="v ${t === 'R' ? 'ent' : t === 'D' ? 'sai' : 'neu'}">${num(valRep(r))}</span></button>`;
}
T.rep = () => {
  const a = listaReps(), at = a.filter(r => r.ativa), pa = a.filter(r => !r.ativa);
  const bl = (nome, xs) => xs.length ? `<div class="bloco"><div class="par"><b>${nome}</b><span>${num(xs.reduce((s, r) => s + valRep(r), 0))}</span></div>${xs.map(linhaRep).join('')}</div>` : '';
  return a.length ? [['Despesas', 'D'], ['Receitas', 'R'], ['Transferências', 'T']].map(([n, t]) => bl(n, at.filter(r => tipoRep(r) === t))).join('') + bl('Paradas', pa) : '<p class="vz">Nenhuma repetição. Toque em + para criar.</p>';
};
function abreRepeticao(id) {
  const r = API.reps.find(r => r.id === id), m = r.modelo, t = tipoRep(r), dt = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`, acabou = r.parcelas && r.feitas >= r.parcelas;
  F = null; aberta = null;
  $('#ficha').innerHTML = `<button class="x" data-fecha aria-label="Fechar">×</button><h1 class="tp t${t}">Repetição</h1>
    <dl>${dt('Valor', `<b class="gd">$ ${num(valRep(r))}</b>`)}${dt(t === 'R' ? 'Origem' : 'Estabelecimento', `<h2>${esc(m.estabelecimento)}</h2>`)}${dt('Conta', esc(rotConta(m.conta_id)) + (m.conta_destino_id ? ' → ' + esc(rotConta(m.conta_destino_id)) : ''))}${dt('Frequência', nomeFreq(r))}${dt('Situação', situacao(r))}${r.parcelas && !acabou ? dt('Parcelas', `próxima é a ${r.feitas + 1} de ${r.parcelas}, última em ${dataBR(ultima(r.proxima, r.feitas + 1, r))}`) : ''}</dl>
    ${m.partes.map(p => { const u = API.unis.find(u => u.id === p.unidade_id); return `<dl class="ct">${t === 'T' ? '' : dt('Categoria', `<span>${esc(rotCat(p.categoria_id))}</span>${m.partes.length > 1 ? `<span>${num(p.tipo === 'R' ? -p.valor : p.valor)}</span>` : ''}`)}${dt('Nota', esc(p.nota) || '<span class="neu">—</span>')}${t === 'T' ? '' : dt('Natureza', p.natureza === 'B' ? 'Business · ' + esc(u?.u) : 'Pessoal' + (p.dedutivel ? ' · dedutível' : ''))}</dl>`; }).join('')}
    <div class="tres"><button class="prim" data-repedita="${esc(id)}">Editar</button>${acabou ? '' : `<button data-reppausa="${esc(id)}">${r.ativa ? 'Pausar' : 'Ativar'}</button>`}<button class="sai" data-repfim="${esc(id)}">Encerrar</button></div>`;
  painel(); $('#ficha').scrollTop = 0; $('#ficha .x').focus();
}
function editaRep(r) { // r vazio: nova
  if (!r) { novoLanc(); fechaFolha(); Object.assign(F, {modoRep: {id: uuid(), modelo: {}}, repete: {unidade: 'mes', cada: 1, parcelas: null, n: 1}}); pintaForm(); return; }
  const m = r.modelo; const ls = API.linhas({id: r.id, valor: m.valor, estabelecimento: m.estabelecimento, conta_id: m.conta_id, conta_destino_id: m.conta_destino_id, quando: `${r.proxima}T${m.hora || '12:00'}`, partes: m.partes.map((p, ordem) => ({...p, ordem})), anexos: []});
  deLanc(ls); Object.assign(F, {modoRep: r, repete: {unidade: r.unidade, cada: r.cada, parcelas: r.parcelas, n: r.parcelas ? Math.min(r.feitas + 1, r.parcelas) : 1}}); pintaForm();
}
async function mudaRep(r, u, msg, desfaz) {
  try { await API.salvarRep({...r, ...u}); fecha(); desenha(); recado(msg, ...(desfaz ? ['Desfazer', () => mudaRep(r, {}, 'Voltou.')] : [])); if (u.ativa) await repeticoesDoDia(); } catch (e) { console.error(e); recado('Não consegui gravar. ' + erro(e)); }
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'), d = b?.dataset; if (!b) return; const acha = id => API.reps.find(r => r.id === id);
  if (d.rep) return abreRepeticao(d.rep);
  if (d.repedita) return editaRep(acha(d.repedita));
  if (d.reppausa) { const r = acha(d.reppausa); if (r.ativa) return mudaRep(r, {ativa: false}, 'Pausada.'); let p = r.proxima; const h = hojeJa(); while (p < h) p = passo(r, p); return mudaRep(r, {ativa: true, proxima: p}, 'Ativada.'); } // o tempo parado não é lançado
  if (d.repfim) { const r = acha(d.repfim); if (confirm(`Encerrar a repetição de ${r.modelo.estabelecimento}? Os lançamentos já feitos continuam.`)) mudaRep(r, {ativa: false, modelo: {...r.modelo, fim: true}}, 'Encerrada.', true); return; }
  if (!F) return;
  if ('repete' in d) { guarda(); return abreRep(); }
  if ('freq' in d) { lerRep(); const f = FREQ[d.freq]; G.rep.unidade = d.freq === '' ? null : f[0]; if (f) G.rep.cada = f[1]; return pintaRep(); }
  if ('termina' in d) { lerRep(); G.rep.tem = !!d.termina; if (G.rep.tem) G.rep.n ||= 1; pintaRep(); if (G.rep.tem) $('#pt').focus(); return; }
  if ('reppronto' in d) return repPronto();
  if (d.alcance) { F.alcance = d.alcance; fechaFolha(); return salvarForm(); }
});
$('#ficha').addEventListener('input', ev => { if (ev.target.id === 'pn' || ev.target.id === 'pt') previa(); else if (F) F.alcance = null; });
