'use strict';
/* Ler recibo: a foto (e a observação, escrita ou falada) preenche o formulário; quem salva é a pessoa. */
const Fala = window.SpeechRecognition || window.webkitSpeechRecognition;
let escuta = null;

function campoLer() { // aparece quando há recibo no formulário
  if (F.tipo === 'T' || F.modoRep || !(F.novas.length || F.anexos.length)) return '';
  return `<div class="ler"><label>Observação para a leitura<span class="obs"><textarea name="obs" rows="2" placeholder="opcional: para quem é, se levou ou consumiu lá">${esc(F.obs || '')}</textarea>${Fala ? '<button type="button" data-falar aria-label="Falar" aria-pressed="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg></button>' : ''}</span></label><button type="button" class="lerb" data-ler>Ler recibo</button></div>`;
}

/* ---------- voz ---------- */
function paraFala() { const e = escuta; escuta = null; if (e) try { e.abort(); } catch {} const b = $('[data-falar]'); if (b) b.setAttribute('aria-pressed', false); }
function falar() {
  if (escuta) { const e = escuta; e.stop(); return; }
  const f = F, r = new Fala(), c = $('#form').elements.obs, antes = c.value.trim(); r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false; escuta = r;
  $('[data-falar]').setAttribute('aria-pressed', true); aviso('');
  r.onresult = ev => { if (escuta !== r || F !== f) return; const c = $('#form').elements.obs; if (c) { c.value = [antes, [...ev.results].map(x => x[0].transcript).join('').trim()].filter(Boolean).join(' '); f.obs = c.value; f.mexeu = true; } };
  r.onerror = ev => { if (escuta === r && F === f && !/no-speech|aborted/.test(ev.error)) aviso(/not-allowed|service/.test(ev.error) ? 'Libere o microfone para este app nas permissões do navegador.' : 'Não consegui ouvir. Tente de novo ou escreva.'); };
  r.onend = () => { if (escuta === r) paraFala(); };
  try { r.start(); } catch (e) { paraFala(); aviso('Não consegui abrir o microfone.'); }
}

/* ---------- arquivos ---------- */
const base64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('Não consegui abrir o recibo.')); r.readAsDataURL(b); });
async function fatias(blob) { // recibo comprido vai em pedaços, com sobra entre eles, para a letra não encolher
  if (blob.type === 'application/pdf') return [{tipo: blob.type, dados: await base64(blob)}];
  const im = await createImageBitmap(blob), passo = 1800, sobra = 150, r = [];
  if (im.height <= 2400 && blob.type === 'image/jpeg') return [{tipo: 'image/jpeg', dados: await base64(blob)}];
  for (let y = 0; y < im.height; y += passo) {
    const h = Math.min(passo + sobra, im.height - y), c = Object.assign(document.createElement('canvas'), {width: im.width, height: h}); if (y && h <= sobra) break;
    c.getContext('2d').drawImage(im, 0, -y); r.push({tipo: 'image/jpeg', dados: await base64(await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)))});
  }
  return r;
}
async function arquivosDoForm(f) {
  const us = await API.urls(f.anexos), velhos = await Promise.all(us.map(async (u, i) => { const r = await fetch(u); if (!r.ok) throw new Error('Não consegui abrir o recibo.'); const b = await r.blob(); return new Blob([b], {type: /\.pdf$/i.test(f.anexos[i].p) ? 'application/pdf' : 'image/jpeg'}); }));
  return (await Promise.all([...velhos, ...f.novas].map(fatias))).flat();
}

/* ---------- o que a leitura precisa saber ---------- */
const catsLeitura = t => API.cats.filter(c => c.at && c.t === t && !(c.s === '' && API.cats.some(x => x.at && x.t === t && x.k === c.k && x.s)));
function contexto(f) {
  const t = f.tipo, ord = [...L].sort((a, b) => (b.d + b.h).localeCompare(a.d + a.h)), vistos = new Set(), exemplos = [];
  for (const x of ord) { if (x.t !== t || !x.ki || !x.n || x.g === f.id || x.v < 0 || x.n.length > 90) continue; const c = API.cats.find(c => c.id === x.ki), k = liso(x.l + x.n); if (!c?.at || vistos.has(k)) continue; vistos.add(k); exemplos.push(`${x.l} | ${x.n} => ${nomeCat(c)}`); if (exemplos.length === 250) break; }
  return {hoje: hojeJa(), categorias: catsLeitura(t).map(nomeCat), contas: API.contas.filter(c => c.at).map(c => c.c), unidades: API.unis.filter(u => u.at).map(u => u.u), lojas: lojas().slice(0, 300), exemplos};
}

