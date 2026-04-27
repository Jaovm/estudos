import { jsPDF } from "jspdf";

// Req 5: PDF profissional — cabeçalho com faixa, tabela formatada com zebra,
// margens generosas, tipografia hierárquica e rodapé com paginação.

interface ItemSeq {
  ordem: number;
  nome: string;
  tipo: string;
  atual: boolean;
}

const TIPO_LABEL: Record<string, string> = {
  exatas: "Exatas",
  humanas: "Humanas",
  hibrida: "Híbrida",
};

// Paleta (RGB) alinhada ao tema do app
const COR_PRIMARIA: [number, number, number] = [99, 102, 241]; // indigo-500
const COR_TEXTO: [number, number, number] = [17, 24, 39]; // slate-900
const COR_MUTED: [number, number, number] = [107, 114, 128]; // slate-500
const COR_ZEBRA: [number, number, number] = [248, 250, 252]; // slate-50
const COR_BORDA: [number, number, number] = [226, 232, 240]; // slate-200
const COR_HEADER_BG: [number, number, number] = [241, 245, 249]; // slate-100

export function exportarCicloPdf(
  rodada: number,
  sequenciaIds: string[],
  posicaoAtual: number,
  mapaDisc: Map<string, { nome: string; tipo_cognitivo: string }>,
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 56; // margens generosas

  // ─── Cabeçalho com faixa colorida ────────────────────────────────────────
  doc.setFillColor(...COR_PRIMARIA);
  doc.rect(0, 0, pageW, 96, "F");

  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text("Painel de Estudos", margin, 44);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(`Cronograma do Ciclo · Rodada ${rodada}`, margin, 64);

  // Metadados à direita do cabeçalho
  const dataStr = new Date().toLocaleString("pt-BR");
  doc.setFontSize(9);
  const meta1 = `Gerado em ${dataStr}`;
  const meta2 = `${sequenciaIds.length} blocos · posição ${posicaoAtual + 1}`;
  doc.text(meta1, pageW - margin, 44, { align: "right" });
  doc.text(meta2, pageW - margin, 60, { align: "right" });

  // ─── Tabela ──────────────────────────────────────────────────────────────
  let y = 130;

  // Larguras das colunas (somam para pageW - 2*margin)
  const colX = {
    marker: margin,
    ordem: margin + 26,
    nome: margin + 60,
    tipo: pageW - margin - 100,
    status: pageW - margin - 40,
  };
  const tableW = pageW - margin * 2;

  // Cabeçalho da tabela
  doc.setFillColor(...COR_HEADER_BG);
  doc.rect(margin, y, tableW, 26, "F");
  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.5);
  doc.line(margin, y + 26, pageW - margin, y + 26);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COR_MUTED);
  doc.text("#", colX.ordem, y + 17);
  doc.text("DISCIPLINA", colX.nome, y + 17);
  doc.text("TIPO", colX.tipo, y + 17);
  doc.text("STATUS", colX.status, y + 17);
  y += 26;

  const itens: ItemSeq[] = sequenciaIds.map((id, i) => {
    const d = mapaDisc.get(id);
    return {
      ordem: i + 1,
      nome: d?.nome ?? "(disciplina removida)",
      tipo: TIPO_LABEL[d?.tipo_cognitivo ?? ""] ?? d?.tipo_cognitivo ?? "—",
      atual: i === posicaoAtual,
    };
  });

  const lineH = 22;
  const bottomLimit = pageH - 60;

  doc.setFontSize(10);

  itens.forEach((it, idx) => {
    // Quebra de página
    if (y + lineH > bottomLimit) {
      desenharRodape(doc, pageW, pageH, margin);
      doc.addPage();
      y = margin + 8;
      // Mini-cabeçalho de continuação
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...COR_PRIMARIA);
      doc.text(`Cronograma · Rodada ${rodada} (continuação)`, margin, y);
      y += 22;
      // Re-desenha cabeçalho da tabela
      doc.setFillColor(...COR_HEADER_BG);
      doc.rect(margin, y, tableW, 26, "F");
      doc.setDrawColor(...COR_BORDA);
      doc.line(margin, y + 26, pageW - margin, y + 26);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...COR_MUTED);
      doc.text("#", colX.ordem, y + 17);
      doc.text("DISCIPLINA", colX.nome, y + 17);
      doc.text("TIPO", colX.tipo, y + 17);
      doc.text("STATUS", colX.status, y + 17);
      y += 26;
      doc.setFontSize(10);
    }

    // Zebra
    if (idx % 2 === 0) {
      doc.setFillColor(...COR_ZEBRA);
      doc.rect(margin, y, tableW, lineH, "F");
    }

    // Marcador da linha atual (barra colorida lateral)
    if (it.atual) {
      doc.setFillColor(...COR_PRIMARIA);
      doc.rect(margin, y, 3, lineH, "F");
    }

    // Conteúdo
    doc.setTextColor(...COR_TEXTO);
    doc.setFont("helvetica", it.atual ? "bold" : "normal");
    doc.text(String(it.ordem).padStart(2, "0"), colX.ordem, y + 15);

    // Nome com truncamento se muito longo
    const nomeMaxW = colX.tipo - colX.nome - 8;
    let nome = it.nome;
    while (doc.getTextWidth(nome) > nomeMaxW && nome.length > 1) {
      nome = nome.slice(0, -1);
    }
    if (nome !== it.nome) nome = nome.slice(0, -1) + "…";
    doc.text(nome, colX.nome, y + 15);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(...COR_MUTED);
    doc.text(it.tipo, colX.tipo, y + 15);

    if (it.atual) {
      // Pílula "ATUAL"
      doc.setFillColor(...COR_PRIMARIA);
      doc.roundedRect(colX.status, y + 4, 44, 14, 3, 3, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text("ATUAL", colX.status + 22, y + 13.5, { align: "center" });
      doc.setFontSize(10);
    } else if (idx < posicaoAtual) {
      doc.setTextColor(...COR_MUTED);
      doc.setFontSize(8);
      doc.text("✓ feito", colX.status, y + 14);
      doc.setFontSize(10);
    } else {
      doc.setTextColor(...COR_MUTED);
      doc.setFontSize(8);
      doc.text("—", colX.status, y + 14);
      doc.setFontSize(10);
    }

    // Linha divisória sutil
    doc.setDrawColor(...COR_BORDA);
    doc.setLineWidth(0.3);
    doc.line(margin, y + lineH, pageW - margin, y + lineH);

    y += lineH;
  });

  // Rodapé na última página + paginação em todas
  desenharRodape(doc, pageW, pageH, margin);
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COR_MUTED);
    doc.text(`Página ${p} de ${totalPages}`, pageW - margin, pageH - 24, { align: "right" });
  }

  doc.save(`ciclo-rodada-${rodada}.pdf`);
}

function desenharRodape(
  doc: jsPDF,
  pageW: number,
  pageH: number,
  margin: number,
) {
  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.5);
  doc.line(margin, pageH - 40, pageW - margin, pageH - 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COR_MUTED);
  doc.text("Painel de Estudos · gerado automaticamente", margin, pageH - 24);
}
