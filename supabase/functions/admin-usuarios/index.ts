// Barbosa e Biondi Advogados · administração de senhas dos usuários (só o dono)
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(URL_SB, SERVICE);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") || "";
    const user = createClient(URL_SB, ANON, { global: { headers: { Authorization: auth } } });
    const { data: dono } = await user.rpc("eh_dono");
    if (dono !== true) return json({ erro: "Sem permissão." }, 403);

    const { acao, membro_id, senha, redirect } = await req.json();
    const { data: m } = await admin.from("membros").select("id,email,user_id").eq("id", membro_id).maybeSingle();
    if (!m) return json({ erro: "Usuário não encontrado." }, 404);

    // convite: cria a conta da pessoa e envia o e-mail para ela definir a senha (o cadastro público fica bloqueado)
    if (acao === "convidar") {
      const { error } = await admin.auth.admin.inviteUserByEmail(String(m.email).toLowerCase(), { redirectTo: redirect || undefined });
      if (error) {
        const msg = /already|registered|exists/i.test(error.message) ? "Esta pessoa já tem conta. Use \"Enviar link de redefinição\"." : error.message;
        return json({ erro: msg }, 400);
      }
      return json({ ok: true });
    }

    // localiza a conta pelo vínculo ou pelo e-mail
    let uid = m.user_id as string | null;
    if (!uid) {
      for (let page = 1; page <= 10 && !uid; page++) {
        const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
        const u = data?.users?.find((x) => (x.email || "").toLowerCase() === String(m.email).toLowerCase());
        if (u) uid = u.id;
        if (!data?.users?.length || data.users.length < 200) break;
      }
    }
    // senha provisória: cria a conta se ainda não existir; no primeiro acesso a pessoa é obrigada a trocar
    if (acao === "definir_senha") {
      if (typeof senha !== "string" || senha.length < 8) return json({ erro: "A senha precisa ter ao menos 8 caracteres." }, 400);
      if (!uid) {
        const { data: novo, error } = await admin.auth.admin.createUser({
          email: String(m.email).toLowerCase(), password: senha, email_confirm: true, user_metadata: { trocar_senha: true },
        });
        if (error) return json({ erro: error.message }, 400);
        uid = novo.user!.id;
        await admin.from("membros").update({ user_id: uid }).eq("id", m.id);
        return json({ ok: true, criada: true });
      }
      // confirma o e-mail (conta criada por convite que não foi aceito) e vincula o cadastro
      const { error } = await admin.auth.admin.updateUserById(uid, { password: senha, email_confirm: true, user_metadata: { trocar_senha: true } });
      if (error) return json({ erro: error.message }, 400);
      if (!m.user_id) await admin.from("membros").update({ user_id: uid }).eq("id", m.id);
      return json({ ok: true, criada: !m.user_id });
    }
    if (!uid) return json({ erro: "Esta pessoa ainda não criou a conta de acesso." }, 400);
    return json({ erro: "Ação inválida." }, 400);
  } catch (e) {
    return json({ erro: String((e as Error).message || e) }, 500);
  }
});
