/* =====================================================================
   PRONTUÁRIO ELETRÔNICO (pediatria)
   Médico registra; titular só lê; secretária não vê (o banco garante).
   Atendimento e medidas: o autor altera nas primeiras 24 h; depois, adendo.
   Receitas e atestados emitidos não mudam (podem ser reimpressos).
   ===================================================================== */
const prontMedico = () => !ehDono() && !!S.membro?.permissoes?.prontuario?.editar;
const prontVer = () => ehDono() || prontMedico();
const PR = { aba:'atend', cache:{}, graf:'peso', modo:'z', busca:'' };

const TESTES_NEO = [['pezinho','Teste do pezinho'],['linguinha','Teste da linguinha'],['orelhinha','Teste da orelhinha'],['olhinho','Teste do olhinho'],['bochechinha','Teste da bochechinha']];
const RES_NEO = {normal:'Normal', alterado:'Alterado', pendente:'Pendente', nao_realizado:'Não realizado'};
const VACINAS_PNI = ['BCG','Hepatite B','Pentavalente (DTP+Hib+HB)','VIP (poliomielite inativada)','VOP (poliomielite oral)','Rotavírus','Pneumocócica 10-valente','Pneumocócica 13-valente','Pneumocócica 15/20-valente','Meningocócica C','Meningocócica ACWY','Meningocócica B','Febre amarela','Tríplice viral (SCR)','Tetraviral (SCRV)','Varicela','Hepatite A','DTP (tríplice bacteriana)','DTPa (acelular)','dTpa','Influenza','Covid-19','HPV','Dengue','VSR (nirsevimabe)','Outra'];
const DOSES = ['1ª dose','2ª dose','3ª dose','Dose única','Reforço','1º reforço','2º reforço','Anual'];
const DOC_TIPOS = {receita:'Receita', exames:'Solicitação de exames', atestado:'Atestado', relatorio:'Relatório médico', declaracao:'Declaração de comparecimento'};

const fdh2 = ts => ts ? new Date(ts).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).replace(',',' às') : '';
const num = v => v===''||v==null ? null : Number(String(v).replace(',','.'));
const fmtN = (v,d=1) => v==null||v==='' ? '' : Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const autorTxt = r => r.autor_nome ? esc(r.autor_nome)+(r.autor_crm?' · CRM '+esc(r.autor_crm):'') : '';
const editavel = r => prontMedico() && r.autor_id===S.user.id && (Date.now()-new Date(r.created_at).getTime()) < 24*3600e3;

// idade em meses (fração) na data da medida
const mesesEntre = (nasc, data) => { const a=new Date(nasc+'T12:00'), b=new Date(data+'T12:00'); return (b-a)/864e5/30.4375; };
const idadeDetalhada = (nasc, ref=hoje()) => { if(!nasc) return ''; const a=new Date(nasc+'T12:00'), b=new Date(ref+'T12:00');
  let m=(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth(); let d=b.getDate()-a.getDate(); if(d<0){ m--; d+=new Date(b.getFullYear(),b.getMonth(),0).getDate(); }
  const an=Math.floor(m/12), me=m%12; if(m<1) return d+(d===1?' dia':' dias');
  if(an<1) return me+(me===1?' mês':' meses')+(d?' e '+d+(d===1?' dia':' dias'):'');
  return an+(an===1?' ano':' anos')+(me?' e '+me+(me===1?' mês':' meses'):''); };

/* ---------- curvas da OMS: escore z pelo método LMS ---------- */
function lmsEm(ind, sexo, meses){
  const t = OMS_LMS[ind]?.[sexo]; if(!t) return null;
  const tab = Array.isArray(t) ? t : (meses < 24 ? t.ate24 : t.de24);
  if(meses < 0 || meses > 60) return null;
  let i = tab.findIndex(r => r[0] >= meses); if(i<0) return null; if(tab[i][0]===meses || i===0) return tab[i].slice(1);
  const a=tab[i-1], b=tab[i], f=(meses-a[0])/(b[0]-a[0]); return [1,2,3].map(k=>a[k]+(b[k]-a[k])*f);
}
const valorZ = ([L,M,S], z) => L===0 ? M*Math.exp(S*z) : M*Math.pow(1+L*S*z, 1/L);
function escoreZ(ind, sexo, meses, y){
  const p = lmsEm(ind, sexo, meses); if(!p || !(y>0)) return null; const [L,M,S]=p;
  let z = L===0 ? Math.log(y/M)/S : (Math.pow(y/M, L)-1)/(L*S);
  if(['peso','imc'].includes(ind) && Math.abs(z)>3){ // ajuste da OMS para valores extremos
    if(z>3){ const s3=valorZ(p,3), s2=valorZ(p,2); z = 3+(y-s3)/(s3-s2); }
    else { const s3=valorZ(p,-3), s2=valorZ(p,-2); z = -3+(y-s3)/(s2-s3); } }
  return Math.round(z*100)/100;
}
// classificação do Ministério da Saúde (SISVAN), 0 a 5 anos
function classifica(ind, z){
  if(z==null) return '';
  if(ind==='peso') return z<-3?'Muito baixo peso':z<-2?'Baixo peso':z<=2?'Peso adequado':'Peso elevado';
  if(ind==='est') return z<-3?'Muito baixa estatura':z<-2?'Baixa estatura':'Estatura adequada';
  if(ind==='imc') return z<-3?'Magreza acentuada':z<-2?'Magreza':z<=1?'Eutrofia':z<=2?'Risco de sobrepeso':z<=3?'Sobrepeso':'Obesidade';
  if(ind==='pc') return z<-2?'Abaixo do esperado':z<=2?'Adequado':'Acima do esperado';
  return '';
}
const corZ = (ind, z) => z==null ? '' : (ind==='est' ? (z<-2?'neg':'') : (Math.abs(z)>2?'neg':(ind==='imc'&&z>1?'neg':'')));

/* ---------- carregar o prontuário de um paciente ---------- */
async function carregarPront(pid, forcar){
  if(PR.cache[pid] && !forcar) return PR.cache[pid];
  const t = (n,o='created_at') => q(sb.from(n).select('*').eq('paciente_id',pid).order(o,{ascending:false}));
  const [fi, at, me, al, va, tr, dc] = await Promise.all([
    q(sb.from('pront_ficha').select('*').eq('paciente_id',pid)), t('pront_atendimentos','data'), t('pront_medidas','data'), t('pront_alergias'), t('pront_vacinas','data'), t('pront_triagem'), t('pront_documentos')]);
  const ids = at.map(a=>a.id), ad = ids.length ? await q(sb.from('pront_adendos').select('*').in('atendimento_id',ids).order('created_at')) : [];
  return PR.cache[pid] = { ficha: fi[0]||null, atend: at, adendos: ad, medidas: me, alergias: al, vacinas: va, triagem: tr, docs: dc };
}

window.abrirProntuario = pid => { if(!prontVer()) return; S.cliAtual=pid; S.view='prontuario'; PR.aba='atend'; render(); window.scrollTo(0,0); };

/* ---------- tela: fila de atendimento (consultas do dia cadastradas pela recepção) ---------- */
let prFilaT;
VIEWS.atendimentos = async () => {
  if(!prontVer()){ S.view='consultas'; return render(); }
  clearTimeout(prFilaT);
  let at = [];
  try{ at = await q(sb.from('pront_atendimentos').select('id,lancamento_id,paciente_id,created_at,autor_nome').eq('data', hoje())); }catch(e){}
  if(S.view!=='atendimentos') return;
  const hojeL = consultas().filter(l=>l.data===hoje()).sort((a,b)=>(a.created_at||'').localeCompare(b.created_at||''));
  const atDe = l => at.find(a=>a.lancamento_id===l.id);
  const fila = hojeL.filter(l=>!atDe(l)), feitos = hojeL.filter(l=>atDe(l));
  const hm = ts => ts ? new Date(ts).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}) : '';
  const espera = ts => { if(!ts) return ''; const m=Math.max(0,Math.round((Date.now()-new Date(ts))/60000)); return m<60 ? m+' min' : Math.floor(m/60)+' h '+(m%60)+' min'; };
  const b = PR.busca.trim().toLowerCase();
  const pacs = b.length>=2 ? S.clientes.filter(c=>ehPaciente(c) && (c.nome||'').toLowerCase().includes(b)).slice(0,20) : [];
  const linhaPac = (l, extra) => { const p=byId(S.clientes,l.cliente_id); return `<span class="grow"><b>${esc(p?.nome||'')}</b><br><span class="muted" style="font-size:12px">${TIPOS_CONS[l.consulta_tipo]||''}${p?.nascimento?' · '+idadeDetalhada(p.nascimento):''}${extra||''}</span></span>`; };
  $('#view').innerHTML = `<div class="grid g2"><div>
    <div class="card"><h3>Aguardando atendimento (${fila.length})</h3>
    ${fila.map((l,k)=>`<div class="list-item"><span style="width:26px;font-weight:600;color:#888">${k+1}º</span>${linhaPac(l, (l.created_at?' · chegou '+hm(l.created_at)+' · espera '+espera(l.created_at):'')+(l.pago?'':' · <span class="neg">a receber</span>'))}
      ${prontMedico()?`<button class="btn sm pri" onclick="prIniciar('${l.id}')">Iniciar atendimento</button>`:''}</div>`).join('') || '<div class="empty">Ninguém aguardando. A recepção registra a consulta e o paciente entra nesta fila.</div>'}</div>
    <div class="card" style="margin-top:14px"><h3>Atendidos hoje (${feitos.length})</h3>
    ${feitos.map(l=>{ const a=atDe(l); return `<div class="list-item" style="cursor:pointer" onclick="abrirProntuario('${l.cliente_id}')">${linhaPac(l, ' · início '+hm(a.created_at)+(a.autor_nome?' · '+esc(a.autor_nome):''))}<button class="btn sm">Abrir prontuário</button></div>`; }).join('') || '<div class="empty">Nenhum atendimento iniciado hoje.</div>'}</div></div>
    <div class="card"><h3>Buscar paciente</h3><input data-fid="prB" placeholder="Nome do paciente..." value="${esc(PR.busca)}" style="width:100%" oninput="PR.busca=this.value;clearTimeout(window._prT);window._prT=setTimeout(()=>{VIEWS.atendimentos().then(()=>{const i=document.querySelector('[data-fid=prB]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}})},250)">
    <div style="margin-top:8px">${pacs.map(p=>`<div class="list-item" style="cursor:pointer" onclick="abrirProntuario('${p.id}')"><span class="grow">${esc(p.nome)}<br><span class="muted" style="font-size:12px">${p.nascimento?fdata(p.nascimento)+' · '+idadeDetalhada(p.nascimento):''}</span></span></div>`).join('') || (b.length>=2?'<div class="empty">Nenhum paciente encontrado.</div>':'<div class="muted" style="font-size:13px">Digite ao menos 2 letras para abrir o prontuário de qualquer paciente.</div>')}</div></div></div>`;
  // a fila se atualiza sozinha enquanto a tela estiver aberta (novas consultas da recepção)
  prFilaT = setTimeout(async ()=>{ if(S.view!=='atendimentos' || document.activeElement?.dataset?.fid==='prB') return; try{ if(typeof carregar==='function') await carregar(); }catch(e){} if(S.view==='atendimentos') VIEWS.atendimentos(); }, 30000);
};
// iniciar: registra o início do atendimento ligado à consulta e abre o prontuário com a ficha do atendimento
window.prIniciar = async lancId => {
  if(!prontMedico()) return;
  const l = byId(S.lanc, lancId); if(!l) return;
  const ja = await q(sb.from('pront_atendimentos').select('id').eq('lancamento_id', lancId));
  let id = ja[0]?.id;
  if(!id){ try{ id = (await q(sb.from('pront_atendimentos').insert({paciente_id:l.cliente_id, lancamento_id:l.id, data:hoje()}).select()))[0].id; }catch(e){ return; } }
  delete PR.cache[l.cliente_id]; S.cliAtual = l.cliente_id; S.view = 'prontuario'; PR.aba = 'atend'; render(); window.scrollTo(0,0);
  setTimeout(()=>prAtend(id), 400);
};

