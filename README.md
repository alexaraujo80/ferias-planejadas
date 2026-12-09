# Férias Planejadas

Aplicação web para planejar viagens de férias: orçamento, cotações de agências com comparativo de custo-benefício, proposta selecionada com cronograma de parcelas, roteiro, despesas durante a viagem, clubes de benefícios (Prime Gourmet, Clube do Rolê), pontos e milhas, e balanço final.

## Arquitetura

| Camada | Tecnologia | Onde |
| --- | --- | --- |
| Interface | React 18 + Vite, Recharts, Lucide | `src/App.jsx`, `src/styles.css` |
| Regras de negócio | Funções puras (cálculos, pontuação, parcelas, acerto) | topo de `src/App.jsx` |
| Persistência | Supabase (Postgres + Auth + RLS) ou navegador | `src/lib/storage.js` |
| Banco | Uma tabela por entidade, chave `(user_id, id)`, FK para a viagem | `supabase/schema.sql` |
| Hospedagem | Vercel, a partir do GitHub | `vercel.json` |

**Como os dados são gravados.** A interface mantém o estado em memória. A cada alteração, `storage.js` compara com o último estado confirmado no banco e envia apenas os registros alterados (upsert) e as exclusões. Se a conexão falhar, nada se perde: a sincronização é repetida automaticamente. Ao voltar para a aba, os dados são recarregados para refletir alterações feitas em outro aparelho.

**Isolamento de dados.** Cada tabela tem RLS forçada: um usuário só lê, cria, altera e exclui linhas com o próprio `user_id`. Isso é garantido pelo banco, não por filtros da tela. O campo `plan` do perfil não pode ser alterado pelo navegador.

**Sem Supabase configurado**, o app funciona salvando apenas no navegador (`localStorage`), útil para testar. Os dados não passam para outros aparelhos.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha com os dados do Supabase (opcional)
npm run dev
```

## Configurar o Supabase (uma vez)

1. Crie um projeto em <https://supabase.com> (o plano gratuito atende ao uso pessoal).
2. Em **SQL Editor → New query**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**. O script pode ser executado de novo sem perder dados.
3. Em **Authentication → URL Configuration**:
   - **Site URL**: o endereço da Vercel, por exemplo `https://www.feriasplanejadas.com.br`.
   - **Redirect URLs**: o mesmo endereço e `http://localhost:5173` para desenvolvimento.
4. Em **Authentication → Providers → Email**, mantenha a confirmação de e-mail ativada (recomendado).
5. Em **Project Settings → API**, copie a **Project URL** e a chave **anon / publishable**.

> A chave `service_role` nunca deve ir para o frontend nem para variáveis `VITE_*`.

## Publicar (GitHub + Vercel)

```bash
git init
git add .
git commit -m "Férias Planejadas: MVP"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/ferias-planejadas.git
git push -u origin main
```

Na Vercel: **Add New → Project → Import** o repositório. O framework Vite é detectado. Em **Environment Variables**, cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e clique em **Deploy**. Cada `git push` na `main` publica uma nova versão.

## Primeiro acesso

Crie a conta na tela de entrada e confirme o e-mail. Se você já usava o app salvando no navegador, ele oferece enviar esses dados para a sua conta. Também é possível restaurar um backup JSON em **Configurações**.

## Critérios de aceitação do MVP

| # | Critério | Status |
| --- | --- | --- |
| 1 | Criar viagem com datas, destino, viajantes e orçamento | Atendido |
| 2 | Cadastrar três ou mais cotações | Atendido |
| 3 | Comparar totais, parcelas e serviços | Atendido |
| 4 | Alterar pesos e ver o ranking recalculado | Atendido |
| 5 | Selecionar proposta e gerar cronograma sem duplicidade | Atendido |
| 6 | Registrar despesas antes e durante a viagem | Atendido |
| 7 | Ver saldo restante e pagamentos pendentes | Atendido |
| 8 | Consultar o balanço final | Atendido |
| 9 | Exportar para CSV | Atendido |
| 10 | Atualizar a página sem perder registros | Atendido (nuvem ou navegador) |
| 11 | Usar no celular e no desktop | Atendido |
| 12 | Publicar na Vercel a partir do GitHub | Pronto para publicar (passos acima) |
| 13 | Credenciais e dados protegidos | Chave pública + RLS forçada; sem segredos no código |

