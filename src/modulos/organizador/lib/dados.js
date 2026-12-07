// Acesso ao Supabase do módulo Organizador. Quem pode ver e alterar cada tabela
// é decidido pelas políticas RLS de supabase/005_organizador.sql, não por esta camada.
import { supabase } from "../../../lib/supabase";
import { api } from "../../../lib/billing";

const ok = ({ data, error }) => { if (error) throw error; return data; };

const ERROS = {
  JA_TEM_AGENCIA: "Você já é titular de uma agência. Cada conta pode ser titular de uma agência.",
  NOME_INVALIDO: "Informe o nome da agência (pelo menos 2 letras).",
  LIMITE_EXCURSOES: "Seu plano chegou ao limite de excursões ativas. Conclua ou cancele uma excursão, ou mude de plano.",
  PLANO_SO_PLANEJAMENTO: "No plano Gratuito a excursão fica em planejamento. Para abrir vendas, assine o Organizador ou o Agência.",
  LIMITE_MEMBROS_AGENCIA: "A equipe chegou ao limite de pessoas do plano (contando convites pendentes).",
  CONVITE_INVALIDO: "Este convite não é válido ou foi cancelado pelo titular.",
  CONVITE_USADO: "Este convite já foi usado por outra pessoa. Peça um novo link ao titular.",
  CONVITE_EXPIRADO: "Este convite expirou. Peça um novo link ao titular.",
  PAPEL_INVALIDO: "Papel inválido.",
  SEM_PERMISSAO: "Seu papel na agência não permite essa ação.",
  "row-level security": "Seu papel na agência não permite essa alteração.",
  "permission denied": "Seu papel na agência não permite essa alteração.",
  cot_veiculo_uma_escolhida: "Já existe outro veículo escolhido nesta excursão.",
  cot_hosp_uma_escolhida: "Já existe outra hospedagem escolhida nesta excursão.",
  viajantes_cpf_unico: "Já existe um viajante com este CPF na agência. Procure pelo nome ou CPF na lista.",
  vendas_viajante_ativo: "Este viajante já tem uma passagem ativa nesta excursão.",
  vendas_poltrona_ativa: "Esta poltrona já está ocupada nesta excursão.",
  PLANO_SEM_VENDAS: "O plano Gratuito não registra vendas. Assine o Organizador ou o Agência.",
  EXCURSAO_ENCERRADA: "A excursão está concluída ou cancelada e não aceita novas vendas.",
  EXCURSAO_LOTADA: "A excursão está lotada. Aumente a capacidade ou cancele uma venda para liberar a vaga.",
  POLTRONA_INVALIDA: "Poltrona maior que a capacidade da excursão.",
  EMBARQUE_INVALIDO: "Ponto de embarque inválido para esta excursão.",
  PAGAMENTO_MAIOR_QUE_SALDO: "O valor é maior que o saldo devedor da venda.",
  VENDA_CANCELADA: "A venda está cancelada. Para devolver dinheiro, registre um reembolso.",
  REEMBOLSO_SO_CANCELADA: "Reembolso só pode ser lançado em venda cancelada.",
  REEMBOLSO_MAIOR_QUE_PAGO: "O reembolso é maior que o valor pago pelo viajante.",
  PARCELAS_INVALIDAS: "Confira as parcelas: de 1 a 24, com primeiro vencimento e entrada menor que o total.",
  RESPONSAVEL_INVALIDO: "Responsável inválido: escolha outro viajante da agência.",
  STRIPE_NAO_CONECTADO: "A agência ainda não conectou a conta Stripe. O titular faz isso em Agência > Pagamentos online.",
  STRIPE_SEM_FORMAS: "Nenhuma forma de pagamento online ativa (Pix ou cartão). Confira em Agência > Pagamentos online.",
  SEM_SALDO: "Esta venda não tem saldo em aberto.",
  PARCELA_SEM_SALDO: "Esta parcela já está paga.",
  SEM_ATRASO: "Não há parcelas em atraso.",
  VALOR_INVALIDO: "Valor inválido: mínimo de R$ 0,50 e no máximo o saldo da venda.",
  QUARTO_CHEIO: "Este quarto já está cheio. Escolha outro ou aumente a capacidade dele.",
  QUARTO_INVALIDO: "Quarto inválido para esta excursão.",
  SO_DONO: "Só o titular da agência pode fazer isso.",
  vendas_poltrona_ativa: "Esta poltrona já está ocupada por outro passageiro.",
  PUBLICAR_SEM_PRECO: "Para publicar, informe o preço por passageiro e a capacidade da excursão.",
  checklist_modelo_padrao: "Já existe um modelo padrão.",
  "Payload too large": "A foto é grande demais (máximo 5 MB).",
  "mime type": "Formato de foto não aceito. Use JPG, PNG ou WebP.",
  vendas_viajante_id_agencia_id_fkey: "Este viajante tem vendas registradas e não pode ser excluído. Use “Apagar dados pessoais (LGPD)”.",
  "violates foreign key constraint": "Este registro está ligado a outros (por exemplo, vendas) e não pode ser excluído.",
  "violates check constraint": "Confira os valores: há um campo fora do permitido (por exemplo, data de volta antes da ida).",
};
export const msgErro = (e) => {
  const m = String(e?.message || e || "");
  const k = Object.keys(ERROS).find((x) => m.includes(x));
  if (k) return ERROS[k];
  if (/fetch|network|Failed/i.test(m)) return "Sem conexão com o servidor. Verifique a internet e tente de novo.";
  return "Não foi possível concluir. Tente de novo em instantes.";
};
export const codigoErro = (e) => Object.keys(ERROS).find((x) => String(e?.message || "").includes(x)) || null;