/* ---------- tela: prontuário do paciente ---------- */
VIEWS.prontuario = async () => {
  const c = byId(S.clientes, S.cliAtual);
  if(!prontVer() || !c){ S.view = prontVer()?'atendimentos':'consultas'; return render(); }
  $('#view').innerHTML = '<div class="card empty">Carregando prontuário...</div>';
  let P; try{ P = await carregarPront(c.id); }catch(e){ $('#view').innerHTML='<div class="card empty">Não foi possível abrir o prontuário.</div>'; return; }
  if(S.view!=='prontuario' || S.cliAtual!==c.id) return;
  const med = prontMedico(), rs = respsDoPac(c);
  const alerg = P.alergias.filter(a=>a.ativa);
  const abas = [['atend','Atendimentos ('+P.atend.length+')'],['cresc','Crescimento'],['vac','Vacinas'],['neo','Triagem neonatal'],['docs','Receitas e atestados'],['nasc','Nascimento e antecedentes']];
  $('#view').innerHTML = `<div class="filters"><button class="btn" onclick="S.view='atendimentos';render()">‹ Prontuário</button><button class="btn" onclick="abrirCliente('${c.id}')">Cadastro</button><span class="grow"></span>
      ${med?`<button class="btn" onclick="prDoc('receita')">Receita</button><button class="btn" onclick="prDoc('exames')">Exames</button><button class="btn" onclick="prDoc('atestado')">Atestado</button><button class="btn" onclick="prDoc('relatorio')">Relatório</button>${docsHoje(P).length?`<button class="btn" style="border-color:#4D63A8;color:#2E3F75" onclick="prImprimirVarios(docsHoje(PR.cache[S.cliAtual]).map(d=>d.id))">Imprimir os de hoje (${docsHoje(P).length})</button>`:''}<button class="btn pri" onclick="prAtend()">+ Atendimento</button>`:'<span class="pill neu">Somente leitura</span>'}</div>
    <div class="card" style="margin-bottom:12px"><div class="row" style="gap:18px;flex-wrap:wrap;align-items:baseline">
      <div style="font-size:22px;font-weight:600">${esc(c.nome)}</div>
      <span class="muted">${c.nascimento?fdata(c.nascimento)+' · <b>'+idadeDetalhada(c.nascimento)+'</b>':'sem data de nascimento'}${c.genero?' · '+(c.genero==='F'?'feminino':'masculino'):''}</span>
      <span class="muted">${rs.map(r=>esc(r.c.nome)+(r.par?' ('+esc(r.par)+')':'')).join(' · ')}</span></div>
      <div style="margin-top:10px;padding:8px 12px;border-radius:8px;${alerg.length?'background:#fde8e8;color:#9b1c1c':'background:#f3f4f6;color:#555'}">
        <b>Alergias:</b> ${alerg.length?alerg.map(a=>esc(a.descricao)+(a.reacao?' <span style="opacity:.8">('+esc(a.reacao)+')</span>':'')).join(' · '):'nenhuma registrada'}
        ${med?` <button class="btn sm" style="margin-left:8px" onclick="prAlergias()">Gerenciar</button>`:''}</div></div>
    <div class="seg" style="margin-bottom:12px;flex-wrap:wrap">${abas.map(([k,t])=>`<button class="${PR.aba===k?'on':''}" onclick="PR.aba='${k}';VIEWS.prontuario()">${t}</button>`).join('')}</div>
    <div id="prCorpo"></div>`;
  const corpo = $('#prCorpo');
  if(PR.aba==='atend') corpo.innerHTML = abaAtend(P);
  if(PR.aba==='cresc'){ if(PR.modo!=='z' && PR.graf==='todos') PR.graf='peso'; corpo.innerHTML = abaCresc(c, P); PR.modo==='z' ? desenharCurvaZ(c, P) : desenharCurva(c, P); }
  if(PR.aba==='vac') corpo.innerHTML = abaVac(P);
  if(PR.aba==='neo') corpo.innerHTML = abaNeo(P);
  if(PR.aba==='docs') corpo.innerHTML = abaDocs(P);
  if(PR.aba==='nasc') corpo.innerHTML = abaNasc(P);
};

function abaAtend(P){
  if(!P.atend.length) return '<div class="card empty">Nenhum atendimento registrado.</div>';
  const bloco = (t,v) => v ? `<div style="margin:6px 0"><div class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.03em">${t}</div><div style="white-space:pre-wrap">${esc(v)}</div></div>` : '';
  return P.atend.map(a=>{ const m=P.medidas.find(x=>x.atendimento_id===a.id), ads=P.adendos.filter(x=>x.atendimento_id===a.id);
    return `<div class="card" style="margin-bottom:12px"><div class="row" style="align-items:baseline;gap:10px"><b style="font-size:16px">${fdata(a.data)}</b>
      <span class="muted" style="font-size:12.5px">${autorTxt(a)} · início ${fdh2(a.created_at)}${a.updated_at && a.updated_at!==a.created_at && new Date(a.updated_at)-new Date(a.created_at)>60e3?' · alterado em '+fdh2(a.updated_at):''}</span><span class="grow"></span>
      ${editavel(a)?`<button class="btn sm" onclick="prAtend('${a.id}')">Editar</button>`:''}${prontMedico()?`<button class="btn sm" onclick="prAdendo('${a.id}')">Adendo</button>`:''}${prontMedico()?[['receita','Receita'],['exames','Exames'],['atestado','Atestado'],['relatorio','Relatório'],['declaracao','Declaração']].map(([k,t])=>`<button class="btn sm" onclick="prDoc('${k}','${a.id}')">${t}</button>`).join(''):''}${(()=>{ const ds=P.docs.filter(d=>d.atendimento_id===a.id); return ds.length?`<button class="btn sm" style="border-color:#4D63A8;color:#2E3F75" onclick="prImprimirVarios(['${ds.map(d=>d.id).join("','")}'])">Imprimir documentos (${ds.length})</button>`:''; })()}</div>
      ${m?`<div class="muted" style="font-size:13px;margin:6px 0">${[m.peso_kg!=null?'Peso '+fmtN(m.peso_kg,3)+' kg':'', m.estatura_cm!=null?(m.deitado?'Comprimento ':'Estatura ')+fmtN(m.estatura_cm)+' cm':'', m.pc_cm!=null?'PC '+fmtN(m.pc_cm)+' cm':''].filter(Boolean).join(' · ')}</div>`:''}
      ${bloco('Queixa principal',a.queixa)}${bloco('História da doença atual',a.hda)}${bloco('Exame físico',a.exame)}${bloco('Hipótese diagnóstica'+(a.cid?' · CID '+esc(a.cid):''),a.hipotese)}${bloco('Conduta',a.conduta)}
      ${ads.map(d=>`<div style="margin-top:8px;padding:8px 10px;border-left:3px solid #c9a227;background:#fffbea"><div class="muted" style="font-size:12px">Adendo · ${autorTxt(d)} · ${fdh2(d.created_at)}</div><div style="white-space:pre-wrap">${esc(d.texto)}</div></div>`).join('')}</div>`; }).join('');
}