## Módulo Organizador de Excursões (Fase 1)

Área **Agência e excursões** no menu. Para organizadores de excursões e agências: cotações de veículo e hospedagem, outros custos, ponto de equilíbrio, lucro por lotação, simulador e sugestão de veículo, com equipe e papéis.

| Item | Onde |
| --- | --- |
| Banco, RLS e funções | `supabase/005_organizador.sql` |
| Telas | `src/modulos/organizador/` (`OrganizadorPage.jsx`, `Excursao.jsx`) |
| Cálculos (funções puras) | `src/modulos/organizador/lib/calculos.js`, testes com `npm test` |
| Acesso ao Supabase | `src/modulos/organizador/lib/dados.js` |
| Componentes base compartilhados | `src/components/ui.jsx`, `src/lib/format.js` |

**Papéis.** Titular (dono): vê e altera tudo. Vendedor: vê excursões e embarques, **não** vê cotações, custos nem lucro. Só leitura: consulta. Quem vê o quê é garantido pela RLS no banco.

**Planos.** A agência usa o plano do titular. Toda agência nova tem 14 dias do plano Agência, sem cartão. Depois:

| Plano | Excursões ativas | Equipe | Vendas |
| --- | --- | --- | --- |
| Gratuito / Viajante / Família | 1 (só em planejamento) | só o titular | não |
| Organizador | 5 | 2 pessoas | sim |
| Agência | ilimitadas | 5 pessoas | sim |

Os planos Organizador e Agência incluem tudo do Família.

### Fase 2: viajantes, vendas e exportação

- **Aba Viajantes** (CRM): base de viajantes da agência, busca por nome, CPF ou telefone, histórico de viagens, clientes recorrentes e cadastros incompletos para o seguro. Consentimento LGPD obrigatório no cadastro; o titular pode apagar os dados pessoais de quem pedir (as vendas ficam no histórico como “Viajante removido”).
- **Aba Passageiros e vendas** (em cada excursão): venda com valor, desconto, embarque, poltrona e parcelas (carnê da agência: entrada + parcelas mensais); pagamentos manuais (Pix, dinheiro, cartão, transferência); baixa automática das parcelas; inadimplência; cancelamento e reembolso; cobrança pronta pelo WhatsApp.
- **Exportar**: Excel para a seguradora (aba “Seguradora” + lista completa), CSV (separado por “;”, abre no Excel) e lista de embarque em PDF por ponto de embarque, com caixa de presença.
- O status da venda (reservado, sinal pago, quitado, cancelado, reembolsado) e o valor pago são calculados pelo banco. O ponto de equilíbrio passa a usar as passagens vendidas de verdade.
- O vendedor cadastra viajantes e registra vendas e pagamentos; só o titular exclui.
- Arquivos: `supabase/006_organizador_vendas.sql`, `src/modulos/organizador/Vendas.jsx`, `Viajantes.jsx`, `lib/vendas.js`, `lib/exportar.js`.

### Fase 3: pagamentos online (Stripe Connect) e painel financeiro

- **Conta Stripe da agência**: em *Agência > Pagamentos online*, o titular clica em “Conectar conta Stripe” e faz o cadastro no próprio Stripe (CPF ou CNPJ, banco, documento). A conta é da agência, com painel completo do Stripe: o dinheiro cai direto nela e as taxas do Stripe são descontadas lá. O Férias Planejadas não cobra taxa sobre as vendas.
- **Link de pagamento** (na venda): parcelas em atraso, uma parcela, o saldo ou outro valor. O endereço `/pagar/<código>` não expira: a cada abertura o servidor cria um checkout novo no Stripe da agência com o valor ainda devido (Pix e/ou cartão, conforme a conta e a escolha da agência). Mensagem pronta para o WhatsApp.
- **Baixa automática**: o webhook das contas conectadas registra o pagamento (origem “Stripe”), dá baixa nas parcelas e atualiza o status. Reembolsos feitos no painel do Stripe também são registrados. Pagamento a mais (dois links pagos juntos) aparece como crédito a devolver.
- **Aba Financeiro**: total vendido, recebido, a receber, em atraso, próximos 30 dias; para o titular, custo total, lucro projetado, resultado em caixa e lucro com lotação total por excursão; quem está devendo (com cobrança pelo WhatsApp); recebido por mês e por forma de pagamento.
- O Stripe não oferece parcelamento no cartão no Brasil: cada parcela do carnê tem o próprio link.
- Arquivos: `supabase/007_organizador_pagamentos.sql`, `api/organizador/` (`stripe.js`, `pagar.js`, `webhook.js`, `_logica.js`), `src/modulos/organizador/PagamentosOnline.jsx`, `Financeiro.jsx`.

