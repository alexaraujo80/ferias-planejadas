-- =====================================================================
-- Férias Planejadas — Módulo Organizador de Excursões (Fase 1)
-- Agências e equipe, excursões, pontos de embarque, cotações de veículo e
-- hospedagem e outros custos. Os cálculos (ponto de equilíbrio, lucro) ficam
-- no app; o banco guarda os fatos e garante quem vê o quê.
--
-- Execute DEPOIS de schema.sql, 002, 003 e 004: Supabase > SQL Editor > Run
-- Idempotente: pode ser executado de novo sem perder dados.
--
-- Papéis na agência:
--   dono      titular da agência e da assinatura; vê e altera tudo
--   vendedor  vê excursões e embarques; NÃO vê cotações, custos nem lucro
--   leitura   só consulta excursões e embarques
-- (Fase 2: o vendedor passa a registrar viajantes e vendas.)
-- =====================================================================

-- ---------- 1. Planos Organizador e Agência ----------
alter table public.plan_limits add column if not exists max_excursoes_ativas integer;   -- null = sem limite
alter table public.plan_limits add column if not exists max_membros_agencia integer;    -- inclui o dono
alter table public.plan_limits add column if not exists pode_vender boolean not null default false;
alter table public.plan_limits add column if not exists marca_propria boolean not null default false;

-- Os novos planos incluem tudo do Família.
insert into public.plan_limits (plan, name, sort, max_active_trips, max_quotes_per_trip, max_programs, max_memberships_per_program,
  can_edit_weights, can_import_csv, max_members_per_trip, storage_mb, can_routes, description,
  max_excursoes_ativas, max_membros_agencia, pode_vender, marca_propria) values
  ('organizador', 'Organizador', 4, null, null, null, null, true, true, 6, 2048, true, 'Excursões com ponto de equilíbrio, vendas e equipe pequena', 5, 2, true, false),
  ('agencia',     'Agência',     5, null, null, null, null, true, true, 6, 5120, true, 'Excursões ilimitadas, equipe e marca própria', null, 5, true, true)
on conflict (plan) do update set
  name = excluded.name, sort = excluded.sort, max_active_trips = excluded.max_active_trips,
  max_quotes_per_trip = excluded.max_quotes_per_trip, max_programs = excluded.max_programs,
  max_memberships_per_program = excluded.max_memberships_per_program, can_edit_weights = excluded.can_edit_weights,
  can_import_csv = excluded.can_import_csv, max_members_per_trip = excluded.max_members_per_trip,
  storage_mb = excluded.storage_mb, can_routes = excluded.can_routes, description = excluded.description,
  max_excursoes_ativas = excluded.max_excursoes_ativas, max_membros_agencia = excluded.max_membros_agencia,
  pode_vender = excluded.pode_vender, marca_propria = excluded.marca_propria;

-- Planos pessoais: 1 excursão em planejamento (cotações e ponto de equilíbrio), sem equipe e sem vendas.
update public.plan_limits set max_excursoes_ativas = 1, max_membros_agencia = 1, pode_vender = false, marca_propria = false
 where plan in ('free', 'viajante', 'familia');

-- Plano efetivo: os planos de organizador vêm antes do teste Família (são mais completos).
create or replace function public.effective_plan(p public.profiles) returns text
language sql stable set search_path = public as $$
  select case
    when p.plan in ('organizador', 'agencia') and (
           p.subscription_status in ('active', 'trialing')
        or (p.subscription_status = 'past_due' and coalesce(p.current_period_end, now()) + interval '7 days' > now())
        or (p.subscription_status = 'pago_unico' and p.current_period_end > now())) then p.plan
    when p.trial_ends_at is not null and p.trial_ends_at > now() then 'familia'
    when p.subscription_status in ('active', 'trialing') and p.plan in ('viajante', 'familia') then p.plan
    when p.subscription_status = 'past_due' and p.plan in ('viajante', 'familia')
         and coalesce(p.current_period_end, now()) + interval '7 days' > now() then p.plan
    when p.subscription_status = 'pago_unico' and p.current_period_end > now() then p.plan
    else 'free'
  end
$$;