/* ---------- atendimento (com medidas do dia) ---------- */
window.prAtend = async id => {
  if(!prontMedico()) return;
  const c = byId(S.clientes,S.cliAtual), P = await carregarPront(c.id), a = id ? P.atend.find(x=>x.id===id) : {data:hoje()};
  const m = id ? (P.medidas.find(x=>x.atendimento_id===id)||{}) : {};
  const consDia = d => consultas().filter(l=>l.cliente_id===c.id && l.data===d);
  const optCons = d => '<option value="">Sem consulta vinculada</option>'+consDia(d).map(l=>`<option value="${l.id}" ${l.id===a.lancamento_id?'selected':''}>${TIPOS_CONS[l.consulta_tipo]} de ${fdata(l.data)}</option>`).join('');
  const meses = c.nascimento ? mesesEntre(c.nascimento, a.data) : 99;
  const ta = (idc, t, v, h=3) => `<label class="f s4"><span>${t}</span><textarea id="${idc}" rows="${h}" style="width:100%">${esc(v||'')}</textarea></label>`;
  abrirModal(`<h3>${id?'Atendimento':'Novo atendimento'} · ${esc(c.nome)}</h3>
    <div class="fgrid">
      <label class="f"><span>Data</span><input id="aData" type="date" value="${a.data}" max="${hoje()}"></label>
      <label class="f s3"><span>Consulta</span><select id="aCons">${optCons(a.data)}</select></label>
      <label class="f"><span>Peso (kg)</span><input id="aPeso" inputmode="decimal" value="${m.peso_kg!=null?fmtN(m.peso_kg,3):''}" placeholder="Ex.: 7,450"></label>
      <label class="f"><span>${meses<24?'Comprimento':'Estatura'} (cm)</span><input id="aEst" inputmode="decimal" value="${m.estatura_cm!=null?fmtN(m.estatura_cm):''}"></label>
      <label class="f"><span>Perímetro cefálico (cm)</span><input id="aPc" inputmode="decimal" value="${m.pc_cm!=null?fmtN(m.pc_cm):''}"></label>
      <div class="f" id="aZ" style="font-size:12.5px;align-self:end"></div>
      ${ta('aQueixa','Queixa principal',a.queixa,2)}${ta('aHda','História da doença atual',a.hda,4)}${ta('aExame','Exame físico',a.exame,4)}
      <label class="f s3"><span>Hipótese diagnóstica</span><input id="aHip" value="${esc(a.hipotese||'')}"></label>
      <label class="f"><span>CID (opcional)</span><input id="aCid" value="${esc(a.cid||'')}" placeholder="Ex.: J06.9"></label>
      ${ta('aConduta','Conduta',a.conduta,4)}
    </div>
    <p class="muted" style="font-size:12px">Depois de 24 horas o atendimento não pode mais ser alterado; correções entram como adendo.</p>
    <div class="err" id="aErr"></div>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="aOk">Salvar</button></div>`, {largo:true});
  const mostraZ = () => { if(!c.nascimento || !c.genero){ $('#aZ').innerHTML='<span class="muted">Sem nascimento ou sexo no cadastro: sem escore z.</span>'; return; }
    const mm = mesesEntre(c.nascimento, $('#aData').value||hoje()), p=num($('#aPeso').value), e=num($('#aEst').value), pc=num($('#aPc').value);
    if(mm>60){ $('#aZ').innerHTML='<span class="muted">Acima de 5 anos: curvas OMS 2007 ainda não incluídas.</span>'; return; }
    const z = [['peso',p],['est',e],['pc',pc],['imc',p&&e?p/((e/100)**2):null]].map(([k,v])=>{ const zz=v?escoreZ(k,c.genero.toLowerCase(),mm,v):null; return zz==null?'':`<span class="${corZ(k,zz)}">${{peso:'P/I',est:'E/I',pc:'PC/I',imc:'IMC/I'}[k]} z ${fmtN(zz,2)}</span>`; }).filter(Boolean);
    $('#aZ').innerHTML = z.join(' · '); };
  ['aPeso','aEst','aPc','aData'].forEach(i=>$('#'+i).addEventListener('input', mostraZ)); mostraZ();
  $('#aData').onchange = () => { $('#aCons').innerHTML = optCons($('#aData').value); mostraZ(); };
  if(!id){ const l=consDia(a.data)[0]; if(l) $('#aCons').value=l.id; }
  $('#aOk').onclick = async () => {
    const d=$('#aData').value; if(!dataValida(d) || d>hoje()){ $('#aErr').textContent='Data inválida.'; return; }
    const row = {paciente_id:c.id, data:d, lancamento_id:$('#aCons').value||null, queixa:$('#aQueixa').value.trim()||null, hda:$('#aHda').value.trim()||null,
      exame:$('#aExame').value.trim()||null, hipotese:$('#aHip').value.trim()||null, cid:$('#aCid').value.trim().toUpperCase()||null, conduta:$('#aConduta').value.trim()||null};
    const md = {peso_kg:num($('#aPeso').value), estatura_cm:num($('#aEst').value), pc_cm:num($('#aPc').value)};
    if(!row.queixa && !row.hda && !row.exame && !row.hipotese && !row.conduta && md.peso_kg==null && md.estatura_cm==null && md.pc_cm==null){ $('#aErr').textContent='Preencha ao menos um campo.'; return; }
    if((md.peso_kg!=null && !(md.peso_kg>0 && md.peso_kg<150)) || (md.estatura_cm!=null && !(md.estatura_cm>20 && md.estatura_cm<220)) || (md.pc_cm!=null && !(md.pc_cm>20 && md.pc_cm<70))){ $('#aErr').textContent='Confira as medidas (peso em kg, estatura e PC em cm).'; return; }
    $('#aOk').disabled=true;
    try{
      let at;
      if(id){ await q(sb.from('pront_atendimentos').update(row).eq('id',id)); at={id}; }
      else at = (await q(sb.from('pront_atendimentos').insert(row).select()))[0];
      const temMed = md.peso_kg!=null || md.estatura_cm!=null || md.pc_cm!=null, mx = P.medidas.find(x=>x.atendimento_id===at.id);
      const mrow = {...md, data:d, paciente_id:c.id, atendimento_id:at.id, deitado: mesesEntre(c.nascimento||d, d) < 24};
      if(mx) await q(sb.from('pront_medidas').update(mrow).eq('id',mx.id)); else if(temMed) await q(sb.from('pront_medidas').insert(mrow));
    }catch(e){ $('#aOk').disabled=false; $('#aErr').textContent='Não foi possível salvar (o prazo de 24 horas pode ter passado).'; return; }
    modalSujo=false; fecharModal(); await carregarPront(c.id,true); PR.aba='atend'; toast('Atendimento salvo.'); VIEWS.prontuario();
  };
};

window.prAdendo = id => {
  abrirModal(`<h3>Adendo ao atendimento</h3><p class="muted" style="font-size:13px">O adendo fica registrado com seu nome, data e hora, e não pode ser alterado.</p>
    <textarea id="adTxt" rows="5" style="width:100%"></textarea><div class="err" id="adErr"></div>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="adOk">Registrar adendo</button></div>`);
  $('#adOk').onclick = async () => { const t=$('#adTxt').value.trim(); if(!t){ $('#adErr').textContent='Escreva o adendo.'; return; }
    $('#adOk').disabled=true; try{ await q(sb.from('pront_adendos').insert({atendimento_id:id, texto:t})); }catch(e){ $('#adOk').disabled=false; return; }
    modalSujo=false; fecharModal(); await carregarPront(S.cliAtual,true); toast('Adendo registrado.'); VIEWS.prontuario(); };
};