**Ativar a Fase 3 (uma vez):**
1. Supabase → SQL Editor: execute `supabase/007_organizador_pagamentos.sql`.
2. Stripe → **Connect**: ative o Connect na sua conta (modelo “plataforma” / SaaS, contas conectadas com painel completo do Stripe). Em *Connect > Configurações > Marca*, preencha nome, ícone e cor do Férias Planejadas: eles aparecem no cadastro das agências.
3. Stripe → **Desenvolvedores > Webhooks > Adicionar destino**: escolha **Contas conectadas**, endereço `https://www.feriasplanejadas.com.br/api/organizador/webhook`, eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `refund.created`, `refund.updated` e `account.updated`.
4. Vercel → Settings → Environment Variables: crie `STRIPE_CONNECT_WEBHOOK_SECRET` com o segredo (whsec_…) desse destino. É diferente do `STRIPE_WEBHOOK_SECRET` das assinaturas. Depois, faça um novo deploy.
5. Teste: conecte a sua própria agência, gere um link de “Outro valor” de R$ 1,00 e pague com Pix. A venda deve receber a baixa em segundos.

### Fase 4: checklist, alertas de decisão e página pública

- **Checklist “pronta para viajar”** (aba Checklist): modelo com fretamento autorizado, Licença de Viagem e lista de passageiros com o motorista, motoristas, hotel, rooming list, seguro, cadastros, autorização de menores, pagamentos, roteiro e lista de embarque. Itens automáticos conferidos pelo app (veículo/hotel fechados, cadastros completos, menores, quitação). Situação: pendente, ok, não se aplica; % concluído; itens próprios; “Salvar como modelo” para as próximas excursões.
- **Alertas de decisão** (no topo da excursão e contados na lista): fechar veículo e hotel pelas suas regras (% do ponto de equilíbrio ou dias antes), cotação vencendo, prazo do sinal ao fornecedor, veículo mais vantajoso com as vendas atuais, preço que não cobre o custo, quitação, atrasos, reservas da página vencendo e checklist atrasado. Cada alerta pode ser ocultado por 3 dias.
- **Página pública** (aba Página pública, só o titular): `/e/<agência>/<excursão>`, gerada no servidor (com prévia no WhatsApp), fotos, roteiro, embarques, preço, vagas e formulário de reserva com consentimento LGPD. Com o Stripe conectado e sinal definido, o viajante vai direto para o pagamento do sinal; sem pagamento no prazo (padrão 48 h), a vaga é liberada sozinha. Sem Stripe, a reserva chega como “Reservado” para a agência combinar o pagamento.
- Fotos: bucket público `excursao-fotos` no Supabase Storage (criado pelo script), até 10 por excursão, reduzidas no aparelho antes do envio.
- Arquivos: `supabase/008_organizador_checklist_pagina.sql`, `api/organizador/_excursao.js` e `_pagina.js`, `src/modulos/organizador/Checklist.jsx`, `PaginaPublica.jsx`, `lib/alertas.js`, `lib/checklist.js`.

**Ativar a Fase 4:** execute `supabase/008_organizador_checklist_pagina.sql` no SQL Editor e publique. Não há variável nova.

### Fase 5: operação da viagem, portal do viajante e painel

