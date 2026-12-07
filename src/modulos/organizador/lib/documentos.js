// =====================================================================
// Contrato e recibo em PDF, e rooming list (PDF e Excel). Gerados no navegador.
// O texto das cláusulas vem da agência (Agência > Contrato); há um modelo inicial
// que deve ser revisado por um advogado antes do uso.
// =====================================================================
import { formatarCpf } from "./vendas.js";

const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—");
const FORMA = { pix: "Pix", cartao: "cartão", dinheiro: "dinheiro", transferencia: "transferência", boleto: "boleto", outro: "outro meio" };
const slug = (s) => String(s || "doc").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40);

export const CLAUSULAS_PADRAO = `1. OBJETO. Prestação de serviço de excursão conforme roteiro, datas, embarque e valores descritos neste contrato.
2. PAGAMENTO. O valor total e as parcelas estão no quadro acima. A vaga é garantida após o pagamento do sinal. O saldo deve ser quitado até a data da última parcela.
3. DESISTÊNCIA. Em caso de desistência do CONTRATANTE, aplicam-se as regras informadas pela CONTRATADA no momento da venda, observados os prazos e as multas previstas na legislação de defesa do consumidor. Valores já repassados a fornecedores (transporte, hospedagem, ingressos) podem não ser reembolsáveis.
4. CANCELAMENTO PELA CONTRATADA. Se a excursão não atingir o número mínimo de participantes ou for cancelada por motivo de força maior, a CONTRATADA devolverá integralmente os valores pagos ou oferecerá crédito em outra viagem, à escolha do CONTRATANTE.
5. DOCUMENTOS. O CONTRATANTE deve portar documento oficial com foto. Menores de idade só viajam acompanhados dos pais ou responsáveis ou com autorização de viagem válida.
6. BAGAGEM E CONDUTA. Cada passageiro tem direito à bagagem informada pela CONTRATADA. O passageiro que colocar em risco a segurança do grupo poderá ser desligado da excursão sem reembolso.
7. SEGURO. A CONTRATADA contrata seguro viagem para todos os passageiros, com os dados informados no cadastro.
8. DADOS PESSOAIS. Os dados do CONTRATANTE são usados apenas para a organização da viagem, contratação do seguro e emissão da lista de passageiros, conforme a LGPD.
9. FORO. Fica eleito o foro do domicílio do CONTRATANTE.`;

async function pdf() {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  return { doc: new jsPDF({ unit: "mm", format: "a4" }), autoTable };
}
function cabecalho(doc, agencia, titulo) {
  doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text(titulo, 14, 18);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(90);
  doc.text([agencia.nome, [agencia.documento && `CPF/CNPJ ${agencia.documento}`, agencia.cadastur && `Cadastur ${agencia.cadastur}`].filter(Boolean).join(" · "), [agencia.telefone, agencia.email].filter(Boolean).join(" · ")].filter(Boolean), 14, 24);
  doc.setTextColor(0); doc.setDrawColor(220); doc.line(14, 36, 196, 36);
}
function rodape(doc) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(130); doc.text(`Gerado pelo Férias Planejadas em ${new Date().toLocaleString("pt-BR")} · página ${i} de ${n}`, 105, 290, { align: "center" }); }
}

