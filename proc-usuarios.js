/* =====================================================================
   USUÁRIOS E PERMISSÕES (só o administrador)
   ===================================================================== */
const AREAS_PERM = [
  ['clientes','Clientes',[['ver','Ver'],['editar','Cadastrar e editar'],['excluir','Excluir']]],
  ['financeiro','Financeiro do consultório',[['ver','Ver os valores recebidos e a receber de cada cliente']]],
];
const PRESETS = {
  leitura:{clientes:{ver:true}},
  operador:{clientes:{ver:true,editar:true}},
  completo:{clientes:{ver:true,editar:true,excluir:true},financeiro:{ver:true}},
};
function resumoPerm(p){
  const out=[]; AREAS_PERM.forEach(([k,t,acs])=>{ const on=acs.filter(([a])=>p?.[k]?.[a]).map(x=>x[1].split(' ')[0].toLowerCase()); if(on.length) out.push(`${t}: ${on.join(', ')}`); });
  return out.join(' · ') || 'Nenhuma permissão';
}
VIEWS.p_usuarios = () => {
  if(!ehDono()){ $('#view').innerHTML='<div class="card empty">Somente o administrador acessa esta tela.</div>'; return; }
  const url=location.origin+location.pathname;
  $('#view').innerHTML = `<div class="card" style="margin-bottom:14px"><h3>Como incluir alguém</h3>
    <p style="margin:0">1. Cadastre aqui o nome, o e-mail e as permissões da pessoa. 2. Ela acessa <b>${esc(url)}</b>, clica em "Criar conta" com esse mesmo e-mail e confirma pelo link recebido. 3. O acesso é liberado automaticamente, só com o que você marcou. Usuários nunca veem o Financeiro.</p></div>
  <div class="card" style="padding:0"><table><thead><tr><th>Usuário</th><th>Situação</th><th>Permissões</th><th></th></tr></thead><tbody>
  ${(S.membros||[]).map(m=>`<tr><td><b>${esc(m.nome)}</b><br><span class="muted">${esc(m.email)}</span></td>
    <td>${!m.ativo?'<span class="pill neu">Bloqueado</span>':m.user_id?'<span class="pill ok">Ativo</span>':'<span class="pill wait">Aguardando criar a conta</span>'}</td>
    <td class="muted" style="font-size:12.5px">${esc(resumoPerm(m.permissoes))}</td><td class="num"><button class="btn sm" onclick="formMembro('${m.id}')">Editar</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty">Nenhum usuário além de você.</td></tr>'}
  </tbody></table></div>`;
};
async function adminUsuarios(acao, membro_id, extra={}){
  const { data:{session} } = await sb.auth.getSession();
  try{ const r=await fetch(SUPABASE_URL+'/functions/v1/admin-usuarios',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_ANON_KEY},body:JSON.stringify({acao,membro_id,redirect:location.origin+location.pathname,...extra})}); return await r.json(); }
  catch(e){ return {erro:'Falha de conexão com o servidor.'}; }
}
window.formMembro = id => {
  const m = id ? S.membros.find(x=>x.id===id) : {nome:'',email:'',ativo:true,permissoes:JSON.parse(JSON.stringify(PRESETS.operador))};
  abrirModal(`<h3>${id?'Editar':'Novo'} usuário</h3>
  <div class="fgrid"><label class="f"><span>Nome</span><input id="uNome" value="${esc(m.nome)}"></label>
  <label class="f"><span>E-mail</span><input id="uEmail" type="email" value="${esc(m.email)}" ${m.user_id?'disabled':''}></label></div>
  <div class="row" style="margin-bottom:10px"><span class="muted">Modelos prontos:</span>${Object.entries({operador:'Secretária (sugerido)',leitura:'Só ver cadastros',completo:'Tudo liberado'}).map(([k,t])=>`<button class="btn sm" type="button" data-preset="${k}">${t}</button>`).join('')}</div>
  <table><tbody>${AREAS_PERM.map(([k,t,acs])=>`<tr><td><b>${t}</b></td><td>${acs.map(([a,r])=>`<label class="chk" style="margin:2px 0"><input type="checkbox" data-k="${k}" data-a="${a}" ${m.permissoes?.[k]?.[a]?'checked':''}> ${r}</label>`).join('')}</td></tr>`).join('')}</tbody></table>
  ${(()=>{ const ate=m.permissoes?.consultas?.retro_ate, ativo=!!ate && new Date(ate)>new Date();
    return `<div class="card" style="margin:10px 0;padding:10px 14px;background:#f6f8ff"><div class="row" style="gap:8px;flex-wrap:wrap">
      <label class="chk" style="margin:0"><input type="checkbox" id="uRetro" ${ativo?'checked':''}> Autorizar lançar consultas de dias anteriores por</label>
      <input id="uRetroN" type="number" min="1" step="1" value="3" style="width:70px;padding:4px 8px">
      <select id="uRetroU" style="padding:4px 8px"><option value="60">minutos</option><option value="3600" selected>horas</option></select></div>
      <div class="muted" style="font-size:12.5px;margin-top:6px" id="uRetroSt">${ativo?'Autorização em vigor até <b>'+new Date(ate).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</b>. Marcada, ao salvar ela é renovada pelo prazo escolhido; desmarcada, é encerrada na hora.':'Passado o prazo, ela volta a só lançar consultas do dia.'}</div></div>`; })()}
  ${window.extraMembroHtml?extraMembroHtml(m):''}
  <div class="row" style="gap:8px;margin:0 0 10px;flex-wrap:wrap"><b>Saída automática:</b><span class="muted">sair depois de</span><input id="uInat" type="number" min="1" step="1" value="${Math.max(1,Number(m.permissoes?.inatividade_min)||1)}" style="width:70px;padding:4px 8px"><span class="muted">minutos sem usar o sistema</span></div>
  <p class="muted" style="font-size:12.5px">Sempre só da titular: alterar ou excluir consultas de dias anteriores (fora da autorização acima), cancelar nota fiscal, tabela de preços e usuários.</p>
  <label class="chk"><input type="checkbox" id="uAtivo" ${m.ativo?'checked':''}> Acesso liberado</label>
  ${id?`<div class="card" style="margin:12px 0 0;padding:12px 14px"><b>Senha</b>
    <p class="muted" style="font-size:12.5px;margin:4px 0 8px">${m.user_id?'Envie um link para a pessoa criar a nova senha, ou defina uma senha provisória e passe a ela. No próximo acesso o sistema obriga a troca.':'Esta pessoa ainda não tem acesso. Envie o convite por e-mail ou defina uma senha provisória e passe a ela: no primeiro acesso o sistema obriga a pessoa a criar a própria senha.'}</p>
    <div class="row">${m.user_id?'':'<button class="btn sm pri" type="button" id="uConv">Enviar convite por e-mail</button>'}<button class="btn sm" type="button" id="uLink">Enviar link de redefinição</button>
    <input type="password" id="uSenhaProv" placeholder="Senha provisória (mín. 8)" autocomplete="new-password" style="max-width:210px">
    <button class="btn sm" type="button" id="uDefSenha">Definir senha</button></div>
    <div class="err" id="uSErr"></div></div>`:''}
  ${id?'':`<div class="card" style="margin:12px 0 0;padding:12px 14px"><b>Acesso</b>
    <p class="muted" style="font-size:12.5px;margin:4px 0 8px">Defina uma senha provisória e passe à pessoa: no primeiro acesso o sistema obriga a criar a própria senha. Deixe em branco para enviar um convite por e-mail.</p>
    <input type="password" id="uSenhaNova" placeholder="Senha provisória (mín. 8)" autocomplete="new-password" style="max-width:240px"></div>`}
  <div class="err" id="uErr"></div>
  <div class="modal-actions">${id?'<button class="btn danger" id="uDel" style="margin-right:auto">Remover</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="uOk">Salvar</button></div>`);
  document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{ const p=PRESETS[b.dataset.preset]; document.querySelectorAll('input[data-k]').forEach(i=>{ i.checked=!!p[i.dataset.k]?.[i.dataset.a]; }); });
  document.querySelectorAll('input[data-k]').forEach(i=>i.onchange=()=>{ const k=i.dataset.k;
    if(i.checked && i.dataset.a!=='ver'){ const v=document.querySelector(`input[data-k="${k}"][data-a="ver"]`); if(v) v.checked=true; }
    if(!i.checked && i.dataset.a==='ver') document.querySelectorAll(`input[data-k="${k}"]`).forEach(x=>x.checked=false); });
  $('#uOk').onclick = async () => {
    const perm={}; document.querySelectorAll('input[data-k]').forEach(i=>{ if(i.checked){ (perm[i.dataset.k]=perm[i.dataset.k]||{})[i.dataset.a]=true; } });
    if($('#uRetro')?.checked){ const n=Math.floor(Number($('#uRetroN').value)), seg=Number($('#uRetroU').value);
      if(!(n>0)){ $('#uErr').textContent='Informe por quanto tempo vale a autorização.'; return; }
      (perm.consultas=perm.consultas||{}).retro_ate=new Date(Date.now()+n*seg*1e3).toISOString(); }
    const inat=Math.floor(Number($('#uInat')?.value)); if(!(inat>=1)){ $('#uErr').textContent='Informe os minutos da saída automática (1 ou mais).'; return; } perm.inatividade_min=inat;
    if(window.extraMembroSalvar){ const e=extraMembroSalvar(perm); if(e){ $('#uErr').textContent=e; return; } }
    const row={nome:$('#uNome').value.trim(), ativo:$('#uAtivo').checked, permissoes:perm};
    if(!m.user_id) row.email=$('#uEmail').value.trim().toLowerCase();
    if(!row.nome || (!m.user_id && !/^\S+@\S+\.\S+$/.test(row.email))){ $('#uErr').textContent='Informe nome e e-mail válidos.'; return; }
    if(!id && $('#uSenhaNova')?.value && $('#uSenhaNova').value.length<8){ $('#uErr').textContent='A senha provisória precisa ter ao menos 8 caracteres.'; return; }
    if(row.email && row.email===S.user.email.toLowerCase()){ $('#uErr').textContent='Este é o seu e-mail de administrador.'; return; }
    if(id){ await q(sb.from('membros').update(row).eq('id',id)); Object.assign(m,row); }
    else { const d=await q(sb.from('membros').insert(row).select()); S.membros.push(d[0]);
      const sp=$('#uSenhaNova')?.value||'';
      if(sp){ const c=await adminUsuarios('definir_senha',d[0].id,{senha:sp}); if(!c.erro) d[0].user_id='criado';
        modalSujo=false; fecharModal(); toast(c.erro?'Usuário salvo, mas o acesso não foi criado: '+c.erro:'Usuário criado. Passe a senha provisória a ele: no primeiro acesso o sistema pede uma senha nova.'); render(); return; }
      const c=await adminUsuarios('convidar',d[0].id);
      modalSujo=false; fecharModal(); toast(c.erro?'Usuário salvo, mas o convite não foi enviado: '+c.erro:'Usuário salvo. Convite enviado para '+row.email+'.'); render(); return; }
    fecharModal(); toast('Usuário salvo.'); render();
  };
  if(id && $('#uConv')) $('#uConv').onclick=async()=>{ $('#uConv').disabled=true; const c=await adminUsuarios('convidar',id); $('#uConv').disabled=false;
      $('#uSErr').style.color=c.erro?'':'var(--ok)'; $('#uSErr').textContent=c.erro||('Convite enviado para '+m.email+'.'); };
  if(id){
    $('#uLink').onclick=async()=>{ const r=await sb.auth.resetPasswordForEmail(m.email,{redirectTo:location.origin+location.pathname});
      if(r.error){ $('#uSErr').style.color=''; $('#uSErr').textContent=r.error.message; return; }
      $('#uSErr').style.color='var(--ok)'; $('#uSErr').textContent='Link enviado para '+m.email+'.'; };
    $('#uDefSenha').onclick=async()=>{ const senha=$('#uSenhaProv').value;
      if(senha.length<8){ $('#uSErr').style.color=''; $('#uSErr').textContent='A senha precisa ter ao menos 8 caracteres.'; return; }
      $('#uDefSenha').disabled=true;
      const { data:{session} } = await sb.auth.getSession();
      let d; try{ const r=await fetch(SUPABASE_URL+'/functions/v1/admin-usuarios',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_ANON_KEY},body:JSON.stringify({acao:'definir_senha',membro_id:id,senha})}); d=await r.json(); }catch(e){ d={erro:'Falha de conexão com o servidor.'}; }
      $('#uDefSenha').disabled=false;
      if(d.erro){ $('#uSErr').style.color=''; $('#uSErr').textContent=d.erro; return; }
      $('#uSenhaProv').value=''; $('#uSErr').style.color='var(--ok)'; $('#uSErr').textContent=(d.criada?'Acesso criado. ':'Senha definida. ')+'Passe a senha à pessoa: no primeiro acesso o sistema pede que ela crie a própria senha.'; if(d.criada){ m.user_id='criado'; } };
  }
  if(id) $('#uDel').onclick=()=>confirmar('Remover este usuário? Ele perde o acesso imediatamente. O que ele cadastrou continua no sistema.', async()=>{ await q(sb.from('membros').delete().eq('id',id)); S.membros=S.membros.filter(x=>x.id!==id); render(); });
};

