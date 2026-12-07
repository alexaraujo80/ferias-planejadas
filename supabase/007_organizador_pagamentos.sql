-- =====================================================================
-- Férias Planejadas — Módulo Organizador (Fase 3)
-- Pagamentos online pelo Stripe Connect: cada agência conecta a PRÓPRIA conta
-- Stripe e recebe direto (cobrança direta; a agência é a vendedora e paga as
-- taxas do Stripe). O Férias Planejadas não cobra taxa sobre as vendas.
--
-- Links de pagamento: cada link é um endereço permanente (/pagar/<token>).
-- Ao abrir, o servidor cria na hora o checkout do Stripe (Pix e/ou cartão)
-- com o valor ainda devido. A baixa é automática pelo webhook.
--
-- Execute DEPOIS de 006_organizador_vendas.sql. Idempotente.
-- =====================================================================

-- ---------- 1. Agência: situação da conta Stripe ----------
alter table public.agencias add column if not exists stripe_pix boolean not null default false;
alter table public.agencias add column if not exists stripe_cartao boolean not null default false;
alter table public.agencias add column if not exists stripe_atualizado_em timestamptz;
alter table public.agencias add column if not exists pagamento_formas text[] not null default array['pix', 'cartao'];
alter table public.agencias drop constraint if exists agencias_pagamento_formas_check;
alter table public.agencias add constraint agencias_pagamento_formas_check check (pagamento_formas <@ array['pix', 'cartao']);
grant update (pagamento_formas) on public.agencias to authenticated;   -- a RLS limita ao titular

create or replace function public.minhas_agencias() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'nome', a.nome, 'slug', a.slug, 'documento', a.documento, 'telefone', a.telefone, 'email', a.email,
    'cadastur', a.cadastur, 'cor_primaria', a.cor_primaria, 'logo_url', a.logo_url, 'regras_decisao', a.regras_decisao,
    'papel', m.papel,
    'sou_titular', a.dono_id = auth.uid(),
    'plano', public.fp_plano_agencia(a.id),
    'teste_ate', a.teste_ate,
    'em_teste', a.teste_ate > now() and coalesce((select public.effective_plan(p) from public.profiles p where p.id = a.dono_id), 'free') not in ('organizador', 'agencia'),
    'limites', to_jsonb(public.fp_limites_agencia(a.id)),
    'excursoes_ativas', (select count(*) from public.excursoes e where e.agencia_id = a.id and e.status not in ('concluida', 'cancelada')),
    'stripe_conectada', a.stripe_account_id is not null,
    'stripe_pronto', a.stripe_pronto,
    'stripe_pix', a.stripe_pix,
    'stripe_cartao', a.stripe_cartao,
    'stripe_atualizado_em', a.stripe_atualizado_em,
    'pagamento_formas', a.pagamento_formas
  ) order by (m.papel = 'dono') desc, a.nome), '[]'::jsonb)
  from public.agencia_membros m join public.agencias a on a.id = m.agencia_id
  where m.user_id = auth.uid()
$$;

-- ---------- 2. Links de pagamento ----------
create table if not exists public.links_pagamento (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),   -- vai no endereço /pagar/<token>
  agencia_id uuid not null,
  venda_id uuid not null,
  parcela_id uuid references public.parcelas(id) on delete set null,
  modo text not null check (modo in ('parcela', 'atraso', 'saldo', 'valor')),
  valor numeric(12,2) not null check (valor >= 0.5),       -- teto do link; ao abrir, cobra o menor entre ele e o saldo
  descricao text not null,
  status text not null default 'ativo' check (status in ('ativo', 'pago', 'cancelado')),
  ultimo_checkout text,
  pago_em timestamptz,
  criado_por uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (venda_id, agencia_id) references public.vendas(id, agencia_id) on delete cascade
);
create index if not exists links_venda_idx on public.links_pagamento (venda_id);

alter table public.links_pagamento enable row level security;
alter table public.links_pagamento force row level security;
revoke all on public.links_pagamento from anon;
revoke insert, update, delete on public.links_pagamento from authenticated;
grant select on public.links_pagamento to authenticated;
drop policy if exists "ag_select" on public.links_pagamento;
create policy "ag_select" on public.links_pagamento for select to authenticated using (public.fp_papel(agencia_id) is not null);

-- Pagamento: ligação com o link que o originou (para conferência).
alter table public.pagamentos add column if not exists link_id uuid references public.links_pagamento(id) on delete set null;

