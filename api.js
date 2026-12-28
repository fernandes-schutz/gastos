'use strict';
/* Conversa com o banco. Sem CONFIG.url, usa os dados locais em memória (nada é gravado). */
const LOCAL = !CONFIG.url;
const CAMPOS = 'id,valor,estabelecimento,conta_id,conta_destino_id,quando,data_banco,ref,partes(id,ordem,valor,tipo,categoria_id,nota,natureza,unidade_id,dedutivel,conferir),anexos(id,caminho)';
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));

const API = {
  casa: null, contas: [], cats: [], unis: [], orc: [], reps: [],
  /* lançamento do banco -> uma linha por parte, no formato das telas */
  linhas(r) {
    const nome = (l, id) => l.find(x => x.id === id), q = r.quando.slice(0, 16).split(/[T ]/), ps = [...r.partes].sort((a, b) => a.ordem - b.ordem);
    const rp = r.ref?.startsWith('rep:') ? r.ref.split(':') : null; // rep:<id>:<parcela>:<data>
    return ps.map(p => { const k = nome(this.cats, p.categoria_id);
      return {g: r.id, rp: rp && {id: rp[1], n: +rp[2]}, d: q[0], h: q[1], db: r.data_banco, c: nome(this.contas, r.conta_id)?.c || '?', ci: r.conta_id, cd: nome(this.contas, r.conta_destino_id)?.c || '', cdi: r.conta_destino_id,
        l: r.estabelecimento, n: p.nota, v: +p.valor, t: p.tipo, k: k ? k.k : p.tipo === 'T' ? 'Transferência' : 'a inserir', s: k ? k.s : '', ki: p.categoria_id,
        u: nome(this.unis, p.unidade_id)?.u || '', ui: p.unidade_id, b: +(p.natureza === 'B'), du: +p.dedutivel, q: +p.conferir, x: +r.valor, f: r.anexos.map(a => ({id: a.id, p: a.caminho}))}; });
  }
};
const certo = r => { if (r.error) throw r.error; return r.data; };