/* ---------- crescimento ---------- */
const IND = {peso:['Peso para idade','kg',3], est:['Comprimento/estatura para idade','cm',1], pc:['Perímetro cefálico para idade','cm',1], imc:['IMC para idade','kg/m²',1]};
function pontos(c, P, ind){
  return P.medidas.slice().sort((a,b)=>a.data.localeCompare(b.data)).map(m=>{
    const v = ind==='peso'?m.peso_kg : ind==='est'?m.estatura_cm : ind==='pc'?m.pc_cm : (m.peso_kg&&m.estatura_cm ? m.peso_kg/((m.estatura_cm/100)**2) : null);
    return v==null ? null : {m: mesesEntre(c.nascimento, m.data), v:Number(v), data:m.data};
  }).filter(Boolean);
}
function abaCresc(c, P){
  const sx = (c.genero||'').toLowerCase();
  const ok = c.nascimento && ['m','f'].includes(sx);
  const linhas = P.medidas.slice().sort((a,b)=>b.data.localeCompare(a.data)).map(m=>{
    const mm = ok ? mesesEntre(c.nascimento, m.data) : null, imc = m.peso_kg&&m.estatura_cm ? m.peso_kg/((m.estatura_cm/100)**2) : null;
    const z = k => { const v = {peso:m.peso_kg, est:m.estatura_cm, pc:m.pc_cm, imc}[k]; if(!ok||v==null) return ''; const zz=escoreZ(k,sx,mm,Number(v)); return zz==null?'':`<span class="${corZ(k,zz)}" title="${classifica(k,zz)}">${fmtN(zz,2)}</span>`; };
    return `<tr><td>${fdata(m.data)}<br><span class="muted" style="font-size:12px">${ok?idadeDetalhada(c.nascimento,m.data):''}</span></td>
      <td class="num">${m.peso_kg!=null?fmtN(m.peso_kg,3):''}</td><td class="num">${z('peso')}</td>
      <td class="num">${m.estatura_cm!=null?fmtN(m.estatura_cm):''}</td><td class="num">${z('est')}</td>
      <td class="num">${m.pc_cm!=null?fmtN(m.pc_cm):''}</td><td class="num">${z('pc')}</td>
      <td class="num">${imc?fmtN(imc):''}</td><td class="num">${z('imc')}</td>
      <td class="num">${editavel(m)?`<button class="btn sm" onclick="prMedida('${m.id}')">Editar</button>`:''}</td></tr>`; }).join('');
  const ult = P.medidas.slice().sort((a,b)=>b.data.localeCompare(a.data))[0];
  let resumo = '';
  if(ult && ok){ const mm=mesesEntre(c.nascimento, ult.data), imc=ult.peso_kg&&ult.estatura_cm?ult.peso_kg/((ult.estatura_cm/100)**2):null;
    resumo = Object.entries({peso:ult.peso_kg, est:ult.estatura_cm, pc:ult.pc_cm, imc}).map(([k,v])=>{ const zz=v!=null?escoreZ(k,sx,mm,Number(v)):null; return zz==null?'':`<div class="list-item"><span class="grow">${IND[k][0]}</span><b class="${corZ(k,zz)}">${classifica(k,zz)}</b><span class="muted" style="width:70px;text-align:right">z ${fmtN(zz,2)}</span></div>`; }).join(''); }
  return `<div class="grid g2"><div class="card"><div class="row" style="align-items:center;gap:8px"><h3 style="margin:0">Curva</h3><span class="grow"></span>
      <div class="seg"><button class="${PR.modo==='z'?'on':''}" onclick="PR.modo='z';VIEWS.prontuario()">Escore z</button><button class="${PR.modo==='v'?'on':''}" onclick="PR.modo='v';if(PR.graf==='todos')PR.graf='peso';VIEWS.prontuario()">Valores</button></div>
      <select onchange="PR.graf=this.value;VIEWS.prontuario()">${PR.modo==='z'?`<option value="todos" ${PR.graf==='todos'?'selected':''}>Todos os índices</option>`:''}${Object.entries(IND).map(([k,[t]])=>`<option value="${k}" ${PR.graf===k?'selected':''}>${t}</option>`).join('')}</select></div>
      ${ok?'<div style="position:relative;height:340px;margin-top:8px"><canvas id="prGraf"></canvas></div><p class="muted" style="font-size:12px;margin:6px 0 0">Curvas da OMS (2006), 0 a 5 anos. '+(PR.modo==='z'?'Escore z de cada medida pela idade; faixa verde entre −2 e +2.':'Linhas: escore z −3, −2, 0, +2 e +3.')+'</p>':'<div class="empty">Preencha a data de nascimento e o sexo no cadastro para ver as curvas.</div>'}</div>
    <div class="card"><div class="row"><h3 style="margin:0">Última avaliação${ult?' · '+fdata(ult.data):''}</h3><span class="grow"></span>${prontMedico()?'<button class="btn sm pri" onclick="prMedida()">+ Medidas</button>':''}</div>
      ${resumo || '<div class="empty">Sem medidas registradas.</div>'}
      <p class="muted" style="font-size:12px">Classificação do Ministério da Saúde (SISVAN) para menores de 5 anos.</p></div></div>
    <div class="card" style="padding:0;margin-top:12px"><div class="tbl-wrap"><table><thead><tr><th>Data</th><th class="num">Peso (kg)</th><th class="num">z</th><th class="num">Estatura (cm)</th><th class="num">z</th><th class="num">PC (cm)</th><th class="num">z</th><th class="num">IMC</th><th class="num">z</th><th></th></tr></thead>
      <tbody>${linhas || '<tr><td colspan="10" class="empty">Sem medidas.</td></tr>'}</tbody></table></div></div>`;
}
let prChart;
function desenharCurvaZ(c, P){
  const cv = $('#prGraf'); if(!cv || typeof Chart==='undefined') return;
  const sx=(c.genero||'').toLowerCase(), inds = PR.graf==='todos' ? ['peso','est','pc','imc'] : [PR.graf];
  const cor = {peso:'#1f3a93', est:'#2a8a3e', pc:'#8e44ad', imc:'#d35400'}, nome = {peso:'Peso/idade', est:'Estatura/idade', pc:'PC/idade', imc:'IMC/idade'};
  const series = inds.map(ind => ({label:nome[ind], data:pontos(c,P,ind).filter(p=>p.m<=60).map(p=>{ const z=escoreZ(ind,sx,p.m,p.v); return z==null?null:{x:Math.round(p.m*10)/10, y:Math.max(-5,Math.min(5,z))}; }).filter(Boolean),
    borderColor:cor[ind], backgroundColor:cor[ind], pointRadius:4, borderWidth:2, showLine:true, tension:.2}));
  const maxM = Math.min(60, Math.max(12, Math.ceil(Math.max(0,...series.flatMap(s=>s.data.map(p=>p.x)))/6)*6+6));
  const linha = (z, c2, dash) => ({label:'z '+(z>0?'+':'')+z, data:[{x:0,y:z},{x:maxM,y:z}], borderColor:c2, borderWidth:z===0?2:1.2, borderDash:dash||[], pointRadius:0, fill:false, ref:true});
  const faixa = {label:'faixa', data:[{x:0,y:2},{x:maxM,y:2}], borderWidth:0, pointRadius:0, backgroundColor:'rgba(42,138,62,.09)', fill:{target:{value:-2}}, ref:true};
  if(prChart) prChart.destroy();
  prChart = new Chart(cv, {type:'line', data:{datasets:[faixa, linha(3,'#d14',[5,4]), linha(2,'#e08a00'), linha(0,'#2a8a3e'), linha(-2,'#e08a00'), linha(-3,'#d14',[5,4]), ...series]},
    options:{animation:false, maintainAspectRatio:false, parsing:false,
      plugins:{legend:{display:inds.length>1, labels:{filter:i=>!prChart?.data?.datasets?.[i.datasetIndex]?.ref && !/^z |^faixa/.test(i.text)}}, tooltip:{filter:t=>!t.dataset.ref, callbacks:{label:t=>`${t.dataset.label}: z ${fmtN(t.parsed.y,2)} · ${fmtN(t.parsed.x,1)} meses`}}},
      scales:{x:{type:'linear', min:0, max:maxM, title:{display:true,text:'Idade (meses)'}, ticks:{stepSize: maxM>24?6:3}}, y:{min:-4, max:4, ticks:{stepSize:1}, title:{display:true,text:'Escore z'}}}}});
}
function desenharCurva(c, P){
  const cv = $('#prGraf'); if(!cv || typeof Chart==='undefined') return;
  const sx=(c.genero||'').toLowerCase(), ind=PR.graf, zs=[-3,-2,0,2,3], cores={'-3':'#d14','-2':'#e08a00','0':'#2a8a3e','2':'#e08a00','3':'#d14'};
  const ms=[]; for(let m=0;m<=60;m+=0.5) ms.push(m);
  const curvas = zs.map(z=>({label:(z>0?'+':'')+z, data:ms.map(m=>{ const p=lmsEm(ind,sx,m); return p?{x:m,y:Math.round(valorZ(p,z)*100)/100}:null; }).filter(Boolean),
    borderColor:cores[z], borderWidth:z===0?2:1.2, pointRadius:0, borderDash:Math.abs(z)===3?[5,4]:[], fill:false, tension:.3}));
  const pts = pontos(c,P,ind).filter(p=>p.m<=60);
  if(prChart) prChart.destroy();
  const maxM = Math.min(60, Math.max(12, Math.ceil((pts.length?Math.max(...pts.map(p=>p.m)):0)/6)*6+6));
  prChart = new Chart(cv, {type:'line', data:{datasets:[...curvas, {label:esc(c.nome.split(' ')[0]), data:pts.map(p=>({x:Math.round(p.m*10)/10,y:Math.round(p.v*100)/100})), borderColor:'#1f3a93', backgroundColor:'#1f3a93', pointRadius:4, borderWidth:2, showLine:true}]},
    options:{animation:false, maintainAspectRatio:false, parsing:false, plugins:{legend:{display:false}, tooltip:{callbacks:{label:t=>`${t.dataset.label}: ${fmtN(t.parsed.y, ind==='peso'?2:1)} ${IND[ind][1]} · ${fmtN(t.parsed.x,1)} meses`}}},
      scales:{x:{type:'linear', min:0, max:maxM, title:{display:true,text:'Idade (meses)'}, ticks:{stepSize: maxM>24?6:3}}, y:{title:{display:true,text:IND[ind][1]}}}}});
}
window.prMedida = async id => {
  const c=byId(S.clientes,S.cliAtual), P=await carregarPront(c.id), m=id?P.medidas.find(x=>x.id===id):{data:hoje()};
  abrirModal(`<h3>${id?'Editar':'Novas'} medidas</h3><div class="fgrid">
    <label class="f"><span>Data</span><input id="mData" type="date" value="${m.data}" max="${hoje()}"></label>
    <label class="f"><span>Peso (kg)</span><input id="mPeso" inputmode="decimal" value="${m.peso_kg!=null?fmtN(m.peso_kg,3):''}"></label>
    <label class="f"><span>Comprimento/estatura (cm)</span><input id="mEst" inputmode="decimal" value="${m.estatura_cm!=null?fmtN(m.estatura_cm):''}"></label>
    <label class="f"><span>PC (cm)</span><input id="mPc" inputmode="decimal" value="${m.pc_cm!=null?fmtN(m.pc_cm):''}"></label></div>
    <div class="err" id="mErr"></div><div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="mOk">Salvar</button></div>`);
  $('#mOk').onclick = async () => { const d=$('#mData').value, row={paciente_id:c.id, data:d, peso_kg:num($('#mPeso').value), estatura_cm:num($('#mEst').value), pc_cm:num($('#mPc').value), deitado: c.nascimento ? mesesEntre(c.nascimento,d)<24 : null};
    if(!dataValida(d) || d>hoje()){ $('#mErr').textContent='Data inválida.'; return; }
    if(row.peso_kg==null && row.estatura_cm==null && row.pc_cm==null){ $('#mErr').textContent='Informe ao menos uma medida.'; return; }
    try{ if(id) await q(sb.from('pront_medidas').update(row).eq('id',id)); else await q(sb.from('pront_medidas').insert(row)); }catch(e){ return; }
    modalSujo=false; fecharModal(); await carregarPront(c.id,true); toast('Medidas salvas.'); VIEWS.prontuario(); };
};

