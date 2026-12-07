// =====================================================================
// Exportação da lista de passageiros:
//   • Seguradora (Excel .xlsx e CSV): nome, CPF, nascimento, idade, contatos, documento
//   • Lista de embarque (PDF): por ponto de embarque, com poltrona e espaço para conferência
// As bibliotecas de Excel e PDF só são baixadas quando a pessoa clica em exportar.
// =====================================================================
import { formatarCpf, idade, ATIVA, pendenciasCadastro } from "./vendas.js";

const br = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const slug = (s) => String(s || "excursao").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 50);
export const nomeArquivo = (exc, tipo, ext) => `${slug(exc.titulo)}-${tipo}.${ext}`;

/** Passageiros ativos da excursão, já juntando viajante e embarque, na ordem de embarque e nome. */
export function passageiros({ excursao, vendas = [], viajantes = [], embarques = [] }) {
  const V = Object.fromEntries(viajantes.map((v) => [v.id, v]));
  const E = Object.fromEntries(embarques.map((e) => [e.id, e]));
  const ordemEmb = (id) => (E[id] ? E[id].ordem ?? 0 : 9999);
  return vendas.filter(ATIVA).map((s) => {
    const v = V[s.viajante_id] || {};
    const resp = v.responsavel_id ? V[v.responsavel_id] : null;
    return {
      venda: s, viajante: v, embarque: E[s.embarque_id] || null, responsavel: resp,
      idade: idade(v.data_nascimento, excursao?.data_ida),
      pendencias: pendenciasCadastro(v, excursao?.data_ida),
    };
  }).sort((a, b) => ordemEmb(a.venda.embarque_id) - ordemEmb(b.venda.embarque_id) || String(a.viajante.nome_completo || "").localeCompare(String(b.viajante.nome_completo || ""), "pt-BR"));
}

export const COLUNAS_SEGURADORA = ["Nome completo", "CPF", "Data de nascimento", "Idade", "Telefone", "E-mail", "RG / documento", "Responsável (menores)"];
export function linhasSeguradora(lista) {
  return lista.map((p) => [
    p.viajante.nome_completo || "",
    formatarCpf(p.viajante.cpf),
    br(p.viajante.data_nascimento),
    p.idade ?? "",
    p.viajante.telefone || (p.responsavel?.telefone ?? ""),
    p.viajante.email || "",
    p.viajante.rg || "",
    p.idade != null && p.idade < 18 && p.responsavel ? p.responsavel.nome_completo : "",
  ]);
}

export const COLUNAS_COMPLETA = ["Nome completo", "CPF", "Nascimento", "Idade", "Telefone", "E-mail", "RG", "Embarque", "Poltrona", "Contato de emergência", "Telefone de emergência", "Restrição alimentar", "Acessibilidade", "Observações", "Valor", "Pago", "Situação", "Cadastro"];
export function linhasCompletas(lista, rotuloStatus = (s) => s) {
  return lista.map((p) => [
    p.viajante.nome_completo || "", formatarCpf(p.viajante.cpf), br(p.viajante.data_nascimento), p.idade ?? "",
    p.viajante.telefone || "", p.viajante.email || "", p.viajante.rg || "",
    p.embarque ? `${p.embarque.horario ? String(p.embarque.horario).slice(0, 5) + " " : ""}${p.embarque.local}` : "",
    p.venda.poltrona ?? "", p.viajante.contato_emergencia_nome || "", p.viajante.contato_emergencia_tel || "",
    p.viajante.restricao_alimentar || "", p.viajante.acessibilidade || "", p.viajante.observacoes || "",
    Number(p.venda.valor_final) || 0, Number(p.venda.valor_pago) || 0, rotuloStatus(p.venda.status),
    p.pendencias.length ? `Falta: ${p.pendencias.join(", ")}` : "Completo",
  ]);
}

function baixar(blob, nome) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** CSV no padrão do Excel brasileiro: separador ";" e BOM para os acentos. */
export function csv(cabecalho, linhas) {
  const esc = (v) => { const s = String(v ?? ""); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "﻿" + [cabecalho, ...linhas].map((l) => l.map(esc).join(";")).join("\r\n");
}
export function exportarCsv(exc, lista) {
  baixar(new Blob([csv(COLUNAS_SEGURADORA, linhasSeguradora(lista))], { type: "text/csv;charset=utf-8" }), nomeArquivo(exc, "seguradora", "csv"));
}

/** Excel com duas abas: "Seguradora" (formato enxuto) e "Lista completa". */
export async function exportarXlsx(exc, lista, rotuloStatus) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const cab = (cols) => cols.map((c) => ({ value: c, fontWeight: "bold", backgroundColor: "#E6F3F6" }));
  const txt = (linhas) => linhas.map((l) => l.map((v) => (typeof v === "number" ? v : String(v ?? ""))));
  const larg = (ws) => ws.map((w) => ({ width: w }));
  await writeXlsxFile([
    { sheet: "Seguradora", data: [cab(COLUNAS_SEGURADORA), ...txt(linhasSeguradora(lista))], columns: larg([38, 16, 16, 7, 18, 30, 16, 32]) },
    { sheet: "Lista completa", data: [cab(COLUNAS_COMPLETA), ...txt(linhasCompletas(lista, rotuloStatus))], columns: larg([38, 16, 12, 7, 18, 30, 14, 30, 9, 26, 18, 22, 22, 30, 12, 12, 14, 34]) },
  ]).toFile(nomeArquivo(exc, "passageiros", "xlsx"));
}

