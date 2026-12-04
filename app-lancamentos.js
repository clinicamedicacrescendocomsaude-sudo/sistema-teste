/* ================= FORMULÁRIO DE LANÇAMENTO ================= */
window.formLanc = (id, pre={}) => {
  const ed = id ? byId(S.lanc,id) : null;
  const l = ed || Object.assign({tipo:'despesa',descricao:'',valor:'',data:hoje(),vencimento:'',pago:false,conta_id:'',conta_destino_id:'',categoria_id:'',cliente_id:'',processo_id:'',natureza_honorario:'',reembolsavel:false,declarado:true,obs:''}, pre);
  const isEsc = S.escopo==='escritorio';
  const optContas = (sel) => contasE().filter(c=>c.ativo||c.id===sel).map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${esc(c.nome)}${c.tipo==='cartao'?' (cartão)':''}</option>`).join('');
  const optTodas = (sel) => [S.escopo, S.escopo==='pessoal'?'escritorio':'pessoal'].map(e=>`<optgroup label="${e==='pessoal'?'Pessoal':'Consultório'}">${S.contas.filter(c=>c.escopo===e&&(c.ativo||c.id===sel)).map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${esc(c.nome)}${c.tipo==='cartao'?' (cartão)':''}</option>`).join('')}</optgroup>`).join('');
  abrirModal(`<h3>${ed?'Editar':'Novo'} lançamento</h3>
  <div class="seg" style="margin-bottom:14px" id="lTipoSeg">${['despesa','receita','transferencia'].map(t=>`<button data-t="${t}" class="${l.tipo===t?'on':''}">${{despesa:'Despesa',receita:'Receita',transferencia:'Transferência'}[t]}</button>`).join('')}</div>
  <div class="fgrid">
    <label class="f s2"><span>Descrição</span><input id="lDesc" value="${esc(ed&&ed.total_parcelas>1?ed.descricao:l.descricao)}" placeholder="Ex.: Consulta, aluguel..."></label>
    <label class="f s2" id="wFav"><span id="lFavLbl">Favorecido</span><input id="lFav" list="dlFav" autocomplete="off" value="${esc(nomeFav(l.favorecido_id))}" placeholder="Digite o nome; se for novo, será cadastrado"><datalist id="dlFav">${favsE().map(f=>`<option value="${esc(f.nome)}">`).join('')}</datalist></label>
    <label class="f"><span>Valor (R$)</span><input id="lValor" type="number" step="0.01" min="0" value="${l.valor}">${ed&&ed.grupo_id&&!ed.recorrente&&ed.total_parcelas>1?`<select id="lModoEd" style="margin-top:6px"><option value="parcela">Valor de cada parcela</option><option value="total">Valor total, dividir entre as ${ed.total_parcelas} parcelas</option></select>`:''}</label>
    <label class="f"><span id="lDataLbl">Data</span><input id="lData" type="date" min="2000-01-01" max="2100-12-31" value="${l.data}"></label>
    <label class="f"><span id="lContaLbl">Conta</span><select id="lConta"><option value="">—</option>${optContas(l.conta_id)}</select><small id="lLimite" class="muted hidden" style="display:block;margin-top:3px;font-size:12px"></small></label>
    <label class="f" id="wDestino"><span>Conta de destino</span><select id="lDestino"><option value="">—</option>${optTodas(l.conta_destino_id)}</select></label>
    <label class="f" id="wCat"><span>Categoria</span><select id="lCat"></select></label>
    <label class="f" id="wForma"><span>Forma de pagamento</span><select id="lForma"><option value="">—</option>${FORMAS_PG.concat(l.forma_pagamento&&!FORMAS_PG.includes(l.forma_pagamento)?[l.forma_pagamento]:[]).map(f=>`<option ${l.forma_pagamento===f?'selected':''}>${f}</option>`).join('')}</select></label>
    <label class="f" id="wVenc"><span>Vencimento</span><input id="lVenc" type="date" min="2000-01-01" max="2100-12-31" value="${l.vencimento||''}"></label>
    <label class="chk s2" id="wPago"><input type="checkbox" id="lPago" ${l.pago?'checked':''}> <span id="lPagoLbl">Já foi pago</span></label>
    ${isEsc?`
    <label class="f" id="wCli"><span>Cliente</span><select id="lCli"><option value="">—</option>${S.clientes.map(c=>`<option value="${c.id}" ${c.id===l.cliente_id?'selected':''}>${esc(nomeCliExib(c))}</option>`).join('')}</select></label>
    <label class="f" id="wProc"><span>Processo</span><select id="lProc"></select></label>
    <label class="f" id="wNat"><span>Honorário</span><select id="lNat"><option value="">Não é honorário</option>${Object.entries(NAT).map(([k,v])=>`<option value="${k}" ${l.natureza_honorario===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <div class="s4 muted hidden" id="lSucHint" style="font-size:12.5px;margin:-4px 0 10px;color:#9a6700"></div>
    <label class="chk" id="wReemb" style="align-self:end"><input type="checkbox" id="lReemb" ${l.reembolsavel?'checked':''}> Custa reembolsável pelo cliente</label>
    <label class="f" id="wCtr"><span>Nº do contrato</span><input id="lCtr" value="${esc(l.numero_contrato||'')}" placeholder="Mesmo número do rodapé do contrato"></label>
    <label class="f" id="wDecl"><span>Declarado (tributável)?</span><select id="lDecl"><option value="nao" ${!l.declarado?'selected':''}>Não</option><option value="sim" ${l.declarado?'selected':''}>Sim</option></select></label>
    <label class="f" id="wNf"><span>Nota fiscal emitida?</span><select id="lNf"><option value="nao" ${!l.nf_emitida?'selected':''}>Não</option><option value="sim" ${l.nf_emitida?'selected':''}>Sim</option></select></label>
    <label class="f ${l.nf_emitida?'':'hidden'}" id="wNfNum"><span>Nº da nota fiscal</span><input id="lNfNum" value="${esc(l.nf_numero||'')}" placeholder="Ex.: 000123"></label>
    <div class="s2 hidden" id="wNfSis" style="margin:-4px 0 10px;padding:8px 12px;border-radius:7px;background:#f4f7fc;font-size:13px"></div>`:''}
    ${!ed?`<label class="f" id="wRep"><span>Repetição</span><select id="lRep"><option value="">Lançamento único</option><option value="parc">Parcelado</option><option value="fixo">Fixo mensal</option></select></label>
    <label class="f hidden" id="wN"><span id="lNLbl">Nº de parcelas</span><input id="lN" type="number" min="2" max="120" value="2"></label>
    <label class="chk s2 hidden" id="wSemFim"><input type="checkbox" id="lSemFim" checked> Sem prazo definido (repete todo mês até eu encerrar)</label>
    <label class="f s2 hidden" id="wModo"><span>O valor digitado acima é</span><select id="lModo"><option value="parcela">O valor de cada parcela</option><option value="total">O valor total (será dividido)</option></select></label>
    <div class="s2 muted hidden" id="lResumo" style="margin:-4px 0 10px;font-size:13px"></div>`:''}
    <label class="f s2 s4"><span>Observações</span><textarea id="lObs" rows="2">${esc(l.obs&&!l.obs.startsWith('fatura:')?l.obs:'')}</textarea></label>
  </div>
  ${ed&&ed.previsto&&!ed.pago?`<label class="chk"><input type="checkbox" id="lPrev" checked> Previsto: cobrança ainda não ocorreu no cartão (não ocupa o limite). Desmarque para confirmar.</label>`:''}
  ${ed&&!ed.recorrente&&ed.tipo!=='transferencia'?`<label class="chk"><input type="checkbox" id="lTornaFixo"> Tornar fixo mensal sem prazo a partir daqui (repete todo mês até eu encerrar)</label>`:''}
  ${ed&&!ed.recorrente&&ed.tipo!=='transferencia'?`<div class="fgrid" id="wNEd" style="margin-top:-4px"><label class="f"><span>Nº de parcelas</span><input id="lNEd" type="number" min="1" max="120" value="${ed.total_parcelas||1}"></label><div class="muted" style="align-self:end;font-size:12.5px;padding-bottom:12px">${ed.grupo_id?`Esta é a parcela ${ed.parcela}. Aumentar cria novas parcelas no fim; diminuir apaga as últimas em aberto.`:'Aumente para transformar este lançamento em parcelado (o valor acima é o de cada parcela).'}</div></div>`:''}
  ${ed&&ed.grupo_id?`<label class="chk"><input type="checkbox" id="lGrupo"> Aplicar descrição, valor, data, favorecido, categoria e conta ${ed.recorrente?'aos próximos meses (lançamento fixo sem prazo)':`às parcelas seguintes (${ed.parcela}/${ed.total_parcelas})`}</label>`:''}
  <div class="err" id="lErr2"></div>
  <div class="modal-actions">${ed?'<button class="btn danger" id="lDel">Excluir</button>':''}${ed&&ed.recorrente?`<button class="btn" onclick="encerrarRecorrencia('${ed.id}')" title="Para de repetir depois deste mês">⏹ Encerrar fixo</button>`:''}${ed?'<span style="margin-right:auto"></span>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="lOk">Salvar</button></div>`);

  let tipo=l.tipo; $('#modalBox').classList.add('largo');
  if($('#lTornaFixo')) $('#lTornaFixo').onchange=()=>{ $('#wNEd')?.classList.toggle('hidden',$('#lTornaFixo').checked); };
  const ajustar = () => {
    const tr=tipo==='transferencia'; $('#modalBox').dataset.tipo=tipo;
    $('#wDestino').classList.toggle('hidden',!tr); $('#wCat').classList.toggle('hidden',tr); $('#wVenc').classList.toggle('hidden',tr); $('#wPago').classList.toggle('hidden',tr);
    $('#lContaLbl').textContent = tr?'Conta de origem':'Conta';
    { const sel=$('#lConta').value||l.conta_id; $('#lConta').innerHTML='<option value="">—</option>'+(tr?optTodas(sel):optContas(sel)); }
    $('#lPagoLbl').textContent = tipo==='receita'?'Já foi recebido':'Já foi pago';
    $('#wFav').classList.toggle('hidden',tr); $('#lFavLbl').textContent = tipo==='receita'?'Recebido de':'Pago a';
    const cat=$('#lCat').value||l.categoria_id;
    $('#lCat').innerHTML='<option value="">Sem categoria</option>'+catsE(tipo==='transferencia'?null:tipo).map(c=>`<option value="${c.id}" ${c.id===cat?'selected':''}>${esc(c.nome)}</option>`).join('');
    if(isEsc){ $('#wNat').classList.toggle('hidden',tipo!=='receita'); if($('#lSucHint')) $('#lSucHint').classList.toggle('hidden', tipo!=='receita' || $('#lNat').value!=='sucumbencia'); $('#wReemb').classList.toggle('hidden',tipo!=='despesa'); $('#wDecl').classList.toggle('hidden',tipo!=='receita'); $('#wNf').classList.toggle('hidden',tipo!=='receita'); $('#wCtr').classList.toggle('hidden',tipo!=='receita'); $('#wNfNum').classList.toggle('hidden',tipo!=='receita'||$('#lNf').value!=='sim'); $('#wCli').classList.toggle('hidden',tr); $('#wProc').classList.toggle('hidden',tr); }
    const cartao = byId(S.contas,$('#lConta').value)?.tipo==='cartao';
    $('#wForma').classList.toggle('hidden', tr || cartao);
    { const cc=byId(S.contas,$('#lConta').value), h=$('#lLimite'); if(cartao && !tr){ const d=limiteDisp(cc); h.textContent = d!=null ? 'Limite disponível: '+brl(d)+' de '+brl(cc.limite) : 'Cartão sem limite cadastrado'; h.classList.remove('hidden'); } else h.classList.add('hidden'); }
    if(cartao && !tr){ $('#wVenc').classList.add('hidden'); $('#wPago').classList.add('hidden'); $('#lDataLbl').textContent='Data da compra'; } else $('#lDataLbl').textContent= tr?'Data':'Data (competência)';
  };
  const pintarProc = () => { if(!isEsc) return; const cli=$('#lCli').value; $('#lProc').innerHTML='<option value="">—</option>'+S.processos.filter(p=>p.cliente_id===cli).map(p=>`<option value="${p.id}" ${p.id===l.processo_id?'selected':''}>${esc(p.numero||p.descricao)}</option>`).join(''); };
  $('#lTipoSeg').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; tipo=b.dataset.t; document.querySelectorAll('#lTipoSeg button').forEach(x=>x.classList.toggle('on',x===b)); ajustar(); };
  $('#lConta').onchange=ajustar;
  if(isEsc){ $('#lCli').onchange=pintarProc; pintarProc();
    // sucumbência: quem paga é a parte contrária do processo; cliente e processo ficam como vínculo
    const sucFav=()=>{ const suc=tipo==='receita' && $('#lNat').value==='sucumbencia', h=$('#lSucHint');
      if(h) h.classList.toggle('hidden',!suc); if(!suc) return;
      const p=byId(S.processos,$('#lProc').value), f=$('#lFav');
      if(p?.parte_contraria && (!f.value.trim() || f.dataset.auto==='1')){ f.value=p.parte_contraria; f.dataset.auto='1'; }
      if(p && !$('#lDesc').value.trim()) $('#lDesc').value='Honorários de sucumbência · '+(p.numero||p.acao||'');
      if(h) h.textContent = p ? 'Sucumbência: quem paga é a parte contrária ('+(p.parte_contraria||'informe em "Recebido de"')+'). O cliente e o processo ficam só como vínculo.' : 'Sucumbência: escolha o processo; quem paga é a parte contrária, que vai em "Recebido de".'; };
    $('#lFav').addEventListener('input',()=>{ $('#lFav').dataset.auto='0'; });
    $('#lProc').addEventListener('change',sucFav);
    $('#lNat').onchange=()=>{ const k=$('#lNat').value; sucFav(); if(!k) return; const alvo=catsE('receita').find(c=>c.nome.toLowerCase().includes(k==='exito'?'êxito':k==='sucumbencia'?'sucumbência':k==='consulta'?'consulta':'contratu')); if(alvo) $('#lCat').value=alvo.id; };
    if(pre.reembolsavel){ setTimeout(()=>{ const a=catsE('despesa').find(c=>/custas/i.test(c.nome)); if(a) $('#lCat').value=a.id; }); }
    if(pre.natureza_honorario) setTimeout(()=>$('#lNat').onchange());
    // nota emitida pelo sistema: baixar o DANFSe ou cancelar
    if(isEsc && l.id && l.tipo==='receita' && ehDono()) nfseDoLanc(l.id).then(e=>{ const w=$('#wNfSis'); if(!e||!w) return;
      const canc=e.cancel_status==='cancelada';
      w.innerHTML=`NFS-e nº <b>${esc(e.numero||'')}</b> ${canc?'<span class="pill late">cancelada</span>':'emitida pelo sistema'}${e.ambiente==='restrita'?' <span class="pill neu">teste</span>':''}
        ${['solicitado','enviado'].includes(e.cancel_status)?' <span class="muted">· cancelamento em andamento</span>':''}${e.cancel_status==='erro'?` <span class="neg" title="${esc(e.cancel_erro||'')}">· cancelamento recusado</span>`:''}
        <span style="float:right"><button type="button" class="btn sm" onclick="baixarDanfse('${l.id}')">Baixar NF</button>${!canc?` <button type="button" class="btn sm danger" onclick="cancelarNfse('${l.id}')">Cancelar nota</button>`:''}</span>`;
      w.classList.remove('hidden'); });
    if(isEsc) $('#lNf').onchange=()=>{ $('#wNfNum').classList.toggle('hidden',$('#lNf').value!=='sim'); if($('#lNf').value==='sim') $('#lNfNum').focus(); };
  }
  if(!ed){
    const resumo=()=>{ const v=$('#lRep').value, n=Math.max(2,Number($('#lN').value)||2), val=Number($('#lValor').value)||0, el=$('#lResumo');
      el.classList.toggle('hidden',!v||!val);
      if(v==='parc'){ const modo=$('#lModo').value; el.textContent = modo==='total' ? `${n}x de ${brl(Math.floor(val/n*100)/100)} (total ${brl(val)})` : `${n}x de ${brl(val)} = total ${brl(val*n)}`; }
      else if(v==='fixo') el.textContent = semFim() ? `${brl(val)} por mês, sem data para terminar. Os próximos ${REC_HORIZ} meses ficam lançados e o sistema vai acrescentando; para parar, abra um lançamento e clique em "Encerrar".` : `${brl(val)} por mês, durante ${n} meses`; };
    const semFim=()=>$('#lRep').value==='fixo' && $('#lSemFim').checked;
    const visN=()=>$('#wN').classList.toggle('hidden',!$('#lRep').value||semFim());
    $('#lSemFim').onchange=()=>{ visN(); resumo(); };
    $('#lRep').onchange=()=>{ const v=$('#lRep').value; $('#wSemFim').classList.toggle('hidden',v!=='fixo'); visN(); $('#wModo').classList.toggle('hidden',v!=='parc'); $('#lNLbl').textContent= v==='fixo'?'Por quantos meses':'Nº de parcelas'; if(v==='fixo') $('#lN').value=12; visN(); resumo(); };
    ['lN','lValor'].forEach(i=>$('#'+i).addEventListener('input',resumo)); $('#lModo').onchange=resumo;
  }
  ajustar();

  $('#lOk').onclick = async () => {
    const desc=$('#lDesc').value.trim(), valor=Number($('#lValor').value), data=$('#lData').value;
    if(!desc||!(valor>0)||!data){ $('#lErr2').textContent='Preencha descrição, valor e data.'; return; }
    if(!dataValida(data)){ $('#lErr2').textContent='Data inválida ('+fdata(data)+'). Confira o ano.'; return; }
    const vDig=$('#lVenc').value; if(tipo!=='transferencia' && vDig && !dataValida(vDig)){ $('#lErr2').textContent='Vencimento inválido ('+fdata(vDig)+'). Confira o ano.'; return; }
    let favId=null; const favNome=tipo==='transferencia'?'':$('#lFav').value.trim();
    if(favNome){ const ex=favsE().find(f=>f.nome.toLowerCase()===favNome.toLowerCase()); if(ex) favId=ex.id; else { const d=await q(sb.from('favorecidos').insert({escopo:S.escopo,nome:favNome}).select()); S.favorecidos.push(d[0]); favId=d[0].id; } }
    const conta=$('#lConta').value||null, cartao=byId(S.contas,conta);
    const ehCartao = cartao?.tipo==='cartao' && tipo!=='transferencia';
    if(tipo==='transferencia' && (!conta || !$('#lDestino').value || conta===$('#lDestino').value)){ $('#lErr2').textContent='Escolha contas de origem e destino diferentes.'; return; }
    // compra no cartão fica em aberto até a fatura ser paga
    let pago = tipo==='transferencia' ? true : ehCartao ? (ed && ed.conta_id===conta ? !!ed.pago : false) : $('#lPago').checked;
    const venc = tipo==='transferencia' ? data : ehCartao ? vencFatura(cartao, mesFatura(cartao,data)) : ($('#lVenc').value || data);
    const base = {escopo:tipo==='transferencia'?(escConta(conta)||S.escopo):S.escopo,tipo,descricao:desc,valor,data,vencimento:venc,pago,data_pagamento:pago?(ed?.data_pagamento||(tipo==='transferencia'?data:hoje())):null,
      conta_id:conta,conta_destino_id:tipo==='transferencia'?$('#lDestino').value:null,categoria_id:tipo==='transferencia'?null:($('#lCat').value||null),
      cliente_id:isEsc&&tipo!=='transferencia'?($('#lCli').value||null):null, processo_id:isEsc&&tipo!=='transferencia'?($('#lProc').value||null):null,
      natureza_honorario:isEsc&&tipo==='receita'?($('#lNat').value||null):null, reembolsavel:isEsc&&tipo==='despesa'?$('#lReemb').checked:false,
      ...(isEsc?{declarado:tipo==='receita'&&$('#lDecl').value==='sim', numero_contrato:tipo==='receita'?($('#lCtr').value.trim()||null):null, nf_emitida:tipo==='receita'&&$('#lNf').value==='sim', nf_numero:tipo==='receita'&&$('#lNf').value==='sim'?($('#lNfNum').value.trim()||null):null}:{}),
      forma_pagamento: tipo==='transferencia' ? null : ehCartao ? 'Cartão de crédito' : ($('#lForma').value||null),
      favorecido_id:favId, obs:$('#lObs').value.trim()||null};
    const modoTot = !!ed && $('#lModoEd')?.value==='total';
    if(modoTot){ const pg=S.lanc.filter(x=>x.grupo_id===ed.grupo_id&&x.pago).reduce((s,x)=>s+Number(x.valor),0); if(valor<=pg){ $('#lErr2').textContent=`O total precisa ser maior que o já pago nesta série (${brl(pg)}).`; return; } }
    const nNovo = ed && $('#lNEd') ? Math.max(1,Math.min(120,Math.round(Number($('#lNEd').value)||1))) : null;
    const nAtual = ed ? (ed.total_parcelas||1) : null;
    if(ed && nNovo!=null && nNovo<nAtual){
      const g=S.lanc.filter(x=>x.grupo_id===ed.grupo_id);
      if(nNovo<ed.parcela){ $('#lErr2').textContent=`Não dá para ficar com menos de ${ed.parcela} parcelas editando a parcela ${ed.parcela}. Abra uma parcela anterior ou exclua esta.`; return; }
      const pagas=g.filter(x=>x.parcela>nNovo && x.pago);
      if(pagas.length){ $('#lErr2').textContent=`As parcelas ${pagas.map(x=>x.parcela).join(', ')} já foram pagas e não podem ser removidas.`; return; }
    }
    if(ed){
      if(ed.obs&&ed.obs.startsWith('fatura:')) base.obs=ed.obs;
      if($('#lPrev')) base.previsto=$('#lPrev').checked;
      const dataAnt=ed.data, vencAnt=ed.vencimento;
      if(modoTot && ed.pago) base.valor=Number(ed.valor);
      await q(sb.from('lancamentos').update(base).eq('id',ed.id)); Object.assign(ed,base);
      await sincReembolso(ed);
      if(ed.grupo_id && $('#lGrupo')?.checked){
        const seguintes=S.lanc.filter(x=>x.grupo_id===ed.grupo_id && x.parcela>ed.parcela);
        const upd={descricao:desc,...(modoTot?{}:{valor}),categoria_id:base.categoria_id,favorecido_id:favId,conta_id:conta,cliente_id:base.cliente_id,processo_id:base.processo_id,natureza_honorario:base.natureza_honorario,forma_pagamento:base.forma_pagamento,...('numero_contrato' in base?{numero_contrato:base.numero_contrato}:{})};
        if(seguintes.length){ await q(sb.from('lancamentos').update(upd).in('id',seguintes.map(x=>x.id))); seguintes.forEach(x=>Object.assign(x,upd)); }
        // data (competência/compra) ou vencimento alterados: as parcelas seguintes acompanham, mês a mês
        if(seguintes.length && (data!==dataAnt || venc!==vencAnt)){
          await Promise.all(seguintes.map(async x=>{ const k=(x.parcela||0)-(ed.parcela||0), d=addMeses(data,k);
            const u={data:d, vencimento: ehCartao ? vencFatura(cartao, mesFatura(cartao,d)) : addMeses(venc,k)};
            await q(sb.from('lancamentos').update(u).eq('id',x.id)); Object.assign(x,u); await sincReembolso(x); }));
        }
      }
      if($('#lTornaFixo')?.checked) await tornarFixo(ed);
      else if(nNovo!=null && nNovo!==nAtual) await mudarParcelas(ed, nNovo);
      // valor total informado: divide entre as parcelas em aberto (as já pagas ficam como estão), centavos na 1ª
      if(modoTot && !$('#lTornaFixo')?.checked && ed.grupo_id){
        const G=S.lanc.filter(x=>x.grupo_id===ed.grupo_id).sort((a,b)=>(a.parcela||0)-(b.parcela||0));
        const abertas=G.filter(x=>!x.pago), jaPago=G.filter(x=>x.pago).reduce((s,x)=>s+Number(x.valor),0);
        const resto=Math.round((valor-jaPago)*100)/100;
        if(abertas.length && resto>0){
          const vp=Math.floor(resto/abertas.length*100)/100, v1=Math.round((resto-vp*(abertas.length-1))*100)/100;
          await Promise.all(abertas.map(async (x,i)=>{ const u={valor:i===0?v1:vp}; await q(sb.from('lancamentos').update(u).eq('id',x.id)); Object.assign(x,u); await sincReembolso(x); }));
        }
      }
    } else {
      const rep=$('#lRep').value, semFim=rep==='fixo'&&$('#lSemFim').checked;
      const n=semFim ? 120 : rep?Math.max(2,Math.min(120,Number($('#lN').value)||2)):1;
      const grupo = n>1?uuid():null; const rows=[];
      // parcelado: divide o valor, ajustando centavos na 1ª parcela
      const dividir = rep==='parc' && $('#lModo').value==='total';
      const vParc = dividir ? Math.floor(valor/n*100)/100 : valor;
      for(let i=0;i<n;i++){
        const d=addMeses(data,i);
        const v = dividir && i===0 ? Math.round((valor - vParc*(n-1))*100)/100 : vParc;
        if(semFim && i>0 && d>addMeses(hoje(),REC_HORIZ)) break;
        const r={...base, valor:v, data:d, grupo_id:grupo, parcela:n>1?i+1:null, total_parcelas:n>1&&!semFim?n:null};
        if(semFim) r.recorrente=true;
        if(ehCartao){ r.vencimento=vencFatura(cartao,mesFatura(cartao,d)); r.pago=false; r.data_pagamento=null; }
        else if(tipo!=='transferencia'){ r.vencimento=addMeses(venc,i); if(i>0){ r.pago=false; r.data_pagamento=null; } }
        r.previsto = !!(ehCartao && rep==='fixo' && d>hoje());
        rows.push(r);
      }
      const ins=await q(sb.from('lancamentos').insert(rows).select()); S.lanc=ins.concat(S.lanc);
      for(const d of ins) await sincReembolso(d);
    }
    fecharModal(); toast(base.reembolsavel&&tipo==='despesa'&&isEsc?'Lançamento salvo. Reembolso lançado como receita a receber do cliente.':'Lançamento salvo.'); render();
  };
  if(ed) $('#lDel').onclick = () => {
    if(ed.grupo_id){
      abrirModal(`<h3>Excluir lançamento</h3><p>Este lançamento faz parte de ${ed.recorrente?'um lançamento fixo mensal sem prazo. Para parar de repetir, prefira "Encerrar fixo"':`uma série (${ed.parcela}/${ed.total_parcelas})`}.</p>
      <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn danger" id="d1">Só este</button><button class="btn danger" id="d2">Este e os seguintes</button></div>`);
      $('#d1').onclick=()=>excluir([ed.id]);
      $('#d2').onclick=async()=>{ if(ed.recorrente){ await q(sb.from('lancamentos').update({recorrente:false}).eq('grupo_id',ed.grupo_id)); S.lanc.filter(x=>x.grupo_id===ed.grupo_id).forEach(x=>x.recorrente=false); } excluir(S.lanc.filter(x=>x.grupo_id===ed.grupo_id&&x.parcela>=ed.parcela).map(x=>x.id)); };
    } else confirmar('Excluir este lançamento?',()=>excluir([ed.id]));
  };
};
/* altera a quantidade de parcelas de um lançamento (ou transforma um avulso em parcelado) */
/* transforma um lançamento avulso ou parcelado em fixo mensal sem prazo, a partir dele */
async function tornarFixo(ed){
  if(!ed.grupo_id){ const g=uuid(); await q(sb.from('lancamentos').update({grupo_id:g,parcela:1}).eq('id',ed.id)); Object.assign(ed,{grupo_id:g,parcela:1}); }
  const G=S.lanc.filter(x=>x.grupo_id===ed.grupo_id);
  // parcelas seguintes em aberto saem; o fixo recria os meses seguintes com os dados deste lançamento
  const del=G.filter(x=>x.parcela>ed.parcela && !x.pago).map(x=>x.id), dep=S.lanc.filter(x=>x.reembolso_de && del.includes(x.reembolso_de) && !x.pago).map(x=>x.id), todos=del.concat(dep);
  if(todos.length){ await q(sb.from('lancamentos').delete().in('id',todos)); S.lanc=S.lanc.filter(x=>!todos.includes(x.id)); }
  await q(sb.from('lancamentos').update({recorrente:true,total_parcelas:null}).eq('grupo_id',ed.grupo_id));
  S.lanc.filter(x=>x.grupo_id===ed.grupo_id).forEach(x=>{ x.recorrente=true; x.total_parcelas=null; });
  // pagas depois deste (se houver) ficam; o fixo continua a partir da última
  await estenderRecorrentes();
  toast('Agora é fixo mensal, até você encerrar.');
}
async function mudarParcelas(ed, n){
  if(!ed.grupo_id){ const g=uuid(); await q(sb.from('lancamentos').update({grupo_id:g,parcela:1,total_parcelas:1}).eq('id',ed.id)); Object.assign(ed,{grupo_id:g,parcela:1,total_parcelas:1}); }
  let G=S.lanc.filter(x=>x.grupo_id===ed.grupo_id).sort((a,b)=>(a.parcela||0)-(b.parcela||0));
  const pri=G[0], ult=G[G.length-1], atual=ult.parcela||G.length;
  if(n<atual){
    const del=G.filter(x=>x.parcela>n && !x.pago).map(x=>x.id), dep=S.lanc.filter(x=>x.reembolso_de && del.includes(x.reembolso_de) && !x.pago).map(x=>x.id), todos=del.concat(dep);
    if(todos.length) await q(sb.from('lancamentos').delete().in('id',todos)); S.lanc=S.lanc.filter(x=>!todos.includes(x.id));
  } else if(n>atual){
    const c=byId(S.contas,ult.conta_id), cart=c?.tipo==='cartao', rows=[];
    for(let k=atual+1;k<=n;k++){ const off=k-(pri.parcela||1), d=addMeses(pri.data,off);
      const r={data:d,parcela:k,pago:false,data_pagamento:null,vencimento: cart ? vencFatura(c,mesFatura(c,d)) : addMeses(pri.vencimento||pri.data,off)};
      ['escopo','tipo','descricao','valor','conta_id','conta_destino_id','categoria_id','cliente_id','processo_id','natureza_honorario','reembolsavel','favorecido_id','grupo_id','contrato_id'].forEach(x=>{ if(x in ult) r[x]=ult[x]; });
      rows.push(r); }
    const ins=await q(sb.from('lancamentos').insert(rows).select()); S.lanc=ins.concat(S.lanc); for(const d of ins) await sincReembolso(d);
  }
  const tot=n>1?n:null;
  await q(sb.from('lancamentos').update({total_parcelas:tot}).eq('grupo_id',ed.grupo_id)); S.lanc.filter(x=>x.grupo_id===ed.grupo_id).forEach(x=>x.total_parcelas=tot);
  if(n===1){ await q(sb.from('lancamentos').update({grupo_id:null,parcela:null}).eq('id',ed.id)); Object.assign(ed,{grupo_id:null,parcela:null}); }
}
/* custa reembolsável -> receita "a receber" do cliente, vinculada pela coluna reembolso_de */
async function sincReembolso(d){
  if(!d || d.tipo!=='despesa') return;
  const ex=S.lanc.find(x=>x.reembolso_de===d.id);
  const quer = d.reembolsavel && d.escopo==='escritorio';
  if(!quer){ if(ex && !ex.pago){ await q(sb.from('lancamentos').delete().eq('id',ex.id)); S.lanc=S.lanc.filter(x=>x.id!==ex.id); } return; }
  if(d.reembolsado) return;
  const catR=S.categorias.find(c=>c.escopo==='escritorio'&&c.tipo==='receita'&&/reembolso/i.test(c.nome));
  const venc=d.vencimento||d.data;
  const row={escopo:'escritorio',tipo:'receita',descricao:'Reembolso de custas · '+d.descricao,valor:Number(d.valor),data:d.data,vencimento:venc,categoria_id:catR?.id||null,cliente_id:d.cliente_id||null,processo_id:d.processo_id||null,favorecido_id:null,reembolso_de:d.id};
  if(ex){ if(ex.pago) return; const {reembolso_de,...u}=row; await q(sb.from('lancamentos').update(u).eq('id',ex.id)); Object.assign(ex,u); }
  else { const ins=await q(sb.from('lancamentos').insert({...row,pago:false}).select()); S.lanc=ins.concat(S.lanc); }
}
async function excluir(ids){
  // receitas de reembolso ainda em aberto das custas excluídas saem junto
  const dep=S.lanc.filter(x=>x.reembolso_de && ids.includes(x.reembolso_de) && !x.pago).map(x=>x.id); ids=ids.concat(dep); await q(sb.from('lancamentos').delete().in('id',ids)); S.lanc=S.lanc.filter(l=>!ids.includes(l.id)); fecharModal(); toast('Excluído.'); render(); }

window.baixar = id => {
  const l=byId(S.lanc,id);
  const contas=contasE().filter(c=>c.ativo && c.tipo!=='cartao');
  const prev=Number(l.valor), rec=l.tipo==='receita';
  // receita declarada ainda sem NF: na baixa pergunta se a nota foi emitida
  const perguntaNf = rec && l.escopo==='escritorio' && !!l.declarado && !l.nf_emitida;
  // demais parcelas em aberto do mesmo contrato ou da mesma série (para antecipação do cartão)
  const serie=S.lanc.filter(x=>!x.pago && x.tipo===l.tipo && ((l.contrato_id && x.contrato_id===l.contrato_id) || (l.grupo_id && x.grupo_id===l.grupo_id)) && (!l.forma_pagamento || !x.forma_pagamento || x.forma_pagamento===l.forma_pagamento)).sort((a,b)=>(a.vencimento||a.data).localeCompare(b.vencimento||b.data));
  // valor bruto da parcela (se uma baixa anterior alterou o valor sem quitar, volta ao original)
  const bruto=x=>Number(x.antecipacao && !x.pago && x.valor_original!=null ? x.valor_original : x.valor);
  if(!serie.length) serie.push(l);
  // receita no cartão: o valor líquido que cai na conta é menor; a diferença vira despesa de taxa e a receita fica com o preço cheio
  const cartao=rec && /cart/i.test(l.forma_pagamento||'');
  const temSerie=rec && (serie.length>1 || l.antecipacao), totSerie=Math.round(serie.reduce((a,x)=>a+bruto(x),0)*100)/100;
  abrirModal(`<h3>${rec?'Registrar recebimento':'Registrar pagamento'}</h3>
  ${temSerie?`<div class="card" style="margin:0 0 12px;padding:10px 14px;background:#f4f7fc"><label class="chk" style="margin:0"><input type="checkbox" id="bxAnt" ${l.antecipacao?'checked':''}> <b>Cartão com antecipação: ${serie.length>1?`baixar todas as ${serie.length} parcelas em aberto`:'receber pelo valor líquido'}</b> (${brl(totSerie)})</label>
    <div class="muted" style="font-size:12.5px;margin-top:4px">Informe o valor líquido que caiu na conta. A diferença é lançada como despesa de taxa do cartão.</div></div>`:''}<p><b>${esc(l.descricao)}</b>${l.total_parcelas>1?` (${l.parcela}/${l.total_parcelas})`:''} · vencimento ${fdata(l.vencimento||l.data)}</p>
  <div class="fgrid"><label class="f"><span>Valor previsto</span><input value="${brl(prev)}" disabled style="background:#f4f5f7"></label>
  <label class="f"><span>Valor ${rec?'recebido':'pago'}</span><input id="bxV" type="number" step="0.01" value="${prev.toFixed(2)}"></label>
  <div class="s2" id="bxDif" style="margin:-4px 0 10px;font-size:13px"></div>
  <div class="s2 hidden" id="bxParcialW" style="margin-bottom:10px"><label class="chk" style="margin-bottom:4px"><input type="radio" name="bxModo" value="desconto" checked> Quitado com desconto (nada fica em aberto)</label><label class="chk"><input type="radio" name="bxModo" value="parcial"> Pagamento parcial (o restante continua em aberto)</label></div>
  <label class="f"><span>Data</span><input id="bxD" type="date" value="${hoje()}"></label>
  <label class="f"><span>Conta</span><select id="bxC">${contas.map(c=>`<option value="${c.id}" ${c.id===l.conta_id?'selected':''}>${esc(c.nome)}</option>`).join('')}</select></label></div>
  ${perguntaNf?`<div class="card" style="margin:4px 0 12px;padding:10px 14px;background:#fff8ec"><b>Receita declarada: a nota fiscal foi emitida?</b>
    <div class="row" style="gap:16px;margin-top:6px"><label class="chk" style="margin:0"><input type="radio" name="bxNf" value="sim"> Sim</label><label class="chk" style="margin:0"><input type="radio" name="bxNf" value="nao"> Não, vou emitir depois</label>${ehDono()?'<label class="chk" style="margin:0"><input type="radio" name="bxNf" value="sistema"> Emitir agora pelo sistema</label>':''}</div>
    <label class="f hidden" id="bxNfNumW" style="margin:8px 0 0"><span>Nº da nota fiscal</span><input id="bxNfNum" placeholder="Ex.: 000123"></label>
    <div class="muted hidden" id="bxNfPend" style="font-size:12.5px;margin-top:6px">A receita fica com a tarja "NF pendente" até você informar a nota (editando o lançamento).</div></div>`:(rec&&l.declarado&&l.nf_emitida?`<p class="muted" style="font-size:12.5px">Nota fiscal já emitida${l.nf_numero?': nº '+esc(l.nf_numero):''}.</p>`:'')}
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="bxOk">Confirmar</button></div>`);
  const ant=()=>!!$('#bxAnt')?.checked;
  const contaC6=contas.find(x=>/\bc6\b/i.test(x.nome));
  const modoAnt=()=>{ const on=ant(); if(on && contaC6) $('#bxC').value=contaC6.id; $('#bxV').value=(on?totSerie:prev).toFixed(2); $('#bxV').closest('label').querySelector('span').textContent=on?'Valor líquido recebido (todas)':'Valor '+(rec?'recebido':'pago'); $('#bxV').closest('.fgrid').querySelector('input[disabled]').value=brl(on?totSerie:prev); dif(); };
  const dif=()=>{ if(ant()){ const v=Number($('#bxV').value)||0, t=Math.round((totSerie-v)*100)/100, el=$('#bxDif'); $('#bxParcialW').classList.add('hidden');
      el.innerHTML = t>0.004 ? `<span class="pill late">Taxa do cartão: ${brl(t)}</span> <span class="muted">(${(t/totSerie*100).toFixed(2).replace('.',',')}% do total)</span>` : '<span class="muted">Sem taxa.</span>'; return; }
    const v=Number($('#bxV').value)||0, d=Math.round((v-prev)*100)/100, el=$('#bxDif');
    if(cartao && d<0){ $('#bxParcialW').classList.add('hidden'); el.innerHTML=`<span class="pill late">Taxa do cartão: ${brl(-d)}</span> <span class="muted">(${(-d/prev*100).toFixed(2).replace('.',',')}% · a receita fica com o valor cheio e a taxa vira despesa)</span>`; return; }
    $('#bxParcialW').classList.toggle('hidden', !(d<0));
    if(Math.abs(d)<0.005){ el.innerHTML='<span class="muted">Mesmo valor previsto.</span>'; return; }
    el.innerHTML = d>0 ? `<span class="pill late">Acréscimo de ${brl(d)}</span> <span class="muted">(${(d/prev*100).toFixed(2).replace('.',',')}% sobre o previsto: juros, multa ou correção)</span>`
                       : `<span class="pill ok">${brl(-d)} a menos</span> <span class="muted">(${(-d/prev*100).toFixed(2).replace('.',',')}% do previsto)</span>`; };
  document.querySelectorAll('input[name=bxNf]').forEach(r=>r.onchange=()=>{ const s=r.value==='sim'; $('#bxNfNumW').classList.toggle('hidden',!s); $('#bxNfPend').classList.toggle('hidden',r.value!=='nao'); if(s) $('#bxNfNum').focus(); });
  // resposta da NF: {nf_emitida, nf_numero} ou null se ainda não respondeu
  const nfResp = () => { if(!perguntaNf) return {}; const r=document.querySelector('input[name=bxNf]:checked'); if(!r) return null;
    if(r.value==='sim'){ const n=$('#bxNfNum').value.trim(); return n?{nf_emitida:true,nf_numero:n}:null; } return {nf_emitida:false,nf_numero:null}; };
  $('#bxV').addEventListener('input',dif); if($('#bxAnt')){ $('#bxAnt').onchange=modoAnt; modoAnt(); } else dif();
  $('#bxOk').onclick = async () => {
    const v=Number($('#bxV').value), d=$('#bxD').value, c=$('#bxC').value||l.conta_id;
    if(!(v>0)){ toast('Valor inválido.'); return; }
    if(!dataValida(d)){ toast('Data inválida.'); return; }
    const nfSistema=document.querySelector('input[name=bxNf]:checked')?.value==='sistema';
    const nf=nfResp(); if(nf===null){ toast(document.querySelector('input[name=bxNf]:checked')?'Informe o número da nota fiscal.':'Responda se a nota fiscal foi emitida.'); return; }
    if(ant()){
      if(v>totSerie+0.004){ toast('O líquido não pode ser maior que o total das parcelas.'); return; }
      const antec=!!(l.antecipacao||serie.length>1), ids=serie.map(x=>x.id), updA={pago:true,data_pagamento:d,conta_id:c,antecipacao:antec};
      for(const x of serie){ const u={...updA, valor:bruto(x), valor_original:null, ...(x.declarado?nf:{})}; await q(sb.from('lancamentos').update(u).eq('id',x.id)); Object.assign(x,u); }
      const taxa=Math.round((totSerie-v)*100)/100;
      if(taxa>0.004){
        const cat=S.categorias.find(x=>x.escopo===l.escopo && x.tipo==='despesa' && /tarifa|taxa/i.test(x.nome));
        const ref=l.obs&&/^Contrato nº/.test(l.obs)?l.obs.replace(/ \(contrato excluído\)$/,''):l.descricao;
        const nomeC=byId(S.contas,c)?.nome||'';
        const desp={escopo:l.escopo,tipo:'despesa',descricao:'Taxa bancária'+(nomeC?' '+nomeC:'')+(antec?' · antecipação do cartão · ':' · taxa do cartão · ')+ref,valor:taxa,data:d,vencimento:d,pago:true,data_pagamento:d,conta_id:c,categoria_id:cat?.id||null,cliente_id:l.cliente_id||null,processo_id:l.processo_id||null,contrato_id:l.contrato_id||null};
        const ins=await q(sb.from('lancamentos').insert(desp).select()); S.lanc=ins.concat(S.lanc);
      }
      fecharModal(); toast(`${ids.length>1?ids.length+' parcelas baixadas':'Baixa registrada'}${taxa>0.004?' · taxa de '+brl(taxa)+' lançada':''}.`); render();
      if(nfSistema) setTimeout(()=>emitirNfse(id),300);
      return;
    }
    if(cartao && v<prev-0.004){
      const taxa=Math.round((prev-v)*100)/100;
      const upd={pago:true,data_pagamento:d,conta_id:c,...nf};
      await q(sb.from('lancamentos').update(upd).eq('id',id)); Object.assign(l,upd);
      const cat=S.categorias.find(x=>x.escopo===l.escopo && x.tipo==='despesa' && /tarifa|taxa/i.test(x.nome));
      const nomeC=byId(S.contas,c)?.nome||'';
      const desp={escopo:l.escopo,tipo:'despesa',descricao:'Taxa bancária'+(nomeC?' '+nomeC:'')+' · taxa do cartão · '+l.descricao,valor:taxa,data:d,vencimento:d,pago:true,data_pagamento:d,conta_id:c,categoria_id:cat?.id||null,cliente_id:l.cliente_id||null,processo_id:l.processo_id||null,contrato_id:l.contrato_id||null};
      const ins=await q(sb.from('lancamentos').insert(desp).select()); S.lanc=ins.concat(S.lanc);
      fecharModal(); toast('Baixa registrada · taxa do cartão de '+brl(taxa)+' lançada.'); render();
      if(nfSistema) setTimeout(()=>emitirNfse(id),300);
      return;
    }
    const parcial = v<prev && document.querySelector('input[name=bxModo]:checked')?.value==='parcial';
    const resto=Math.round((prev-v)*100)/100;
    const upd={pago:true,data_pagamento:d,conta_id:c,valor:v,valor_original: (Math.abs(v-prev)>=0.005 && !parcial) ? (l.valor_original??prev) : (l.valor_original??null),...nf};
    if(parcial) upd.valor_original=null;
    await q(sb.from('lancamentos').update(upd).eq('id',id)); Object.assign(l,upd);
    if(l.reembolso_de && !parcial){ const dsp=byId(S.lanc,l.reembolso_de); await q(sb.from('lancamentos').update({reembolsado:true}).eq('id',l.reembolso_de)); if(dsp) dsp.reembolsado=true; }
    if(parcial && resto>0.004){ const {id:_,created_at,user_id,...rest}=l; const novo={...rest,valor:resto,valor_original:null,pago:false,data_pagamento:null,descricao:l.descricao.replace(/ \(saldo\)$/,'')+' (saldo)'}; const ins=await q(sb.from('lancamentos').insert(novo).select()); S.lanc=ins.concat(S.lanc); }
    fecharModal(); toast('Baixa registrada.'); render();
    if(nfSistema) setTimeout(()=>emitirNfse(id),300);
  };
};

/* ---------- NFS-e: emissão pelo sistema (o robô do GitHub emite com o certificado A1) ---------- */
// última emissão bem-sucedida do lançamento (com o XML da nota)
async function nfseDoLanc(lid){ const {data}=await sb.from('nfse_emissoes').select('*').eq('lancamento_id',lid).eq('status','emitida').order('created_at',{ascending:false}).limit(1); return (data&&data[0])||null; }
async function chamaNfse(corpo){ const { data:{session} } = await sb.auth.getSession();
  const resp=await fetch(SUPABASE_URL+'/functions/v1/nfse',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_ANON_KEY,'x-user-token':session.access_token},body:JSON.stringify(corpo)});
  const r=await resp.json().catch(()=>({})); if(!resp.ok) throw new Error(r.erro||('erro '+resp.status)); return r; }

