/* =====================================================================
   CONSULTÓRIO DRA. DALILA SOARES
   Consultas (cada uma é a receita), pacientes e responsáveis, tabela de preços.
   Carregado por último: substitui as telas de cadastro e o menu do Finanças B&B.
   ===================================================================== */
const TIPOS_CONS = {primeira:'Primeira consulta', puericultura:'Puericultura', retorno:'Retorno', cortesia:'Cortesia'};
const TIPOS_PRECO = ['primeira','puericultura','retorno']; // cortesia é sempre sem custo
const ATEND = {particular:'Particular', cartao_serra:'Cartão Serra'};
// desconto que a secretária pode dar a paciente de outro convênio
const DESC_CONV_MAX = 50;
const CONVENIOS = ['Unimed','Bradesco Saúde','SulAmérica','Amil','Cassi','Cemig Saúde','Geap','Saúde Caixa','Postal Saúde','Hapvida','NotreDame Intermédica','Ipsemg','Porto Seguro Saúde'];
// conferência do número: não consulta a operadora, só barra números claramente inválidos
const validaCarteirinha = c => { if(!c) return 'Informe o número da carteirinha.';
  if(c.length < 6 || c.length > 20) return 'Número da carteirinha inválido: confira os dígitos (entre 6 e 20 números).';
  if(/^(\d)\1+$/.test(c)) return 'Número da carteirinha inválido: todos os dígitos iguais.';
  if('01234567890123456789'.includes(c) || '98765432109876543210'.includes(c)) return 'Número da carteirinha inválido: sequência.';
  return ''; };
const convTxt = l => l.convenio ? ` · ${esc(l.convenio)} (desc. ${brl(l.desconto||0)})` : '';
const FORMAS_CONS = ['Pix','Dinheiro','Cartão de débito','Cartão de crédito','Transferência'];
const PARENTESCOS = ['mãe','pai','avó','avô','tia','tio','madrasta','padrasto','tutora','tutor','irmã','irmão','outro'];
const ORIGENS_CONS = ['Indicação de outro paciente','Indicação de médico','Maternidade / hospital','Instagram','Google','Cartão Serra','Já era paciente','Outro'];

/* ---------- menu: só o que o consultório usa ---------- */
NAV.splice(0, NAV.length,
  {id:'painel', t:'Painel'},
  {id:'consultas', t:'Consultas'},
  {id:'pacientes', t:'Pacientes e responsáveis'},
  {id:'pendentes', t:'A receber'},
  {id:'notas', t:'Notas fiscais'},
  {id:'relatorios', t:'Relatórios'},
  {sep:'Gestão'},
  {id:'config', t:'Tabela de preços'});
// uma área só: sem a divisão Financeiro / Clientes
window.abrirCliente = id => { S.cliAtual=id; S.view='paciente'; render(); window.scrollTo(0,0); };
const montarMenu = () => { const ver = ehDono() || pode('consultas','relatorios');
  NAV.splice(0, NAV.length, ...[
    ver && {id:'painel', t:'Painel'},
    {id:'consultas', t:'Consultas'},
    typeof prontVer==='function' && prontVer() && {id:'atendimentos', t:'Prontuário'},
    {id:'pacientes', t:'Pacientes e responsáveis'},
    ver && {id:'notas', t:'Notas fiscais'},
    ver && {id:'relatorios', t:'Relatórios'},
    {sep:'Gestão'},
    {id:'config', t:'Tabela de preços'}].filter(Boolean));
  if(!ver && ['painel','relatorios','notas'].includes(S.view)) S.view='consultas'; };
const _renderOrig = render;
render = () => { S.area='fin'; montarMenu(); if(S.view==='usuarios' && !ehDono()) S.view='consultas'; if(S.view && S.view.startsWith('p_')) S.view = S.view==='p_cliente' ? 'paciente' : 'pacientes';
  _renderOrig();
  if(S.view==='usuarios'){ $('#periodoBox').classList.add('hidden'); $('#title').textContent='Usuários';
    document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on', a.dataset.v==='painel'));
    const b=$('#btnNovo'); b.textContent='+ Usuário'; b.onclick=()=>formMembro(); }
  if(['pacientes','paciente'].includes(S.view)){ $('#periodoBox').classList.add('hidden');
    if(S.view==='paciente') $('#title').textContent = byId(S.clientes,S.cliAtual)?.nome || 'Cadastro';
    document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on', a.dataset.v==='pacientes'));
    const b=$('#btnNovo'), c=S.view==='paciente'&&byId(S.clientes,S.cliAtual);
    if(c && ehPaciente(c)){ b.textContent='+ Consulta'; b.onclick=()=>formConsulta(null,{cliente_id:c.id}); }
    else if(c){ b.textContent='+ Paciente'; b.onclick=()=>formPaciente(null,null,{representante_id:c.id}); }
    else { b.textContent=PQ.aba==='resp'?'+ Responsável':'+ Paciente'; b.onclick=()=>PQ.aba==='resp'?formResponsavel():formPaciente(); } } };

/* ---------- configuração (tabela de preços), guardada no cadastro do consultório ---------- */
const _carregarPrefsOrig = carregarPrefs;
carregarPrefs = async () => { await _carregarPrefsOrig();
  try{ const r = await sb.from('escritorio').select('config').maybeSingle(); S.cfgCons = r.data?.config || {}; }catch(e){ S.cfgCons = {}; }
  if(ehDono()){ try{ const r = await sb.from('consultas_excluidas').select('id',{count:'exact',head:true}); S.nExcluidas = r.count || 0; }catch(e){ S.nExcluidas = 0; } }
  try{ const r = await sb.from('nfse_emissoes').select('lancamento_id,cancel_status').eq('status','emitida'); S.nfSisIds = new Set((r.data||[]).filter(x=>x.cancel_status!=='cancelada').map(x=>x.lancamento_id)); }catch(e){ S.nfSisIds = new Set(); } };
const prazoRetorno = () => Number(S.cfgCons?.prazo_retorno) || 30;
const precoTabela = (tipo, at) => { const v = S.cfgCons?.precos?.[at||'particular']?.[tipo]; return v === '' || v == null ? null : Number(v); };

/* ---------- auxiliares ---------- */
const ehPaciente = c => c && (c.perfil ? c.perfil === 'paciente' : !!c.representante_id);
const listaPacientes = () => S.clientes.filter(ehPaciente).sort(porNome);
const responsaveis = () => S.clientes.filter(c => !ehPaciente(c)).sort(porNome);
const respsDoPac = p => { if(!p) return []; const out = [];
  if(p.representante_id && byId(S.clientes,p.representante_id)) out.push({c:byId(S.clientes,p.representante_id), par:p.representante_qualidade||'', principal:true});
  (Array.isArray(p.responsaveis_extra)?p.responsaveis_extra:[]).forEach(x => { const c=byId(S.clientes,x.id); if(c && !out.some(o=>o.c.id===c.id)) out.push({c, par:x.parentesco||'', principal:false}); });
  return out; };
const pacsDoResp = id => S.clientes.filter(p => ehPaciente(p) && (p.representante_id===id || (p.responsaveis_extra||[]).some(x=>x.id===id))).sort(porNome);
const consultas = () => S.lanc.filter(l => l.consulta_tipo);
const consDoPac = id => consultas().filter(l => l.cliente_id===id).sort((a,b)=>(b.data+(b.consulta_hora||'')).localeCompare(a.data+(a.consulta_hora||'')));
const tomadorDe = l => byId(S.clientes, l.tomador_id) || repDeCli(byId(S.clientes,l.cliente_id)) || byId(S.clientes,l.cliente_id);
const hhmm = t => t ? String(t).slice(0,5) : '';
const pillSit = l => l.pago ? (Number(l.valor)>0 ? '<span class="pill ok">Pago</span>' : `<span class="pill neu">${l.consulta_tipo==='cortesia'?'Cortesia':'Sem custo'}</span>`) : (l.data<hoje() ? '<span class="pill late">A receber</span>' : '<span class="pill wait">A receber</span>');
const pillNf = l => l.nf_emitida ? `<a class="pill ok" style="cursor:pointer;text-decoration:none" title="Baixar a nota${l.nf_emitida_em?' · emitida em '+fdh(l.nf_emitida_em):''}" onclick="event.stopPropagation();baixarDanfse('${l.id}')">NF ${esc(l.nf_numero||'')}</a>`
  : nfPendente(l) ? `<a class="pill" style="cursor:pointer;text-decoration:none;background:#fff4e0;color:#9a5b00;font-weight:700" onclick="event.stopPropagation();emitirNfse('${l.id}')">emitir NF</a>` : '';
// último atendimento cobrado (primeira consulta ou puericultura) antes desta data
const ultimaCobrada = (pacId, data, ignorar) => consultas().filter(l => l.cliente_id===pacId && l.id!==ignorar && !['retorno','cortesia'].includes(l.consulta_tipo) && Number(l.valor)>0 && l.data<=data).sort((a,b)=>b.data.localeCompare(a.data))[0];
const diasEntreD = (a,b) => Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/86400000);

/* ---------- botão principal e abertura de lançamentos de consulta ---------- */
const _formLancOrig = window.formLanc;
window.formLanc = (id, pre={}) => { const l = id && byId(S.lanc,id);
  if(l && l.consulta_tipo) return formConsulta(id);
  if(!id && !pre.tipo) return formConsulta();
  return _formLancOrig(id, pre); };

/* =====================================================================
   CONSULTAS
   ===================================================================== */