- **Assentos** (Passageiros e vendas > Assentos): mapa do veículo (2+2, 2+1 ou 1+1). Toque numa poltrona ocupada e depois numa livre para mover, ou noutra ocupada para trocar. “Distribuir” coloca quem está sem poltrona, com a família lado a lado. Opção do titular: o viajante escolhe a poltrona pelo portal.
- **Quartos e rooming list** (> Quartos): sugestão de quartos pelo tipo do hotel escolhido, distribuição automática mantendo responsável e menores juntos, ajuste manual e rooming list em PDF e Excel.
- **Embarque** (> Embarque): lista por ponto de embarque com contador, marcação de presença, leitura do QR code pela câmera do celular (Chrome no Android) ou digitação do código. Avisa quando quem embarca ainda tem saldo.
- **Lista de espera** (> Espera): quando a excursão lota, a página pública troca o formulário de reserva pela lista de espera. Aviso de vaga aberta, mensagem pronta para o WhatsApp e botão “Vender” que já cadastra a pessoa.
- **Portal do viajante** `/v/<código>` (sem login, link pessoal de cada venda): contagem regressiva, QR code de embarque, poltrona, quarto e colegas de quarto, parcelas com botão Pagar (Stripe), escolha de poltrona, complemento de dados (CPF, RG, emergência, cuidados), roteiro e, depois da viagem, a pesquisa de satisfação (0 a 10) com a opção de receber novidades.
- **Detalhe da venda:** mensagens prontas para o WhatsApp (confirmação, portal, roteiro, lembrete de embarque, cobrança, pesquisa), link do portal, **contrato em PDF** e **recibo em PDF** de cada pagamento. As cláusulas ficam em Agência > Cláusulas do contrato (o texto inicial deve ser revisado por um advogado).
- **Duplicar excursão** (titular): copia roteiro, preço, embarques, cotações em aberto, custos, checklist zerado e fotos, ajustando as datas.
- **Painel** (titular): ocupação média, lucro projetado, % de clientes que voltaram, NPS, destinos que mais dão lucro, ocupação por excursão, clientes que mais viajam e comentários das pesquisas.
- **Viajantes:** filtro “Aceitam novidades”, divulgação de uma excursão por WhatsApp para essa lista e exportação dos contatos em CSV.
- Servidor: as páginas públicas (pagamento, excursão e portal) ficam numa única função, `api/organizador/publico.js`, para caber no limite de 12 funções do plano Hobby da Vercel (o projeto usa 10).
- Arquivos: `supabase/009_organizador_diferenciais.sql`, `api/organizador/publico.js`, `_portal.js`, `_pagar.js`, `_excursao.js`, `src/modulos/organizador/Operacao.jsx`, `Painel.jsx`, `lib/assentos.js`, `lib/mensagens.js`, `lib/documentos.js`, `lib/painel.js`.

**Ativar a Fase 5:** execute `supabase/009_organizador_diferenciais.sql` no SQL Editor e publique. O `vercel.json` já traz as novas rotas (`/v/...`) e libera a câmera para a leitura do QR code. Não há variável nova.

### Day use e viagem por excursão (v1.8.0)

- **Day use** (Cotações > aba Day use): valor por pessoa, regra para crianças, se o valor vira consumação (total, parcial ou não), estrutura oferecida, cardápio com preços, clubes de benefícios aceitos, até 2 fotos (comprimidas para 720 px) e avaliação.
- **Ranking:** nota de 0 a 100 com preço do dia 35%, estrutura 25%, cardápio 15%, clubes 10% e avaliação 15%. O custo do dia soma a entrada e a comida que passa do crédito de consumação; crianças até 10 anos contam meia porção.
- **Dias planejados:** informe quantos dias de day use a viagem terá e o app sugere os N melhores, sem repetir lugar. O botão "Levar ao Planejamento" cria ou atualiza o item no orçamento (Passeios e excursões).
- **Viagem por excursão:** a opção "Excursão" em Como vão viajar abre os dados do organizador, Cadastur, embarque, horários, veículo, poltronas, quarto, o que está incluído, bagagem, documentos e regras de cancelamento. O Dashboard mostra o cartão "Sua excursão".
- **Comparar excursões:** em Cotações, o tipo "Excursão em grupo" troca a aba Passagens por Excursão (Cadastur, ANTT, guia, tipo de ônibus, comodidades, paradas, roteiro). No comparativo, o critério "Passagens e transporte" avalia o ônibus. Ao selecionar a oferta, os dados vão para a viagem.
- Arquivos: `supabase/010_day_use.sql`, `src/components/DayUse.jsx`, `src/components/Excursao.jsx`, `src/lib/dayuse.js`, `src/lib/excursao.js`, `src/lib/viagem.test.js`.

**Ativar:** execute `supabase/010_day_use.sql` no SQL Editor. Enquanto a tabela não existir, a aba Day use avisa e o resto do app funciona normalmente.