// DANFSe (NT 008/2026): gerado pelo próprio sistema a partir do XML da nota; abre para imprimir ou salvar em PDF
window.baixarDanfse = async lid => {
  const e=await nfseDoLanc(lid);
  if(!e||!e.nfse_xml){ toast('Esta nota não foi emitida pelo sistema. Consulte em nfse.gov.br/consultapublica.'); return; }
  const w=window.open('','_blank'); if(!w){ toast('Permita a abertura de janelas para ver a nota.'); return; }
  w.document.write(htmlDanfse(e.nfse_xml, e.cancel_status==='cancelada')); w.document.close();
};
function htmlDanfse(xmlTxt, cancelada){
  const x=new DOMParser().parseFromString(xmlTxt,'application/xml');
  const g=(...p)=>{ let n=x.documentElement; for(const t of p){ n=n&&[...n.children].find(c=>c.localName===t); } return n?n.textContent.trim():''; };
  const inf=['infNFSe'], dps=[...inf,'DPS','infDPS'];
  const h=v=>esc(v||'-'), dt=v=>v?v.slice(0,10).split('-').reverse().join('/'):'-', dh=v=>v?dt(v)+' '+v.slice(11,19):'-';
  const fdoc=v=>{ const d=(v||'').replace(/\D/g,''); return d.length===14?d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,'$1.$2.$3/$4-$5'):d.length===11?d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4'):(v||'-'); };
  const fone=v=>{ const d=(v||'').replace(/\D/g,''); return d.length===11?`(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`:d.length===10?`(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`:(v||'-'); };
  const cep=v=>{ const d=(v||'').replace(/\D/g,''); return d.length===8?d.slice(0,2)+'.'+d.slice(2,5)+'-'+d.slice(5):(v||'-'); };
  const ibge=v=>v&&v.length===7?v.slice(0,2)+'.'+v.slice(2):(v||'-');
  const rs=v=>v!==''&&v!=null&&!isNaN(Number(v))?'R$ '+Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'-';
  const chave=(x.documentElement.querySelector('infNFSe')?.getAttribute('Id')||'').replace(/^NFS/,'');
  const tpAmb=g(...dps,'tpAmb'), uf=g(...inf,'emit','enderNac','UF');
  const ctn=g(...dps,'serv','cServ','cTribNac'), ctnF=ctn.length===6?ctn.slice(0,2)+'.'+ctn.slice(2,4)+'.'+ctn.slice(4):ctn;
  const end=[g(...inf,'emit','enderNac','xLgr'),g(...inf,'emit','enderNac','nro'),g(...inf,'emit','enderNac','xBairro')].filter(Boolean).join(', ');
  const opSN={'1':'Não Optante','2':'Optante - Microempreendedor Individual (MEI)','3':'Optante - Microempresa ou Empresa de Pequeno Porte (ME/EPP)'}[g(...dps,'prest','regTrib','opSimpNac')]||'-';
  const regSN={'1':'Regime de apuração dos tributos federais e municipal pelo Simples Nacional','2':'Regime de apuração dos tributos federais pelo SN e o ISSQN pela NFS-e conforme respectiva legislação municipal do tributo','3':'Regime de apuração dos tributos federais e municipal pela NFS-e conforme respectivas legislações federal e municipal de cada tributo'}[g(...dps,'prest','regTrib','regApTribSN')]||'-';
  const tomaDoc=g(...dps,'toma','CPF')||g(...dps,'toma','CNPJ')||g(...dps,'toma','NIF');
  const vServ=g(...dps,'valores','vServPrest','vServ'), vLiq=g(...inf,'valores','vLiq')||vServ, pSN=g(...dps,'valores','trib','totTrib','pTotTribSN');
  const campo=(r,v,cls='')=>`<div class="c ${cls}"><div class="r">${r}</div><div class="v">${v}</div></div>`;
  const bloco=(t,html)=>`<div class="b"><div class="t">${t}</div><div class="g">${html}</div></div>`;
  const qrUrl='https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave='+chave;
  const info=['Totais aproximados dos Tributos cfe. Lei n° 12.741/2012: '+(pSN?`Simples Nacional ${pSN.replace('.',',')}% (${rs(Number(vServ)*Number(pSN)/100)})`:'Federais: -; Estaduais: -; Municipais: -')].join(' | ');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>NFS-e ${h(g(...inf,'nNFSe'))} - ${h(g(...dps,'toma','xNome'))}</title>
<style>@page{size:A4 portrait;margin:2mm}*{box-sizing:border-box}body{margin:0;font-family:"Microsoft Sans Serif",Arial,sans-serif;font-size:7pt;color:#000}
.pg{border:1pt solid #000;position:relative}.cab{display:flex;align-items:center;gap:10px;padding:6px 8px;background:#f2f2f2;border-bottom:.5pt solid #000}
.cab .m{flex:1;text-align:center;font-family:Arial;font-weight:bold;font-size:9pt}.cab .a{text-align:right;font-size:6pt}.cab .a b{font-size:8pt}
.semval{color:#e00;font-family:Arial;font-weight:bold;font-size:9pt}.b{border-bottom:.5pt solid #000}.t{font-family:Arial;font-weight:bold;font-size:7pt;text-transform:uppercase;background:#f2f2f2;padding:2px 6px;border-bottom:.5pt solid #000}
.g{display:grid;grid-template-columns:repeat(4,1fr)}.c{padding:2px 6px;min-height:24px;border-right:.5pt solid #ddd}.c.w2{grid-column:span 2}.c.w3{grid-column:span 3}.c.w4{grid-column:span 4}.c.cinza{background:#f2f2f2}
.r{font-family:Arial;font-weight:bold;font-size:6pt}.v{font-size:7pt;white-space:pre-wrap;word-break:break-word}.top{display:grid;grid-template-columns:1fr 1fr 1fr 1fr 110px}
.top .r{font-size:7pt;text-transform:uppercase}.qr{grid-row:span 3;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px;font-size:6pt;text-align:center;border-left:.5pt solid #000}
.qr #q svg{width:1.8cm;height:1.8cm}.chave{font-size:8pt;letter-spacing:.5px}.nid{padding:4px 6px;font-family:Arial;font-weight:bold;font-size:7pt;text-transform:uppercase;border-bottom:.5pt solid #000}
.canc{position:absolute;top:40%;left:0;right:0;text-align:center;font:bold 64pt Arial;color:rgba(220,0,0,.18);transform:rotate(-20deg);pointer-events:none}
@media screen{body{background:#eee;padding:12px}.pg{background:#fff;max-width:206mm;margin:auto}.bar{max-width:206mm;margin:0 auto 8px;text-align:right}.bar button{font:14px Arial;padding:6px 14px}}@media print{.bar{display:none}}</style></head><body>
<div class="bar"><button onclick="print()">Imprimir / salvar em PDF</button></div>
<div class="pg">${cancelada?'<div class="canc">CANCELADA</div>':''}
<div class="cab"><div style="font:bold 16pt Arial;color:#2e7d32">NFS<span style="color:#1f3f8b">e</span></div><div class="m">DANFSe v2.0<br>Documento Auxiliar da NFS-e${tpAmb==='2'?'<div class="semval">NFS-e SEM VALIDADE JURÍDICA</div>':''}</div>
<div class="a"><b>Município: ${h(g(...inf,'xLocEmi'))} - ${h(uf)}</b><br>Ambiente Gerador: ${h(g(...inf,'ambGer'))}<br>Tipo de Ambiente: ${h(tpAmb)}</div></div>
<div class="b top">${campo('Chave de Acesso da NFS-e',`<span class="chave">${h(chave)}</span>`,'w2')}${campo('Número da NFS-e',h(g(...inf,'nNFSe')))}${campo('Competência da NFS-e',dt(g(...dps,'dCompet')))}
<div class="qr"><div id="q"></div>A autenticidade desta NFS-e pode ser verificada pela leitura deste código QR ou pela consulta da chave de acesso no portal nacional da NFS-e</div>
${campo('Data e Hora da Emissão da NFS-e',dh(g(...inf,'dhProc')))}${campo('Número da DPS',h(g(...dps,'nDPS')))}${campo('Série da DPS',h(g(...dps,'serie')))}${campo('Data e Hora da Emissão da DPS',dh(g(...dps,'dhEmi')))}
${campo('Emitente da NFS-e',g(...dps,'tpEmit')==='1'?'Prestador':g(...dps,'tpEmit')==='2'?'Tomador':'Intermediário','cinza')}${campo('Situação da NFS-e',cancelada?'NFS-e Cancelada':'NFS-e Gerada')}${campo('Finalidade',{'0':'NFS-e regular','1':'NFS-e de crédito','2':'NFS-e de débito'}[g(...dps,'finNFSe')]||'-','w2')}</div>
${bloco('Prestador / Fornecedor',campo('CNPJ / CPF / NIF',fdoc(g(...inf,'emit','CNPJ')||g(...inf,'emit','CPF')))+campo('Indicador Municipal (Inscrição)',h(g(...inf,'emit','IM')))+campo('Telefone',fone(g(...inf,'emit','fone')),'w2')
  +campo('Nome / Nome Empresarial',h(g(...inf,'emit','xNome')),'w2')+campo('Município / Sigla UF',h(g(...inf,'xLocEmi'))+' / '+h(uf))+campo('Código IBGE / CEP',ibge(g(...inf,'emit','enderNac','cMun'))+' / '+cep(g(...inf,'emit','enderNac','CEP')))
  +campo('Endereço',h(end),'w2')+campo('E-mail',h((g(...inf,'emit','email')||'').toLowerCase()),'w2')+campo('Simples Nacional na Data de Competência',h(opSN),'w2')+campo('Regime de Apuração Tributária pelo SN',h(regSN),'w2'))}
${tomaDoc?bloco('Tomador / Adquirente',campo('CNPJ / CPF / NIF',fdoc(tomaDoc))+campo('Indicador Municipal (Inscrição)',h(g(...dps,'toma','IM')))+campo('Telefone',fone(g(...dps,'toma','fone')),'w2')+campo('Nome / Nome Empresarial',h(g(...dps,'toma','xNome')),'w2')+campo('Município / Sigla UF','-')+campo('Código IBGE / CEP','-')+campo('Endereço','-','w2')+campo('E-mail',h(g(...dps,'toma','email')),'w2')):'<div class="nid">Tomador / Adquirente não identificado na NFS-e</div>'}
<div class="nid">Destinatário da operação não identificado na NFS-e</div><div class="nid">Intermediário da operação não identificado na NFS-e</div>
${bloco('Serviço Prestado',campo('Código de Tributação Nacional / Municipal',h(ctnF)+' / '+h(g(...dps,'serv','cServ','cTribMun')))+campo('Código da NBS',h(g(...dps,'serv','cServ','cNBS')))+campo('Local da Prestação / Sigla UF / País',h(g(...inf,'xLocPrestacao'))+' / '+h(uf)+' / -','w2')
  +campo('',h(g(...inf,'xTribNac')),'w4')+campo('Descrição do Serviço',h(g(...dps,'serv','cServ','xDescServ')),'w4'))}
${bloco('Tributação Municipal (ISSQN)',campo('Tipo de Tributação do ISSQN',{'1':'Operação Tributável','2':'Imunidade','3':'Exportação de serviço','4':'Não Incidência'}[g(...dps,'valores','trib','tribMun','tribISSQN')]||'-')+campo('Município / Sigla UF / País de Incidência do ISSQN',h(g(...inf,'xLocIncid'))+' / '+h(uf)+' / -')
  +campo('Regime Especial de Tributação do ISSQN',g(...dps,'prest','regTrib','regEspTrib')==='0'?'Nenhum':h(g(...dps,'prest','regTrib','regEspTrib')))+campo('Tipo de Imunidade do ISSQN','-')+campo('Suspensão da Exigibilidade do ISSQN','Não')+campo('Número Processo Suspensão','-')+campo('Benefício Municipal','-')+campo('Cálculo do BM','-')
  +campo('Total Deduções/Reduções','-')+campo('Desconto Incondicionado','-')+campo('BC ISSQN',rs(g(...inf,'valores','vBC')))+campo('Alíquota Aplicada',g(...inf,'valores','pAliqAplic')?g(...inf,'valores','pAliqAplic').replace('.',',')+'%':'-')
  +campo('Retenção do ISSQN',{'1':'Não Retido','2':'Retido pelo Tomador','3':'Retido pelo Intermediário'}[g(...dps,'valores','trib','tribMun','tpRetISSQN')]||'-')+campo('ISSQN Apurado',rs(g(...inf,'valores','vISSQN')),'w3'))}
${bloco('Tributação Federal (exceto CBS)',campo('IRRF','-')+campo('Contribuição Previdenciária - Retida','-')+campo('Contribuições Sociais - Retidas','-')+campo('PIS - Débito Apuração Própria','-')+campo('COFINS - Débito Apuração Própria','-')+campo('Descrição Contrib. Sociais - Retidas','0 - PIS/COFINS/CSLL Não Retidos','w3'))}
${bloco('Valor Total da NFS-e',campo('Valor da Operação / Serviço',rs(vServ))+campo('Desconto Incondicionado','-')+campo('Desconto Condicionado','-')+campo('Total das Retenções (ISSQN / Federais)','-')
  +campo('Valor Líquido da NFS-e',rs(vLiq),'w2')+campo('Total do IBS/CBS','R$ 0,00')+campo('Valor Líquido da NFS-e + IBS/CBS',rs(vLiq),'cinza'))}
${bloco('Informações Complementares',campo('',h(info),'w4'))}
</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"><\/script>
<script>try{var q=qrcode(0,'M');q.addData(${JSON.stringify(qrUrl)});q.make();document.getElementById('q').innerHTML=q.createSvgTag({scalable:true,margin:0});}catch(e){document.getElementById('q').textContent='(QR indisponível)';}<\/script>
</body></html>`;
}

// cancelamento: o robô registra o evento e101101 na Sefin Nacional com o certificado do consultório
window.cancelarNfse = async lid => {
  const e=await nfseDoLanc(lid); if(!e){ toast('Não achei nota emitida pelo sistema para este lançamento.'); return; }
  abrirModal(`<h3>Cancelar NFS-e nº ${esc(e.numero||'')}</h3>
  <div class="card" style="margin:0 0 12px;padding:8px 12px;background:#fdecec;font-size:13px">${e.ambiente==='restrita'?'Nota de <b>teste</b> (produção restrita do governo).':'<b>Nota real.</b> O cancelamento é registrado no Emissor Nacional e não pode ser desfeito.'}</div>
  <div class="fgrid"><label class="f s2"><span>Motivo</span><select id="ncCod"><option value="1">Erro na emissão</option><option value="2">Serviço não prestado</option><option value="9">Outros</option></select></label>
  <label class="f s2"><span>Justificativa (mínimo 15 caracteres)</span><textarea id="ncMot" rows="3" placeholder="Ex.: Nota emitida em duplicidade por engano."></textarea></label></div>
  <div class="err" id="ncErr"></div><div id="ncProg" class="muted" style="font-size:13px"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Voltar</button><button class="btn danger" id="ncOk">Cancelar a nota</button></div>`);
  $('#ncOk').onclick=async()=>{
    const motivo=$('#ncMot').value.trim(); if(motivo.length<15){ $('#ncErr').textContent='Escreva a justificativa com pelo menos 15 caracteres.'; return; }
    $('#ncOk').disabled=true; $('#ncErr').textContent=''; $('#ncProg').textContent='Enviando o pedido de cancelamento...';
    try{ await chamaNfse({acao:'cancelar',lancamento_id:lid,codigo:Number($('#ncCod').value),motivo}); }
    catch(err){ $('#ncErr').textContent=err.message; $('#ncProg').textContent=''; $('#ncOk').disabled=false; return; }
    const t0=Date.now();
    while(Date.now()-t0<180000){
      await new Promise(ok=>setTimeout(ok,4000)); if(!$('#ncProg')) return;
      $('#ncProg').textContent=`Cancelando... ${Math.round((Date.now()-t0)/1000)}s`;
      const {data:x}=await sb.from('nfse_emissoes').select('cancel_status,cancel_erro').eq('id',e.id).maybeSingle();
      if(x?.cancel_status==='cancelada'){ const l=byId(S.lanc,lid); if(l) Object.assign(l,{nf_emitida:false,nf_numero:null}); fecharModal(); toast(`NFS-e nº ${e.numero} cancelada.`); render(); return; }
      if(x?.cancel_status==='erro'){ $('#ncErr').textContent='O cancelamento foi recusado: '+(x.cancel_erro||'erro sem descrição'); $('#ncProg').textContent=''; $('#ncOk').disabled=false; return; }
    }
    $('#ncProg').textContent='O robô ainda não respondeu. Confira mais tarde no lançamento.';
  };
};
window.emitirNfse = id => {
  const l=byId(S.lanc,id); if(!l) return; const cv=byId(S.clientes,l.cliente_id);
  // paciente menor: a nota sai em nome do responsável, com o nome do paciente na descrição
  // quem recebe a nota: o escolhido na consulta; se não houver, o responsável principal do paciente
  let c=byId(S.clientes,l.tomador_id)||(cv&&cv.representante_id?(byId(S.clientes,cv.representante_id)||cv):cv);
  // opções de quem recebe a nota: responsáveis do paciente e a própria criança
  const opsTom = (typeof respsDoPac==='function' && cv) ? respsDoPac(cv).map(r=>({c:r.c, t:r.c.nome+(r.par?' ('+r.par+')':'')})) : [];
  if(opsTom.length){ opsTom.push({c:cv, t:cv.nome+' (paciente)'}); if(c && !opsTom.some(o=>o.c.id===c.id)) opsTom.unshift({c, t:c.nome}); }
  if(!pode('consultas','registrar')){ toast('Sem permissão para emitir nota fiscal.'); return; }
  if(l.nf_emitida){ toast('Este lançamento já tem nota fiscal'+(l.nf_numero?' (nº '+l.nf_numero+')':'')+'.'); return; }
  let doc=String(c?.documento||'').replace(/\D/g,'');
  // a nota fica presa à consulta: competência = data da consulta, e a data vai na descrição (uma nota por consulta)
  const tipoTxt='Consulta médica pediátrica'; // mesmo texto para todos os tipos de consulta
  const desc=tipoTxt; // só "Consulta médica pediátrica": sem data e sem o nome do paciente
  abrirModal(`<h3>Emitir NFS-e</h3>
  <div class="card" style="margin:0 0 12px;padding:8px 12px;background:${NFSE_TESTE?'#fff4e0':'#eaf6ee'};font-size:13px">${NFSE_TESTE?'<b>Ambiente de teste:</b> a nota vai para a produção restrita do governo e <b>não tem valor fiscal</b>.':'<b>Nota real:</b> será emitida no Emissor Nacional em nome do consultório.'}</div>
  <div class="fgrid">
    ${opsTom.length>1?`<label class="f s2"><span>Nota em nome de</span><select id="nfTom">${opsTom.map(o=>`<option value="${o.c.id}" ${o.c.id===c?.id?'selected':''}>${esc(o.t)}</option>`).join('')}</select><small id="nfTomDoc" class="muted" style="display:block;margin-top:3px"></small></label>`
      :`<div class="s2" style="margin-bottom:10px"><span class="muted" style="font-size:12.5px">Tomador</span><br>${c?`<b>${esc(c.nome)}</b> · ${esc(mascaraDoc(doc))}`:'<span class="neg">Lançamento sem cliente vinculado</span>'}${c&&![11,14].includes(doc.length)?' <span class="pill late">sem CPF/CNPJ válido</span>':''}</div>`}
    <label class="f"><span>Valor do serviço</span><input value="${brl(valorNf(l))}" disabled style="background:#f4f5f7"></label>
    <label class="f"><span>Competência</span><input id="nfComp" type="date" value="${l.consulta_tipo?(l.data<hoje()?hoje():l.data):(l.data_pagamento||hoje())}" ${l.consulta_tipo?'disabled title="Data da consulta (consulta de dia anterior: data de hoje)"':''}></label>
    ${l.consulta_tipo&&l.data<hoje()?`<div class="s2 muted" style="font-size:12.5px;margin:-4px 0 8px">Consulta de ${fdata(l.data)}: a nota sai com a data de hoje. No sistema, a consulta continua em ${fdata(l.data)}.</div>`:''}
    <label class="f s2"><span>Descrição do serviço</span><textarea id="nfDesc" rows="3">${esc(desc)}</textarea></label>
    <div class="s2 muted" style="font-size:12.5px;margin-bottom:8px">Serviço 04.01.01 (Medicina) · Diamantina/MG · ISS não retido · Simples Nacional</div>
  </div><div class="err" id="nfErr"></div><div id="nfProg" class="muted" style="font-size:13px"></div>
  <div class="modal-actions"><button class="btn" id="nfCanc" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="nfOk">Emitir NFS-e</button></div>`);
  const pintaNfTom=()=>{ if(!$('#nfTom')) return; c=byId(S.clientes,$('#nfTom').value); doc=String(c?.documento||'').replace(/\D/g,'');
    const ok=[11,14].includes(doc.length); $('#nfTomDoc').className=ok?'muted':'neg';
    $('#nfTomDoc').textContent = ok ? (doc.length===11?'CPF ':'CNPJ ')+mascaraDoc(doc) : (c?.id===cv?.id?'A criança está sem CPF no cadastro: cadastre o CPF dela ou escolha o responsável.':'Sem CPF/CNPJ válido no cadastro.'); };
  if($('#nfTom')){ $('#nfTom').onchange=pintaNfTom; pintaNfTom(); }
  $('#nfOk').onclick=async()=>{
    if(!c || ![11,14].includes(doc.length)){ $('#nfErr').textContent=$('#nfTom')?'Quem vai receber a nota está sem CPF/CNPJ válido no cadastro.':'Cadastre o cliente com CPF/CNPJ válido antes de emitir.'; return; }
    // grava na consulta em nome de quem a nota vai sair (o servidor emite para o tomador da consulta)
    if($('#nfTom') && c.id!==(l.tomador_id||'')){ $('#nfOk').disabled=true;
      const up=await sb.from('lancamentos').update({tomador_id:c.id}).eq('id',l.id).select('id'); $('#nfOk').disabled=false;
      if(up.error || !up.data?.length){ $('#nfErr').textContent='Não consegui mudar em nome de quem sai a nota'+(up.error?': '+up.error.message:' (consulta de dia anterior: só a titular altera).'); return; }
      l.tomador_id=c.id; }
    const d=$('#nfDesc').value.trim(); if(!d){ $('#nfErr').textContent='Informe a descrição.'; return; }
    $('#nfOk').disabled=true; $('#nfErr').textContent=''; $('#nfProg').textContent='Enviando para o robô emissor...';
    let r;
    try{ const { data:{session} } = await sb.auth.getSession();
      const resp=await fetch(SUPABASE_URL+'/functions/v1/nfse',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_ANON_KEY,'x-user-token':session.access_token},
        body:JSON.stringify({acao:'emitir',lancamento_id:l.id,descricao:d,competencia:$('#nfComp').value,forcar:$('#nfOk').dataset.forcar==='1'})});
      r=await resp.json().catch(()=>({})); if(!resp.ok) throw new Error(r.erro||('erro '+resp.status));
    }catch(e){ const semResp=/^NF_SEM_RESPOSTA: /.test(e.message); $('#nfErr').textContent=e.message.replace(/^NF_SEM_RESPOSTA: /,''); $('#nfProg').textContent=''; $('#nfOk').disabled=false;
      if(semResp && ehDono()){ $('#nfOk').textContent='Conferi no portal: a nota não saiu, emitir de novo'; $('#nfOk').dataset.forcar='1'; }
      return; }
    // o robô leva em torno de 30 a 60 segundos; acompanha pelo registro da emissão
    const t0=Date.now();
    while(Date.now()-t0<180000){
      await new Promise(ok=>setTimeout(ok,4000));
      if(!$('#nfProg')) return; // modal fechado: o resultado aparece ao recarregar
      $('#nfProg').textContent=`Emitindo... ${Math.round((Date.now()-t0)/1000)}s (costuma levar menos de 1 minuto)`;
      const {data:e}=await sb.from('nfse_emissoes').select('status,numero,erro').eq('id',r.id).maybeSingle();
      if(e?.status==='emitida'){ Object.assign(l,{nf_emitida:true,nf_numero:e.numero}); fecharModal(); toast(`NFS-e nº ${e.numero} emitida${NFSE_TESTE?' (teste, sem valor fiscal)':''}.`); render(); return; }
      if(e?.status==='erro'){ $('#nfErr').textContent='A nota não foi emitida: '+(e.erro||'erro sem descrição'); $('#nfProg').textContent=''; $('#nfOk').disabled=false; $('#nfOk').textContent='Tentar de novo'; return; }
    }
    $('#nfProg').textContent='O robô ainda não respondeu. Feche esta janela e confira mais tarde: quando a nota sair, a tarja "NF pendente" some.';
  };
};

/* ================= MODAL ================= */
let modalSujo=false;
/* trava contra clique duplo: enquanto o botão da janela está salvando, novos cliques são ignorados */
document.addEventListener('click', async e => {
  const btn=e.target.closest('#modalBox .btn'); if(!btn) return;
  if(btn.dataset.busy){ e.stopImmediatePropagation(); e.preventDefault(); return; }
  const f=btn.onclick; if(!f || !/async|await|\bq\(|excluir|sb\./.test(f.toString())) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const txt=btn.innerHTML; btn.dataset.busy='1'; btn.style.opacity='.6'; btn.style.cursor='wait';
  const t=setTimeout(()=>{ if(btn.dataset.busy) btn.innerHTML='Salvando…'; },250);
  try{ await f.call(btn,e); } finally { clearTimeout(t); delete btn.dataset.busy; btn.innerHTML=txt; btn.style.opacity=''; btn.style.cursor=''; }
}, true);
// valor da nota: no cartão vale o preço cheio cobrado do cliente, não o líquido que caiu na conta
const valorNf = l => /cart/i.test(l.forma_pagamento||'') && l.valor_original!=null && Number(l.valor_original)>Number(l.valor) ? Number(l.valor_original) : Number(l.valor);
const FORMAS_PG = ['Pix','Boleto','Cartão de crédito','Cartão de débito','Transferência (TED/DOC)','Dinheiro','Cheque','Débito automático','Outro'];
window.formaPg = t => { t=String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); if(!t) return null; if(/pix/.test(t)) return 'Pix'; if(/boleto/.test(t)) return 'Boleto'; if(/cart.*cred|credito/.test(t)) return 'Cartão de crédito'; if(/debito autom/.test(t)) return 'Débito automático'; if(/cart.*deb|debito/.test(t)) return 'Cartão de débito'; if(/cheque/.test(t)) return 'Cheque'; if(/dinheiro|especie/.test(t)) return 'Dinheiro'; if(/transf|ted|doc/.test(t)) return 'Transferência (TED/DOC)'; if(/cart/.test(t)) return 'Cartão de crédito'; return 'Outro'; };
function abrirModal(html, opts={}){ delete $('#modalBox').dataset.tipo; modalSujo=false; $('#modalBox').classList.toggle('largo',!!opts.largo); $('#modalBox').classList.toggle('medio',!!opts.medio); $('#modalBox').innerHTML=html; $('#modal').classList.remove('hidden'); const f=$('#modalBox').querySelector('input:not([type=checkbox]),select'); if(f) setTimeout(()=>f.focus(),30); }
window.fecharModal = () => { modalSujo=false; $('#modal').classList.add('hidden'); };
$('#modalBox').addEventListener('input', () => { modalSujo=true; });
$('#modalBox').addEventListener('change', e => { if(e.target.matches('input,select,textarea')) modalSujo=true; });
// clique fora ou Esc: se já digitou algo, pergunta antes de fechar
function tentarFechar(){
  if(!modalSujo){ fecharModal(); return; }
  const box=$('#modalBox'); box.classList.remove('treme'); void box.offsetWidth; box.classList.add('treme');
  if(box.querySelector('.sair-aviso')) return;
  const av=document.createElement('div'); av.className='sair-aviso';
  av.innerHTML='<b class="grow">Há dados digitados nesta janela. Sair sem salvar?</b><button class="btn sm pri" type="button">Continuar editando</button><button class="btn sm danger" type="button">Sair sem salvar</button>';
  const [cont,sair]=av.querySelectorAll('button'); cont.onclick=()=>av.remove(); sair.onclick=()=>fecharModal();
  const h=box.querySelector('h3'); h ? h.after(av) : box.prepend(av); av.scrollIntoView({block:'nearest'});
}
$('#modal').addEventListener('mousedown', e => { if(e.target.id==='modal') tentarFechar(); });
document.addEventListener('keydown', e => { if(e.key==='Escape' && !$('#modal').classList.contains('hidden')) tentarFechar(); });
document.addEventListener('keydown', e => { if(e.key==='Escape') fecharModal(); });
function confirmar(msg, fn, rot='Excluir', cls='danger'){
  abrirModal(`<h3>Confirmar</h3><p>${esc(msg)}</p><div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn ${cls}" id="cfOk">${esc(rot)}</button></div>`);
  $('#cfOk').onclick = async () => { await fn(); fecharModal(); };
}

/* início */
if(SUPABASE_URL.startsWith('COLE')){ document.body.innerHTML='<div style="padding:40px;font-family:system-ui">Configure SUPABASE_URL e SUPABASE_ANON_KEY no topo do index.html.</div>'; }
else sb.auth.getSession().then(({data})=>{ if(!data.session){ $('#login').classList.remove('hidden'); } });
