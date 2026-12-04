/* ================= CONFIGURAÇÃO ================= */
// O mesmo código serve os dois sites: o endereço decide qual banco usar.
// Consultório Dra. Dalila Soares: banco próprio (Supabase), separado do sistema do escritório.
// endereço .../sistema-teste/ usa o banco de teste (dados fictícios); .../sistema/ usa o banco real
const AMB_TESTE = /^\/sistema-teste(\/|$)/.test(location.pathname);
const SUPABASE_URL = AMB_TESTE ? 'https://kwtmwqomemqkliixiues.supabase.co' : 'https://wpqopewacbrqfmusjpwz.supabase.co';
const SUPABASE_ANON_KEY = AMB_TESTE ? 'sb_publishable_eBt1MdKTjXB_YnxY_ePuAw_tZV3YfPC' : 'sb_publishable_efMDCdpW6o676MXOqwp5LQ_vKcaer6j';
// chave pública no formato antigo: exigida pela porta de entrada da função "publicacoes" (a mesma usada pelo agendamento das 7h)
const SUPABASE_ANON_JWT = SUPABASE_ANON_KEY;
// NFS-e: 'restrita' = produção restrita do governo (testes, sem valor fiscal). Só passa a 'producao' com aprovação.
const NFSE_TESTE = AMB_TESTE;
if(AMB_TESTE){ document.title='[TESTE] '+document.title; addEventListener('DOMContentLoaded',()=>{ const b=document.createElement('div'); b.textContent='AMBIENTE DE TESTE · dados fictícios · notas sem valor fiscal'; b.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#c2410c;color:#fff;text-align:center;font:600 12px system-ui;padding:3px;pointer-events:none'; document.body.appendChild(b); }); }
/* ================================================ */

const VEIO_CONVITE = /type=invite/.test(location.hash);
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = v => (Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const hoje = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const fdata = s => s ? s.split('-').reverse().join('/') : '';
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const MES_C = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function addMeses(iso, n){
  const [y,m,d] = iso.split('-').map(Number);
  const t = new Date(y, m-1+n, 1);
  const ult = new Date(t.getFullYear(), t.getMonth()+1, 0).getDate();
  return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(Math.min(d,ult)).padStart(2,'0');
}
const ym = iso => iso ? iso.slice(0,7) : '';
const uuid = () => crypto.randomUUID();
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),2600); }
function lsGet(k,d){ try{ return localStorage.getItem(k) ?? d; }catch(e){ return d; } }
function lsSet(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
/* filtros recolhíveis: a escolha fica guardada por tela */
// no celular os filtros começam recolhidos (preferência separada da do computador)
const fvKey = k => (matchMedia('(max-width:700px)').matches?'fbb_fvm_':'fbb_fv_')+k;
const filtVis = k => lsGet(fvKey(k), matchMedia('(max-width:700px)').matches?'0':'1')!=='0';
function caixaFiltros(k, html, n=0){ const v=filtVis(k);
  return `<div class="no-print" style="margin-bottom:10px"><button class="btn sm" onclick="togFiltros('${k}',this)" data-n="${n}">${v?'▴ Esconder filtros':'▾ Mostrar filtros'}${n?` · ${n} ativo${n>1?'s':''}`:''}</button></div><div id="fbox-${k}" class="${v?'':'hidden'}">${html}</div>`; }
window.togFiltros=(k,b)=>{ const v=!filtVis(k); lsSet(fvKey(k), v?'1':'0'); document.getElementById('fbox-'+k)?.classList.toggle('hidden',!v); const n=+b.dataset.n; b.textContent=(v?'▴ Esconder filtros':'▾ Mostrar filtros')+(n?` · ${n} ativo${n>1?'s':''}`:''); };

const S = {
  user:null, escopo: 'escritorio', view:'painel', area: lsGet('fbb_area','fin'), viewFin:'painel', viewProc:'p_clientes',
  mes: hoje().slice(0,7),
  contas:[], categorias:[], clientes:[], processos:[], socios:[], metas:[], favorecidos:[], lanc:[],
  filtro:{}
};

const NAV = [
  {id:'painel', t:'Painel'},
  {id:'lancamentos', t:'Lançamentos'},
  {id:'pendentes', t:'A pagar / receber'},
  {id:'cartoes', t:'Cartões'},
  {id:'orcamento', t:'Orçamento'},
  {id:'metas', t:'Metas'},
  {sep:'Consultório', only:'escritorio'},
  {id:'notas', t:'Notas fiscais', only:'escritorio'},
  {sep:'Gestão'},
  {id:'favorecidos', t:'Favorecidos'},
  {id:'relatorios', t:'Relatórios'},
  {id:'cadastros', t:'Contas e categorias'},
];

const CAT_PADRAO = {
  pessoal: {
    receita:['Salário / pró-labore','Distribuição de lucros','Rendimentos','Outras receitas'],
    despesa:['Moradia','Alimentação','Transporte','Saúde','Educação','Lazer','Vestuário','Contas de consumo','Assinaturas','Impostos e taxas','Filhos','Outras despesas']
  },
  escritorio: {
    receita:['Consultas','Retornos','Procedimentos','Outras receitas'],
    despesa:['Aluguel','Condomínio','Energia elétrica','Água','Internet e telefone','Salários e encargos','Pró-labore','Impostos (DAS)','Contabilidade','Material de consumo','Material de escritório','Equipamentos','Manutenção','Marketing','Tarifas bancárias e maquininha','Anuidades e taxas (CRM)','Seguros','Sistemas e assinaturas','Outras despesas']
  }
};

/* ================= AUTH ================= */
let modoCadastro = false;
$('#lToggle').onclick = e => { e.preventDefault(); modoCadastro=!modoCadastro; $('#lBtn').textContent = modoCadastro?'Criar conta':'Entrar'; $('#lToggle').textContent = modoCadastro?'Já tenho conta':'Criar conta'; $('#lErr').textContent=''; };
// vídeo de fundo: só em tela grande (no celular esse painel fica oculto) e sem movimento reduzido
(function(){ const v=$('#lmVideo'); if(!v) return;
  if(matchMedia('(max-width:820px)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  v.src='fundo-login.mp4'; v.play().catch(()=>{});
  setInterval(()=>{ const oculto=$('#login').classList.contains('hidden'); if(oculto&&!v.paused) v.pause(); else if(!oculto&&v.paused) v.play().catch(()=>{}); },2000);
})();
// frases da tela de entrada, digitadas e apagadas em sequência
(function(){
  const F=['Cuidado em cada passo.','Pediatria com carinho e atenção.','Cada criança, um cuidado único.'];
  const el=$('#lmFrase'); if(!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i=0, n=F[0].length, apagando=false;
  const passo=()=>{
    if($('#login').classList.contains('hidden')) return setTimeout(passo,1500);
    const f=F[i];
    if(!apagando){ el.textContent=f.slice(0,++n); if(n>=f.length){ apagando=true; return setTimeout(passo,2600); } return setTimeout(passo,55); }
    el.textContent=f.slice(0,--n); if(n<=0){ apagando=false; i=(i+1)%F.length; return setTimeout(passo,350); } setTimeout(passo,25);
  };
  n=F[0].length; apagando=true; setTimeout(passo,2600);
})();
$('#loginForm').onsubmit = async e => {
  e.preventDefault(); $('#lErr').textContent='';
  const email=$('#lEmail').value.trim(), password=$('#lSenha').value;
  const r = modoCadastro ? await sb.auth.signUp({email,password}) : await sb.auth.signInWithPassword({email,password});
  if(r.error){ $('#lErr').textContent = traduzErro(r.error.message); return; }
  if(modoCadastro && !r.data.session){ $('#lErr').style.color='var(--ok)'; $('#lErr').textContent='Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.'; }
};
function traduzErro(m){
  if(/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if(/Email not confirmed/i.test(m)) return 'Confirme o e-mail pelo link recebido antes de entrar.';
  if(/already registered/i.test(m)) return 'Este e-mail já tem conta.';
  return m;
}
$('#logout').onclick = async () => { await sb.auth.signOut({scope:'local'}); };
/* ===== celular: menu ☰ e tabelas em cartões ===== */
const ehCelular = () => matchMedia('(max-width:700px)').matches;
$('#btnMenu').onclick = () => { if(ehCelular()) document.body.classList.toggle('menu-on'); else { const off=document.body.classList.toggle('side-off'); lsSet('fbb_side',off?'off':'on'); } };
if(lsGet && lsGet('fbb_side')==='off') document.body.classList.add('side-off');
$('#menuBg').onclick = () => document.body.classList.remove('menu-on');
document.querySelector('aside').addEventListener('click', e => { if(e.target.closest('nav a')) setTimeout(()=>document.body.classList.remove('menu-on'),50); });
function rotularTabelas(){
  if(!ehCelular()) return;
  document.querySelectorAll('#view table, #modalBox table').forEach(t=>{
    const ths=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim()); if(!ths.length) return;
    t.querySelectorAll('tbody tr').forEach(tr=>{ let i=0; [...tr.children].forEach(td=>{ if(td.dataset.l===undefined) td.dataset.l=ths[i]||''; i+=Number(td.colSpan)||1; }); });
  });
}
let _rotPend=false;
new MutationObserver(()=>{ if(_rotPend||!ehCelular()) return; _rotPend=true; requestAnimationFrame(()=>{ _rotPend=false; rotularTabelas(); }); }).observe(document.body,{childList:true,subtree:true});
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
$('#lEsqueci').onclick = async e => {
  e.preventDefault(); const email=$('#lEmail').value.trim(); const er=$('#lErr');
  if(!/^\S+@\S+\.\S+$/.test(email)){ er.style.color=''; er.textContent='Digite seu e-mail no campo acima e clique de novo em "Esqueci minha senha".'; return; }
  const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
  if(r.error){ er.style.color=''; er.textContent=traduzErro(r.error.message); return; }
  er.style.color='var(--ok)'; er.textContent='Enviamos um link para '+email+'. Abra o e-mail e siga o link para criar a nova senha.';
};
function formSenha(recuperacao){
  abrirModal(`<h3>${recuperacao?'Criar nova senha':'Alterar minha senha'}</h3>
  <p class="muted" style="font-size:13px">Mínimo de 8 caracteres. Use letras e números.</p>
  <label class="f"><span>Nova senha</span><input type="password" id="sN1" autocomplete="new-password"></label>
  <label class="f"><span>Repita a nova senha</span><input type="password" id="sN2" autocomplete="new-password"></label>
  <label class="chk"><input type="checkbox" id="sVer"> Mostrar senha</label>
  <div class="err" id="sErr"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="sOk">Salvar senha</button></div>`);
  $('#sVer').onchange=()=>{ const t=$('#sVer').checked?'text':'password'; $('#sN1').type=t; $('#sN2').type=t; };
  $('#sOk').onclick=async()=>{
    const a=$('#sN1').value, b=$('#sN2').value;
    if(a.length<8){ $('#sErr').textContent='A senha precisa ter ao menos 8 caracteres.'; return; }
    if(a!==b){ $('#sErr').textContent='As duas senhas não conferem.'; return; }
    $('#sOk').disabled=true;
    const r=await sb.auth.updateUser({password:a});
    $('#sOk').disabled=false;
    if(r.error){ const m=r.error.message;
      $('#sErr').textContent = /different from the old/i.test(m)?'A nova senha precisa ser diferente da atual.'
        : /reauthenticat|recent/i.test(m)?'Por segurança, saia, entre de novo e repita a troca.'
        : /weak|short|least/i.test(m)?'Senha fraca. Use ao menos 8 caracteres com letras e números.' : m; return; }
    modalSujo=false; fecharModal(); toast('Senha alterada.');
  };
}
$('#minhaSenha').onclick = () => formSenha(false);
// senha provisória definida pelo administrador: a pessoa só usa o sistema depois de criar a própria senha
function trocaObrigatoria(){
  if($('#trocaSenha')) return;
  const d=document.createElement('div'); d.id='trocaSenha';
  d.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(25,30,50,.55);display:flex;align-items:center;justify-content:center;padding:16px';
  d.innerHTML=`<div class="card" style="max-width:420px;width:100%;padding:22px"><h3 style="margin-top:0">Crie a sua senha</h3>
    <p class="muted" style="font-size:13px">Você entrou com uma senha provisória. Para continuar, crie a sua própria senha (mínimo de 8 caracteres, com letras e números).</p>
    <label class="f"><span>Nova senha</span><input type="password" id="tN1" autocomplete="new-password"></label>
    <label class="f"><span>Repita a nova senha</span><input type="password" id="tN2" autocomplete="new-password"></label>
    <label class="chk"><input type="checkbox" id="tVer"> Mostrar senha</label>
    <div class="err" id="tErr"></div>
    <div class="modal-actions"><button class="btn" id="tSair">Sair</button><button class="btn pri" id="tOk">Salvar senha</button></div></div>`;
  document.body.appendChild(d); setTimeout(()=>$('#tN1').focus(),50);
  $('#tVer').onchange=()=>{ const t=$('#tVer').checked?'text':'password'; $('#tN1').type=t; $('#tN2').type=t; };
  $('#tSair').onclick=async()=>{ await sb.auth.signOut(); d.remove(); };
  $('#tOk').onclick=async()=>{ const a=$('#tN1').value, b=$('#tN2').value, er=$('#tErr');
    if(a.length<8){ er.textContent='A senha precisa ter ao menos 8 caracteres.'; return; }
    if(a!==b){ er.textContent='As duas senhas não conferem.'; return; }
    $('#tOk').disabled=true; const r=await sb.auth.updateUser({password:a, data:{trocar_senha:false}}); $('#tOk').disabled=false;
    if(r.error){ const m=r.error.message; er.textContent=/different from the old/i.test(m)?'A nova senha precisa ser diferente da provisória.':/weak|short|least/i.test(m)?'Senha fraca. Use ao menos 8 caracteres com letras e números.':m; return; }
    if(r.data?.user) S.user=r.data.user; d.remove(); toast('Senha criada. Bem-vindo(a)!'); };
}
let recuperandoSenha=false;
sb.auth.onAuthStateChange((_ev, session) => {
  if(_ev==='PASSWORD_RECOVERY' || (_ev==='SIGNED_IN' && VEIO_CONVITE && !recuperandoSenha)){ recuperandoSenha=true; setTimeout(()=>formSenha(true),600); }
  if(session?.user){ if(!S.user || S.user.id!==session.user.id){ S.user=session.user; iniciar(); } }
  else { S.user=null; $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); }
});

async function iniciar(){
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#userEmail').textContent = S.user.email;
  const [rd, rm] = await Promise.all([sb.rpc('dono_id'), sb.rpc('vincular_membro')]);
  S.donoId = rd.data; S.membro = rm.data;
  if(S.user.user_metadata?.trocar_senha) trocaObrigatoria();
  S.papel = S.user.id===S.donoId ? 'dono' : (S.membro && S.membro.ativo ? 'membro' : 'sem');
  if(S.papel==='sem'){
    document.querySelector('.area-switch').classList.add('hidden'); document.querySelector('.escopo-switch').classList.add('hidden');
    $('#nav').innerHTML=''; $('#title').textContent='Acesso pendente'; $('#tagEsc').textContent=''; $('#periodoBox').classList.add('hidden'); $('#btnNovo').classList.add('hidden');
    $('#view').innerHTML='<div class="card"><h3>Seu acesso ainda não foi liberado</h3><p>Peça ao administrador do consultório para cadastrar o seu e-mail ('+esc(S.user.email)+') em Usuários. Depois, saia e entre de novo.</p></div>';
    return;
  }
  // secretária (consultas.registrar) carrega como a titular; o banco limita o que ela vê e altera
  if(S.papel==='membro' && !S.membro.permissoes?.consultas?.registrar){
    S.area='proc';
    const pf=S.membro.permissoes||{};
    const [cl,pr,la]=await Promise.all([pf.clientes?.ver?q(sb.from('clientes').select('*').order('nome')):[], pf.processos?.ver?q(sb.from('processos').select('*').order('numero')):[], pf.financeiro?.ver?q(sb.from('lancamentos').select('*').eq('escopo','escritorio')):[]]);
    S.clientes=cl; S.processos=pr; S.lanc=la;
    $('#userEmail').textContent = (S.membro.nome||'')+' · '+S.user.email;
  } else {
    // financeiro, preferências e processos carregam em paralelo
    await Promise.all([ carregar().then(semearCategorias), (async()=>{ await carregarPrefs(); if(window.carregarProc) await carregarProc(); })() ]);
  }
  if(S.papel!=='dono'){ await carregarPrefs(); if(window.carregarProc) await carregarProc(); }
  if(S.area==='proc') S.view=S.viewProc;
  render();
}

/* ================= DADOS ================= */
// campos com lista de sugestões: ao clicar num campo já preenchido, mostra todas as opções (o valor volta se nada for escolhido)
document.addEventListener('mousedown', e => { const i = e.target.closest && e.target.closest('input[list]'); if(!i || document.activeElement===i || !i.value) return;
  i.dataset.antes = i.value; i.dataset.ph = i.placeholder; i.placeholder = i.value; i.value = ''; });
document.addEventListener('focusout', e => { const i = e.target; if(!i.matches || !i.matches('input[list]') || i.dataset.antes===undefined) return;
  if(!i.value) i.value = i.dataset.antes; i.placeholder = i.dataset.ph || ''; delete i.dataset.antes; delete i.dataset.ph; });
async function q(p){ const r = await p; if(r.error){ toast(/clientes_documento_unico/.test(r.error.message) ? 'Já existe cliente cadastrado com este CPF/CNPJ.' : /processos_numero_unico/.test(r.error.message) ? 'Este processo já está cadastrado.' : /etiquetas_nome_unico|etiquetas_user_id_nome_key/.test(r.error.message) ? 'Já existe uma etiqueta com esse nome.' : 'Erro: '+r.error.message); throw r.error; } return r.data; }
async function carregar(){
  const [c,cat,cl,pr,so,me,fv,la] = await Promise.all([
    q(sb.from('contas').select('*').order('nome')),
    q(sb.from('categorias').select('*').order('nome')),
    q(sb.from('clientes').select('*').order('nome')),
    q(sb.from('processos').select('*').order('numero')),
    q(sb.from('socios').select('*').order('nome')),
    q(sb.from('metas').select('*').order('prazo')),
    q(sb.from('favorecidos').select('*').order('nome')),
    carregarLanc()
  ]);
  Object.assign(S,{contas:c,categorias:cat,clientes:cl,processos:pr,socios:so,metas:me,favorecidos:fv,lanc:la});
  await estenderRecorrentes();
}
/* despesa/receita fixa mensal sem prazo: mantém lançamentos gerados até 12 meses à frente */
const REC_HORIZ=12;
const renovar = l => l.tipo==='despesa' && !l.recorrente && l.total_parcelas>1 && l.parcela===l.total_parcelas && /assinatura/i.test(byId(S.categorias,l.categoria_id)?.nome||'');
const pilPrev = l => l.previsto && !l.pago ? ` <a class="pill ${l.data<=hoje()?'late':''}" style="font-size:11px;padding:1px 7px;cursor:pointer;text-decoration:none" title="Cobrança fixa no cartão ainda não confirmada: não ocupa o limite. Clique para confirmar." onclick="event.stopPropagation();confirmarCobranca('${l.id}')">${l.data<=hoje()?'⚠ confirmar cobrança':'previsto · confirmar'}</a>` : '';
// receita declarada já recebida e sem nota fiscal emitida
const nfPendente = l => l.tipo==='receita' && l.escopo==='escritorio' && !!l.declarado && !!l.pago && !l.nf_emitida;
const pilNf = l => nfPendente(l) ? ` <a class="pill" style="font-size:11px;padding:1px 7px;background:#fff4e0;color:#9a5b00;font-weight:700;cursor:pointer;text-decoration:none" title="Receita declarada recebida sem nota fiscal. Clique para emitir a NFS-e pelo sistema (ou edite o lançamento para informar uma nota já emitida)." onclick="event.stopPropagation();emitirNfse('${l.id}')">NF pendente · emitir</a>` : '';
const sufParc = l => pilNf(l) + pilPrev(l) + (renovar(l)?` <span class="pill" style="font-size:11px;padding:1px 7px;background:#fde2e2;color:#b42318;font-weight:700" title="Última parcela da assinatura">RENOVAR</span>`:'') + (l.recorrente ? ` <span class="pill" style="font-size:11px;padding:1px 7px" title="Fixo mensal sem prazo, até cancelar">↻ mensal</span>` : l.total_parcelas>1 ? ` <span class="muted">(${l.parcela}/${l.total_parcelas})</span>` : '');
async function estenderRecorrentes(){
  const grupos={}; S.lanc.filter(l=>l.recorrente&&l.grupo_id).forEach(l=>(grupos[l.grupo_id]=grupos[l.grupo_id]||[]).push(l));
  const lim=addMeses(hoje(),REC_HORIZ), rows=[];
  for(const g of Object.values(grupos)){
    g.sort((a,b)=>(a.parcela||0)-(b.parcela||0)); const pri=g[0], ult=g[g.length-1];
    const c=byId(S.contas,ult.conta_id), cart=c?.tipo==='cartao' && ult.tipo!=='transferencia';
    for(let k=(ult.parcela||1)+1;;k++){
      const off=k-(pri.parcela||1), d=addMeses(pri.data,off); if(d>lim) break;
      const r={data:d,parcela:k,total_parcelas:null,pago:false,data_pagamento:null,recorrente:true,previsto:cart&&d>hoje(),
        vencimento: cart ? vencFatura(c,mesFatura(c,d)) : addMeses(pri.vencimento||pri.data,off)};
      ['escopo','tipo','descricao','valor','conta_id','conta_destino_id','categoria_id','cliente_id','processo_id','natureza_honorario','reembolsavel','favorecido_id','obs','grupo_id'].forEach(x=>{ if(x in ult) r[x]=ult[x]; });
      rows.push(r);
    }
  }
  if(!rows.length) return;
  try{ const ins=await q(sb.from('lancamentos').insert(rows).select()); S.lanc=ins.concat(S.lanc); for(const d of ins) await sincReembolso(d); }catch(e){ console.warn('recorrentes',e); }
}
window.encerrarRecorrencia = id => {
  const l=byId(S.lanc,id); if(!l?.grupo_id) return;
  const g=S.lanc.filter(x=>x.grupo_id===l.grupo_id).sort((a,b)=>(a.parcela||0)-(b.parcela||0));
  const futuros=g.filter(x=>!x.pago && x.parcela>l.parcela);
  abrirModal(`<h3>Encerrar lançamento fixo</h3><p><b>${esc(l.descricao)}</b> deixa de se repetir. O último lançamento será o de <b>${fdata(l.data)}</b>.</p>
  <p class="muted">${futuros.length?`Serão excluídos ${futuros.length} lançamento(s) futuro(s) ainda em aberto. `:''}Os já pagos ficam como estão.</p>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn danger" id="rcOk">Encerrar</button></div>`);
  $('#rcOk').onclick=async()=>{
    const del=futuros.map(x=>x.id), dep=S.lanc.filter(x=>x.reembolso_de && del.includes(x.reembolso_de) && !x.pago).map(x=>x.id), todos=del.concat(dep);
    if(todos.length) await q(sb.from('lancamentos').delete().in('id',todos));
    S.lanc=S.lanc.filter(x=>!todos.includes(x.id));
    await q(sb.from('lancamentos').update({recorrente:false,total_parcelas:l.parcela}).eq('grupo_id',l.grupo_id));
    S.lanc.filter(x=>x.grupo_id===l.grupo_id).forEach(x=>{ x.recorrente=false; x.total_parcelas=l.parcela; });
    fecharModal(); toast('Lançamento fixo encerrado.'); render();
  };
};
/* confirma uma cobrança fixa prevista no cartão: passa a contar no limite */
window.confirmarCobranca = id => {
  const l=byId(S.lanc,id); if(!l) return; const c=byId(S.contas,l.conta_id);
  abrirModal(`<h3>Confirmar cobrança no cartão</h3><p><b>${esc(l.descricao)}</b> · ${esc(c?.nome||'')}</p>
  <div class="fgrid"><label class="f"><span>Valor cobrado</span><input id="ccV" type="number" step="0.01" value="${Number(l.valor).toFixed(2)}"></label>
  <label class="f"><span>Data da cobrança</span><input id="ccD" type="date" value="${l.data<=hoje()?l.data:hoje()}"></label></div>
  <label class="chk hidden" id="ccW"><input type="checkbox" id="ccAll" checked> Usar o novo valor também nos próximos meses</label>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="ccOk">Confirmar</button></div>`);
  $('#ccV').oninput=()=>$('#ccW').classList.toggle('hidden', !l.grupo_id || Math.abs(Number($('#ccV').value)-Number(l.valor))<0.005);
  $('#ccOk').onclick=async()=>{
    const v=Number($('#ccV').value), d=$('#ccD').value; if(!(v>0)||!d){ toast('Informe valor e data.'); return; }
    const upd={previsto:false,valor:v,data:d}; if(c?.tipo==='cartao') upd.vencimento=vencFatura(c,mesFatura(c,d));
    await q(sb.from('lancamentos').update(upd).eq('id',l.id)); Object.assign(l,upd);
    if(l.grupo_id && $('#ccAll').checked && !$('#ccW').classList.contains('hidden')){
      const seg=S.lanc.filter(x=>x.grupo_id===l.grupo_id && x.parcela>l.parcela && !x.pago);
      if(seg.length){ await q(sb.from('lancamentos').update({valor:v}).in('id',seg.map(x=>x.id))); seg.forEach(x=>x.valor=v); }
    }
    await sincReembolso(l); fecharModal(); toast('Cobrança confirmada.'); render();
  };
};
window.confirmarCobrancasVencidas = ids => confirmar(`Confirmar ${ids.length} cobrança(s) pelos valores previstos?`, async()=>{
  await q(sb.from('lancamentos').update({previsto:false}).in('id',ids)); S.lanc.filter(x=>ids.includes(x.id)).forEach(x=>x.previsto=false); fecharModal(); toast('Cobranças confirmadas.'); render();
}, 'Confirmar', 'pri');
function avisoPrevistos(){
  const P=S.lanc.filter(l=>l.previsto && !l.pago && l.data<=hoje() && l.escopo===S.escopo).sort((a,b)=>a.data.localeCompare(b.data)); if(!P.length) return '';
  return `<div class="card no-print" style="border-color:#f3c98b;background:#fff8ec;margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>⚠ ${P.length} cobrança(s) fixa(s) no cartão aguardando confirmação</b><span class="grow"></span><button class="btn sm pri" onclick="confirmarCobrancasVencidas(${esc(JSON.stringify(P.map(x=>x.id)))})">Confirmar todas pelo valor previsto</button></div>
  ${P.map(l=>`<div class="list-item"><span class="grow">${esc(l.descricao)} <span class="muted">· ${esc(byId(S.contas,l.conta_id)?.nome||'')} · ${fdata(l.data)}</span></span><b>${brl(l.valor)}</b><button class="btn sm" onclick="confirmarCobranca('${l.id}')">Confirmar / ajustar</button></div>`).join('')}</div>`;
}
async function carregarLanc(){
  let out=[], from=0;
  while(true){
    const d = await q(sb.from('lancamentos').select('*').order('data',{ascending:false}).range(from, from+999));
    out = out.concat(d); if(d.length<1000) break; from+=1000;
  }
  return out;
}
async function semearCategorias(){
  const novos=[];
  for(const e of ['escritorio']){
    if(S.categorias.some(c=>c.escopo===e)) continue;
    for(const tipo of ['receita','despesa']) CAT_PADRAO[e][tipo].forEach(nome=>novos.push({escopo:e,tipo,nome}));
  }
  if(novos.length){ const d=await q(sb.from('categorias').insert(novos).select()); S.categorias=S.categorias.concat(d); }
}

/* filtros por escopo */
const contasE = () => S.contas.filter(c=>c.escopo===S.escopo);
const catsE = (tipo) => S.categorias.filter(c=>c.escopo===S.escopo && (!tipo||c.tipo===tipo)).sort((a,b)=>a.nome.localeCompare(b.nome));
const escConta = id => byId(S.contas,id)?.escopo;
const entreAreas = l => l.tipo==='transferencia' && l.conta_destino_id && escConta(l.conta_destino_id) && escConta(l.conta_destino_id)!==l.escopo;
const lancE = () => S.lanc.filter(l=>l.escopo===S.escopo || (entreAreas(l) && escConta(l.conta_destino_id)===S.escopo));
const nomeContaA = id => { const c=byId(S.contas,id); return c ? c.nome+(c.escopo!==S.escopo?` (${c.escopo==='pessoal'?'Pessoal':'Consultório'})`:'') : ''; };
const byId = (arr,id) => arr.find(x=>x.id===id);
const nomeCat = id => byId(S.categorias,id)?.nome || 'Sem categoria';
const nomeConta = id => byId(S.contas,id)?.nome || '';
/* nome do cliente para exibir: sempre acompanhado do representante legal (menor, incapaz, PJ) */
const nomeCliPuro = id => byId(S.clientes,id)?.nome || '';
const repDeCli = c => c?.representante_id ? byId(S.clientes,c.representante_id) : null;
const nomeCliExib = c => c ? c.nome + (repDeCli(c) ? ` (rep. ${repDeCli(c).nome})` : '') : '';
const nomeCli = id => nomeCliExib(byId(S.clientes,id));
const nomeFav = id => byId(S.favorecidos,id)?.nome || '';
const favsE = () => S.favorecidos.filter(f=>f.escopo===S.escopo).sort((a,b)=>a.nome.localeCompare(b.nome));
const dataValida = d => !!d && d >= '2000-01-01' && d <= '2100-12-31';

function saldoConta(c){
  // no cartão, o saldo inicial é o limite já usado (vale digitado positivo ou negativo)
  let s = c.tipo==='cartao' ? -Math.abs(Number(c.saldo_inicial)||0) : (Number(c.saldo_inicial)||0);
  for(const l of S.lanc){
    // cobrança fixa ainda prevista (não confirmada) não ocupa limite
    if(l.previsto && !l.pago) continue;
    // compra no cartão entra no limite usado na hora, mesmo antes de a fatura ser paga
    if(!l.pago && !(l.tipo!=='transferencia' && l.conta_id===c.id && c.tipo==='cartao')) continue;
    const v = Number(l.valor);
    if(l.tipo==='transferencia'){ if(l.conta_id===c.id) s-=v; if(l.conta_destino_id===c.id) s+=v; }
    else if(l.conta_id===c.id){ s += l.tipo==='receita'? v : -v; }
  }
  return s;
}
const ehCompraCartao = l => l.tipo!=='transferencia' && byId(S.contas,l.conta_id)?.tipo==='cartao';
const limiteUsado = c => -saldoConta(c);
const limiteDisp = c => c.limite ? Number(c.limite) - limiteUsado(c) : null;
const linhaCartao = c => `<span class="muted" style="font-size:12.5px">usado ${brl(limiteUsado(c))}</span> · <b class="${limiteDisp(c)!=null&&limiteDisp(c)<0?'neg':''}">${limiteDisp(c)!=null?brl(limiteDisp(c))+' disponível':'sem limite cadastrado'}</b>`;
function statusL(l){
  if(l.pago) return {cls:'ok', t: l.tipo==='receita'?'Recebido':'Pago'};
  if(l.previsto && ehCompraCartao(l)) return l.data<=hoje() ? {cls:'late', t:'Confirmar cobrança'} : {cls:'wait', t:'Previsto'};
  if(ehCompraCartao(l)) return (l.vencimento||l.data)<hoje() ? {cls:'late', t:'Fatura vencida'} : {cls:'wait', t:'Na fatura'};
  const v = l.vencimento || l.data;
  if(v < hoje()) return {cls:'late', t:'Vencido'};
  return {cls:'wait', t: l.tipo==='receita'?'A receber':'A pagar'};
}
/* fatura do cartão: mês (YYYY-MM) a que pertence uma compra */
/* fatura do cartão: identificada pelo mês do VENCIMENTO (como os bancos chamam: "fatura de janeiro" vence em janeiro).
   Compra feita no dia do fechamento ou depois entra na fatura seguinte. */
function mesFechamento(cartao, dataIso){
  const dia = Number(dataIso.slice(8,10));
  const fech = cartao.dia_fechamento || 31;
  return dia >= fech && cartao.dia_fechamento ? ym(addMeses(dataIso.slice(0,8)+'01',1)) : ym(dataIso);
}
function mesFatura(cartao, dataIso){
  const mf = mesFechamento(cartao, dataIso);
  const dv = cartao.dia_vencimento || 10;
  // se o vencimento cai antes (ou no dia) do fechamento, a fatura vence no mês seguinte ao fechamento
  return (cartao.dia_fechamento && dv <= cartao.dia_fechamento) ? ym(addMeses(mf+'-01',1)) : mf;
}
function vencFatura(cartao, mesF){
  const dv = cartao.dia_vencimento || 10;
  const [y,m] = mesF.split('-').map(Number); const ult = new Date(y,m,0).getDate();
  return mesF+'-'+String(Math.min(dv,ult)).padStart(2,'0');
}

/* ================= RENDER ================= */
const porNome=(a,b)=>(a.nome||'').localeCompare(b.nome||'','pt-BR',{sensitivity:'base'});
function render(){
  // contas e categorias sempre em ordem alfabética
  S.contas.sort(porNome); S.categorias.sort(porNome);
  if(S.papel==='membro' && !pode('consultas','registrar')) S.area='proc';
  const proc = S.area==='proc' && window.NAV_PROC;
  document.querySelector('.area-switch').classList.toggle('hidden', S.papel==='membro');
  { const keep=['menu-on','side-off'].filter(c=>document.body.classList.contains(c)); document.body.className = 'esc-'+S.escopo + (proc?' area-proc':'') + (keep.length?' '+keep.join(' '):''); }
  document.querySelectorAll('.area-switch button').forEach(b=>b.classList.toggle('on', b.dataset.area===(proc?'proc':'fin')));
  document.querySelector('.escopo-switch').classList.add('hidden'); // consultório: só um escopo
  document.querySelectorAll('.escopo-switch button').forEach(b=>b.classList.toggle('on', b.dataset.esc===S.escopo));
  const navList = proc ? NAV_PROC.filter(n=>!n.perm || pode(...n.perm)) : NAV;
  if(!VIEWS[S.view] || (proc && !S.view.startsWith('p_')) || (!proc && S.view.startsWith('p_'))) S.view = proc ? 'p_clientes' : 'painel';
  const item = navList.find(n=>n.id===S.view);
  if(item?.only && item.only!==S.escopo) S.view='painel';
  if(proc) S.viewProc=S.view; else S.viewFin=S.view;
  const ativo = proc && window.PROC_PAI ? (PROC_PAI[S.view]||S.view) : S.view;
  $('#nav').innerHTML = navList.filter(n=>!n.only||n.only===S.escopo).map(n=> n.sep ? `<div class="sep">${n.sep}</div>` : `<a data-v="${n.id}" class="${n.id===ativo?'on':''}">${n.t}</a>`).join('');
  $('#title').textContent = (navList.find(n=>n.id===S.view)||{}).t || (window.tituloProc?tituloProc():'');
  $('#tagEsc').textContent = proc ? 'Cadastro' : 'Consultório';
  const [y,m] = S.mes.split('-').map(Number);
  $('#pLabel').textContent = MESES[m-1]+' '+y;
  { const h=$('#pHoje'); if(h){ const at=S.mes===ym(hoje()); h.style.opacity=at?'.35':''; h.title=at?'Já está no mês atual':'Voltar para o mês atual'; } }
  $('#periodoBox').classList.toggle('hidden', !!proc || ['cadastros','clientes','metas','pendentes','custas','favorecidos','config'].includes(S.view) || (S.view==='relatorios' && !['mes','mesant','tri','sem','ano','12m'].includes(RF.preset)) || (S.view==='lancamentos' && !['mes','mesant','tri','sem','ano','12m'].includes(LF.preset)) || (S.view==='notas' && typeof NF!=='undefined' && !['mes','mesant','tri','sem','ano','12m'].includes(NF.preset)));
  if(proc && window.botaoNovoProc) botaoNovoProc(); else { $('#btnNovo').classList.remove('hidden'); $('#btnNovo').textContent='+ Consulta'; $('#btnNovo').onclick=()=>formLanc(); }
  destruirGraficos();
  VIEWS[S.view]();
}
document.querySelector('.area-switch').onclick = e => { const b=e.target.closest('button'); if(!b) return; S.area=b.dataset.area; lsSet('fbb_area',S.area); S.view = S.area==='proc' ? S.viewProc : S.viewFin; render(); window.scrollTo(0,0); };
document.querySelector('.escopo-switch').onclick = e => { const b=e.target.closest('button'); if(!b) return; S.escopo=b.dataset.esc; lsSet('fbb_escopo',S.escopo); LF.cats=[];LF.contas=[];LF.favs=[];RF.cats=[];RF.contas=[];RF.favs=[]; render(); };
$('#nav').onclick = e => { const a=e.target.closest('a[data-v]'); if(!a) return; S.view=a.dataset.v; render(); window.scrollTo(0,0); };
$('#pPrev').onclick = () => { S.mes = ym(addMeses(S.mes+'-01',-1)); render(); };
$('#pNext').onclick = () => { S.mes = ym(addMeses(S.mes+'-01',1)); render(); };
$('#pHoje').onclick = () => { S.mes = ym(hoje()); render(); };

let graficos=[];
function destruirGraficos(){ graficos.forEach(g=>g.destroy()); graficos=[]; }
const CORES = ['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2','#ec4647'];
const OUTROS = '#9aa1ab';

const VIEWS = {};

/* ---------- PAINEL ---------- */