/* ---------- vacinas ---------- */
function abaVac(P){
  return `<div class="card" style="padding:0"><div class="row" style="padding:12px 14px"><h3 style="margin:0">Vacinas aplicadas (${P.vacinas.length})</h3><span class="grow"></span>${prontMedico()?'<button class="btn sm pri" onclick="prVacina()">+ Vacina</button>':''}</div>
    <div class="tbl-wrap"><table><thead><tr><th>Data</th><th>Vacina</th><th>Dose</th><th>Lote</th><th>Local</th><th>Obs.</th><th></th></tr></thead><tbody>
    ${P.vacinas.map(v=>`<tr><td>${fdata(v.data)}</td><td><b>${esc(v.vacina)}</b></td><td>${esc(v.dose||'')}</td><td>${esc(v.lote||'')}</td><td>${esc(v.local||'')}</td><td>${esc(v.obs||'')}</td><td class="num">${prontMedico()?`<button class="btn sm" onclick="prVacina('${v.id}')">Editar</button>`:''}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">Nenhuma vacina registrada.</td></tr>'}</tbody></table></div></div>`;
}
window.prVacina = async id => {
  const c=byId(S.clientes,S.cliAtual), P=await carregarPront(c.id), v=id?P.vacinas.find(x=>x.id===id):{data:hoje()};
  abrirModal(`<h3>${id?'Editar':'Registrar'} vacina</h3><div class="fgrid">
    <label class="f s2"><span>Vacina</span><input id="vNome" list="vLista" value="${esc(v.vacina||'')}"><datalist id="vLista">${VACINAS_PNI.map(x=>`<option value="${x}">`).join('')}</datalist></label>
    <label class="f"><span>Dose</span><input id="vDose" list="vDoses" value="${esc(v.dose||'')}"><datalist id="vDoses">${DOSES.map(x=>`<option value="${x}">`).join('')}</datalist></label>
    <label class="f"><span>Data</span><input id="vData" type="date" value="${v.data}" max="${hoje()}"></label>
    <label class="f"><span>Lote</span><input id="vLote" value="${esc(v.lote||'')}"></label>
    <label class="f"><span>Local</span><input id="vLocal" value="${esc(v.local||'')}" placeholder="Ex.: UBS, clínica"></label>
    <label class="f s2"><span>Observações</span><input id="vObs" value="${esc(v.obs||'')}"></label></div>
    <div class="err" id="vErr"></div><div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="vOk">Salvar</button></div>`, {largo:true});
  $('#vOk').onclick = async () => { const row={paciente_id:c.id, vacina:$('#vNome').value.trim(), dose:$('#vDose').value.trim()||null, data:$('#vData').value, lote:$('#vLote').value.trim()||null, local:$('#vLocal').value.trim()||null, obs:$('#vObs').value.trim()||null};
    if(!row.vacina){ $('#vErr').textContent='Informe a vacina.'; return; } if(!dataValida(row.data) || row.data>hoje()){ $('#vErr').textContent='Data inválida.'; return; }
    try{ if(id) await q(sb.from('pront_vacinas').update(row).eq('id',id)); else await q(sb.from('pront_vacinas').insert(row)); }catch(e){ return; }
    modalSujo=false; fecharModal(); await carregarPront(c.id,true); toast('Vacina registrada.'); VIEWS.prontuario(); };
};

/* ---------- alergias ---------- */
window.prAlergias = async () => {
  const c=byId(S.clientes,S.cliAtual), P=await carregarPront(c.id);
  abrirModal(`<h3>Alergias · ${esc(c.nome)}</h3>
    ${P.alergias.map(a=>`<div class="list-item"><span class="grow" style="${a.ativa?'':'text-decoration:line-through;opacity:.6'}"><b>${esc(a.descricao)}</b>${a.reacao?' · '+esc(a.reacao):''}<br><span class="muted" style="font-size:12px">${autorTxt(a)} · ${fdh2(a.created_at)}</span></span><button class="btn sm" data-al="${a.id}" data-at="${a.ativa?0:1}">${a.ativa?'Desativar':'Reativar'}</button></div>`).join('') || '<div class="muted">Nenhuma alergia registrada.</div>'}
    <div class="fgrid" style="margin-top:12px"><label class="f s2"><span>Nova alergia</span><input id="alDesc" placeholder="Ex.: Amoxicilina, leite de vaca, dipirona"></label><label class="f s2"><span>Reação</span><input id="alReac" placeholder="Ex.: urticária"></label></div>
    <div class="err" id="alErr"></div><div class="modal-actions"><button class="btn" onclick="fecharModal()">Fechar</button><button class="btn pri" id="alOk">Adicionar</button></div>`);
  document.querySelectorAll('[data-al]').forEach(b=>b.onclick=async()=>{ try{ await q(sb.from('pront_alergias').update({ativa:b.dataset.at==='1'}).eq('id',b.dataset.al)); }catch(e){ return; } await carregarPront(c.id,true); prAlergias(); VIEWS.prontuario(); });
  $('#alOk').onclick = async () => { const d=$('#alDesc').value.trim(); if(!d){ $('#alErr').textContent='Descreva a alergia.'; return; }
    try{ await q(sb.from('pront_alergias').insert({paciente_id:c.id, descricao:d, reacao:$('#alReac').value.trim()||null, ativa:true})); }catch(e){ return; }
    await carregarPront(c.id,true); modalSujo=false; prAlergias(); VIEWS.prontuario(); };
};