### Ativar (uma vez)

1. **Supabase → SQL Editor:** execute, nesta ordem, `supabase/005_organizador.sql`, `006_organizador_vendas.sql`, `007_organizador_pagamentos.sql` `008_organizador_checklist_pagina.sql` `009_organizador_diferenciais.sql` e `010_day_use.sql` (depois dos scripts 1 a 4). Podem ser executados de novo sem perder dados.
2. **Stripe → Catálogo de produtos:** crie os produtos **Organizador** e **Agência**, cada um com dois preços recorrentes e estas *lookup keys*:
   - `organizador_mensal` (R$ 59,90/mês) e `organizador_anual` (R$ 599/ano)
   - `agencia_mensal` (R$ 129,90/mês) e `agencia_anual` (R$ 1.299/ano)
3. **Stripe → Portal do cliente → Produtos:** inclua Organizador e Agência na lista de planos entre os quais o cliente pode trocar.
4. Publique (GitHub → Vercel). O webhook já reconhece os novos planos.

Convites para a equipe usam links `https://SEU-DOMINIO/?convite_agencia=…`, válidos por 7 dias e de uso único.

## Limitações desta versão

- Anexos são links. Envio de arquivos exige Supabase Storage com bucket privado (planejado).
- Excluir a **conta** (não só os dados) exige uma Edge Function com `service_role`. Hoje: **Configurações → Excluir todos os dados** apaga os registros; a conta pode ser removida pelo painel do Supabase.
- Edição simultânea do mesmo registro em dois aparelhos: vale a última gravação.
- O pacote JavaScript tem cerca de 280 kB compactado; dividir por tela é uma melhoria futura.

## Planos, teste grátis e Stripe

| | Gratuito | Viajante | Família |
| --- | --- | --- | --- |
| Preço | R$ 0 | R$ 7,90/mês ou R$ 79/ano | R$ 12,90/mês ou R$ 129/ano |
| Viagens ativas | 1 | Ilimitadas | Ilimitadas |
| Cotações por viagem | 3 | Ilimitadas | Ilimitadas |
| Pesos do comparativo | Padrão | Personalizados | Personalizados |
| Clubes e programas | 1 (1 adesão) | Ilimitados | Ilimitados |
| Importação CSV | — | Sim | Sim |
| Viagem compartilhada | — | — | Até 6 pessoas (próxima etapa) |

O plano anual equivale a 10 meses (2 meses grátis). Toda conta nova recebe **14 dias do Família, sem cartão**. Ao fim, a conta volta para o Gratuito, sem cobrança. Quem assina durante o teste só é cobrado quando ele termina.

**Onde cada coisa é configurada:** os limites ficam na tabela `plan_limits` do Supabase e podem ser editados no Table Editor, sem deploy. Preços, cupons, métodos de pagamento e o portal do cliente ficam no Stripe. O plano de uma conta só muda pelo webhook do Stripe; o navegador não consegue alterá-lo.

**Ao cair de plano, nada é apagado.** Os limites só impedem criar itens acima do permitido. Viagens, cotações e clubes que já existem continuam editáveis.

### Passo a passo

1. **Banco:** no SQL Editor do Supabase, execute `supabase/002_planos_stripe.sql` (depois do `schema.sql`).
2. **Produtos no Stripe** (comece em modo de teste): em **Catálogo de produtos**, crie os produtos *Viajante* e *Família*, cada um com dois preços recorrentes em BRL. Em cada preço, abra "Opções avançadas" e preencha a **lookup key** exatamente assim:

   | Produto | Preço | Lookup key |
   | --- | --- | --- |
   | Viajante | R$ 7,90 mensal | `viajante_mensal` |
   | Viajante | R$ 79,00 anual | `viajante_anual` |
   | Família | R$ 12,90 mensal | `familia_mensal` |
   | Família | R$ 129,00 anual | `familia_anual` |

   Para mudar um preço depois, crie o novo preço e **transfira a lookup key** para ele. A página de planos atualiza sozinha.
