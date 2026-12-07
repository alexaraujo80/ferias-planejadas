-- =====================================================================
-- Férias Planejadas — Módulo Organizador (Fase 2)
-- CRM de viajantes (com consentimento LGPD), vendas de passagens,
-- parcelas da agência (carnê) e pagamentos registrados manualmente.
--
-- Execute DEPOIS de 005_organizador.sql: Supabase > SQL Editor > Run
-- Idempotente: pode ser executado de novo sem perder dados.
--
-- Quem faz o quê:
--   titular   tudo, inclusive excluir viajantes, vendas e pagamentos
--   vendedor  cadastra viajantes, registra vendas, pagamentos e parcelas, cancela vendas
--   leitura   só consulta
-- O status da venda (reservado, sinal pago, quitado, cancelado, reembolsado),
-- o valor pago e a baixa das parcelas são calculados pelo banco a partir dos pagamentos.
-- =====================================================================

-- ---------- 1. Tabelas ----------
create table if not exists public.viajantes (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null references public.agencias(id) on delete cascade,
  nome_completo text not null check (length(trim(nome_completo)) >= 3),
  cpf text check (cpf ~ '^[0-9]{11}$'),                 -- só dígitos
  data_nascimento date,
  telefone text,
  email text,
  rg text,
  contato_emergencia_nome text,
  contato_emergencia_tel text,
  restricao_alimentar text,
  acessibilidade text,
  observacoes text,
  responsavel_id uuid references public.viajantes(id) on delete set null,  -- para menores de idade
  lgpd_consentido_em timestamptz not null,               -- obrigatório: o cadastro só existe com consentimento
  lgpd_versao text not null default '2026-12',
  lgpd_registrado_por uuid default auth.uid(),
  origem text not null default 'manual' check (origem in ('manual', 'pagina_publica')),
  anonimizado_em timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, agencia_id)
);
create unique index if not exists viajantes_cpf_unico on public.viajantes (agencia_id, cpf) where cpf is not null;
create index if not exists viajantes_nome_idx on public.viajantes (agencia_id, lower(nome_completo));

create table if not exists public.vendas (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  viajante_id uuid not null,
  vendedor_id uuid default auth.uid() references auth.users(id) on delete set null,
  embarque_id uuid references public.excursao_embarques(id) on delete set null,
  poltrona integer check (poltrona > 0),
  valor_bruto numeric(12,2) not null check (valor_bruto >= 0),
  desconto numeric(12,2) not null default 0 check (desconto >= 0),
  valor_final numeric(12,2) generated always as (valor_bruto - desconto) stored,
  forma_prevista text check (forma_prevista in ('pix', 'cartao', 'dinheiro', 'transferencia', 'boleto', 'outro')),
  status text not null default 'reservado' check (status in ('reservado', 'sinal_pago', 'quitado', 'cancelado', 'reembolsado')),
  valor_pago numeric(12,2) not null default 0,           -- mantido pelo banco (pagamentos − reembolsos)
  cancelada_em timestamptz,
  motivo_cancelamento text,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (desconto <= valor_bruto),
  unique (id, agencia_id),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade,
  foreign key (viajante_id, agencia_id) references public.viajantes(id, agencia_id) on delete restrict
);
create index if not exists vendas_exc_idx on public.vendas (excursao_id);
create index if not exists vendas_viaj_idx on public.vendas (viajante_id);
create unique index if not exists vendas_viajante_ativo on public.vendas (excursao_id, viajante_id) where status not in ('cancelado', 'reembolsado');
create unique index if not exists vendas_poltrona_ativa on public.vendas (excursao_id, poltrona) where poltrona is not null and status not in ('cancelado', 'reembolsado');

create table if not exists public.parcelas (
  id uuid primary key default gen_random_uuid(),
  venda_id uuid not null,
  agencia_id uuid not null,
  numero integer not null check (numero > 0),
  valor numeric(12,2) not null check (valor > 0),
  vencimento date not null,
  status text not null default 'pendente' check (status in ('pendente', 'paga', 'cancelada')),
  paga_em date,
  unique (venda_id, numero),
  foreign key (venda_id, agencia_id) references public.vendas(id, agencia_id) on delete cascade
);
create index if not exists parcelas_venc_idx on public.parcelas (agencia_id, vencimento) where status = 'pendente';

create table if not exists public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  venda_id uuid not null,
  agencia_id uuid not null,
  tipo text not null default 'pagamento' check (tipo in ('pagamento', 'reembolso')),
  valor numeric(12,2) not null check (valor > 0),
  forma text not null check (forma in ('pix', 'cartao', 'dinheiro', 'transferencia', 'boleto', 'outro')),
  origem text not null default 'manual' check (origem in ('manual', 'stripe')),
  pago_em date not null default current_date,
  stripe_payment_intent text unique,                     -- Fase 3 (baixa automática)
  observacao text,
  registrado_por uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (venda_id, agencia_id) references public.vendas(id, agencia_id) on delete cascade
);
create index if not exists pagamentos_venda_idx on public.pagamentos (venda_id);