-- Valor ainda devido por parcela (os pagamentos quitam as parcelas na ordem).
create or replace function public.fp_devido_parcelas(p_venda uuid)
returns table (parcela_id uuid, numero integer, vencimento date, devido numeric)
language sql stable security definer set search_path = public as $$
  with v as (select valor_pago from public.vendas where id = p_venda),
  p as (
    select id, numero, vencimento, valor,
           sum(valor) over (order by numero rows between unbounded preceding and current row) as acum
    from public.parcelas where venda_id = p_venda and status <> 'cancelada'
  )
  select p.id, p.numero, p.vencimento,
         greatest(0, least(p.valor, p.acum - (select valor_pago from v)))::numeric(12,2)
  from p order by p.numero
$$;
revoke all on function public.fp_devido_parcelas(uuid) from public, anon;
grant execute on function public.fp_devido_parcelas(uuid) to authenticated;

-- Cria o link. modo: 'parcela' (uma parcela), 'atraso' (parcelas vencidas), 'saldo' (tudo) ou 'valor' (outro valor).
create or replace function public.criar_link_pagamento(p_venda uuid, p_modo text, p_parcela uuid default null, p_valor numeric default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.vendas; a public.agencias; e public.excursoes; saldo numeric; val numeric; descr text; r record; lk public.links_pagamento;
begin
  select * into v from public.vendas where id = p_venda;
  if not found or not public.fp_pode_operar(v.agencia_id) then raise exception 'SEM_PERMISSAO'; end if;
  select * into a from public.agencias where id = v.agencia_id;
  if not coalesce((public.fp_limites_agencia(a.id)).pode_vender, false) then raise exception 'PLANO_SEM_VENDAS'; end if;
  if a.stripe_account_id is null or not a.stripe_pronto then raise exception 'STRIPE_NAO_CONECTADO'; end if;
  if not ((a.stripe_pix and 'pix' = any(a.pagamento_formas)) or (a.stripe_cartao and 'cartao' = any(a.pagamento_formas))) then raise exception 'STRIPE_SEM_FORMAS'; end if;
  if v.status in ('cancelado', 'reembolsado') then raise exception 'VENDA_CANCELADA'; end if;
  select * into e from public.excursoes where id = v.excursao_id;
  saldo := v.valor_final - v.valor_pago;
  if saldo < 0.5 then raise exception 'SEM_SALDO'; end if;

  if p_modo = 'saldo' then
    val := saldo; descr := 'Saldo da passagem';
  elsif p_modo = 'parcela' then
    select * into r from public.fp_devido_parcelas(p_venda) d where d.parcela_id = p_parcela;
    if not found or r.devido < 0.5 then raise exception 'PARCELA_SEM_SALDO'; end if;
    val := r.devido;
    descr := format('Parcela %s de %s', r.numero, (select count(*) from public.parcelas where venda_id = p_venda and status <> 'cancelada'));
  elsif p_modo = 'atraso' then
    select coalesce(sum(devido), 0) into val from public.fp_devido_parcelas(p_venda) d where d.vencimento < current_date;
    if val < 0.5 then raise exception 'SEM_ATRASO'; end if;
    descr := 'Parcelas em atraso';
  elsif p_modo = 'valor' then
    if p_valor is null or p_valor < 0.5 or p_valor > saldo + 0.005 then raise exception 'VALOR_INVALIDO'; end if;
    val := round(p_valor, 2); descr := 'Pagamento parcial';
  else raise exception 'MODO_INVALIDO'; end if;

  insert into public.links_pagamento (agencia_id, venda_id, parcela_id, modo, valor, descricao)
  values (v.agencia_id, p_venda, case when p_modo = 'parcela' then p_parcela end, p_modo, val, descr || ' — ' || e.titulo)
  returning * into lk;
  return jsonb_build_object('id', lk.id, 'token', lk.token, 'valor', lk.valor, 'descricao', lk.descricao);
end $$;

create or replace function public.cancelar_link_pagamento(p_link uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ag uuid;
begin
  select agencia_id into ag from public.links_pagamento where id = p_link;
  if ag is null or not public.fp_pode_operar(ag) then raise exception 'SEM_PERMISSAO'; end if;
  update public.links_pagamento set status = 'cancelado' where id = p_link and status = 'ativo';
end $$;

do $$
declare f text;
begin
  foreach f in array array['criar_link_pagamento(uuid, text, uuid, numeric)', 'cancelar_link_pagamento(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- 3. Baixa automática (só o servidor, com a chave service_role) ----------
-- Dinheiro recebido pelo Stripe é sempre registrado, mesmo se passar do saldo
-- ou se a venda tiver sido cancelada: a tela mostra o crédito para reembolso.
create or replace function public.fp_validar_pagamento() returns trigger
language plpgsql security definer set search_path = public as $$
declare v public.vendas; liquido numeric;
begin
  if tg_op = 'UPDATE' then raise exception 'SEM_PERMISSAO'; end if;
  select * into v from public.vendas where id = new.venda_id and agencia_id = new.agencia_id for update;
  if not found then raise exception 'SEM_PERMISSAO'; end if;
  if new.origem = 'stripe' then return new; end if;
  liquido := v.valor_pago;
  if new.tipo = 'pagamento' then
    if v.status in ('cancelado', 'reembolsado') then raise exception 'VENDA_CANCELADA'; end if;
    if liquido + new.valor > v.valor_final + 0.005 then raise exception 'PAGAMENTO_MAIOR_QUE_SALDO'; end if;
  else
    if v.status not in ('cancelado', 'reembolsado') then raise exception 'REEMBOLSO_SO_CANCELADA'; end if;
    if new.valor > liquido + 0.005 then raise exception 'REEMBOLSO_MAIOR_QUE_PAGO'; end if;
  end if;
  return new;
end $$;

-- Pagamento confirmado no Stripe. p_ref = id do PaymentIntent (idempotente).
create or replace function public.registrar_pagamento_stripe(p_conta text, p_link uuid, p_valor numeric, p_forma text, p_ref text, p_pago_em timestamptz default now())
returns text
language plpgsql security definer set search_path = public as $$
declare lk public.links_pagamento; conta text;
begin
  if exists (select 1 from public.pagamentos where stripe_payment_intent = p_ref) then return 'JA_REGISTRADO'; end if;
  select * into lk from public.links_pagamento where id = p_link for update;
  if not found then return 'LINK_NAO_ENCONTRADO'; end if;
  select stripe_account_id into conta from public.agencias where id = lk.agencia_id;
  if conta is distinct from p_conta then return 'CONTA_DIFERENTE'; end if;
  insert into public.pagamentos (venda_id, agencia_id, tipo, valor, forma, origem, pago_em, stripe_payment_intent, observacao, link_id, registrado_por)
  values (lk.venda_id, lk.agencia_id, 'pagamento', round(p_valor, 2), case when p_forma = 'pix' then 'pix' else 'cartao' end, 'stripe',
          (p_pago_em at time zone 'America/Sao_Paulo')::date, p_ref, 'Pago pelo link (' || case when p_forma = 'pix' then 'Pix' else 'cartão' end || ')', lk.id, null)
  on conflict (stripe_payment_intent) do nothing;
  update public.links_pagamento set status = 'pago', pago_em = p_pago_em where id = lk.id and status <> 'pago';
  return 'OK';
end $$;

-- Reembolso feito no painel do Stripe. p_ref = id do reembolso (re_...).
create or replace function public.registrar_reembolso_stripe(p_conta text, p_payment_intent text, p_ref text, p_valor numeric, p_em timestamptz default now())
returns text
language plpgsql security definer set search_path = public as $$
declare pg public.pagamentos; conta text;
begin
  if exists (select 1 from public.pagamentos where stripe_payment_intent = p_ref) then return 'JA_REGISTRADO'; end if;
  select * into pg from public.pagamentos where stripe_payment_intent = p_payment_intent and tipo = 'pagamento';
  if not found then return 'PAGAMENTO_NAO_ENCONTRADO'; end if;
  select stripe_account_id into conta from public.agencias where id = pg.agencia_id;
  if conta is distinct from p_conta then return 'CONTA_DIFERENTE'; end if;
  insert into public.pagamentos (venda_id, agencia_id, tipo, valor, forma, origem, pago_em, stripe_payment_intent, observacao, registrado_por)
  values (pg.venda_id, pg.agencia_id, 'reembolso', round(p_valor, 2), pg.forma, 'stripe', (p_em at time zone 'America/Sao_Paulo')::date, p_ref, 'Reembolso feito no Stripe', null)
  on conflict (stripe_payment_intent) do nothing;
  return 'OK';
end $$;

-- Situação da conta conectada (account.updated ou consulta manual).
create or replace function public.atualizar_stripe_agencia(p_conta text, p_pronto boolean, p_pix boolean, p_cartao boolean) returns void
language sql security definer set search_path = public as $$
  update public.agencias set stripe_pronto = p_pronto, stripe_pix = p_pix, stripe_cartao = p_cartao, stripe_atualizado_em = now()
  where stripe_account_id = p_conta
$$;

do $$
declare f text;
begin
  foreach f in array array['registrar_pagamento_stripe(text, uuid, numeric, text, text, timestamptz)',
    'registrar_reembolso_stripe(text, text, text, numeric, timestamptz)', 'atualizar_stripe_agencia(text, boolean, boolean, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