3. **Métodos de pagamento:** em **Configurações → Pagamentos → Métodos de pagamento**, ative Cartões, Boleto e Pix.
4. **Portal do cliente:** em **Configurações → Billing → Portal do cliente**, ative cancelamento de assinatura, atualização da forma de pagamento, histórico de faturas e **troca de plano** entre os quatro preços acima.
5. **Webhook:** em **Desenvolvedores → Webhooks → Adicionar destino**, use `https://www.feriasplanejadas.com.br/api/webhook` e selecione os eventos:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`.
6. **Variáveis na Vercel** (Settings → Environment Variables), **sem** o prefixo `VITE_`:

   | Nome | Onde encontrar |
   | --- | --- |
   | `STRIPE_SECRET_KEY` | Stripe → Desenvolvedores → Chaves de API (`sk_test_...` no modo de teste) |
   | `STRIPE_WEBHOOK_SECRET` | Na tela do webhook criado (`whsec_...`) |
   | `SUPABASE_SERVICE_ROLE_KEY` | Criada pela integração Supabase ↔ Vercel; confira se existe |
   | `SUPABASE_URL` | Criada pela integração; ou use o mesmo valor de `VITE_SUPABASE_URL` |

7. Faça **Redeploy**. Teste com o cartão `4242 4242 4242 4242`, qualquer data futura e qualquer CVC.
8. Quando estiver tudo certo, repita os passos 2 a 6 no **modo de produção** do Stripe e troque as chaves na Vercel.

### Formas de pagamento no Brasil

Cartão de crédito Visa e Mastercard e boleto funcionam na assinatura com renovação automática. O Pix fica disponível no plano anual como **pagamento único de 12 meses**, sem renovação automática, porque o Pix recorrente (Pix Automático) não está disponível para contas Stripe no Brasil. Amex, Elo e Hipercard não são aceitos pelo Stripe no Brasil.

## Viagens compartilhadas em família (plano Família)

O organizador convida até 5 pessoas por viagem (6 no total). Cada uma usa a própria conta, no próprio celular. Os convidados podem ter conta gratuita.

| Papel | Pode |
| --- | --- |
| Organizador | Tudo: convidar, mudar papéis, remover pessoas, arquivar e excluir a viagem |
| Editor | Editar orçamento, cotações, pagamentos, roteiro, documentos e despesas |
| Participante | Lançar despesas e atividades e alterar as próprias; consultar o restante |
| Leitor | Somente consultar |

**Como convidar:** em *Minhas viagens*, toque no ícone de pessoas no cartão da viagem, escolha o papel e gere o link. Ele pode ser copiado ou enviado pelo WhatsApp, vale 7 dias e serve para uma pessoa. Quem abre o link e ainda não tem conta cria uma; o convite é aceito automaticamente após o login.

**Despesas privadas:** as despesas em *Compras e lembranças* e *Emergências* nascem privadas, e qualquer despesa pode ser marcada ou desmarcada como privada. Uma despesa privada só é visível para quem a cadastrou, inclusive em relação ao organizador. Os demais recebem apenas a soma, exibida como *Gastos pessoais (privados)*, para que o orçamento da família continue correto. Ela não entra no acerto de contas. A regra é aplicada pelo banco (RLS): os aparelhos dos outros membros não recebem esses registros.

**O que continua pessoal:** clubes de benefícios, pontos e milhas, e as outras viagens de cada um.

**Se o organizador sair do plano Família**, os convidados passam a apenas consultar a viagem. Nada é apagado, e tudo volta ao normal quando ele assinar de novo.

**Atualização ao vivo:** o que um membro lança aparece para os outros em segundos (Supabase Realtime). O histórico registra quem fez cada alteração.

### Instalação

No SQL Editor do Supabase, execute `supabase/003_compartilhamento.sql` depois dos scripts 1 e 2. Ordem completa para uma instalação nova: `schema.sql`, `002_planos_stripe.sql`, `003_compartilhamento.sql`. Todos podem ser executados de novo sem perder dados.

## Marés no roteiro (Open-Meteo)

Em cada dia do Roteiro aparecem os horários aproximados de maré alta e baixa da cidade das atividades (ou do destino da viagem). Praias, passeios e escalas de cruzeiro podem ser marcados como "melhor com maré baixa" ou "alta"; o app mostra o horário mais próximo e avisa se o horário planejado está a mais de 1h30 dele.

- **Fonte:** Open-Meteo Marine (`sea_level_height_msl`), com coordenadas pela Open-Meteo Geocoding. Preamares e baixa-mares são calculadas a partir da série horária. Valores aproximados, em relação ao nível médio do mar; **não servem para navegação**.
- **Janela de previsão:** 8 dias. Para viagens mais distantes, o dia mostra a partir de quando os horários estarão disponíveis, com link para a tábua oficial da Marinha.
- **Cidades longe do mar** (mais de 40 km do ponto marítimo mais próximo) não exibem marés.
- **Licença:** o uso gratuito da Open-Meteo é para fins não comerciais. Como o app tem planos pagos, contrate um plano comercial em open-meteo.com/en/pricing e cadastre a chave na Vercel como `OPEN_METEO_API_KEY` (sem prefixo `VITE_`). Com a chave, a função `/api/mares` passa a usar os servidores comerciais automaticamente.
- **Atribuição:** a tela mostra "Fonte: Open-Meteo (Copernicus Marine Service, Météo-France)", exigida pela licença dos dados.

## Previsão do tempo (Open-Meteo)

- **Dashboard:** se a viagem começa em até 16 dias, mostra a previsão de cada dia da viagem (máxima, mínima, chance de chuva e condição) e destaca os dias com chance de chuva de 60% ou mais. Se a viagem estiver mais longe, mostra **"Esta semana em {destino}"** e a data em que os dias da viagem entram na previsão.
- **Roteiro:** cada dia mostra o tempo previsto na cidade das atividades, acima das marés.
- **Custo:** usa a mesma conta da Open-Meteo das marés. Para uso comercial, a mesma `OPEN_METEO_API_KEY` vale para as duas funções (`/api/tempo` e `/api/mares`); o plano de entrada já inclui previsão e dados marítimos.
- **Atribuição:** a tela mostra "Fonte: Open-Meteo", exigido pela licença CC BY 4.0 dos dados.

## Rotas e distâncias no Roteiro (Google Maps)

| Recurso | Custo | Configuração |
| --- | --- | --- |
| "Ver rota no Google Maps" (rota do dia) e "Como chegar" (cada atividade) | Gratuito | Nenhuma: abre o Google Maps de quem clica |
| "Mostrar mapa" (mapa da rota dentro do app) | Gratuito e ilimitado (Maps Embed API) | `VITE_GOOGLE_MAPS_EMBED_KEY` |
| "Calcular distâncias" (km e tempo entre atividades e total do dia) | Cota gratuita mensal da Routes API; acima dela, pago | `GOOGLE_MAPS_SERVER_KEY` + `supabase/004_rotas.sql` |

- O **endereço da hospedagem** (cadastro da viagem) é o ponto de partida e de chegada de cada dia.
- As distâncias são calculadas **só quando a pessoa clica**, com **uma consulta por dia** e **cache de 30 dias** no banco. Ficam disponíveis nos planos Viajante e Família (inclui o teste grátis).
- O app avisa quando o tempo de deslocamento é maior que o intervalo entre os horários de duas atividades.

### Configuração no Google Cloud

1. Em console.cloud.google.com, crie um projeto (ex.: `ferias-planejadas`) e ative o faturamento.
2. Em **APIs e serviços → Biblioteca**, ative **Maps Embed API** e **Routes API**.
3. Em **APIs e serviços → Credenciais**, crie duas chaves:
   - **Chave do mapa (navegador):** restrição de aplicativo **Sites** com `https://www.feriasplanejadas.com.br/*` (e `http://localhost:5173/*` para testes); restrição de API: somente **Maps Embed API**. Na Vercel: `VITE_GOOGLE_MAPS_EMBED_KEY`.
   - **Chave do servidor:** restrição de API: somente **Routes API**. Na Vercel: `GOOGLE_MAPS_SERVER_KEY` (sem `VITE_`).