/* totais e métricas de faturamento: só titular ou quem tiver a permissão de gerente */
const verTotais = () => ehDono() || pode('consultas','relatorios');
// autorização temporária da titular para a secretária lançar consultas de dias anteriores
const retroLib = () => { const t = S.membro?.permissoes?.consultas?.retro_ate; return !ehDono() && !!t && new Date(t) > new Date(); };
const retroAte = () => new Date(S.membro.permissoes.consultas.retro_ate).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const CQ = {preset:'mes', de:'', ate:'', tipo:'', atend:'', sit:'', forma:'', nf:'', busca:''};
const CQ0 = JSON.parse(JSON.stringify(CQ));
VIEWS.consultas = () => {
  const [de, ate] = periodoPreset(CQ.preset, CQ);
  const b = CQ.busca.trim();
  let L = consultas().filter(l => l.data>=de && l.data<=ate);
  if(CQ.tipo) L = L.filter(l => l.consulta_tipo===CQ.tipo);
  if(CQ.atend) L = L.filter(l => (l.atendimento||'particular')===CQ.atend);
  if(CQ.forma) L = L.filter(l => (l.forma_pagamento||'')===CQ.forma);
  if(CQ.sit==='pago') L = L.filter(l => l.pago && Number(l.valor)>0); else if(CQ.sit==='aberto') L = L.filter(l => !l.pago); else if(CQ.sit==='zero') L = L.filter(l => Number(l.valor)===0);
  if(CQ.nf==='pend') L = L.filter(nfPendente); else if(CQ.nf==='emitida') L = L.filter(l => l.nf_emitida);
  if(b) L = L.filter(l => buscaOk(nomeCliPuro(l.cliente_id)+' '+(tomadorDe(l)?.nome||'')+' '+(l.obs||'')+' '+(l.nf_numero||''), b));
  L.sort((a,c) => (c.data+(c.consulta_hora||'')).localeCompare(a.data+(a.consulta_hora||'')));
  // secretária: sem filtros nem períodos; vê as consultas de hoje, as notas pendentes e, pela busca, as consultas de um paciente
  const tot = verTotais(); let avisoSec = '';
  if(!tot){ const bq = b.length>=3;
    L = consultas().filter(l => bq ? buscaOk(nomeCliPuro(l.cliente_id)+' '+(tomadorDe(l)?.nome||'')+' '+(l.nf_numero||''), b) : (l.data===hoje() || nfPendente(l)))
      .sort((a,c) => c.data.localeCompare(a.data)).slice(0, bq ? 20 : 200);
    avisoSec = (bq ? 'Consultas encontradas para a busca (até 20).' : b ? 'Digite pelo menos 3 letras do nome do paciente ou do responsável.' : 'Consultas de hoje e notas pendentes. Para ver as consultas de um paciente, busque pelo nome.'); }
  const sum = a => a.reduce((s,l)=>s+Number(l.valor),0);
  const porTipo = Object.keys(TIPOS_CONS).map(k => `${TIPOS_CONS[k]}: <b>${L.filter(l=>l.consulta_tipo===k).length}</b>`).join(' · ');
  const nAt = Object.keys(CQ).filter(k => k!=='busca' && k!=='preset' && k!=='de' && k!=='ate' && CQ[k]!==CQ0[k]).length;
  const sel = (k, opts, ph) => `<select onchange="CQ['${k}']=this.value;VIEWS.consultas()"><option value="">${ph}</option>${opts.map(([v,t])=>`<option value="${esc(v)}" ${CQ[k]===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  $('#view').innerHTML = `
  ${tot?`<div class="grid g4" style="margin-bottom:14px">
    <div class="card kpi">${kpiHtml('Consultas', L.length, porTipo)}</div>
    <div class="card kpi">${kpiHtml('Faturado', brl(sum(L)), L.filter(l=>Number(l.valor)>0).length+' consulta(s) cobrada(s)')}</div>
    <div class="card kpi">${kpiHtml('Valor médio', brl(L.filter(l=>Number(l.valor)>0).length?sum(L)/L.filter(l=>Number(l.valor)>0).length:0), 'por consulta cobrada')}</div>
    <div class="card kpi">${kpiHtml('Notas pendentes', L.filter(nfPendente).length, 'pagas e sem nota')}</div>
  </div>`:''}
  <div class="filters"><input placeholder="Buscar paciente, responsável, nº da nota..." value="${esc(CQ.busca)}" data-fid="cqB" oninput="CQ.busca=this.value;clearTimeout(window._cqT);window._cqT=setTimeout(()=>{VIEWS.consultas();const i=document.querySelector('[data-fid=cqB]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},250)" style="min-width:280px">
    <span class="grow"></span>${ehDono()?`<button class="btn" onclick="verExcluidas()">Excluídas pela secretária${S.nExcluidas?' ('+S.nExcluidas+')':''}</button>`:''}${ehDono()||pode('consultas','exportar')?'<button class="btn" onclick="exportarConsultas()">Exportar Excel</button>':''}<button class="btn pri" onclick="formConsulta()">+ Consulta</button></div>
  ${!tot?`<p class="muted" style="margin:0 0 10px">${avisoSec}</p>`:caixaFiltros('cons', `<div class="card no-print" style="margin-bottom:14px"><div class="filters" style="margin:0">
    <select onchange="CQ.preset=this.value;render()">${[['mes','Mês selecionado'],['mesant','Mês anterior'],['tri','Trimestre'],['sem','Semestre'],['ano','Ano'],['12m','Últimos 12 meses'],['tudo','Todo o período'],['pers','Personalizado']].filter(([v])=>tot||['mes','mesant','pers'].includes(v)).map(([v,t])=>`<option value="${v}" ${CQ.preset===v?'selected':''}>${t}</option>`).join('')}</select>
    ${CQ.preset==='pers'?`<input type="date" value="${de}" onchange="CQ.de=this.value;VIEWS.consultas()"> <span class="muted">a</span> <input type="date" value="${ate}" onchange="CQ.ate=this.value;VIEWS.consultas()">`:''}
    ${sel('tipo', Object.entries(TIPOS_CONS), 'Todos os tipos')}
    ${sel('atend', Object.entries(ATEND), 'Particular e Cartão Serra')}
    ${sel('sit', [['pago','Pagas'],['zero','Sem custo (retorno ou cortesia)']], 'Qualquer situação')}
    ${sel('forma', FORMAS_CONS.map(f=>[f,f]), 'Qualquer forma de pagamento')}
    ${sel('nf', [['pend','Nota pendente'],['emitida','Com nota']], 'Com e sem nota')}
    <button class="btn" onclick="Object.assign(CQ,JSON.parse(JSON.stringify(CQ0)),{busca:CQ.busca});render()">Limpar filtros</button></div></div>`, nAt)}
  <div class="card" style="padding:0"><div class="tbl-wrap" style="max-height:70vh"><table id="tblCons"><thead><tr><th>Data</th><th>Paciente</th><th>Tipo</th><th>Atendimento</th><th>Nota em nome de</th><th>Pagamento</th><th class="num">Valor</th><th>Situação</th><th></th></tr></thead><tbody>
  ${L.map(l => { const p=byId(S.clientes,l.cliente_id), t=tomadorDe(l);
    return `<tr style="cursor:pointer" onclick="formConsulta('${l.id}')"><td>${fdata(l.data)}</td>
    <td><b>${esc(p?.nome||'(paciente excluído)')}</b>${p?.nascimento?'<br><span class="muted" style="font-size:12px">'+idadeTxt(p.nascimento)+'</span>':''}</td>
    <td>${TIPOS_CONS[l.consulta_tipo]}</td><td>${ATEND[l.atendimento||'particular']}${convTxt(l)}</td><td>${esc(t?.nome||'')}</td><td>${esc(l.forma_pagamento||'')}</td>
    <td class="num">${brl(l.valor)}</td><td>${pillSit(l)} ${pillNf(l)}</td>
    <td class="num no-print">${!l.pago&&(ehDono()||l.data>=hoje())?`<button class="btn sm" onclick="event.stopPropagation();baixar('${l.id}')">Receber</button>`:''}</td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">Nenhuma consulta neste período.</td></tr>'}
  </tbody>${L.length&&tot?`<tfoot><tr><td colspan="6"><b>Total</b></td><td class="num"><b>${brl(sum(L))}</b></td><td colspan="2"></td></tr></tfoot>`:''}</table></div></div>`;
  window._consFiltradas = L;
};
window.exportarConsultas = () => {
  const rows = (window._consFiltradas||[]).map(l => { const p=byId(S.clientes,l.cliente_id), t=tomadorDe(l);
    return {Data:fdata(l.data), Paciente:p?.nome||'', Nascimento:fdata(p?.nascimento||''), Tipo:TIPOS_CONS[l.consulta_tipo], Atendimento:ATEND[l.atendimento||'particular'],
      'Nota em nome de':t?.nome||'', 'CPF do tomador':t?.documento||'', 'Forma de pagamento':l.forma_pagamento||'', Convênio:l.convenio||'', Carteirinha:l.convenio_carteirinha||'', Desconto:Number(l.desconto)||0, Valor:Number(l.valor), Situação:l.pago?(Number(l.valor)>0?'Pago':'Sem custo'):'A receber', Declarado:l.declarado?'Sim':'Não', 'Nº NF':l.nf_numero||'', 'Emissão da NF':l.nf_emitida?fdh(l.nf_emitida_em):'', Observações:l.obs||''}; });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Consultas');
  XLSX.writeFile(wb, 'Consultas.xlsx');
};

/* ---------- formulário da consulta ---------- */
window.formConsulta = (id, pre={}) => {
  if(!pode('consultas','registrar')){ toast('Sem permissão para registrar consultas.'); return; }
  const ed = id ? byId(S.lanc,id) : null;
  // secretária: consulta de dia anterior fica só para consulta e emissão da nota
  const sec = !ehDono(), travada = sec && !!ed && ed.data < hoje() && !retroLib(), podeValor = !sec || pode('consultas','valor');
  const l = ed || Object.assign({data:hoje(), consulta_tipo:'', atendimento:'', valor:'', pago:true, forma_pagamento:'Pix', obs:'', cliente_id:'', tomador_id:'', declarado:false, convenio:'', convenio_carteirinha:'', desconto:null}, pre);
  const nfSis = ed && ed.nf_emitida && nfEmitidaPeloSistema(ed);
  const optPac = sel => '<option value="">Escolha o paciente</option>' + listaPacientes().filter(p=>p.ativo!==false||p.id===sel).map(p=>`<option value="${p.id}" ${p.id===sel?'selected':''}>${esc(p.nome)}${p.nascimento?' · '+idadeTxt(p.nascimento):''}</option>`).join('');
  const sitIni = ed ? (ed.pago ? (Number(ed.valor)>0?'pago':'zero') : 'aberto') : 'pago';
  const nfIni = ed ? (ed.nf_emitida ? 'fora' : 'nao') : (pre.declarado ? 'agora' : 'nao');
  abrirModal(`<h3>${ed?'Editar':'Nova'} consulta</h3>
  <div class="fgrid">
    <label class="f s3"><span>Paciente</span><div style="display:flex;gap:8px;width:100%"><select id="cqPac" style="flex:1;min-width:0;padding:8px 10px;border:1px solid var(--line);border-radius:7px">${optPac(l.cliente_id)}</select><button class="btn sm" type="button" id="cqPacNovo">Novo paciente</button></div></label>
    <label class="f"><span>Data da consulta</span><input id="cqData" type="date" value="${l.data}"></label>
    <div class="f s4"><span>Tipo de consulta</span><div class="cq-tipos" id="cqTipo">${Object.entries(TIPOS_CONS).map(([k,t])=>`<button type="button" class="cq-tipo${l.consulta_tipo===k?' on':''}" data-t="${k}"><b>${t}</b><small data-p="${k}"></small></button>`).join('')}</div></div>
    <label class="f"><span>Atendimento</span><select id="cqAt">${Object.entries(ATEND).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></label>
    <label class="f"><span>Valor (R$)</span><input id="cqValor" type="number" step="0.01" min="0" value="${l.valor}"></label>
    <div class="s4 hidden" id="cqConvW" style="margin:-2px 0 4px"><label style="display:inline-flex;gap:8px;align-items:center;cursor:pointer;font-size:14px"><input type="checkbox" id="cqConv" ${Number(l.desconto)>0?'checked':''}> Paciente tem outro convênio (desconto${podeValor?'':' de até '+brl(DESC_CONV_MAX)})</label></div>
    <label class="f s2 hidden cq-conv"><span>Convênio</span><input id="cqConvNome" list="cqConvLista" value="${esc(l.convenio||'')}" placeholder="Ex.: Unimed"><datalist id="cqConvLista">${CONVENIOS.map(c=>`<option value="${c}">`).join('')}</datalist></label>
    <label class="f hidden cq-conv"><span>Nº da carteirinha</span><input id="cqConvCart" inputmode="numeric" value="${esc(l.convenio_carteirinha||'')}" placeholder="Só os números"></label>
    <label class="f hidden cq-conv"><span>Desconto (R$)</span><input id="cqConvDesc" type="number" step="0.01" min="0" ${podeValor?'':'max="'+DESC_CONV_MAX+'"'} value="${Number(l.desconto)>0?Number(l.desconto).toFixed(2):(podeValor?'':DESC_CONV_MAX.toFixed(2))}"></label>
    <label class="f"><span>Situação</span><select id="cqSit"><option value="pago">Paga</option><option value="zero">Sem custo</option>${ed&&!ed.pago?'<option value="aberto">A receber</option>':''}</select></label>
    <label class="f" id="cqFormaW"><span>Forma de pagamento</span><select id="cqForma">${FORMAS_CONS.concat(l.forma_pagamento&&!FORMAS_CONS.includes(l.forma_pagamento)?[l.forma_pagamento]:[]).map(f=>`<option ${l.forma_pagamento===f?'selected':''}>${f}</option>`).join('')}</select></label>
    <div class="s4 cq-aviso" id="cqAviso"></div>
    <div class="s4 cq-sec" id="cqFiscal">Nota fiscal</div>
    <label class="f" id="cqDeclW"><span>Declarado (tributável)?</span><select id="cqDecl"><option value="sim">Sim</option><option value="nao" ${l.declarado===false?'selected':''}>Não</option></select></label>
    <label class="f" id="cqNfW"><span>Nota fiscal</span><select id="cqNf">${nfSis?'<option value="sis">Emitida pelo sistema</option>':`<option value="agora">Emitir agora pelo sistema</option><option value="fora">Já emitida (informar o número)</option><option value="nao">Não emitir agora</option>`}</select></label>
    <label class="f hidden" id="cqNfNumW"><span>Nº da nota fiscal</span><input id="cqNfNum" value="${esc(ed?.nf_numero||'')}" placeholder="Ex.: 123"></label>
    <label class="f s2" id="cqTomW"><span>Nota em nome de</span><select id="cqTom"></select></label>
    ${nfSis?`<div class="s4" style="font-size:13px;margin:-4px 0 10px">NFS-e nº <b>${esc(ed.nf_numero||'')}</b> emitida pelo sistema${ed.nf_emitida_em?' em '+fdh(ed.nf_emitida_em):''}, presa a esta consulta. <button type="button" class="btn sm" onclick="baixarDanfse('${ed.id}')">Baixar NF</button> <button type="button" class="btn sm danger" onclick="cancelarNfse('${ed.id}')">Cancelar nota</button></div>`:''}
    <label class="f s4"><span>Observações</span><input id="cqObs" value="${esc(l.obs||'')}" placeholder="Opcional"></label>
  </div>
  <div class="err" id="cqErr"></div>
  <div class="modal-actions">${ed && !(sec && ed.nf_emitida)?'<button class="btn danger" id="cqDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="cqOk">Salvar</button></div>`, {largo:true});
  $('#cqSit').value = sitIni; if(!nfSis) $('#cqNf').value = nfIni;
  let tipo = l.consulta_tipo, valorManual = !!ed;
  $('#cqAt').value = l.atendimento || 'particular';
  const pac = () => byId(S.clientes, $('#cqPac').value);
  const at = () => $('#cqAt').value;
  const convDisp = () => !nfSis && tipo && !['retorno','cortesia'].includes(tipo) && at()==='particular' && (precoTabela(tipo,'particular')||0) > 0;
  const convOn = () => convDisp() && $('#cqConv').checked;
  const convDesc = () => { let d = Number($('#cqConvDesc').value)||0; if(!podeValor) d = Math.min(d, DESC_CONV_MAX); return Math.max(0, d); };
  const pintaPrecos = () => document.querySelectorAll('#cqTipo small[data-p]').forEach(s => { const k=s.dataset.p, v=precoTabela(k, at());
    s.textContent = k==='cortesia' ? 'sem custo' : k==='retorno' ? `grátis até ${prazoRetorno()} dias` : (v!=null ? brl(v) : 'sem preço na tabela'); });
  const pintaTom = () => { const p=pac(), atual=$('#cqTom').value || l.tomador_id || '';
    const rs = respsDoPac(p), ids = rs.map(r=>r.c.id);
    let ops = rs.map(r=>`<option value="${r.c.id}">${esc(r.c.nome)}${r.par?' ('+esc(r.par)+')':''}${r.principal?' · principal':''}</option>`).join('');
    // a nota também pode sair em nome da própria criança (paciente)
    if(p && rs.length){ ops += `<option value="${p.id}">${esc(p.nome)} (paciente)</option>`; ids.push(p.id); }
    if(atual && !ids.includes(atual) && byId(S.clientes,atual)) ops += `<option value="${atual}">${esc(byId(S.clientes,atual).nome)}</option>`;
    $('#cqTom').innerHTML = (ops || '<option value="">Paciente sem responsável</option>') + '<option value="__outro">Outro responsável...</option>';
    $('#cqTom').value = atual && [...$('#cqTom').options].some(o=>o.value===atual) ? atual : (ids[0]||''); avisoTom(); };
  // aviso quando quem recebe a nota está sem CPF/CNPJ válido (a nota não sai)
  const avisoTom = () => { const t=byId(S.clientes,$('#cqTom').value), w=$('#cqTomW'); let a=w.querySelector('.tomAviso'); if(!a){ a=document.createElement('small'); a.className='tomAviso neg'; a.style.cssText='display:block;margin-top:3px'; w.appendChild(a); }
    const d=String(t?.documento||'').replace(/\D/g,''); a.textContent = t && ![11,14].includes(d.length) ? (t.id===$('#cqPac').value?'A criança está sem CPF no cadastro: cadastre o CPF dela ou emita em nome do responsável.':'Sem CPF/CNPJ válido no cadastro: a nota não sai.') : ''; };
  const sugerir = () => { const p=pac(), data=$('#cqData').value, av=$('#cqAviso'); let msg='';
    if(!tipo){ av.innerHTML=''; ajusta(); return; }
    let preco = tipo==='cortesia' ? 0 : precoTabela(tipo, at());
    if(tipo==='cortesia') msg = 'Cortesia: sem custo e sem nota fiscal.';
    if(tipo==='retorno' && p){ const u=ultimaCobrada(p.id, data, ed?.id);
      if(u && diasEntreD(u.data, data) <= prazoRetorno()){ preco=0; msg=`Retorno dentro de ${prazoRetorno()} dias da consulta de ${fdata(u.data)}: sem custo.`; }
      else msg = u ? `<span class="neg">Fora do prazo: a última consulta cobrada foi em ${fdata(u.data)} (${diasEntreD(u.data,data)} dias). Confira se o retorno deve ser cobrado.</span>` : '<span class="neg">Este paciente não tem consulta cobrada antes. Confira o tipo.</span>'; }
    if(preco!==null && convOn()){ const d=convDesc(); preco = Math.max(0, preco - d); if(d>0) msg += (msg?' ':'') + `Desconto de ${brl(d)} por outro convênio.`; }
    if(preco===null && !['retorno','cortesia'].includes(tipo)) msg += (msg?' ':'') + 'Sem valor na tabela de preços: digite o valor.';
    av.innerHTML = msg;
    if(!valorManual && preco!==null){ $('#cqValor').value = preco.toFixed(2); $('#cqSit').value = preco===0 ? 'zero' : ($('#cqSit').value==='zero'?'pago':$('#cqSit').value); }
    ajusta(); };
  const ajusta = () => { const cort = tipo==='cortesia', trava = !!nfSis;
    $('#cqConvW').classList.toggle('hidden', !convDisp()); document.querySelectorAll('.cq-conv').forEach(x=>x.classList.toggle('hidden', !convOn()));
    if(cort){ $('#cqValor').value='0.00'; $('#cqSit').value='zero'; }
    $('#cqValor').disabled = cort || trava || (!podeValor && tipo && precoTabela(tipo, at())!=null && tipo!=='retorno');
    if(!podeValor) [...$('#cqSit').options].forEach(o=>{ if(o.value==='zero') o.disabled = !['retorno','cortesia'].includes(tipo); });
    $('#cqSit').disabled = cort;
    const s=$('#cqSit').value, v=Number($('#cqValor').value)||0, temValor = s!=='zero' && v>0;
    $('#cqFormaW').classList.toggle('hidden', s!=='pago');
    $('#cqFiscal').classList.toggle('hidden', !temValor); $('#cqDeclW').classList.toggle('hidden', !temValor);
    const decl = $('#cqDecl').value==='sim';
    $('#cqNfW').classList.toggle('hidden', !temValor);
    if(!nfSis) [...$('#cqNf').options].forEach(o=>{ if(o.value==='agora') o.disabled = s!=='pago'; });
    const nf = nfSis ? 'sis' : $('#cqNf').value;
    $('#cqNfNumW').classList.toggle('hidden', !temValor || nf!=='fora');
    $('#cqTomW').classList.toggle('hidden', !temValor || !['agora','sis'].includes(nf)); };
  $('#cqTipo').onclick = e => { const b=e.target.closest('button'); if(!b || nfSis || travada) return; tipo=b.dataset.t; document.querySelectorAll('#cqTipo button').forEach(x=>x.classList.toggle('on',x===b)); valorManual=false; sugerir(); };
  $('#cqAt').onchange = () => { pintaPrecos(); valorManual=false; sugerir(); };
  $('#cqConv').onchange = () => { if($('#cqConv').checked && !$('#cqConvCart').value.trim()){ const p=pac(), u=p && consultas().filter(x=>x.cliente_id===p.id && x.convenio && x.id!==ed?.id).sort((a,b)=>b.data.localeCompare(a.data))[0];
      if(u){ $('#cqConvNome').value=u.convenio; $('#cqConvCart').value=u.convenio_carteirinha||''; } }
    valorManual=false; sugerir(); if($('#cqConv').checked && !$('#cqConvNome').value) $('#cqConvNome').focus(); };
  $('#cqConvDesc').oninput = () => { if(!podeValor && Number($('#cqConvDesc').value) > DESC_CONV_MAX) $('#cqConvDesc').value = DESC_CONV_MAX.toFixed(2); valorManual=false; sugerir(); };
  $('#cqPac').onchange = () => { pintaPrecos(); $('#cqTom').value=''; l.tomador_id=''; pintaTom(); valorManual=false; sugerir(); };
  $('#cqData').onchange = sugerir;
  $('#cqValor').oninput = () => { valorManual=true; if(Number($('#cqValor').value)>0 && $('#cqSit').value==='zero') $('#cqSit').value='pago'; ajusta(); };
  $('#cqSit').onchange = () => { if($('#cqSit').value==='zero') $('#cqValor').value='0.00'; ajusta(); };
  // padrão: não declarado; escolher emitir (ou nota já emitida) passa para declarado, e o contrário tira a nota
  $('#cqDecl').onchange = () => { if(!nfSis && $('#cqDecl').value==='nao' && ['agora','fora'].includes($('#cqNf').value)) $('#cqNf').value='nao'; ajusta(); };
  if(!nfSis) $('#cqNf').onchange = () => { if(['agora','fora'].includes($('#cqNf').value)) $('#cqDecl').value='sim'; ajusta(); if($('#cqNf').value==='fora') $('#cqNfNum').focus(); };
  $('#cqTom').onchange = () => { avisoTom(); if($('#cqTom').value!=='__outro') return; const est=lerForm();
    formResponsavel(null, novo => { const p=pac(); if(p){ const ex=(p.responsaveis_extra||[]).concat([{id:novo.id,parentesco:''}]);
        sb.from('clientes').update({responsaveis_extra:ex}).eq('id',p.id).then(()=>{ p.responsaveis_extra=ex; }); }
      formConsulta(id, {...est, tomador_id:novo.id}); }); };
  $('#cqPacNovo').onclick = () => { const est=lerForm(); formPaciente(null, novo => formConsulta(id, {...est, cliente_id:novo.id, tomador_id:''})); };
  function lerForm(){ return {cliente_id:$('#cqPac').value, data:$('#cqData').value, consulta_tipo:tipo, atendimento:at(), valor:$('#cqValor').value, forma_pagamento:$('#cqForma').value, obs:$('#cqObs').value, declarado:$('#cqDecl').value==='sim', tomador_id:$('#cqTom').value==='__outro'?'':$('#cqTom').value, convenio:$('#cqConv').checked?$('#cqConvNome').value:'', convenio_carteirinha:$('#cqConv').checked?$('#cqConvCart').value:'', desconto:$('#cqConv').checked?($('#cqConvDesc').value||null):null}; }
  pintaPrecos(); pintaTom(); if(ed) ajusta(); else sugerir();
  if(sec && !ed && !retroLib()) $('#cqData').min = hoje();
  if(travada){ document.querySelectorAll('#modalBox input, #modalBox select').forEach(x=>x.disabled=true); $('#cqOk').classList.add('hidden'); if($('#cqDel')) $('#cqDel').classList.add('hidden');
    $('#cqAviso').innerHTML = 'Acesso negado: Consulta com data anterior a hoje';
    if(Number(ed.valor)>0 && ed.pago && !ed.nf_emitida){ const b=document.createElement('button'); b.className='btn pri'; b.textContent='Emitir nota fiscal'; b.onclick=()=>{ modalSujo=false; fecharModal(); emitirNfse(ed.id); }; document.querySelector('#modalBox .modal-actions').appendChild(b); }
    return; }
  if(nfSis){ ['cqPac','cqTom','cqValor','cqDecl'].forEach(i=>$('#'+i).disabled=true); $('#cqAviso').innerHTML='Nota já emitida: paciente, tipo, valor e tomador não mudam. Para corrigir, cancele a nota e emita de novo.'; }

  $('#cqOk').onclick = async () => {
    const p=pac(), data=$('#cqData').value, s=$('#cqSit').value, v=s==='zero'?0:Number($('#cqValor').value);
    if(!p){ $('#cqErr').textContent='Escolha o paciente.'; return; }
    if(!tipo){ $('#cqErr').textContent='Escolha o tipo de consulta.'; return; }
    if(!dataValida(data)){ $('#cqErr').textContent='Data inválida.'; return; }
    if(sec && data < hoje() && !retroLib()){ $('#cqErr').textContent='Acesso negado: Consulta com data anterior a hoje'; return; }
    if(!(v>=0) || (s!=='zero' && !(v>0))){ $('#cqErr').textContent='Informe o valor (ou marque "Sem custo").'; return; }
    const decl = v>0 && $('#cqDecl').value==='sim', nf = nfSis ? 'sis' : $('#cqNf').value;
    if(decl && nf==='fora' && !$('#cqNfNum').value.trim()){ $('#cqErr').textContent='Informe o número da nota já emitida.'; $('#cqNfNum').focus(); return; }
    if(decl && nf==='fora'){ const n=$('#cqNfNum').value.trim().replace(/^0+/,''), dup=consultas().find(x=>x.id!==ed?.id && x.nf_emitida && String(x.nf_numero||'').replace(/^0+/,'')===n);
      if(dup){ $('#cqErr').textContent=`A nota nº ${n} já está ligada à consulta de ${fdata(dup.data)} (${nomeCliPuro(dup.cliente_id)}).`; return; } }
    let conv = null;
    if(convOn()){ const nome=$('#cqConvNome').value.trim(), cart=$('#cqConvCart').value.replace(/\D/g,''), d=Number($('#cqConvDesc').value)||0;
      if(!nome){ $('#cqErr').textContent='Informe o convênio do paciente.'; $('#cqConvNome').focus(); return; }
      const erroCart = validaCarteirinha(cart);
      if(erroCart){ $('#cqErr').textContent=erroCart; $('#cqConvCart').focus(); return; }
      if(!(d>0)){ $('#cqErr').textContent='Informe o valor do desconto.'; $('#cqConvDesc').focus(); return; }
      if(!podeValor && d>DESC_CONV_MAX){ $('#cqErr').textContent=`O desconto por convênio é de no máximo ${brl(DESC_CONV_MAX)}.`; return; }
      const outro = consultas().find(x=>x.id!==ed?.id && x.convenio_carteirinha===cart && x.cliente_id!==p.id);
      if(outro){ $('#cqErr').textContent=`Esta carteirinha já foi usada para outro paciente (${nomeCliPuro(outro.cliente_id)}). Confira o número.`; $('#cqConvCart').focus(); return; }
      conv = {convenio:nome, convenio_carteirinha:cart, desconto:d}; }
    const tom = $('#cqTom').value && $('#cqTom').value!=='__outro' ? $('#cqTom').value : null;
    const cat = S.categorias.find(c=>c.escopo==='escritorio' && c.tipo==='receita' && /consulta/i.test(c.nome));
    const pago = s!=='aberto';
    const row = {escopo:'escritorio', tipo:'receita', descricao:TIPOS_CONS[tipo]+' · '+p.nome, valor:v, data, vencimento:data, pago,
      data_pagamento: pago ? (ed?.data_pagamento || data) : null, categoria_id: cat?.id || null, cliente_id:p.id, tomador_id:tom,
      forma_pagamento: s==='pago' ? $('#cqForma').value : (s==='zero' ? null : (ed?.forma_pagamento||null)), declarado: decl,
      consulta_tipo:tipo, consulta_hora:null, atendimento: at(), obs: $('#cqObs').value.trim() || null,
      convenio: conv?.convenio||null, convenio_carteirinha: conv?.convenio_carteirinha||null, desconto: conv?.desconto||null};
    if(!nfSis){ row.nf_emitida = decl && nf==='fora'; row.nf_numero = row.nf_emitida ? $('#cqNfNum').value.trim() : null; }
    if(nfSis){ ['valor','cliente_id','tomador_id','descricao','consulta_tipo','declarado','convenio','convenio_carteirinha','desconto'].forEach(k=>delete row[k]); }
    $('#cqOk').disabled = true;
    let salvo;
    try{ if(ed){ await q(sb.from('lancamentos').update(row).eq('id',ed.id)); Object.assign(ed,row); salvo=ed; }
      else { const d=await q(sb.from('lancamentos').insert(row).select()); S.lanc.unshift(d[0]); salvo=d[0]; }
    }catch(e){ $('#cqOk').disabled=false; return; }
    const emitir = !nfSis && decl && nf==='agora' && s==='pago' && !salvo.nf_emitida;
    modalSujo=false; fecharModal(); toast('Consulta salva.'); render();
    if(emitir) setTimeout(()=>emitirNfse(salvo.id), 300);
  };
  if(ed && $('#cqDel')) $('#cqDel').onclick = () => { if(ed.nf_emitida){ toast(sec ? 'Acesso negado: consulta com nota fiscal emitida' : 'Esta consulta tem nota fiscal. Cancele a nota antes de excluir.'); return; }
    if(sec) return excluirComMotivo(ed);
    confirmar('Excluir esta consulta?', async()=>{ await q(sb.from('lancamentos').delete().eq('id',ed.id)); S.lanc=S.lanc.filter(x=>x.id!==ed.id); fecharModal(); toast('Consulta excluída.'); render(); }); };
};
// nota emitida pelo sistema (registro em nfse_emissoes) x número informado à mão
function nfEmitidaPeloSistema(l){ return !!(S.nfSisIds && S.nfSisIds.has(l.id)); }

/* =====================================================================
   PACIENTES E RESPONSÁVEIS
   ===================================================================== */
const PQ = {aba:'pac', busca:'', ativo:'1', atend:'', aniv:'', ordem:'nome'};
VIEWS.pacientes = () => {
  const P = PQ.aba==='pac';
  const sel = (k, opts) => `<select onchange="PQ['${k}']=this.value;VIEWS.pacientes()">${opts.map(([v,t])=>`<option value="${v}" ${PQ[k]===v?'selected':''}>${t}</option>`).join('')}</select>`;
  let C = (P ? listaPacientes() : responsaveis()).filter(c => PQ.ativo==='' || String(c.ativo!==false?1:0)===PQ.ativo);
  const h=hoje();
  if(PQ.aniv==='mes') C = C.filter(c => c.nascimento && c.nascimento.slice(5,7)===h.slice(5,7));
  else if(PQ.aniv==='semana') C = C.filter(c => { if(!c.nascimento) return false; for(let i=0;i<=7;i++){ if(addMeses(h,0)&&ymd(i).slice(5)===c.nascimento.slice(5)) return true; } return false; });
  const b = PQ.busca.trim(), bd = soDigitos(b);
  if(b) C = C.filter(c => { const rs = P ? respsDoPac(c).map(r=>r.c) : pacsDoResp(c.id);
    const tels = [c.telefone, ...telsExtra(c).map(t=>t.tel), ...rs.map(r=>r.telefone)].join(' ');
    return buscaOk(c.nome+' '+rs.map(r=>r.nome).join(' ')+' '+(c.email||''), b) || (bd.length>=3 && (soDigitos(c.documento).includes(bd) || soDigitos(tels).includes(bd) || rs.some(r=>soDigitos(r.documento).includes(bd)))); });
  const ult = c => consDoPac(c.id)[0];
  if(PQ.ordem==='recente') C.sort((a,c)=>((ult(c)?.data)||'').localeCompare((ult(a)?.data)||''));
  else if(PQ.ordem==='cad') C.sort((a,c)=>(c.created_at||'').localeCompare(a.created_at||''));
  $('#view').innerHTML = `
  <div class="filters"><div class="seg"><button class="${P?'on':''}" onclick="PQ.aba='pac';render()">Pacientes (${listaPacientes().length})</button><button class="${!P?'on':''}" onclick="PQ.aba='resp';render()">Responsáveis (${responsaveis().length})</button></div>
    <input data-fid="pqB" placeholder="${P?'Buscar paciente, responsável, CPF ou telefone...':'Buscar responsável, CPF, telefone ou paciente...'}" value="${esc(PQ.busca)}" style="min-width:280px" oninput="PQ.busca=this.value;clearTimeout(window._pqT);window._pqT=setTimeout(()=>{VIEWS.pacientes();const i=document.querySelector('[data-fid=pqB]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},250)">
    <span class="grow"></span><span class="muted">${C.length} ${P?'paciente(s)':'responsável(is)'}</span>
    ${pode('clientes','editar')?`<button class="btn pri" onclick="${P?'formPaciente()':'formResponsavel()'}">+ ${P?'Paciente':'Responsável'}</button>`:''}</div>
  ${caixaFiltros('pac', `<div class="card no-print" style="margin-bottom:14px"><div class="filters" style="margin:0">
    ${sel('ativo', [['1','Ativos'],['0','Inativos'],['','Ativos e inativos']])}
    ${P?sel('aniv', [['','Aniversário: todos'],['mes','Aniversariantes do mês'],['semana','Aniversário nos próximos 7 dias']]):''}
    <span class="muted">Ordenar</span>${sel('ordem', P?[['nome','Nome (A-Z)'],['recente','Consulta mais recente'],['cad','Cadastro mais recente']]:[['nome','Nome (A-Z)'],['cad','Cadastro mais recente']])}</div></div>`, (PQ.ativo!=='1')+(!!PQ.aniv))}
  <div class="card" style="padding:0"><div class="tbl-wrap" style="max-height:72vh"><table><thead><tr>
  ${P?'<th>Paciente</th><th>Idade</th><th>Responsáveis</th><th>Telefone</th><th>Última consulta</th><th class="num">Consultas</th>'
     :'<th>Responsável</th><th>CPF</th><th>Telefone</th><th>E-mail</th><th>Pacientes</th>'}</tr></thead><tbody>
  ${C.map(c => { if(P){ const rs=respsDoPac(c), u=ult(c), tel=rs[0]?.c.telefone||c.telefone||'';
      return `<tr style="cursor:pointer" onclick="abrirCliente('${c.id}')"><td><b>${esc(c.nome)}</b>${c.ativo===false?' <span class="pill neu">inativo</span>':''}${!rs.length?' <span class="pill late">sem responsável</span>':''}</td>
      <td>${c.nascimento?idadeTxt(c.nascimento):''}</td><td>${rs.map(r=>esc(r.c.nome)+(r.par?' <span class="muted">('+esc(r.par)+')</span>':'')).join('<br>')}</td><td>${esc(tel)}</td>
      <td>${u?fdata(u.data)+' <span class="muted">'+TIPOS_CONS[u.consulta_tipo].toLowerCase()+'</span>':''}</td><td class="num">${consDoPac(c.id).length||''}</td></tr>`; }
    const ps=pacsDoResp(c.id);
    return `<tr style="cursor:pointer" onclick="abrirCliente('${c.id}')"><td><b>${esc(c.nome)}</b>${c.ativo===false?' <span class="pill neu">inativo</span>':''}</td><td>${esc(c.documento||'')}</td><td>${esc(c.telefone||'')}</td><td>${esc(c.email||'')}</td><td>${ps.map(x=>esc(x.nome)).join(', ')}</td></tr>`; }).join('')
    || `<tr><td colspan="7" class="empty">Nenhum ${P?'paciente':'responsável'} com esses filtros.</td></tr>`}
  </tbody></table></div></div>`;
};
const ymd = i => { const d=new Date(); d.setDate(d.getDate()+i); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };

/* ---------- ficha do paciente ou do responsável ---------- */
VIEWS.paciente = () => {
  const c = byId(S.clientes, S.cliAtual); if(!c){ S.view='pacientes'; return render(); }
  const campo = (r,v) => v ? `<div class="list-item"><span class="muted" style="width:150px">${r}</span><span class="grow">${v}</span></div>` : '';
  const end = c.endereco || montarEndereco(c);
  const linhaCons = l => `<div class="list-item" style="cursor:pointer" onclick="formConsulta('${l.id}')"><span class="grow">${fdata(l.data)} · ${TIPOS_CONS[l.consulta_tipo]}${!ehPaciente(c)?' <span class="muted">· '+esc(nomeCliPuro(l.cliente_id))+'</span>':''}<br><span class="muted" style="font-size:12px">${ATEND[l.atendimento||'particular']}${convTxt(l)}${l.forma_pagamento?' · '+esc(l.forma_pagamento):''}${tomadorDe(l)?' · nota: '+esc(tomadorDe(l).nome):''}</span></span><b>${brl(l.valor)}</b> ${pillSit(l)} ${pillNf(l)}</div>`;
  if(ehPaciente(c)){
    const rs = respsDoPac(c), L = consDoPac(c.id), sum = a=>a.reduce((s,l)=>s+Number(l.valor),0);
    $('#view').innerHTML = `<div class="filters"><button class="btn" onclick="S.view='pacientes';render()">‹ Pacientes</button><span class="grow"></span>
      ${typeof prontVer==='function'&&prontVer()?`<button class="btn" onclick="abrirProntuario('${c.id}')">Prontuário</button>`:''}${pode('clientes','editar')?`<button class="btn" onclick="formPaciente('${c.id}')">Editar cadastro</button>`:''}${ehDono()?`<button class="btn pri" onclick="formConsulta(null,{cliente_id:'${c.id}'})">+ Consulta</button>`:''}</div>
    <div class="grid g2"><div>
      <div class="card"><div style="font-size:22px;font-weight:600;margin-bottom:10px">${esc(c.nome)}${c.ativo===false?' <span class="pill neu">inativo</span>':''}</div>
        ${campo('Nascimento', c.nascimento ? fdata(c.nascimento)+' · '+idadeTxt(c.nascimento) : '')}${campo('Sexo', c.genero==='F'?'Feminino':c.genero==='M'?'Masculino':'')}
        ${campo('CPF', esc(c.documento||''))}${campo('Nº do Cartão Serra', esc(c.carteirinha||''))}
        ${campo('Como conheceu', esc([c.origem_cliente, c.indicado_por].filter(Boolean).join(' · ')))}${campo('Observações', esc(c.obs||''))}</div>
      <div class="card" style="margin-top:14px"><h3>Responsáveis</h3>${rs.map(r=>`<div class="list-item" style="cursor:pointer" onclick="abrirCliente('${r.c.id}')"><span class="grow"><b>${esc(r.c.nome)}</b>${r.par?' <span class="muted">('+esc(r.par)+')</span>':''}${r.principal?' <span class="pill ok" style="font-size:11px">principal: recebe a nota</span>':''}<br><span class="muted">${esc(r.c.documento||'sem CPF')}${r.c.telefone?' · '+esc(r.c.telefone):''}</span></span></div>`).join('') || '<div class="empty">Nenhum responsável. Edite o cadastro para incluir quem recebe a nota.</div>'}</div>
    </div><div>
      <div class="card"><h3>Consultas (${L.length}) · ${brl(sum(L))}</h3>${L.map(linhaCons).join('') || '<div class="empty">Nenhuma consulta registrada.</div>'}</div>
    </div></div>`;
  } else {
    const ps = pacsDoResp(c.id), L = consultas().filter(l => ps.some(p=>p.id===l.cliente_id) || l.tomador_id===c.id).sort((a,b)=>b.data.localeCompare(a.data));
    $('#view').innerHTML = `<div class="filters"><button class="btn" onclick="PQ.aba='resp';S.view='pacientes';render()">‹ Responsáveis</button><span class="grow"></span>
      ${pode('clientes','editar')?`<button class="btn" onclick="formResponsavel('${c.id}')">Editar cadastro</button><button class="btn pri" onclick="formPaciente(null,null,{representante_id:'${c.id}'})">+ Paciente</button>`:''}</div>
    <div class="grid g2"><div>
      <div class="card"><div style="font-size:22px;font-weight:600;margin-bottom:10px">${esc(c.nome)}</div>
        ${campo('CPF', esc(c.documento||''))}${campo('Telefone', [c.telefone?'<b>'+esc(c.telefone)+'</b>':'', ...telsExtra(c).map(t=>esc(t.tel)+(t.desc?' <span class="muted">('+esc(t.desc)+')</span>':''))].filter(Boolean).join('<br>'))}
        ${campo('E-mail', esc(c.email||''))}${campo('Endereço', esc(end||''))}${campo('Observações', esc(c.obs||''))}
        ${!soDigitos(c.documento)?'<p class="neg" style="font-size:13px">Sem CPF: a nota fiscal não pode sair no nome desta pessoa.</p>':''}</div>
      <div class="card" style="margin-top:14px"><h3>Pacientes</h3>${ps.map(p=>`<div class="list-item" style="cursor:pointer" onclick="abrirCliente('${p.id}')"><span class="grow"><b>${esc(p.nome)}</b><br><span class="muted">${p.nascimento?idadeTxt(p.nascimento):'sem data de nascimento'} · ${p.representante_id===c.id?'responsável principal':'responsável adicional'}</span></span></div>`).join('') || '<div class="empty">Nenhum paciente ligado.</div>'}</div>
    </div><div>
      <div class="card"><h3>Consultas dos pacientes (${L.length})</h3>${L.slice(0,50).map(linhaCons).join('') || '<div class="empty">Nenhuma consulta.</div>'}</div>
    </div></div>`;
  }
};

/* ---------- cadastro: um formulário para cada perfil ---------- */
window.formCliente = (id, aoSalvar, pre={}) => { const c = id && byId(S.clientes,id);
  return (c ? ehPaciente(c) : (pre.perfil==='paciente' || pre.representante_id)) ? formPaciente(id, aoSalvar, pre) : formResponsavel(id, aoSalvar, pre); };

window.formPaciente = (id, aoSalvar, pre={}) => {
  const c = id ? byId(S.clientes,id) : {nome:'', ativo:true, atendimento:'particular', responsaveis_extra:[], ...pre};
  const optResp = sel => '<option value="">— escolha —</option>' + responsaveis().map(r=>`<option value="${r.id}" ${r.id===sel?'selected':''}>${esc(r.nome)}${r.documento?' · '+esc(r.documento):''}</option>`).join('');
  const optPar = sel => '<option value="">parentesco</option>' + PARENTESCOS.concat(sel&&!PARENTESCOS.includes(sel)?[sel]:[]).map(p=>`<option ${p===sel?'selected':''}>${p}</option>`).join('');
  const extras = Array.isArray(c.responsaveis_extra) ? c.responsaveis_extra : [];
  abrirModal(`<h3>${id?'Editar':'Novo'} paciente</h3>
  <div class="fgrid">
    <label class="f s2"><span>Nome completo</span><input id="ppNome" value="${esc(c.nome)}" style="font-weight:600;font-size:15px" ${id?'':'autofocus'}></label>
    <label class="f"><span>Nascimento</span><input id="ppNasc" type="date" value="${c.nascimento||''}"></label>
    <label class="f"><span>Sexo</span><select id="ppSexo"><option value="">—</option><option value="F" ${c.genero==='F'?'selected':''}>Feminino</option><option value="M" ${c.genero==='M'?'selected':''}>Masculino</option></select></label>
    <div class="s4 muted" id="ppIdade" style="font-size:12.5px;margin:-6px 0 8px"></div>
    <label class="f"><span>CPF do paciente (opcional)</span><input id="ppCpf" value="${esc(c.documento||'')}" inputmode="numeric"></label>
    <div class="s3" id="ppCpfSt" style="align-self:end;margin-bottom:14px;font-size:13px"></div>
    <div class="s4 muted" style="font-size:12px;text-transform:uppercase;margin:6px 0 6px;border-top:1px solid var(--line);padding-top:10px">Responsáveis</div>
    <label class="f s2"><span>Responsável principal (recebe a nota)</span><div class="row"><select id="ppResp" class="grow" style="width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:7px">${optResp(c.representante_id)}</select><button type="button" class="btn sm" id="ppRespNovo">Novo</button></div></label>
    <label class="f"><span>Parentesco</span><select id="ppPar">${optPar(c.representante_qualidade||'')}</select></label>
    <div></div>
    <div class="s4" id="ppExtras" style="display:grid;gap:6px;margin-bottom:6px"></div>
    <div class="s4" style="margin-bottom:10px"><button type="button" class="btn sm" id="ppExtraMais">+ outro responsável</button></div>
    <div class="s4 muted" style="font-size:12px;text-transform:uppercase;margin:6px 0 6px;border-top:1px solid var(--line);padding-top:10px">Outros dados</div>
    <label class="f" id="ppCartW"><span>Nº do Cartão Serra (se tiver)</span><input id="ppCart" value="${esc(c.carteirinha||'')}"></label>
    <label class="f"><span>Como conheceu</span><select id="ppOrig"><option value="">—</option>${ORIGENS_CONS.concat(c.origem_cliente&&!ORIGENS_CONS.includes(c.origem_cliente)?[c.origem_cliente]:[]).map(o=>`<option ${c.origem_cliente===o?'selected':''}>${o}</option>`).join('')}</select></label>
    <label class="f"><span>Indicado por</span><input id="ppInd" value="${esc(c.indicado_por||'')}"></label>
    <label class="f s3"><span>Observações (administrativas, sem dados clínicos)</span><input id="ppObs" value="${esc(c.obs||'')}" placeholder="Ex.: prefere horário da manhã"></label>
    <label class="chk" style="align-self:end;margin-bottom:14px"><input type="checkbox" id="ppAtivo" ${c.ativo!==false?'checked':''}> Paciente ativo</label>
  </div>
  <div class="err" id="ppErr"></div>
  <div class="modal-actions">${id&&pode('clientes','excluir')?'<button class="btn danger" id="ppDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="ppOk">Salvar</button></div>`, {largo:true});
  const addExtra = (x={}) => { const d=document.createElement('div'); d.className='row ppX'; d.style.gap='8px';
    d.innerHTML = `<select class="ppXr" style="flex:1;max-width:420px;padding:8px 10px;border:1px solid var(--line);border-radius:7px">${optResp(x.id)}</select><select class="ppXp" style="width:140px;padding:8px 10px;border:1px solid var(--line);border-radius:7px">${optPar(x.parentesco||'')}</select><button type="button" class="btn sm" title="Tornar principal">★ principal</button><button type="button" class="btn sm" title="Remover">✕</button>`;
    const [bP, bX] = d.querySelectorAll('button');
    bX.onclick = () => d.remove();
    bP.onclick = () => { const r=d.querySelector('.ppXr').value, p=d.querySelector('.ppXp').value; if(!r) return;
      const r0=$('#ppResp').value, p0=$('#ppPar').value; $('#ppResp').value=r; $('#ppPar').value=p;
      if(r0){ d.querySelector('.ppXr').value=r0; d.querySelector('.ppXp').value=p0; } else d.remove(); };
    $('#ppExtras').appendChild(d); return d; };
  extras.forEach(addExtra);
  $('#ppExtraMais').onclick = () => addExtra();
  const idade = () => { const v=$('#ppNasc').value; $('#ppIdade').textContent = v ? 'Idade: '+idadeTxt(v) : ''; };
  $('#ppNasc').oninput = idade; idade();
  $('#ppCpf').onblur = () => { const v=$('#ppCpf').value, t=tipoDoc(v); $('#ppCpf').value=mascaraDoc(v);
    $('#ppCpfSt').innerHTML = !v ? '' : t==='cpf' ? '<span style="color:var(--ok)">✓ CPF válido</span>' : '<span class="neg">CPF inválido</span>'; };
  const coletar = () => ({nome:$('#ppNome').value, nascimento:$('#ppNasc').value, genero:$('#ppSexo').value, documento:$('#ppCpf').value, representante_id:$('#ppResp').value, representante_qualidade:$('#ppPar').value,
    responsaveis_extra:[...document.querySelectorAll('#ppExtras .ppX')].map(d=>({id:d.querySelector('.ppXr').value, parentesco:d.querySelector('.ppXp').value})).filter(x=>x.id),
    carteirinha:$('#ppCart').value, origem_cliente:$('#ppOrig').value, indicado_por:$('#ppInd').value, obs:$('#ppObs').value, ativo:$('#ppAtivo').checked});
  $('#ppRespNovo').onclick = () => { const est=coletar(); formResponsavel(null, novo => { formPaciente(id, aoSalvar, {...pre, ...est, representante_id:novo.id}); }); };
  if(!id && pre.nome!==undefined){ /* reaberto depois de cadastrar um responsável */ }
  $('#ppOk').onclick = async () => {
    const f = coletar(), nome = f.nome.trim();
    if(!nome){ $('#ppErr').textContent='Informe o nome do paciente.'; return; }
    if(f.documento && tipoDoc(f.documento)==='invalido'){ $('#ppErr').textContent='CPF do paciente inválido.'; return; }
    const dup = f.documento && clienteComDoc(S.clientes, f.documento, id); if(dup){ $('#ppErr').textContent='Este CPF já está cadastrado para '+dup.nome+'.'; return; }
    if(!f.representante_id && !$('#ppOk').dataset.ok){ $('#ppErr').textContent='Sem responsável principal, a nota fiscal não pode ser emitida. Clique em Salvar de novo para salvar assim mesmo.'; $('#ppOk').dataset.ok='1'; return; }
    const extras = f.responsaveis_extra.filter((x,i,a)=>x.id!==f.representante_id && a.findIndex(y=>y.id===x.id)===i);
    const row = {perfil:'paciente', tipo:'PF', nome, nascimento:f.nascimento||null, genero:f.genero||null, documento:f.documento?mascaraDoc(f.documento):null,
      representante_id:f.representante_id||null, representante_qualidade:f.representante_qualidade||null, responsaveis_extra:extras,
      carteirinha:f.carteirinha.trim()||null, origem_cliente:f.origem_cliente||null, indicado_por:f.indicado_por.trim()||null, obs:f.obs.trim()||null, ativo:f.ativo};
    let novo;
    if(id){ await q(sb.from('clientes').update(row).eq('id',id)); Object.assign(c,row); novo=c; }
    else { const d=await q(sb.from('clientes').insert(row).select()); S.clientes.push(d[0]); novo=d[0]; }
    modalSujo=false; fecharModal(); toast('Paciente salvo.');
    if(aoSalvar) aoSalvar(novo); else if(!id){ abrirCliente(novo.id); } else render();
  };
  if(id && $('#ppDel')) $('#ppDel').onclick = () => { if(consDoPac(id).length){ toast('Este paciente tem consultas. Marque como inativo em vez de excluir.'); return; }
    confirmar('Excluir este paciente?', async()=>{ await q(sb.from('clientes').delete().eq('id',id)); S.clientes=S.clientes.filter(x=>x.id!==id); fecharModal(); S.view='pacientes'; render(); }); };
};

window.formResponsavel = (id, aoSalvar, pre={}) => {
  const c = id ? byId(S.clientes,id) : {nome:'', ativo:true, ...pre};
  abrirModal(`<h3>${id?'Editar':'Novo'} responsável</h3>
  <div class="fgrid">
    <label class="f"><span>CPF</span><input id="kDoc" value="${esc(c.documento||'')}" inputmode="numeric" ${id?'':'autofocus'} placeholder="Digite o CPF"></label>
    <div class="s3" id="kDocSt" style="align-self:end;margin-bottom:14px;font-size:13px"></div>
    <label class="f s2"><span>Nome completo</span><input id="kNome" value="${esc(c.nome)}" style="font-weight:600;font-size:15px"></label>
    <label class="f"><span>Telefone / WhatsApp</span><input id="kTel" value="${esc(c.telefone||'')}" style="font-weight:600"></label>
    <label class="f"><span>Outro telefone</span><input id="kTel2" value="${esc(telsExtra(c)[0]?.tel||'')}"></label>
    <label class="f s2"><span>E-mail (para enviar a nota)</span><input id="kEmail" type="email" value="${esc(c.email||'')}"></label>
    <label class="f s2"><span>Observações</span><input id="kObs" value="${esc(c.obs||'')}"></label>
    <div class="s4 muted" style="font-size:12px;text-transform:uppercase;margin:6px 0 6px;border-top:1px solid var(--line);padding-top:10px">Endereço (sai na nota) <span id="kCepSt" style="text-transform:none;margin-left:8px">Digite o CEP para preencher.</span></div>
    <label class="f"><span>CEP</span><input id="kCep" value="${esc(c.cep||'')}" placeholder="00000-000" inputmode="numeric"></label>
    <label class="f"><span>Tipo de logradouro</span><select id="kTipoLog"><option value="">—</option>${TIPOS_LOG.map(t=>`<option ${c.tipo_logradouro===t?'selected':''}>${t}</option>`).join('')}</select></label>
    <label class="f s2"><span>Logradouro</span><input id="kLog" value="${esc(c.logradouro||'')}"></label>
    <label class="f"><span>Número</span><input id="kNum" value="${esc(c.numero||'')}"></label>
    <label class="f"><span>Complemento</span><input id="kComp" value="${esc(c.complemento||'')}"></label>
    <label class="f"><span>Bairro</span><input id="kBai" value="${esc(c.bairro||'')}"></label>
    <label class="f"><span>Cidade</span><input id="kCid" value="${esc(c.cidade||'')}"></label>
    <label class="f"><span>UF</span><select id="kUf"><option value="">—</option>${UFS.map(u=>`<option ${(c.uf||'')===u?'selected':''}>${u}</option>`).join('')}</select></label>
    <label class="chk" style="align-self:end;margin-bottom:14px"><input type="checkbox" id="kAtivo" ${c.ativo!==false?'checked':''}> Ativo</label>
  </div>
  <div class="err" id="kErr"></div>
  <div class="modal-actions">${id&&pode('clientes','excluir')?'<button class="btn danger" id="kDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="kOk">Salvar</button></div>`, {largo:true});
  $('#kTel').onblur = () => { $('#kTel').value = mascaraTel($('#kTel').value); };
  $('#kTel2').onblur = () => { $('#kTel2').value = mascaraTel($('#kTel2').value); };
  const buscaCep = async () => { const d=soDigitos($('#kCep').value); if(d.length!==8) return; $('#kCep').value=d.slice(0,5)+'-'+d.slice(5); $('#kCepSt').textContent='Buscando CEP...';
    try{ const r=await fetch('https://viacep.com.br/ws/'+d+'/json/').then(x=>x.json()); if(r.erro){ $('#kCepSt').textContent='CEP não encontrado. Preencha à mão.'; return; }
      let log=r.logradouro||'', tipo=''; const m=TIPOS_LOG.find(t=>log.toLowerCase().startsWith(t.toLowerCase()+' ')); if(m){ tipo=m; log=log.slice(m.length+1); }
      if(tipo) $('#kTipoLog').value=tipo; if(log) $('#kLog').value=log; if(r.bairro) $('#kBai').value=r.bairro; if(r.localidade) $('#kCid').value=r.localidade; if(r.uf) $('#kUf').value=r.uf;
      $('#kCepSt').textContent = log ? 'Endereço preenchido. Informe o número.' : 'CEP geral: informe logradouro e bairro.'; $(log?'#kNum':'#kLog').focus();
    }catch(e){ $('#kCepSt').textContent='Não foi possível consultar o CEP.'; } };
  $('#kCep').addEventListener('input', () => { if(soDigitos($('#kCep').value).length===8) buscaCep(); });
  let buscado = '';
  const checa = async final => { const d=soDigitos($('#kDoc').value), st=$('#kDocSt');
    if(!d){ st.innerHTML='<span class="muted">Comece pelo CPF: o nome vem da Receita.</span>'; return; }
    if(d.length!==11){ if(final) st.innerHTML='<span class="neg">CPF tem 11 dígitos.</span>'; else st.textContent=''; return; }
    if(tipoDoc(d)!=='cpf'){ st.innerHTML='<span class="neg">✕ CPF inválido: confira o número.</span>'; return; }
    const dup=clienteComDoc(S.clientes,d,id);
    if(dup){ st.innerHTML=`<span class="neg">⚠ CPF já cadastrado para <b>${esc(dup.nome)}</b>.</span> <button type="button" class="btn sm" id="kDupUsar">${aoSalvar?'Usar este cadastro':'Abrir'}</button>`;
      $('#kDupUsar').onclick=()=>{ modalSujo=false; fecharModal(); if(aoSalvar) aoSalvar(dup); else abrirCliente(dup.id); }; return; }
    st.innerHTML='<span style="color:var(--ok)">✓ CPF válido</span>';
    if(final && buscado!==d && !$('#kNome').value.trim()){ buscado=d; st.insertAdjacentHTML('beforeend',' <span class="muted" id="kCpfSt">Buscando o nome na Receita...</span>');
      try{ const r=await chamaNfse({acao:'consultar_cpf',cpf:d}); const x=$('#kCpfSt'); if(r.nome && !$('#kNome').value.trim()){ $('#kNome').value=r.nome; if(x) x.outerHTML=' <span class="muted">Nome preenchido pela Receita.</span>'; } else if(x) x.remove(); }
      catch(e){ const x=$('#kCpfSt'); if(x){ x.className='neg'; x.textContent=' '+e.message; } } } };
  $('#kDoc').addEventListener('input', () => { checa(false); if(soDigitos($('#kDoc').value).length===11){ $('#kDoc').value=mascaraDoc($('#kDoc').value); checa(true); } });
  $('#kDoc').addEventListener('blur', () => { $('#kDoc').value=mascaraDoc($('#kDoc').value); checa(true); });
  checa(false);
  $('#kOk').onclick = async () => {
    const nome=$('#kNome').value.trim(), doc=$('#kDoc').value.trim();
    if(!nome){ $('#kErr').textContent='Informe o nome.'; return; }
    if(doc && tipoDoc(doc)!=='cpf'){ $('#kErr').textContent='CPF inválido.'; return; }
    const dup=clienteComDoc(S.clientes,doc,id); if(dup){ $('#kErr').textContent='CPF já cadastrado para '+dup.nome+'.'; return; }
    if(!doc && !$('#kOk').dataset.ok){ $('#kErr').textContent='Sem CPF, a nota fiscal não pode sair no nome desta pessoa. Clique em Salvar de novo para salvar assim mesmo.'; $('#kOk').dataset.ok='1'; return; }
    const t2=mascaraTel($('#kTel2').value.trim()), extras=telsExtra(c).slice(1);
    const row={perfil:'responsavel', tipo:'PF', nome, documento:doc?mascaraDoc(doc):null, telefone:mascaraTel($('#kTel').value.trim())||null, telefones_extra:(t2?[{tel:t2,desc:''}]:[]).concat(extras),
      email:$('#kEmail').value.trim()||null, obs:$('#kObs').value.trim()||null, ...lerEnd(), ativo:$('#kAtivo').checked};
    row.endereco = montarEndereco(row) || null;
    let novo;
    if(id){ await q(sb.from('clientes').update(row).eq('id',id)); Object.assign(c,row); novo=c; }
    else { const d=await q(sb.from('clientes').insert(row).select()); S.clientes.push(d[0]); novo=d[0]; }
    modalSujo=false; fecharModal(); toast('Responsável salvo.');
    if(aoSalvar) aoSalvar(novo); else render();
  };
  if(id && $('#kDel')) $('#kDel').onclick = () => { if(pacsDoResp(id).length){ toast('Este responsável tem pacientes ligados. Troque o responsável deles antes, ou marque como inativo.'); return; }
    confirmar('Excluir este responsável?', async()=>{ await q(sb.from('clientes').delete().eq('id',id)); S.clientes=S.clientes.filter(x=>x.id!==id); fecharModal(); S.view='pacientes'; render(); }); };
};

/* =====================================================================
   TABELA DE PREÇOS
   ===================================================================== */
VIEWS.config = () => {
  const P = S.cfgCons?.precos || {};
  $('#view').innerHTML = `<div class="card" style="max-width:720px"><h3>Tabela de preços</h3>
    <p class="muted" style="font-size:13px;margin-top:0">O valor entra sozinho ao registrar a consulta, e pode ser alterado em cada uma.</p>
    <table><thead><tr><th>Tipo</th>${Object.values(ATEND).map(t=>`<th class="num">${t}</th>`).join('')}</tr></thead><tbody>
    ${Object.entries(TIPOS_CONS).filter(([k])=>TIPOS_PRECO.includes(k)).map(([k,t])=>`<tr><td>${t}${k==='retorno'?'<br><span class="muted" style="font-size:12px">cobrado só fora do prazo</span>':''}</td>${Object.keys(ATEND).map(a=>`<td class="num"><input type="number" step="0.01" min="0" data-a="${a}" data-t="${k}" value="${P[a]?.[k]??''}" style="width:120px;text-align:right" ${ehDono()?'':'disabled'}></td>`).join('')}</tr>`).join('')}
    </tbody></table>
    <div class="fgrid" style="margin-top:14px"><label class="f"><span>Retorno sem custo até (dias)</span><input id="cfgPrazo" type="number" min="0" value="${prazoRetorno()}" ${ehDono()?'':'disabled'}></label></div>
    ${ehDono()?'<div class="modal-actions"><button class="btn pri" id="cfgOk">Salvar</button></div>':''}</div>`;
  if($('#cfgOk')) $('#cfgOk').onclick = async () => {
    const precos={}; document.querySelectorAll('#view input[data-a]').forEach(i=>{ (precos[i.dataset.a]=precos[i.dataset.a]||{})[i.dataset.t] = i.value===''?null:Number(i.value); });
    const config={...(S.cfgCons||{}), precos, prazo_retorno:Math.max(0, Number($('#cfgPrazo').value)||30)};
    const r=await sb.from('escritorio').update({config}).eq('id',1).select();
    if(r.error || !r.data?.length){ toast('Não foi possível salvar: '+(r.error?.message||'sem permissão')); return; }
    S.cfgCons=config; toast('Tabela de preços salva.');
  };
};

/* =====================================================================
   PAINEL
   ===================================================================== */
const consMes = () => consultas().filter(l => ym(l.data)===S.mes);
WIDGETS.fin.cons_mes = {t:'Consultas do mês', tam:'kpi', f:()=>{ const L=consMes(); return kpiHtml('Consultas do mês', L.length, Object.keys(TIPOS_CONS).map(k=>TIPOS_CONS[k].split(' ')[0]+' '+L.filter(l=>l.consulta_tipo===k).length).join(' · ')); }, ir:()=>{ CQ.preset='mes'; S.view='consultas'; render(); }};
WIDGETS.fin.fat_mes = {t:'Faturamento do mês', tam:'kpi', f:()=>{ const L=consMes(), s=a=>a.reduce((x,l)=>x+Number(l.valor),0); return kpiHtml('Faturamento do mês', brl(s(L)), brl(s(L.filter(l=>l.pago)))+' recebido'); }};
WIDGETS.fin.ticket = {t:'Valor médio por consulta', tam:'kpi', f:()=>{ const L=consMes().filter(l=>Number(l.valor)>0); return kpiHtml('Valor médio por consulta', brl(L.length?L.reduce((x,l)=>x+Number(l.valor),0)/L.length:0), L.length+' consulta(s) cobrada(s)'); }};
WIDGETS.fin.nf_pend = {t:'Notas pendentes', tam:'kpi', f:()=>{ const L=consultas().filter(nfPendente); return kpiHtml('Notas pendentes', L.length, brl(L.reduce((x,l)=>x+Number(l.valor),0)), L.length?'neg':''); }, ir:()=>{ CQ.preset='tudo'; CQ.nf='pend'; S.view='consultas'; render(); }};
WIDGETS.fin.cons_atend = {t:'Lista: consultas por tipo e atendimento', tam:'card', f:()=>{ const L=consMes(), s=a=>a.reduce((x,l)=>x+Number(l.valor),0);
  return `<h3>Consultas do mês por tipo</h3>${Object.entries(TIPOS_CONS).map(([k,t])=>{ const A=L.filter(l=>l.consulta_tipo===k); return `<div class="list-item"><span class="grow">${t} <span class="muted">· ${Object.entries(ATEND).map(([a,n])=>n+' '+A.filter(l=>(l.atendimento||'particular')===a).length).join(' · ')}</span></span><b>${A.length}</b><span class="muted" style="width:110px;text-align:right">${brl(s(A))}</span></div>`; }).join('')}`; }};
WIDGETS.fin.cons_pag = {t:'Lista: recebido por forma de pagamento', tam:'card', f:()=>{ const L=consMes().filter(l=>l.pago&&Number(l.valor)>0), por={}; L.forEach(l=>{ const k=l.forma_pagamento||'Não informado'; por[k]=(por[k]||0)+Number(l.valor); });
  return `<h3>Recebido no mês por forma de pagamento</h3>${Object.entries(por).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="list-item"><span class="grow">${esc(k)}</span><b>${brl(v)}</b></div>`).join('')||'<div class="empty">Nada recebido neste mês.</div>'}`; }};
WIDGETS.fin.aniv = {t:'Lista: aniversariantes da semana', tam:'card', f:()=>{ const dias=[...Array(8)].map((_,i)=>ymd(i).slice(5)); const A=listaPacientes().filter(p=>p.ativo!==false&&p.nascimento&&dias.includes(p.nascimento.slice(5))).sort((a,b)=>dias.indexOf(a.nascimento.slice(5))-dias.indexOf(b.nascimento.slice(5)));
  return `<h3>Aniversariantes da semana</h3>${A.map(p=>`<div class="list-item" style="cursor:pointer" onclick="abrirCliente('${p.id}')"><span class="grow"><b>${esc(p.nome)}</b> <span class="muted">· ${fdata(p.nascimento).slice(0,5)}</span></span><span class="muted">faz ${(idadeDe(p.nascimento)||0)+(p.nascimento.slice(5)===hoje().slice(5)?0:1)} ano(s)</span></div>`).join('')||'<div class="empty">Ninguém faz aniversário nos próximos 7 dias.</div>'}`; }};
WIDGETS.fin.prox_rec = {t:'Lista: a receber', tam:'card', f:()=>{ const L=consultas().filter(l=>!l.pago).sort((a,b)=>a.data.localeCompare(b.data));
  return `<h3>Consultas a receber</h3>${L.slice(0,10).map(l=>`<div class="list-item"><span class="grow">${esc(nomeCliPuro(l.cliente_id))} <span class="muted">· ${fdata(l.data)} · ${TIPOS_CONS[l.consulta_tipo]}</span></span><b>${brl(l.valor)}</b><button class="btn sm" onclick="baixar('${l.id}')">Receber</button></div>`).join('')||'<div class="empty">Nada a receber.</div>'}`; }};
PAINEL_PADRAO.escritorio = ['cons_mes','fat_mes','ticket','nf_pend','graf_fluxo','cons_atend','cons_pag','aniv'].map(id=>({id}));

/* =====================================================================
   USUÁRIOS (dentro do Painel, só a titular): secretária com nível menor
   ===================================================================== */
AREAS_PERM.splice(0, AREAS_PERM.length,
  ['consultas','Consultas e notas fiscais',[['registrar','Registrar consultas do dia e emitir notas (inclusive de dias anteriores)'],['valor','Alterar o valor fora da tabela de preços (dar desconto)'],['relatorios','Ver painel, relatórios e totais de faturamento (função de gerente)'],['exportar','Exportar para Excel']]],
  ['clientes','Pacientes e responsáveis',[['ver','Ver'],['editar','Cadastrar e editar'],['excluir','Excluir']]]);
Object.keys(PRESETS).forEach(k=>delete PRESETS[k]);
Object.assign(PRESETS, {
  operador:{consultas:{registrar:true}, clientes:{ver:true,editar:true}},
  leitura:{clientes:{ver:true}},
  completo:{consultas:{registrar:true,valor:true,relatorios:true,exportar:true}, clientes:{ver:true,editar:true,excluir:true}} });
window.carregarAssinaturas = async () => {};
VIEWS.usuarios = () => {
  if(!ehDono()){ S.view='consultas'; return render(); }
  $('#view').innerHTML = `<div class="filters"><button class="btn" onclick="S.view='painel';render()">‹ Painel</button><span class="grow"></span><button class="btn pri" onclick="formMembro()">+ Usuário</button></div>
  <div class="card" style="margin-bottom:14px"><h3>Como funciona</h3>
    <p style="margin:0 0 6px">Cadastre o nome e o e-mail da pessoa e marque as permissões. Ela recebe um convite por e-mail para criar a senha.</p>
    <p class="muted" style="margin:0;font-size:13px">Sempre só da titular: alterar ou excluir consultas de dias anteriores, registrar consulta com data passada (salvo autorização temporária, no cadastro da usuária), cancelar nota fiscal, mudar a tabela de preços, buscar notas do portal e cadastrar usuários.</p></div>
  <div class="card" style="margin-bottom:14px"><div class="row" style="gap:8px;flex-wrap:wrap"><b>Sua conta: saída automática por inatividade</b>
    <span class="muted">sair depois de</span><input id="cfgInat" type="number" min="0" step="1" value="${Number(S.cfgCons?.inatividade_dono_min)||0}" style="width:70px;padding:4px 8px">
    <span class="muted">minutos sem usar (0 = nunca)</span><button class="btn sm pri" onclick="salvarInatividade()">Salvar</button></div>
    <p class="muted" style="margin:6px 0 0;font-size:12.5px">O tempo de cada usuária (secretária) é definido no cadastro dela, em Editar.</p></div>
  <div class="card" style="padding:0"><table><thead><tr><th>Usuário</th><th>Situação</th><th>Permissões</th><th></th></tr></thead><tbody>
  ${(S.membros||[]).map(m=>`<tr><td><b>${esc(m.nome)}</b><br><span class="muted">${esc(m.email)}</span></td>
    <td>${!m.ativo?'<span class="pill neu">Bloqueado</span>':m.user_id?'<span class="pill ok">Ativo</span>':'<span class="pill wait">Convite enviado</span>'}</td>
    <td class="muted" style="font-size:12.5px">${esc(resumoPerm(m.permissoes))}<br>Sai após ${Math.max(1,Number(m.permissoes?.inatividade_min)||1)} min sem uso${(()=>{ const t=m.permissoes?.consultas?.retro_ate; return t && new Date(t)>new Date() ? '<br><b style="color:#9a5b00">Dias anteriores liberados até '+new Date(t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</b>' : ''; })()}</td><td class="num"><button class="btn sm" onclick="formMembro('${m.id}')">Editar</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty">Nenhum usuário além de você.</td></tr>'}
  </tbody></table></div>`;
};
/* Usuários: link no rodapé do menu, logo acima de Sair (só a titular) */
const _renderUsu = render;
render = () => { _renderUsu(); let a=document.getElementById('lnkUsuarios');
  if(!a){ a=document.createElement('a'); a.id='lnkUsuarios'; a.textContent='👤 Usuários'; a.style.cssText='display:block;margin-bottom:6px;cursor:pointer;font-weight:600';
    a.onclick=()=>{ S.view='usuarios'; render(); window.scrollTo(0,0); }; const f=document.querySelector('.foot'); if(f) f.prepend(a); }
  a.style.display = ehDono() ? 'block' : 'none'; a.classList.toggle('on', S.view==='usuarios');
  if(!verTotais() && S.view==='consultas') $('#periodoBox')?.classList.add('hidden'); };
// cancelar nota e receber consulta de dia anterior: só a titular
const _cancelarOrig = window.cancelarNfse;
window.cancelarNfse = id => ehDono() ? _cancelarOrig(id) : toast('Acesso negado: cancelamento de nota fiscal');
const _baixarOrig = window.baixar;
window.baixar = id => { const l=byId(S.lanc,id); if(!ehDono() && l && l.data<hoje() && !retroLib()){ toast('Acesso negado: Consulta com data anterior a hoje'); return; } return _baixarOrig(id); };

/* =====================================================================
   RELATÓRIOS do consultório: só consultas (receitas), sem despesas
   ===================================================================== */
const RQ = {preset:'mes', de:'', ate:'', tipo:'', atend:'', forma:'', nf:'', decl:'', agrupar:'mes', ordem:'data'};
const RQ0 = JSON.parse(JSON.stringify(RQ));
const AGR_C = {mes:'Mês', tipo:'Tipo de consulta', atend:'Atendimento', forma:'Forma de pagamento', paciente:'Paciente', tomador:'Nota em nome de'};
const relConsDados = () => {
  const [de, ate] = periodoPreset(RQ.preset, RQ);
  let L = consultas().filter(l => l.data>=de && l.data<=ate);
  if(RQ.tipo) L = L.filter(l => l.consulta_tipo===RQ.tipo);
  if(RQ.atend) L = L.filter(l => (l.atendimento||'particular')===RQ.atend);
  if(RQ.forma) L = L.filter(l => (l.forma_pagamento||'Não informado')===RQ.forma);
  if(RQ.nf==='emitida') L = L.filter(l => l.nf_emitida); else if(RQ.nf==='pend') L = L.filter(nfPendente); else if(RQ.nf==='sem') L = L.filter(l => !l.nf_emitida);
  if(RQ.decl==='sim') L = L.filter(l => l.declarado); else if(RQ.decl==='nao') L = L.filter(l => !l.declarado);
  return {L, de, ate};
};
const chaveCons = l => { switch(RQ.agrupar){
  case 'tipo': return [l.consulta_tipo, TIPOS_CONS[l.consulta_tipo]];
  case 'atend': { const a=l.atendimento||'particular'; return [a, ATEND[a]]; }
  case 'forma': { const f=Number(l.valor)>0 ? (l.forma_pagamento||'Não informado') : 'Sem custo'; return [f, f]; }
  case 'paciente': return [l.cliente_id||'∅', nomeCliPuro(l.cliente_id)||'(sem paciente)'];
  case 'tomador': { const t=tomadorDe(l); return [t?.id||'∅', t?.nome||'(sem tomador)']; }
  default: { const m=ym(l.data); return [m, MES_C[+m.slice(5)-1]+'/'+m.slice(0,4)]; } } };
VIEWS.relatorios = () => {
  const {L, de, ate} = relConsDados();
  const sum = a => a.reduce((s,l)=>s+Number(l.valor),0);
  const cob = L.filter(l=>Number(l.valor)>0), decl = L.filter(l=>l.declarado), comNf = L.filter(l=>l.nf_emitida), pend = L.filter(nfPendente);
  const tot = sum(L);
  const G = {}; L.forEach(l => { const [k,n]=chaveCons(l); const g=G[k]=G[k]||{k,n,q:0,c:0,v:0,d:0,nf:0,p:0}; g.q++; if(Number(l.valor)>0) g.c++; g.v+=Number(l.valor); if(l.declarado) g.d+=Number(l.valor); if(l.nf_emitida) g.nf++; if(nfPendente(l)) g.p++; });
  let GR = Object.values(G); GR.sort(RQ.agrupar==='mes' ? (a,b)=>a.k.localeCompare(b.k) : RQ.agrupar==='tipo' ? (a,b)=>Object.keys(TIPOS_CONS).indexOf(a.k)-Object.keys(TIPOS_CONS).indexOf(b.k) : (a,b)=>b.v-a.v||b.q-a.q);
  const nAt = ['tipo','atend','forma','nf','decl'].filter(k=>RQ[k]).length;
  const sel = (k, opts, ph) => `<select onchange="RQ['${k}']=this.value;VIEWS.relatorios()">${ph!=null?`<option value="">${ph}</option>`:''}${opts.map(([v,t])=>`<option value="${esc(v)}" ${RQ[k]===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const formas = [...new Set(FORMAS_CONS.concat(consultas().map(l=>l.forma_pagamento).filter(Boolean)))];
  const L2 = L.slice().sort(RQ.ordem==='valor' ? (a,b)=>b.valor-a.valor : RQ.ordem==='paciente' ? (a,b)=>nomeCliPuro(a.cliente_id).localeCompare(nomeCliPuro(b.cliente_id)) : (a,b)=>b.data.localeCompare(a.data));
  $('#view').innerHTML = caixaFiltros('relc', `<div class="card no-print" style="margin-bottom:14px"><div class="filters" style="margin-bottom:8px">
    <select onchange="RQ.preset=this.value;render()">${[['mes','Mês selecionado'],['mesant','Mês anterior'],['tri','Trimestre'],['sem','Semestre'],['ano','Ano'],['12m','Últimos 12 meses'],['tudo','Todo o período'],['pers','Personalizado']].map(([v,t])=>`<option value="${v}" ${RQ.preset===v?'selected':''}>${t}</option>`).join('')}</select>
    ${RQ.preset==='pers'?`<input type="date" value="${de}" onchange="RQ.de=this.value;VIEWS.relatorios()"> <span class="muted">a</span> <input type="date" value="${ate}" onchange="RQ.ate=this.value;VIEWS.relatorios()">`:''}
    ${sel('tipo', Object.entries(TIPOS_CONS), 'Todos os tipos de consulta')}
    ${sel('atend', Object.entries(ATEND), 'Particular e Cartão Serra')}
    ${sel('forma', formas.map(f=>[f,f]), 'Qualquer forma de pagamento')}
    ${sel('nf', [['emitida','Com nota emitida'],['pend','Nota pendente'],['sem','Sem nota']], 'Com e sem nota')}
    ${sel('decl', [['sim','Declaradas (tributável)'],['nao','Não declaradas']], 'Declaradas e não declaradas')}</div>
    <div class="filters" style="margin:0"><span class="muted">Agrupar por</span>${sel('agrupar', Object.entries(AGR_C))}
    <span class="grow"></span><button class="btn" onclick="Object.assign(RQ,JSON.parse(JSON.stringify(RQ0)),{agrupar:RQ.agrupar});render()">Limpar filtros</button>
    ${ehDono()||pode('consultas','exportar')?'<button class="btn" onclick="exportarRelCons()">Exportar Excel</button>':''}<button class="btn" onclick="window.print()">PDF / imprimir</button></div></div>`, nAt) + `
  <p class="muted" style="margin:-4px 0 12px">Período ${fdata(RQ.preset==='tudo'&&L.length?L.map(l=>l.data).sort()[0]:de)} a ${fdata(RQ.preset==='tudo'&&L.length?L.map(l=>l.data).sort().pop():ate)}</p>
  <div class="grid g4">
    <div class="card kpi">${kpiHtml('Consultas', L.length, Object.keys(TIPOS_CONS).map(k=>TIPOS_CONS[k].split(' ')[0]+' '+L.filter(l=>l.consulta_tipo===k).length).join(' · '))}</div>
    <div class="card kpi">${kpiHtml('Faturado', brl(tot), cob.length+' consulta(s) cobrada(s)')}</div>
    <div class="card kpi">${kpiHtml('Valor médio', brl(cob.length?tot/cob.length:0), 'por consulta cobrada')}</div>
    <div class="card kpi">${kpiHtml('Declarado (tributável)', brl(sum(decl)), comNf.length+' nota(s) emitida(s)'+(pend.length?' · '+pend.length+' pendente(s)':''), pend.length?'':'')}</div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Faturamento e consultas por mês</h3><div class="chart-box"><canvas id="chRcMes"></canvas></div></div>
    <div class="card"><h3>Faturamento por ${RQ.agrupar==='mes'?'tipo de consulta':AGR_C[RQ.agrupar].toLowerCase()}</h3><div class="chart-box"><canvas id="chRcPizza"></canvas></div></div>
  </div>
  <div class="card" style="margin-top:14px;padding:0"><div style="padding:16px 18px 0"><h3>Resumo por ${AGR_C[RQ.agrupar].toLowerCase()}</h3></div><div class="tbl-wrap" style="max-height:none"><table id="tblRcAgr"><thead><tr><th>${AGR_C[RQ.agrupar]}</th><th class="num">Consultas</th><th class="num">Cobradas</th><th class="num">Faturado</th><th class="num">Declarado</th><th class="num">Notas emitidas</th><th class="num">Notas pendentes</th><th class="num">% do faturado</th></tr></thead><tbody>
    ${GR.map(g=>`<tr><td><b>${esc(g.n)}</b></td><td class="num">${g.q}</td><td class="num">${g.c}</td><td class="num">${brl(g.v)}</td><td class="num">${g.d?brl(g.d):''}</td><td class="num">${g.nf||''}</td><td class="num ${g.p?'neg':''}">${g.p||''}</td><td class="num muted">${tot&&g.v?(g.v/tot*100).toFixed(1).replace('.',',')+'%':''}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">Nenhuma consulta com esses filtros.</td></tr>'}
    ${GR.length?`<tr><td><b>Total</b></td><td class="num"><b>${L.length}</b></td><td class="num"><b>${cob.length}</b></td><td class="num"><b>${brl(tot)}</b></td><td class="num"><b>${brl(sum(decl))}</b></td><td class="num"><b>${comNf.length}</b></td><td class="num"><b>${pend.length}</b></td><td></td></tr>`:''}
  </tbody></table></div></div>
  <div class="card" style="margin-top:14px;padding:0"><div style="padding:16px 18px 0" class="row"><h3 class="grow">Todas as consultas (${L.length})</h3>
    <select class="no-print" onchange="RQ.ordem=this.value;VIEWS.relatorios()" style="padding:5px 8px;border:1px solid var(--line);border-radius:6px;margin-bottom:12px">${[['data','Ordenar por data'],['valor','Por valor'],['paciente','Por paciente']].map(([v,t])=>`<option value="${v}" ${RQ.ordem===v?'selected':''}>${t}</option>`).join('')}</select></div>
  <div class="tbl-wrap" style="max-height:none"><table><thead><tr><th>Data</th><th>Paciente</th><th>Tipo</th><th>Atendimento</th><th>Nota em nome de</th><th>Pagamento</th><th>Declarado</th><th class="num">Valor</th><th>Nota</th></tr></thead><tbody>
  ${L2.map(l=>{ const t=tomadorDe(l); return `<tr style="cursor:pointer" onclick="formConsulta('${l.id}')"><td>${fdata(l.data)}</td><td>${esc(nomeCliPuro(l.cliente_id))}</td><td>${TIPOS_CONS[l.consulta_tipo]}</td><td>${ATEND[l.atendimento||'particular']}${convTxt(l)}</td><td>${esc(t?.nome||'')}</td><td>${esc(Number(l.valor)>0?(l.forma_pagamento||''):'Sem custo')}</td><td>${l.declarado?'Sim':'Não'}</td><td class="num">${brl(l.valor)}</td><td>${pillNf(l)}</td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">Nenhuma consulta com esses filtros.</td></tr>'}
  </tbody></table></div></div>`;
  window._relCons = {L:L2, de, ate};
  // gráfico mês a mês: faturamento (barras) e nº de consultas (linha)
  const ms = [...new Set(L.map(l=>ym(l.data)))].sort(); const meses=[]; if(ms.length){ let c=ms[0], g=0; while(c<=ms[ms.length-1] && g<400){ meses.push(c); c=ym(addMeses(c+'-01',1)); g++; } }
  if(meses.length) graficos.push(new Chart($('#chRcMes'),{data:{labels:meses.map(m=>MES_C[+m.slice(5)-1]+'/'+m.slice(2,4)),datasets:[
    {type:'bar',label:'Faturado',data:meses.map(m=>sum(L.filter(l=>ym(l.data)===m))),backgroundColor:CORES[0],borderRadius:4,borderSkipped:'bottom',maxBarThickness:22,yAxisID:'y'},
    {type:'line',label:'Consultas',data:meses.map(m=>L.filter(l=>ym(l.data)===m).length),borderColor:CORES[1],backgroundColor:CORES[1],tension:.3,yAxisID:'y1'}]},
    options:{...optsBar(), scales:{...(optsBar().scales||{}), y1:{position:'right',beginAtZero:true,grid:{display:false},ticks:{precision:0}}}}}));
  else $('#chRcMes').parentElement.innerHTML='<div class="empty">Sem dados.</div>';
  const ag0=RQ.agrupar; if(ag0==='mes') RQ.agrupar='tipo'; const pz={}; L.forEach(l=>{ const [,n]=chaveCons(l); pz[n]=(pz[n]||0)+Number(l.valor); }); RQ.agrupar=ag0;
  let pares=Object.entries(pz).filter(p=>p[1]>0).sort((a,b)=>b[1]-a[1]); if(pares.length>8){ const r=pares.slice(7).reduce((s,p)=>s+p[1],0); pares=pares.slice(0,7).concat([['Outros',r]]); }
  if(pares.length) graficos.push(new Chart($('#chRcPizza'),{type:'doughnut',data:{labels:pares.map(p=>p[0]),datasets:[{data:pares.map(p=>p[1]),backgroundColor:pares.map((p,i)=>CORES[i]),borderColor:'#fff',borderWidth:2}]},
    options:{maintainAspectRatio:false,cutout:'62%',plugins:{legend:{position:'right',labels:{boxWidth:10,color:'#5f6670'}},tooltip:{callbacks:{label:c=>' '+c.label+': '+brl(c.raw)+(tot?' ('+(c.raw/tot*100).toFixed(1).replace('.',',')+'%)':'')}}}}}));
  else $('#chRcPizza').parentElement.innerHTML='<div class="empty">Sem faturamento no filtro.</div>';
};
window.exportarRelCons = () => { const {L,de,ate} = window._relCons||{L:[]}; const wb=XLSX.utils.book_new();
  const t=$('#tblRcAgr'); if(t) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(t,{raw:false}), 'Por '+AGR_C[RQ.agrupar].slice(0,24));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(L.map(l=>{ const p=byId(S.clientes,l.cliente_id), tm=tomadorDe(l);
    return {Data:fdata(l.data), Paciente:p?.nome||'', Tipo:TIPOS_CONS[l.consulta_tipo], Atendimento:ATEND[l.atendimento||'particular'], 'Nota em nome de':tm?.nome||'', 'CPF do tomador':tm?.documento||'', 'Forma de pagamento':Number(l.valor)>0?(l.forma_pagamento||''):'Sem custo', Convênio:l.convenio||'', Carteirinha:l.convenio_carteirinha||'', Desconto:Number(l.desconto)||0, Valor:Number(l.valor), Declarado:l.declarado?'Sim':'Não', 'Nº NF':l.nf_numero||'', 'Emissão da NF':l.nf_emitida?fdh(l.nf_emitida_em):''}; })), 'Consultas');
  XLSX.writeFile(wb, `relatorio_consultas_${de}_a_${ate}.xlsx`); };

/* painel: só indicadores de consultório, nada de despesas, contas ou cartões */
['saldo','rec_mes','desp_mes','res_mes','a_receber','a_pagar','vencidos','graf_cat','graf_cat_rec','prox_venc','lista_venc','saldos','cartoes_lim','atraso_cli','prox_rec'].forEach(k=>delete WIDGETS.fin[k]);
WIDGETS.fin.graf_fluxo = {t:'Gráfico: faturamento, 12 meses', tam:'card', f:()=>`<h3>Faturamento, últimos 12 meses</h3><div class="chart-box"><canvas></canvas></div>`, depois:(c,el)=>{
  const meses=[]; for(let i=11;i>=0;i--) meses.push(ym(addMeses(S.mes+'-01',-i)));
  graficos.push(new Chart(el.querySelector('canvas'),{type:'bar',data:{labels:meses.map(m=>MES_C[+m.slice(5)-1]+'/'+m.slice(2,4)),datasets:[
    {label:'Faturado',data:meses.map(m=>consultas().filter(l=>ym(l.data)===m).reduce((s,l)=>s+Number(l.valor),0)),backgroundColor:CORES[0],borderRadius:4,borderSkipped:'bottom',maxBarThickness:16}]},options:optsBar()})); }};

/* telefone no formato (38) 9 9209-4422, formatado enquanto digita */
mascaraTel = v => { let d = String(v||'').replace(/\D/g,''); if(d.length>11 && d.startsWith('55')) d = d.slice(2);
  if(d.length===11) return `(${d.slice(0,2)}) ${d[2]} ${d.slice(3,7)}-${d.slice(7)}`;
  if(d.length===10) return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;
  return String(v||''); };
const telParcial = v => { const d = String(v||'').replace(/\D/g,'').slice(0,11); if(!d) return '';
  if(d.length<=2) return '(' + d; let s = `(${d.slice(0,2)}) `, r = d.slice(2);
  if(d.length===11 || (r[0]==='9' && r.length>1)){ s += r[0] + (r.length>1?' ':''); r = r.slice(1); }
  return s + (r.length>4 ? r.slice(0,4)+'-'+r.slice(4) : r); };
document.addEventListener('input', e => { const t = e.target; if(!(t instanceof HTMLInputElement) || !/^kTel\d*$/.test(t.id)) return;
  if(e.inputType && e.inputType.startsWith('delete')) return; const fim = t.selectionStart===t.value.length; t.value = telParcial(t.value); if(fim) t.setSelectionRange(t.value.length, t.value.length); });

/* secretária: recarrega as permissões a cada minuto (autorização temporária dada pela titular vale sem precisar sair e entrar) */
setInterval(() => { if(!S.membro || !S.user || ehDono()) return;
  sb.from('membros').select('permissoes,ativo').eq('user_id', S.user.id).maybeSingle().then(r => { if(r.data){ const antes = retroLib(); S.membro.permissoes = r.data.permissoes; if(antes !== retroLib() && S.view==='consultas') render(); } }); }, 60000);

/* exclusão pela secretária: motivo obrigatório; fica registrada para a titular, fora dos totais */
window.excluirComMotivo = ed => {
  const p = byId(S.clientes, ed.cliente_id);
  abrirModal(`<h3>Excluir consulta</h3>
  <p style="margin-top:0">${fdata(ed.data)} · ${esc(p?.nome||'')} · ${TIPOS_CONS[ed.consulta_tipo]} · ${brl(ed.valor)}</p>
  <label class="f"><span>Motivo da exclusão</span><textarea id="exMot" rows="3" placeholder="Ex.: consulta lançada em duplicidade"></textarea></label>
  <div class="err" id="exErr"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Voltar</button><button class="btn danger" id="exOk">Excluir consulta</button></div>`);
  $('#exOk').onclick = async () => { const m = $('#exMot').value.trim();
    if(m.length < 5){ $('#exErr').textContent = 'Escreva o motivo da exclusão.'; return; }
    $('#exOk').disabled = true;
    const r = await sb.rpc('excluir_consulta', {p_id: ed.id, p_motivo: m});
    if(r.error){ $('#exErr').textContent = r.error.message; $('#exOk').disabled = false; return; }
    S.lanc = S.lanc.filter(x => x.id !== ed.id); modalSujo = false; fecharModal(); toast('Consulta excluída.'); render(); };
};
window.verExcluidas = async () => {
  const { data, error } = await sb.from('consultas_excluidas').select('*').order('excluida_em', {ascending:false}).limit(500);
  if(error){ toast(error.message); return; }
  S.nExcluidas = (data||[]).length;
  abrirModal(`<h3>Consultas excluídas pela secretária</h3>
  <p class="muted" style="margin-top:-6px;font-size:13px">Só para consulta: não entram em consultas, totais, painel nem relatórios.</p>
  <div class="tbl-wrap" style="max-height:60vh"><table><thead><tr><th>Excluída em</th><th>Por</th><th>Consulta</th><th>Paciente</th><th class="num">Valor</th><th>Motivo</th><th></th></tr></thead><tbody>
  ${(data||[]).map(x=>`<tr><td>${new Date(x.excluida_em).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'})}</td><td>${esc(x.excluida_por_nome||'')}</td>
    <td>${fdata(x.data)}<br><span class="muted" style="font-size:12px">${TIPOS_CONS[x.tipo]||esc(x.tipo||'')} · ${ATEND[x.atendimento||'particular']||''}</span></td><td>${esc(x.paciente||'')}</td><td class="num">${brl(x.valor||0)}</td><td>${esc(x.motivo)}</td><td class="num"><button class="btn sm danger" onclick="apagarExcluida('${x.id}')">Apagar</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Nenhuma consulta excluída pela secretária.</td></tr>'}
  </tbody></table></div>
  <div class="modal-actions">${(data||[]).length?'<button class="btn danger" style="margin-right:auto" onclick="apagarExcluida()">Apagar todos</button>':''}<button class="btn pri" onclick="fecharModal()">Fechar</button></div>`, {largo:true});
};
window.apagarExcluida = id => confirmar(id ? 'Apagar este registro de consulta excluída? Não dá para desfazer.' : 'Apagar todos os registros de consultas excluídas? Não dá para desfazer.', async () => {
  const r = id ? await sb.from('consultas_excluidas').delete().eq('id', id).select('id') : await sb.from('consultas_excluidas').delete().not('id','is',null).select('id');
  if(r.error){ toast(r.error.message); return; }
  toast((r.data||[]).length + ' registro(s) apagado(s).'); S.nExcluidas = Math.max(0,(S.nExcluidas||0)-(r.data||[]).length); render(); setTimeout(verExcluidas, 50); });

/* saída automática por inatividade (usuárias; a titular não sai sozinha). Tempo em escritorio.config.inatividade_min */
// minutos sem uso até sair: titular pela configuração dela (0 = nunca); usuária pelo próprio cadastro
const tempoInatividade = () => ehDono() ? (Number(S.cfgCons?.inatividade_dono_min) || 0) : Math.max(1, Number(S.membro?.permissoes?.inatividade_min) || 1);
window.salvarInatividade = async () => { const n = Math.floor(Number($('#cfgInat').value));
  if(!(n >= 0)){ toast('Informe os minutos (0 para nunca sair).'); return; }
  const config = {...(S.cfgCons||{}), inatividade_dono_min: n};
  const r = await sb.from('escritorio').update({config}).eq('id',1).select();
  if(r.error || !r.data?.length){ toast('Não foi possível salvar: '+(r.error?.message||'sem permissão')); return; }
  S.cfgCons = config; toast(n ? 'Sua conta sai sozinha depois de '+n+' minuto'+(n>1?'s':'')+' sem uso.' : 'Sua conta não sai sozinha.'); };
(() => { let ultimo = Date.now(), avisoAte = 0;
  ['mousemove','mousedown','keydown','touchstart','scroll','wheel'].forEach(ev => addEventListener(ev, () => { ultimo = Date.now(); }, {passive:true, capture:true}));
  setInterval(async () => {
    const min = S.user ? tempoInatividade() : 0;
    if(!min){ ultimo = Date.now(); return; }
    if(Date.now() - ultimo < min*60000) return;
    ultimo = Date.now();
    // aviso na tela de entrada, sem recarregar a página; some quando a pessoa entrar de novo
    try{ if(!document.getElementById('avisoInat')){ const d = document.createElement('p'); d.id = 'avisoInat';
      d.textContent = 'Sessão encerrada por inatividade. Entre de novo.';
      d.style.cssText = 'margin:10px 0 0;font-size:13px;text-align:center;color:#9a5b00;font-weight:600';
      (document.getElementById('loginForm') || document.getElementById('login')).appendChild(d); } }catch(e){ console.error('aviso', e); }
    avisoAte = Date.now() + 3000; // ignora o "entrou" atrasado que o próprio encerramento pode disparar
    await sb.auth.signOut({scope:'local'});
  }, 5000);
  sb.auth.onAuthStateChange((ev, sessao) => { if(ev === 'SIGNED_IN' && sessao?.user && Date.now() > avisoAte) document.getElementById('avisoInat')?.remove(); });
})();
