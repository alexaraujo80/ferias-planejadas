-- =====================================================================
-- Férias Planejadas — Módulo Organizador (Fase 5: diferenciais)
-- Mapa de assentos, rooming list, check-in no embarque, portal do viajante,
-- lista de espera, pesquisa de satisfação, duplicar excursão e contrato.
--
-- Execute DEPOIS de 008_organizador_checklist_pagina.sql. Idempotente.
-- =====================================================================

-- ---------- 1. Colunas novas ----------
alter table public.excursoes add column if not exists layout_assentos text not null default '2+2';
alter table public.excursoes drop constraint if exists excursoes_layout_assentos_check;
alter table public.excursoes add constraint excursoes_layout_assentos_check check (layout_assentos in ('2+2', '2+1', '1+1'));
alter table public.excursoes add column if not exists poltrona_portal boolean not null default false;   -- viajante escolhe a poltrona no portal

alter table public.agencias add column if not exists contrato_clausulas text;
grant update (contrato_clausulas) on public.agencias to authenticated;   -- a RLS limita ao titular

alter table public.viajantes add column if not exists aceita_novidades boolean not null default false;
grant update (aceita_novidades) on public.viajantes to authenticated;

create table if not exists public.quartos_excursao (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  nome text not null check (length(trim(nome)) between 1 and 40),     -- ex.: "101" ou "Duplo 1"
  tipo text,
  capacidade integer not null check (capacidade between 1 and 12),
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  unique (id, agencia_id),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);
create index if not exists quartos_exc_idx on public.quartos_excursao (excursao_id, ordem);

alter table public.vendas add column if not exists portal_token uuid not null default gen_random_uuid();
alter table public.vendas add column if not exists codigo_embarque text not null default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
alter table public.vendas add column if not exists quarto_id uuid references public.quartos_excursao(id) on delete set null;
alter table public.vendas add column if not exists checkin_em timestamptz;
alter table public.vendas add column if not exists checkin_por uuid references auth.users(id) on delete set null;
create unique index if not exists vendas_portal_token on public.vendas (portal_token);
create unique index if not exists vendas_codigo_embarque on public.vendas (excursao_id, codigo_embarque);
grant update (quarto_id) on public.vendas to authenticated;   -- poltrona já era editável

create table if not exists public.lista_espera (
  id uuid primary key default gen_random_uuid(),
  excursao_id uuid not null,
  agencia_id uuid not null,
  nome text not null check (length(trim(nome)) between 2 and 140),
  telefone text,
  email text,
  quantidade integer not null default 1 check (quantidade between 1 and 20),
  status text not null default 'aguardando' check (status in ('aguardando', 'avisado', 'convertido', 'desistiu')),
  origem text not null default 'manual' check (origem in ('manual', 'pagina_publica')),
  observacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (excursao_id, agencia_id) references public.excursoes(id, agencia_id) on delete cascade
);
create index if not exists espera_exc_idx on public.lista_espera (excursao_id, created_at);

create table if not exists public.pesquisas_satisfacao (
  id uuid primary key default gen_random_uuid(),
  venda_id uuid not null unique,
  excursao_id uuid not null,
  agencia_id uuid not null,
  nota integer not null check (nota between 0 and 10),
  comentario text check (length(comentario) <= 2000),
  respondida_em timestamptz not null default now(),
  foreign key (venda_id, agencia_id) references public.vendas(id, agencia_id) on delete cascade
);
create index if not exists pesquisas_exc_idx on public.pesquisas_satisfacao (excursao_id);

