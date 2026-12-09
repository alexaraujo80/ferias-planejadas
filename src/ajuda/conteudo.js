// Conteúdo da Central de ajuda. É a mesma base usada nos guias em PowerPoint.
// Cada guia aponta para a tela do app (pagina = chave do menu) e para um ícone (nome do lucide-react).

export const TRILHAS = [
  { k: "viajante", titulo: "Para quem viaja", desc: "Planejar, comparar propostas, pagar, viajar e fechar as contas, sozinho ou em família." },
  { k: "organizador", titulo: "Para organizadores e agências", desc: "Montar excursões, cotar veículo e hotel, vender passagens, receber e operar a viagem." },
];

export const PRIMEIROS_PASSOS = {
  viajante: [
    ["Crie a sua conta", "Toda conta nova tem 14 dias do plano Família, sem cartão de crédito."],
    ["Cadastre a viagem", "Em Minhas viagens > Nova viagem: destino, datas, quem vai e o orçamento. Ou explore a viagem de demonstração."],
    ["Registre as cotações", "Em Cotações e comparativo > Nova cotação, uma para cada proposta de agência."],
    ["Escolha a melhor", "No Comparativo, ajuste os pesos e selecione a proposta: as parcelas são geradas sozinhas."],
    ["Viaje com o app no bolso", "Instale no celular, siga o roteiro e registre os gastos em poucos toques."],
  ],
  organizador: [
    ["Crie a sua agência", "Em Agência e excursões > Criar minha agência. Os 14 primeiros dias têm o plano Agência completo."],
    ["Monte a excursão", "Nova excursão com datas, capacidade, preço e pontos de embarque."],
    ["Cote veículo e hotel", "Na aba Cotações e custos, registre as propostas e escolha a melhor. O ponto de equilíbrio aparece na hora."],
    ["Abra as vendas", "Mude o status para Vendas abertas, publique a página e registre cada passagem vendida."],
    ["Opere a viagem", "Assentos, quartos, embarque com QR code e o portal do viajante deixam tudo pronto para o dia da saída."],
  ],
};

