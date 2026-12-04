-- Consultório · migração 54: senha provisória definida pelo administrador confirma a conta
-- (conta criada por convite por e-mail que não foi aceito)
create or replace function public.confirma_senha_provisoria() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.email_confirmed_at is null and coalesce((new.raw_user_meta_data->>'trocar_senha')::boolean, false) then
    new.email_confirmed_at := now();
  end if;
  return new;
end $$;
drop trigger if exists confirma_senha_provisoria on auth.users;
create trigger confirma_senha_provisoria before insert or update on auth.users
  for each row execute function public.confirma_senha_provisoria();