-- ---------- 2. RLS ----------
do $$
declare t text;
begin
  foreach t in array array['quartos_excursao', 'lista_espera', 'pesquisas_satisfacao'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists "ag_select" on public.%I', t);
    execute format('drop policy if exists "ag_insert" on public.%I', t);
    execute format('drop policy if exists "ag_update" on public.%I', t);
    execute format('drop policy if exists "ag_delete" on public.%I', t);
    execute format('create policy "ag_select" on public.%I for select to authenticated using (public.fp_papel(agencia_id) is not null)', t);
  end loop;
end $$;
-- Quartos e lista de espera: titular e vendedor. Pesquisas: só leitura no app (chegam pelo portal).
do $$
declare t text;
begin
  foreach t in array array['quartos_excursao', 'lista_espera'] loop
    execute format('create policy "ag_insert" on public.%I for insert to authenticated with check (public.fp_pode_operar(agencia_id))', t);
    execute format('create policy "ag_update" on public.%I for update to authenticated using (public.fp_pode_operar(agencia_id)) with check (public.fp_pode_operar(agencia_id))', t);
    execute format('create policy "ag_delete" on public.%I for delete to authenticated using (public.fp_pode_operar(agencia_id))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
revoke insert, update, delete on public.pesquisas_satisfacao from authenticated;
grant select on public.pesquisas_satisfacao to authenticated;

drop trigger if exists touch_lista_espera on public.lista_espera;
create trigger touch_lista_espera before update on public.lista_espera for each row execute function public.touch_updated_at();

-- Quarto da venda precisa ser da mesma excursão e ter lugar.
create or replace function public.fp_validar_quarto() returns trigger
language plpgsql security definer set search_path = public as $$
declare q public.quartos_excursao; n integer;
begin
  if new.quarto_id is null or new.quarto_id is not distinct from old.quarto_id then return new; end if;
  select * into q from public.quartos_excursao where id = new.quarto_id;
  if not found or q.excursao_id <> new.excursao_id then raise exception 'QUARTO_INVALIDO'; end if;
  select count(*) into n from public.vendas where quarto_id = new.quarto_id and id <> new.id and status not in ('cancelado', 'reembolsado');
  if n >= q.capacidade then raise exception 'QUARTO_CHEIO'; end if;
  return new;
end $$;
drop trigger if exists validar_quarto on public.vendas;
create trigger validar_quarto before update of quarto_id on public.vendas for each row execute function public.fp_validar_quarto();

-- Venda cancelada libera quarto e poltrona.
create or replace function public.cancelar_venda(p_venda uuid, p_motivo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v public.vendas;
begin
  select * into v from public.vendas where id = p_venda for update;
  if not found or not public.fp_pode_operar(v.agencia_id) then raise exception 'SEM_PERMISSAO'; end if;
  if v.status in ('cancelado', 'reembolsado') then return; end if;
  update public.vendas set status = 'cancelado', cancelada_em = now(), motivo_cancelamento = nullif(trim(p_motivo), ''), quarto_id = null where id = p_venda;
  update public.parcelas set status = 'cancelada' where venda_id = p_venda and status = 'pendente';
  update public.links_pagamento set status = 'cancelado' where venda_id = p_venda and status = 'ativo';
  perform public.fp_recalcular_venda(p_venda);
end $$;

-- ---------- 3. Check-in no embarque ----------
create or replace function public.fazer_checkin(p_venda uuid, p_presente boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.vendas;
begin
  select * into v from public.vendas where id = p_venda;
  if not found or not public.fp_pode_operar(v.agencia_id) then raise exception 'SEM_PERMISSAO'; end if;
  if v.status in ('cancelado', 'reembolsado') then raise exception 'VENDA_CANCELADA'; end if;
  update public.vendas set checkin_em = case when p_presente then coalesce(checkin_em, now()) end, checkin_por = case when p_presente then auth.uid() end where id = p_venda;
  return jsonb_build_object('venda_id', v.id, 'presente', p_presente);
end $$;

-- Pelo código do QR (ou digitado). Retorna quem é, para conferir na tela.
create or replace function public.checkin_por_codigo(p_excursao uuid, p_codigo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.vendas; nome text; ja boolean;
begin
  select * into v from public.vendas where excursao_id = p_excursao and codigo_embarque = upper(trim(regexp_replace(p_codigo, '^FP:', '', 'i')));
  if not found then return jsonb_build_object('status', 'NAO_ENCONTRADO'); end if;
  if not public.fp_pode_operar(v.agencia_id) then raise exception 'SEM_PERMISSAO'; end if;
  select nome_completo into nome from public.viajantes where id = v.viajante_id;
  if v.status in ('cancelado', 'reembolsado') then return jsonb_build_object('status', 'CANCELADA', 'nome', nome); end if;
  ja := v.checkin_em is not null;
  if not ja then update public.vendas set checkin_em = now(), checkin_por = auth.uid() where id = v.id; end if;
  return jsonb_build_object('status', case when ja then 'JA_EMBARCOU' else 'OK' end, 'venda_id', v.id, 'nome', nome, 'poltrona', v.poltrona, 'saldo', v.valor_final - v.valor_pago);
end $$;

-- ---------- 4. Duplicar excursão (modelo) ----------
-- Copia dados, embarques, cotações (em aberto, sem validade), quartos de hotel, custos, checklist (pendente) e fotos.
create or replace function public.duplicar_excursao(p_excursao uuid, p_titulo text, p_data_ida date default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare e public.excursoes; novo uuid; desloc integer := 0; h record; nh uuid;
begin
  select * into e from public.excursoes where id = p_excursao;
  if not found or public.fp_papel(e.agencia_id) is distinct from 'dono' then raise exception 'SEM_PERMISSAO'; end if;
  if p_data_ida is not null and e.data_ida is not null then desloc := p_data_ida - e.data_ida; end if;
  insert into public.excursoes (agencia_id, titulo, destino, data_ida, data_volta, roteiro_resumo, descricao_publica, preco_passageiro, capacidade_max,
    status, taxa_pagamento_pct, impostos_pct, comissao_pct, sinal_publico, reserva_horas, layout_assentos, poltrona_portal, modelo_origem_id)
  values (e.agencia_id, coalesce(nullif(trim(p_titulo), ''), e.titulo || ' (cópia)'), e.destino,
    coalesce(p_data_ida, e.data_ida), case when e.data_volta is not null then e.data_volta + desloc end,
    e.roteiro_resumo, e.descricao_publica, e.preco_passageiro, e.capacidade_max, 'planejamento', e.taxa_pagamento_pct, e.impostos_pct, e.comissao_pct,
    e.sinal_publico, e.reserva_horas, e.layout_assentos, e.poltrona_portal, e.id)
  returning id into novo;
  insert into public.excursao_embarques (excursao_id, agencia_id, local, endereco, horario, ordem)
    select novo, agencia_id, local, endereco, horario, ordem from public.excursao_embarques where excursao_id = e.id;
  insert into public.cotacoes_veiculo (excursao_id, agencia_id, tipo, descricao, capacidade, valor_total, fornecedor, contato, sinal_valor, observacoes, escolhida, status)
    select novo, agencia_id, tipo, descricao, capacidade, valor_total, fornecedor, contato, sinal_valor, observacoes, escolhida, 'aberta'
    from public.cotacoes_veiculo where excursao_id = e.id and status <> 'descartada';
  for h in select * from public.cotacoes_hospedagem where excursao_id = e.id and status <> 'descartada' loop
    insert into public.cotacoes_hospedagem (excursao_id, agencia_id, fornecedor, cidade, diarias, sinal_valor, politica_cancelamento, observacoes, escolhida, status)
    values (novo, h.agencia_id, h.fornecedor, h.cidade, h.diarias, h.sinal_valor, h.politica_cancelamento, h.observacoes, h.escolhida, 'aberta')
    returning id into nh;
    insert into public.hospedagem_quartos (cotacao_id, agencia_id, tipo_quarto, capacidade, quantidade_disponivel, modo_preco, valor_diaria, ordem)
      select nh, agencia_id, tipo_quarto, capacidade, quantidade_disponivel, modo_preco, valor_diaria, ordem from public.hospedagem_quartos where cotacao_id = h.id;
  end loop;
  insert into public.custos_extras (excursao_id, agencia_id, categoria, descricao, valor, base, ativo)
    select novo, agencia_id, categoria, descricao, valor, base, ativo from public.custos_extras where excursao_id = e.id;
  insert into public.checklist_itens (excursao_id, agencia_id, titulo, categoria, chave_auto, ordem)
    select novo, agencia_id, titulo, categoria, chave_auto, ordem from public.checklist_itens where excursao_id = e.id;
  insert into public.excursao_fotos (excursao_id, agencia_id, caminho, ordem)
    select novo, agencia_id, caminho, ordem from public.excursao_fotos where excursao_id = e.id;
  return novo;
end $$;
alter table public.excursoes add column if not exists modelo_origem_id uuid references public.excursoes(id) on delete set null;

-- Uma foto pode ser usada por mais de uma excursão (cópias): só apaga do Storage se ninguém mais usa.
create or replace function public.foto_em_uso(p_caminho text, p_foto uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.excursao_fotos where caminho = p_caminho and id <> p_foto)
$$;

do $$
declare f text;
begin
  foreach f in array array['fazer_checkin(uuid, boolean)', 'checkin_por_codigo(uuid, text)', 'duplicar_excursao(uuid, text, date)', 'foto_em_uso(text, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- 5. Portal do viajante (só o servidor chama, pelo token secreto da venda) ----------
create or replace function public.portal_dados(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.vendas; r jsonb;
begin
  select * into v from public.vendas where portal_token = p_token;
  if not found then return null; end if;
  select jsonb_build_object(
    'venda', jsonb_build_object('id', v.id, 'status', v.status, 'valor_final', v.valor_final, 'valor_pago', v.valor_pago, 'poltrona', v.poltrona,
                                'codigo_embarque', v.codigo_embarque, 'checkin_em', v.checkin_em),
    'viajante', (select jsonb_build_object('nome_completo', x.nome_completo, 'cpf_final', right(x.cpf, 2), 'tem_cpf', x.cpf is not null,
                 'data_nascimento', x.data_nascimento, 'telefone', x.telefone, 'email', x.email, 'rg', x.rg,
                 'contato_emergencia_nome', x.contato_emergencia_nome, 'contato_emergencia_tel', x.contato_emergencia_tel,
                 'restricao_alimentar', x.restricao_alimentar, 'acessibilidade', x.acessibilidade, 'aceita_novidades', x.aceita_novidades,
                 'tem_responsavel', x.responsavel_id is not null)
                 from public.viajantes x where x.id = v.viajante_id),
    'excursao', (select jsonb_build_object('titulo', e.titulo, 'destino', e.destino, 'data_ida', e.data_ida, 'data_volta', e.data_volta,
                 'roteiro_resumo', e.roteiro_resumo, 'status', e.status, 'capacidade_max', e.capacidade_max, 'layout_assentos', e.layout_assentos,
                 'poltrona_portal', e.poltrona_portal)
                 from public.excursoes e where e.id = v.excursao_id),
    'agencia', (select jsonb_build_object('nome', a.nome, 'telefone', a.telefone, 'email', a.email,
                'pagamento_online', a.stripe_pronto and ((a.stripe_pix and 'pix' = any(a.pagamento_formas)) or (a.stripe_cartao and 'cartao' = any(a.pagamento_formas))))
                from public.agencias a where a.id = v.agencia_id),
    'embarque', (select jsonb_build_object('local', b.local, 'endereco', b.endereco, 'horario', b.horario) from public.excursao_embarques b where b.id = v.embarque_id),
    'quarto', (select jsonb_build_object('nome', q.nome, 'tipo', q.tipo,
               'colegas', (select coalesce(jsonb_agg(split_part(x2.nome_completo, ' ', 1)), '[]'::jsonb) from public.vendas v2 join public.viajantes x2 on x2.id = v2.viajante_id
                           where v2.quarto_id = q.id and v2.id <> v.id and v2.status not in ('cancelado', 'reembolsado')))
               from public.quartos_excursao q where q.id = v.quarto_id),
    'parcelas', (select coalesce(jsonb_agg(jsonb_build_object('id', d.parcela_id, 'numero', d.numero, 'vencimento', d.vencimento, 'devido', d.devido,
                 'valor', (select valor from public.parcelas where id = d.parcela_id)) order by d.numero), '[]'::jsonb) from public.fp_devido_parcelas(v.id) d),
    'pagamentos', (select coalesce(jsonb_agg(jsonb_build_object('valor', p.valor, 'tipo', p.tipo, 'forma', p.forma, 'pago_em', p.pago_em) order by p.pago_em), '[]'::jsonb)
                   from public.pagamentos p where p.venda_id = v.id),
    'ocupadas', case when (select poltrona_portal from public.excursoes where id = v.excursao_id)
                then (select coalesce(jsonb_agg(v3.poltrona), '[]'::jsonb) from public.vendas v3 where v3.excursao_id = v.excursao_id and v3.poltrona is not null
                      and v3.id <> v.id and v3.status not in ('cancelado', 'reembolsado')) else '[]'::jsonb end,
    'pesquisa', (select jsonb_build_object('nota', s.nota, 'comentario', s.comentario) from public.pesquisas_satisfacao s where s.venda_id = v.id)
  ) into r;
  return r;
end $$;

create or replace function public.portal_escolher_poltrona(p_token uuid, p_poltrona integer) returns text
language plpgsql security definer set search_path = public as $$
declare v public.vendas; e public.excursoes;
begin
  select * into v from public.vendas where portal_token = p_token for update;
  if not found or v.status in ('cancelado', 'reembolsado') then return 'INVALIDO'; end if;
  select * into e from public.excursoes where id = v.excursao_id;
  if not e.poltrona_portal or e.status in ('em_andamento', 'concluida', 'cancelada') then return 'FECHADO'; end if;
  if p_poltrona < 1 or p_poltrona > e.capacidade_max then return 'INVALIDO'; end if;
  if exists (select 1 from public.vendas where excursao_id = v.excursao_id and poltrona = p_poltrona and id <> v.id and status not in ('cancelado', 'reembolsado')) then return 'OCUPADA'; end if;
  update public.vendas set poltrona = p_poltrona where id = v.id;
  return 'OK';
end $$;

-- O viajante completa os próprios dados: preenche o que está vazio (CPF, nascimento, RG, e-mail) e atualiza contato de emergência e cuidados.
create or replace function public.portal_atualizar_dados(p_token uuid, p_dados jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare v public.vendas;
begin
  select * into v from public.vendas where portal_token = p_token;
  if not found then return 'INVALIDO'; end if;
  if nullif(p_dados->>'cpf', '') is not null and exists (select 1 from public.viajantes where agencia_id = v.agencia_id and cpf = p_dados->>'cpf' and id <> v.viajante_id) then
    return 'CPF_EM_USO';
  end if;
  update public.viajantes set
    cpf = coalesce(cpf, nullif(p_dados->>'cpf', '')),
    data_nascimento = coalesce(data_nascimento, nullif(p_dados->>'data_nascimento', '')::date),
    rg = coalesce(rg, nullif(p_dados->>'rg', '')),
    email = coalesce(email, nullif(lower(p_dados->>'email'), '')),
    contato_emergencia_nome = coalesce(nullif(p_dados->>'contato_emergencia_nome', ''), contato_emergencia_nome),
    contato_emergencia_tel = coalesce(nullif(p_dados->>'contato_emergencia_tel', ''), contato_emergencia_tel),
    restricao_alimentar = coalesce(nullif(p_dados->>'restricao_alimentar', ''), restricao_alimentar),
    acessibilidade = coalesce(nullif(p_dados->>'acessibilidade', ''), acessibilidade)
  where id = v.viajante_id;
  return 'OK';
end $$;

-- Link de pagamento de uma parcela, pedido pelo próprio viajante no portal.
create or replace function public.portal_link_parcela(p_token uuid, p_parcela uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v public.vendas; a public.agencias; d record; tok uuid; tit text; n integer;
begin
  select * into v from public.vendas where portal_token = p_token;
  if not found or v.status in ('cancelado', 'reembolsado') then return null; end if;
  select * into a from public.agencias where id = v.agencia_id;
  if not (a.stripe_pronto and ((a.stripe_pix and 'pix' = any(a.pagamento_formas)) or (a.stripe_cartao and 'cartao' = any(a.pagamento_formas)))) then return null; end if;
  select * into d from public.fp_devido_parcelas(v.id) x where x.parcela_id = p_parcela;
  if not found or d.devido < 0.5 then return null; end if;
  -- reaproveita link ativo da mesma parcela
  select token into tok from public.links_pagamento where venda_id = v.id and parcela_id = p_parcela and status = 'ativo' order by created_at desc limit 1;
  if tok is not null then return tok; end if;
  select titulo into tit from public.excursoes where id = v.excursao_id;
  select count(*) into n from public.parcelas where venda_id = v.id and status <> 'cancelada';
  insert into public.links_pagamento (agencia_id, venda_id, parcela_id, modo, valor, descricao, criado_por)
  values (v.agencia_id, v.id, p_parcela, 'parcela', d.devido, format('Parcela %s de %s — %s', d.numero, n, tit), null)
  returning token into tok;
  return tok;
end $$;

create or replace function public.portal_responder_pesquisa(p_token uuid, p_nota integer, p_comentario text, p_novidades boolean) returns text
language plpgsql security definer set search_path = public as $$
declare v public.vendas; e public.excursoes;
begin
  select * into v from public.vendas where portal_token = p_token;
  if not found or v.status in ('cancelado', 'reembolsado') then return 'INVALIDO'; end if;
  select * into e from public.excursoes where id = v.excursao_id;
  if not (e.status = 'concluida' or coalesce(e.data_volta, e.data_ida) < current_date) then return 'CEDO'; end if;
  if p_nota is null or p_nota < 0 or p_nota > 10 then return 'INVALIDO'; end if;
  insert into public.pesquisas_satisfacao (venda_id, excursao_id, agencia_id, nota, comentario)
  values (v.id, v.excursao_id, v.agencia_id, p_nota, nullif(left(trim(p_comentario), 2000), ''))
  on conflict (venda_id) do update set nota = excluded.nota, comentario = excluded.comentario, respondida_em = now();
  update public.viajantes set aceita_novidades = coalesce(p_novidades, aceita_novidades) where id = v.viajante_id;
  return 'OK';
end $$;

-- Lista de espera pela página pública (quando lotada).
create or replace function public.entrar_lista_espera(p_agencia_slug text, p_excursao_slug text, p_nome text, p_telefone text, p_email text, p_quantidade integer) returns text
language plpgsql security definer set search_path = public as $$
declare a uuid; e uuid;
begin
  select id into a from public.agencias where slug = p_agencia_slug;
  select id into e from public.excursoes where agencia_id = a and slug = p_excursao_slug and publicada;
  if e is null then return 'NAO_ENCONTRADA'; end if;
  if exists (select 1 from public.lista_espera where excursao_id = e and telefone = p_telefone and status = 'aguardando') then return 'JA_NA_LISTA'; end if;
  insert into public.lista_espera (excursao_id, agencia_id, nome, telefone, email, quantidade, origem)
  values (e, a, trim(p_nome), p_telefone, nullif(lower(trim(p_email)), ''), greatest(1, least(coalesce(p_quantidade, 1), 20)), 'pagina_publica');
  return 'OK';
end $$;

do $$
declare f text;
begin
  foreach f in array array['portal_dados(uuid)', 'portal_escolher_poltrona(uuid, integer)', 'portal_atualizar_dados(uuid, jsonb)',
    'portal_link_parcela(uuid, uuid)', 'portal_responder_pesquisa(uuid, integer, text, boolean)', 'entrar_lista_espera(text, text, text, text, text, integer)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