export const rpc = async (nome, args) => ok(await supabase.rpc(nome, args));

// ---------- Agência e equipe ----------
export const minhasAgencias = () => rpc("minhas_agencias");
export const criarAgencia = ({ nome, documento, telefone, email }) =>
  rpc("criar_agencia", { p_nome: nome, p_documento: documento || null, p_telefone: telefone || null, p_email: email || null });
export async function salvarAgencia(id, patch) {
  const campos = ["nome", "documento", "telefone", "email", "cadastur", "cor_primaria", "logo_url", "regras_decisao", "pagamento_formas"];
  const row = Object.fromEntries(Object.entries(patch).filter(([k]) => campos.includes(k)));
  return ok(await supabase.from("agencias").update(row).eq("id", id).select("id").single());
}
export const equipe = (agencia) => rpc("equipe_agencia", { p_agencia: agencia });
export const convidar = (agencia, papel, email) => rpc("criar_convite_agencia", { p_agencia: agencia, p_papel: papel, p_email: email || null });
export const aceitarConvite = (token) => rpc("aceitar_convite_agencia", { p_token: token });
export const alterarPapel = (agencia, user, papel) => rpc("alterar_papel_agencia", { p_agencia: agencia, p_user: user, p_papel: papel });
export const removerMembro = (agencia, user) => rpc("remover_membro_agencia", { p_agencia: agencia, p_user: user });
export const revogarConvite = (token) => rpc("revogar_convite_agencia", { p_token: token });
export const linkConvite = (token) => `${window.location.origin}/?convite_agencia=${token}`;

// ---------- Excursões ----------
export const listarExcursoes = async (agencia) =>
  ok(await supabase.from("excursoes").select("*").eq("agencia_id", agencia).order("data_ida", { ascending: true, nullsFirst: false }).order("created_at"));