-- Catálogo da página de planos passa a incluir os planos de organizador.
create or replace function public.get_my_plan() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'plan', public.effective_plan(p),
    'paid_plan', p.plan,
    'status', p.subscription_status,
    'interval', p.billing_interval,
    'trial_ends_at', p.trial_ends_at,
    'current_period_end', p.current_period_end,
    'cancel_at_period_end', p.cancel_at_period_end,
    'has_customer', p.stripe_customer_id is not null,
    'limits', (select to_jsonb(l) from public.plan_limits l where l.plan = public.effective_plan(p)),
    'catalog', (select jsonb_agg(to_jsonb(l) order by l.sort) from public.plan_limits l where l.plan in ('free', 'viajante', 'familia', 'organizador', 'agencia'))
  )
  from public.profiles p where p.id = auth.uid()
$$;
revoke all on function public.get_my_plan() from public, anon;
grant execute on function public.get_my_plan() to authenticated;

-- ---------- 2. Tabelas ----------
create table if not exists public.agencias (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 120),
  slug text not null unique,
  documento text,
  telefone text,
  email text,
  cadastur text,
  cor_primaria text,
  logo_url text,
  regras_decisao jsonb not null default '{"fechar_veiculo_pct_pe":70,"fechar_veiculo_dias_antes":30,"fechar_hospedagem_pct_pe":80,"aviso_validade_cotacao_dias":5,"aviso_sinal_dias":3,"quitacao_dias_antes":15}'::jsonb,
  dono_id uuid not null references auth.users(id) on delete cascade,  -- titular: o plano dele vale para a agência
  teste_ate timestamptz,                                              -- teste de 14 dias do plano Agência
  stripe_account_id text,                                             -- Fase 3 (Stripe Connect)
  stripe_pronto boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists agencias_um_por_dono on public.agencias (dono_id);