/** Dados que vão no contrato (separado para teste). */
export function dadosContrato({ agencia, excursao: e, viajante: v, venda: s, parcelas = [], embarque, responsavel }) {
  const menor = responsavel && v.data_nascimento;
  return {
    partes: [
      ["CONTRATADA", `${agencia.nome}${agencia.documento ? `, CPF/CNPJ ${agencia.documento}` : ""}${agencia.cadastur ? `, Cadastur ${agencia.cadastur}` : ""}`],
      ["CONTRATANTE", `${v.nome_completo}${v.cpf ? `, CPF ${formatarCpf(v.cpf)}` : ""}${v.data_nascimento ? `, nascido(a) em ${br(v.data_nascimento)}` : ""}${v.telefone ? `, telefone ${v.telefone}` : ""}`],
      ...(menor ? [["RESPONSÁVEL", `${responsavel.nome_completo}${responsavel.cpf ? `, CPF ${formatarCpf(responsavel.cpf)}` : ""}`]] : []),
    ],
    viagem: [
      ["Excursão", e.titulo], ["Destino", e.destino || "—"], ["Ida", br(e.data_ida)], ["Volta", br(e.data_volta)],
      ["Embarque", embarque ? `${embarque.horario ? String(embarque.horario).slice(0, 5) + " · " : ""}${embarque.local}${embarque.endereco ? ` — ${embarque.endereco}` : ""}` : "a definir"],
      ["Poltrona", s.poltrona ? String(s.poltrona) : "a definir"],
    ],
    valores: [["Valor", brl(s.valor_bruto)], ...(Number(s.desconto) > 0 ? [["Desconto", brl(s.desconto)]] : []), ["Total", brl(s.valor_final)], ["Pago até hoje", brl(s.valor_pago)]],
    parcelas: parcelas.filter((p) => p.status !== "cancelada").sort((a, b) => a.numero - b.numero).map((p) => [`${p.numero}ª`, br(p.vencimento), brl(p.valor), p.status === "paga" ? "paga" : "em aberto"]),
  };
}

export async function gerarContrato(ctx) {
  const { doc, autoTable } = await pdf();
  const d = dadosContrato(ctx);
  cabecalho(doc, ctx.agencia, "Contrato de prestação de serviços de excursão");
  const tab = (startY, body, head) => { autoTable(doc, { startY, head, body, theme: "plain", styles: { fontSize: 9.5, cellPadding: 1.4 }, columnStyles: head ? {} : { 0: { fontStyle: "bold", cellWidth: 38 } }, headStyles: { fillColor: [238, 244, 246], textColor: 20 }, margin: { left: 14, right: 14 } }); return doc.lastAutoTable.finalY + 4; };
  let y = tab(40, d.partes);
  y = tab(y, d.viagem);
  y = tab(y, d.valores);
  if (d.parcelas.length) y = tab(y, d.parcelas, [["Parcela", "Vencimento", "Valor", "Situação"]]);
  doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.text("Cláusulas", 14, y + 2); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
  const linhas = doc.splitTextToSize(String(ctx.agencia.contrato_clausulas || CLAUSULAS_PADRAO), 182);
  y += 8;
  for (const l of linhas) { if (y > 272) { doc.addPage(); y = 20; } doc.text(l, 14, y); y += 4.6; }
  if (y > 250) { doc.addPage(); y = 30; } else y += 16;
  doc.line(18, y, 92, y); doc.line(118, y, 192, y);
  doc.setFontSize(8.5); doc.text(ctx.agencia.nome, 55, y + 5, { align: "center" }); doc.text(ctx.responsavel ? `${ctx.responsavel.nome_completo} (responsável)` : ctx.viajante.nome_completo, 155, y + 5, { align: "center" });
  doc.text(`Local e data: ____________________, ${new Date().toLocaleDateString("pt-BR")}`, 14, y + 16);
  rodape(doc);
  doc.save(`contrato-${slug(ctx.viajante.nome_completo)}-${slug(ctx.excursao.titulo)}.pdf`);
}

/** Texto principal do recibo (separado para teste). */
export const textoRecibo = ({ agencia, excursao, viajante, pagamento }) =>
  `Recebemos de ${viajante.nome_completo}${viajante.cpf ? `, CPF ${formatarCpf(viajante.cpf)},` : ""} a quantia de ${brl(pagamento.valor)}, paga por ${FORMA[pagamento.forma] || pagamento.forma} em ${br(pagamento.pago_em)}, referente à excursão ${excursao.titulo}${excursao.data_ida ? ` (${br(excursao.data_ida)})` : ""}.`;

