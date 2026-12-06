// Política de Privacidade do Férias Planejadas (LGPD — Lei nº 13.709/2018).
// Os dados do responsável vêm de LEGAL, em ./termos.js.
export const PRIVACIDADE_ATUALIZACAO = "24/11/2026";

export const PRIVACIDADE = [
  ["1. Quem somos", [
    "Esta Política explica como o Férias Planejadas, disponível em {site} e oferecido por {responsavel}, inscrito(a) sob o nº {documento}, trata os seus dados pessoais. Para fins da Lei Geral de Proteção de Dados (LGPD), somos o controlador dos dados tratados no aplicativo.",
    "Canal de atendimento sobre privacidade e proteção de dados: {email}.",
  ]],
  ["2. Dados que tratamos", [
    "Dados de cadastro. E-mail e senha. A senha é armazenada de forma criptografada pelo serviço de autenticação e não temos acesso a ela.",
    "Dados que você cadastra. Informações das suas viagens: destinos, datas, endereço da hospedagem, quantidade, nomes e idades dos viajantes, orçamento, cotações recebidas, pagamentos, roteiro, despesas, divisões de gastos, links de documentos e reservas, clubes de benefícios e saldos de pontos que você informar.",
    "Dados de assinatura. Plano contratado, situação da assinatura, periodicidade e datas de cobrança, além dos identificadores de cliente e de assinatura gerados pela Stripe. Os dados do cartão ou do pagamento são informados diretamente na página da Stripe; nós não os recebemos nem armazenamos.",
    "Dados técnicos. Registros de acesso ao aplicativo (data, hora e endereço IP), mantidos pelos nossos provedores de hospedagem e banco de dados, e informações sobre falhas, usados para segurança e funcionamento.",
    "Dados guardados no seu aparelho. Para permitir o uso sem internet, o aplicativo mantém no próprio aparelho uma cópia dos seus dados e as alterações ainda não enviadas, além da sessão de login e de preferências de exibição. Essa cópia é apagada ao sair da conta.",
    "O que não coletamos. Não pedimos números de cartão, senhas bancárias nem credenciais de programas de fidelidade, não acessamos a localização do seu aparelho e não usamos cookies de publicidade ou de rastreamento.",
  ]],
  ["3. Para que usamos os dados e com qual base legal", [
    "Prestar o serviço, ou seja, guardar e sincronizar suas viagens, fazer os cálculos, permitir o compartilhamento e oferecer os recursos de cada plano: execução de contrato (art. 7º, V, da LGPD).",
    "Processar assinaturas, cobranças, cancelamentos e reembolsos: execução de contrato e cumprimento de obrigação legal ou regulatória (art. 7º, II e V).",
    "Guardar registros de acesso pelo prazo exigido pelo Marco Civil da Internet e atender a determinações de autoridades: cumprimento de obrigação legal (art. 7º, II).",
    "Garantir a segurança da conta, prevenir fraudes e abusos, e corrigir e melhorar o aplicativo: legítimo interesse (art. 7º, IX), sempre respeitando seus direitos e expectativas.",
    "Enviar e-mails essenciais, como confirmação de cadastro, recuperação de senha e avisos sobre a assinatura: execução de contrato. Não enviamos comunicações de marketing sem o seu consentimento.",
  ]],
  ["4. Dados de outras pessoas e de crianças", [
    "Ao cadastrar nomes e idades de outros viajantes, inclusive crianças e adolescentes, você declara ter legitimidade para informar esses dados, como responsável legal ou com autorização dos titulares.",
    "Os dados de crianças e adolescentes limitam-se ao necessário para o planejamento da viagem, como nome e idade usados no cálculo de custos, e são tratados no seu melhor interesse, conforme o art. 14 da LGPD. Contas de usuário são permitidas apenas a maiores de 18 anos.",
  ]],
  ["5. Com quem compartilhamos", [
    "Não vendemos nem alugamos dados pessoais. Compartilhamos dados apenas com quem é necessário para o funcionamento do serviço:",
    "Supabase, para banco de dados e autenticação; Vercel, para hospedagem do aplicativo e das funções do servidor; Stripe, para pagamentos e gestão de assinaturas; Google, quando você usa mapas e rotas (os locais das atividades são enviados para traçar o trajeto) e para carregar as fontes do aplicativo; e Open-Meteo, para previsão do tempo e marés (é enviado apenas o nome da cidade).",
    "Participantes das viagens compartilhadas, que veem os dados da viagem conforme o papel de cada um, incluindo o e-mail dos demais membros. Despesas marcadas como privadas não são compartilhadas, apenas a soma dos valores.",
    "Autoridades públicas, quando houver obrigação legal ou ordem judicial.",
  ]],
  ["6. Transferência internacional", [
    "Alguns dos fornecedores acima armazenam ou processam dados fora do Brasil, como nos Estados Unidos e na União Europeia. Essas transferências ocorrem para a execução do contrato com você e com fornecedores que adotam padrões de proteção compatíveis com a LGPD, conforme o art. 33.",
  ]],
  ["7. Segurança", [
    "Adotamos medidas técnicas e administrativas para proteger os dados: conexão criptografada (HTTPS), regras de acesso no banco de dados que garantem que cada conta só veja os próprios registros e os das viagens em que participa, despesas privadas que não são enviadas a outros membros, e chaves de acesso a serviços guardadas somente no servidor.",
    "Nenhum sistema é totalmente imune a incidentes. Se ocorrer um incidente que possa gerar risco ou dano relevante, comunicaremos os titulares afetados e a Autoridade Nacional de Proteção de Dados (ANPD), conforme a lei.",
  ]],
  ["8. Por quanto tempo guardamos", [
    "Mantemos os dados enquanto a sua conta estiver ativa. Quando você exclui os registros ou solicita a exclusão da conta, os dados são apagados, ressalvadas as informações que precisamos manter por obrigação legal, como registros de acesso por 6 meses (Marco Civil da Internet) e registros de pagamentos pelo prazo exigido pela legislação fiscal.",
    "Cópias de segurança dos provedores podem manter dados por um período adicional curto até serem substituídas.",
  ]],
  ["9. Seus direitos", [
    "Pela LGPD (art. 18), você pode pedir: confirmação de que tratamos seus dados; acesso aos dados; correção de dados incompletos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários; portabilidade; informação sobre com quem compartilhamos; revogação de consentimento, quando for o caso; e revisão de decisões tomadas apenas com base em tratamento automatizado.",
    "Grande parte disso você faz sozinho no aplicativo: corrigir e excluir registros, exportar todos os dados em Configurações (backup completo e planilhas) e excluir todos os dados. Para os demais pedidos, inclusive a exclusão definitiva da conta, escreva para {email}. Respondemos em até 15 dias.",
    "Você também pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).",
  ]],
  ["10. Cookies e armazenamento local", [
    "O aplicativo não usa cookies de publicidade nem de rastreamento. Usamos o armazenamento local do navegador apenas para manter você conectado, guardar preferências e a cópia para uso sem internet.",
    "Na página de pagamento, a Stripe pode usar cookies próprios para segurança e prevenção a fraudes, conforme a política de privacidade dela.",
  ]],
  ["11. Alterações desta Política", [
    "Podemos atualizar esta Política para refletir mudanças no aplicativo ou na legislação. Alterações relevantes serão comunicadas no aplicativo ou por e-mail. A data da última atualização aparece no topo desta página.",
  ]],
  ["12. Contato", [
    "Dúvidas, solicitações e exercício de direitos: {email}.",
  ]],
];
