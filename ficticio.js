/* =====================================================================
   MODO TELAS FICTÍCIAS (ambiente de teste)
   ---------------------------------------------------------------------
   Só é carregado pelo config.js quando o site NÃO está no endereço oficial
   (ex.: o site de teste da Vercel ou o computador). Faz o sistema, o painel
   do gestor e o aplicativo de campo funcionarem com DADOS INVENTADOS,
   guardados só neste navegador. Nada chega ao banco real, ao Google Drive,
   ao WhatsApp ou ao ZapSign.

   - Banco de mentira: responde às mesmas chamadas do Supabase (tabelas,
     funções rpc, login e tempo real) a partir de dados gerados aqui.
   - Os dados ficam no localStorage (chave nascer_ficticio_v2): o que você
     cria no app aparece no sistema. O botão "Zerar dados" volta ao início.
   - Não testa regras do banco (RLS) nem funções do servidor de verdade:
     essas respostas são imitações. Para isso seria preciso um banco de teste.
   ===================================================================== */
(function(){
  'use strict';
  var BASE = (window.QE_CONFIG && window.QE_CONFIG.url) || 'https://ficticio.invalid';
  var CHAVE = 'nascer_ficticio_v2';   // v2 (16/12): segundo closer e segundo agente, mães sem dono para testar a distribuição
  var DOM = 'acesso.rodrigueslitaiffadv.com.br';
  var SCRIPT = 'https://script.google.com/macros/s/FICTICIO/exec';
  var realFetch = window.fetch.bind(window);

  /* ---------- utilidades ---------- */
  var seed = 20261216;
  function rnd(){ seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  function pick(a){ return a[Math.floor(rnd() * a.length)]; }
  function int(a, b){ return a + Math.floor(rnd() * (b - a + 1)); }
  function pad(n, l){ n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
  function dia(off){ var d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function quando(off){ var d = new Date(); d.setDate(d.getDate() + off); d.setHours(int(8, 17), int(0, 59), 0, 0); return d.toISOString().replace(/\.\d+Z$/, 'Z'); }
  function agora(){ return new Date().toISOString().replace(/\.\d+Z$/, 'Z'); }
  function clone(o){ return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function uid(){ return 'fic' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function cpf(){
    var n = []; for (var i = 0; i < 9; i++) n.push(int(0, 9));
    for (var t = 9; t < 11; t++){ var s = 0; for (var j = 0; j < t; j++) s += n[j] * (t + 1 - j); var r = (s * 10) % 11; n.push(r === 10 ? 0 : r); }
    return n.join('');
  }
  function cpfMasc(d){ return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9); }
  function fone(ddd){ return '(' + ddd + ') 9' + int(8000, 9999) + '-' + pad(int(0, 9999), 4); }

  /* ---------- dados inventados ---------- */
  var MAES = ['Ana', 'Maria', 'Francisca', 'Raimunda', 'Antônia', 'Jéssica', 'Juliana', 'Fernanda', 'Patrícia', 'Aline', 'Camila', 'Larissa', 'Bruna', 'Tatiane', 'Kelly', 'Daniele', 'Rosilene', 'Edileuza', 'Gleiciane', 'Sabrina', 'Thaís', 'Vanessa', 'Luana', 'Natália'];
  var SOBRE = ['da Silva', 'dos Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Ferreira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Carvalho', 'Araújo', 'Ribeiro', 'Gomes', 'Barbosa', 'Moraes', 'Teixeira'];
  var FILHOS = ['Miguel', 'Arthur', 'Heitor', 'Gael', 'Davi', 'Helena', 'Alice', 'Laura', 'Cecília', 'Valentina', 'Sophia', 'Théo', 'Ravi', 'Liz', 'Maitê', 'Benício', 'Aurora', 'Lorena'];
  var CIDADES = { AM: ['Manaus', 'Manacapuru', 'Itacoatiara', 'Parintins', 'Coari', 'Tefé'], PA: ['Belém', 'Santarém', 'Marabá', 'Castanhal', 'Abaetetuba'], AP: ['Macapá', 'Santana'] };
  var DDD = { AM: '92', PA: '91', AP: '96' };

  function gerar(){
    seed = 20261216;
    var db = { clientes: [], prospectadores: [], equipe: [], equipe_pedidos: [], config: [], clientes_historico: [], logins: {}, acessos: {}, segredos: {}, senhasGov: {}, seqHist: 1 };
    var cargos = [
      ['gestor', 'Gestor de Teste', 'admin', 'admin'], ['closer', 'Closer de Teste', 'assistente', 'closer'],
      ['operacional', 'Operacional de Teste', 'assistente', 'operacional'], ['judicial', 'Judicial de Teste', 'assistente', 'judicial'],
      ['closer2', 'Closer Dois de Teste', 'assistente', 'closer'],
      ['posvenda', 'Sucesso do Cliente de Teste', 'assistente', 'posvenda'], ['posvenda2', 'Sucesso Dois de Teste', 'assistente', 'posvenda'], ['supervisao', 'Supervisão de Teste', 'assistente', 'supervisao']
    ];
    cargos.forEach(function(c){
      db.equipe.push({ email: c[0] + '@' + DOM, nome: c[1], funcao: c[2], cargo: c[3], ativo: true, cpf: cpf(), estados: c[2] === 'admin' ? ['AM'] : null,
        email_recuperacao: c[0] + '.teste@exemplo.com', trocar_senha: false, senha_em: quando(-30), criado_em: quando(-90), atualizado_em: quando(-10) });
    });
    // supervisores (prospectadores no código) e consultores (parceiros no código)
    var sups = [['sup-am', 'Supervisor Teste Amazonas', 'AM'], ['sup-pa', 'Supervisora Teste Pará', 'PA']];
    sups.forEach(function(s){
      db.prospectadores.push({ id: s[0], data: { nome: s[1], perfil: 'prospectador', tipo: 'pessoa', clinica: '', telefone: fone(DDD[s[2]]), regiao: CIDADES[s[2]][0], regiaoId: s[2],
        palavrasEndereco: [], ativo: true, tambemParceiro: false, prosConf: 30, prosLib: 60, comConf: 0, comLib: 0, gestorEmail: 'gestor@' + DOM, criadoEm: quando(-120), atualizadoEm: quando(-20) } });
    });
    var parcs = [];
    for (var i = 0; i < 6; i++){
      var uf = i < 4 ? 'AM' : 'PA', clin = i === 1 || i === 4;
      var id = 'parc-' + (i + 1), nome = pick(MAES) + ' ' + pick(SOBRE) + ' (consultora teste)';
      parcs.push(id);
      db.prospectadores.push({ id: id, data: { nome: nome, tipo: clin ? 'clinica' : 'pessoa', clinica: clin ? 'Clínica Fictícia ' + (i + 1) : '', telefone: fone(DDD[uf]),
        regiao: pick(CIDADES[uf]), regiaoId: uf, palavrasEndereco: [], ativo: true, comConf: 50, comLib: 100, prosConf: 30, prosLib: 60,
        prospectadorId: uf === 'AM' ? 'sup-am' : 'sup-pa', criadoEm: quando(-100 + i * 5), atualizadoEm: quando(-15) } });
    }
    // acessos do aplicativo: usuário = CPF; qualquer senha serve
    var cpfSup = '52998224725', cpfParc = '11144477735';
    db.logins[cpfSup] = { prosp_id: 'sup-am', ativo: true, trocar: false, senha: '123456', em: quando(-30) };
    db.logins[cpfParc] = { prosp_id: 'parc-1', ativo: true, trocar: false, senha: '123456', em: quando(-30) };
    db.logins['parceira.teste'] = { prosp_id: 'parc-2', ativo: true, trocar: false, senha: '123456', em: quando(-30) };
    db.equipe[0].cpf = '39053344705';   // gestor: entra no sistema e no aplicativo com este CPF

    var etapas = [].concat(rep('rapido', 6), rep('rapido_desq', 2), rep('pos', 10), rep('analise', 8), rep('exigencia', 4), rep('concedido', 5),
      rep('indeferido', 4), rep('aud_futura', 4), rep('aud_passou', 2), rep('aguardando', 2), rep('financeiro', 5), rep('pago', 4), rep('perdeu', 2));
    etapas.forEach(function(et, k){ db.clientes.push(cliente(et, k, parcs)); });

    db.config.push({ id: 'regioes', data: { lista: [{ id: 'AM', nome: 'Amazonas', uf: 'AM', responsavel: 'Gestor de Teste' }, { id: 'PA', nome: 'Pará', uf: 'PA', responsavel: 'Supervisora Teste Pará' }, { id: 'AP', nome: 'Amapá', uf: 'AP', responsavel: '' }] }, atualizado_em: quando(-60) });
    db.config.push({ id: 'regua', data: {}, atualizado_em: quando(-60) });
    db.equipe_pedidos.push({ id: 'ped-1', nome: 'Pedido de Teste Um', telefone: fone('92'), funcao: 'closer', outra: null, status: 'pendente', cpf: cpf(), criado_em: quando(-2) });
    db.equipe_pedidos.push({ id: 'ped-2', nome: 'Pedido de Teste Dois', telefone: fone('91'), funcao: 'parceiro', outra: null, status: 'pendente', cpf: cpf(), criado_em: quando(-1) });
    return db;
  }
  function rep(x, n){ var a = []; for (var i = 0; i < n; i++) a.push(x); return a; }
  function cliente(et, k, parcs){
    var uf = pick(['AM', 'AM', 'AM', 'PA', 'AP']), nome = pick(MAES) + ' ' + pick(SOBRE) + ' ' + pick(SOBRE);
    var cad = -int(5, 300), nasc = dia(cad - int(10, 400));
    var r = { nome: nome, contato: fone(DDD[uf]), cidade: pick(CIDADES[uf]), cidadeUf: uf, origem: 'campo', responsavelId: pick(parcs),
      criadoEm: quando(cad), dataCadastro: dia(cad), atualizadoEm: quando(Math.min(-1, cad + int(1, 20))) };
    if (et === 'rapido' || et === 'rapido_desq'){
      r.cadastroRapido = true; r.fatoGerador = 'gestante'; r.origem = 'rapido'; r.criadoEm = quando(-int(0, 6)); r.dataCadastro = r.criadoEm.slice(0, 10);
      if (et === 'rapido_desq'){ r.leadStatus = 'desqualificado'; r.desqualMotivo = 'Não tem direito (teste)'; r.desqualEm = quando(-1); }
      return { id: 'rapido-fic' + k, data: r };
    }
    r.cpf = cpfMasc(cpf()); r.rg = String(int(1000000, 9999999)); r.nascimento = dia(-int(7000, 12000));
    r.endereco = 'Rua Fictícia ' + int(1, 300) + ', ' + int(1, 999) + ', Centro, ' + r.cidade + '/' + uf;
    r.tipoSegurada = pick(['especial', 'especial', 'urbana', 'individual']); r.fatoGerador = 'parto';
    r.crianca = pick(FILHOS) + ' ' + nome.split(' ').slice(-1)[0]; r.criancaNasc = nasc;
    r.fluxo = 'novo'; r.contratoEm = dia(cad + 1); r.leadStatus = 'fechado'; r.propostaAceita = true; r.contratoPor = 'Aplicativo (fluxo novo)';
    r.contrato = { doc: 'FICTICIO-' + k, status: 'assinado', assinadoEm: quando(cad), geradoEm: quando(cad) };
    if (!(et === 'pos' && k % 3 === 0)){ r.posResp = 'Sucesso do Cliente de Teste'; r.posRespEmail = 'posvenda@' + DOM; }   // algumas mães do Sucesso do cliente chegam sem dono (teste da distribuição)
    r.valorBeneficio = 4 * 1518;
    if (et !== 'pos' || rnd() < 0.6) r.nit = String(int(10000000000, 19999999999));
    if (et === 'pos'){ if (rnd() < 0.3) delete r.tipoSegurada; if (rnd() < 0.5) r.faltaDocs = pick([['certidao'], ['residencia'], ['rg_frente', 'cpf']]); return { id: 'campo-fic' + k, data: r }; }
    r.der = dia(cad + int(5, 20)); r.protocoloInss = String(int(100000000, 999999999)); r.inssStatus = 'analise';
    if (et === 'exigencia'){ r.inssStatus = 'exigencia'; r.exigenciaPrazo = dia(int(3, 25)); r.exigenciaObs = 'Apresentar certidão de nascimento legível (teste)'; }
    if (et === 'concedido' || et === 'financeiro' || et === 'pago'){ r.inssStatus = 'concedido'; r.inssDecisaoEm = dia(cad + int(30, 60)); r.nb = String(int(1000000000, 1999999999)); }
    if (/indeferido|aud_|aguardando|perdeu/.test(et)){ r.inssStatus = 'indeferido'; r.inssDecisaoEm = dia(cad + int(30, 60)); r.motivoIndeferimento = 'Falta de comprovação da atividade rural (teste)'; }
    if (/aud_|aguardando|perdeu/.test(et)){
      r.processo = '10' + int(10000, 99999) + '-' + int(10, 99) + '.2026.4.01.' + (uf === 'PA' ? '3900' : '3200'); r.protocolo = dia(cad + int(70, 90)); r.tribunal = 'TRF1';
      if (et === 'aud_futura'){ r.audData = dia(int(2, 40)); r.audHora = pick(['09:00', '10:30', '14:00', '15:30']); r.online = rnd() < 0.5; }
      if (et === 'aud_passou'){ r.audData = dia(-int(5, 30)); r.audHora = '10:00'; r.comparecimento = 'compareceu'; r.resultado = pick(['procedente', 'acordo']); r.pagamento = 'aguardando'; }
      if (et === 'aguardando'){ r.audData = dia(-int(2, 15)); r.audHora = '14:00'; r.comparecimento = 'compareceu'; r.resultado = 'aguardando'; }
      if (et === 'perdeu'){ r.audData = dia(-int(20, 60)); r.audHora = '09:00'; r.resultado = 'improcedente'; r.arquivado = true; r.arquivadoEm = dia(-int(1, 10)); }
    }
    if (et === 'financeiro') r.pagamento = pick(['aguardando', 'implantado', 'rpv']);
    if (et === 'pago'){ r.pagamento = 'pago'; r.recebimento = { data: dia(-int(5, 40)), valor: r.valorBeneficio, onde: pick(['cliente', 'escritorio']), obs: '' }; r.arquivado = true; r.arquivadoEm = dia(-int(1, 5)); }
    return { id: 'campo-fic' + k, data: r };
  }

  /* ---------- guarda no navegador ---------- */
  var DB;
  function carregar(){ try { DB = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch(e){ DB = null; } if (!DB || !DB.clientes) { DB = gerar(); salvar(); } }
  function salvar(){ try { localStorage.setItem(CHAVE, JSON.stringify(DB)); } catch(e){} }
  carregar();
  window.addEventListener('storage', function(e){ if (e.key === CHAVE) carregar(); });

  var PK = { equipe: 'email', equipe_pedidos: 'id', clientes_historico: 'id' };
  function pk(t){ return PK[t] || 'id'; }
  function tabela(t){ if (!DB[t]) DB[t] = []; return DB[t]; }

  /* ---------- tempo real (só neste navegador) ---------- */
  var ouvintes = [];
  function avisar(t, tipo, novo, velho){ ouvintes.forEach(function(o){ if (o.t === t) try { o.fn({ eventType: tipo, new: novo || {}, old: velho || {}, table: t, schema: 'public' }); } catch(e){ console.error(e); } }); }

  /* ---------- sessão (login) ---------- */
  function b64u(o){ return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
  function emailDoJwt(jwt){ try { var p = String(jwt || '').split('.')[1]; return JSON.parse(decodeURIComponent(escape(atob(p.replace(/-/g, '+').replace(/_/g, '/'))))).email || ''; } catch(e){ return ''; } }
  function usuario(email){ return { id: 'fic-' + email.replace(/[^a-z0-9]/g, '').slice(0, 30), aud: 'authenticated', role: 'authenticated', email: email, email_confirmed_at: quando(-90), app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: quando(-90), updated_at: agora() }; }
  function sessao(email){
    var t = Math.floor(Date.now() / 1000), u = usuario(email);
    return { access_token: b64u({ alg: 'HS256', typ: 'JWT' }) + '.' + b64u({ sub: u.id, email: email, role: 'authenticated', aud: 'authenticated', iat: t, exp: t + 86400, session_id: 'fic' }) + '.ficticio',
      token_type: 'bearer', expires_in: 86400, expires_at: t + 86400, refresh_token: 'fic.' + b64u({ email: email }), user: u };
  }
  function membro(email){ email = String(email || '').toLowerCase(); return tabela('equipe').filter(function(u){ return u.email === email; })[0]; }
  function quemLogado(req){ var a = req.headers.get('authorization') || ''; return emailDoJwt(a.replace(/^Bearer\s+/i, '')); }


  /* ---------- entra direto, sem tela de login ---------- */
  var NO_APP = /campo\.html$/i.test(location.pathname);
  var PERFIS_SISTEMA = [['gestor', 'Gestor'], ['closer', 'Closer'], ['operacional', 'Operacional'], ['judicial', 'Judicial'], ['closer2', 'Closer 2'], ['posvenda', 'Sucesso do cliente'], ['supervisao', 'Supervisão']];
  var PERFIS_APP = [['sup-am', 'Supervisor'], ['parc-1', 'Consultora'], ['gestor:gestor@' + DOM, 'Gestor'], ['gestor:supervisao@' + DOM, 'Supervisão geral']];
  var CHAVE_SB = 'sb-' + new URL(BASE).hostname.split('.')[0] + '-auth-token';
  function perfilSistema(){ return localStorage.getItem('nascer_ficticio_perfil') || 'gestor'; }
  function perfilApp(){ return localStorage.getItem('nascer_ficticio_perfil_app') || 'sup-am'; }
  function entrarSistema(u){ localStorage.setItem('nascer_ficticio_perfil', u); localStorage.setItem(CHAVE_SB, JSON.stringify(sessao(u + '@' + DOM))); }
  function entrarApp(pid){
    Object.keys(localStorage).forEach(function(k){ if (/^nascer_campo_/.test(k)) localStorage.removeItem(k); });
    localStorage.setItem('nascer_ficticio_perfil_app', pid);
    localStorage.setItem('nascer_campo_token', tokenDe(pid)); salvar();
    if (/^gestor:/.test(pid)){ var g = membro(pid.slice(7)); localStorage.setItem('nascer_campo_gestor_nome', g ? g.nome : 'Gestor'); localStorage.setItem('nascer_campo_aba', 'painel'); }
  }
  try {
    if (NO_APP){ if (!localStorage.getItem('nascer_campo_token')) entrarApp(perfilApp()); }
    else if (!localStorage.getItem(CHAVE_SB)) entrarSistema(perfilSistema());
  } catch(e){ console.error(e); }

  /* ---------- PostgREST de mentira ---------- */
  function valorCol(row, col){
    var m = col.match(/^(\w+)(?:(->>?)(.+))?$/); if (!m) return row[col];
    var v = row[m[1]]; if (!m[2]) return v;
    var partes = m[3].split(/->>?/);
    partes.forEach(function(p){ p = p.replace(/^'|'$/g, ''); v = v == null ? undefined : v[p]; });
    if (m[2] === '->>' || /->>/.test(m[3])) return v == null ? null : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    return v;
  }
  function textoDe(v){ return v == null ? null : typeof v === 'object' ? JSON.stringify(v) : String(v); }
  function lista(s){ s = s.replace(/^\(|\)$/g, ''); var out = [], cur = '', q = false; for (var i = 0; i < s.length; i++){ var c = s[i]; if (c === '"'){ q = !q; continue; } if (c === ',' && !q){ out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; }
  function testa(row, col, expr){
    var neg = false; if (/^not\./.test(expr)){ neg = true; expr = expr.slice(4); }
    var i = expr.indexOf('.'), op = expr.slice(0, i), alvo = expr.slice(i + 1), v = valorCol(row, col), r;
    var tv = textoDe(v);
    switch (op){
      case 'eq': r = tv !== null && tv === alvo; break;
      case 'neq': r = tv !== null && tv !== alvo; break;
      case 'gt': r = tv !== null && cmp(v, alvo) > 0; break;
      case 'gte': r = tv !== null && cmp(v, alvo) >= 0; break;
      case 'lt': r = tv !== null && cmp(v, alvo) < 0; break;
      case 'lte': r = tv !== null && cmp(v, alvo) <= 0; break;
      case 'like': case 'ilike': var re = new RegExp('^' + alvo.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[%*]/g, '.*') + '$', op === 'ilike' ? 'i' : ''); r = tv !== null && re.test(tv); break;
      case 'is': r = alvo === 'null' ? v == null : alvo === 'true' ? v === true : alvo === 'false' ? v === false : false; break;
      case 'in': r = tv !== null && lista(alvo).indexOf(tv) >= 0; break;
      case 'cs': try { var w = JSON.parse(alvo.replace(/^\{/, '[').replace(/\}$/, ']')); r = Array.isArray(v) && w.every(function(x){ return v.indexOf(x) >= 0; }); } catch(e){ r = false; } break;
      default: r = true;
    }
    return neg ? !r : r;
  }
  function cmp(a, b){ var na = Number(a), nb = Number(b); if (!isNaN(na) && !isNaN(nb) && String(a).trim() !== '' && String(b).trim() !== '') return na - nb; a = String(a); return a < b ? -1 : a > b ? 1 : 0; }
  function testaOr(row, expr){
    return lista(expr).some(function(p){
      if (/^and\(/.test(p)) return lista(p.slice(3)).every(function(q){ var j = q.indexOf('.'); return testa(row, q.slice(0, j), q.slice(j + 1)); });
      var j = p.indexOf('.'); return testa(row, p.slice(0, j), p.slice(j + 1));
    });
  }
  var RESERVADOS = { select: 1, order: 1, limit: 1, offset: 1, on_conflict: 1, columns: 1 };
  function filtrar(rows, sp){
    var out = rows;
    sp.forEach(function(v, k){
      if (RESERVADOS[k]) return;
      if (k === 'or') out = out.filter(function(r){ return testaOr(r, v); });
      else if (k === 'and') out = out.filter(function(r){ return lista(v).every(function(q){ var j = q.indexOf('.'); return testa(r, q.slice(0, j), q.slice(j + 1)); }); });
      else out = out.filter(function(r){ return testa(r, k, v); });
    });
    return out;
  }
  function projetar(rows, sel){
    if (!sel || sel === '*' || /^\*/.test(sel)) return rows.map(clone);
    var cols = lista(sel).map(function(c){ return c.trim(); }).filter(function(c){ return c && c.indexOf('(') < 0; });
    return rows.map(function(r){ var o = {}; cols.forEach(function(c){ var m = c.match(/^(?:(\w+):)?(.+?)(?:::\w+)?$/), nome = m[1] || m[2].split(/->>?/).pop(); o[nome] = clone(valorCol(r, m[2])); }); return o; });
  }
  function ordenar(rows, ord){
    if (!ord) return rows;
    var regras = ord.split(',').map(function(p){ var x = p.split('.'); return { c: x[0], desc: x.indexOf('desc') > 0, nf: x.indexOf('nullsfirst') > 0 }; });
    return rows.slice().sort(function(a, b){
      for (var i = 0; i < regras.length; i++){
        var g = regras[i], va = valorCol(a, g.c), vb = valorCol(b, g.c);
        if (va == null && vb == null) continue;
        if (va == null) return g.nf ? -1 : 1; if (vb == null) return g.nf ? 1 : -1;
        var c = cmp(va, vb); if (c) return g.desc ? -c : c;
      }
      return 0;
    });
  }
  function resposta(corpo, status, extra){
    var h = new Headers({ 'Content-Type': 'application/json' }); if (extra) Object.keys(extra).forEach(function(k){ h.set(k, extra[k]); });
    return new Response(corpo === undefined || status === 204 ? null : JSON.stringify(corpo), { status: status || 200, headers: h });
  }
  function erro(msg, status, code){ return resposta({ message: msg, code: code || 'P0001', details: null, hint: null }, status || 400); }

  function historico(id, acao, por, mud){
    var h = tabela('clientes_historico'); h.push({ id: DB.seqHist++, cliente_id: id, acao: acao, por: por || 'sistema (teste)', em: agora(), mudancas: mud || {} });
  }
  function rest(req, url, corpo){
    var t = url.pathname.replace(/^.*\/rest\/v1\//, ''), sp = url.searchParams, m = req.method, rows = tabela(t);
    var prefer = req.headers.get('prefer') || '', accept = req.headers.get('accept') || '', key = pk(t), quem = quemLogado(req);
    var devolve = /return=representation/.test(prefer), umSo = /vnd\.pgrst\.object/.test(accept);
    function final(lst, status){
      var sel = projetar(lst, sp.get('select'));
      if (umSo){ if (sel.length !== 1) return erro('JSON object requested, multiple (or no) rows returned', 406, 'PGRST116'); return resposta(sel[0], status || 200); }
      return resposta(sel, status || 200);
    }
    if (m === 'GET' || m === 'HEAD'){
      var lst = ordenar(filtrar(rows, sp), sp.get('order')), total = lst.length;
      var off = +(sp.get('offset') || 0), lim = sp.get('limit') != null ? +sp.get('limit') : null;
      var rg = req.headers.get('range'); if (rg){ var mm = rg.match(/(\d+)-(\d+)/); if (mm){ off = +mm[1]; lim = +mm[2] - off + 1; } }
      lst = lst.slice(off, lim != null ? off + lim : undefined);
      var cr = { 'Content-Range': (lst.length ? off + '-' + (off + lst.length - 1) : '*') + '/' + (/count=/.test(prefer) ? total : '*') };
      if (m === 'HEAD') return new Response(null, { status: 200, headers: cr });
      if (umSo){ var s1 = projetar(lst, sp.get('select')); if (s1.length !== 1) return erro('JSON object requested, multiple (or no) rows returned', 406, 'PGRST116'); return resposta(s1[0], 200, cr); }
      return resposta(projetar(lst, sp.get('select')), 200, cr);
    }
    if (m === 'POST'){
      var novos = Array.isArray(corpo) ? corpo : [corpo], feitos = [], junta = /merge-duplicates/.test(prefer), ignora = /ignore-duplicates/.test(prefer);
      for (var i = 0; i < novos.length; i++){
        var n = clone(novos[i]);
        if (n[key] == null) n[key] = key === 'id' && t === 'clientes_historico' ? DB.seqHist++ : uid();
        if (t === 'equipe' && n.email) n.email = String(n.email).toLowerCase();
        var ex = rows.filter(function(r){ return String(r[key]) === String(n[key]); })[0];
        if (ex && !junta && !ignora) return erro('duplicate key value violates unique constraint', 409, '23505');
        if (ex && ignora) continue;
        if (/^(clientes|prospectadores|config)$/.test(t)){ n.atualizado_em = agora(); if (!('data' in n)) n.data = {}; }
        else if (!ex){ n.criado_em = n.criado_em || agora(); if (t === 'equipe' && n.ativo == null) n.ativo = true; if (t === 'equipe' && !n.funcao) n.funcao = 'assistente'; }
        if (ex){ var velho = clone(ex); Object.assign(ex, n); feitos.push(ex); avisar(t, 'UPDATE', clone(ex), velho); if (t === 'clientes') historico(ex.id, 'alterado', quem, {}); }
        else { rows.push(n); feitos.push(n); avisar(t, 'INSERT', clone(n)); if (t === 'clientes') historico(n.id, 'criado', quem, {}); }
      }
      salvar();
      return devolve ? final(feitos, 201) : resposta(undefined, 201);
    }
    if (m === 'PATCH'){
      var alvo = filtrar(rows, sp);
      alvo.forEach(function(r){ var velho = clone(r); Object.assign(r, clone(corpo)); if ('atualizado_em' in r) r.atualizado_em = agora(); avisar(t, 'UPDATE', clone(r), velho); if (t === 'clientes') historico(r.id, 'alterado', quem, corpo && corpo.data ? corpo.data : {}); });
      salvar();
      return devolve ? final(alvo) : resposta(undefined, 204);
    }
    if (m === 'DELETE'){
      var fora = filtrar(rows, sp);
      DB[t] = rows.filter(function(r){ return fora.indexOf(r) < 0; });
      fora.forEach(function(r){ avisar(t, 'DELETE', {}, clone(r)); if (t === 'clientes') historico(r.id, 'excluido', quem, {}); });
      salvar();
      return devolve ? final(fora) : resposta(undefined, 204);
    }
    return erro('método não suportado no modo fictício', 405);
  }

  /* ---------- funções do banco (rpc) imitadas ---------- */
  function tokenDe(pid){ var t = 'fic-tok-' + pid; while (t.length < 24) t += '_'; DB.acessos[t] = pid; return t; }
  function donoToken(tk){ if (!tk) return null; if (DB.acessos[tk]) return DB.acessos[tk]; if (/^fic-tok-/.test(tk)){ var pid = tk.slice(8).replace(/_+$/, ''); if (prosp(pid) || /^gestor:/.test(pid)) return pid; } return null; }
  function prosp(id){ return tabela('prospectadores').filter(function(p){ return p.id === id; })[0]; }
  function cli(id){ return tabela('clientes').filter(function(c){ return c.id === id; })[0]; }
  function loginDe(pid){ var u = Object.keys(DB.logins).filter(function(k){ return DB.logins[k].prosp_id === pid; })[0]; return u ? Object.assign({ usuario: u }, DB.logins[u]) : null; }
  function ganhou(d){ return d.inssStatus === 'concedido' || ['procedente', 'parcial', 'acordo'].indexOf(d.resultado) >= 0; }
  function cheio(s){ return String(s || '').trim() !== ''; }
  function itemPainel(c){
    var d = c.data;
    return { id: c.id, nome: d.nome, contato: d.contato, cadastro: d.dataCadastro || String(d.criadoEm || '').slice(0, 10), tipoSegurada: d.tipoSegurada || null, crianca: d.crianca || null,
      criancaNasc: d.criancaNasc || null, requerido: cheio(d.der) || cheio(d.protocoloInss), inssStatus: d.inssStatus || null, protocolado: cheio(d.processo), audData: d.audData || null,
      audHora: d.audHora || null, online: String(d.online) === 'true', resultado: ['procedente', 'parcial', 'acordo', 'improcedente', 'extinto', 'ausente'].indexOf(d.resultado) >= 0 ? d.resultado : null,
      comparecimento: d.comparecimento || null, origem: d.origem || null, faltaDocs: d.faltaDocs || null, temPasta: cheio(d.pastaId), confirmada: cheio(d.contratoEm),
      desqualificada: d.leadStatus === 'desqualificado', liberada: ganhou(d) };
  }
  function aguardandoSentenca(d){
    if (['procedente', 'parcial', 'acordo', 'improcedente', 'extinto', 'ausente'].indexOf(d.resultado) >= 0 || d.comparecimento === 'faltou') return false;
    return d.resultado === 'aguardando' || String(d.concluso) === 'true' || (/^\d{4}-\d{2}-\d{2}/.test(d.audData || '') && d.audData.slice(0, 10) < dia(0));
  }
  function contar(lst, f){ return lst.filter(f).length; }
  function resumoParc(p, cls){
    var l = loginDe(p.id), d = p.data, minhas = cls.filter(function(c){ return c.data.responsavelId === p.id; });
    return { id: p.id, nome: d.nome || '', perfil: d.perfil || 'parceiro', tipo: d.tipo || 'pessoa', clinica: d.clinica || '', cidade: d.cidadeParc || d.regiao || '', telefone: d.telefone || '',
      usuario: l ? l.usuario : null, ativo: l ? l.ativo : false, criadoEm: d.criadoEm || '', ganho: d.semGanho !== true, comConf: +d.comConf || 0, comLib: +d.comLib || 0,
      indicacoes: minhas.length, contratos: contar(minhas, function(c){ return cheio(c.data.contratoEm); }), guiasPagas: contar(minhas, function(c){ return c.data.guiaStatus === 'paga'; }),
      concedidos: contar(minhas, function(c){ return ganhou(c.data); }), pagos: contar(minhas, function(c){ return c.data.pagamento === 'pago'; }),
      maes: minhas.map(function(m){ return { id: m.id, nome: m.data.nome, cadastro: m.data.dataCadastro || String(m.data.criadoEm || '').slice(0, 10), confirmada: cheio(m.data.contratoEm), liberada: ganhou(m.data), desqualificada: m.data.leadStatus === 'desqualificado', faltaDocs: m.data.faltaDocs || null }; }) };
  }
  function novoCliente(id, data, quem){ var c = { id: id, data: data, atualizado_em: agora() }; tabela('clientes').push(c); avisar('clientes', 'INSERT', clone(c)); historico(id, 'criado', quem, {}); salvar(); return c; }
  function mudaCliente(c, patch, quem){ var velho = clone(c); Object.assign(c.data, patch); c.atualizado_em = agora(); avisar('clientes', 'UPDATE', clone(c), velho); historico(c.id, 'alterado', quem, patch); salvar(); }
  function mudaProsp(p, patch){ var velho = clone(p); Object.assign(p.data, patch); avisar('prospectadores', 'UPDATE', clone(p), velho); salvar(); }

  var RPC = {
    minha_funcao: function(a, q){ var u = membro(q); return u && u.ativo ? u.funcao : null; },
    login_por_cpf: function(a){ var c = String(a.p_cpf || '').replace(/\D/g, ''); var u = tabela('equipe').filter(function(x){ return x.cpf === c && x.ativo; })[0]; return u ? u.email : null; },
    equipe_precisa_trocar: function(){ return false; },
    equipe_senha_trocada: function(){ return null; },
    equipe_trocar_senha: function(){ return { ok: true }; },
    equipe_definir_senha: function(){ return { ok: true }; },
    equipe_esqueci_senha: function(){ return { ok: true, ficticio: true }; },
    equipe_meu_email_recuperacao: function(){ return { ok: true }; },
    equipe_solicitar: function(a){ tabela('equipe_pedidos').push({ id: uid(), nome: a.p_nome, telefone: a.p_telefone, funcao: a.p_funcao, outra: a.p_outra, cpf: String(a.p_cpf || '').replace(/\D/g, ''), status: 'pendente', criado_em: agora() }); salvar(); avisar('equipe_pedidos', 'INSERT', {}); return { ok: true }; },
    atualizar_doc: function(a, q){
      var rows = tabela(a.p_tabela), r = rows.filter(function(x){ return x.id === a.p_id; })[0];
      if (!r) throw new Error('registro não encontrado ou sem permissão');
      var velho = clone(r); r.data = Object.assign({}, r.data, clone(a.p_campos)); r.atualizado_em = agora();
      avisar(a.p_tabela, 'UPDATE', clone(r), velho); if (a.p_tabela === 'clientes') historico(r.id, 'alterado', q, a.p_campos); salvar(); return null;
    },
    status_segredo: function(a){ var s = DB.segredos[a.p_nome]; return s ? [{ configurada: true, atualizado_em: s.em, atualizado_por: s.por, final: s.final }] : []; },
    salvar_segredo: function(a, q){ DB.segredos[a.p_nome || a.p_chave || 'x'] = { em: agora(), por: q, final: String(a.p_valor || '').slice(-4) }; salvar(); return null; },
    senha_gov_ler: function(a){ return DB.senhasGov[a.p_cliente] || null; },
    senha_gov_gravar: function(a){ DB.senhasGov[a.p_cliente] = a.p_senha; salvar(); return null; },
    senha_gov_historico: function(){ return []; },
    campo_url_equipe: function(){ return SCRIPT; },
    campo_url_status: function(){ return SCRIPT; },
    campo_salvar_url: function(){ return null; },
    campo_link: function(a){ return tokenDe(a.p_prosp); },
    campo_login_status: function(a){ var l = loginDe(a.p_prosp); return l ? { usuario: l.usuario, senha: l.senha, ativo: l.ativo, atualizado_em: l.em } : null; },
    campo_logins_lista: function(){ return Object.keys(DB.logins).map(function(u){ var l = DB.logins[u]; return { prosp_id: l.prosp_id, usuario: u, ativo: l.ativo, trocar: l.trocar }; }); },
    campo_definir_login: function(a){
      var u = String(a.p_usuario || '').trim().toLowerCase(); if (/^[0-9. -]+$/.test(u)) u = u.replace(/\D/g, '');
      if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new Error('Usuário: de 3 a 30 letras ou números, sem espaço nem acento.');
      if (String(a.p_senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
      if (DB.logins[u] && DB.logins[u].prosp_id !== a.p_prosp) throw new Error('Este usuário já é de outro prospectador.');
      Object.keys(DB.logins).forEach(function(k){ if (DB.logins[k].prosp_id === a.p_prosp && k !== u) delete DB.logins[k]; });
      DB.logins[u] = { prosp_id: a.p_prosp, ativo: true, trocar: !!a.p_provisoria, senha: a.p_senha, em: agora() }; salvar(); return u;
    },
    campo_entrar: function(a){
      var u = String(a.p_usuario || '').trim().toLowerCase(); if (/^[0-9. -]+$/.test(u)) u = u.replace(/\D/g, '');
      var l = DB.logins[u]; if (!l || !l.ativo || !a.p_senha) return { erro: 'Usuário ou senha errados.' };
      return { token: tokenDe(l.prosp_id), trocar: false };
    },
    campo_trocar_senha: function(a){ var pid = donoToken(a.p_token); if (!pid) return { erro: 'Acesso inválido. Entre de novo.' }; var l = loginDe(pid); if (l){ DB.logins[l.usuario].senha = a.p_senha; DB.logins[l.usuario].trocar = false; salvar(); } return { ok: true }; },
    gestor_app_entrar: function(a, q){ var u = membro(q); if (!u || !u.ativo || (u.funcao !== 'admin' && u.cargo !== 'supervisao')) return { erro: 'Este acesso é só para gestores e para a Supervisão geral.' }; return { ok: true, token: tokenDe('gestor:' + u.email), nome: u.nome }; },
    campo_quem: function(a){
      var pid = donoToken(a.p_token); if (!pid) return null;
      var p = prosp(pid), d = p ? p.data : {}, g = /^gestor:/.test(pid) ? membro(pid.slice(7)) : null;
      return { prospId: pid, nome: d.nome || (g && g.nome) || '', perfil: d.perfil || 'parceiro', tambemParceiro: d.tambemParceiro === true, temGanho: d.semGanho !== true,
        tipo: d.tipo || 'pessoa', clinica: d.clinica || '', regiaoId: d.regiaoId || '', envioUrl: SCRIPT,
        cadastros: tabela('clientes').filter(function(c){ return c.data.responsavelId === pid && c.data.origem === 'campo'; }).slice(0, 60).map(function(c){
          var x = c.data; return { nome: x.nome, em: x.criadoEm, etapa: cheio(x.processo) ? (x.audData ? 'audiencia' : 'justica') : (cheio(x.der) || cheio(x.protocoloInss)) ? 'inss' : 'sem_requerimento' }; }) };
    },
    campo_painel: function(a){
      var pid = donoToken(a.p_token); if (!pid) return null;
      return { atualizado: agora(), clientes: tabela('clientes').filter(function(c){ return c.data.responsavelId === pid && !aguardandoSentenca(c.data); })
        .map(itemPainel).sort(function(x, y){ return String(x.nome).localeCompare(String(y.nome)); }) };
    },
    prosp_painel: function(a){
      var me = donoToken(a.p_token); if (!me) return null; var cls = tabela('clientes');
      return { atualizado: agora(), parceiros: tabela('prospectadores').filter(function(p){ return p.data.prospectadorId === me; }).map(function(p){ return resumoParc(p, cls); }) };
    },
    gestor_painel: function(a){
      var pid = donoToken(a.p_token); if (!pid || !/^gestor:/.test(pid)) return null; var em = pid.slice(7), g = membro(em); if (!g) return null;
      var ps = tabela('prospectadores'), cls = tabela('clientes');
      var tudo = g.cargo === 'supervisao';   // Supervisão geral vê a rede inteira (SQL 65)
      var l1 = ps.filter(function(p){ return String(p.data.gestorEmail || (/^gestor:/.test(p.data.criadoPor || '') ? p.data.criadoPor.slice(7) : '')).toLowerCase() === em || (tudo && !p.data.prospectadorId); });
      var ids1 = l1.map(function(p){ return p.id; });
      var l2 = ps.filter(function(x){ return ids1.indexOf(x.data.prospectadorId) >= 0 && ids1.indexOf(x.id) < 0; });
      var dono = {}; l1.forEach(function(p){ dono[p.id] = p.id; }); l2.forEach(function(p){ dono[p.id] = p.data.prospectadorId; });
      var cl = cls.filter(function(c){ return dono[c.data.responsavelId] || String(c.data.criadoPorEmail || '').toLowerCase() === em || c.data.responsavelId === pid; });
      return { atualizado: agora(), nome: g.nome,
        parceiros: l1.map(function(p){ var r = resumoParc(p, cls); r.parceirosQtd = l2.filter(function(x){ return x.data.prospectadorId === p.id; }).length;
          r.rede = l2.filter(function(x){ return x.data.prospectadorId === p.id; }).map(function(x){ return resumoParc(x, cls); }); return r; }),
        clientes: cl.map(function(c){ var it = itemPainel(c); it.arquivada = String(c.data.arquivado) === 'true'; it.resp = c.data.responsavelId; it.dono = dono[c.data.responsavelId] || null;
          var pr = prosp(c.data.responsavelId); it.parceiro = pr ? (pr.data.clinica || pr.data.nome) : null; var pd = prosp(it.dono); it.prospectador = pd ? pd.data.nome : null; return it; }) };
    },
    campo_cadastro_rapido: function(a){
      var pid = donoToken(a.p_token); if (!pid) return { erro: 'Acesso inválido. Entre de novo.' };
      var nm = String(a.p_nome || '').trim().replace(/\s+/g, ' '); if (nm.length < 3) return { erro: 'Informe o nome da mãe.' };
      var d = String(a.p_contato || '').replace(/\D/g, ''); if (d.length !== 10 && d.length !== 11) return { erro: 'Informe o WhatsApp com DDD.' };
      var id = 'rapido-' + a.p_envio; if (cli(id)) return { ok: true, id: id };
      var g = /^gestor:/.test(pid) ? membro(pid.slice(7)) : null, f = '(' + d.slice(0, 2) + ') ' + (d.length === 11 ? d.slice(2, 7) + '-' + d.slice(7) : d.slice(2, 6) + '-' + d.slice(6));
      var dt = { nome: nm, contato: f, cadastroRapido: true, fatoGerador: 'gestante', responsavelId: pid, origem: 'rapido', criadoEm: agora(), dataCadastro: dia(0), atualizadoEm: agora() };
      if (g){ dt.criadoPorEmail = g.email; dt.criadoPorNome = g.nome; }
      novoCliente(id, dt, 'aplicativo (teste)'); return { ok: true, id: id };
    },
    campo_completar_dados: function(a){
      var pid = donoToken(a.p_token); if (!pid) return { erro: 'Acesso inválido. Entre de novo.' };
      var c = cli(a.p_cliente); if (!c) return { erro: 'Cliente não encontrada.' };
      var e = a.p_endereco || {}, patch = {};
      if (e.rua || e.cep) patch.endereco = [e.rua, e.numero, e.complemento, e.bairro, [e.cidade, e.uf].filter(Boolean).join('/'), e.cep ? 'CEP ' + e.cep : ''].filter(Boolean).join(', ');
      if (a.p_senha_gov) DB.senhasGov[c.id] = a.p_senha_gov;
      if (a.p_qualif) Object.assign(patch, { qualificacao: a.p_qualif });
      mudaCliente(c, patch, 'aplicativo (teste)'); return { ok: true };
    },
    campo_perfil: function(a){ var pid = donoToken(a.p_token), p = prosp(pid); return p ? { apelido: p.data.apelido || '', foto: p.data.fotoPerfil || '' } : null; },
    campo_perfil_salvar: function(a){ var p = prosp(donoToken(a.p_token)); if (!p) return { erro: 'Acesso inválido. Entre de novo.' }; var m = {}; if (a.p_apelido != null) m.apelido = a.p_apelido; if (a.p_foto != null) m.fotoPerfil = a.p_foto; mudaProsp(p, m); return { ok: true }; },
    campo_recebimentos: function(a){ return donoToken(a.p_token) ? { pagamentos: [] } : null; },
    prosp_ativar: function(a){ var p = prosp(a.p_parceiro); if (!p) return { erro: 'Este parceiro não é seu.' }; mudaProsp(p, { ativo: a.p_ativo !== false }); var l = loginDe(p.id); if (l){ DB.logins[l.usuario].ativo = a.p_ativo !== false; salvar(); } return { ok: true }; },
    prosp_definir_ganho: function(a){ var p = prosp(a.p_parceiro); if (!p) return { erro: 'Este parceiro não é seu.' }; mudaProsp(p, { semGanho: !a.p_ganho, comConf: +a.p_conf || 0, comLib: +a.p_lib || 0 }); return { ok: true }; },
    prosp_trocar_senha: function(a){ var l = loginDe(a.p_parceiro); if (l){ DB.logins[l.usuario].senha = a.p_senha; salvar(); } return { ok: true }; },
    prosp_criar_parceiro: function(a){ return RPC.gestor_criar_parceiro(a); },
    gestor_criar_parceiro: function(a){
      var pid = donoToken(a.p_token); if (!pid) return { erro: 'Acesso inválido. Entre de novo.' };
      var u = String(a.p_usuario || '').trim().toLowerCase(); if (/^[0-9. -]+$/.test(u)) u = u.replace(/\D/g, '');
      if (String(a.p_nome || '').trim().length < 3) return { erro: 'Informe o nome do parceiro.' };
      if (!/^[a-z0-9._-]{3,30}$/.test(u)) return { erro: 'Usuário: de 3 a 30 letras ou números, sem espaço nem acento.' };
      if (String(a.p_senha || '').length < 6) return { erro: 'A senha precisa ter pelo menos 6 caracteres.' };
      if (DB.logins[u]) return { erro: 'Este usuário já existe. Escolha outro.' };
      var novo = uid(), tp = a.p_tipo === 'clinica' ? 'clinica' : 'pessoa', g = /^gestor:/.test(pid);
      var d = { nome: String(a.p_nome).trim(), tipo: tp, clinica: tp === 'clinica' ? String(a.p_clinica || '').trim() : '', regiao: String(a.p_cidade || '').trim(), regiaoId: 'AM',
        telefone: String(a.p_telefone || '').trim(), ativo: true, semGanho: a.p_ganho === false, comConf: +a.p_com_conf || 0, comLib: +a.p_com_lib || 0, criadoEm: agora(), atualizadoEm: agora(), criadoPor: pid };
      if (g) d.gestorEmail = pid.slice(7); else d.prospectadorId = pid;
      var p = { id: novo, data: d, atualizado_em: agora() }; tabela('prospectadores').push(p); avisar('prospectadores', 'INSERT', clone(p));
      DB.logins[u] = { prosp_id: novo, ativo: true, trocar: true, senha: a.p_senha, em: agora() }; salvar();
      return { ok: true, id: novo, usuario: u };
    },
    push_registrar: function(){ return { ok: true }; },
    push_remover: function(){ return { ok: true }; }
  };
  function rpc(req, url, corpo){
    var nome = url.pathname.split('/').pop(), f = RPC[nome];
    if (!f){ console.warn('[modo fictício] função sem imitação: ' + nome); return resposta(null); }
    try { var v = f(corpo || {}, quemLogado(req)); return resposta(v === undefined ? null : v); }
    catch(e){ return erro(e.message || String(e), 400); }
  }

  /* ---------- login (auth) ---------- */
  function auth(req, url, corpo){
    var p = url.pathname.replace(/^.*\/auth\/v1\//, ''), g = url.searchParams.get('grant_type');
    if (p === 'token' && g === 'password'){
      var em = String(corpo.email || '').toLowerCase(), u = membro(em);
      if (!u || !u.ativo || !corpo.password) return resposta({ error: 'invalid_grant', error_description: 'Invalid login credentials', code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
      return resposta(sessao(em));
    }
    if (p === 'token' && g === 'refresh_token'){
      var rt = String(corpo.refresh_token || ''); var e2 = ''; try { e2 = JSON.parse(atob(rt.replace(/^fic\./, '').replace(/-/g, '+').replace(/_/g, '/'))).email; } catch(x){}
      if (!e2) return resposta({ error: 'invalid_grant', error_description: 'Invalid Refresh Token', code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }, 400);
      return resposta(sessao(e2));
    }
    if (p === 'user'){ var q = quemLogado(req); if (!q) return resposta({ code: 401, msg: 'no session' }, 401); return resposta(usuario(q)); }
    if (p === 'logout') return resposta(undefined, 204);
    if (p === 'signup') return resposta({ code: 400, msg: 'Modo fictício: use um dos logins de teste.', error_code: 'signup_disabled' }, 400);
    if (p === 'recover' || p === 'otp' || p === 'resend') return resposta({});
    if (p === 'settings') return resposta({ external: { email: true }, disable_signup: true });
    return resposta({});
  }

  /* ---------- Google Apps Script (Drive, contrato, envio do aplicativo) ---------- */
  function appsScript(corpo){
    var a = corpo && corpo.acao;
    if (a === 'fechar'){
      var pid = donoToken(corpo.token), id = 'campo-' + corpo.envio;
      if (pid && !cli(id)){
        var g = /^gestor:/.test(pid) ? membro(pid.slice(7)) : null, ag = agora();
        var d = { nome: corpo.cliente || 'Cliente sem nome (conferir)', cpf: corpo.cpf || undefined, contato: corpo.contato, cidade: corpo.cidade, cidadeUf: corpo.cidadeUf,
          tipoSegurada: corpo.tipoSegurada || undefined, fatoGerador: corpo.fatoGerador || 'parto', crianca: corpo.crianca || undefined, criancaNasc: corpo.criancaNasc || undefined, dpp: corpo.dpp || undefined,
          campoDocs: corpo.docs, campoLocal: corpo.local, faltaDocs: corpo.faltam && corpo.faltam.length ? corpo.faltam : undefined, responsavelId: pid, origem: 'campo', conferirDados: true,
          contrato: { doc: 'FICTICIO-' + corpo.envio, status: 'assinado', assinadoEm: ag, geradoEm: ag }, fluxo: 'novo', criadoEm: ag, atualizadoEm: ag, dataCadastro: dia(0),
          pastaId: 'pasta-ficticia', pastaUrl: '#pasta-ficticia' };
        if (g){ d.criadoPorEmail = g.email; d.criadoPorNome = g.nome; }
        Object.keys(d).forEach(function(k){ if (d[k] === undefined) delete d[k]; });
        novoCliente(id, d, 'aplicativo (teste)');
      }
      return { ok: true, id: id };
    }
    if (a === 'contrato') return { ok: true, semZapsign: true };
    if (a === 'contratoStatus') return { ok: true, assinado: true, procAssinado: true };
    if (a === 'conferirDocs') return { ok: true, tem: { procuracao: true, rg: true, cpf: true, certidao: true, residencia: true, autodeclaracao: false, rural: false, ctps: false } };
    if (a === 'lerPasta') return { ok: true, dados: { observacao: 'Leitura fictícia (modo de teste)', tem: {} } };
    if (a === 'pasta') return { ok: true, pastaId: 'pasta-ficticia', pastaUrl: '#pasta-ficticia', id: 'pasta-ficticia', url: '#pasta-ficticia' };
    return { ok: true, ficticio: true };
  }

  /* ---------- troca o fetch ---------- */
  window.fetch = function(entrada, op){
    var req;
    try { req = new Request(entrada, op); } catch(e){ return realFetch(entrada, op); }
    var url = new URL(req.url, location.href);
    var ehBanco = req.url.indexOf(BASE) === 0 || /\.supabase\.co$/i.test(url.hostname);
    var ehScript = /(^|\.)script\.google(usercontent)?\.com$/i.test(url.hostname);
    if (!ehBanco && !ehScript) return realFetch(entrada, op);
    var lerCorpo = req.method === 'GET' || req.method === 'HEAD' ? Promise.resolve('') : req.clone().text();
    return lerCorpo.then(function(txt){
      var corpo = null; try { corpo = txt ? JSON.parse(txt) : null; } catch(e){ corpo = txt; }
      return new Promise(function(ok){ setTimeout(ok, 60 + Math.random() * 120); }).then(function(){   // um pequeno atraso, como na internet
        if (ehScript) return resposta(appsScript(corpo || {}));
        if (!/^https:\/\/ficticio\.invalid/.test(BASE) && /\.supabase\.co$/i.test(url.hostname) && req.url.indexOf(BASE) !== 0) return erro('Modo fictício: chamada a outro banco bloqueada', 403);
        var p = url.pathname;
        if (/\/rest\/v1\/rpc\//.test(p)) return rpc(req, url, corpo);
        if (/\/rest\/v1\//.test(p)) return rest(req, url, corpo);
        if (/\/auth\/v1\//.test(p)) return auth(req, url, corpo || {});
        if (/\/functions\/v1\//.test(p)) return resposta({ ok: true, ficticio: true, aviso: 'Modo de teste: nada foi enviado (WhatsApp, tribunal e integrações ficam desligados).', conexoes: [], lista: [] });
        if (/\/storage\/v1\//.test(p)) return resposta({ Key: 'ficticio', path: 'ficticio' });
        return resposta({});
      });
    });
  };

  /* ---------- Supabase: tempo real imitado ---------- */
  function ligarCliente(sb){
    sb.channel = function(nome){
      var meus = [], ch = {
        on: function(tipo, filtro, fn){ if (tipo === 'postgres_changes' && filtro && filtro.table) meus.push({ t: filtro.table, fn: fn }); return ch; },
        subscribe: function(cb){ meus.forEach(function(o){ ouvintes.push(o); }); setTimeout(function(){ cb && cb('SUBSCRIBED'); }, 30); return ch; },
        unsubscribe: function(){ ouvintes = ouvintes.filter(function(o){ return meus.indexOf(o) < 0; }); return Promise.resolve('ok'); },
        send: function(){ return Promise.resolve('ok'); }
      };
      return ch;
    };
    sb.removeChannel = function(ch){ return ch && ch.unsubscribe ? ch.unsubscribe() : Promise.resolve('ok'); };
    sb.removeAllChannels = function(){ ouvintes = []; return Promise.resolve([]); };
    return sb;
  }
  if (window.supabase && window.supabase.createClient){
    var criar = window.supabase.createClient;
    window.supabase.createClient = function(){ return ligarCliente(criar.apply(this, arguments)); };
  }

  /* ---------- selo de TESTE ---------- */
  function selo(){
    if (document.getElementById('fic-selo')) return;
    var cs = document.createElement('style');
    cs.textContent = '#fic-selo{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:2147483646;font:600 11px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
      '#fic-selo>button{all:unset;cursor:pointer;display:block;background:#d9480f;color:#fff;padding:10px 5px;border-radius:0 8px 8px 0;writing-mode:vertical-rl;transform:rotate(180deg);letter-spacing:.08em;box-shadow:0 2px 8px rgba(0,0,0,.25)}' +
      '#fic-painel{position:absolute;left:30px;top:50%;transform:translateY(-50%);width:270px;max-width:80vw;background:#111;color:#fff;border-radius:12px;padding:14px;box-shadow:0 8px 30px rgba(0,0,0,.35);font-weight:400;font-size:12.5px;line-height:1.45}' +
      '#fic-painel b{color:#ffb38a}#fic-painel code{background:#333;padding:1px 4px;border-radius:4px;font-size:12px}#fic-painel ul{margin:6px 0 10px;padding-left:16px}' +
      '#fic-painel .fic-bt{all:unset;cursor:pointer;display:inline-block;margin:4px 6px 0 0;background:#333;color:#fff;padding:6px 10px;border-radius:8px}#fic-painel .fic-bt:hover{background:#555}#fic-painel .fic-on{background:#d9480f}';
    document.head.appendChild(cs);
    var s = document.createElement('div'); s.id = 'fic-selo';
    s.innerHTML = '<button type="button" title="Ambiente de teste">TESTE · dados fictícios</button>';
    s.firstChild.onclick = function(){
      var p = document.getElementById('fic-painel'); if (p){ p.remove(); return; }
      p = document.createElement('div'); p.id = 'fic-painel';
      var lista = NO_APP ? PERFIS_APP : PERFIS_SISTEMA, atual = NO_APP ? perfilApp() : perfilSistema();
      p.innerHTML = '<b>AMBIENTE DE TESTE</b><br>Dados inventados, guardados só neste navegador. Nada vai para o sistema real, o Drive, o WhatsApp ou o ZapSign.' +
        '<br><br><b>Ver como</b> (entra direto, sem senha):<div>' + lista.map(function(x){ return '<button type="button" class="fic-bt' + (x[0] === atual ? ' fic-on' : '') + '" data-perfil="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><br>' +
        (NO_APP ? '<a href="index.html" style="color:#ffb38a">Abrir o sistema</a>' : '<a href="campo.html" style="color:#ffb38a">Abrir o aplicativo</a>') + '<br>' +
        '<button type="button" class="fic-bt" id="fic-zerar">Zerar dados</button><button type="button" class="fic-bt" id="fic-fechar">Fechar</button>';
      Array.prototype.forEach.call(p.querySelectorAll('[data-perfil]'), function(b){ b.onclick = function(){ if (NO_APP) entrarApp(b.dataset.perfil); else entrarSistema(b.dataset.perfil); location.reload(); }; });
      s.appendChild(p);
      p.querySelector('#fic-fechar').onclick = function(){ p.remove(); };
      p.querySelector('#fic-zerar').onclick = function(){ if (!confirm('Apagar as mudanças feitas no teste e voltar aos dados iniciais?')) return; localStorage.removeItem(CHAVE); location.reload(); };
    };
    document.body.appendChild(s);
    if (!/^\[TESTE\]/.test(document.title)) document.title = '[TESTE] ' + document.title;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', selo); else selo();
  window.NASCER_FICTICIO = { zerar: function(){ localStorage.removeItem(CHAVE); location.reload(); }, dados: function(){ return DB; } };
  console.info('%c[modo fictício] ambiente de teste: dados inventados, nada vai para o banco real', 'color:#d9480f;font-weight:bold');
})();
