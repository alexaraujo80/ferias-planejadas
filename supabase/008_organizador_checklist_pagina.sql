-- =====================================================================
-- Férias Planejadas — Módulo Organizador (Fase 4)
-- Checklist "pronta para viajar" (com modelos), alertas dispensados,
-- fotos e página pública da excursão com reserva online.
--
-- Execute DEPOIS de 007_organizador_pagamentos.sql. Idempotente.
-- =====================================================================

-- ---------- 1. Checklist ----------
create table if not exists public.checklist_itens (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  titulo text not null check (length(trim(titulo)) between 2 and 200),
  categoria text not null default 'geral' check (categoria in ('transporte', 'hospedagem', 'passageiros', 'financeiro', 'comunicacao', 'documentos', 'geral')),
  chave_auto text,                       -- itens verificados pelo app (ex.: cadastros_completos)
  status text not null default 'pendente' check (status in ('pendente', 'ok', 'na')),
  prazo date,
  observacao text,
  ordem integer not null default 0,
  atualizado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);
create index if not exists checklist_exc_idx on public.checklist_itens (excursao_id, ordem);

create table if not exists public.checklist_modelos (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null references public.agencias(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 2 and 80),
  itens jsonb not null default '[]'::jsonb,       -- [{titulo, categoria, chave_auto}]
  padrao boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists checklist_modelo_padrao on public.checklist_modelos (agencia_id) where padrao;

-- ---------- 2. Alertas dispensados ----------
create table if not exists public.alertas_dispensados (
  excursao_id uuid not null,
  agencia_id uuid not null,
  chave text not null,
  ate timestamptz not null,
  por uuid default auth.uid(),
  primary key (excursao_id, chave),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);

-- ---------- 3. Página pública e reservas ----------
alter table public.excursoes add column if not exists sinal_publico numeric(12,2) check (sinal_publico >= 0);
alter table public.excursoes add column if not exists reserva_horas integer not null default 48 check (reserva_horas between 1 and 720);
alter table public.excursoes add column if not exists publicada_em timestamptz;
create unique index if not exists excursoes_slug_unico on public.excursoes (agencia_id, slug) where slug is not null;

alter table public.vendas add column if not exists origem text not null default 'manual';
alter table public.vendas drop constraint if exists vendas_origem_check;
alter table public.vendas add constraint vendas_origem_check check (origem in ('manual', 'pagina_publica'));
alter table public.vendas add column if not exists reserva_expira_em timestamptz;

create table if not exists public.excursao_fotos (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  caminho text not null,                 -- <agencia_id>/<excursao_id>/<arquivo> no bucket excursao-fotos
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);
create index if not exists fotos_exc_idx on public.excursao_fotos (excursao_id, ordem);

do $$
declare t text;
begin
  foreach t in array array['checklist_itens', 'checklist_modelos', 'alertas_dispensados', 'excursao_fotos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "ag_select" on public.%I', t);
    execute format('drop policy if exists "ag_insert" on public.%I', t);
    execute format('drop policy if exists "ag_update" on public.%I', t);
    execute format('drop policy if exists "ag_delete" on public.%I', t);
    execute format('create policy "ag_select" on public.%I for select to authenticated using (public.fp_papel(agencia_id) is not null)', t);
  end loop;
end $$;
-- Checklist e alertas: titular e vendedor. Modelos e fotos: só o titular.
do $$
declare t text; quem text;
begin
  foreach t in array array['checklist_itens', 'alertas_dispensados', 'checklist_modelos', 'excursao_fotos'] loop
    quem := case when t in ('checklist_itens', 'alertas_dispensados') then 'public.fp_pode_operar(agencia_id)' else 'public.fp_papel(agencia_id) = ''dono''' end;
    execute format('create policy "ag_insert" on public.%I for insert to authenticated with check (%s)', t, quem);
    execute format('create policy "ag_update" on public.%I for update to authenticated using (%s) with check (%s)', t, quem, quem);
    execute format('create policy "ag_delete" on public.%I for delete to authenticated using (%s)', t, quem);
  end loop;
end $$;

do $$
begin
  drop trigger if exists touch_checklist_itens on public.checklist_itens;
  create trigger touch_checklist_itens before update on public.checklist_itens for each row execute function public.touch_updated_at();
end $$;

-- Bucket público para as fotos da página (leitura aberta; envio e exclusão só pelo titular da agência).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('excursao-fotos', 'excursao-fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
    execute 'drop policy if exists "fotos_excursao_insert" on storage.objects';
    execute 'drop policy if exists "fotos_excursao_update" on storage.objects';
    execute 'drop policy if exists "fotos_excursao_delete" on storage.objects';
    execute $p$create policy "fotos_excursao_insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'excursao-fotos' and public.fp_papel(((storage.foldername(name))[1])::uuid) = 'dono')$p$;
    execute $p$create policy "fotos_excursao_update" on storage.objects for update to authenticated
      using (bucket_id = 'excursao-fotos' and public.fp_papel(((storage.foldername(name))[1])::uuid) = 'dono')$p$;
    execute $p$create policy "fotos_excursao_delete" on storage.objects for delete to authenticated
      using (bucket_id = 'excursao-fotos' and public.fp_papel(((storage.foldername(name))[1])::uuid) = 'dono')$p$;
  end if;
end $$;

-- Cancela reservas vindas da página que passaram do prazo sem nenhum pagamento (libera a vaga).
create or replace function public.fp_expirar_reservas(p_excursao uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with x as (
    update public.vendas set status = 'cancelado', cancelada_em = now(), motivo_cancelamento = 'Reserva expirou sem pagamento'
    where excursao_id = p_excursao and status = 'reservado' and valor_pago = 0
      and reserva_expira_em is not null and reserva_expira_em < now()
    returning id
  )
  select count(*) into n from x;
  if n > 0 then
    update public.parcelas p set status = 'cancelada'
    from public.vendas v where p.venda_id = v.id and v.excursao_id = p_excursao and v.status = 'cancelado'
      and v.motivo_cancelamento = 'Reserva expirou sem pagamento' and p.status = 'pendente';
    update public.links_pagamento l set status = 'cancelado'
    from public.vendas v where l.venda_id = v.id and v.excursao_id = p_excursao and v.status = 'cancelado' and l.status = 'ativo';
  end if;
  return n;
end $$;
revoke all on function public.fp_expirar_reservas(uuid) from public, anon, authenticated;
grant execute on function public.fp_expirar_reservas(uuid) to service_role;

-- Chamado pelo app ao abrir vendas e financeiro.
create or replace function public.expirar_reservas(p_agencia uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare e record; n integer := 0;
begin
  if public.fp_papel(p_agencia) is null then raise exception 'SEM_PERMISSAO'; end if;
  for e in select distinct v.excursao_id from public.vendas v
           where v.agencia_id = p_agencia and v.status = 'reservado' and v.reserva_expira_em < now() and v.valor_pago = 0 loop
    n := n + public.fp_expirar_reservas(e.excursao_id);
  end loop;
  return n;
end $$;
revoke all on function public.expirar_reservas(uuid) from public, anon;
grant execute on function public.expirar_reservas(uuid) to authenticated;

-- A lotação passa a desconsiderar reservas vencidas (expira antes de contar).
create or replace function public.fp_validar_venda() returns trigger
language plpgsql security definer set search_path = public as $$
declare e public.excursoes; n integer;
begin
  if tg_op = 'UPDATE' then
    if new.agencia_id is distinct from old.agencia_id or new.excursao_id is distinct from old.excursao_id
       or new.viajante_id is distinct from old.viajante_id then raise exception 'SEM_PERMISSAO'; end if;
  end if;
  select * into e from public.excursoes where id = new.excursao_id for update;
  if tg_op = 'INSERT' then
    if not coalesce((public.fp_limites_agencia(new.agencia_id)).pode_vender, false) then raise exception 'PLANO_SEM_VENDAS'; end if;
    if e.status in ('concluida', 'cancelada') then raise exception 'EXCURSAO_ENCERRADA'; end if;
    perform public.fp_expirar_reservas(new.excursao_id);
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

-- Publica ou tira do ar. Gera o endereço (slug) a partir do nome na primeira publicação.
create or replace function public.publicar_excursao(p_excursao uuid, p_publicar boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.excursoes; base text; s text; i integer := 0;
begin
  select * into e from public.excursoes where id = p_excursao for update;
  if not found or public.fp_papel(e.agencia_id) is distinct from 'dono' then raise exception 'SEM_PERMISSAO'; end if;
  if p_publicar then
    if e.preco_passageiro is null or e.capacidade_max is null then raise exception 'PUBLICAR_SEM_PRECO'; end if;
    if e.slug is null then
      base := trim(both '-' from regexp_replace(lower(translate(trim(e.titulo),
        'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn')), '[^a-z0-9]+', '-', 'g'));
      base := left(coalesce(nullif(base, ''), 'excursao'), 60); s := base;
      while exists (select 1 from public.excursoes where agencia_id = e.agencia_id and slug = s and id <> e.id) loop
        i := i + 1; s := base || '-' || i;
      end loop;
      update public.excursoes set slug = s where id = e.id;
    end if;
  end if;
  update public.excursoes set publicada = p_publicar, publicada_em = case when p_publicar then coalesce(publicada_em, now()) else publicada_em end where id = e.id;
  return (select jsonb_build_object('publicada', x.publicada, 'slug', x.slug, 'agencia_slug', a.slug)
          from public.excursoes x join public.agencias a on a.id = x.agencia_id where x.id = e.id);
end $$;
revoke all on function public.publicar_excursao(uuid, boolean) from public, anon;
grant execute on function public.publicar_excursao(uuid, boolean) to authenticated;

-- Reserva feita na página pública (só o servidor chama, com a chave service_role).
-- p_dados: {nome_completo, cpf, data_nascimento, telefone, email, embarque_id}
-- Retorna {status, venda_id, token, valor}. status: OK | LOTADA | VENDAS_FECHADAS | JA_RESERVADO | NAO_ENCONTRADA
create or replace function public.reservar_publico(p_agencia_slug text, p_excursao_slug text, p_dados jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.agencias; e public.excursoes; vj uuid; vid uuid; n integer; total numeric; sinal numeric; tok uuid; emb uuid; prazo date; online boolean;
begin
  select * into a from public.agencias where slug = p_agencia_slug;
  if not found then return jsonb_build_object('status', 'NAO_ENCONTRADA'); end if;
  select * into e from public.excursoes where agencia_id = a.id and slug = p_excursao_slug and publicada for update;
  if not found then return jsonb_build_object('status', 'NAO_ENCONTRADA'); end if;
  if e.status not in ('vendas_abertas', 'confirmada') or not coalesce((public.fp_limites_agencia(a.id)).pode_vender, false) then
    return jsonb_build_object('status', 'VENDAS_FECHADAS');
  end if;
  perform public.fp_expirar_reservas(e.id);
  select count(*) into n from public.vendas where excursao_id = e.id and status not in ('cancelado', 'reembolsado');
  if n >= e.capacidade_max then return jsonb_build_object('status', 'LOTADA'); end if;

  -- Viajante: reaproveita pelo CPF na base da agência (só completa campos vazios; nunca sobrescreve).
  select id into vj from public.viajantes where agencia_id = a.id and cpf = p_dados->>'cpf';
  if vj is null then
    insert into public.viajantes (agencia_id, nome_completo, cpf, data_nascimento, telefone, email, origem, lgpd_consentido_em, lgpd_versao, lgpd_registrado_por, created_by)
    values (a.id, p_dados->>'nome_completo', p_dados->>'cpf', nullif(p_dados->>'data_nascimento', '')::date, nullif(p_dados->>'telefone', ''),
            nullif(p_dados->>'email', ''), 'pagina_publica', now(), '2026-12', null, null)
    returning id into vj;
  else
    update public.viajantes set
      data_nascimento = coalesce(data_nascimento, nullif(p_dados->>'data_nascimento', '')::date),
      telefone = coalesce(telefone, nullif(p_dados->>'telefone', '')),
      email = coalesce(email, nullif(lower(p_dados->>'email'), ''))
    where id = vj;
  end if;
  if exists (select 1 from public.vendas where excursao_id = e.id and viajante_id = vj and status not in ('cancelado', 'reembolsado')) then
    return jsonb_build_object('status', 'JA_RESERVADO');
  end if;

  emb := nullif(p_dados->>'embarque_id', '')::uuid;
  if emb is not null and not exists (select 1 from public.excursao_embarques where id = emb and excursao_id = e.id) then emb := null; end if;
  online := a.stripe_pronto and ((a.stripe_pix and 'pix' = any(a.pagamento_formas)) or (a.stripe_cartao and 'cartao' = any(a.pagamento_formas)));
  total := e.preco_passageiro;
  sinal := least(coalesce(e.sinal_publico, 0), total);

  insert into public.vendas (excursao_id, agencia_id, viajante_id, vendedor_id, embarque_id, valor_bruto, origem, reserva_expira_em, observacoes)
  values (e.id, a.id, vj, null, emb, total, 'pagina_publica',
          case when online and sinal >= 0.5 then now() + make_interval(hours => e.reserva_horas) end,
          'Reserva feita pela página da excursão')
  returning id into vid;

  -- Parcelas: sinal hoje e o restante no prazo de quitação da agência.
  if total > 0 then
    prazo := greatest(current_date + 1, coalesce(e.data_ida, current_date + 30) - coalesce((a.regras_decisao->>'quitacao_dias_antes')::integer, 15));
    if sinal >= 0.5 and sinal < total then
      insert into public.parcelas (venda_id, agencia_id, numero, valor, vencimento) values
        (vid, a.id, 1, sinal, current_date), (vid, a.id, 2, total - sinal, prazo);
    else
      insert into public.parcelas (venda_id, agencia_id, numero, valor, vencimento) values (vid, a.id, 1, total, case when sinal >= 0.5 then current_date else prazo end);
    end if;
    perform public.fp_recalcular_venda(vid);
  end if;

  if online and sinal >= 0.5 then
    insert into public.links_pagamento (agencia_id, venda_id, modo, valor, descricao, criado_por)
    values (a.id, vid, 'valor', sinal, case when sinal < total then 'Sinal da reserva' else 'Pagamento da reserva' end || ' — ' || e.titulo, null)
    returning token into tok;
  end if;
  return jsonb_build_object('status', 'OK', 'venda_id', vid, 'token', tok, 'valor', case when tok is not null then sinal end);
end $$;
revoke all on function public.reservar_publico(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.reservar_publico(text, text, jsonb) to service_role;