-- ---------- 2. Gatilhos de integridade ----------
do $$
declare t text;
begin
  foreach t in array array['viajantes', 'vendas'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s', t);
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

create or replace function public.fp_validar_viajante() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.agencia_id is distinct from old.agencia_id then raise exception 'SEM_PERMISSAO'; end if;
  if new.responsavel_id is not null then
    if new.responsavel_id = new.id then raise exception 'RESPONSAVEL_INVALIDO'; end if;
    if not exists (select 1 from public.viajantes where id = new.responsavel_id and agencia_id = new.agencia_id) then raise exception 'RESPONSAVEL_INVALIDO'; end if;
  end if;
  new.nome_completo := trim(new.nome_completo);
  new.email := nullif(lower(trim(new.email)), '');
  return new;
end $$;
drop trigger if exists validar_viajante on public.viajantes;
create trigger validar_viajante before insert or update on public.viajantes for each row execute function public.fp_validar_viajante();

-- Venda: plano com vendas, excursão aberta, lotação, poltrona e embarque válidos.
create or replace function public.fp_validar_venda() returns trigger
language plpgsql security definer set search_path = public as $$
declare e public.excursoes; n integer;
begin
  if tg_op = 'UPDATE' then
    if new.agencia_id is distinct from old.agencia_id or new.excursao_id is distinct from old.excursao_id
       or new.viajante_id is distinct from old.viajante_id then raise exception 'SEM_PERMISSAO'; end if;
  end if;
  select * into e from public.excursoes where id = new.excursao_id for update;  -- serializa vendas da mesma excursão
  if tg_op = 'INSERT' then
    if not coalesce((public.fp_limites_agencia(new.agencia_id)).pode_vender, false) then raise exception 'PLANO_SEM_VENDAS'; end if;
    if e.status in ('concluida', 'cancelada') then raise exception 'EXCURSAO_ENCERRADA'; end if;
    if e.capacidade_max is not null then
      select count(*) into n from public.vendas where excursao_id = new.excursao_id and status not in ('cancelado', 'reembolsado');
      if n >= e.capacidade_max then raise exception 'EXCURSAO_LOTADA'; end if;
    end if;
  end if;
  if new.poltrona is not null and e.capacidade_max is not null and new.poltrona > e.capacidade_max then raise exception 'POLTRONA_INVALIDA'; end if;
  if new.embarque_id is not null and not exists (select 1 from public.excursao_embarques where id = new.embarque_id and excursao_id = new.excursao_id) then
    raise exception 'EMBARQUE_INVALIDO';
  end if;
  return new;
end $$;
drop trigger if exists validar_venda on public.vendas;
create trigger validar_venda before insert or update on public.vendas for each row execute function public.fp_validar_venda();

-- Recalcula valor pago, baixa das parcelas (na ordem) e status da venda.
create or replace function public.fp_recalcular_venda(p_venda uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.vendas; liquido numeric; acum numeric := 0; r record; novo text; ultima date;
begin
  select * into v from public.vendas where id = p_venda for update;
  if not found then return; end if;
  select coalesce(sum(case when tipo = 'pagamento' then valor else -valor end), 0) into liquido from public.pagamentos where venda_id = p_venda;
  select max(pago_em) into ultima from public.pagamentos where venda_id = p_venda and tipo = 'pagamento';
  for r in select id, valor, paga_em from public.parcelas where venda_id = p_venda and status <> 'cancelada' order by numero loop
    acum := acum + r.valor;
    if liquido >= acum - 0.005 then
      update public.parcelas set status = 'paga', paga_em = coalesce(r.paga_em, ultima) where id = r.id;
    else
      update public.parcelas set status = 'pendente', paga_em = null where id = r.id;
    end if;
  end loop;
  novo := case
    when v.status in ('cancelado', 'reembolsado') then
      case when liquido <= 0.005 and exists (select 1 from public.pagamentos where venda_id = p_venda and tipo = 'reembolso') then 'reembolsado' else 'cancelado' end
    when liquido >= v.valor_final - 0.005 and (v.valor_final > 0 or liquido > 0) then 'quitado'
    when v.valor_final = 0 then 'quitado'
    when liquido > 0.005 then 'sinal_pago'
    else 'reservado' end;
  update public.vendas set valor_pago = liquido, status = novo where id = p_venda and (valor_pago is distinct from liquido or status is distinct from novo);
end $$;
revoke all on function public.fp_recalcular_venda(uuid) from public, anon, authenticated;

create or replace function public.fp_tg_recalcular() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.fp_recalcular_venda(coalesce(new.venda_id, old.venda_id));
  return null;
end $$;
create or replace function public.fp_tg_recalcular_venda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.fp_recalcular_venda(new.id);
  return null;
end $$;
drop trigger if exists recalc_pagamentos on public.pagamentos;
create trigger recalc_pagamentos after insert or update or delete on public.pagamentos for each row execute function public.fp_tg_recalcular();
drop trigger if exists recalc_parcelas on public.parcelas;
create trigger recalc_parcelas after insert or delete or update of valor, numero on public.parcelas for each row execute function public.fp_tg_recalcular();
drop trigger if exists recalc_venda on public.vendas;
create trigger recalc_venda after insert or update of valor_bruto, desconto on public.vendas for each row execute function public.fp_tg_recalcular_venda();

-- Pagamento: não passa do saldo; reembolso só em venda cancelada e até o valor pago.
create or replace function public.fp_validar_pagamento() returns trigger
language plpgsql security definer set search_path = public as $$
declare v public.vendas; liquido numeric;
begin
  if tg_op = 'UPDATE' then raise exception 'SEM_PERMISSAO'; end if;   -- pagamento não se edita: exclua e lance de novo
  select * into v from public.vendas where id = new.venda_id and agencia_id = new.agencia_id for update;
  if not found then raise exception 'SEM_PERMISSAO'; end if;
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
drop trigger if exists validar_pagamento on public.pagamentos;
create trigger validar_pagamento before insert or update on public.pagamentos for each row execute function public.fp_validar_pagamento();

-- ---------- 3. RLS ----------
create or replace function public.fp_pode_operar(p_agencia uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.fp_papel(p_agencia) in ('dono', 'vendedor'), false)
$$;
revoke all on function public.fp_pode_operar(uuid) from public, anon;
grant execute on function public.fp_pode_operar(uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['viajantes', 'vendas', 'parcelas', 'pagamentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists "ag_select" on public.%I', t);
    execute format('drop policy if exists "ag_insert" on public.%I', t);
    execute format('drop policy if exists "ag_update" on public.%I', t);
    execute format('drop policy if exists "ag_delete" on public.%I', t);
    execute format('create policy "ag_select" on public.%I for select to authenticated using (public.fp_papel(agencia_id) is not null)', t);
  end loop;
end $$;

-- Viajantes: titular e vendedor cadastram e editam; só o titular exclui.
create policy "ag_insert" on public.viajantes for insert to authenticated with check (public.fp_pode_operar(agencia_id));
create policy "ag_update" on public.viajantes for update to authenticated using (public.fp_pode_operar(agencia_id)) with check (public.fp_pode_operar(agencia_id));
create policy "ag_delete" on public.viajantes for delete to authenticated using (public.fp_papel(agencia_id) = 'dono');
grant insert (agencia_id, nome_completo, cpf, data_nascimento, telefone, email, rg, contato_emergencia_nome, contato_emergencia_tel,
              restricao_alimentar, acessibilidade, observacoes, responsavel_id, lgpd_consentido_em, lgpd_versao, origem)
  on public.viajantes to authenticated;
grant update (nome_completo, cpf, data_nascimento, telefone, email, rg, contato_emergencia_nome, contato_emergencia_tel,
              restricao_alimentar, acessibilidade, observacoes, responsavel_id)
  on public.viajantes to authenticated;
grant delete on public.viajantes to authenticated;

-- Vendas: titular e vendedor registram e editam; status e valor pago são do banco; só o titular exclui.
create policy "ag_insert" on public.vendas for insert to authenticated with check (public.fp_pode_operar(agencia_id));
create policy "ag_update" on public.vendas for update to authenticated using (public.fp_pode_operar(agencia_id)) with check (public.fp_pode_operar(agencia_id));
create policy "ag_delete" on public.vendas for delete to authenticated using (public.fp_papel(agencia_id) = 'dono');
grant insert (excursao_id, agencia_id, viajante_id, embarque_id, poltrona, valor_bruto, desconto, forma_prevista, observacoes) on public.vendas to authenticated;
grant update (embarque_id, poltrona, valor_bruto, desconto, forma_prevista, observacoes) on public.vendas to authenticated;
grant delete on public.vendas to authenticated;

-- Parcelas: só pela função gerar_parcelas (a baixa é automática).
-- Pagamentos: titular e vendedor lançam; não se editam; só o titular exclui.
create policy "ag_insert" on public.pagamentos for insert to authenticated with check (public.fp_pode_operar(agencia_id) and origem = 'manual');
create policy "ag_delete" on public.pagamentos for delete to authenticated using (public.fp_papel(agencia_id) = 'dono' and origem = 'manual');
grant insert (venda_id, agencia_id, tipo, valor, forma, pago_em, observacao) on public.pagamentos to authenticated;
grant delete on public.pagamentos to authenticated;

-- Resumo por excursão (respeita a RLS de quem consulta).
create or replace view public.excursoes_resumo with (security_invoker = true) as
  select e.id, e.agencia_id,
    count(v.id) filter (where v.status not in ('cancelado', 'reembolsado'))::integer as vendidos,
    coalesce(sum(v.valor_final) filter (where v.status not in ('cancelado', 'reembolsado')), 0) as total_vendido,
    coalesce(sum(v.valor_pago) filter (where v.status not in ('cancelado', 'reembolsado')), 0) as total_recebido
  from public.excursoes e left join public.vendas v on v.excursao_id = e.id
  group by e.id, e.agencia_id;
revoke all on public.excursoes_resumo from anon;
grant select on public.excursoes_resumo to authenticated;

-- ---------- 4. Funções ----------
-- Gera (ou refaz) o plano de parcelas: entrada opcional + parcelas mensais iguais (centavos na última).
-- Os pagamentos já lançados continuam valendo e quitam as primeiras parcelas.
create or replace function public.gerar_parcelas(p_venda uuid, p_qtd integer, p_primeiro date, p_entrada numeric default null) returns void
language plpgsql security definer set search_path = public as $$
declare v public.vendas; resto numeric; n integer; base numeric; off integer := 0; i integer;
begin
  select * into v from public.vendas where id = p_venda for update;
  if not found or not public.fp_pode_operar(v.agencia_id) then raise exception 'SEM_PERMISSAO'; end if;
  if v.status in ('cancelado', 'reembolsado') then raise exception 'VENDA_CANCELADA'; end if;
  if p_qtd is null or p_qtd < 1 or p_qtd > 24 then raise exception 'PARCELAS_INVALIDAS'; end if;
  if p_primeiro is null then raise exception 'PARCELAS_INVALIDAS'; end if;
  delete from public.parcelas where venda_id = p_venda;
  if v.valor_final <= 0 then perform public.fp_recalcular_venda(p_venda); return; end if;
  resto := v.valor_final; n := p_qtd;
  if coalesce(p_entrada, 0) > 0 and p_qtd > 1 then
    if p_entrada >= v.valor_final then raise exception 'PARCELAS_INVALIDAS'; end if;
    insert into public.parcelas (venda_id, agencia_id, numero, valor, vencimento) values (p_venda, v.agencia_id, 1, round(p_entrada, 2), p_primeiro);
    resto := v.valor_final - round(p_entrada, 2); n := p_qtd - 1; off := 1;
  end if;
  base := floor(resto * 100 / n) / 100;
  for i in 1..n loop
    insert into public.parcelas (venda_id, agencia_id, numero, valor, vencimento)
    values (p_venda, v.agencia_id, off + i, case when i = n then resto - base * (n - 1) else base end, (p_primeiro + make_interval(months => off + i - 1))::date);
  end loop;
  perform public.fp_recalcular_venda(p_venda);
end $$;

-- Cancela a venda: libera a vaga e a poltrona e cancela as parcelas em aberto.
-- O que já foi pago fica registrado; o reembolso é lançado como pagamento do tipo "reembolso".
create or replace function public.cancelar_venda(p_venda uuid, p_motivo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v public.vendas;
begin
  select * into v from public.vendas where id = p_venda for update;
  if not found or not public.fp_pode_operar(v.agencia_id) then raise exception 'SEM_PERMISSAO'; end if;
  if v.status in ('cancelado', 'reembolsado') then return; end if;
  update public.vendas set status = 'cancelado', cancelada_em = now(), motivo_cancelamento = nullif(trim(p_motivo), '') where id = p_venda;
  update public.parcelas set status = 'cancelada' where venda_id = p_venda and status = 'pendente';
  perform public.fp_recalcular_venda(p_venda);
end $$;

-- LGPD: apaga os dados pessoais e mantém só o registro das vendas (para a contabilidade).
create or replace function public.anonimizar_viajante(p_viajante uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ag uuid;
begin
  select agencia_id into ag from public.viajantes where id = p_viajante;
  if ag is null or public.fp_papel(ag) is distinct from 'dono' then raise exception 'SEM_PERMISSAO'; end if;
  update public.viajantes set nome_completo = 'Viajante removido (LGPD)', cpf = null, data_nascimento = null, telefone = null, email = null,
    rg = null, contato_emergencia_nome = null, contato_emergencia_tel = null, restricao_alimentar = null, acessibilidade = null,
    observacoes = null, responsavel_id = null, anonimizado_em = now()
  where id = p_viajante;
  update public.viajantes set responsavel_id = null where responsavel_id = p_viajante;
end $$;

do $$
declare f text;
begin
  foreach f in array array['gerar_parcelas(uuid, integer, date, numeric)', 'cancelar_venda(uuid, text)', 'anonimizar_viajante(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