4. Em **Faturamento → Orçamentos e alertas**, crie um alerta (ex.: R$ 10).
5. Opcional: em **APIs e serviços → Routes API → Cotas**, limite as requisições por dia (ex.: 300) para travar o custo máximo.
6. No Supabase, execute `supabase/004_rotas.sql`. Faça o Redeploy na Vercel.

## Central de ajuda

- Item **Central de ajuda** no menu e botão de ajuda (interrogação) no topo de cada tela, que abre direto o guia daquela tela.
- Página pública em `/ajuda` (sem login), com link no rodapé da página de apresentação.
- Duas trilhas, **Para quem viaja** e **Para organizadores e agências**: primeiros passos, guias passo a passo com o botão “Abrir esta tela” e perguntas frequentes, com busca sem acento.
- O conteúdo fica em `src/ajuda/conteudo.js` (o mesmo texto dos guias em PowerPoint). Para acrescentar um guia, inclua um item em `GUIAS` com a tela (`pagina`), o ícone e os passos; `npm test` confere se a tela existe.
- O e-mail de suporte exibido vem de `LEGAL.email` em `src/legal/termos.js`.

## App instalável e uso sem internet (PWA)

O Férias Planejadas pode ser instalado direto pelo navegador, sem Google Play nem App Store, sem custo de publicação e sem comissão das lojas sobre as assinaturas (a cobrança continua pelo Stripe).