export async function gerarRecibo(ctx) {
  const { doc } = await pdf();
  const { pagamento: p, venda: s } = ctx;
  cabecalho(doc, ctx.agencia, p.tipo === "reembolso" ? "Comprovante de reembolso" : "Recibo de pagamento");
  doc.setFontSize(22); doc.setFont("helvetica", "bold"); doc.text(brl(p.valor), 196, 18, { align: "right" }); doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  const t = p.tipo === "reembolso" ? `Devolvemos a ${ctx.viajante.nome_completo} a quantia de ${brl(p.valor)}, por ${FORMA[p.forma] || p.forma} em ${br(p.pago_em)}, referente à excursão ${ctx.excursao.titulo}.` : textoRecibo(ctx);
  doc.text(doc.splitTextToSize(t, 182), 14, 48);
  doc.setFontSize(10); doc.setTextColor(80);
  doc.text([`Valor total da passagem: ${brl(s.valor_final)}`, `Total pago: ${brl(s.valor_pago)}`, `Saldo: ${brl(Math.max(0, s.valor_final - s.valor_pago))}`], 14, 72);
  doc.setTextColor(0); doc.line(118, 110, 192, 110); doc.setFontSize(9); doc.text(ctx.agencia.nome, 155, 115, { align: "center" });
  doc.text(`${new Date().toLocaleDateString("pt-BR")}`, 14, 115);
  rodape(doc);
  doc.save(`recibo-${slug(ctx.viajante.nome_completo)}-${String(p.pago_em).slice(0, 10)}.pdf`);
}

/** Linhas da rooming list: [quarto, tipo, hóspede, idade/obs] agrupadas por quarto. */
export function linhasRooming(quartos, passageiros) {
  const out = [];
  for (const q of quartos) {
    const hosp = passageiros.filter((p) => p.venda.quarto_id === q.id);
    if (!hosp.length) { out.push([q.nome, q.tipo || "", "(vago)", ""]); continue; }
    hosp.forEach((p, i) => out.push([i === 0 ? q.nome : "", i === 0 ? `${q.tipo || ""} (${q.capacidade})` : "", p.viajante.nome_completo, [p.idade != null ? `${p.idade} anos` : "", p.viajante.restricao_alimentar, p.viajante.acessibilidade].filter(Boolean).join(" · ")]));
  }
  const sem = passageiros.filter((p) => !p.venda.quarto_id);
  for (const p of sem) out.push(["sem quarto", "", p.viajante.nome_completo, ""]);
  return out;
}

export async function gerarRoomingPdf(agencia, excursao, hotel, quartos, passageiros) {
  const { doc, autoTable } = await pdf();
  cabecalho(doc, agencia, `Rooming list — ${excursao.titulo}`);
  doc.setFontSize(10); doc.text(`${hotel ? `${hotel.fornecedor} · ` : ""}Check-in ${br(excursao.data_ida)} · ${passageiros.length} hóspedes em ${quartos.length} quartos`, 14, 42);
  autoTable(doc, { startY: 46, head: [["Quarto", "Tipo", "Hóspede", "Observações"]], body: linhasRooming(quartos, passageiros), styles: { fontSize: 9.5, cellPadding: 1.8 }, headStyles: { fillColor: [22, 125, 154] }, margin: { left: 14, right: 14 } });
  rodape(doc);
  doc.save(`rooming-list-${slug(excursao.titulo)}.pdf`);
}

export async function gerarRoomingXlsx(excursao, quartos, passageiros) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const cab = ["Quarto", "Tipo", "Hóspede", "Observações"].map((v) => ({ value: v, fontWeight: "bold", backgroundColor: "#E6F3F6" }));
  await writeXlsxFile([cab, ...linhasRooming(quartos, passageiros).map((l) => l.map(String))], { columns: [{ width: 12 }, { width: 18 }, { width: 40 }, { width: 40 }], sheet: "Rooming list" }).toFile(`rooming-list-${slug(excursao.titulo)}.xlsx`);
}