/* ---------- triagem neonatal ---------- */
function abaNeo(P){
  return `<div class="grid g2">${TESTES_NEO.map(([k,t])=>{ const L=P.triagem.filter(x=>x.teste===k), u=L[0];
    const cor = !u?'#f3f4f6':u.resultado==='normal'?'#e6f6ea':u.resultado==='alterado'?'#fde8e8':'#fff6e0';
    return `<div class="card" style="background:${cor}"><div class="row"><h3 style="margin:0">${t}</h3><span class="grow"></span>${prontMedico()?`<button class="btn sm" onclick="prTriagem('${k}')">Registrar</button>`:''}</div>
      ${u?`<div style="margin-top:6px"><b>${RES_NEO[u.resultado]}</b>${u.data?' · '+fdata(u.data):''}${u.obs?'<div style="white-space:pre-wrap;margin-top:4px">'+esc(u.obs)+'</div>':''}<div class="muted" style="font-size:12px;margin-top:4px">${autorTxt(u)} · ${fdh2(u.created_at)}</div></div>
        ${L.length>1?`<details style="margin-top:6px"><summary class="muted" style="font-size:12.5px;cursor:pointer">Registros anteriores (${L.length-1})</summary>${L.slice(1).map(x=>`<div style="font-size:13px;margin-top:4px">${RES_NEO[x.resultado]}${x.data?' · '+fdata(x.data):''}${x.obs?' · '+esc(x.obs):''}</div>`).join('')}</details>`:''}`
      :'<div class="muted" style="margin-top:6px">Sem registro.</div>'}</div>`; }).join('')}</div>`;
}
window.prTriagem = teste => {
  const c=byId(S.clientes,S.cliAtual), t=TESTES_NEO.find(x=>x[0]===teste)[1];
  abrirModal(`<h3>${t}</h3><div class="fgrid">
    <label class="f"><span>Resultado</span><select id="tRes">${Object.entries(RES_NEO).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
    <label class="f"><span>Data do teste</span><input id="tData" type="date" max="${hoje()}"></label>
    <label class="f s4"><span>Observações</span><textarea id="tObs" rows="3" style="width:100%" placeholder="Ex.: reteste agendado, encaminhamento, detalhe do resultado"></textarea></label></div>
    <div class="err" id="tErr"></div><div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="tOk">Salvar</button></div>`);
  $('#tOk').onclick = async () => { const d=$('#tData').value||null; if(d && (!dataValida(d) || d>hoje())){ $('#tErr').textContent='Data inválida.'; return; }
    try{ await q(sb.from('pront_triagem').insert({paciente_id:c.id, teste, resultado:$('#tRes').value, data:d, obs:$('#tObs').value.trim()||null})); }catch(e){ return; }
    modalSujo=false; fecharModal(); await carregarPront(c.id,true); toast('Registrado.'); VIEWS.prontuario(); };
};

/* ---------- nascimento e antecedentes ---------- */
const CAMPOS_NASC = [['ig_semanas','Idade gestacional (semanas)','n'],['peso_nasc_g','Peso ao nascer (g)','n'],['comp_nasc_cm','Comprimento ao nascer (cm)','n'],['pc_nasc_cm','PC ao nascer (cm)','n'],
  ['apgar1','Apgar 1º minuto','n'],['apgar5','Apgar 5º minuto','n'],['tipo_parto','Tipo de parto','t'],['tipo_sangue','Tipo sanguíneo do paciente','t'],['tipo_sangue_mae','Tipo sanguíneo da mãe','t'],
  ['intercorrencias','Intercorrências na gestação/parto','a'],['antecedentes_pessoais','Antecedentes pessoais','a'],['antecedentes_familiares','Antecedentes familiares','a'],['obs','Observações','a']];
function abaNasc(P){
  const f=P.ficha||{};
  const vals = CAMPOS_NASC.filter(([k])=>f[k]!=null && f[k]!=='').map(([k,t])=>`<div class="list-item"><span class="muted" style="width:230px">${t}</span><span class="grow" style="white-space:pre-wrap">${esc(String(k==='ig_semanas'?fmtN(f[k]):f[k]))}</span></div>`).join('');
  return `<div class="card"><div class="row"><h3 style="margin:0">Nascimento e antecedentes</h3><span class="grow"></span>${prontMedico()?'<button class="btn sm pri" onclick="prNasc()">Editar</button>':''}</div>
    ${vals || '<div class="empty">Nada registrado.</div>'}${P.ficha?`<p class="muted" style="font-size:12px">Atualizado em ${fdh2(P.ficha.updated_at)}. As versões anteriores ficam guardadas no histórico.</p>`:''}</div>`;
}
window.prNasc = async () => {
  const c=byId(S.clientes,S.cliAtual), P=await carregarPront(c.id), f=P.ficha||{};
  abrirModal(`<h3>Nascimento e antecedentes</h3><div class="fgrid">${CAMPOS_NASC.map(([k,t,tp])=> tp==='a'
      ? `<label class="f s4"><span>${t}</span><textarea data-n="${k}" rows="2" style="width:100%">${esc(f[k]||'')}</textarea></label>`
      : `<label class="f"><span>${t}</span><input data-n="${k}" ${tp==='n'?'inputmode="decimal"':''} value="${esc(f[k]==null?'':(tp==='n'?String(f[k]).replace('.',','):f[k]))}"></label>`).join('')}</div>
    <div class="err" id="nErr"></div><div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="nOk">Salvar</button></div>`, {largo:true});
  $('#nOk').onclick = async () => { const row={paciente_id:c.id};
    for(const [k,,tp] of CAMPOS_NASC){ const v=document.querySelector(`[data-n="${k}"]`).value.trim(); row[k] = v==='' ? null : (tp==='n' ? num(v) : v); if(tp==='n' && v!=='' && !(row[k]>=0)){ $('#nErr').textContent='Confira os números.'; return; } }
    try{ if(P.ficha) await q(sb.from('pront_ficha').update(row).eq('paciente_id',c.id)); else await q(sb.from('pront_ficha').insert(row)); }catch(e){ return; }
    modalSujo=false; fecharModal(); await carregarPront(c.id,true); toast('Salvo.'); VIEWS.prontuario(); };
};


/* ---------- catálogo de medicamentos (lista oficial CMED/ANVISA, sem os de uso hospitalar) ---------- */
let medCarregando;
const carregarMedicamentos = () => window.MEDICAMENTOS ? Promise.resolve() : (medCarregando = medCarregando || new Promise((ok, erro) => {
  const sc = document.createElement('script'); sc.src = 'medicamentos.js?v=1'; sc.onload = () => { const M=window.MEDICAMENTOS||{}; window.MEDICAMENTOS = {s: M.s||M.subs, m: M.m||M.out}; ok(); }; sc.onerror = erro; document.head.appendChild(sc); }));
const ABREV = {PO:'pó',SUS:'suspensão',SUSP:'suspensão',OC:'oftálmico',OR:'oral',COM:'comprimido',REV:'revestido',CAP:'cápsula',SOL:'solução',GOT:'gotas',XPE:'xarope',CREM:'creme',POM:'pomada',DERM:'dermatológico',INJ:'injetável',NAS:'nasal',OFT:'oftálmico',OTO:'otológico',OTOL:'otológico',AER:'aerossol',SPR:'spray',LOC:'loção',SUPOS:'supositório',EFEV:'efervescente',MAST:'mastigável',DISP:'dispersível',ORODISP:'orodispersível',EMU:'emulsão',INAL:'inalatório',TOP:'tópico',VAG:'vaginal',RET:'retal',GRAN:'granulado',PAST:'pastilha',ELX:'elixir',LIB:'liberação',PROL:'prolongada',DIL:'diluente',INF:'infantil',PED:'pediátrico',GEL:'gel',SH:'shampoo',FR:'frasco',GTS:'gotas',ENV:'envelope',BL:'blíster',AMP:'ampola',BG:'bisnaga',MG:'mg',ML:'mL',MCG:'mcg',G:'g',UI:'UI',KG:'kg',L:'L'};
const fmtApres = a => { const [prin, ...resto] = String(a).split(/\s+(?:CT|CX(?:\s+\d+)?)\s+/); const emb = resto.join(' ');
  const qtd = (emb.match(/X\s*([\d.,]+\s*(?:ML|G|L))\b/i)||[])[1];
  const t = prin.split(/\s+/).map(w => { const u=w.toUpperCase(); if(ABREV[u]) return ABREV[u]; if(/^[A-Z]+\/[A-Z\d ]+$/.test(u)) return u.split('/').map(x=>ABREV[x]||x.toLowerCase()).join('/'); const m=u.match(/^([\d.,]+)(MG|ML|MCG|G|UI|L|%)$/); if(m) return m[1]+' '+ABREV[m[2]]||m[2]; return /\d/.test(w)?w.replace(/MG/g,'mg').replace(/ML/g,'mL').replace(/MCG/g,'mcg').replace(/(\d)G\b/g,'$1g'):w.toLowerCase(); }).join(' ');
  return t + (qtd ? ', ' + qtd.replace(/\bML\b/,'mL').replace(/\bCOM\b/,'comprimidos').replace(/\bCAP\b/,'cápsulas').replace(/\bG\b/,'g').toLowerCase().replace('ml','mL') : ''); };