/* ordem: 0 em tudo = alfabética; categoria usa milhar (posição) + unidade (subcategoria) */
const posCat = c => Math.floor((c.o || 0) / 1000);
const proxOrdem = xs => { const m = Math.max(0, ...xs.map(x => x.o || 0)); return m && m + 1; };
function ordemNova(cats, t, k, s) { const irmas = cats.filter(c => c.t === t && c.k === k); if (irmas.length) return proxOrdem(irmas); const m = Math.max(0, ...cats.filter(c => c.t === t).map(posCat)); return m && (m + 1) * 1000; }
const Remoto = {
  async iniciar() {
    this.sb = supabase.createClient(CONFIG.url, CONFIG.chave);
    return !!certo(await this.sb.auth.getSession()).session;
  },
  async entrar(email, password) { certo(await this.sb.auth.signInWithPassword({email, password})); },
  async sair() { await this.sb.auth.signOut(); },
  async paginas(tabela, campos, f = q => q) { // o banco devolve no máximo 1000 por vez
    const p = async i => { const r = await f(this.sb.from(tabela).select(campos, {count: 'exact'})).order('id').range(i, i + 999); certo(r); return r; };
    const um = await p(0), resto = []; for (let i = 1000; i < um.count; i += 1000) resto.push(p(i));
    return um.data.concat(...(await Promise.all(resto)).map(r => r.data));
  },
  async listas() {
    const [casas, contas, cats, unis, orc, reps] = (await Promise.all([this.sb.from('casas').select('id').limit(1), this.sb.from('contas').select('*').order('ordem').order('nome'),
      this.sb.from('categorias').select('*').order('ordem').order('nome').order('sub'), this.sb.from('unidades').select('*').order('ordem').order('nome'), this.sb.from('orcamentos').select('*'), this.sb.from('repeticoes').select('*')])).map(certo);
    if (!casas.length) throw new Error('Este usuário ainda não está ligado a nenhuma casa.');
    this.casa = casas[0].id;
    this.contas = contas.map(x => ({id: x.id, c: x.nome, g: x.grupo, at: x.ativa, o: x.ordem}));
    this.cats = cats.map(x => ({id: x.id, t: x.tipo, k: x.nome, s: x.sub, at: x.ativa, o: x.ordem}));
    this.unis = unis.map(x => ({id: x.id, u: x.nome, at: x.ativa}));
    this.reps = reps;
    this.orc = orc.filter(x => !x.sub && x.categoria).map(x => ({cat: x.categoria, desde: x.desde.slice(0, 7).replace('-', ''), valor: +x.valor}));
  },
  async ler() { await this.listas(); return (await this.paginas('lancamentos', CAMPOS, q => q.is('apagado_em', null))).flatMap(r => this.linhas(r)); },
  async um(id) { return this.linhas(certo(await this.sb.from('lancamentos').select(CAMPOS).eq('id', id).single())); },
  async salvar(j) { return certo(await this.sb.rpc('salvar_lancamento', {j: {...j, casa_id: this.casa}})); },
  async apagar(id, sim = true) {
    if (!certo(await this.sb.from('lancamentos').update({apagado_em: sim ? new Date().toISOString() : null}).eq('id', id).select('id')).length) throw new Error('Lançamento não encontrado.');
  },
  async salvarRep(r) {
    const x = certo(await this.sb.from('repeticoes').upsert({id: r.id, casa_id: this.casa, modelo: r.modelo, unidade: r.unidade, cada: r.cada, inicio: r.inicio, proxima: r.proxima, parcelas: r.parcelas, feitas: r.feitas, ativa: r.ativa}).select().single());
    this.reps = this.reps.filter(y => y.id !== x.id).concat(x);
  },
  async andarRep(r, u) { // só anda se ninguém andou antes
    const x = certo(await this.sb.from('repeticoes').update(u).eq('id', r.id).eq('feitas', r.feitas).eq('proxima', r.proxima).select()); if (x.length) Object.assign(r, x[0]); else Object.assign(r, certo(await this.sb.from('repeticoes').select('*').eq('id', r.id).single()));
  },
  async lancarRep(js) {
    certo(await this.sb.rpc('carregar_lancamentos', {js: js.map(j => ({...j, casa_id: this.casa}))})); const r = [];
    for (let i = 0; i < js.length; i += 40) r.push(...certo(await this.sb.from('lancamentos').select(CAMPOS).is('apagado_em', null).in('ref', js.slice(i, i + 40).map(j => j.ref))));
    return r.flatMap(x => this.linhas(x));
  },
  async novaCat(tipo, nome, sub) {
    const x = certo(await this.sb.from('categorias').insert({casa_id: this.casa, tipo, nome, sub, ordem: ordemNova(this.cats, tipo, nome, sub)}).select().single()), c = {id: x.id, t: x.tipo, k: x.nome, s: x.sub, at: x.ativa, o: x.ordem};
    this.cats.push(c); return c;
  },
  async salvarCats(cs) { certo(await this.sb.from('categorias').upsert(cs.map(c => ({id: c.id, casa_id: this.casa, tipo: c.t, nome: c.k, sub: c.s, ordem: c.o || 0, ativa: c.at})))); this.cats = this.cats.map(c => cs.find(x => x.id === c.id) || c); },
  async salvarContas(cs) { certo(await this.sb.from('contas').upsert(cs.map(c => ({id: c.id, casa_id: this.casa, nome: c.c, grupo: c.g, ordem: c.o || 0, ativa: c.at})))); this.contas = this.contas.map(c => cs.find(x => x.id === c.id) || c); },
  async salvarOrc(categoria, desde, valor) { certo(await this.sb.from('orcamentos').upsert({casa_id: this.casa, categoria, sub: '', desde, valor}, {onConflict: 'casa_id,categoria,sub,desde'})); },
  async renomearOrc(de, para) { certo(await this.sb.from('orcamentos').update({categoria: para}).eq('casa_id', this.casa).eq('categoria', de)); },
  async novaConta(nome, grupo) {
    const x = certo(await this.sb.from('contas').insert({casa_id: this.casa, nome, grupo, ordem: proxOrdem(this.contas.filter(c => c.g === grupo))}).select().single()), c = {id: x.id, c: x.nome, g: x.grupo, at: x.ativa, o: x.ordem};
    this.contas.push(c); return c;
  },
  async anexar(lancamento_id, blob) {
    const caminho = `${this.casa}/${uuid()}.${blob.type === 'application/pdf' ? 'pdf' : 'jpg'}`;
    certo(await this.sb.storage.from('recibos').upload(caminho, blob, {contentType: blob.type}));
    certo(await this.sb.from('anexos').insert({casa_id: this.casa, lancamento_id, caminho}));
  },
  async lerRecibo(pedido) {
    const s = certo(await this.sb.auth.getSession()).session, c = new AbortController(), t = setTimeout(() => c.abort(), 120000);
    try {
      const r = await fetch(`${CONFIG.url}/functions/v1/ler-recibo`, {method: 'POST', signal: c.signal, headers: {'content-type': 'application/json', apikey: CONFIG.chave, authorization: `Bearer ${s?.access_token}`}, body: JSON.stringify(pedido)}).catch(e => { throw e.name === 'AbortError' || !navigator.onLine ? e : new Error('A leitura de recibo não respondeu. Tente de novo.'); }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || (r.status === 404 ? 'A leitura de recibo ainda não foi ativada.' : 'Não consegui ler agora. Tente de novo.')); this.uso = j.uso; return j.recibo;
    } finally { clearTimeout(t); }
  },
  async tirar(a) { certo(await this.sb.from('anexos').delete().eq('id', a.id)); },
  async urls(fs) { return fs.length ? certo(await this.sb.storage.from('recibos').createSignedUrls(fs.map(f => f.p), 3600)).map(x => x.signedUrl) : []; }
};

