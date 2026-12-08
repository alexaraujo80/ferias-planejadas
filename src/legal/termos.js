// Termos de Uso do Férias Planejadas.
// PREENCHA os dados abaixo antes de publicar. Campos vazios aparecem destacados na página.
export const LEGAL = {
  responsavel: "Alex Silva Araujo",   // nome completo ou razão social de quem oferece o serviço
  documento: "044.961.316-09",     // CPF ou CNPJ
  email: "feriasplanejadas@integrabisolucoes.com",         // e-mail de contato e suporte
  site: "www.feriasplanejadas.com.br",
};
export const TERMOS_ATUALIZACAO = "24/11/2026";

// {responsavel}, {documento}, {email} e {site} são substituídos pelos dados acima.
export const TERMOS = [
  ["1. Aceitação", [
    "Estes Termos de Uso regulam o uso do Férias Planejadas, aplicativo web disponível em {site}, oferecido por {responsavel}, inscrito(a) sob o nº {documento} (“nós”).",
    "Ao criar uma conta ou usar o aplicativo, você declara ter lido e concordado com estes Termos e com a Política de Privacidade. Se não concordar, não utilize o serviço.",
    "O uso é permitido a maiores de 18 anos. Menores podem participar de uma viagem compartilhada por meio da conta de um responsável legal.",
  ]],
  ["2. O que o Férias Planejadas faz", [
    "O Férias Planejadas é uma ferramenta de organização de viagens. Permite registrar orçamentos, cotações recebidas de agências e operadoras, comparar propostas, acompanhar pagamentos, montar roteiros, registrar despesas, dividir gastos entre viajantes e consultar informações de apoio, como previsão do tempo, marés e rotas.",
    "Não somos agência de viagens nem intermediamos contratações. Selecionar uma proposta no aplicativo apenas registra a sua decisão: a contratação, os pagamentos às agências e qualquer negociação acontecem diretamente entre você e o fornecedor escolhido.",
  ]],
  ["3. Conta e acesso", [
    "Para usar o aplicativo é preciso criar uma conta com e-mail e senha. Você é responsável por manter a senha em sigilo e por todas as atividades realizadas na sua conta.",
    "Informe dados verdadeiros e mantenha-os atualizados. Avise-nos imediatamente pelo e-mail {email} se suspeitar de uso não autorizado.",
    "Cada conta é pessoal. Para que outras pessoas participem de uma viagem, use o recurso de compartilhamento, em que cada participante tem a própria conta.",
  ]],
  ["4. Planos, teste grátis e pagamentos", [
    "Planos. O aplicativo oferece o plano Gratuito, com limites de uso, e os planos pagos Viajante e Família, com mais recursos. Os recursos, limites e preços vigentes de cada plano são exibidos na página Planos.",
    "Teste grátis. Toda conta nova recebe 14 dias do plano Família, sem necessidade de cartão de crédito. Ao fim do período, a conta passa automaticamente para o plano Gratuito, sem nenhuma cobrança.",
    "Assinaturas. Os planos pagos podem ser contratados em periodicidade mensal ou anual, com renovação automática ao fim de cada período, até que você cancele. Se você assinar durante o teste grátis, a primeira cobrança ocorre apenas quando o teste terminar.",
    "Pix no plano anual. O pagamento por Pix, disponível no plano anual, corresponde a 12 meses de uso pagos de uma vez, sem renovação automática.",
    "Processamento. Os pagamentos são processados pela Stripe, em ambiente seguro. Não recebemos nem armazenamos dados completos de cartão. As formas de pagamento aceitas são exibidas na página de pagamento.",
    "Cancelamento. Você pode cancelar a qualquer momento em Planos → Gerenciar assinatura. O plano continua ativo até o fim do período já pago e, depois, a conta passa para o Gratuito. Não há reembolso proporcional do período em curso, ressalvado o direito de arrependimento.",
    "Direito de arrependimento. Nos termos do art. 49 do Código de Defesa do Consumidor, você pode desistir da contratação em até 7 dias contados do pagamento, com devolução integral do valor pago. Basta solicitar pelo e-mail {email}.",
    "Pagamento não aprovado. Se uma renovação não for aprovada, o plano é mantido por até 7 dias para que você atualize a forma de pagamento. Depois disso, a conta passa para o plano Gratuito.",
    "Alteração de preços. Podemos reajustar os preços mediante aviso prévio de pelo menos 30 dias. O novo valor vale a partir da renovação seguinte, e você pode cancelar antes dela.",
    "Mudança de plano. Ao passar para um plano com menos recursos, nenhum dado é apagado: o que exceder os limites do novo plano fica disponível para consulta, mas não é possível criar novos itens acima desses limites.",
  ]],
  ["5. Viagens compartilhadas", [
    "No plano Família, o organizador pode convidar outras pessoas para uma viagem e definir o papel de cada uma (editor, participante ou leitor). O organizador é responsável pelos convites que envia e pelas permissões que concede.",
    "As informações de uma viagem compartilhada ficam visíveis aos participantes conforme o papel de cada um. Despesas marcadas como privadas são visíveis apenas para quem as cadastrou; os demais veem somente a soma desses valores.",
    "Se o organizador deixar de ter um plano que permita o compartilhamento, os convidados passam a apenas consultar a viagem, sem perda de dados.",
  ]],
  ["6. Uso adequado", [
    "Você concorda em não usar o aplicativo para fins ilícitos; não tentar acessar dados de outras pessoas ou contornar limites e mecanismos de segurança; não sobrecarregar, copiar, revender ou explorar comercialmente o serviço sem autorização; e não inserir conteúdo ofensivo, falso ou que viole direitos de terceiros.",
    "Podemos suspender ou encerrar contas que violem estes Termos, mediante aviso quando possível.",
  ]],
  ["7. Natureza das informações e cálculos", [
    "Os valores, rankings, estimativas, economias previstas e balanços são calculados a partir dos dados que você informa e servem como apoio à decisão. Confira sempre as condições finais diretamente com agências, companhias, hotéis, clubes e programas de fidelidade.",
    "Previsão do tempo, horários de marés e rotas são estimativas obtidas de serviços de terceiros, podem conter imprecisões e não devem ser usados para navegação ou decisões de segurança. Consulte as fontes oficiais, como as tábuas de marés da Marinha do Brasil.",
    "Regras de clubes de desconto e programas de pontos são definidas por cada empresa e podem mudar a qualquer momento. O aplicativo não tem vínculo com essas empresas.",
  ]],
  ["8. Serviços de terceiros", [
    "O aplicativo utiliza serviços de terceiros, como Stripe (pagamentos), Supabase (banco de dados e autenticação), Vercel (hospedagem), Google Maps (mapas e rotas) e Open-Meteo (tempo e marés). O uso desses recursos também está sujeito às regras dos respectivos fornecedores, e não respondemos por falhas ou indisponibilidades deles.",
  ]],
  ["9. Disponibilidade e cópias de segurança", [
    "Buscamos manter o serviço disponível de forma contínua, mas podem ocorrer interrupções para manutenção, atualizações ou por motivos fora do nosso controle.",
    "Quando instalado, o aplicativo permite registrar informações sem internet; elas são enviadas quando a conexão é restabelecida. Recomendamos exportar periodicamente o backup completo em Configurações.",
  ]],
  ["10. Propriedade intelectual e conteúdo do usuário", [
    "A marca, o software, o design e os textos do Férias Planejadas pertencem a {responsavel} e são protegidos pela legislação aplicável.",
    "Os dados que você cadastra continuam sendo seus. Você nos concede apenas a permissão necessária para armazená-los e processá-los com o fim de prestar o serviço, conforme a Política de Privacidade. Você pode exportá-los e excluí-los a qualquer momento.",
  ]],
  ["11. Privacidade", [
    "O tratamento de dados pessoais segue a Lei Geral de Proteção de Dados (Lei nº 13.709/2018) e está descrito na Política de Privacidade, que integra estes Termos.",
  ]],
  ["12. Encerramento da conta", [
    "Você pode encerrar o uso a qualquer momento. Em Configurações é possível exportar os seus dados e excluir todos os registros. Para excluir a conta de forma definitiva, solicite pelo e-mail {email}.",
    "Cancelar a conta não cancela automaticamente uma assinatura ativa: cancele-a antes em Planos → Gerenciar assinatura.",
  ]],
  ["13. Responsabilidade", [
    "Na extensão permitida pela lei, não respondemos por decisões de viagem e de contratação tomadas com base nas informações do aplicativo, por condições oferecidas por terceiros, nem por perdas decorrentes de dados incorretos informados pelo usuário. Nada nestes Termos limita os direitos garantidos ao consumidor pela legislação brasileira.",
  ]],
  ["14. Alterações destes Termos", [
    "Podemos atualizar estes Termos para refletir mudanças no serviço ou na legislação. Alterações relevantes serão comunicadas no aplicativo ou por e-mail com antecedência razoável. A data da última atualização aparece no topo desta página.",
  ]],
  ["15. Lei aplicável e foro", [
    "Estes Termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro do domicílio do usuário consumidor para resolver eventuais controvérsias.",
  ]],
  ["16. Contato", [
    "Dúvidas, solicitações e pedidos de suporte: {email}.",
  ]],
];