const CAMPOS = {
  excursoes: ["agencia_id", "titulo", "destino", "data_ida", "data_volta", "roteiro_resumo", "descricao_publica", "preco_passageiro", "capacidade_max", "status", "vendidos_informados", "taxa_pagamento_pct", "impostos_pct", "comissao_pct", "sinal_publico", "reserva_horas", "layout_assentos", "poltrona_portal"],
  checklist_itens: ["excursao_id", "agencia_id", "titulo", "categoria", "chave_auto", "status", "prazo", "observacao", "ordem"],
  checklist_modelos: ["agencia_id", "nome", "itens", "padrao"],
  excursao_embarques: ["excursao_id", "agencia_id", "local", "endereco", "horario", "ordem"],
  cotacoes_veiculo: ["excursao_id", "agencia_id", "tipo", "descricao", "capacidade", "valor_total", "fornecedor", "contato", "validade", "sinal_valor", "sinal_prazo", "observacoes", "status"],
  cotacoes_hospedagem: ["excursao_id", "agencia_id", "fornecedor", "cidade", "diarias", "validade", "sinal_valor", "sinal_prazo", "politica_cancelamento", "observacoes", "status"],
  hospedagem_quartos: ["cotacao_id", "agencia_id", "tipo_quarto", "capacidade", "quantidade_disponivel", "modo_preco", "valor_diaria", "ordem"],
  custos_extras: ["excursao_id", "agencia_id", "categoria", "descricao", "valor", "base", "ativo"],
  viajantes: ["agencia_id", "nome_completo", "cpf", "data_nascimento", "telefone", "email", "rg", "contato_emergencia_nome", "contato_emergencia_tel", "restricao_alimentar", "acessibilidade", "observacoes", "responsavel_id", "lgpd_consentido_em", "lgpd_versao", "origem"],
  vendas: ["excursao_id", "agencia_id", "viajante_id", "embarque_id", "poltrona", "valor_bruto", "desconto", "forma_prevista", "observacoes"],
  pagamentos: ["venda_id", "agencia_id", "tipo", "valor", "forma", "pago_em", "observacao"],
  quartos_excursao: ["excursao_id", "agencia_id", "nome", "tipo", "capacidade", "ordem"],
  lista_espera: ["excursao_id", "agencia_id", "nome", "telefone", "email", "quantidade", "status", "observacao"],
};
// Campos que só se gravam na criação (a permissão de UPDATE no banco não os inclui).
const SO_NA_CRIACAO = {
  viajantes: ["agencia_id", "lgpd_consentido_em", "lgpd_versao", "origem"],
  vendas: ["excursao_id", "agencia_id", "viajante_id"],
};
// Campo vazio vira null (o banco recusa "" em números e datas).
const limpar = (tabela, row) => Object.fromEntries(CAMPOS[tabela].filter((k) => k in row).map((k) => [k, row[k] === "" || row[k] === undefined ? null : row[k]]));

export async function salvar(tabela, row) {
  const dados = limpar(tabela, row);
  if (row.id) {
    for (const k of SO_NA_CRIACAO[tabela] || []) delete dados[k];
    return ok(await supabase.from(tabela).update(dados).eq("id", row.id).select().single());
  }
  return ok(await supabase.from(tabela).insert(dados).select().single());
}
export const excluir = async (tabela, id) => ok(await supabase.from(tabela).delete().eq("id", id));

/** Hospedagem com os tipos de quarto: grava a cotação e substitui a lista de quartos. */
export async function salvarHospedagem(cot, quartos) {
  const salvo = await salvar("cotacoes_hospedagem", cot);
  if (cot.id) ok(await supabase.from("hospedagem_quartos").delete().eq("cotacao_id", salvo.id));
  const linhas = (quartos || []).filter((q) => String(q.tipo_quarto || "").trim()).map((q, i) => limpar("hospedagem_quartos", { ...q, cotacao_id: salvo.id, agencia_id: salvo.agencia_id, ordem: i }));
  const novos = linhas.length ? ok(await supabase.from("hospedagem_quartos").insert(linhas).select()) : [];
  return { ...salvo, quartos: novos };
}

export const escolherCotacao = (tipo, id, escolher = true) => rpc("escolher_cotacao", { p_tipo: tipo, p_id: id, p_escolher: escolher });