- **Android e computador (Chrome/Edge):** o app oferece o botão "Instalar app".
- **iPhone (Safari):** o app mostra o passo a passo "Compartilhar → Adicionar à Tela de Início". Quem abrir o link dentro do Instagram ou WhatsApp é orientado a abrir no navegador, porque os navegadores internos não instalam apps.
- **Sem internet:** as telas abrem com a última cópia dos dados guardada no aparelho. O que for lançado sem sinal fica guardado e é enviado sozinho quando a conexão volta, sem duplicar. Um aviso mostra quando o app está sem conexão.
- **Sair da conta** apaga a cópia do aparelho, e só é permitido quando tudo já foi sincronizado.
- **Arquivos:** `public/manifest.webmanifest`, `public/sw.js` e `public/icons/`. O service worker não armazena chamadas à API nem dados de terceiros; a cópia dos dados é feita pelo próprio app.
- **Atualizações:** cada deploy na Vercel chega aos apps instalados na próxima abertura.

## Página de apresentação (landing page)

Quem acessa o endereço sem estar logado vê a apresentação do app (`src/components/Landing.jsx`): o que é, como funciona, recursos, plano Família, planos com preços lidos do Stripe, perguntas frequentes e o botão "Começar grátis por 14 dias". "Começar grátis" leva ao cadastro; "Entrar", ao login. Quem chega por um link de convite vai direto para a conta.

- **Compartilhamento do link:** `index.html` tem título, descrição e a imagem `public/og-image.png`, usados por WhatsApp, Instagram e Facebook ao exibir o link. Se o domínio mudar, atualize o endereço em `og:image`.
- **Anúncios:** use o endereço principal do app como destino.

## Termos de Uso e Política de Privacidade

Páginas públicas em `/termos` e `/privacidade`, com os textos em `src/legal/termos.js` e `src/legal/privacidade.js`. Termos: página pública em `/termos` (`src/components/Terms.jsx`), com o texto em `src/legal/termos.js`. **Antes de divulgar, preencha em `LEGAL`** o responsável (nome ou razão social), o CPF/CNPJ e o e-mail de contato; enquanto vazios, aparecem destacados na página. Ao registrar o domínio, troque também `site`. O link aparece no rodapé da apresentação, na tela de cadastro e em Configurações. Use `https://SEU-DOMINIO/termos` e `https://SEU-DOMINIO/privacidade` no Portal do Cliente do Stripe. Os dados do responsável (`LEGAL`) valem para os dois documentos.

## Próximos passos (Fase 3)

| Tema | Situação |
| --- | --- |
| Planos, limites, teste grátis e Stripe | Implementado |
| Várias adesões por clube e conta da mesa com vários pares | Implementado |
| Categorias e calculadoras de carro e cruzeiro | Implementado |
| Viagens compartilhadas, papéis, convites e despesas privadas | Implementado |
| Marés no roteiro (Open-Meteo) | Implementado |
| Previsão do tempo no Dashboard e no Roteiro | Implementado |
| Rotas, mapa e distâncias no Roteiro (Google Maps) | Implementado |
| App instalável e uso sem internet (PWA) | Implementado |
| Avisos no celular (parcelas, marés, chuva, documentos) | Próxima etapa |
| Leitor sem acesso aos valores financeiros | Planejado |
| Anexos em arquivo (Supabase Storage privado) | Planejado |
| Login com Google, MFA | Planejado |
| Área administrativa, Sentry, Vercel Analytics | Planejado |
| Política de privacidade, termos e exclusão de conta pelo app | Planejado |