export const GUIAS = [
  // ------------------------------------------------------------------ VIAJANTE
  {
    id: "comecar", trilha: "viajante", pagina: "viagens", icone: "Plane", titulo: "Criar e organizar viagens",
    resumo: "Cada viagem tem os seus próprios dados: orçamento, cotações, pagamentos, roteiro e despesas.",
    passos: [
      "Abra Minhas viagens e toque em Nova viagem.",
      "Preencha nome, destino, cidades, datas, adultos, crianças e as idades delas.",
      "Informe o orçamento total e quanto pretende guardar por mês até a viagem.",
      "Marque como vão viajar (avião, carro próprio ou alugado, ônibus, cruzeiro). Isso libera atalhos como combustível e pedágio.",
      "Use o seletor Viagem ativa, no menu, para escolher em qual viagem você está trabalhando.",
    ],
    dicas: [
      "Duplicar uma viagem reaproveita o planejamento como modelo.",
      "Arquivar tira a viagem da lista sem apagar nada.",
      "Quer só conhecer? Em Configurações > Dados de demonstração há uma viagem de exemplo, removível em um clique.",
    ],
  },
  {
    id: "dashboard", trilha: "viajante", pagina: "dashboard", icone: "LayoutDashboard", titulo: "Ler o Dashboard",
    resumo: "O resumo da viagem ativa: quanto falta, quanto já foi pago e o que precisa de atenção.",
    passos: [
      "No topo: destino, datas, viajantes e os dias que faltam para embarcar.",
      "Os indicadores mostram orçamento, melhor cotação, proposta escolhida, comprometido, pago e saldo.",
      "Ainda necessário diz quanto falta juntar e quanto isso dá por mês.",
      "Os alertas avisam de parcelas vencendo, cotações expirando, reservas pendentes e orçamento estourado.",
      "Os gráficos comparam orçamento, previsto, contratado e realizado, e mostram a previsão do tempo no destino.",
    ],
    dicas: ["Os números são calculados a partir do que você registra: nada é digitado duas vezes."],
  },
  {
    id: "planejamento", trilha: "viajante", pagina: "planejamento", icone: "Wallet", titulo: "Montar o orçamento no Planejamento",
    resumo: "Cada item tem previsto, contratado e pago. O pago vem das parcelas quitadas, nunca é digitado.",
    passos: [
      "Toque em Novo item, escolha a categoria e informe o valor previsto.",
      "Quando fechar um serviço, preencha o valor contratado.",
      "Use Agendar para gerar as parcelas de um item contratado, ou registre que foi pago à vista.",
      "Acompanhe o desvio de cada item e as barras de previsto contra realizado por categoria.",
      "Exporte a lista em CSV quando precisar.",
    ],
    dicas: [
      "As calculadoras Alimentação, Custos de carro e Custos de cruzeiro lançam os itens previstos com a conta nas observações.",
      "Na alimentação, crianças até 10 anos pagam meia; acima disso contam como adulto. Os clubes 2x1 entram no cálculo.",
      "Recalcular atualiza os mesmos itens, sem duplicar.",
    ],
  },
  {
    id: "cotacoes", trilha: "viajante", pagina: "cotacoes", icone: "FileText", titulo: "Cadastrar cotações das agências",
    resumo: "Registre cada proposta completa para comparar o que realmente está incluído.",
    passos: [
      "Em Cotações e comparativo, toque em Nova cotação.",
      "Informe a agência, a validade, o valor total e as pessoas incluídas.",
      "Preencha entrada, parcelas e encargos.",
      "Detalhe voo (companhia, conexões, bagagem), hotel (categoria e alimentação), traslados, seguro, passeios e cancelamento.",
      "Use os filtros para ver favoritas, válidas, expiradas ou incompletas.",
    ],
    dicas: ["Quanto mais completa a cotação, mais justo o ranking. O app marca as incompletas."],
    plano: "No Gratuito, até 3 cotações por viagem.",
  },
  {
    id: "comparativo", trilha: "viajante", pagina: "cotacoes", icone: "Scale", titulo: "Comparar e escolher a melhor proposta",
    resumo: "O ranking pesa preço, hotel, voo, serviços, pagamento e cancelamento conforme as suas prioridades.",
    passos: [
      "Abra a aba Comparativo.",
      "Ajuste os pesos dos critérios (por exemplo, 35% preço e 20% hospedagem).",
      "Veja a nota de 0 a 100 de cada proposta e toque em Ver cálculo para entender cada critério.",
      "Confira os destaques: menor preço, menor parcela, menor entrada e melhor hospedagem.",
      "Exporte o comparativo se quiser mostrar para a família.",
    ],
    dicas: ["Quando falta uma informação, o critério sai da conta e o peso é redistribuído. O app nunca inventa dados."],
    plano: "Pesos personalizados nos planos Viajante e Família.",
  },
  {
    id: "dayuse", trilha: "viajante", pagina: "cotacoes", icone: "Sun", titulo: "Cotar e ranquear day uses",
    resumo: "Compare clubes, pousadas e parques pelo gasto real do grupo no dia, já contando consumação, cardápio e clubes de benefícios.",
    passos: [
      "Em Cotações e comparativo, abra a aba Day use e informe em quantos dias pretende usar um day use.",
      "Toque em Novo day use e preencha o valor por pessoa, a regra para crianças e se o valor vira consumação (total, parcial ou não).",
      "Marque a estrutura (piscina, praia, espreguiçadeiras, estacionamento...) e se aceita clubes de benefícios.",
      "Em Cardápio, cadastre alguns pratos com preço e quantas pessoas servem. Em Fotos e avaliação, envie até 2 fotos.",
      "Veja o ranking e a sugestão com os melhores day uses para os dias planejados, sem repetir lugar.",
      "Toque em Levar ao Planejamento para lançar o total sugerido no orçamento.",
    ],
    dicas: [
      "O gasto do dia soma a entrada e a comida que passar do crédito de consumação. Crédito que sobra não volta.",
      "Crianças até 10 anos contam como meia porção no cálculo do cardápio.",
    ],
  },
  {
    id: "excursao-viajante", trilha: "viajante", pagina: "viagens", icone: "Bus", titulo: "Viajar de excursão",
    resumo: "Guarde os dados do organizador, do ônibus e do embarque e compare ofertas de excursão lado a lado.",
    passos: [
      "Ao criar a viagem, marque Excursão em Como vão viajar.",
      "Preencha o que já souber: organizador, WhatsApp, local e horário de embarque, veículo, poltronas e o que está incluído.",
      "Em Cotações, cadastre cada oferta como Excursão em grupo, com Cadastur, fretamento ANTT, guia, tipo de ônibus e comodidades.",
      "No Comparativo, o critério Passagens e transporte passa a avaliar o ônibus e as comodidades.",
      "Ao selecionar uma oferta, os dados do organizador e do ônibus vão para a viagem e aparecem no Dashboard.",
    ],
    dicas: ["Confira se o organizador tem Cadastur e se o ônibus tem fretamento registrado na ANTT."],
  },
  {
    id: "pagamentos", trilha: "viajante", pagina: "pagamentos", icone: "CalendarClock", titulo: "Selecionar a proposta e acompanhar os pagamentos",
    resumo: "Ao selecionar uma proposta, o cronograma de entrada e parcelas é montado sozinho.",
    passos: [
      "Na lista de cotações, toque em Selecionar na proposta escolhida.",
      "Confira o resumo, as datas da entrada e da primeira parcela, marque “Entendo que isto registra apenas a minha decisão” e toque em Confirmar seleção.",
      "Em Orçamento e pagamentos, veja as parcelas em Lista, Calendário ou Resumo mensal.",
      "Quando pagar, toque em Pagar na parcela e confirme a data e a forma.",
      "Use Novo pagamento para lançar uma obrigação avulsa.",
    ],
    dicas: [
      "Selecionar registra a sua decisão; a contratação acontece direto com a agência.",
      "Trocar de proposta cancela as parcelas em aberto e mantém as pagas.",
      "Vencimentos próximos e atrasos aparecem como alertas no Dashboard.",
    ],
  },
  {
    id: "roteiro", trilha: "viajante", pagina: "roteiro", icone: "MapPin", titulo: "Montar o roteiro dia a dia",
    resumo: "Atividades por dia e horário, com previsão do tempo, marés e rotas.",
    passos: [
      "Toque em Nova atividade e escolha o tipo: restaurante, passeio, praia, atração, deslocamento ou escala.",
      "Informe dia, horário, cidade, local, valor estimado e se precisa de reserva.",
      "Em praias e passeios, marque se depende de maré baixa ou alta: o app indica o melhor horário.",
      "Use Ver rota no Google Maps para abrir o trajeto do dia.",
      "No dia, toque em Registrar gasto: a atividade vira despesa já preenchida.",
    ],
    dicas: [
      "Marés e tempo vêm da Open-Meteo e são aproximados. Para piscinas naturais, confira também a tábua oficial.",
      "A aba Documentos e reservas guarda links de vouchers, bilhetes e seguro, com o que ainda está pendente.",
    ],
  },
  {
    id: "despesas", trilha: "viajante", pagina: "despesas", icone: "Receipt", titulo: "Registrar gastos durante a viagem",
    resumo: "Lançamento rápido no celular: categoria, valor e pronto.",
    passos: [
      "Em Despesas da viagem, escolha a categoria no Lançamento rápido.",
      "Digite o valor, escolha quem pagou e a forma (Pix, crédito, débito ou dinheiro).",
      "Toque em Registrar despesa.",
      "Para dividir a conta ou usar um clube de desconto, use Despesa detalhada.",
      "Veja o acerto de contas: quem pagou, quem consumiu e quem deve transferir para quem.",
    ],
    dicas: [
      "Compras no crédito contam uma vez: não lance a fatura de novo.",
      "Compras e lembranças e Emergências nascem privadas em viagens compartilhadas.",
      "Sem internet? O lançamento fica guardado no aparelho e sincroniza depois.",
    ],
  },
  {
    id: "beneficios", trilha: "viajante", pagina: "beneficios", icone: "Gift", titulo: "Clubes de desconto, pontos e milhas",
    resumo: "Saiba se a anuidade se paga e quanto vale resgatar os pontos.",
    passos: [
      "Em Benefícios e fidelidade, toque em Novo programa (ou comece pelo Prime Gourmet ou Clube do Rolê).",
      "Cadastre uma adesão por titular, com valor e vigência.",
      "Defina o benefício: 2x1, desconto em % ou em R$.",
      "No roteiro e nas despesas, escolha o clube usado para registrar a economia.",
      "Na aba Pontos e milhas, simule pagar em dinheiro, em pontos ou misto.",
    ],
    dicas: ["O cartão do clube mostra a economia realizada, a prevista e se a anuidade já se pagou."],
  },
  {
    id: "familia", trilha: "viajante", pagina: "viagens", icone: "Users", titulo: "Viajar em família, cada um no seu celular",
    resumo: "Compartilhe a viagem com até 6 pessoas, com papéis e acerto automático.",
    passos: [
      "Na viagem, toque em Compartilhar com a família e depois em Convidar alguém.",
      "Escolha o papel: editor, participante ou leitor.",
      "Envie o link pelo WhatsApp. Ele vale 7 dias e serve para uma pessoa.",
      "Quem não tem conta cria uma gratuita ao abrir o link.",
      "Ligue cada conta a um viajante: quem pagou já vem preenchido nas despesas.",
    ],
    dicas: [
      "Editor mexe no planejamento; participante lança despesas e atividades; leitor só consulta.",
      "Despesas privadas não aparecem para os outros: eles veem só o total em Gastos pessoais.",
    ],
    plano: "Recurso do plano Família.",
  },
  {
    id: "balanco", trilha: "viajante", pagina: "balanco", icone: "BarChart3", titulo: "Fechar a viagem no balanço",
    resumo: "O que foi planejado e o que aconteceu, por categoria e por viajante.",
    passos: [
      "Abra Relatórios e balanço depois da viagem (ou durante, para acompanhar).",
      "Compare previsto e realizado por categoria e veja as despesas inesperadas.",
      "Confira a economia com clubes, pontos e descontos.",
      "Veja o consumo de cada viajante, já com as divisões.",
      "Exporte em CSV ou use Imprimir resumo.",
    ],
    dicas: ["As análises só aparecem quando há dados suficientes, sem chutes."],
  },
  {
    id: "config", trilha: "viajante", pagina: "config", icone: "Settings", titulo: "Backup, planilhas e app no celular",
    resumo: "Seus dados sob o seu controle, em qualquer plano.",
    passos: [
      "Em Configurações, use Exportar backup completo (JSON) e Restaurar a partir de backup.",
      "Importe despesas ou itens do planejamento com Importar planilha CSV (linhas repetidas são ignoradas).",
      "Em App no celular > Como instalar, adicione o app à tela inicial, sem loja de aplicativos.",
      "Veja o Histórico de alterações com o autor de cada mudança.",
      "Excluir todos os dados remove tudo definitivamente.",
    ],
    dicas: ["Instalado, o app abre em tela cheia e funciona sem internet durante a viagem."],
  },

  // ------------------------------------------------------------------ ORGANIZADOR
  {
    id: "org-agencia", trilha: "organizador", pagina: "agencia", icone: "Building2", titulo: "Criar a agência e configurar",
    resumo: "A agência reúne excursões, viajantes, vendas e a equipe.",
    passos: [
      "No menu, abra Agência e excursões.",
      "Em Criar minha agência, informe o nome e, se quiser, CPF ou CNPJ, WhatsApp e e-mail. Toque em Criar agência e testar 14 dias grátis.",
      "Na aba Agência, complete os dados (como o Cadastur): eles vão na página pública, no contrato e no recibo.",
      "Ajuste as Regras de decisão (quando fechar veículo e hotel) e as Cláusulas do contrato, revisadas por um advogado.",
      "Se quiser receber online, conecte o Stripe em Pagamentos online.",
    ],
    dicas: ["Os 14 primeiros dias têm o plano Agência completo, sem cartão."],
  },
  {
    id: "org-equipe", trilha: "organizador", pagina: "agencia", icone: "UserPlus", titulo: "Convidar a equipe",
    resumo: "Titular, vendedor e só leitura, cada um com o que precisa ver.",
    passos: [
      "Abra a aba Equipe e toque em Gerar link de convite.",
      "Escolha o papel: vendedor ou só leitura.",
      "Envie o link para a pessoa; ela entra com a própria conta.",
      "Para trocar o papel ou remover alguém, use a lista da equipe.",
    ],
    dicas: [
      "O vendedor cadastra viajantes, vende e recebe, mas não vê custos, cotações nem lucro.",
      "Só o titular cria e exclui excursões, publica páginas e mexe no financeiro.",
    ],
    plano: "Organizador: até 2 pessoas. Agência: até 5.",
  },
  {
    id: "org-excursao", trilha: "organizador", pagina: "agencia", icone: "Bus", titulo: "Montar uma excursão",
    resumo: "Datas, capacidade, preço, embarques e roteiro.",
    passos: [
      "Na aba Excursões, toque em Nova excursão.",
      "Informe nome, destino, ida e volta, capacidade máxima e preço por passageiro.",
      "Se quiser, informe a taxa de pagamento, impostos e comissão: eles entram no custo por passageiro.",
      "Escreva o roteiro resumido: ele aparece na página pública e no portal do viajante. Os pontos de embarque ficam na aba Resumo e embarques.",
      "Deixe em Planejamento enquanto cota; mude para Vendas abertas quando começar a vender.",
    ],
    dicas: ["Duplicar cria a próxima edição em segundos: copia roteiro, embarques, cotações em aberto, custos, checklist e fotos."],
    plano: "Organizador: até 5 excursões ativas. Agência: ilimitadas.",
  },
  {
    id: "org-cotacoes", trilha: "organizador", pagina: "agencia", icone: "FileText", titulo: "Cotar veículo, hotel e custos",
    resumo: "Compare fretamentos e hospedagens lado a lado.",
    passos: [
      "Na aba Cotações e custos, no bloco Veículo, toque em Cotação: tipo, lugares, valor do fretamento, validade e sinal.",
      "No bloco Hospedagem, toque em Cotação: hotel, diárias e os tipos de quarto com o valor.",
      "Em Novo custo, cadastre guia, seguro, ingressos e taxas, por passageiro ou fixos.",
      "Escolha a cotação vencedora de cada tipo.",
    ],
    dicas: ["O app sugere o veículo mais vantajoso para as vendas atuais e avisa quando uma cotação vai vencer."],
  },
  {
    id: "org-equilibrio", trilha: "organizador", pagina: "agencia", icone: "Target", titulo: "Ponto de equilíbrio e quando fechar",
    resumo: "Quantas passagens pagam a viagem e quanto sobra em cada lotação.",
    passos: [
      "Abra a aba Ponto de equilíbrio da excursão.",
      "Veja quantos passageiros cobrem os custos e o lucro se lotar.",
      "Use o simulador para testar preço, veículo e número de vendidos.",
      "Acompanhe os alertas: fechar veículo e hotel, sinal ao fornecedor, preço que não cobre o custo.",
    ],
    dicas: ["Cada alerta pode ser ocultado por 3 dias. As regras ficam em Agência > Regras de decisão."],
  },
  {
    id: "org-vendas", trilha: "organizador", pagina: "agencia", icone: "Ticket", titulo: "Vender passagens e receber",
    resumo: "Viajante, embarque, poltrona, parcelas e pagamentos em um só lugar.",
    passos: [
      "Na aba Passageiros e vendas, toque em Nova venda.",
      "Busque ou cadastre o viajante (com o consentimento LGPD). Menores ficam ligados a um responsável.",
      "Escolha embarque, poltrona, desconto e as parcelas (sinal e saldo).",
      "Use Registrar pagamento para baixas em dinheiro, Pix ou transferência.",
      "Com o Stripe conectado, gere um link de pagamento: a baixa é automática.",
    ],
    dicas: [
      "Exportar gera a lista completa e a lista para a seguradora em Excel, CSV ou PDF.",
      "Cancelar venda libera a poltrona e o quarto.",
    ],
  },
  {
    id: "org-stripe", trilha: "organizador", pagina: "agencia", icone: "CreditCard", titulo: "Receber online pelo Stripe",
    resumo: "O dinheiro cai direto na conta Stripe da agência, sem taxa do Férias Planejadas.",
    passos: [
      "Em Agência > Pagamentos online, toque em Conectar conta Stripe e conclua o cadastro no Stripe.",
      "Ative o Pix e o cartão na conta Stripe da agência.",
      "Na venda, gere o link de pagamento da parcela ou do saldo e envie pelo WhatsApp.",
      "Quando o viajante paga, a parcela é baixada sozinha.",
    ],
    dicas: ["O link é permanente: cobra sempre o que falta, nunca mais do que o saldo.", "No Brasil, o Stripe não oferece parcelamento no cartão."],
  },
  {
    id: "org-pagina", trilha: "organizador", pagina: "agencia", icone: "Globe", titulo: "Página pública, reservas e lista de espera",
    resumo: "Um link para divulgar a excursão e receber reservas.",
    passos: [
      "Na aba Página pública, adicione até 10 fotos e o texto de apresentação.",
      "Defina o sinal para reservar e o prazo para pagá-lo (padrão 48 horas).",
      "Toque em Publicar página e copie o link para o WhatsApp e as redes.",
      "As reservas chegam como vendas com o selo Página.",
      "Quando lota, a página vira lista de espera; quem entra aparece em Passageiros e vendas > Espera.",
    ],
    dicas: ["Sem pagamento do sinal no prazo, a vaga é liberada sozinha."],
  },
  {
    id: "org-operacao", trilha: "organizador", pagina: "agencia", icone: "Armchair", titulo: "Assentos, quartos e rooming list",
    resumo: "Mapa do ônibus e distribuição dos quartos com a família junta.",
    passos: [
      "Em Passageiros e vendas > Assentos, toque numa poltrona ocupada e depois noutra para mover ou trocar.",
      "Use Distribuir para colocar quem está sem poltrona, com a família lado a lado.",
      "Em Quartos, crie os quartos sugeridos pelo hotel escolhido e toque em Distribuir automaticamente.",
      "Ajuste quem precisar e gere a rooming list em PDF ou Excel para o hotel.",
    ],
    dicas: ["O titular pode deixar o viajante escolher a poltrona pelo portal."],
  },
  {
    id: "org-embarque", trilha: "organizador", pagina: "agencia", icone: "ScanLine", titulo: "Embarque com check-in e QR code",
    resumo: "Saber quem já entrou no ônibus, em cada ponto de embarque.",
    passos: [
      "No dia, abra Passageiros e vendas > Embarque no celular.",
      "Toque em Ler QR code e aponte para o QR do portal do passageiro, ou digite o código de 8 letras.",
      "Ou marque cada nome da lista, agrupada por ponto de embarque.",
      "O contador mostra quantos já embarcaram; o app avisa se a pessoa ainda deve.",
    ],
    dicas: ["A leitura pela câmera funciona no Chrome do Android. No iPhone, digite o código."],
  },
  {
    id: "org-portal", trilha: "organizador", pagina: "agencia", icone: "Smartphone", titulo: "Portal do viajante, WhatsApp e documentos",
    resumo: "Cada passageiro tem um link pessoal com tudo da viagem dele.",
    passos: [
      "No detalhe da venda, toque em Link do portal e envie ao viajante.",
      "No portal ele vê embarque, QR code, poltrona, quarto, parcelas (com botão Pagar) e completa os dados.",
      "Use o menu WhatsApp para mensagens prontas: confirmação, portal, roteiro, lembrete, cobrança e pesquisa.",
      "Gere o Contrato em PDF e o recibo de cada pagamento.",
    ],
    dicas: ["O link do portal é pessoal: não deve ser compartilhado em grupos."],
  },
  {
    id: "org-pos", trilha: "organizador", pagina: "agencia", icone: "BarChart3", titulo: "Depois da viagem: pesquisa, painel e divulgação",
    resumo: "Medir a satisfação e vender a próxima para quem já viajou.",
    passos: [
      "Mude a excursão para Concluída e envie a mensagem Pesquisa pelo WhatsApp.",
      "O viajante dá a nota de 0 a 10 no portal e pode aceitar receber novidades.",
      "Na aba Painel, veja ocupação, lucro, destinos mais lucrativos, clientes que voltam e o NPS.",
      "Em Viajantes > Divulgar excursão, mande a próxima viagem para quem aceitou novidades.",
    ],
    dicas: ["Comece a próxima edição com Duplicar na excursão concluída."],
  },
];