const Memoria = {
  async iniciar() {
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '../carga/dados.js'; s.onload = ok; s.onerror = () => no(new Error('Não achei os dados locais.')); document.head.append(s); });
    return true;
  },
  async sair() {},
  async ler() {
    if (this.leu) return L.map(x => { const c = this.cats.find(c => c.id === x.ki), a = this.contas.find(c => c.id === x.ci); return {...x, k: c ? c.k : x.k, s: c ? c.s : x.s, c: a ? a.c : x.c}; });
    this.leu = true; const D = window.DADOS, ch = x => [x.t, x.k, x.s].join('|'), cats = new Map();
    this.contas = D.contas.map(x => ({id: x.c, c: x.c, g: x.g, at: true}));
    for (const x of D.lanc) if (x.k !== 'a inserir') cats.set(ch(x), {id: ch(x), t: x.t, k: x.k, s: x.s, at: true});
    for (const k of D.rec) if (![...cats.values()].some(c => c.t === 'R' && c.k === k)) cats.set('R|' + k + '|', {id: 'R|' + k + '|', t: 'R', k, s: '', at: true});
    this.cats = [...cats.values()].sort((a, b) => (a.k + a.s).localeCompare(b.k + b.s));
    this.unis = [...new Set(D.lanc.map(x => x.u).filter(Boolean))].sort().map(u => ({id: u, u, at: true}));
    this.orc = D.orc;
    return D.lanc.map(x => ({...x, g: x.g === null ? 'i' + x.i : 'g' + x.g, ci: x.c, cd: '', ki: x.k === 'a inserir' ? null : ch(x), ui: x.u || null, du: 0, f: x.f.map(p => ({id: p, p}))}));
  },
  tudo: {}, fotos: {},
  async um(id) { return this.linhas({...this.tudo[id], anexos: this.fotos[id] || []}); },
  async salvar(j) {
    if (Math.round(j.partes.reduce((s, p) => s + p.valor, 0) * 100) !== Math.round(j.valor * 100)) throw new Error('As partes não somam o valor');
    this.tudo[j.id] = {...j, partes: j.partes.map((p, ordem) => ({...p, ordem}))}; this.fotos[j.id] ??= (L.find(x => x.g === j.id)?.f || []).map(a => ({id: a.id, caminho: a.p})); return j.id;
  },
  async apagar() {},
  async salvarRep(r) { this.reps = this.reps.filter(y => y.id !== r.id).concat({...r}); },
  async andarRep(r, u) { Object.assign(r, u); },
  async lancarRep(js) { const r = []; for (const j of js) if (!Object.values(this.tudo).some(x => x.ref === j.ref)) { await this.salvar(j); r.push(...await this.um(j.id)); } return r; },
  async salvarCats(cs) { this.cats = this.cats.map(c => cs.find(x => x.id === c.id) || c); },
  async salvarContas(cs) { this.contas = this.contas.map(c => cs.find(x => x.id === c.id) || c); },
  async salvarOrc(cat, desde, valor) { const d = desde.slice(0, 7).replace('-', ''); this.orc = this.orc.filter(o => o.cat !== cat || o.desde !== d).concat({cat, desde: d, valor}); },
  async renomearOrc(de, para) { this.orc = this.orc.map(o => o.cat === de ? {...o, cat: para} : o); },
  async novaConta(c, g) { const x = {id: c, c, g, at: true, o: proxOrdem(this.contas.filter(y => y.g === g))}; this.contas.push(x); return x; },
  async novaCat(t, k, s) { const c = {id: uuid(), t, k, s, at: true, o: ordemNova(this.cats, t, k, s)}; this.cats.push(c); return c; },
  async anexar(id, blob) { (this.fotos[id] ??= []).push({id: uuid(), caminho: URL.createObjectURL(blob) + (blob.type === 'application/pdf' ? '#.pdf' : '')}); },
  async lerRecibo() { throw new Error('A leitura não funciona no modo teste.'); },
  async tirar(a) { for (const k in this.fotos) this.fotos[k] = this.fotos[k].filter(x => x.id !== a.id); },
  async urls(fs) { return fs.map(f => f.p.startsWith('blob:') ? f.p : '../../Money Manager/' + f.p.split('/').map(encodeURIComponent).join('/')); }
};
Object.assign(API, LOCAL ? Memoria : Remoto);

/* foto -> JPEG de até 1600 px; PDF vai como está */
async function comprimir(arq) {
  if (arq.type === 'application/pdf' || /\.pdf$/i.test(arq.name || '')) { if (arq.size > 10485760) throw new Error('PDF maior que 10 MB.'); return new Blob([arq], {type: 'application/pdf'}); }
  const im = await createImageBitmap(arq, {imageOrientation: 'from-image'}).catch(() => { throw new Error('Não consegui abrir esta imagem.'); });
  const longo = im.height > 2.2 * im.width, e = Math.min(1, longo ? 1000 / im.width : 1600 / Math.max(im.width, im.height), 6000 / im.height); // recibo comprido: limita a largura, para dar para ler
  const c = Object.assign(document.createElement('canvas'), {width: Math.round(im.width * e), height: Math.round(im.height * e)}), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Não consegui comprimir a foto.')), 'image/jpeg', .8));
}