/* ---------- recibo -> partes, com o imposto de cada item ---------- */
function dividir(cts, pesos) { // reparte centavos na proporção, sem sobrar nem faltar
  const s = pesos.reduce((a, b) => a + b, 0); if (!cts || !s) return pesos.map(() => 0);
  const ex = pesos.map(p => cts * p / s), r = ex.map(Math.floor); let falta = cts - r.reduce((a, b) => a + b, 0);
  ex.map((v, i) => [v - r[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (falta > 0) { r[i]++; falta--; } }); return r;
}
function partesDoRecibo(q, t) {
  const cts = v => Math.round((+v || 0) * 100), itens = (q.itens || []).filter(i => cts(i.valor)), total = Math.abs(cts(q.total)), imp = cts(q.imposto), gor = cts(q.gorjeta);
  if (!itens.length) return {total, partes: []};
  const v = itens.map(i => cts(i.valor)), pos = v.map(x => Math.max(0, x)), trib = pos.map((x, i) => itens[i].tributado ? x : 0);
  const im = dividir(imp, trib.some(Boolean) ? trib : pos), go = dividir(gor, pos), cats = catsLeitura(t), g = new Map();
  itens.forEach((x, i) => {
    const c = cats.find(c => nomeCat(c) === x.categoria) || cats.find(c => letras(nomeCat(c)) === letras(x.categoria || '')), u = API.unis.find(u => u.at && u.u === x.unidade)?.id || '', du = !u && !!x.dedutivel, k = [c?.id || '', u, du].join('|');
    const p = g.get(k) || {v: 0, k: c?.id || '', n: [], u, du}; p.v += v[i] + im[i] + go[i]; const n = (x.nota || (c ? '' : x.descricao) || '').trim(); if (n && !p.n.includes(n)) p.n.push(n); g.set(k, p);
  });
  const ps = [...g.values()].filter(p => p.v), dif = total - ps.reduce((a, p) => a + p.v, 0);
  if (dif && Math.abs(dif) <= 2) ps.reduce((a, p) => p.v > a.v ? p : a).v += dif; // centavo de arredondamento da loja
  return {total, partes: ps.sort((a, b) => b.v - a.v).map(p => ({...p, n: p.n.join(' + ').slice(0, 200)}))};
}
/* no pagamento por aproximação o recibo traz o número do celular, não o do cartão: guarda a conta escolhida para esse final */
const finais = () => { try { return JSON.parse(localStorage.finais || '{}'); } catch { return {}; } };
function aprendeFinal(f) { if (f.final && f.conta) try { localStorage.finais = JSON.stringify({...finais(), [f.final]: f.conta}); } catch {} }
function preenche(f, q) {
  const {total, partes: ps} = partesDoRecibo(q, f.tipo), sn = q.estorno ? -1 : 1, falta = [...(q.duvidas || [])];
  f.valor = total ? semSep(total * sn) : ''; if (q.estabelecimento) f.loja = q.estabelecimento.trim();
  const conta = (q.final_cartao && /^\d{4}$/.test(q.final_cartao) && API.contas.filter(c => c.at && c.c.includes(q.final_cartao))) || API.contas.filter(c => c.at && c.c === q.conta); if (conta.length === 1) f.conta = conta[0].id;
  f.final = !conta.length && /^\d{4}$/.test(q.final_cartao) ? q.final_cartao : ''; if (f.final && API.contas.some(c => c.at && c.id === finais()[f.final])) f.conta = finais()[f.final];
  if (/^20\d\d-\d\d-\d\d$/.test(q.data) && q.data <= hojeJa()) f.quando = `${q.data}T${/^([01]\d|2[0-3]):[0-5]\d$/.test(q.hora) ? q.hora : '12:00'}`; else falta.push('Confira o dia: não li a data.');
  if (ps.length) { f.rateio = ps.length > 1; f.partes = ps.map(p => ({...vazia(), v: semSep(p.v * sn), k: p.k, n: p.n, u: p.u, du: p.du})); f.tocou.cat = 1; }
  if (!f.conta) falta.push('Escolha a conta.');
  if (ps.some(p => !p.k)) falta.push('Escolha a categoria do que ficou “a inserir”.');
  f.leitura = falta; f.mexeu = true;
}
async function lerRecibo() {
  const f = F; if (f.lendo || f.gravando) return; paraFala(); if (f.espera && !await f.espera) return; if (F !== f) return; guarda();
  if ((f.loja.trim() || f.partes.some(p => p.k || p.n)) && !confirm('Trocar o que já está preenchido pelo que está no recibo?')) return;
  f.lendo = true; const b = $('[data-ler]'); aviso(''); b.disabled = true; b.textContent = 'Lendo…'; $('#form .prim').disabled = true; let err = '';
  try { const q = await API.lerRecibo({arquivos: await arquivosDoForm(f), obs: f.obs || '', ...contexto(f)}); if (F !== f) return; if (!q.legivel) throw new Error('Não deu para ler. Tente uma foto mais próxima e sem sombra.'); preenche(f, q); }
  catch (e) { console.error(e); err = /abort/i.test(e?.name) ? 'A leitura demorou demais. Tente de novo.' : erro(e); }
  finally { f.lendo = false; }
  if (F !== f) return; if (err) { b.disabled = false; b.textContent = 'Ler recibo'; $('#form .prim').disabled = false; return aviso(err); }
  pintaForm(); $('#ficha').scrollTop = 0;
}
const recadoLeitura = () => F.leitura ? `<div class="lido" role="status"><b>Recibo lido. Confira e salve.</b>${F.leitura.length ? `<ul>${F.leitura.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>` : '';

$('#ficha').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b || !F) return; if ('falar' in b.dataset) falar(); else if ('ler' in b.dataset) lerRecibo(); });