const capitaliza = s => s.toLowerCase().replace(/(^|[\s(\/-])([a-zà-ú])/g, (m,a,b)=>a+b.toUpperCase());
const TIPO_MED = {G:'genérico', S:'similar', N:'referência', B:'biológico', E:'específico', O:''};
function buscarMed(t){
  const M = window.MEDICAMENTOS; if(!M) return [];
  const n = x => x.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
  const ts = n(t).split(/\s+/).filter(Boolean); if(!ts.length || ts[0].length<3) return [];
  const res = [];
  for(const r of M.m){ const alvo = n(r[1]+' '+M.s[r[0]]+' '+r[2]); if(ts.every(x=>alvo.includes(x))){ res.push(r); } }
  const ini = r => n(r[1]).startsWith(ts[0]) || n(M.s[r[0]]).startsWith(ts[0]) ? 0 : 1;
  const vistos = new Set();
  return res.sort((a,b)=> (b[5]-a[5]) || ini(a)-ini(b) || a[1].localeCompare(b[1]) || a[2].localeCompare(b[2]))
    .filter(r=>{ const k=r[1]+'|'+fmtApres(r[2]); if(vistos.has(k)) return false; vistos.add(k); return true; }).slice(0,40);
}
function ligarBuscaMed(){
  const inp=$('#medBusca'), lista=$('#medLista'), txt=$('#dTxt'); if(!inp) return;
  let achados=[];
  inp.oninput = () => { clearTimeout(window._medT); window._medT=setTimeout(()=>{
    if(!window.MEDICAMENTOS){ lista.innerHTML='<div class="muted" style="padding:6px">Carregando a lista de medicamentos...</div>'; carregarMedicamentos().then(()=>inp.oninput()).catch(()=>{ lista.innerHTML='<div class="neg" style="padding:6px">Não foi possível carregar a lista. Digite o medicamento livremente no texto.</div>'; }); return; }
    achados = buscarMed(inp.value);
    lista.innerHTML = inp.value.trim().length<3 ? '' : achados.map((r,i)=>`<div class="list-item" style="cursor:pointer;padding:6px 8px" data-i="${i}"><span class="grow"><b>${esc(r[1])}</b> <span class="muted">${esc(fmtApres(r[2]))}</span><br><span class="muted" style="font-size:12px">${esc(capitaliza(window.MEDICAMENTOS.s[r[0]]))}${TIPO_MED[r[3]]?' · '+TIPO_MED[r[3]]:''}${r[4]==='VR'?' · <b class="neg">receita de controle especial</b>':r[4]==='P'?' · <b class="neg">tarja preta</b>':''}${r[5]?'':' · fora de comercialização'}</span></span></div>`).join('') || '<div class="muted" style="padding:6px">Nada encontrado. Pode digitar livremente no texto da receita.</div>';
  }, 200); };
  lista.onclick = e => { const d=e.target.closest('[data-i]'); if(!d) return; const r=achados[d.dataset.i], M=window.MEDICAMENTOS;
    const nums = (txt.value.match(/^\s*(\d+)\./gm)||[]).map(x=>parseInt(x)); const prox = nums.length ? Math.max(...nums)+1 : 1;
    const sub = capitaliza(M.s[r[0]]), nome = capitaliza(r[1]);
    const linha = `${prox}. ${nome}${n2(nome)!==n2(sub)?' ('+sub+')':''} ${fmtApres(r[2])}\n   Uso: \n\n`;
    let v = txt.value.replace(/^(\s*\d+\.\s*)$/m, '').replace(/\n{3,}/g,'\n\n');
    txt.value = v.replace(/\s*$/,'') + (v.trim()?'\n\n':'') + linha;
    const pos = txt.value.lastIndexOf('Uso: ')+5; txt.focus(); txt.setSelectionRange(pos,pos);
    inp.value=''; lista.innerHTML=''; };
}
const n2 = x => x.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();

/* ---------- receitas, atestados e declarações ---------- */
const docsHoje = P => (P?.docs||[]).filter(d=>d.created_at && new Date(d.created_at).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})===hoje());
function abaDocs(P){
  const hj = new Set(docsHoje(P).map(d=>d.id));
  return `<div class="card" style="padding:0"><div class="row" style="padding:12px 14px;flex-wrap:wrap;gap:6px"><h3 style="margin:0">Documentos (${P.docs.length})</h3><span class="grow"></span>
    ${prontMedico()?Object.entries(DOC_TIPOS).map(([k,t])=>`<button class="btn sm" onclick="prDoc('${k}')">${t}</button>`).join(' '):''}</div>
    ${P.docs.length?`<div class="row" style="padding:8px 14px;background:#eaedf8;gap:10px;flex-wrap:wrap"><label class="chk" style="margin:0"><input type="checkbox" id="docTodos" onchange="document.querySelectorAll('.docSel').forEach(x=>x.checked=this.checked);prContaSel()"> Marcar todos</label><span class="grow"></span><span class="muted" style="font-size:12.5px">Os de hoje já vêm marcados.</span><button class="btn sm pri" id="docImpSel" onclick="prImprimirVarios([...document.querySelectorAll('.docSel:checked')].map(x=>x.value))">Imprimir selecionados (${hj.size})</button></div>`:''}
    ${P.docs.map(d=>`<div class="list-item" style="padding:10px 14px"><input type="checkbox" class="docSel" value="${d.id}" ${hj.has(d.id)?'checked':''} onchange="prContaSel()" style="margin-right:10px"><span class="grow"><b>${DOC_TIPOS[d.tipo]}</b> · ${fdh2(d.created_at)}<br><span class="muted" style="font-size:12.5px">${esc(d.conteudo.split('\n').filter(Boolean)[0]||'').slice(0,90)} · ${autorTxt(d)}</span></span><button class="btn sm" onclick="prImprimir('${d.id}')">Imprimir</button></div>`).join('') || '<div class="empty">Nenhum documento emitido.</div>'}</div>`;
}
window.prContaSel = () => { const n=document.querySelectorAll('.docSel:checked').length, b=$('#docImpSel'); if(b){ b.textContent=`Imprimir selecionados (${n})`; b.disabled=!n; } };
const modeloDoc = (tipo, c, at) => {
  const id = idadeDetalhada(c.nascimento);
  if(tipo==='receita') return '';
  if(tipo==='atestado') return `Atesto, para os devidos fins, que ${c.nome}${id?', '+id+',':''} esteve sob meus cuidados médicos nesta data, devendo permanecer afastado(a) de suas atividades por ___ dia(s), a partir de ${fdata(hoje())}.`;
  if(tipo==='declaracao'){ const r=respsDoPac(c)[0]; return `Declaro, para os devidos fins, que ${c.nome} compareceu a consulta médica nesta data${r?', acompanhado(a) de '+r.c.nome+(r.par?' ('+r.par+')':''):''}, no período das ___:___ às ___:___.`; }
  if(tipo==='exames') return 'Solicito:\n\n1. \n\nIndicação clínica: ';
  if(tipo==='relatorio') return `Declaro, para os devidos fins, que ${c.nome}${id?', '+id+',':''} encontra-se em acompanhamento pediátrico sob meus cuidados.\n\nHistórico clínico: ${at?.hda||at?.queixa||''}\n\nDiagnóstico: ${at?.hipotese||''}${at?.cid?' (CID '+at.cid+')':''}\n\nConduta e tratamento: ${at?.conduta||''}\n\nRecomendações: `;
  return '';
};
window.prDoc = async (tipo, atId) => {
  if(!prontMedico()) return;
  const c=byId(S.clientes,S.cliAtual), crm=S.membro?.permissoes?.prontuario?.crm;
  if(!crm){ toast('Cadastre o seu CRM em Usuários (peça ao administrador) antes de emitir documentos.'); return; }
  abrirModal(`<h3>${DOC_TIPOS[tipo]} · ${esc(c.nome)}</h3>
    ${tipo==='receita'?`<div style="position:relative;margin-bottom:8px"><input id="medBusca" placeholder="Buscar medicamento: nome comercial ou princípio ativo (ex.: amoxicilina 250)" style="width:100%" autocomplete="off">
      <div id="medLista" style="max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:7px;margin-top:4px;empty-cells:hide"></div>
      <div class="muted" style="font-size:12px;margin-top:4px">Clique no medicamento para incluir. O texto abaixo é livre: escreva o que quiser, inclusive medicamentos fora da lista e manipulados.</div></div>`:''}
    <textarea id="dTxt" rows="${tipo==='receita'||tipo==='exames'||tipo==='relatorio'?14:7}" style="width:100%;font-family:inherit;font-size:14px">${esc(modeloDoc(tipo,c,atId?(PR.cache[c.id]?.atend||[]).find(x=>x.id===atId):null))}</textarea>
    <p class="muted" style="font-size:12px">Ao salvar, o documento fica guardado no prontuário com data, hora e seu nome, e não pode mais ser alterado. Você pode salvar a receita, o pedido de exames e o atestado um depois do outro e imprimir todos juntos no final.</p>
    <div class="err" id="dErr"></div><div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn" id="dImp">Salvar e imprimir</button><button class="btn pri" id="dOk">Salvar</button></div>`, {largo:true});
  const t=$('#dTxt'); if(tipo==='receita'){ carregarMedicamentos().catch(()=>{}); ligarBuscaMed(); $('#medBusca').focus(); } else { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
  const salvar = async imprimir => { const txt=$('#dTxt').value.trim(); if(txt.length<5 || /___/.test(txt)){ $('#dErr').textContent=/___/.test(txt)?'Preencha os campos marcados com ___.':'Escreva o documento.'; return; }
    $('#dOk').disabled=$('#dImp').disabled=true; let d; try{ d=(await q(sb.from('pront_documentos').insert({paciente_id:c.id, tipo, conteudo:txt, atendimento_id:atId||null}).select()))[0]; }catch(e){ $('#dOk').disabled=$('#dImp').disabled=false; return; }
    modalSujo=false; fecharModal(); await carregarPront(c.id,true); if(!atId) PR.aba='docs'; VIEWS.prontuario();
    if(imprimir) prImprimir(d.id); else toast('Salvo: '+DOC_TIPOS[tipo]+'. Faça os outros documentos e imprima todos juntos no final.'); };
  $('#dOk').onclick = () => salvar(false); $('#dImp').onclick = () => salvar(true);
};
const LOGO_PE = '<svg viewBox="29.5 5.5 49.1 99.5" width="34" height="69" aria-hidden="true"><g fill="#2E3F75"><circle cx="37" cy="19" r="7.5"/><circle cx="50" cy="13" r="5.5"/><circle cx="60.5" cy="13.5" r="4.8"/><circle cx="69" cy="18.5" r="4.2"/><circle cx="75" cy="26" r="3.6"/><path d="M53 31 C66 31 74 40 73 53 C72 64 67 72 66 82 C65 96 59 105 49 105 C39 105 35 97 36 88 C37 79 40 73 39 65 C38 58 33 53 33 45 C33 36 42 31 53 31 Z"/></g><path fill="#F0A98C" d="M53 60 C47.5 56 44.5 53 44.5 50 C44.5 47.6 46.4 46 48.4 46 C50.2 46 51.4 47 53 49 C54.6 47 55.8 46 57.6 46 C59.6 46 61.5 47.6 61.5 50 C61.5 53 58.5 56 53 60 Z"/></svg>';
const fmtCrm = x => String(x||'').replace(/\D/g,'').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const rqeDe = d => { if(d.autor_id===S.user?.id) return S.membro?.permissoes?.prontuario?.rqe||''; const m=(S.membros||[]).find(x=>x.user_id===d.autor_id); return m?.permissoes?.prontuario?.rqe||''; };
window.prImprimir = id => prImprimirVarios([id]);
window.prImprimirVarios = async ids => {
  ids=(ids||[]).filter(Boolean); if(!ids.length){ toast('Selecione ao menos um documento.'); return; }
  const c=byId(S.clientes,S.cliAtual), P=await carregarPront(c.id);
  const ordem={receita:1,exames:2,atestado:3,relatorio:4,declaracao:5};
  const docs=P.docs.filter(x=>ids.includes(x.id)).sort((a,b)=>(ordem[a.tipo]||9)-(ordem[b.tipo]||9) || a.created_at.localeCompare(b.created_at)); if(!docs.length) return;
  const cfg = S.cfgCons||{}, end = cfg.endereco_consultorio || 'Diamantina/MG';
  const w = window.open('', '_blank'); if(!w){ toast('Permita janelas pop-up para imprimir.'); return; }
  const pag = d => { const rqe=rqeDe(d), crm=fmtCrm(d.autor_crm), reg=`CRM-MG ${crm}${rqe?' · RQE '+esc(rqe):''}`;
    const dataExt = new Date(d.created_at).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'long',year:'numeric'});
    return `<section class="pg"><header class="cab">${LOGO_PE}<div class="lk"><div class="nm">${esc(d.autor_nome||'')}</div><div class="es">PEDIATRIA</div><div class="rg">${reg}</div></div></header>
      <h2>${DOC_TIPOS[d.tipo]}</h2><div class="pac"><span>Paciente</span><b>${esc(c.nome)}</b>${c.nascimento?`<em>Nascimento ${fdata(c.nascimento)} · ${idadeDetalhada(c.nascimento, d.created_at.slice(0,10))}</em>`:''}</div>
      <div class="txt">${esc(d.conteudo)}</div>
      <div class="dt">Diamantina, ${dataExt}.</div>
      <div class="ass"><b>${esc(d.autor_nome||'')}</b><div>Pediatria · ${reg}</div></div>
      <footer class="rod"><i></i><i></i><i></i><i></i><span>${esc(end)} · emitido em ${fdh2(d.created_at)} · registro ${d.id.slice(0,8)}</span></footer></section>`; };
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${docs.length>1?'Documentos':DOC_TIPOS[docs[0].tipo]} · ${esc(c.nome)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600&display=swap" rel="stylesheet"><style>
    @page{size:A4;margin:16mm 18mm} *{box-sizing:border-box} body{font-family:Lexend,system-ui,sans-serif;font-weight:300;color:#191919;font-size:14.5px;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pg{min-height:262mm;display:flex;flex-direction:column;break-after:page;page-break-after:always}.pg:last-child{break-after:auto;page-break-after:auto}
    .cab{display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:2px solid #4D63A8}.cab svg{flex:none;width:36px;height:73px}
    .lk .nm{font-size:25px;font-weight:500;color:#2E3F75;letter-spacing:.01em}.lk .es{font-size:12px;font-weight:500;letter-spacing:.32em;color:#4D63A8;margin-top:1px}.lk .rg{font-size:12.5px;color:#555;margin-top:3px}
    h2{font-size:16px;font-weight:600;color:#2E3F75;letter-spacing:.22em;text-transform:uppercase;margin:26px 0 14px}
    .pac{background:#eaedf8;border-radius:10px;padding:11px 16px;margin-bottom:22px;display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline}.pac span{font-size:11.5px;text-transform:uppercase;letter-spacing:.12em;color:#4D63A8;font-weight:500}.pac b{font-weight:500}.pac em{font-style:normal;color:#555;font-size:12.5px;width:100%}
    .txt{white-space:pre-wrap;line-height:1.7;flex:1}
    .dt{text-align:right;margin-top:16px;color:#333}
    .ass{margin-top:44px;text-align:center}.ass b{font-weight:500;font-size:16px;color:#2E3F75}.ass div{font-size:12.5px;color:#555;margin-top:2px}
    .rod{margin-top:22px;text-align:center;font-size:10.5px;color:#888}.rod i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 2px 6px}.rod i:nth-child(1){background:#F0A98C}.rod i:nth-child(2){background:#A9BCF0}.rod i:nth-child(3){background:#9ED9C6}.rod i:nth-child(4){background:#F6D58E}.rod span{display:block}
  </style></head><body>${docs.map(pag).join('')}
    <script>window.onload=()=>{ (document.fonts?document.fonts.ready:Promise.resolve()).then(()=>setTimeout(()=>window.print(),150)); };<\/script></body></html>`);
  w.document.close();
};

/* ---------- menu, título e cabeçalho ---------- */
const _renderPront = render;
render = () => { _renderPront();
  if(['atendimentos','prontuario'].includes(S.view)){ $('#periodoBox').classList.add('hidden'); $('#btnNovo').classList.add('hidden');
    $('#title').textContent = S.view==='prontuario' ? 'Prontuário · '+(byId(S.clientes,S.cliAtual)?.nome||'') : 'Prontuário';
    document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on', a.dataset.v==='atendimentos')); } };

/* ---------- Usuários: perfil de médico (CRM, RQE) ---------- */
window.extraMembroHtml = m => { const p=m.permissoes?.prontuario||{};
  return `<div class="card" style="margin:10px 0;padding:10px 14px;background:#f2fbf4"><label class="chk" style="margin:0"><input type="checkbox" id="uMed" ${p.editar?'checked':''}> <b>Médico</b>: escreve no prontuário, emite receitas e atestados</label>
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input id="uCrm" placeholder="CRM (só o número)" value="${esc(p.crm||'')}" style="max-width:170px"><input id="uRqe" placeholder="RQE" value="${esc(p.rqe||'')}" style="max-width:120px"></div>
    <div class="muted" style="font-size:12.5px;margin-top:6px">A secretária nunca vê o prontuário. O administrador vê, sem alterar.</div></div>`; };
window.extraMembroSalvar = perm => { if($('#uMed')?.checked){ const crm=$('#uCrm').value.replace(/\D/g,''); if(!crm) return 'Informe o CRM do médico.'; perm.prontuario={editar:true, crm, rqe:$('#uRqe').value.replace(/\D/g,'')||null};
    perm.consultas={...(perm.consultas||{}), registrar:true}; perm.clientes={...(perm.clientes||{}), ver:true, editar:true}; } return ''; };
