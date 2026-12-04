"""Robô de emissão acionado pelo sistema (workflow nfse-emitir.yml).

1. Pega um token de identidade do GitHub (OIDC), que o servidor confere.
2. Busca no servidor os dados da emissão pedida (pelo id).
3. Emite com nfse.processar() (ou cancela com nfse.cancelar()) e devolve o resultado ao servidor.
Não imprime dados de clientes no log (o log do GitHub pode ser público).
"""
import os, sys
import httpx
import nfse


def token_oidc():
    url = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=consultorio-nfse"
    r = httpx.get(url, headers={"Authorization": "Bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}, timeout=30)
    r.raise_for_status()
    return r.json()["value"]


def conexao():
    """Endereço e chave pública (anon) do servidor, lidos do config.js do repositório
    (cada repositório, produção ou teste, tem o seu; o app-base.js escolhe pelo endereço do site)."""
    import re
    txt = open(os.path.join(os.path.dirname(__file__), "..", "config.js"), encoding="utf-8").read()
    url = re.search(r"SUPABASE_URL\s*=\s*'([^']+)'", txt).group(1)
    anon = re.search(r"SUPABASE_KEY\s*=\s*'([^']+)'", txt).group(1)
    return url, anon


def main():
    url, anon = conexao()
    funcao = url.rstrip("/") + "/functions/v1/nfse"
    ident = os.environ["NFSE_ID"]
    cab = {"apikey": anon, "x-robo-token": token_oidc()}

    def chama(acao, **kw):
        r = httpx.post(funcao, json={"acao": acao, "id": ident, **kw}, headers=cab, timeout=60)
        j = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
        if r.status_code != 200:
            raise SystemExit(f"Servidor recusou '{acao}': {j.get('erro') or r.status_code}")
        return j

    op = os.environ.get("NFSE_OP") or "emitir"
    d = chama("dados", op=op)
    if op == "importar":
        os.environ["NFSE_AMBIENTE"] = d["ambiente"]
        try:
            out = nfse.importar()
        except Exception as e:
            out = {"ok": False, "erro": f"Falha no robô: {type(e).__name__}: {e}"}
        chama("resultado", op=op, ok=bool(out.get("ok")), notas=out.get("notas") or [], erro=out.get("erro"))
        print("Importação", f"concluída: {len(out.get('notas') or [])} nota(s) lida(s) de {out.get('docs')} documento(s)." if out.get("ok") else "recusada (detalhes no sistema).")
        return 0 if out.get("ok") else 1
    if op == "cancelar":
        os.environ.update({"NFSE_AMBIENTE": d["ambiente"], "NFSE_CHAVE": d["chave"],
                           "NFSE_CANC_CODIGO": str(d["codigo"]), "NFSE_CANC_MOTIVO": d["motivo"]})
        try:
            out = nfse.cancelar()
        except Exception as e:
            out = {"ok": False, "erro": f"Falha no robô: {type(e).__name__}: {e}"}
        chama("resultado", op=op, ok=bool(out.get("ok")), erro=out.get("erro"))
        print("Cancelamento", "registrado." if out.get("ok") else f"recusado (HTTP {out.get('http')}; detalhes no sistema).")
        return 0 if out.get("ok") else 1
    os.environ.update({
        "NFSE_AMBIENTE": d["ambiente"], "NFSE_SERIE": str(d["serie"]), "NFSE_NDPS": str(d["ndps"]),
        "NFSE_VALOR": str(d["valor"]), "NFSE_DESCRICAO": d["descricao"], "NFSE_COMPETENCIA": d["competencia"],
        "NFSE_TOMA_DOC": d.get("toma_doc") or "", "NFSE_TOMA_NOME": d.get("toma_nome") or "",
    })
    try:
        out = nfse.processar()
    except Exception as e:  # sempre devolve algo ao servidor
        out = {"ok": False, "erro": f"Falha no robô: {type(e).__name__}: {e}"}
    chama("resultado", op=op, ok=bool(out.get("ok")), numero=out.get("numero"), chave=out.get("chave"),
          erro=out.get("erro"), nfse_xml=out.get("nfse_xml"))
    print("Emissão", "concluída: NFS-e nº " + str(out.get("numero")) if out.get("ok") else "recusada (detalhes no sistema).")
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