/** Tudo o que a tela da excursão precisa. Cotações e custos só vêm para o dono (a RLS devolve vazio para os demais). */
export async function carregarExcursao(id, dono) {
  const [exc, emb] = await Promise.all([
    supabase.from("excursoes").select("*").eq("id", id).single().then(ok),
    supabase.from("excursao_embarques").select("*").eq("excursao_id", id).order("ordem").order("horario", { nullsFirst: false }).then(ok),
  ]);
  const resumo = ok(await supabase.from("excursoes_resumo").select("*").eq("id", id).maybeSingle()) || { vendidos: 0, total_vendido: 0, total_recebido: 0 };
  exc.vendidos = resumo.vendidos;
  if (!dono) return { excursao: exc, embarques: emb, veiculos: [], hospedagens: [], custos: [], resumo };
  const [veic, hosp, cust] = await Promise.all([
    supabase.from("cotacoes_veiculo").select("*").eq("excursao_id", id).order("created_at").then(ok),
    supabase.from("cotacoes_hospedagem").select("*").eq("excursao_id", id).order("created_at").then(ok),
    supabase.from("custos_extras").select("*").eq("excursao_id", id).order("created_at").then(ok),
  ]);
  const quartos = hosp.length ? ok(await supabase.from("hospedagem_quartos").select("*").in("cotacao_id", hosp.map((h) => h.id)).order("ordem")) : [];
  return {
    excursao: exc, embarques: emb, veiculos: veic, custos: cust, resumo,
    hospedagens: hosp.map((h) => ({ ...h, quartos: quartos.filter((q) => q.cotacao_id === h.id) })),
  };
}

// ---------- Fase 2: viajantes e vendas ----------
export const listarViajantes = async (agencia) =>
  ok(await supabase.from("viajantes").select("*").eq("agencia_id", agencia).order("nome_completo").limit(5000));
export const anonimizarViajante = (id) => rpc("anonimizar_viajante", { p_viajante: id });

/** Vendas da agência (leve) para o histórico dos viajantes: quantas viagens e quais. */
export const historicoVendas = async (agencia) =>
  ok(await supabase.from("vendas").select("id, excursao_id, viajante_id, status, valor_final, created_at").eq("agencia_id", agencia).limit(10000));

/** Totais de vendas por excursão (view excursoes_resumo). */
export async function resumoExcursoes(agencia) {
  const r = ok(await supabase.from("excursoes_resumo").select("*").eq("agencia_id", agencia));
  return Object.fromEntries(r.map((x) => [x.id, x]));
}

/** Vendas da excursão com parcelas e pagamentos. */
export async function carregarVendas(excursaoId) {
  const vendas = ok(await supabase.from("vendas").select("*").eq("excursao_id", excursaoId).order("created_at"));
  const ids = vendas.map((v) => v.id);
  if (!ids.length) return { vendas, parcelas: [], pagamentos: [], links: [] };
  const [parcelas, pagamentos, links] = await Promise.all([
    supabase.from("parcelas").select("*").in("venda_id", ids).order("numero").then(ok),
    supabase.from("pagamentos").select("*").in("venda_id", ids).order("pago_em").order("created_at").then(ok),
    supabase.from("links_pagamento").select("*").in("venda_id", ids).order("created_at", { ascending: false }).then(ok).catch(() => []),
  ]);
  return { vendas, parcelas, pagamentos, links };
}
export const gerarParcelas = (venda, qtd, primeiro, entrada) => rpc("gerar_parcelas", { p_venda: venda, p_qtd: qtd, p_primeiro: primeiro, p_entrada: entrada || null });
export const cancelarVenda = (venda, motivo) => rpc("cancelar_venda", { p_venda: venda, p_motivo: motivo || null });

// ---------- Fase 3: pagamentos online e financeiro ----------
export const criarLink = (venda, modo, parcela, valor) => rpc("criar_link_pagamento", { p_venda: venda, p_modo: modo, p_parcela: parcela || null, p_valor: valor ?? null });
export const cancelarLink = (id) => rpc("cancelar_link_pagamento", { p_link: id });
export const urlLink = (token) => `${window.location.origin}/pagar/${token}`;
/** Conectar ou consultar a conta Stripe da agência (função de servidor; só o titular). */
export const stripeAgencia = (acao, agenciaId) => api("organizador/stripe", { acao, agencia_id: agenciaId });