export const FAQ = [
  { trilha: "viajante", p: "Como o day use entra no orçamento?", r: "Na aba Day use, toque em Levar ao Planejamento. O app cria ou atualiza um item em Passeios e excursões com o total sugerido para os dias que você planejou." },
  { trilha: "viajante", p: "Posso comparar uma excursão com um pacote de agência?", r: "Sim. As duas ficam no mesmo comparativo. Na excursão, o critério Passagens e transporte avalia o ônibus, as comodidades, o guia e o registro na ANTT." },
  { trilha: "viajante", p: "O teste grátis cobra alguma coisa?", r: "Não. Toda conta nova tem 14 dias do plano Família, sem cartão. Ao fim, a conta volta para o Gratuito sem cobrança e nada é apagado." },
  { trilha: "viajante", p: "Selecionar uma proposta contrata a agência?", r: "Não. O app só registra a sua decisão e monta o cronograma. A contratação e os pagamentos acontecem direto com a agência." },
  { trilha: "viajante", p: "Por que não consigo digitar o valor pago no Planejamento?", r: "O pago vem das parcelas marcadas como pagas em Orçamento e pagamentos. Assim nenhum gasto é contado duas vezes." },
  { trilha: "viajante", p: "Lancei uma compra no crédito. Preciso lançar a fatura depois?", r: "Não. A compra já conta como realizada; lançar a fatura de novo contaria o gasto duas vezes." },
  { trilha: "viajante", p: "O app funciona sem internet?", r: "Sim, depois de instalado. Os lançamentos ficam guardados no aparelho e sincronizam quando a conexão voltar." },
  { trilha: "viajante", p: "Quem vê as minhas despesas privadas?", r: "Só você. Os outros membros veem apenas a soma em Gastos pessoais, sem descrição, local ou autor." },
  { trilha: "viajante", p: "As marés são exatas?", r: "São aproximadas (Open-Meteo). Para passeios que dependem de maré, confirme na tábua oficial da Marinha." },
  { trilha: "viajante", p: "Como levo meus dados para outro lugar?", r: "Em Configurações: backup completo em JSON e exportação em CSV, em qualquer plano." },
  { trilha: "organizador", p: "O vendedor vê quanto a agência lucra?", r: "Não. Custos, cotações, ponto de equilíbrio, lucro e o Painel são só do titular." },
  { trilha: "organizador", p: "O Férias Planejadas cobra taxa sobre as vendas?", r: "Não. O dinheiro vai direto para a conta Stripe da agência; só há as tarifas do próprio Stripe." },
  { trilha: "organizador", p: "Posso vender sem o Stripe?", r: "Sim. Registre os pagamentos manualmente em cada venda (dinheiro, Pix, transferência ou boleto)." },
  { trilha: "organizador", p: "O que acontece com a reserva feita pela página se o sinal não for pago?", r: "Depois do prazo (padrão 48 horas), a reserva expira e a vaga volta a ficar livre." },
  { trilha: "organizador", p: "Menor de idade precisa de CPF?", r: "Não é obrigatório, mas o cadastro aparece como incompleto. Ligue o menor a um responsável para o contrato e a lista de passageiros." },
  { trilha: "organizador", p: "O contrato já está pronto para usar?", r: "O texto inicial é só um ponto de partida. Peça a um advogado para revisar as regras de desistência, multa e reembolso." },
  { trilha: "organizador", p: "Como gero a lista de passageiros para o fretamento e o seguro?", r: "Em Passageiros e vendas > Exportar: lista completa e lista para a seguradora em Excel, CSV ou PDF." },
  { trilha: "organizador", p: "Qual a diferença entre os planos Organizador e Agência?", r: "Organizador (R$ 59,90/mês): até 5 excursões ativas e equipe de 2 pessoas. Agência (R$ 129,90/mês): excursões ilimitadas, equipe de 5 e página com a marca própria. Os dois incluem tudo do plano Família." },
];

/** Busca simples, sem acento e sem maiúsculas, em títulos, passos, dicas e FAQ. */
export const normalizar = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function buscarAjuda(termo, trilha) {
  const t = normalizar(termo).trim();
  const guias = GUIAS.filter((g) => !trilha || g.trilha === trilha);
  const faq = FAQ.filter((f) => !trilha || f.trilha === trilha);
  if (!t) return { guias, faq };
  const palavras = t.split(/\s+/).filter(Boolean);
  const casa = (txt) => palavras.every((p) => normalizar(txt).includes(p));
  return {
    guias: guias.filter((g) => casa([g.titulo, g.resumo, ...g.passos, ...(g.dicas || []), g.plano].join(" "))),
    faq: faq.filter((f) => casa(`${f.p} ${f.r}`)),
  };
}

/** Guia sugerido para a tela aberta (botão de ajuda do cabeçalho). */
export const guiaDaPagina = (pagina) => GUIAS.find((g) => g.pagina === pagina && (pagina !== "viagens" || g.id === "comecar"))?.id || null;