create table if not exists public.agencia_membros (
  agencia_id uuid not null references public.agencias(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null check (papel in ('dono', 'vendedor', 'leitura')),
  convidado_por uuid,
  created_at timestamptz not null default now(),
  primary key (agencia_id, user_id)
);
create index if not exists agencia_membros_user_idx on public.agencia_membros (user_id);

create table if not exists public.agencia_convites (
  token uuid primary key default gen_random_uuid(),
  agencia_id uuid not null references public.agencias(id) on delete cascade,
  papel text not null check (papel in ('vendedor', 'leitura')),
  email text,
  created_at timestamptz not null default now(),
  expira_em timestamptz not null default (now() + interval '7 days'),
  aceito_por uuid references auth.users(id) on delete set null,
  aceito_em timestamptz,
  revogado boolean not null default false
);
create index if not exists agencia_convites_ag_idx on public.agencia_convites (agencia_id);

create table if not exists public.excursoes (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null references public.agencias(id) on delete cascade,
  titulo text not null check (length(trim(titulo)) between 2 and 140),
  destino text,
  data_ida date,
  data_volta date,
  roteiro_resumo text,
  descricao_publica text,
  preco_passageiro numeric(12,2) check (preco_passageiro >= 0),
  capacidade_max integer check (capacidade_max > 0),
  status text not null default 'planejamento'
    check (status in ('planejamento', 'vendas_abertas', 'confirmada', 'em_andamento', 'concluida', 'cancelada')),
  vendidos_informados integer not null default 0 check (vendidos_informados >= 0),  -- até a Fase 2 (vendas)
  taxa_pagamento_pct numeric(5,2) not null default 0 check (taxa_pagamento_pct between 0 and 100),
  impostos_pct numeric(5,2) not null default 0 check (impostos_pct between 0 and 100),
  comissao_pct numeric(5,2) not null default 0 check (comissao_pct between 0 and 100),
  slug text,
  publicada boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (data_volta is null or data_ida is null or data_volta >= data_ida),
  unique (id, agencia_id)
);
create index if not exists excursoes_ag_idx on public.excursoes (agencia_id, data_ida);

create table if not exists public.excursao_embarques (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  local text not null check (length(trim(local)) > 0),
  endereco text,
  horario time,
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);
create index if not exists embarques_exc_idx on public.excursao_embarques (excursao_id);

create table if not exists public.cotacoes_veiculo (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  tipo text not null check (tipo in ('van', 'micro', 'onibus', 'outro')),
  descricao text,
  capacidade integer not null check (capacidade > 0),
  valor_total numeric(12,2) not null check (valor_total >= 0),
  fornecedor text,
  contato text,
  validade date,
  sinal_valor numeric(12,2) check (sinal_valor >= 0),
  sinal_prazo date,
  observacoes text,
  escolhida boolean not null default false,
  status text not null default 'aberta' check (status in ('aberta', 'fechada', 'descartada')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);
create index if not exists cot_veiculo_exc_idx on public.cotacoes_veiculo (excursao_id);
create unique index if not exists cot_veiculo_uma_escolhida on public.cotacoes_veiculo (excursao_id) where escolhida;

create table if not exists public.cotacoes_hospedagem (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  fornecedor text not null check (length(trim(fornecedor)) > 0),
  cidade text,
  diarias integer not null default 1 check (diarias > 0),
  validade date,
  sinal_valor numeric(12,2) check (sinal_valor >= 0),
  sinal_prazo date,
  politica_cancelamento text,
  observacoes text,
  escolhida boolean not null default false,
  status text not null default 'aberta' check (status in ('aberta', 'fechada', 'descartada')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, agencia_id),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);
create index if not exists cot_hosp_exc_idx on public.cotacoes_hospedagem (excursao_id);
create unique index if not exists cot_hosp_uma_escolhida on public.cotacoes_hospedagem (excursao_id) where escolhida;

create table if not exists public.hospedagem_quartos (
  id uuid primary key default gen_random_uuid(),
  cotacao_id uuid not null,
  agencia_id uuid not null,
  tipo_quarto text not null check (length(trim(tipo_quarto)) > 0),
  capacidade integer not null check (capacidade > 0),
  quantidade_disponivel integer check (quantidade_disponivel >= 0),
  modo_preco text not null default 'por_quarto' check (modo_preco in ('por_quarto', 'por_pessoa')),
  valor_diaria numeric(12,2) not null check (valor_diaria >= 0),
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (cotacao_id, agencia_id) references public.cotacoes_hospedagem(id, agencia_id) on delete cascade
);
create index if not exists quartos_cot_idx on public.hospedagem_quartos (cotacao_id);

create table if not exists public.custos_extras (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  categoria text not null check (categoria in ('guia', 'ingresso', 'alimentacao', 'seguro', 'taxa', 'brinde', 'fixo', 'outro')),
  descricao text,
  valor numeric(12,2) not null check (valor >= 0),
  base text not null default 'total' check (base in ('total', 'por_passageiro')),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);
create index if not exists custos_exc_idx on public.custos_extras (excursao_id);

-- ---------- 3. Gatilhos ----------
do $$
declare t text;
begin
  foreach t in array array['agencias', 'excursoes', 'cotacoes_veiculo', 'cotacoes_hospedagem', 'custos_extras'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s', t);
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Um registro nunca muda de agência (nem de excursão/cotação).
create or replace function public.fp_imutavel() returns trigger language plpgsql as $$
begin
  if new.agencia_id is distinct from old.agencia_id then raise exception 'SEM_PERMISSAO'; end if;
  if tg_table_name = 'hospedagem_quartos' then
    if new.cotacao_id is distinct from old.cotacao_id then raise exception 'SEM_PERMISSAO'; end if;
  elsif tg_table_name <> 'excursoes' then
    if new.excursao_id is distinct from old.excursao_id then raise exception 'SEM_PERMISSAO'; end if;
  end if;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['excursoes', 'excursao_embarques', 'cotacoes_veiculo', 'cotacoes_hospedagem', 'hospedagem_quartos', 'custos_extras'] loop
    execute format('drop trigger if exists imutavel_%1$s on public.%1$s', t);
    execute format('create trigger imutavel_%1$s before update on public.%1$s for each row execute function public.fp_imutavel()', t);
  end loop;
end $$;

-- ---------- 4. Papel e plano da agência ----------
create or replace function public.fp_papel(p_agencia uuid) returns text
language sql stable security definer set search_path = public as $$
  select papel from public.agencia_membros where agencia_id = p_agencia and user_id = auth.uid()
$$;

-- Plano da agência = plano do titular (Organizador/Agência), ou o teste de 14 dias, ou o Gratuito.
create or replace function public.fp_plano_agencia(p_agencia uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when x.pl in ('organizador', 'agencia') then x.pl
    when a.teste_ate is not null and a.teste_ate > now() then 'agencia'
    else 'free'
  end
  from public.agencias a
  left join lateral (select public.effective_plan(p) as pl from public.profiles p where p.id = a.dono_id) x on true
  where a.id = p_agencia
$$;

create or replace function public.fp_limites_agencia(p_agencia uuid) returns public.plan_limits
language sql stable security definer set search_path = public as $$
  select l.* from public.plan_limits l where l.plan = coalesce(public.fp_plano_agencia(p_agencia), 'free')
$$;

revoke all on function public.fp_plano_agencia(uuid) from public, anon;
revoke all on function public.fp_limites_agencia(uuid) from public, anon;
revoke all on function public.fp_papel(uuid) from public, anon;
grant execute on function public.fp_papel(uuid) to authenticated;
grant execute on function public.fp_plano_agencia(uuid) to authenticated;
grant execute on function public.fp_limites_agencia(uuid) to authenticated;

-- Limites: só impedem CRIAR acima do limite; nada existente é apagado ou bloqueado para leitura.
create or replace function public.fp_limite_excursoes() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim public.plan_limits; n integer;
begin
  lim := public.fp_limites_agencia(new.agencia_id);
  -- Sem vendas no plano: a excursão fica em planejamento (ou cancelada).
  if not coalesce(lim.pode_vender, false) and new.status not in ('planejamento', 'cancelada')
     and (tg_op = 'INSERT' or new.status is distinct from old.status) then
    raise exception 'PLANO_SO_PLANEJAMENTO';
  end if;
  if lim.max_excursoes_ativas is null or new.status in ('concluida', 'cancelada') then return new; end if;
  if tg_op = 'UPDATE' and old.status not in ('concluida', 'cancelada') then return new; end if;  -- já contava como ativa
  select count(*) into n from public.excursoes e
   where e.agencia_id = new.agencia_id and e.id <> new.id and e.status not in ('concluida', 'cancelada');
  if n >= lim.max_excursoes_ativas then raise exception 'LIMITE_EXCURSOES'; end if;
  return new;
end $$;
drop trigger if exists limite_excursoes on public.excursoes;
create trigger limite_excursoes before insert or update on public.excursoes for each row execute function public.fp_limite_excursoes();

-- ---------- 5. RLS ----------
do $$
declare t text;
begin
  foreach t in array array['agencias', 'agencia_membros', 'agencia_convites', 'excursoes', 'excursao_embarques',
                           'cotacoes_veiculo', 'cotacoes_hospedagem', 'hospedagem_quartos', 'custos_extras'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists "ag_select" on public.%I', t);
    execute format('drop policy if exists "ag_insert" on public.%I', t);
    execute format('drop policy if exists "ag_update" on public.%I', t);
    execute format('drop policy if exists "ag_delete" on public.%I', t);
  end loop;
end $$;

-- Agência: membros leem; o dono altera os dados cadastrais (titular, teste e Stripe ficam bloqueados).
create policy "ag_select" on public.agencias for select to authenticated using (public.fp_papel(id) is not null);
create policy "ag_update" on public.agencias for update to authenticated using (public.fp_papel(id) = 'dono') with check (public.fp_papel(id) = 'dono');
revoke insert, update, delete on public.agencias from authenticated;
grant select on public.agencias to authenticated;
grant update (nome, documento, telefone, email, cadastur, cor_primaria, logo_url, regras_decisao) on public.agencias to authenticated;

-- Equipe e convites: leitura pela RLS; alterações só pelas funções da seção 6.
create policy "ag_select" on public.agencia_membros for select to authenticated using (public.fp_papel(agencia_id) is not null);
create policy "ag_select" on public.agencia_convites for select to authenticated using (public.fp_papel(agencia_id) = 'dono');
revoke insert, update, delete on public.agencia_membros, public.agencia_convites from authenticated;
grant select on public.agencia_membros, public.agencia_convites to authenticated;

-- Excursões e embarques: toda a equipe lê; o dono cria, altera e exclui.
do $$
declare t text;
begin
  foreach t in array array['excursoes', 'excursao_embarques'] loop
    execute format('create policy "ag_select" on public.%I for select to authenticated using (public.fp_papel(agencia_id) is not null)', t);
    execute format('create policy "ag_insert" on public.%I for insert to authenticated with check (public.fp_papel(agencia_id) = ''dono'')', t);
    execute format('create policy "ag_update" on public.%I for update to authenticated using (public.fp_papel(agencia_id) = ''dono'') with check (public.fp_papel(agencia_id) = ''dono'')', t);
    execute format('create policy "ag_delete" on public.%I for delete to authenticated using (public.fp_papel(agencia_id) = ''dono'')', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Cotações e custos: só o dono vê e altera (o vendedor não enxerga custos nem margem).
do $$
declare t text;
begin
  foreach t in array array['cotacoes_veiculo', 'cotacoes_hospedagem', 'hospedagem_quartos', 'custos_extras'] loop
    execute format('create policy "ag_select" on public.%I for select to authenticated using (public.fp_papel(agencia_id) = ''dono'')', t);
    execute format('create policy "ag_insert" on public.%I for insert to authenticated with check (public.fp_papel(agencia_id) = ''dono'')', t);
    execute format('create policy "ag_update" on public.%I for update to authenticated using (public.fp_papel(agencia_id) = ''dono'') with check (public.fp_papel(agencia_id) = ''dono'')', t);
    execute format('create policy "ag_delete" on public.%I for delete to authenticated using (public.fp_papel(agencia_id) = ''dono'')', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------- 6. Funções da agência ----------
-- Cria a agência do usuário (uma por titular). A primeira agência ganha 14 dias do plano Agência.
create or replace function public.criar_agencia(p_nome text, p_documento text default null, p_telefone text default null, p_email text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_base text; v_slug text; i integer := 0;
begin
  if auth.uid() is null then raise exception 'SEM_PERMISSAO'; end if;
  if exists (select 1 from public.agencias where dono_id = auth.uid()) then raise exception 'JA_TEM_AGENCIA'; end if;
  if length(trim(coalesce(p_nome, ''))) < 2 then raise exception 'NOME_INVALIDO'; end if;
  v_base := trim(both '-' from regexp_replace(lower(translate(trim(p_nome),
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn')), '[^a-z0-9]+', '-', 'g'));
  v_base := left(coalesce(nullif(v_base, ''), 'agencia'), 48);
  v_slug := v_base;
  while exists (select 1 from public.agencias where slug = v_slug) loop
    i := i + 1; v_slug := v_base || '-' || substr(md5(random()::text), 1, 4);
    if i > 20 then raise exception 'ERRO_SLUG'; end if;
  end loop;
  insert into public.agencias (nome, slug, documento, telefone, email, dono_id, teste_ate)
  values (trim(p_nome), v_slug, nullif(trim(p_documento), ''), nullif(trim(p_telefone), ''), nullif(trim(p_email), ''), auth.uid(), now() + interval '14 days')
  returning id into v_id;
  insert into public.agencia_membros (agencia_id, user_id, papel) values (v_id, auth.uid(), 'dono');
  return v_id;
end $$;

-- Agências de que o usuário participa, com papel, plano efetivo e limites.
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
    'excursoes_ativas', (select count(*) from public.excursoes e where e.agencia_id = a.id and e.status not in ('concluida', 'cancelada'))
  ) order by (m.papel = 'dono') desc, a.nome), '[]'::jsonb)
  from public.agencia_membros m join public.agencias a on a.id = m.agencia_id
  where m.user_id = auth.uid()
$$;

-- Equipe (e-mails) e convites pendentes (estes só para o dono).
create or replace function public.equipe_agencia(p_agencia uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.fp_papel(p_agencia) is null then null else jsonb_build_object(
    'membros', (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', u.email, 'papel', m.papel, 'desde', m.created_at)
                order by (m.papel = 'dono') desc, m.created_at), '[]'::jsonb)
                from public.agencia_membros m join auth.users u on u.id = m.user_id where m.agencia_id = p_agencia),
    'convites', case when public.fp_papel(p_agencia) = 'dono' then
                (select coalesce(jsonb_agg(jsonb_build_object('token', c.token, 'papel', c.papel, 'email', c.email, 'expira_em', c.expira_em) order by c.created_at), '[]'::jsonb)
                 from public.agencia_convites c where c.agencia_id = p_agencia and c.aceito_por is null and not c.revogado and c.expira_em > now())
                else '[]'::jsonb end
  ) end
$$;

create or replace function public.criar_convite_agencia(p_agencia uuid, p_papel text, p_email text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare lim public.plan_limits; n integer; tok uuid;
begin
  if public.fp_papel(p_agencia) is distinct from 'dono' then raise exception 'SEM_PERMISSAO'; end if;
  if p_papel not in ('vendedor', 'leitura') then raise exception 'PAPEL_INVALIDO'; end if;
  lim := public.fp_limites_agencia(p_agencia);
  select count(*) into n from public.agencia_membros where agencia_id = p_agencia;
  n := n + (select count(*) from public.agencia_convites where agencia_id = p_agencia and aceito_por is null and not revogado and expira_em > now());
  if lim.max_membros_agencia is not null and n >= lim.max_membros_agencia then raise exception 'LIMITE_MEMBROS_AGENCIA'; end if;
  insert into public.agencia_convites (agencia_id, papel, email) values (p_agencia, p_papel, nullif(lower(trim(p_email)), '')) returning token into tok;
  return tok;
end $$;

create or replace function public.aceitar_convite_agencia(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv public.agencia_convites; lim public.plan_limits; n integer;
begin
  if auth.uid() is null then raise exception 'SEM_PERMISSAO'; end if;
  select * into inv from public.agencia_convites where token = p_token for update;
  if not found or inv.revogado then raise exception 'CONVITE_INVALIDO'; end if;
  if inv.aceito_por is not null and inv.aceito_por <> auth.uid() then raise exception 'CONVITE_USADO'; end if;
  if inv.aceito_por is null and inv.expira_em < now() then raise exception 'CONVITE_EXPIRADO'; end if;
  if not exists (select 1 from public.agencia_membros where agencia_id = inv.agencia_id and user_id = auth.uid()) then
    lim := public.fp_limites_agencia(inv.agencia_id);
    select count(*) into n from public.agencia_membros where agencia_id = inv.agencia_id;
    if lim.max_membros_agencia is not null and n >= lim.max_membros_agencia then raise exception 'LIMITE_MEMBROS_AGENCIA'; end if;
    insert into public.agencia_membros (agencia_id, user_id, papel, convidado_por)
    values (inv.agencia_id, auth.uid(), inv.papel, (select dono_id from public.agencias where id = inv.agencia_id));
  end if;
  update public.agencia_convites set aceito_por = auth.uid(), aceito_em = coalesce(aceito_em, now()) where token = p_token;
  return jsonb_build_object('agencia_id', inv.agencia_id, 'papel', inv.papel,
    'nome', (select nome from public.agencias where id = inv.agencia_id));
end $$;

create or replace function public.alterar_papel_agencia(p_agencia uuid, p_user uuid, p_papel text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.fp_papel(p_agencia) is distinct from 'dono' then raise exception 'SEM_PERMISSAO'; end if;
  if p_papel not in ('vendedor', 'leitura') then raise exception 'PAPEL_INVALIDO'; end if;
  update public.agencia_membros set papel = p_papel where agencia_id = p_agencia and user_id = p_user and papel <> 'dono';
end $$;

-- O dono remove alguém; qualquer membro (exceto o dono) pode sair sozinho.
create or replace function public.remover_membro_agencia(p_agencia uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() <> p_user and public.fp_papel(p_agencia) is distinct from 'dono' then raise exception 'SEM_PERMISSAO'; end if;
  delete from public.agencia_membros where agencia_id = p_agencia and user_id = p_user and papel <> 'dono';
end $$;

create or replace function public.revogar_convite_agencia(p_token uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.agencia_convites c set revogado = true
   where c.token = p_token and c.aceito_por is null and public.fp_papel(c.agencia_id) = 'dono';
end $$;

-- Marca (ou desmarca) a cotação escolhida, desmarcando as outras da mesma excursão.
create or replace function public.escolher_cotacao(p_tipo text, p_id uuid, p_escolher boolean default true) returns void
language plpgsql security definer set search_path = public as $$
declare v_exc uuid; v_ag uuid;
begin
  if p_tipo = 'veiculo' then
    select excursao_id, agencia_id into v_exc, v_ag from public.cotacoes_veiculo where id = p_id;
  elsif p_tipo = 'hospedagem' then
    select excursao_id, agencia_id into v_exc, v_ag from public.cotacoes_hospedagem where id = p_id;
  else raise exception 'TIPO_INVALIDO'; end if;
  if v_ag is null or public.fp_papel(v_ag) is distinct from 'dono' then raise exception 'SEM_PERMISSAO'; end if;
  if p_tipo = 'veiculo' then
    update public.cotacoes_veiculo set escolhida = false where excursao_id = v_exc and escolhida and id <> p_id;
    update public.cotacoes_veiculo set escolhida = p_escolher, status = case when p_escolher and status = 'descartada' then 'aberta' else status end where id = p_id;
  else
    update public.cotacoes_hospedagem set escolhida = false where excursao_id = v_exc and escolhida and id <> p_id;
    update public.cotacoes_hospedagem set escolhida = p_escolher, status = case when p_escolher and status = 'descartada' then 'aberta' else status end where id = p_id;
  end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array['criar_agencia(text, text, text, text)', 'minhas_agencias()', 'equipe_agencia(uuid)',
    'criar_convite_agencia(uuid, text, text)', 'aceitar_convite_agencia(uuid)', 'alterar_papel_agencia(uuid, uuid, text)',
    'remover_membro_agencia(uuid, uuid)', 'revogar_convite_agencia(uuid)', 'escolher_cotacao(text, uuid, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