/** Tudo o que o painel financeiro precisa. Cotações e custos só vêm para o titular (RLS). */
export async function carregarFinanceiro(agencia, dono) {
  const q = (t, sel = "*") => supabase.from(t).select(sel).eq("agencia_id", agencia).limit(20000).then(ok);
  await expirarReservas(agencia);
  const [excursoes, vendas, parcelas, pagamentos, viajantes] = await Promise.all([
    q("excursoes"), q("vendas"), q("parcelas"), q("pagamentos"), q("viajantes", "id, nome_completo, telefone, email, cpf, data_nascimento, responsavel_id"),
  ]);
  const [checklist, dispensados] = await Promise.all([q("checklist_itens").catch(() => []), listarDispensados(agencia).catch(() => [])]);
  if (!dono) return { excursoes, vendas, parcelas, pagamentos, viajantes, veiculos: [], hospedagens: [], quartos: [], custos: [], checklist, dispensados };
  const [veiculos, hospedagens, quartos, custos] = await Promise.all([q("cotacoes_veiculo"), q("cotacoes_hospedagem"), q("hospedagem_quartos"), q("custos_extras")]);
  return { excursoes, vendas, parcelas, pagamentos, viajantes, veiculos, hospedagens, quartos, custos, checklist, dispensados };
}

// ---------- Fase 4: checklist, alertas e página pública ----------
export const expirarReservas = (agencia) => rpc("expirar_reservas", { p_agencia: agencia }).catch(() => 0);
export const listarChecklist = async (excursao) => ok(await supabase.from("checklist_itens").select("*").eq("excursao_id", excursao).order("ordem").order("created_at"));
export async function criarChecklist(exc, itens) {
  const linhas = itens.map((i, n) => ({ excursao_id: exc.id, agencia_id: exc.agencia_id, titulo: i.titulo, categoria: i.categoria || "geral", chave_auto: i.chave_auto || null, ordem: n }));
  return ok(await supabase.from("checklist_itens").insert(linhas).select());
}
export const listarModelos = async (agencia) => ok(await supabase.from("checklist_modelos").select("*").eq("agencia_id", agencia).order("padrao", { ascending: false }).order("nome"));
export async function salvarModelo(agencia, nome, itens, padrao) {
  if (padrao) ok(await supabase.from("checklist_modelos").update({ padrao: false }).eq("agencia_id", agencia).eq("padrao", true));
  return ok(await supabase.from("checklist_modelos").insert({ agencia_id: agencia, nome, padrao, itens: itens.map((i) => ({ titulo: i.titulo, categoria: i.categoria, chave_auto: i.chave_auto || null })) }).select().single());
}
export const listarDispensados = async (agencia) => ok(await supabase.from("alertas_dispensados").select("*").eq("agencia_id", agencia).gt("ate", new Date().toISOString()));
export const dispensarAlerta = async (exc, chave, dias = 3) =>
  ok(await supabase.from("alertas_dispensados").upsert({ excursao_id: exc.id, agencia_id: exc.agencia_id, chave, ate: new Date(Date.now() + dias * 86400000).toISOString() }));

/** Vendas, parcelas, viajantes, checklist e alertas dispensados de uma excursão (para alertas e checklist). */
export async function carregarContexto(exc) {
  await expirarReservas(exc.agencia_id);
  const vendas = ok(await supabase.from("vendas").select("*").eq("excursao_id", exc.id));
  const ids = vendas.map((v) => v.id), vjs = [...new Set(vendas.map((v) => v.viajante_id))];
  const [parcelas, viajantes, checklist, dispensados] = await Promise.all([
    ids.length ? supabase.from("parcelas").select("*").in("venda_id", ids).then(ok) : [],
    vjs.length ? supabase.from("viajantes").select("id, nome_completo, cpf, data_nascimento, telefone, email, responsavel_id").in("id", vjs).then(ok) : [],
    listarChecklist(exc.id).catch(() => []),
    supabase.from("alertas_dispensados").select("*").eq("excursao_id", exc.id).gt("ate", new Date().toISOString()).then(ok).catch(() => []),
  ]);
  // responsáveis de menores podem não ter compra nesta excursão
  const faltam = [...new Set(viajantes.map((v) => v.responsavel_id).filter((r) => r && !vjs.includes(r)))];
  const resp = faltam.length ? ok(await supabase.from("viajantes").select("id, nome_completo, telefone").in("id", faltam)) : [];
  return { vendas, parcelas, viajantes: [...viajantes, ...resp], checklist, dispensados };
}