/** PDF da lista de embarque (A4 paisagem), agrupada por ponto de embarque. */
export async function exportarListaEmbarque(exc, agencia, lista) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(exc.titulo || "Excursão", 14, 16);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(80);
  const datas = exc.data_ida ? `${br(exc.data_ida)}${exc.data_volta ? ` a ${br(exc.data_volta)}` : ""}` : "";
  doc.text([agencia?.nome, exc.destino, datas, `${lista.length} passageiro${lista.length === 1 ? "" : "s"}`].filter(Boolean).join("  ·  "), 14, 22);
  doc.text(`Emitida em ${new Date().toLocaleString("pt-BR")}`, W - 14, 22, { align: "right" });
  doc.setTextColor(0);

  const grupos = [];
  for (const p of lista) {
    const k = p.embarque?.id || "_";
    let g = grupos.find((x) => x.k === k);
    if (!g) { g = { k, titulo: p.embarque ? `${p.embarque.horario ? String(p.embarque.horario).slice(0, 5) + " · " : ""}${p.embarque.local}${p.embarque.endereco ? ` — ${p.embarque.endereco}` : ""}` : "Embarque não definido", itens: [] }; grupos.push(g); }
    g.itens.push(p);
  }
  let y = 28, n = 0;
  for (const g of grupos) {
    autoTable(doc, {
      startY: y,
      head: [[{ content: `${g.titulo}  (${g.itens.length})`, colSpan: 8, styles: { fillColor: [22, 125, 154], textColor: 255, fontStyle: "bold" } }],
             ["#", "Nome completo", "Documento", "Idade", "Poltrona", "Telefone", "Emergência", "Presente"]],
      body: g.itens.map((p) => [
        ++n, p.viajante.nome_completo || "",
        p.viajante.rg ? `RG ${p.viajante.rg}` : p.viajante.cpf ? `CPF ${formatarCpf(p.viajante.cpf)}` : "",
        p.idade ?? "", p.venda.poltrona ?? "", p.viajante.telefone || (p.responsavel?.telefone ? `${p.responsavel.telefone} (resp.)` : ""),
        [p.viajante.contato_emergencia_nome, p.viajante.contato_emergencia_tel].filter(Boolean).join(" · "), "",
      ]),
      styles: { fontSize: 9, cellPadding: 1.8, lineColor: [220, 228, 231], lineWidth: 0.2 },
      headStyles: { fillColor: [238, 244, 246], textColor: [20, 50, 64], fontStyle: "bold" },
      columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 70 }, 2: { cellWidth: 42 }, 3: { cellWidth: 13, halign: "center" }, 4: { cellWidth: 17, halign: "center" }, 5: { cellWidth: 33 }, 6: { cellWidth: "auto" }, 7: { cellWidth: 20 } },
      didDrawCell: (d) => { if (d.section === "body" && d.column.index === 7) { const s = 4; doc.rect(d.cell.x + (d.cell.width - s) / 2, d.cell.y + (d.cell.height - s) / 2, s, s); } },
      margin: { left: 14, right: 14 },
    });
    y = doc.lastAutoTable.finalY + 6;
  }
  const obs = lista.filter((p) => p.viajante.restricao_alimentar || p.viajante.acessibilidade);
  if (obs.length) {
    autoTable(doc, {
      startY: y,
      head: [[{ content: "Atenção: restrições e acessibilidade", colSpan: 3, styles: { fillColor: [232, 162, 58], textColor: 255, fontStyle: "bold" } }], ["Passageiro", "Restrição alimentar", "Acessibilidade"]],
      body: obs.map((p) => [p.viajante.nome_completo, p.viajante.restricao_alimentar || "", p.viajante.acessibilidade || ""]),
      styles: { fontSize: 9, cellPadding: 1.8 }, headStyles: { fillColor: [253, 244, 228], textColor: [90, 60, 10] }, margin: { left: 14, right: 14 },
    });
  }
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120); doc.text(`Página ${i} de ${paginas}`, W - 14, doc.internal.pageSize.getHeight() - 8, { align: "right" }); }
  doc.save(nomeArquivo(exc, "lista-de-embarque", "pdf"));
}
