-- Prontuário: novo tipo de documento "relatorio" (relatório médico)
alter table public.pront_documentos drop constraint if exists pront_documentos_tipo_check;
alter table public.pront_documentos add constraint pront_documentos_tipo_check
  check (tipo in ('receita','atestado','declaracao','exames','relatorio'));