export const publicarExcursao = (id, publicar) => rpc("publicar_excursao", { p_excursao: id, p_publicar: publicar });
export const urlPublica = (agSlug, exSlug) => `${window.location.origin}/e/${agSlug}/${exSlug}`;
export const listarFotos = async (excursao) => ok(await supabase.from("excursao_fotos").select("*").eq("excursao_id", excursao).order("ordem").order("created_at"));
export const fotoUrl = (caminho) => supabase.storage.from("excursao-fotos").getPublicUrl(caminho).data.publicUrl;

/** Reduz a foto no navegador (lado maior 1600 px, JPEG) antes de enviar: página leve no celular. */
async function reduzir(arquivo, max = 1600) {
  if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type)) throw new Error("mime type");
  const bmp = await createImageBitmap(arquivo);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob(res, "image/jpeg", 0.82));
}
export async function enviarFoto(exc, arquivo, ordem) {
  const blob = await reduzir(arquivo);
  const caminho = `${exc.agencia_id}/${exc.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from("excursao-fotos").upload(caminho, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return ok(await supabase.from("excursao_fotos").insert({ excursao_id: exc.id, agencia_id: exc.agencia_id, caminho, ordem }).select().single());
}
export async function excluirFoto(f) {
  await supabase.storage.from("excursao-fotos").remove([f.caminho]);
  return ok(await supabase.from("excursao_fotos").delete().eq("id", f.id));
}
export const ordenarFotos = async (fotos) => Promise.all(fotos.map((f, i) => supabase.from("excursao_fotos").update({ ordem: i }).eq("id", f.id).then(ok)));

// ---------- Fase 5: assentos, quartos, embarque, portal, espera, modelos e painel ----------
export const urlPortal = (token) => `${window.location.origin}/v/${token}`;
export const definirPoltrona = async (venda, poltrona) => ok(await supabase.from("vendas").update({ poltrona: poltrona || null }).eq("id", venda).select().single());
/** Troca as poltronas de duas vendas (libera a primeira antes, por causa da regra de poltrona única). */
export async function trocarPoltronas(a, b) {
  await definirPoltrona(a.id, null);
  await definirPoltrona(b.id, a.poltrona);
  await definirPoltrona(a.id, b.poltrona);
}
export const listarQuartos = async (excursao) => ok(await supabase.from("quartos_excursao").select("*").eq("excursao_id", excursao).order("ordem").order("nome"));
export const criarQuartos = async (exc, lista) =>
  ok(await supabase.from("quartos_excursao").insert(lista.map((q, i) => ({ excursao_id: exc.id, agencia_id: exc.agencia_id, nome: q.nome, tipo: q.tipo || null, capacidade: q.capacidade, ordem: q.ordem ?? i }))).select());
export const definirQuarto = async (venda, quarto) => ok(await supabase.from("vendas").update({ quarto_id: quarto || null }).eq("id", venda));
/** Aplica a distribuição automática: { venda_id: quarto_id }. Em série, para o banco validar a lotação de cada quarto. */
export async function aplicarQuartos(atribuicoes) { for (const [v, q] of Object.entries(atribuicoes)) await definirQuarto(v, q); }
export const fazerCheckin = (venda, presente = true) => rpc("fazer_checkin", { p_venda: venda, p_presente: presente });
export const checkinPorCodigo = (excursao, codigo) => rpc("checkin_por_codigo", { p_excursao: excursao, p_codigo: codigo });
export const listarEspera = async (excursao) => ok(await supabase.from("lista_espera").select("*").eq("excursao_id", excursao).order("created_at"));
export const duplicarExcursao = (excursao, titulo, dataIda) => rpc("duplicar_excursao", { p_excursao: excursao, p_titulo: titulo, p_data_ida: dataIda || null });
export const pesquisasAgencia = async (agencia) => ok(await supabase.from("pesquisas_satisfacao").select("*").eq("agencia_id", agencia).order("respondida_em", { ascending: false }).limit(5000));
export const marcarNovidades = async (viajante, aceita) => ok(await supabase.from("viajantes").update({ aceita_novidades: aceita }).eq("id", viajante));
export const clausulasAgencia = async (agencia) => ok(await supabase.from("agencias").select("contrato_clausulas").eq("id", agencia).single()).contrato_clausulas || "";
export const salvarClausulas = async (agencia, texto) => ok(await supabase.from("agencias").update({ contrato_clausulas: texto || null }).eq("id", agencia));
