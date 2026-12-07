import type { ToolContentSection, ToolFaqItem } from "@/components/tools/ToolPageTemplate";
import { base64ToolContent } from "@/components/tools/base64/base64-content";

/**
 * Conteúdo explicativo e FAQ específicos de cada ferramenta já implementada
 * (ETAPA 2, seção 15). Ferramentas sem entrada aqui continuam usando o
 * texto genérico de ToolPageTemplate (adequado para ferramentas
 * "em-breve") — este arquivo só é consultado para ferramentas com
 * componente real em components/tools/tool-registry.tsx.
 */
export const toolContent: Record<
  string,
  { contentSections: ToolContentSection[]; faq: ToolFaqItem[] }
> = {
  "gerador-recibo": {
    contentSections: [
      {
        title: "Como gerar um recibo online?",
        body: "Preencha o valor recebido, quem pagou e quem está recebendo, e o motivo do pagamento. Clique em \"Gerar recibo\" para ver a prévia pronta, e use \"Imprimir / Salvar PDF\" para imprimir ou salvar o arquivo em PDF pelo seu navegador.",
      },
      {
        title: "O que informar em um recibo?",
        body: "Um recibo simples costuma trazer o valor recebido (em número e por extenso), quem pagou e quem recebeu, a data e o motivo do pagamento. CPF/CNPJ e forma de pagamento ajudam a identificar as partes, mas são opcionais.",
      },
      {
        title: "Como salvar o recibo em PDF?",
        body: "O botão \"Imprimir / Salvar PDF\" abre a caixa de impressão do seu navegador. Nela, escolha a opção \"Salvar como PDF\" (ou equivalente) no lugar de uma impressora física, quando essa opção estiver disponível no seu dispositivo.",
      },
      {
        title: "Privacidade",
        body: "Todos os dados que você preenche são processados apenas no seu navegador. O Alilu Utilitários não envia, não recebe e não armazena os dados do seu recibo em nenhum servidor.",
      },
    ],
    faq: [
      {
        question: "O gerador de recibo é gratuito?",
        answer: "Sim, é totalmente gratuito e não exige cadastro.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer:
          "Não. O recibo é montado inteiramente no seu navegador; nenhum dado preenchido é enviado ou guardado pela Alilu.",
      },
      {
        question: "Posso salvar o recibo em PDF?",
        answer:
          "Sim. Use o botão \"Imprimir / Salvar PDF\" e escolha a opção de salvar em PDF na caixa de impressão do seu navegador.",
      },
      {
        question: "Posso imprimir o recibo?",
        answer:
          "Sim. O botão \"Imprimir / Salvar PDF\" abre a impressão já formatada, mostrando somente o documento do recibo.",
      },
      {
        question: "Preciso informar CPF ou CNPJ?",
        answer:
          "Não é obrigatório. Mas, se você preencher, o número precisa ser um CPF ou CNPJ válido.",
      },
      {
        question: "Posso gerar recibo pelo celular?",
        answer:
          "Sim. O gerador de recibo funciona bem em celular, tablet e computador.",
      },
    ],
  },
  "juros-compostos": {
    contentSections: [
      {
        title: "O que são juros compostos?",
        body: "Juros compostos são os juros calculados sobre o saldo total do período anterior, incluindo os juros já ganhos antes — por isso o rendimento cresce cada vez mais rápido ao longo do tempo, diferente dos juros simples.",
      },
      {
        title: "Como funciona o cálculo?",
        body: "A cada mês, a calculadora aplica a taxa mensal sobre o saldo atual e soma o resultado ao saldo. Se houver aporte mensal, ele é somado ao final do mês e passa a render juros a partir do mês seguinte.",
      },
      {
        title: "Como funcionam os aportes mensais?",
        body: "O aporte mensal é um valor opcional que você soma ao investimento todo mês, além do valor inicial. Aportes recorrentes aceleram bastante o crescimento do saldo ao longo do tempo.",
      },
      {
        title: "Diferença entre taxa mensal e anual",
        body: "Se você já sabe a taxa mensal, escolha \"Mensal\". Se só tem a taxa anual (ex.: de um CDB ou poupança), escolha \"Anual\": a calculadora converte automaticamente para a taxa mensal equivalente antes de simular.",
      },
      {
        title: "Exemplo prático",
        body: "R$ 1.000,00 iniciais, com aporte de R$ 100,00 por mês, a 1% ao mês durante 12 meses, chegam a aproximadamente R$ 2.395,08 — sendo R$ 2.200,00 de capital investido e o restante em juros.",
      },
    ],
    faq: [
      {
        question: "Os resultados são uma promessa de rentabilidade?",
        answer:
          "Não. Esta é uma simulação matemática baseada nos valores e na taxa que você informar — não é uma garantia nem uma recomendação de investimento.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer:
          "Não. Todo o cálculo acontece no seu navegador; nenhum valor digitado é enviado ou guardado pela Alilu.",
      },
      {
        question: "Posso simular sem aporte mensal?",
        answer: "Sim, o aporte mensal é opcional — deixe o campo em branco ou zerado.",
      },
      {
        question: "Posso usar taxa anual em vez de mensal?",
        answer:
          "Sim. Escolha \"Anual\" no tipo da taxa que a conversão para a taxa mensal equivalente é feita automaticamente.",
      },
      {
        question: "O período pode ser em anos?",
        answer: "Sim, escolha \"Anos\" no tipo do período.",
      },
      {
        question: "Posso usar a calculadora pelo celular?",
        answer: "Sim. Ela funciona bem em celular, tablet e computador.",
      },
    ],
  },
  // Chave = tool.id ("sac-x-price"), não o slug — ver comentário
  // equivalente em components/tools/tool-registry.tsx.
  "sac-x-price": {
    contentSections: [
      {
        title: "O que é Tabela Price?",
        body: "A Tabela Price é um sistema de amortização em que a prestação é constante do início ao fim do financiamento. No começo, a maior parte da prestação é juros; com o tempo, a parcela de amortização cresce e a de juros diminui, mas o valor total pago por mês não muda.",
      },
      {
        title: "O que é SAC?",
        body: "No SAC (Sistema de Amortização Constante), a amortização é sempre a mesma a cada parcela. Como os juros incidem sobre um saldo devedor que diminui mais rápido, a prestação começa mais alta e vai caindo mês a mês até o fim do financiamento.",
      },
      {
        title: "Qual a diferença entre SAC e Price?",
        body: "No Price, a prestação é fixa e a amortização cresce aos poucos. No SAC, a amortização é fixa e a prestação cai aos poucos. Para o mesmo valor financiado, taxa e prazo, o SAC costuma gerar menos juros totais (porque amortiza mais rápido no início), mas exige uma parcela inicial mais alta. A melhor opção depende da sua capacidade de pagamento em cada momento — esta ferramenta não indica um sistema como \"melhor\", apenas mostra as diferenças matemáticas.",
      },
      {
        title: "Como a taxa de juros influencia o financiamento?",
        body: "Quanto maior a taxa de juros, maior o total pago em ambos os sistemas, e maior também a diferença entre as prestações inicial e final do SAC. Se você informar uma taxa anual, ela é convertida para a taxa mensal equivalente antes da simulação, e não simplesmente dividida por 12.",
      },
      {
        title: "Como funciona esta simulação?",
        body: "Você informa o valor do bem, uma entrada opcional, a taxa de juros e o número de parcelas. O valor financiado (valor do bem menos a entrada) é simulado pelo sistema escolhido — Price, SAC ou os dois lado a lado — mostrando parcela inicial e final, total pago, total de juros, o gráfico de evolução do saldo devedor e a tabela de amortização completa. É uma simulação matemática: financiamentos reais podem incluir tarifas, seguros, impostos, o Custo Efetivo Total (CET) e outras condições não consideradas aqui.",
      },
    ],
    faq: [
      {
        question: "SAC ou Price: qual é melhor?",
        answer:
          "Não existe um sistema sempre melhor. O SAC costuma gerar menos juros totais, mas a primeira parcela é mais alta; o Price tem prestação fixa, mais previsível. A escolha depende da sua situação financeira.",
      },
      {
        question: "Os resultados incluem tarifas, seguros ou o CET?",
        answer:
          "Não. Esta é uma simulação apenas dos sistemas de amortização SAC e Price. Financiamentos reais podem ter tarifas, seguros, impostos e outras condições que mudam o custo total.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer:
          "Não. Todo o cálculo acontece no seu navegador; nenhum valor digitado é enviado ou guardado pela Alilu.",
      },
      {
        question: "Posso simular sem entrada?",
        answer: "Sim, a entrada é opcional — deixe o campo em branco ou zerado.",
      },
      {
        question: "Posso comparar os dois sistemas ao mesmo tempo?",
        answer:
          "Sim. Escolha \"Comparar os dois\" no campo Sistema para ver Price e SAC lado a lado.",
      },
      {
        question: "Posso usar taxa anual em vez de mensal?",
        answer:
          "Sim. Escolha \"Anual\" no tipo da taxa que a conversão para a taxa mensal equivalente é feita automaticamente.",
      },
    ],
  },

  porcentagem: {
    contentSections: [
      {
        title: "Como calcular porcentagem?",
        body: 'Escolha o que você quer calcular: "X% de Y" (ex.: 10% de 200), "X é quantos % de Y" (ex.: 50 é quantos % de 200), aumentar ou reduzir um valor em um percentual, ou a variação percentual entre dois valores (ex.: de R$ 100 para R$ 150).',
      },
      {
        title: "Qual a fórmula usada?",
        body: "X% de Y = (X ÷ 100) × Y. Para saber quantos % X representa de Y, a conta é (X ÷ Y) × 100. Aumentos e reduções multiplicam o valor por (1 + X/100) ou (1 − X/100). A variação percentual entre dois valores é ((valor final − valor inicial) ÷ valor inicial) × 100.",
      },
      {
        title: "Exemplo prático",
        body: "Uma calça custava R$ 100 e passou a custar R$ 150. A variação percentual é ((150 − 100) ÷ 100) × 100 = 50% de aumento.",
      },
    ],
    faq: [
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador; nenhum valor digitado é enviado ou guardado pela Alilu.",
      },
      {
        question: "Posso usar percentuais acima de 100%?",
        answer: "Sim, em todos os modos exceto onde isso não faria sentido matematicamente (a calculadora avisa quando um valor não é válido).",
      },
    ],
  },

  markup: {
    contentSections: [
      {
        title: "O que é markup?",
        body: 'Markup é o índice usado para formar o preço de venda a partir do custo, cobrindo despesas variáveis (impostos, comissões, taxas de cartão), despesas fixas rateadas e a margem de lucro desejada — todas expressas como percentual do PREÇO DE VENDA, não do custo. Por isso usamos o método do "markup divisor": preço de venda = custo ÷ [(100 − soma dos percentuais) ÷ 100].',
      },
      {
        title: "Por que não simplesmente somar os percentuais ao custo?",
        body: "Porque despesas e margem incidem sobre o preço de venda final, que ainda não existe no momento do cálculo — somar diretamente ao custo sempre resulta em um preço menor do que o necessário para cobrir tudo o que foi planejado.",
      },
      {
        title: "Exemplo prático",
        body: "Custo de R$ 100, sem despesas, com margem de lucro desejada de 20%: divisor = (100 − 20) / 100 = 0,80; preço de venda = 100 ÷ 0,80 = R$ 125,00.",
      },
    ],
    faq: [
      {
        question: "Qual a diferença entre este cálculo e a Calculadora de Margem de Lucro?",
        answer: "O Markup FORMA um preço de venda a partir do custo e de percentuais desejados. A Margem de Lucro ANALISA um custo e um preço de venda que você já pratica.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "margem-de-lucro": {
    contentSections: [
      {
        title: "O que é margem de lucro?",
        body: "É o percentual do preço de venda que representa lucro: margem = (preço de venda − custo) ÷ preço de venda × 100. É diferente do markup, que compara o lucro com o CUSTO em vez do preço de venda.",
      },
      {
        title: "Margem ou markup: qual usar?",
        body: "Ambos vêm dos mesmos dois números (custo e preço), mas respondem perguntas diferentes. Margem responde \"que fatia do preço de venda é lucro?\"; markup responde \"quanto o preço de venda está acima do custo?\". Por isso os dois são mostrados lado a lado.",
      },
    ],
    faq: [
      {
        question: "O resultado pode ser negativo?",
        answer: "Sim, quando o preço de venda é menor que o custo — isso indica prejuízo, e a calculadora mostra o valor normalmente, sem esconder.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "dias-uteis": {
    contentSections: [
      {
        title: "Como funciona o cálculo de dias úteis?",
        body: "Você informa a data inicial e a final; a calculadora conta os dias corridos entre elas e retira sábados, domingos e (se você escolher) os feriados nacionais, mostrando cada contagem separadamente.",
      },
      {
        title: "Quais feriados são considerados?",
        body: "Somente feriados NACIONAIS fixados por lei federal (Confraternização Universal, Tiradentes, Dia do Trabalho, Independência, Nossa Senhora Aparecida, Finados, Proclamação da República, Consciência Negra e Natal) e a Sexta-feira Santa, móvel, calculada a partir da Páscoa (Corpus Christi é opcional). O Carnaval NÃO entra na contagem: é ponto facultativo, não feriado nacional obrigatório. Feriados estaduais, municipais e pontos facultativos (incluindo o Carnaval) NÃO são considerados, pois não existe uma fonte única e confiável para todos os municípios do Brasil.",
      },
    ],
    faq: [
      {
        question: "A calculadora considera feriados da minha cidade?",
        answer: "Não. Só feriados nacionais são considerados, e isso é informado claramente no resultado.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "divisao-de-despesas": {
    contentSections: [
      {
        title: "Como dividir uma conta?",
        body: 'Escolha "dividir igualmente" para repartir o total entre todos, ou "cada um paga o que consumiu" para informar o valor gasto por cada participante — nesse modo, a taxa de serviço e o desconto são rateados proporcionalmente ao que cada um consumiu.',
      },
      {
        title: "Como funciona a taxa de serviço e o desconto?",
        body: "Ambos incidem sobre o valor total da conta antes da divisão. A taxa de serviço aumenta o total; o desconto reduz. No modo personalizado, cada participante recebe sua parte proporcional desse ajuste.",
      },
    ],
    faq: [
      {
        question: "Os nomes e valores ficam salvos?",
        answer: "Não. Nada digitado é enviado ou armazenado — tudo acontece no seu navegador.",
      },
      {
        question: "Posso dividir entre uma pessoa só?",
        answer: "Sim, embora nesse caso o valor por pessoa seja simplesmente o total da conta.",
      },
    ],
  },

  "hora-extra": {
    contentSections: [
      {
        title: "Como é calculado o valor da hora extra?",
        body: "Primeiro se calcula o valor da hora normal (salário mensal dividido pelo divisor de horas mensais, que é a jornada semanal × 5 — por exemplo, 220 para 44h semanais). Depois aplica-se o adicional (no mínimo 50%, conforme art. 7º, XVI, da Constituição) sobre essa hora.",
      },
      {
        title: "Por que o divisor é jornada × 5?",
        body: "É o divisor padrão de mercado para transformar salário mensal em valor da hora, confirmado pela Súmula 431 do TST para jornada de 40h (divisor 200) e consolidado na prática para 44h (divisor 220).",
      },
      {
        title: "Exemplo prático",
        body: "Salário de R$ 2.200, jornada de 44h (divisor 220): a hora normal vale R$ 10,00. Com adicional de 50%, a hora extra vale R$ 15,00. Para 10 horas extras, o total é R$ 150,00.",
      },
    ],
    faq: [
      {
        question: "O adicional pode ser diferente de 50%?",
        answer: "Sim. Convenções coletivas podem prever adicional maior — 100% é comum para horas trabalhadas em domingos e feriados.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  parcelamento: {
    contentSections: [
      {
        title: "Como funciona a Calculadora de Parcelamento?",
        body: "Informe o valor da compra, uma entrada (opcional), a taxa de juros e o número de parcelas. O cálculo usa o sistema de prestação constante (Tabela Price) — o mesmo motor usado no Simulador de Financiamento SAC x Price — mostrando o valor de cada parcela, o total pago e o total de juros.",
      },
      {
        title: "Parcelamento sem juros",
        body: "Deixe a taxa de juros em 0% para simular um parcelamento sem juros: nesse caso, o valor da parcela é simplesmente o valor a financiar dividido pelo número de parcelas.",
      },
    ],
    faq: [
      {
        question: "A calculadora considera juros compostos?",
        answer: "Sim. O sistema de prestação constante (Price) usado aqui é o mesmo dos financiamentos bancários, com juros compostos incidindo sobre o saldo devedor.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "financiamento-veiculo": {
    contentSections: [
      {
        title: "Como simular o financiamento do meu veículo?",
        body: "Informe o preço do veículo, uma entrada (opcional), a taxa de juros contratada e o número de parcelas. A simulação usa o sistema de prestação constante (Tabela Price), o formato mais comum oferecido por bancos e financeiras para veículos.",
      },
      {
        title: "Exemplo: veículo de R$ 60 mil com R$ 10 mil de entrada",
        body: "Com R$ 50 mil financiados, juros de 1% ao mês e 24 parcelas, a prestação calculada é de aproximadamente R$ 2.353,67. As parcelas somam cerca de R$ 56.488,17; com a entrada, o desembolso chega a R$ 66.488,17, antes de IOF, seguros e tarifas. A soma usa as parcelas sem arredondamento intermediário. Compare o total e o CET da proposta, além do valor que cabe no mês.",
      },
      {
        title: "Por que o valor pode ser diferente do que o banco oferece?",
        body: "Esta calculadora simula apenas a matemática financeira do financiamento (juros compostos sobre o saldo devedor). Tarifas, seguros, impostos (IOF) e o Custo Efetivo Total (CET) — que a instituição financeira é obrigada a informar — podem alterar o valor final contratado.",
      },
    ],
    faq: [
      {
        question: "O resultado é o valor exato que vou pagar no banco?",
        answer: "Não necessariamente. É uma simulação matemática do financiamento; o CET informado pela instituição financeira é a referência oficial para comparar propostas, pois inclui todas as taxas e tarifas.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "financiamento-veiculos": {
    contentSections: [
      {
        title: "O que é o cluster de Financiamento de Veículos?",
        body: "É um conjunto de calculadoras independentes que respondem, cada uma, a uma pergunta específica de quem está comprando um carro financiado: quanto cabe no orçamento, quanto entrar de entrada, qual taxa está embutida numa proposta, qual prazo compensa mais e quanto custa manter o carro depois de financiado. Você escolhe a calculadora que responde à sua dúvida do momento — não precisa preencher tudo de novo em cada uma.",
      },
      {
        title: "Por onde começar?",
        body: "Se você ainda não escolheu o carro, comece por \"Qual carro cabe no meu bolso?\". Se já tem um veículo e uma proposta em mãos, as calculadoras de entrada, taxa de juros e comparação de prazos ajudam a avaliar se as condições fazem sentido antes de assinar o contrato.",
      },
    ],
    faq: [
      {
        question: "Essas calculadoras substituem a simulação do banco?",
        answer: "Não. Elas ajudam a organizar o orçamento e comparar cenários antes de negociar, mas a simulação oficial — com todas as taxas, tarifas e o CET — só a instituição financeira pode fornecer.",
      },
      {
        question: "Quantas calculadoras tem o cluster?",
        answer: "Mais de dez, cobrindo desde o orçamento inicial (quanto cabe no bolso, entrada necessária) até a comparação de propostas, prazos, financiamento x consórcio, financiamento x à vista, antecipação de parcelas e o custo mensal de manter o carro.",
      },
      {
        question: "Serve para carro novo e usado?",
        answer: "Sim. As fórmulas usam apenas o valor do veículo, a entrada, a taxa e o prazo informados — funcionam do mesmo jeito para carro novo, seminovo ou usado financiado em banco ou financeira.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "qual-carro-cabe-no-bolso": {
    contentSections: [
      {
        title: "Como descobrir qual carro cabe no meu orçamento?",
        body: "Informe quanto você tem disponível para dar de entrada, qual o valor máximo de parcela que cabe no seu orçamento mensal, a taxa de juros estimada e o prazo desejado. A calculadora usa o sistema de prestação constante (Tabela Price) de trás para frente: a partir da parcela máxima, descobre o valor total que pode ser financiado e soma à entrada para chegar ao preço aproximado do veículo.",
      },
      {
        title: "Por que o valor é \"aproximado\"?",
        body: "A taxa de juros real de uma proposta específica só é conhecida quando o banco a informa. Este cálculo usa a taxa que você estimar como referência — quanto mais próxima da taxa real oferecida, mais preciso fica o resultado.",
      },
      {
        title: "Exemplo prático",
        body: "Com R$ 5.000,00 de entrada, parcela máxima de R$ 1.200,00 por mês, taxa de 1,5% ao mês e prazo de 48 meses, a calculadora mostra que dá para financiar até R$ 40.851,06 — ou seja, um carro de até aproximadamente R$ 45.851,06 (entrada mais valor financiado), pagando R$ 16.748,94 de juros ao longo do contrato.",
      },
    ],
    faq: [
      {
        question: "Esse valor é uma pré-aprovação de crédito?",
        answer: "Não. É apenas uma estimativa matemática de quanto cabe no seu orçamento com a parcela e a taxa informadas. A aprovação de crédito depende de análise da instituição financeira.",
      },
      {
        question: "E se eu não souber a taxa de juros?",
        answer: "Use uma taxa estimada com base em propostas recentes do mercado, ou consulte a ferramenta \"Descobrir taxa de juros\" quando já tiver uma proposta concreta em mãos.",
      },
      {
        question: "O valor mostrado inclui IPVA, seguro e outros custos de ter o carro?",
        answer: "Não. É só o valor máximo do veículo financiado. Custos como IPVA, seguro e manutenção entram no orçamento mensal à parte — a Calculadora de Custo Mensal de Ter um Carro ajuda a somar esses valores.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "entrada-financiamento-veiculo": {
    contentSections: [
      {
        title: "Como calcular a entrada necessária?",
        body: "Informe o preço do veículo, a parcela que você quer pagar por mês, a taxa de juros e o prazo. A calculadora resolve a fórmula da Tabela Price de trás para frente: a partir da parcela desejada, descobre o valor máximo que pode ser financiado nesse prazo e taxa, e a diferença entre o preço do veículo e esse valor é a entrada aproximada necessária.",
      },
      {
        title: "E se a parcela desejada já cobrir o veículo inteiro?",
        body: "Quando a parcela informada é suficiente para financiar o preço total do veículo (sem entrada) nesse prazo e taxa, a calculadora mostra que nenhuma entrada é necessária e recalcula a parcela real correspondente ao valor cheio — que fica menor que a parcela máxima informada.",
      },
      {
        title: "Exemplo prático",
        body: "Um carro de R$ 60.000,00, parcela desejada de R$ 1.200,00, taxa de 1,5% ao mês e 48 meses de prazo: a calculadora indica uma entrada necessária de R$ 19.148,94 (cerca de 31,9% do valor do veículo), financiando os R$ 40.851,06 restantes.",
      },
    ],
    faq: [
      {
        question: "Esse resultado é uma aprovação de crédito?",
        answer: "Não. É uma simulação matemática. A aprovação e as condições finais dependem de análise da instituição financeira.",
      },
      {
        question: "O que acontece se eu não tiver a entrada calculada?",
        answer: "Você pode reduzir a parcela desejada (aumentando o prazo, se possível) para diminuir a entrada necessária, ou comparar com a ferramenta \"Qual carro cabe no meu bolso?\" para ver que preço de veículo cabe na entrada que você já tem.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "comparador-prazos-financiamento": {
    contentSections: [
      {
        title: "Como comparar prazos de financiamento?",
        body: "Informe o preço do veículo, uma entrada (opcional), a taxa de juros e, se quiser, um prazo personalizado além dos quatro mais comuns (24x, 36x, 48x e 60x). A calculadora monta uma tabela mostrando a parcela, o total de juros e o total pago em cada prazo, usando o sistema de prestação constante (Tabela Price) em todos eles.",
      },
      {
        title: "Prazo mais longo sempre é pior?",
        body: "Prazos mais longos reduzem o valor da parcela mensal, mas aumentam o total de juros pagos ao longo do financiamento, porque o saldo devedor demora mais para diminuir. A tabela comparativa deixa esse trade-off visível lado a lado, para você decidir com base no seu orçamento mensal e no custo total que está disposto a pagar.",
      },
      {
        title: "Exemplo prático",
        body: "Um financiamento de R$ 50.000,00 a 1,5% ao mês: em 24x a parcela é R$ 2.496,21 (total R$ 59.908,92); em 36x cai para R$ 1.807,62 (total R$ 65.074,31); em 48x fica em R$ 1.468,75 (total R$ 70.500,00); e em 60x chega a R$ 1.269,67 (total R$ 76.180,28). Entre o prazo mais curto e o mais longo, a diferença no total pago é de mais de R$ 16.000,00.",
      },
    ],
    faq: [
      {
        question: "Qual prazo é o melhor?",
        answer: "Depende do seu orçamento: não existe um prazo \"melhor\" em termos absolutos. Parcelas menores (prazos longos) aliviam o orçamento mensal, mas custam mais caro no total; parcelas maiores (prazos curtos) custam menos juros no total, mas exigem mais folga mensal.",
      },
      {
        question: "Posso comparar um prazo que não seja 24, 36, 48 ou 60 meses?",
        answer: "Sim. Além dos quatro prazos mais comuns, você pode adicionar um prazo personalizado (por exemplo, 42 ou 72 meses) e ele entra na mesma tabela comparativa.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "entrada-maior-x-menor-financiamento": {
    contentSections: [
      {
        title: "Como comparar dar mais ou menos entrada?",
        body: "Informe o preço do veículo, dois valores de entrada (um menor e um maior), a taxa de juros e um prazo comum aos dois cenários. A calculadora simula o mesmo financiamento duas vezes — mudando apenas a entrada — e mostra lado a lado a parcela, o total de juros e o total pago em cada cenário, além da diferença exata entre eles.",
      },
      {
        title: "Vale a pena dar mais entrada?",
        body: "Dar mais entrada reduz o valor financiado e, consequentemente, a parcela mensal e o total de juros pagos. A decisão depende de quanto dinheiro disponível você tem hoje e se comprometer mais recursos agora compensa a economia de juros no total — a calculadora mostra a diferença exata para essa comparação.",
      },
      {
        title: "Exemplo prático",
        body: "Um carro de R$ 60.000,00 em 48x a 1,5% ao mês: com R$ 5.000,00 de entrada, a parcela fica em R$ 1.615,62 (total R$ 77.550,00); com R$ 15.000,00 de entrada, a parcela cai para R$ 1.321,87 (total R$ 63.450,00) — uma economia de R$ 14.100,00 no total pago, ao custo de comprometer R$ 10.000,00 a mais logo no início.",
      },
    ],
    faq: [
      {
        question: "É sempre melhor dar a entrada maior?",
        answer: "Em termos de juros pagos, sim — quanto maior a entrada, menor o total de juros. Mas isso depende de você ter esse dinheiro disponível sem comprometer sua reserva de emergência ou outros compromissos financeiros.",
      },
      {
        question: "A calculadora recomenda qual entrada eu devo dar?",
        answer: "Não. Ela só mostra os números de cada cenário lado a lado — a decisão de comprometer mais ou menos dinheiro na entrada é sua, considerando sua reserva financeira e outros compromissos.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "taxa-juros-financiamento-veiculo": {
    contentSections: [
      {
        title: "Como descobrir a taxa de juros de uma proposta?",
        body: "Informe o preço do veículo, a entrada (se houver), a parcela informada na proposta e o número de parcelas. A calculadora resolve, por tentativa e ajuste (bisseção), qual taxa de juros mensal faz o valor financiado gerar exatamente essa parcela nesse prazo — o mesmo raciocínio usado para calcular a taxa interna de retorno de um financiamento, só que aplicado de trás para frente.",
      },
      {
        title: "Por que não existe uma fórmula direta para isso?",
        body: "Na Tabela Price, a taxa de juros aparece dos dois lados da equação (multiplicando e dentro de uma potência), o que impede isolá-la algebricamente. Por isso o cálculo é iterativo: a calculadora testa taxas sucessivas, cada vez mais próximas da taxa real, até convergir com alta precisão — não é uma aproximação grosseira.",
      },
      {
        title: "Exemplo prático",
        body: "Um financiamento de R$ 50.000,00 em 48 parcelas de R$ 1.300,00: a calculadora encontra uma taxa implícita de 0,94% ao mês (11,92% ao ano), com um total pago de R$ 62.400,00 — R$ 12.400,00 de juros no total do contrato.",
      },
    ],
    faq: [
      {
        question: "Esse valor é a taxa exata cobrada pelo banco?",
        answer: "É a taxa de juros pura embutida na relação entre valor financiado, parcela e prazo informados. Ela não inclui tarifas, seguros e outros custos que compõem o CET — por isso pode ser ligeiramente diferente da taxa de juros anunciada oficialmente pela instituição financeira.",
      },
      {
        question: "Para que serve saber essa taxa?",
        answer: "Para comparar com outras propostas de financiamento ou com a taxa média anunciada pelo mercado — se a taxa implícita da sua proposta estiver bem acima da média, vale negociar ou procurar outra instituição.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "financiamento-x-a-vista": {
    contentSections: [
      {
        title: "Como comparar financiar ou pagar à vista?",
        body: "Informe o preço do veículo, um desconto para pagamento à vista (se houver) e os dados do financiamento (entrada, taxa e prazo). A calculadora mostra lado a lado o preço à vista com desconto e o total que você pagaria financiando (entrada mais todas as parcelas), com a diferença exata entre os dois cenários.",
      },
      {
        title: "Essa calculadora diz qual opção é melhor?",
        body: "Não. Ela mostra os números de cada cenário, mas a decisão depende de fatores que a calculadora não conhece — por exemplo, se você tem o valor à vista disponível sem comprometer sua reserva financeira, ou o que faria com esse dinheiro caso optasse por financiar em vez de usá-lo à vista.",
      },
      {
        title: "Exemplo prático",
        body: "Um carro de R$ 60.000,00, com 5% de desconto à vista (R$ 57.000,00), comparado a um financiamento com R$ 10.000 de entrada, 48 parcelas e taxa de 1,5% ao mês: a parcela fica em R$ 1.468,75, o total pago no financiamento (entrada + parcelas) chega a R$ 80.500,00 — R$ 23.500,00 a mais do que pagar à vista com desconto.",
      },
    ],
    faq: [
      {
        question: "A calculadora considera o rendimento do dinheiro se eu investir em vez de pagar à vista?",
        answer: "Não nesta versão. Ela compara apenas o preço à vista e o total pago no financiamento — o possível rendimento de investir o valor à vista é um fator a mais para você considerar por conta própria.",
      },
      {
        question: "O desconto à vista é obrigatório para usar a calculadora?",
        answer: "Não. Se a loja não oferecer desconto para pagamento à vista, deixe o campo em 0% — a calculadora compara o preço de tabela com o total do financiamento normalmente.",
      },
      {
        question: "Por que o total do financiamento inclui a entrada?",
        answer: "Porque a entrada sai do seu bolso da mesma forma que as parcelas — para comparar de forma justa com o pagamento à vista, o total do financiamento precisa somar tudo que você efetivamente paga, entrada incluída.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "parcela-maxima-pela-renda": {
    contentSections: [
      {
        title: "Como calcular a parcela máxima recomendada?",
        body: "Informe sua renda mensal, o percentual dela que você considera saudável comprometer com a parcela do carro (uma referência comum fica entre 20% e 30%) e outras dívidas mensais que já tem. A calculadora aplica o percentual sobre a renda e desconta as outras dívidas para chegar à parcela máxima recomendada.",
      },
      {
        title: "De onde vem o percentual sugerido?",
        body: "Não existe uma regra oficial única — 20% a 30% da renda é uma referência de planejamento financeiro pessoal amplamente usada para todo o comprometimento com dívidas, não uma exigência de nenhum banco. Ajuste o percentual conforme sua própria margem de segurança financeira.",
      },
    ],
    faq: [
      {
        question: "Esse valor é uma pré-aprovação de crédito?",
        answer: "Não. É uma referência de planejamento pessoal baseada numa regra prática de orçamento. A aprovação de crédito e o valor real da parcela dependem de análise da instituição financeira, com critérios próprios.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "comparador-propostas-financiamento": {
    contentSections: [
      {
        title: "Como comparar propostas de financiamento?",
        body: "Informe o valor financiado, a taxa de juros e o prazo de até 3 propostas que você recebeu (de bancos, financeiras ou concessionárias diferentes). A calculadora mostra, lado a lado, a parcela, os juros totais e o total pago de cada uma, na mesma ordem em que você preencheu.",
      },
      {
        title: "A calculadora diz qual proposta é a melhor?",
        body: "Não. Ela mostra os números de cada proposta simulados apenas com juros compostos — sem tarifas, seguros nem o CET oficial de cada instituição, que só ela pode informar. Use os números aqui como um primeiro filtro, e confirme o CET de cada proposta antes de decidir.",
      },
    ],
    faq: [
      {
        question: "Por que a calculadora não aponta a proposta com menor custo?",
        answer: "Porque o total pago simulado aqui não inclui tarifas, seguros obrigatórios nem o Custo Efetivo Total (CET) de cada proposta — fatores que podem mudar qual delas é realmente mais barata. Comparar apenas os juros simulados pode levar a uma escolha equivocada.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "antecipacao-parcelas-financiamento": {
    contentSections: [
      {
        title: "Como simular a antecipação de parcelas?",
        body: "Informe o valor financiado original, a taxa de juros do contrato, o prazo total e quantas parcelas você já pagou. A calculadora estima o saldo devedor — o valor presente das parcelas que ainda faltam, descontado pela mesma taxa do contrato — e compara com o que você pagaria se seguisse até o fim sem antecipar.",
      },
      {
        title: "Por que o valor de quitação é menor que a soma das parcelas restantes?",
        body: "Porque cada parcela futura embute uma parte de juros que ainda não venceu. Ao quitar antecipadamente, esses juros futuros deixam de ser cobrados — por isso o valor de quitação (valor presente) é menor que simplesmente multiplicar a parcela pelo número de parcelas restantes.",
      },
    ],
    faq: [
      {
        question: "Esse é o valor exato que vou pagar para quitar meu financiamento?",
        answer: "Não necessariamente. Esta é uma simulação. O valor oficial de liquidação ou antecipação deve ser consultado junto à instituição financeira, que pode usar critérios de cálculo diferentes.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "cet-estimado-financiamento": {
    contentSections: [
      {
        title: "Como estimar o CET do meu financiamento?",
        body: "Informe o valor financiado, a taxa de juros nominal, o prazo, as tarifas cobradas na contratação (como a TAC) e o seguro (ou outro custo) cobrado junto de cada parcela. A calculadora encontra, por bisseção, a taxa que iguala o valor líquido que você recebe a tudo que sai do seu bolso mês a mês.",
      },
      {
        title: "Qual a diferença entre a taxa de juros nominal e o CET?",
        body: "A taxa de juros nominal é só uma parte do custo do financiamento. O CET (Custo Efetivo Total) soma a ela as tarifas, os seguros e outros encargos, mostrando o custo real do crédito em uma única taxa — por isso o CET é sempre igual ou maior que a taxa de juros nominal.",
      },
    ],
    faq: [
      {
        question: "Esse CET é o CET oficial da minha proposta?",
        answer: "Não necessariamente. Este é um CET estimado com base apenas nos custos que você informou. O CET oficial — que pode incluir outros encargos — deve ser informado pela instituição financeira antes da contratação, conforme exigido por lei.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "financiamento-x-consorcio": {
    contentSections: [
      {
        title: "Como comparar financiamento e consórcio?",
        body: "Informe os dados do financiamento (preço do veículo, entrada, taxa e prazo) e os dados do consórcio (parcela mensal informada pela administradora e prazo do plano). A calculadora mostra o total pago em cada modalidade, lado a lado, com a diferença exata entre elas.",
      },
      {
        title: "Por que a calculadora não informa quando eu seria contemplado no consórcio?",
        body: "Porque não é possível prever isso: a contemplação de um consórcio acontece por sorteio ou lance, dois mecanismos que nenhuma calculadora consegue antecipar. Diferente do financiamento, em que o veículo fica disponível assim que o contrato é assinado, no consórcio o acesso à carta de crédito depende desses fatores.",
      },
    ],
    faq: [
      {
        question: "O consórcio é sempre mais barato que o financiamento?",
        answer: "Não necessariamente — depende da taxa de administração do consórcio e da taxa de juros do financiamento em cada caso. Além disso, o consórcio tem uma diferença fundamental: você não sabe exatamente quando será contemplado, enquanto o financiamento dá acesso imediato ao veículo.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "custo-mensal-carro": {
    contentSections: [
      {
        title: "Como calcular o custo mensal de ter um carro?",
        body: "Informe a parcela do financiamento (se houver), combustível, seguro, IPVA e licenciamento anuais, manutenção, estacionamento, pedágio e outros gastos. A calculadora divide os valores anuais (IPVA e licenciamento) por 12 e soma tudo para mostrar o custo mensal total, o custo anual estimado e a participação de cada categoria.",
      },
      {
        title: "Por que incluir custos que não são fixos, como manutenção?",
        body: "Muita gente subestima o custo real de ter um carro porque só considera a parcela e o combustível. Incluir uma estimativa mensal de manutenção, pedágio e estacionamento — mesmo que aproximada — dá uma visão mais completa do quanto o veículo realmente custa por mês.",
      },
    ],
    faq: [
      {
        question: "E se eu não souber exatamente quanto gasto em alguma categoria?",
        answer: "Use uma média dos últimos meses, ou deixe o campo em branco (ou zero) se não se aplicar ao seu caso — todos os campos são opcionais e a calculadora soma apenas o que for informado.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "quanto-guardar-por-mes": {
    contentSections: [
      {
        title: "Como funciona o cálculo?",
        body: "Você informa a meta financeira, quanto já tem guardado, o prazo e a rentabilidade estimada do investimento. A calculadora resolve a fórmula de juros compostos com aportes mensais para descobrir quanto você precisa guardar todo mês para chegar à meta dentro do prazo.",
      },
      {
        title: "E se eu não souber a rentabilidade?",
        body: "Deixe o campo de rentabilidade em branco (ou 0%) para simular guardando o dinheiro sem rendimento — o resultado será simplesmente a meta dividida pelo número de meses.",
      },
    ],
    faq: [
      {
        question: "E se eu já tiver dinheiro suficiente guardado?",
        answer: "A calculadora mostra que a meta já é alcançável com o valor disponível e a rentabilidade informada, sem necessidade de novos aportes.",
      },
      {
        question: "A rentabilidade real do meu investimento é garantida?",
        answer: "Não. Esta é uma simulação com rentabilidade constante; investimentos reais têm rentabilidade variável, então o resultado real pode ser diferente do estimado.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "salario-liquido": {
    contentSections: [
      {
        title: "Como é calculado o salário líquido?",
        body: "A partir do salário bruto, descontamos o INSS (contribuição previdenciária, pela tabela progressiva com parcela a deduzir) e o IRRF (imposto de renda retido na fonte, também progressivo, considerando dependentes). Você também pode informar outros descontos, como vale-transporte ou plano de saúde.",
      },
      {
        title: "De onde vêm as tabelas de INSS e IRRF?",
        body: "As tabelas usadas são as vigentes a partir de janeiro de 2026, publicadas pela Previdência Social (Portaria Interministerial MPS/MF nº 13/2026) e pela Receita Federal (Lei nº 15.191/2025). Elas são revisadas sempre que uma nova norma altera os valores.",
      },
    ],
    faq: [
      {
        question: "O resultado é igual ao do meu holerite?",
        answer: "Pode haver diferenças: o holerite oficial pode incluir outras rubricas (horas extras, comissões, adicionais, pensão alimentícia) e o ajuste anual da declaração de Imposto de Renda não é calculado aqui.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador — nenhum dado salarial é enviado a nenhum servidor.",
      },
    ],
  },

  "calculadora-ferias": {
    contentSections: [
      {
        title: "Como funciona o cálculo das férias?",
        body: "O valor das férias é o salário diário multiplicado pelos dias gozados, acrescido do terço constitucional (1/3). Se você vender parte das férias (abono pecuniário, até 10 dos 30 dias), esse valor também entra com seu respectivo terço — o abono em si é isento de INSS e IRRF, mas o terço constitucional sobre o abono, embora isento de INSS, é tributável para fins de IRRF.",
      },
      {
        title: "O que é o abono pecuniário?",
        body: "É a possibilidade de \"vender\" até 1/3 dos dias de férias (10 de 30) para o empregador, recebendo o valor correspondente em dinheiro em vez de descansar esses dias (art. 143 da CLT). É uma verba indenizatória, isenta de INSS e IRRF — mas o terço constitucional calculado sobre esse valor não tem a mesma isenção de IRRF (apenas de INSS).",
      },
    ],
    faq: [
      {
        question: "Os descontos de INSS e IRRF incidem sobre o abono pecuniário?",
        answer: "O abono pecuniário em si é isento de INSS e de IRRF. Já o terço constitucional sobre o abono é isento de INSS, mas entra na base de cálculo do IRRF. O valor das férias efetivamente gozadas (+ 1/3) sofre desconto de INSS e IRRF normalmente.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "decimo-terceiro": {
    contentSections: [
      {
        title: "Como é calculado o 13º salário?",
        body: "O valor bruto proporcional é o salário dividido por 12, multiplicado pelos meses trabalhados no ano (mês com 15 dias ou mais conta como completo). A 1ª parcela (50%) é paga sem descontos; a 2ª parcela concentra o INSS e o IRRF calculados sobre o valor bruto total do 13º.",
      },
      {
        title: "Por que os descontos ficam só na 2ª parcela?",
        body: "É assim que funciona na prática de folha de pagamento: a 1ª parcela é um adiantamento sem desconto algum, e todo o INSS/IRRF do 13º inteiro é calculado e descontado de uma vez na 2ª parcela.",
      },
    ],
    faq: [
      {
        question: "Quem trabalhou o ano inteiro recebe o 13º integral?",
        answer: "Sim, desde que tenha trabalhado os 12 meses do ano (ou tenha 15 dias ou mais em cada mês considerado).",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "custo-funcionario": {
    contentSections: [
      {
        title: "O que entra no custo de um funcionário além do salário?",
        body: "Encargos patronais (INSS patronal, RAT e contribuições a terceiros, no regime geral), FGTS sobre o salário, provisões mensais de férias e 13º (+ FGTS sobre essas provisões) e benefícios como vale-transporte, vale-refeição e plano de saúde.",
      },
      {
        title: "Regime geral ou Simples Nacional: por que isso importa?",
        body: "No Simples Nacional, o INSS patronal, o RAT e as contribuições a terceiros já estão embutidos na alíquota unificada do DAS — por isso a calculadora não os soma separadamente nesse regime, para não contar o mesmo encargo duas vezes. Você escolhe o regime explicitamente antes de calcular.",
      },
    ],
    faq: [
      {
        question: "A calculadora presume algum regime tributário?",
        answer: "Não. Você precisa escolher explicitamente entre regime geral (Lucro Presumido/Real) e Simples Nacional antes de ver o resultado.",
      },
      {
        question: "As provisões de férias e 13º são um desconto do funcionário?",
        answer: "Não. São estimativas contábeis do custo médio mensal desses direitos para a empresa, não um valor descontado do salário do funcionário.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "calculadora-rescisao": {
    contentSections: [
      {
        title: "Quais tipos de desligamento esta calculadora cobre?",
        body: "Apenas dois: dispensa sem justa causa (pelo empregador) e pedido de demissão (pelo empregado). Justa causa, acordo mútuo (distrato), término de contrato de experiência, aposentadoria e falecimento NÃO são cobertos, por exigirem regras adicionais e mais sujeitas a controvérsia.",
      },
      {
        title: "Quais verbas são calculadas?",
        body: "Saldo de salário, aviso prévio indenizado proporcional (só na dispensa sem justa causa, conforme a Lei nº 12.506/2011), férias vencidas e proporcionais (+ 1/3), 13º salário proporcional e a multa de 40% do FGTS (opcional, a partir do saldo informado pelo usuário a partir do extrato).",
      },
    ],
    faq: [
      {
        question: "Esta calculadora substitui o TRCT ou a homologação?",
        answer: "Não. É uma estimativa para fins de referência. O Termo de Rescisão do Contrato de Trabalho (TRCT) oficial, a eventual homologação e a orientação de um contador, sindicato ou advogado continuam sendo necessários.",
      },
      {
        question: "Por que a calculadora não calcula o saldo do FGTS?",
        answer: "Porque o saldo do FGTS depende do histórico real de depósitos ao longo de todo o contrato, que esta ferramenta não tem acesso. Por isso, para calcular a multa de 40%, você informa o saldo a partir do seu extrato do FGTS.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o cálculo acontece no seu navegador.",
      },
    ],
  },

  "qr-code": {
    contentSections: [
      {
        title: "Como funciona o Gerador de QR Code?",
        body: "Escolha se quer codificar um link (URL) ou um texto livre, digite o conteúdo e clique em gerar. O QR Code é desenhado inteiramente no seu navegador — nenhum dado digitado é enviado para a Alilu ou para qualquer servidor.",
      },
      {
        title: "O QR Code aponta direto para o meu link?",
        body: "Sim. O conteúdo codificado é sempre o texto ou link exatamente como você digitou, nunca um link intermediário ou encurtador da Alilu — por isso o QR Code continua funcionando mesmo se esta ferramenta sair do ar.",
      },
    ],
    faq: [
      {
        question: "Os QR Codes gerados expiram?",
        answer: "Não. Como o conteúdo é fixo (o texto ou link que você digitou), o QR Code funciona enquanto esse conteúdo existir — não há dependência de nenhum serviço da Alilu.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. A geração acontece inteiramente no seu navegador.",
      },
    ],
  },

  "leitor-xml-nfe": {
    contentSections: [
      {
        title: "Como funciona o Leitor de XML de NF-e?",
        body: "Selecione o arquivo XML de uma Nota Fiscal Eletrônica. O arquivo é lido inteiramente no seu navegador (nunca enviado para nenhum servidor) e os dados principais — identificação, emitente, destinatário, produtos e totais — são extraídos e exibidos de forma organizada.",
      },
      {
        title: "É seguro abrir um XML de NF-e aqui?",
        body: "Sim. O navegador interpreta o XML apenas como dados (texto e estrutura), nunca como código executável ou HTML — não há risco de o conteúdo do arquivo executar algo no seu navegador.",
      },
    ],
    faq: [
      {
        question: "O arquivo é enviado para algum servidor?",
        answer: "Não. Toda a leitura acontece localmente, no seu navegador, usando a API nativa do navegador para arquivos.",
      },
      {
        question: "O que acontece se eu selecionar um XML inválido ou de outro tipo?",
        answer: "A ferramenta mostra uma mensagem de erro clara, sem travar, indicando que o arquivo não pôde ser lido como XML ou não é uma NF-e.",
      },
    ],
  },

  "unir-pdf": {
    contentSections: [
      {
        title: "Como unir arquivos PDF?",
        body: "Selecione pelo menos dois arquivos PDF, confira a ordem em que eles aparecem na lista, reorganize quando necessário e clique em \"Unir PDFs\". Ao terminar, baixe o novo documento em um único arquivo.",
      },
      {
        title: "Por que utilizar o ALILU para juntar PDFs?",
        body: "A união acontece diretamente no navegador, sem cadastro nem instalação de programas. Seus arquivos permanecem no seu dispositivo durante o processo e o PDF final só é criado quando você escolhe unir a lista.",
      },
      {
        title: "Posso unir PDFs pelo celular?",
        body: "Sim. Abra esta página no navegador do celular, escolha os documentos do aparelho e use os botões de mover para cima ou para baixo para ajustar a sequência antes de gerar o arquivo final.",
      },
      {
        title: "Meus documentos ficam armazenados?",
        body: "Não. Os documentos são lidos temporariamente pelo navegador para montar o PDF final. Esta ferramenta não envia, salva ou registra os arquivos nos servidores da ALILU.",
      },
    ],
    faq: [
      {
        question: "Como juntar dois arquivos PDF?",
        answer: "Adicione os dois arquivos à lista, deixe-os na ordem desejada e clique em \"Unir PDFs\". Quando a operação terminar, use o botão para baixar o documento resultante.",
      },
      {
        question: "Posso juntar mais de dois PDFs?",
        answer: "Sim. Você pode adicionar quantos arquivos forem necessários dentro do limite técnico mostrado na ferramenta: até 50 MB por arquivo e 150 MB no total.",
      },
      {
        question: "É possível alterar a ordem dos arquivos?",
        answer: "Sim. Em computadores, arraste os itens da lista. Em qualquer dispositivo, use os botões de mover para cima e para baixo ao lado de cada arquivo.",
      },
      {
        question: "Preciso instalar algum programa?",
        answer: "Não. A ferramenta funciona diretamente no navegador, sem instalar programas ou extensões.",
      },
      {
        question: "O serviço é gratuito?",
        answer: "Sim. A união de PDFs no ALILU é gratuita e não exige cadastro.",
      },
      {
        question: "Posso juntar PDFs protegidos por senha?",
        answer: "Não. Por segurança, PDFs protegidos por senha precisam ser desbloqueados por você antes de serem adicionados à lista. Assinaturas digitais válidas também não são preservadas ao gerar um novo documento.",
      },
    ],
  },

  "formatar-json": {
    contentSections: [{ title: "Como trabalhar com JSON", body: "Cole o conteúdo do arquivo e escolha validar, formatar com indentação ou compactar. Baixe o JSON resultante para continuar trabalhando." }],
    faq: [{ question: "A formatação altera valores numéricos?", answer: "A ferramenta reorganiza os espaços e quebras de linha. A representação original dos números permanece no resultado." }],
  },
  "comparar-textos": {
    contentSections: [{ title: "Como comparar as versões", body: "Cole o texto original e o texto revisado. Use os símbolos de adição e remoção para identificar as mudanças linha por linha." }],
    faq: [{ question: "Os textos são enviados?", answer: "A comparação acontece no próprio dispositivo." }],
  },
  "criar-extrair-zip": {
    contentSections: [{ title: "Como compactar e abrir arquivos", body: "Escolha Criar ZIP para compactar uma seleção de arquivos ou Extrair ZIP para abrir um pacote e baixar um arquivo de cada vez." }],
    faq: [{ question: "Posso abrir um ZIP protegido por senha?", answer: "A extração aceita arquivos ZIP sem senha." }],
  },
  "extrair-audio-video": {
    contentSections: [{ title: "Como baixar a faixa de áudio", body: "Selecione um vídeo de até 100 MB com até cinco minutos de áudio, extraia a faixa principal e baixe em WAV." }],
    faq: [{ question: "O vídeo é enviado a um servidor?", answer: "A extração acontece no navegador, com os codecs disponíveis no seu dispositivo." }],
  },
  "extrair-quadros-video": {
    contentSections: [{ title: "Como salvar um quadro", body: "Abra um vídeo, indique o instante em segundos e extraia o quadro correspondente. Confira a imagem antes de baixar o PNG." }],
    faq: [{ question: "Posso extrair de um vídeo online?", answer: "A ferramenta abre arquivos MP4, MOV e WebM disponíveis no seu dispositivo." }],
  },
  "analisar-csv": {
    contentSections: [{ title: "Como analisar um CSV", body: "Abra o arquivo, filtre as linhas e escolha uma coluna para agrupar e outra para somar. O gráfico usa os dados filtrados, assim como o CSV que você baixa." }],
    faq: [{ question: "O separador brasileiro funciona?", answer: "Sim. Use ponto e vírgula no CSV e escreva valores como 1.234,56. Também há suporte a vírgula e tabulação como separadores de colunas." }],
  },
  "gerador-cobranca": {
    contentSections: [{ title: "Como montar a cobrança", body: "Preencha os dados do emitente e do cliente, descreva os itens, escolha o vencimento e informe como receber. Revise o total e baixe o PDF." }],
    faq: [{ question: "O PDF é um documento fiscal?", answer: "A ferramenta gera um documento comercial para solicitar pagamento. A emissão de nota fiscal segue o processo fiscal aplicável ao emitente." }],
  },
  "organizar-pdf": {
    contentSections: [{ title: "Como organizar as páginas", body: "Abra um PDF de até 50 páginas. Arraste os cartões ou use as setas para mudar a ordem. Confira as rotações e baixe o documento organizado." }],
    faq: [{ question: "O PDF é enviado para algum servidor?", answer: "A leitura, as miniaturas e o novo PDF são gerados no seu dispositivo." }],
  },
  "dividir-pdf": {
    contentSections: [
      {
        title: "Como dividir um PDF?",
        body: "Selecione um arquivo PDF, informe páginas isoladas ou intervalos, como 1-3, 5 e 8-10, e escolha se quer reuni-las em um novo documento ou receber um PDF separado para cada página. Quando houver vários arquivos separados, o download é organizado em um ZIP.",
      },
      {
        title: "A ordem das páginas é preservada?",
        body: "Sim. A ferramenta usa exatamente a ordem escrita no campo de páginas. Para evitar duplicações acidentais, uma mesma página não pode aparecer duas vezes na seleção.",
      },
      {
        title: "Privacidade ao dividir PDFs",
        body: "A leitura, a cópia das páginas e a criação do arquivo final acontecem apenas no seu navegador. O ALILU não envia, armazena ou registra seu documento em servidores.",
      },
    ],
    faq: [
      {
        question: "Posso extrair uma única página?",
        answer: "Sim. Informe somente o número dessa página e baixe o PDF resultante.",
      },
      {
        question: "Como selecionar um intervalo?",
        answer: "Use um hífen entre a primeira e a última página, por exemplo, 3-7. Você pode combinar intervalos e páginas individuais separando-os por vírgulas.",
      },
      {
        question: "O arquivo é enviado para algum servidor?",
        answer: "Não. Todo o processamento é local no navegador e o resultado é baixado diretamente no seu dispositivo.",
      },
      {
        question: "Posso dividir um PDF protegido por senha?",
        answer: "Não nesta versão. Por segurança, desbloqueie o arquivo com a senha autorizada antes de selecioná-lo.",
      },
    ],
  },

  "girar-pdf": {
    contentSections: [
      {
        title: "Como girar páginas de PDF?",
        body: "Selecione o PDF, escolha 90, 180 ou 270 graus no sentido horário e indique se a alteração vale para todas as páginas ou apenas para uma seleção. O arquivo resultante é criado no próprio navegador.",
      },
      {
        title: "Posso ajustar somente uma página?",
        body: "Sim. Escolha a opção de páginas selecionadas e informe os números ou intervalos desejados. As demais páginas permanecem com a rotação original.",
      },
      {
        title: "Privacidade",
        body: "O documento não é enviado ao ALILU nem a serviços externos. A mudança de orientação e o download ocorrem localmente no seu dispositivo.",
      },
    ],
    faq: [
      {
        question: "A rotação altera o texto do PDF?",
        answer: "Não. Ela ajusta a orientação da página; o conteúdo do documento não é reescrito como texto editável.",
      },
      {
        question: "O que significa girar 270 graus?",
        answer: "É equivalente a girar 90 graus no sentido anti-horário.",
      },
      {
        question: "Posso usar pelo celular?",
        answer: "Sim. Os controles e botões foram organizados para telas pequenas e o arquivo é escolhido pelo seletor nativo do aparelho.",
      },
      {
        question: "Assinaturas digitais são preservadas?",
        answer: "Não é garantido. Qualquer alteração no arquivo pode invalidar assinaturas digitais e outros recursos interativos existentes.",
      },
    ],
  },

  "jpg-para-pdf": {
    contentSections: [
      {
        title: "Como converter JPG para PDF?",
        body: "Selecione uma ou mais imagens JPG/JPEG, reorganize a lista quando necessário e escolha página A4 ou tamanho original. A ferramenta cria uma página por imagem e preserva a proporção, sem recortar automaticamente a foto.",
      },
      {
        title: "Tamanho, orientação e margens",
        body: "Com A4, você pode escolher retrato ou paisagem e definir uma margem de 0 a 50 mm. No tamanho original, cada página segue as dimensões da própria imagem e não usa a orientação A4.",
      },
      {
        title: "Privacidade das imagens",
        body: "As imagens selecionadas são processadas apenas no navegador. Nenhum arquivo, nome de arquivo ou conteúdo é enviado para o servidor do ALILU.",
      },
    ],
    faq: [
      {
        question: "Posso converter várias imagens de uma vez?",
        answer: "Sim. Cada imagem vira uma página do PDF, seguindo a ordem apresentada na lista.",
      },
      {
        question: "PNG também funciona?",
        answer: "Ainda não. Esta versão aceita somente imagens JPG/JPEG reais, para manter o resultado e os limites técnicos previsíveis.",
      },
      {
        question: "A imagem perde qualidade?",
        answer: "A ferramenta incorpora o JPG original no PDF; ela não aumenta qualidade, nem faz edição automática da imagem.",
      },
      {
        question: "O PDF é criado no meu aparelho?",
        answer: "Sim. A criação e o download acontecem localmente no navegador, sem cadastro ou envio de arquivos.",
      },
    ],
  },

  "pdf-para-jpg": {
    contentSections: [
      {
        title: "Como converter PDF para JPG?",
        body: "Selecione um PDF, informe quais páginas deseja transformar e escolha a qualidade JPG. A ferramenta renderiza a aparência de cada página localmente e oferece uma imagem individual ou um ZIP quando há mais de uma página.",
      },
      {
        title: "Qualidade e tamanho do arquivo",
        body: "A qualidade maior preserva mais detalhes visuais, mas pode aumentar o tamanho das imagens. Para evitar uso excessivo de memória, a resolução por página tem um limite técnico automático e cada conversão aceita até 50 páginas.",
      },
      {
        title: "Privacidade",
        body: "O PDF nunca é enviado para o ALILU ou para uma API externa. As páginas são renderizadas somente no navegador e os JPGs são baixados no seu dispositivo.",
      },
    ],
    faq: [
      {
        question: "A ferramenta extrai as imagens internas do PDF?",
        answer: "Não. Ela cria um JPG a partir da aparência completa da página, incluindo texto, gráficos e imagens no layout original.",
      },
      {
        question: "Por que várias páginas viram um ZIP?",
        answer: "O ZIP evita vários downloads separados e mantém cada página em seu próprio arquivo JPG.",
      },
      {
        question: "Posso converter apenas páginas específicas?",
        answer: "Sim. Use números e intervalos separados por vírgula, como 1-3, 5 e 8-10.",
      },
      {
        question: "PDFs protegidos por senha funcionam?",
        answer: "Não nesta versão. Desbloqueie o arquivo com a senha autorizada antes de usar a ferramenta.",
      },
    ],
  },

  "marca-dagua": {
    contentSections: [
      {
        title: "Como adicionar marca d'água a um PDF?",
        body: "Selecione o PDF e escolha uma marca de texto ou uma imagem JPG/JPEG/PNG. Você pode configurar posição, transparência, rotação e tamanho, além de aplicar a alteração a todas as páginas ou somente a uma seleção.",
      },
      {
        title: "Marca visual não é assinatura digital",
        body: "Esta ferramenta sobrepõe texto ou imagem de forma visual. Ela não certifica autoria, não protege o documento contra cópia e não substitui uma assinatura digital baseada em certificado.",
      },
      {
        title: "Privacidade do documento",
        body: "O PDF e a imagem opcional ficam no seu navegador durante a operação. O ALILU não os envia, salva, registra ou compartilha com terceiros.",
      },
    ],
    faq: [
      {
        question: "Posso usar uma logo como marca d'água?",
        answer: "Sim. Escolha imagem e selecione uma logo em JPG/JPEG ou PNG, dentro do limite de 50 MB.",
      },
      {
        question: "Posso colocar a marca somente em algumas páginas?",
        answer: "Sim. Troque para páginas selecionadas e informe os números ou intervalos desejados.",
      },
      {
        question: "O texto pode ter cor e transparência?",
        answer: "Sim. A ferramenta permite escolher uma cor para texto e ajustar a transparência de texto ou imagem.",
      },
      {
        question: "A marca d'água torna o PDF protegido?",
        answer: "Não. Ela é uma alteração visual e não aplica senha, criptografia ou bloqueio de cópia.",
      },
    ],
  },

  "gerador-cpf": {
    contentSections: [
      {
        title: "Como funciona o Gerador de CPF?",
        body: "Os 9 primeiros dígitos são sorteados no seu navegador com crypto.getRandomValues (fonte criptograficamente segura, não Math.random) e os 2 dígitos verificadores são calculados pelo algoritmo oficial de módulo 11 — o mesmo usado para validar um CPF. Sequências totalmente repetidas, como 111.111.111-11, nunca são retornadas: se acontecer de sortear uma (extremamente raro), a ferramenta sorteia novamente.",
      },
      {
        title: "Para que serve gerar um CPF de teste?",
        body: "É útil para testar máscaras de formulário, mensagens de erro de validação, geração de massa de dados em ambientes de desenvolvimento/homologação e testes automatizados (QA) — sempre com números que não pertencem a nenhuma pessoa real.",
      },
      {
        title: "O CPF gerado é real?",
        body: "Não. A ferramenta não consulta a Receita Federal nem qualquer base de dados de pessoas — o número apenas passa na conta matemática do dígito verificador, o que não comprova que ele exista ou tenha sido emitido para alguém.",
      },
    ],
    faq: [
      {
        question: "O CPF gerado pode coincidir com o de uma pessoa real?",
        answer:
          "Matematicamente é possível (existem só 11 dígitos), mas a ferramenta não usa, consulta nem tem acesso a nenhuma base de dados de pessoas — a geração é puramente aleatória e sem qualquer relação com CPFs reais emitidos.",
      },
      {
        question: "Os CPFs gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número gerado é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar vários CPFs de uma vez?",
        answer:
          "Sim, em lote de até 100 por vez, com a opção de copiar todos de uma vez ou individualmente.",
      },
      {
        question: "Essa ferramenta serve para validar um CPF que eu já tenho?",
        answer:
          "Não, ela gera CPFs novos. Para validar um CPF existente, o campo de CPF/CNPJ usado em outras calculadoras do Alilu (como o Gerador de Recibo) já faz essa validação ao digitar.",
      },
    ],
  },

  "gerador-cnpj": {
    contentSections: [
      {
        title: "Como funciona o Gerador de CNPJ?",
        body: "Os 12 primeiros caracteres são sorteados no seu navegador com crypto.getRandomValues, e os 2 dígitos verificadores são calculados pelo algoritmo oficial de módulo 11 da Receita Federal — cada caractere entra na conta pelo seu valor numérico (dígitos 0-9 mantêm o próprio valor; letras A-Z valem de 17 a 42), o mesmo cálculo usado para validar um CNPJ.",
      },
      {
        title: "O que é o CNPJ alfanumérico?",
        body: "É o novo formato de CNPJ da Receita Federal (Instrução Normativa RFB nº 2.229/2024), que permite letras maiúsculas nos 12 primeiros caracteres além dos números — os 2 dígitos verificadores continuam sempre numéricos. CNPJs já existentes continuam válidos normalmente; o formato numérico tradicional não deixa de funcionar.",
      },
      {
        title: "Para que serve gerar um CNPJ de teste?",
        body: "Para testar máscaras de formulário preparadas para o novo formato alfanumérico, validações de cadastro de empresas, integrações e massa de dados em ambientes de desenvolvimento — sem usar o CNPJ de nenhuma empresa real.",
      },
    ],
    faq: [
      {
        question: "O CNPJ alfanumérico já está em uso obrigatório?",
        answer:
          "A Receita Federal publicou o novo formato pela Instrução Normativa RFB nº 2.229/2024; consulte sempre a documentação oficial da Receita Federal para a data de vigência atualizada antes de decidir quando adaptar seus sistemas.",
      },
      {
        question: "O CNPJ gerado corresponde a uma empresa real?",
        answer:
          "Não. Esta ferramenta não consulta cadastros empresariais — o número apenas passa na conta matemática do dígito verificador, o que não comprova cadastro ou existência de empresa alguma.",
      },
      {
        question: "Os CNPJs gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número gerado é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar CNPJ numérico e alfanumérico na mesma página?",
        answer:
          "Sim, escolha o tipo desejado no campo \"Tipo de CNPJ\" antes de gerar — os dois modos usam o mesmo gerador.",
      },
    ],
  },

  "gerador-cartao-credito": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Cartão de Crédito de Teste?",
        body: "Escolha entre números de teste oficialmente documentados por processadores de pagamento (modo recomendado) ou números sintéticos gerados aleatoriamente no seu navegador, sempre validados pelo algoritmo de Luhn. Nenhuma validade (mês/ano) ou CVV é gerado — apenas o número do cartão.",
      },
      {
        title: "Qual a diferença entre \"Teste oficial\" e \"Sintético\"?",
        body: "\"Teste oficial\" retorna um dos números de teste publicamente documentados pelas bandeiras e processadores de pagamento (ex.: 4242 4242 4242 4242 para Visa), prontos para uso em ambientes de desenvolvimento que já reconhecem esses números. \"Sintético\" gera um número aleatório Luhn-válido, seguindo apenas o comprimento e o dígito de rede de cada bandeira — não corresponde a nenhuma faixa real de banco emissor e não é reconhecido por nenhum sandbox de pagamento.",
      },
      {
        title: "O que é o algoritmo de Luhn?",
        body: "É a fórmula matemática (soma ponderada com dígito verificador) usada pelas bandeiras de cartão para detectar erros de digitação. Um número Luhn-válido tem a estrutura correta de um número de cartão, mas isso não significa que ele tenha sido emitido por um banco, esteja ativo ou autorizado para qualquer transação.",
      },
    ],
    faq: [
      {
        question: "Esses números funcionam em compras reais?",
        answer:
          "Não. São exclusivamente para testar máscaras de formulário e validações — não são cartões emitidos e não devem ser usados em transações reais.",
      },
      {
        question: "A ferramenta gera validade e CVV também?",
        answer:
          "Não, nunca. Apenas o número do cartão é gerado, justamente para evitar montar uma combinação que pareça uma credencial completa de pagamento.",
      },
      {
        question: "Os números sintéticos funcionam em sandboxes de pagamento?",
        answer:
          "Não é garantido. Só os números do modo \"Teste oficial\" são reconhecidos pelos processadores que os documentam publicamente. Para testar pagamentos de verdade, use sempre os cartões oficiais do ambiente sandbox do seu provedor.",
      },
      {
        question: "Os números gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo em analytics ou registrado em log pela Alilu.",
      },
    ],
  },

  "gerador-pis-pasep": {
    contentSections: [
      {
        title: "Como funciona o Gerador de PIS/PASEP?",
        body: "Os 10 primeiros dígitos são sorteados no seu navegador com crypto.getRandomValues, e o dígito verificador é calculado pelo mesmo algoritmo de módulo 11 usado pelo eSocial/CAGED para validar um NIT/PIS/PASEP — pesos [3,2,9,8,7,6,5,4,3,2] aplicados aos 10 dígitos-base.",
      },
      {
        title: "Para que serve gerar um PIS/PASEP de teste?",
        body: "Para testar máscaras de formulário, validações de cadastro de funcionários e integrações com sistemas de folha de pagamento em ambientes de desenvolvimento — sempre com números que não pertencem a nenhum trabalhador real.",
      },
      {
        title: "O PIS/PASEP gerado é real?",
        body: "Não. A ferramenta não consulta a Caixa Econômica Federal nem o eSocial — o número apenas passa na conta matemática do dígito verificador, o que não comprova que ele exista ou tenha sido emitido para alguém.",
      },
    ],
    faq: [
      {
        question: "Os números gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar vários PIS/PASEP de uma vez?",
        answer: "Sim, em lote de até 100 por vez, com a opção de copiar todos de uma vez ou individualmente.",
      },
      {
        question: "O dígito verificador segue o mesmo cálculo do sistema real?",
        answer:
          "Sim, é o mesmo algoritmo público de módulo 11 usado para validar um PIS/PASEP — o que muda é que os 10 dígitos-base são sorteados, não vinculados a nenhum trabalhador.",
      },
    ],
  },

  "gerador-renavam": {
    contentSections: [
      {
        title: "Como funciona o Gerador de RENAVAM?",
        body: "Os 10 primeiros dígitos são sorteados no seu navegador com crypto.getRandomValues, e o dígito verificador é calculado pelo algoritmo documentado publicamente para o RENAVAM (pesos [2,3,4,5,6,7,8,9,2,3] aplicados aos dígitos invertidos).",
      },
      {
        title: "Para que serve gerar um RENAVAM de teste?",
        body: "Para testar máscaras de formulário e validações em sistemas de cadastro de veículos, seguros e financiamentos, em ambientes de desenvolvimento — sempre com números que não correspondem a nenhum veículo real.",
      },
      {
        title: "O RENAVAM gerado é real?",
        body: "Não. A ferramenta não consulta o DETRAN nem a Base Índice Nacional de Veículos — o número apenas passa na conta matemática do dígito verificador, o que não comprova a existência de um veículo real.",
      },
    ],
    faq: [
      {
        question: "Os números gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar vários RENAVAM de uma vez?",
        answer: "Sim, em lote de até 100 por vez, com a opção de copiar todos de uma vez ou individualmente.",
      },
    ],
  },

  "gerador-cnh": {
    contentSections: [
      {
        title: "Como funciona o Gerador de CNH?",
        body: "Os 9 primeiros dígitos são sorteados no seu navegador com crypto.getRandomValues, e os 2 dígitos verificadores são calculados pelo algoritmo do DENATRAN reproduzido por validadores públicos de terceiros.",
      },
      {
        title: "Para que serve gerar uma CNH de teste?",
        body: "Para testar máscaras de formulário e validações em cadastros que pedem número de CNH (locadoras, aplicativos de transporte, seguradoras), em ambientes de desenvolvimento — sempre com números que não correspondem a nenhuma habilitação real.",
      },
      {
        title: "A CNH gerada é real?",
        body: "Não. A ferramenta não consulta o DENATRAN nem o RENACH — o número apenas passa na conta matemática dos dois dígitos verificadores, o que não comprova a existência de uma habilitação real.",
      },
    ],
    faq: [
      {
        question: "Os números gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar várias CNH de uma vez?",
        answer: "Sim, em lote de até 100 por vez, com a opção de copiar todas de uma vez ou individualmente.",
      },
    ],
  },

  "gerador-titulo-eleitor": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Título de Eleitor?",
        body: "Você escolhe o estado (ou deixa sortear), a ferramenta sorteia 8 dígitos de sequencial com crypto.getRandomValues e calcula os 2 dígitos verificadores pelo algoritmo público do TSE, a partir do sequencial e do código da UF escolhida.",
      },
      {
        title: "O gerador reproduz exatamente o sistema do TSE?",
        body: "Quase: São Paulo e Minas Gerais já usam, no mundo real, um sequencial de 9 dígitos (por terem emitido mais de 99.999.999 títulos ao longo da história) — este gerador usa sempre 8 dígitos para todos os estados, o que é suficiente para testar máscaras e validações de formulário, mas não é uma cópia bit-a-bit do sistema oficial.",
      },
      {
        title: "O título gerado é real?",
        body: "Não. A ferramenta não consulta o TSE nem o cadastro de eleitores — o número apenas passa na conta matemática dos dois dígitos verificadores, o que não comprova a existência de um título real.",
      },
    ],
    faq: [
      {
        question: "Os números gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso escolher o estado (UF) do título gerado?",
        answer: "Sim, selecione o estado desejado ou deixe em \"Sortear estado\" para uma UF aleatória.",
      },
    ],
  },

  "gerador-placa-veiculo": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Placa de Veículo?",
        body: "Escolha o padrão Mercosul (3 letras, 1 número, 1 letra, 2 números — em vigor desde 2018) ou o padrão antigo (3 letras, 4 números, com hífen). Todos os caracteres são sorteados no seu navegador com crypto.getRandomValues.",
      },
      {
        title: "As placas geradas correspondem a veículos reais?",
        body: "Não. São combinações aleatórias de letras e números dentro do formato oficial — a ferramenta não consulta o DETRAN nem qualquer cadastro de veículos, e não garante que a combinação não esteja em uso por outro veículo.",
      },
    ],
    faq: [
      {
        question: "As placas geradas ficam armazenadas?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhuma placa é enviada, salva ou registrada em log pela Alilu.",
      },
      {
        question: "Qual a diferença entre o padrão Mercosul e o antigo?",
        answer:
          "O padrão Mercosul (LLL0L00, ex.: ABC1D23) está em vigor desde 2018 e não usa hífen. O padrão antigo (LLL-0000, ex.: ABC-1234) foi usado no Brasil até a transição para o Mercosul.",
      },
    ],
  },

  "gerador-senha": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Senha?",
        body: "Escolha o tamanho e quais tipos de caractere incluir (maiúsculas, minúsculas, números e símbolos). A senha é montada no seu navegador com crypto.getRandomValues, garantindo pelo menos 1 caractere de cada tipo selecionado e embaralhando o resultado.",
      },
      {
        title: "Como é calculada a força da senha?",
        body: "Por uma estimativa de entropia (tamanho da senha × log2 do tamanho do alfabeto disponível). É um indicador rápido, não uma análise completa contra dicionários de senhas vazadas — para contas importantes, prefira sempre o tamanho máximo com todos os tipos de caractere habilitados.",
      },
    ],
    faq: [
      {
        question: "As senhas geradas ficam armazenadas?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhuma senha é enviada, salva ou registrada em log pela Alilu.",
      },
      {
        question: "Qual tamanho de senha eu devo usar?",
        answer:
          "Quanto maior, melhor. Para a maioria dos serviços, recomenda-se pelo menos 12-16 caracteres com todos os tipos de caractere habilitados.",
      },
      {
        question: "Posso usar a mesma senha em vários serviços?",
        answer:
          "Não é recomendado. Gere uma senha diferente para cada serviço e considere usar um gerenciador de senhas para guardá-las com segurança.",
      },
    ],
  },

  "gerador-numeros-aleatorios": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Números Aleatórios?",
        body: "Informe o intervalo (mínimo e máximo) e a quantidade de números desejada. A geração usa crypto.getRandomValues no seu navegador, com a opção de permitir ou não números repetidos no resultado.",
      },
      {
        title: "Qual a diferença para o Sorteador de Números?",
        body: "Esta ferramenta é voltada para uso geral (testes, amostragens) e permite repetição por padrão. O Sorteador de Números é focado em sorteios/rifas e nunca repete um número no mesmo resultado, por padrão.",
      },
    ],
    faq: [
      {
        question: "Os números gerados são realmente aleatórios?",
        answer:
          "Sim, usam a Web Crypto API (crypto.getRandomValues), uma fonte de aleatoriedade criptograficamente segura — não Math.random.",
      },
      {
        question: "Os números gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo ou registrado em log pela Alilu.",
      },
    ],
  },

  "sorteador-numeros": {
    contentSections: [
      {
        title: "Como funciona o Sorteador de Números?",
        body: "Informe o intervalo (mínimo e máximo) e quantos números sortear. Por padrão, cada número sorteado aparece uma única vez no resultado — ideal para rifas, bingos e sorteios entre grupos de pessoas. A geração usa crypto.getRandomValues no seu navegador.",
      },
      {
        title: "Posso sortear com números repetidos?",
        body: "Sim, marque a opção \"Permitir números repetidos no sorteio\" se o seu caso de uso precisar disso (por padrão, ela fica desmarcada, para o comportamento típico de um sorteio/rifa).",
      },
    ],
    faq: [
      {
        question: "O sorteio é justo?",
        answer:
          "Sim. Cada número dentro do intervalo tem a mesma probabilidade de ser sorteado, usando a Web Crypto API (crypto.getRandomValues) com amostragem sem viés.",
      },
      {
        question: "Os resultados do sorteio ficam armazenados?",
        answer:
          "Não. Todo o sorteio acontece no seu navegador; nenhum resultado é enviado, salvo ou registrado em log pela Alilu.",
      },
    ],
  },

  "gerador-nomes": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Nomes?",
        body: "Escolha o tipo (nome completo ou só o primeiro nome), o gênero e, para nome completo, quantos sobrenomes incluir. O nome é montado no seu navegador combinando um primeiro nome e sobrenome(s) sorteados de listas comuns no Brasil.",
      },
      {
        title: "Os nomes gerados pertencem a pessoas reais?",
        body: "Não. São combinações aleatórias de primeiro nome + sobrenome(s) a partir de listas de nomes comuns — qualquer coincidência com uma pessoa real é possível (nomes comuns se repetem), mas não é intencional nem baseada em nenhum cadastro real.",
      },
    ],
    faq: [
      {
        question: "Os nomes gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum nome é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar só o primeiro nome?",
        answer: "Sim, selecione \"Somente primeiro nome\" no campo Tipo.",
      },
    ],
  },

  "gerador-cep": {
    contentSections: [
      {
        title: "Como funciona o Gerador de CEP?",
        body: "Os 8 dígitos são sorteados no seu navegador com crypto.getRandomValues, no formato de CEP (00000-000). Como um CEP não tem dígito verificador (é uma numeração administrativa dos Correios), não há uma conta de validade a aplicar — só o formato.",
      },
      {
        title: "O CEP gerado corresponde a um endereço real?",
        body: "Não é garantido. A ferramenta não consulta os Correios nem qualquer base de endereços — o número apenas segue o formato de CEP, útil para testar máscaras e validações de formulário.",
      },
    ],
    faq: [
      {
        question: "Os CEPs gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum CEP é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar vários CEPs de uma vez?",
        answer: "Sim, em lote de até 100 por vez, com a opção de copiar todos de uma vez ou individualmente.",
      },
    ],
  },

  "gerador-rg": {
    contentSections: [
      {
        title: "Como funciona o Gerador de RG?",
        body: "Os 8 dígitos-base são sorteados no seu navegador com crypto.getRandomValues, e o dígito verificador é calculado por um padrão ilustrativo de módulo 11 (o mesmo formato reproduzido por validadores públicos de terceiros para o padrão SSP-SP).",
      },
      {
        title: "O RG segue o padrão oficial de todos os estados?",
        body: "Não existe um padrão nacional único de RG: cada Secretaria de Segurança Pública estadual numera à sua própria maneira, sem um algoritmo unificado. Este gerador usa um formato ilustrativo apenas como estrutura plausível — não representa o padrão oficial de nenhum estado específico.",
      },
      {
        title: "O RG gerado é real?",
        body: "Não. A ferramenta não consulta nenhuma Secretaria de Segurança Pública — o número apenas segue o formato ilustrativo descrito acima.",
      },
    ],
    faq: [
      {
        question: "Os RGs gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar vários RG de uma vez?",
        answer: "Sim, em lote de até 100 por vez, com a opção de copiar todos de uma vez ou individualmente.",
      },
    ],
  },

  "gerador-conta-bancaria": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Conta Bancária?",
        body: "Escolha o banco (ou deixe sortear) e o tipo de conta. Agência (4 dígitos), conta (7 dígitos) e dígito verificador são sorteados no seu navegador com crypto.getRandomValues.",
      },
      {
        title: "O dígito verificador segue o algoritmo real do banco?",
        body: "Não. Cada banco usa um algoritmo interno e não público para calcular o dígito da conta — por isso esta ferramenta não reproduz o padrão oficial de nenhum banco. Os nomes de banco servem apenas como rótulo de exemplo para testar um campo \"banco\" de formulário.",
      },
    ],
    faq: [
      {
        question: "Os dados gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum dado é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso escolher o banco?",
        answer: "Sim, selecione um banco específico ou deixe em \"Sortear banco\".",
      },
    ],
  },

  "gerador-veiculo": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Veículos?",
        body: "Marca e modelo são sorteados de uma lista de veículos populares no mercado brasileiro, junto com ano, cor, categoria (Hatch, Sedã, SUV, Picape) e tipo de combustível — tudo no seu navegador com crypto.getRandomValues.",
      },
      {
        title: "Qual a diferença para o Gerador de Placa de Veículo?",
        body: "Esta ferramenta gera dados gerais do veículo (marca, modelo, ano, cor). Para gerar uma placa fictícia no padrão Mercosul ou antigo, use o Gerador de Placa de Veículo.",
      },
      {
        title: "Os dados gerados correspondem a um veículo real?",
        body: "Não. São combinações fictícias — a ferramenta não consulta o DETRAN nem qualquer cadastro real de veículos.",
      },
    ],
    faq: [
      {
        question: "Os veículos gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum dado é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar vários veículos de uma vez?",
        answer: "Sim, em lote de até 100 por vez, com a opção de copiar todos de uma vez ou individualmente.",
      },
    ],
  },

  "gerador-inscricao-estadual": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Inscrição Estadual?",
        body: "Escolha o estado (UF) ou deixe sortear. Os 9 dígitos são sorteados no seu navegador com crypto.getRandomValues, em um formato genérico — sem aplicar o algoritmo de dígito verificador oficial de nenhuma UF específica.",
      },
      {
        title: "Por que o gerador não usa o algoritmo oficial de cada estado?",
        body: "Cada um dos 26 estados + DF define seu próprio formato e algoritmo de dígito verificador de Inscrição Estadual, de forma independente — não existe uma Receita Estadual única como há para CPF/CNPJ na Receita Federal. Esta primeira versão entrega a estrutura escalável (seletor de UF + formato de 9 dígitos); o algoritmo oficial de uma UF específica pode ser adicionado depois.",
      },
    ],
    faq: [
      {
        question: "Os números gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "O número gerado é válido para o estado escolhido?",
        answer:
          "Não segue o dígito verificador oficial de nenhum estado específico — é um formato genérico de 9 dígitos, útil para testar campos de formulário que aceitam o valor como texto livre.",
      },
    ],
  },

  "gerador-pessoas": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Pessoas?",
        body: "Combina os geradores de nome, CPF, RG e CEP já existentes com data de nascimento, telefone e e-mail sintéticos, formando um perfil fictício completo — tudo sorteado no seu navegador com crypto.getRandomValues.",
      },
      {
        title: "O perfil gerado é de uma pessoa real?",
        body: "Não. É uma combinação de dados sintéticos — o CPF e o RG usam os mesmos geradores já documentados nesta plataforma, e o restante (nome, data de nascimento, telefone, e-mail) é apenas uma combinação plausível, sem consulta a nenhuma base de dados real.",
      },
    ],
    faq: [
      {
        question: "Os dados gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum dado é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso escolher o gênero da pessoa gerada?",
        answer: "Sim, selecione \"Feminino\" ou \"Masculino\", ou deixe em \"Aleatório\".",
      },
    ],
  },

  "gerador-empresas": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Empresas?",
        body: "Combina os geradores de CNPJ, Inscrição Estadual e CEP já existentes com nome fantasia, telefone e e-mail sintéticos, formando um perfil de empresa fictícia completo.",
      },
      {
        title: "O perfil gerado é de uma empresa real?",
        body: "Não. O CNPJ usa o mesmo gerador sintético já documentado nesta plataforma, e o nome fantasia é uma combinação aleatória de palavras genéricas — qualquer semelhança com uma empresa real é coincidência.",
      },
    ],
    faq: [
      {
        question: "Os dados gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum dado é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso gerar várias empresas de uma vez?",
        answer: "Sim, em lote de até 50 por vez, com a opção de copiar todos de uma vez ou individualmente.",
      },
    ],
  },

  "gerador-nicks": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Nicks?",
        body: "Combina uma palavra de uma lista de adjetivos com uma palavra de uma lista de substantivos (em inglês, estilo gamer), com número opcional no final — tudo sorteado no seu navegador.",
      },
      {
        title: "O nick gerado está disponível na plataforma que eu quero usar?",
        body: "Não é garantido. Esta ferramenta não consulta nenhuma base real de usuários — verifique a disponibilidade diretamente na plataforma desejada.",
      },
    ],
    faq: [
      {
        question: "Os nicks gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum nick é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso escolher o separador entre as palavras?",
        answer: "Sim: nenhum, underline (_) ou ponto (.).",
      },
    ],
  },

  "gerador-letras-diferentes": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Letras Diferentes?",
        body: "Digite um texto e veja, na hora, a versão dele em negrito, itálico, bolha, largura total, invertido, riscado e sublinhado — usando blocos especiais do Unicode. Nenhuma fonte nova é instalada: são caracteres Unicode que qualquer app ou site já exibe.",
      },
      {
        title: "Por que algumas letras não mudam?",
        body: "Alguns estilos (como itálico) não têm uma versão Unicode para números — nesse caso, os números aparecem no formato normal, misturados com as letras estilizadas.",
      },
      {
        title: "O texto digitado fica salvo?",
        body: "Não. Toda a conversão acontece no seu navegador; o texto que você digita nunca é enviado, salvo ou registrado em log pela Alilu.",
      },
    ],
    faq: [
      {
        question: "Funciona em qualquer rede social?",
        answer:
          "Na maioria. Como são caracteres Unicode (não uma fonte especial), funcionam em bios, posts e comentários de praticamente qualquer app — mas a aparência pode variar um pouco entre dispositivos.",
      },
      {
        question: "Posso copiar cada estilo separadamente?",
        answer: "Sim, cada variação tem seu próprio botão \"Copiar\".",
      },
    ],
  },

  "simbolos-para-copiar": {
    contentSections: [
      {
        title: "Como funciona o Símbolos para Copiar?",
        body: "É um catálogo com símbolos comuns (setas, moedas, matemática, pontuação, formas e outros), organizados por categoria e pesquisáveis por nome. Clique em um símbolo para copiá-lo.",
      },
      {
        title: "Os símbolos funcionam em qualquer lugar?",
        body: "Na maioria dos apps e sites, sim — são caracteres Unicode padrão, não imagens. A aparência exata pode variar um pouco conforme a fonte do dispositivo.",
      },
    ],
    faq: [
      {
        question: "Preciso estar online para usar depois de copiar?",
        answer: "Não. Depois de copiado, o símbolo é só texto — pode ser colado em qualquer lugar, offline inclusive.",
      },
      {
        question: "A busca funciona em português?",
        answer: "Sim, cada símbolo tem um nome em português para facilitar a busca (ex.: \"seta para a direita\", \"coração\").",
      },
    ],
  },

  "gerador-lorem-ipsum": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Lorem Ipsum?",
        body: "Escolha a unidade (palavras, frases ou parágrafos) e a quantidade. O texto é montado no seu navegador a partir do banco de palavras do Lorem Ipsum clássico, com crypto.getRandomValues.",
      },
      {
        title: "O que é Lorem Ipsum?",
        body: "É um texto de preenchimento (placeholder) usado há décadas em design e tipografia para simular o espaço que um texto real ocuparia, sem distrair com conteúdo legível.",
      },
    ],
    faq: [
      {
        question: "O texto gerado tem algum significado?",
        answer: "Não. É derivado do latim clássico e usado apenas para preencher espaço visualmente — não é um texto legível em nenhum idioma.",
      },
      {
        question: "Posso gerar em parágrafos?",
        answer: "Sim, escolha \"Parágrafos\" na unidade e a quantidade desejada.",
      },
    ],
  },

  "gerador-curriculo": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Currículo?",
        body: "Preencha seus dados, experiências profissionais, formação e habilidades. Clique em \"Gerar currículo\" para ver a prévia pronta, e use \"Imprimir / Salvar PDF\" para imprimir ou salvar o arquivo em PDF pelo seu navegador.",
      },
      {
        title: "Os meus dados ficam salvos?",
        body: "Não. Assim como no Gerador de Recibo e no Gerador de Orçamento, todo o processamento acontece no seu navegador — nenhum dado do currículo é enviado ou armazenado pela Alilu.",
      },
    ],
    faq: [
      {
        question: "Posso adicionar mais de uma experiência profissional?",
        answer: "Sim, use o botão \"Adicionar experiência\" quantas vezes precisar (até o limite da ferramenta).",
      },
      {
        question: "Posso baixar o currículo em PDF?",
        answer:
          "Sim. Use o botão \"Imprimir / Salvar PDF\" e escolha a opção de salvar em PDF na caixa de impressão do seu navegador.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o processamento acontece no seu navegador.",
      },
    ],
  },

  "gerador-certidao": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Certidões?",
        body: "Escolha o tipo (nascimento, casamento ou óbito) e a quantidade. A ferramenta sorteia, no seu navegador, um número de 32 dígitos no comprimento total usado pela matrícula do registro civil brasileiro — nunca uma imagem ou documento.",
      },
      {
        title: "O número gerado é válido?",
        body: "Não é uma reprodução verificada da divisão oficial em blocos do CNJ (código do cartório, ano, tipo de livro etc.), nem inclui um dígito verificador oficial — é um número de 32 dígitos no comprimento certo, útil para testar campos de formulário que aceitam o valor como texto livre.",
      },
      {
        title: "Esta ferramenta gera um documento de certidão?",
        body: "Não, e nunca vai gerar. Só o número de matrícula em texto — nenhuma imagem, PDF ou layout que se pareça com uma certidão real é criado aqui.",
      },
    ],
    faq: [
      {
        question: "Os números gerados ficam armazenados?",
        answer:
          "Não. Toda a geração acontece no seu navegador; nenhum número é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Essa ferramenta consulta algum cartório?",
        answer: "Não. Nenhuma consulta é feita à Central Nacional de Informações do Registro Civil nem a qualquer cartório.",
      },
    ],
  },

  "gerador-imagem": {
    contentSections: [
      {
        title: "Como funciona o Gerador de Imagem?",
        body: "Escolha a largura, a altura, a cor de fundo, a cor do texto e (opcionalmente) o texto a exibir. A imagem é desenhada no seu navegador usando a Canvas API — não é geração de imagem por inteligência artificial.",
      },
      {
        title: "Para que serve uma imagem placeholder?",
        body: "Para preencher o espaço de uma imagem em protótipos, layouts e páginas em desenvolvimento, antes de a imagem final estar pronta.",
      },
    ],
    faq: [
      {
        question: "A imagem gerada fica salva em algum servidor?",
        answer: "Não. A imagem é criada e baixada inteiramente no seu navegador.",
      },
      {
        question: "Em que formato a imagem é baixada?",
        answer: "Em PNG, pronta para usar em qualquer protótipo ou documento.",
      },
    ],
  },

  "gerador-orcamento": {
    contentSections: [
      {
        title: "Como criar um orçamento?",
        body: "Preencha seus dados e os do cliente, adicione os itens (descrição, quantidade e valor unitário) e gere a prévia. Você pode imprimir ou salvar como PDF diretamente do navegador.",
      },
      {
        title: "Os dados do orçamento ficam salvos?",
        body: "Não. Assim como no Gerador de Recibo, todo o processamento acontece no seu navegador — nenhum dado do orçamento é enviado ou armazenado pela Alilu.",
      },
    ],
    faq: [
      {
        question: "Posso adicionar quantos itens eu quiser?",
        answer: "Sim, não há limite de itens — use o botão \"Adicionar item\" quantas vezes precisar.",
      },
      {
        question: "Os meus dados ficam armazenados?",
        answer: "Não. Todo o processamento acontece no seu navegador.",
      },
    ],
  },

  // VALIDADORES
  "validador-cpf": {
    contentSections: [
      {
        title: "O que é o CPF?",
        body: "O Cadastro de Pessoas Físicas (CPF) é o documento de identificação fiscal usado pela Receita Federal para identificar contribuintes. Ele tem 11 dígitos: 9 dígitos-base e 2 dígitos verificadores, calculados por um algoritmo público de módulo 11.",
      },
      {
        title: "Como funciona a validação?",
        body: "Esta ferramenta recalcula os dois dígitos verificadores a partir dos 9 primeiros dígitos digitados (aceitando com ou sem pontuação) e compara com os dígitos informados — o mesmo cálculo usado para gerar um CPF sintético no Gerador de CPF. Sequências com todos os dígitos iguais (como 111.111.111-11) são sempre rejeitadas.",
      },
      {
        title: "O que significa um CPF válido aqui?",
        body: "CPF válido = dígitos verificadores matematicamente corretos. Isso não significa que o CPF existe, está ativo ou pertence a uma pessoa específica — esta ferramenta não consulta a Receita Federal nem qualquer base de dados de pessoas.",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta consulta a Receita Federal?",
        answer:
          "Não. A validação verifica apenas o formato e os dígitos verificadores — não há consulta a nenhuma base de dados oficial nem confirmação de que o CPF pertence a alguém.",
      },
      {
        question: "O CPF que eu digitei fica armazenado?",
        answer:
          "Não. Toda a validação acontece no seu navegador; o valor digitado não é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso digitar o CPF com ou sem pontuação?",
        answer: "Sim. A máscara 000.000.000-00 é aplicada automaticamente enquanto você digita.",
      },
      {
        question: "Essa ferramenta serve para gerar um CPF novo?",
        answer:
          "Não, ela valida um CPF que você já tem. Para gerar CPFs sintéticos para teste, use o Gerador de CPF.",
      },
    ],
  },

  "validador-cnpj": {
    contentSections: [
      {
        title: "O que é o CNPJ?",
        body: "O Cadastro Nacional da Pessoa Jurídica (CNPJ) identifica empresas perante a Receita Federal. Tem 14 dígitos: 12 dígitos-base e 2 dígitos verificadores, calculados por um algoritmo público de módulo 11.",
      },
      {
        title: "Como funciona a validação?",
        body: "Esta ferramenta recalcula os dois dígitos verificadores a partir dos 12 primeiros dígitos digitados (aceitando com ou sem pontuação, como 12.345.678/0001-95) e compara com os dígitos informados — o mesmo cálculo usado pelo Gerador de CNPJ.",
      },
      {
        title: "O que significa um CNPJ válido aqui?",
        body: "CNPJ válido = dígitos verificadores matematicamente corretos. Isso não significa que a empresa existe, está ativa ou que o CNPJ está registrado na Receita Federal — esta ferramenta não consulta nenhuma base de dados oficial.",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta consulta a situação cadastral da empresa?",
        answer:
          "Não. A validação verifica apenas o formato e os dígitos verificadores — não há consulta à Receita Federal nem confirmação de que a empresa existe ou está ativa.",
      },
      {
        question: "O CNPJ que eu digitei fica armazenado?",
        answer:
          "Não. Toda a validação acontece no seu navegador; o valor digitado não é enviado, salvo ou registrado em log pela Alilu.",
      },
      {
        question: "Posso digitar o CNPJ com ou sem pontuação?",
        answer: "Sim. A máscara 00.000.000/0000-00 é aplicada automaticamente enquanto você digita.",
      },
    ],
  },

  "validador-cartao-credito": {
    contentSections: [
      {
        title: "Como funciona a validação de cartão?",
        body: "Esta ferramenta aplica o algoritmo de Luhn — um cálculo público usado pela indústria de pagamentos para conferir a consistência matemática de um número de cartão — inteiramente no seu navegador. Opcionalmente, identifica a bandeira provável (Visa, Mastercard, American Express, Elo ou Hipercard) pelo padrão numérico do início do número.",
      },
      {
        title: "O que significa um número 'válido' aqui?",
        body: "Válido pelo algoritmo de Luhn significa apenas que a sequência de dígitos é matematicamente consistente — não que o cartão existe, está ativo, tem limite disponível ou foi de fato emitido por um banco. A identificação da bandeira é baseada apenas no padrão numérico e não confirma que o cartão exista.",
      },
      {
        title: "Segurança e privacidade",
        body: "Esta ferramenta pede apenas o número do cartão — nunca validade, CVV, nome do titular ou data de nascimento. Nada digitado é armazenado, transmitido para uma API, salvo em banco de dados ou registrado em log: a validação é 100% local.",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta consulta o banco emissor ou um gateway de pagamento?",
        answer:
          "Não. A validação é local e verifica apenas a consistência matemática do número (Luhn) — não há consulta a bancos, bandeiras ou processadoras de pagamento.",
      },
      {
        question: "Por que a ferramenta não pede validade ou CVV?",
        answer:
          "Porque isso não é necessário para validar o formato do número, e pedir esses dados criaria um risco de segurança desnecessário. Esta ferramenta nunca solicita dados sensíveis de pagamento.",
      },
      {
        question: "O número do cartão fica salvo em algum lugar?",
        answer:
          "Não. Nada digitado é armazenado, enviado para servidor, registrado em log/console ou salvo no navegador (localStorage/sessionStorage).",
      },
    ],
  },

  "validador-conta-bancaria": {
    contentSections: [
      {
        title: "Como funciona a validação de conta bancária?",
        body: "Cada banco brasileiro usa um algoritmo próprio, não público, para calcular o dígito verificador da conta — não existe uma fórmula única confiável para todos os bancos. Por isso, esta ferramenta confere apenas se banco, agência, conta e dígito foram preenchidos em um formato compatível (campos obrigatórios e caracteres permitidos).",
      },
      {
        title: "O que essa validação não faz",
        body: "A validação completa do dígito da conta pode variar conforme a instituição financeira. Esta ferramenta não confirma que a conta existe, está ativa ou pertence a alguém — e não consulta nenhum banco ou sistema bancário.",
      },
    ],
    faq: [
      {
        question: "Por que não há verificação do dígito da conta?",
        answer:
          "Porque cada banco calcula esse dígito com uma regra própria e não publicada — implementar um cálculo sem confirmação oficial poderia dar um resultado incorreto. Por isso a ferramenta valida apenas o formato dos campos.",
      },
      {
        question: "Meus dados bancários ficam armazenados?",
        answer:
          "Não. Toda a validação acontece no seu navegador; nenhum dado é enviado, salvo ou registrado em log pela Alilu.",
      },
    ],
  },

  "validador-certidoes": {
    contentSections: [
      {
        title: "O que é a matrícula de uma certidão?",
        body: "Desde 2010, as certidões de nascimento, casamento e óbito emitidas no Brasil usam um número de matrícula de 32 dígitos, controlado pelo CNJ (Conselho Nacional de Justiça).",
      },
      {
        title: "O que esta ferramenta verifica",
        body: "Este projeto não tem acesso à especificação oficial exata da divisão em blocos (código do cartório, ano, tipo de livro/acervo, número do livro, folha e termo) nem ao cálculo do dígito verificador oficial. Por isso, a validação verifica apenas se o número tem exatamente 32 dígitos — nunca o dígito verificador ou a estrutura interna dos blocos.",
      },
      {
        title: "Esta ferramenta consulta algum cadastro oficial?",
        body: "Não. Ela nunca consulta a Central Nacional de Informações do Registro Civil (CRC Nacional) nem qualquer cartório. Um número com 32 dígitos matematicamente 'no formato certo' não significa necessariamente que a certidão esteja registrada ou seja autêntica.",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta confirma que a certidão é autêntica?",
        answer:
          "Não. Ela verifica apenas se o número tem o comprimento de 32 dígitos usado pelo registro civil brasileiro — não confere o dígito verificador nem consulta nenhum cartório ou o CRC Nacional.",
      },
      {
        question: "Por que não há verificação completa da matrícula?",
        answer:
          "Porque a divisão oficial em blocos e o cálculo do dígito verificador do CNJ não são reproduzidos aqui sem uma fonte oficial confirmada — evitamos apresentar um algoritmo que poderia estar incorreto.",
      },
    ],
  },

  "validador-cnh": {
    contentSections: [
      {
        title: "O que é a CNH?",
        body: "A Carteira Nacional de Habilitação (CNH) tem um número de 11 dígitos: 9 dígitos-base e 2 dígitos verificadores, calculados por um algoritmo do DENATRAN reproduzido publicamente por validadores de terceiros.",
      },
      {
        title: "Como funciona a validação?",
        body: "Esta ferramenta recalcula os dois dígitos verificadores a partir dos 9 primeiros dígitos e compara com os dígitos informados — o mesmo cálculo usado pelo Gerador de CNH.",
      },
      {
        title: "O que essa validação não faz",
        body: "Esta ferramenta verifica apenas a estrutura do número informado e não consulta a situação da CNH junto ao DETRAN — ou seja, não indica se a habilitação está ativa, suspensa ou cassada.",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta consulta o DETRAN?",
        answer:
          "Não. A validação verifica apenas os dígitos verificadores do número — não há consulta ao DETRAN nem ao RENACH (cadastro de condutores).",
      },
      {
        question: "O número da CNH fica armazenado?",
        answer: "Não. Toda a validação acontece no seu navegador; nada é enviado, salvo ou registrado em log.",
      },
    ],
  },

  "validador-pis-pasep": {
    contentSections: [
      {
        title: "O que é o PIS/PASEP?",
        body: "O PIS/PASEP (também chamado de NIT) tem 11 dígitos: 10 dígitos-base e 1 dígito verificador, calculado pelo mesmo algoritmo de módulo 11 usado pelo eSocial/CAGED.",
      },
      {
        title: "Como funciona a validação?",
        body: "Esta ferramenta recalcula o dígito verificador a partir dos 10 primeiros dígitos digitados (com ou sem pontuação) e compara com o dígito informado — o mesmo cálculo usado pelo Gerador de PIS/PASEP.",
      },
      {
        title: "O que significa um número válido aqui?",
        body: "Válido = dígito verificador matematicamente correto. Isso não confirma que o número existe ou pertence a um trabalhador real — esta ferramenta não consulta a Caixa Econômica Federal nem o eSocial.",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta consulta a Caixa ou o eSocial?",
        answer: "Não. A validação é local e verifica apenas o dígito verificador — não há consulta a nenhuma base de dados de trabalhadores.",
      },
      {
        question: "O número digitado fica armazenado?",
        answer: "Não. Toda a validação acontece no seu navegador; nada é enviado, salvo ou registrado em log.",
      },
    ],
  },

  "validador-renavam": {
    contentSections: [
      {
        title: "O que é o RENAVAM?",
        body: "O Registro Nacional de Veículos Automotores (RENAVAM) tem 11 dígitos: 10 dígitos-base e 1 dígito verificador, calculado por um algoritmo documentado publicamente e usado por validadores de terceiros.",
      },
      {
        title: "Como funciona a validação?",
        body: "Esta ferramenta recalcula o dígito verificador a partir dos 10 primeiros dígitos e compara com o dígito informado — o mesmo cálculo usado pelo Gerador de RENAVAM.",
      },
      {
        title: "O que essa validação não faz",
        body: "Um RENAVAM matematicamente válido não significa que o veículo existe, está licenciado ou regularizado — esta ferramenta não consulta o DETRAN nem a Base Índice Nacional de Veículos (BIN).",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta consulta o DETRAN ou a BIN?",
        answer: "Não. A validação verifica apenas o dígito verificador do número — não há consulta a nenhum cadastro de veículos.",
      },
      {
        question: "O RENAVAM digitado fica armazenado?",
        answer: "Não. Toda a validação acontece no seu navegador; nada é enviado, salvo ou registrado em log.",
      },
    ],
  },

  "validador-rg": {
    contentSections: [
      {
        title: "O que é o RG?",
        body: "O Registro Geral (RG) é o documento de identidade emitido por cada Secretaria de Segurança Pública (SSP) estadual. Diferente de CPF ou CNPJ, não existe um cadastro ou algoritmo federal único — cada estado define seu próprio formato.",
      },
      {
        title: "Como funciona a validação?",
        body: "Para São Paulo, esta ferramenta aplica o padrão de cálculo do dígito verificador (8 dígitos-base + 1 dígito verificador por módulo 11) mais comumente usado por validadores públicos de terceiros — o mesmo já usado pelo Gerador de RG deste site. Para as demais UFs, como não existe um algoritmo público e unificado, é conferido apenas o formato geral do número.",
      },
      {
        title: "O que essa validação não faz",
        body: "Um RG com formato ou dígito verificador válido não significa que o documento existe ou foi emitido — esta ferramenta nunca consulta nenhuma Secretaria de Segurança Pública ou cadastro de pessoas.",
      },
    ],
    faq: [
      {
        question: "Por que só São Paulo tem verificação de dígito?",
        answer:
          "Porque o RG não tem um algoritmo nacional único — cada SSP estadual define o seu. São Paulo é a UF cujo padrão de cálculo é mais amplamente reproduzido por validadores públicos; para as demais, validamos apenas o formato, para não inventar um algoritmo incorreto.",
      },
      {
        question: "O número do RG fica armazenado?",
        answer: "Não. Toda a validação acontece no seu navegador; nada é enviado, salvo ou registrado em log.",
      },
    ],
  },

  "validador-titulo-eleitor": {
    contentSections: [
      {
        title: "O que é o Título de Eleitor?",
        body: "O Título de Eleitor tem 12 dígitos: 8 dígitos de sequencial, 2 dígitos do código da UF de emissão e 2 dígitos verificadores, calculados por um algoritmo documentado publicamente.",
      },
      {
        title: "Como funciona a validação?",
        body: "Esta ferramenta recalcula os dois dígitos verificadores a partir do sequencial e do código de UF já contidos nos 12 dígitos digitados — o mesmo cálculo usado pelo Gerador de Título de Eleitor. Não é preciso selecionar o estado à parte: o código já faz parte do número.",
      },
      {
        title: "O que essa validação não faz",
        body: "Um título matematicamente válido não significa que ele existe ou está ativo — esta ferramenta nunca consulta o TSE nem o cadastro de eleitores.",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta consulta o TSE?",
        answer: "Não. A validação verifica apenas os dígitos verificadores do número — não há consulta ao TSE nem ao cadastro de eleitores.",
      },
      {
        question: "O número digitado fica armazenado?",
        answer: "Não. Toda a validação acontece no seu navegador; nada é enviado, salvo ou registrado em log.",
      },
    ],
  },

  "validador-inscricao-estadual": {
    contentSections: [
      {
        title: "O que é a Inscrição Estadual?",
        body: "A Inscrição Estadual (IE) identifica um contribuinte perante a Secretaria da Fazenda de um estado. Cada uma das 27 unidades federativas define seu próprio formato e algoritmo de dígito verificador, de forma independente — não existe uma Receita Estadual única, como há para CPF/CNPJ na Receita Federal.",
      },
      {
        title: "Como funciona a validação?",
        body: "Digite a inscrição e selecione uma UF brasileira. Esta versão confere somente se o número tem de 8 a 14 dígitos, usando o mesmo intervalo geral para todas as UFs. A seleção do estado não modifica o comprimento aceito. O comprimento específico e o dígito verificador de cada estado não são conferidos; para confirmar a inscrição, consulte a Secretaria da Fazenda correspondente.",
      },
      {
        title: "O que essa validação não faz",
        body: "Um formato compatível não significa que a inscrição existe, está ativa ou pertence a uma empresa — esta ferramenta nunca consulta nenhuma Secretaria da Fazenda estadual.",
      },
    ],
    faq: [
      {
        question: "Por que o dígito verificador não é conferido?",
        answer:
          "Cada estado tem regras próprias. Esta versão aplica somente a conferência numérica geral de 8 a 14 dígitos, igual para todas as UFs, sem verificar os dígitos ou comprimentos específicos estaduais. Um resultado de formato válido não comprova que a inscrição existe ou está ativa.",
      },
      {
        question: "A Inscrição Estadual digitada fica armazenada?",
        answer: "Não. Toda a validação acontece no seu navegador; nada é enviado, salvo ou registrado em log.",
      },
    ],
  },

  "numero-do-banco": {
    contentSections: [
      {
        title: "Para que serve o código do banco?",
        body: "O código de instituição (COMPE) identifica o banco em boletos, TEDs, DOCs e cadastros de conta. É um número curto (geralmente de 3 dígitos) diferente da agência e da conta — por exemplo, 341 é o Itaú e 260 é o Nubank.",
      },
      {
        title: "Como usar a consulta?",
        body: "Digite o nome do banco (ou parte dele) ou o próprio número na busca. A lista é filtrada instantaneamente, no seu navegador. Clique em \"Copiar\" ao lado do código para copiá-lo para a área de transferência.",
      },
      {
        title: "O que esta ferramenta não faz",
        body: "Esta é uma consulta de códigos de instituição — não é uma consulta de conta bancária, saldo ou dados de titular de ninguém. A lista reúne os bancos, fintechs e cooperativas mais conhecidos; para o cadastro completo e sempre atualizado, a fonte oficial é o Banco Central do Brasil (bcb.gov.br).",
      },
    ],
    faq: [
      {
        question: "Essa lista tem todos os bancos do Brasil?",
        answer:
          "Não. Reunimos os bancos, fintechs e cooperativas mais conhecidos para consulta rápida. Para o cadastro completo e oficial de instituições, consulte o Banco Central do Brasil.",
      },
      {
        question: "O código do banco é a mesma coisa que agência ou conta?",
        answer:
          "Não. O código do banco identifica a instituição financeira; agência e conta identificam o ponto de atendimento e a conta específica dentro daquele banco.",
      },
      {
        question: "Esta ferramenta consulta dados da minha conta?",
        answer: "Não. É apenas uma lista de códigos de instituição para consulta — nenhum dado de conta é consultado ou solicitado.",
      },
    ],
  },

  "corretor-ortografico": {
    contentSections: [
      {
        title: "Como funciona o corretor ortográfico?",
        body: "Esta ferramenta usa o corretor ortográfico nativo do seu próprio navegador (o mesmo que sublinha palavras em qualquer campo de texto do Chrome, Firefox, Edge ou Safari). Nenhum texto é enviado a um serviço externo de correção — a análise acontece inteiramente no seu dispositivo.",
      },
      {
        title: "Como corrigir uma palavra sublinhada?",
        body: "Clique com o botão direito (ou toque e segure, no celular) sobre a palavra sublinhada para ver as sugestões de correção do seu navegador. Esse menu de sugestões pertence ao navegador, não a esta página.",
      },
      {
        title: "Por que não usamos um corretor por IA?",
        body: "Não implementamos um mecanismo próprio de correção ortográfica nem uma IA de verdade rodando por trás desta ferramenta, para não simular uma funcionalidade que na prática não existiria. O recurso nativo do navegador é gratuito, não depende de rede e preserva totalmente a sua privacidade.",
      },
    ],
    faq: [
      {
        question: "O texto que eu digito é enviado para algum servidor?",
        answer: "Não. A correção é feita pelo dicionário do seu próprio navegador/sistema operacional — o texto nunca sai do seu dispositivo.",
      },
      {
        question: "Por que nenhuma palavra aparece sublinhada?",
        answer:
          "Verifique se a correção ortográfica está habilitada nas configurações do seu navegador e se há um dicionário em português instalado. Alguns navegadores desabilitam a correção por padrão em certos campos.",
      },
      {
        question: "Essa ferramenta corrige gramática, não só ortografia?",
        answer: "Não. O corretor nativo do navegador verifica principalmente a grafia das palavras — regras de gramática e concordância não são verificadas.",
      },
    ],
  },

  "ordem-alfabetica": {
    contentSections: [
      {
        title: "Como ordenar uma lista em ordem alfabética?",
        body: "Cole cada item em uma linha diferente e o resultado ordenado aparece automaticamente ao lado. Escolha A → Z ou Z → A, e ative as opções de ignorar maiúsculas/minúsculas, remover linhas duplicadas ou ignorar linhas vazias, conforme sua necessidade.",
      },
      {
        title: "Como a acentuação é tratada?",
        body: "A ordenação usa o padrão de comparação de texto do português (Intl.Collator), que posiciona corretamente palavras acentuadas — por exemplo, \"é\" fica ordenado perto de \"e\", e não jogado para o fim da lista, como aconteceria em uma ordenação alfabética ingênua.",
      },
    ],
    faq: [
      {
        question: "Consigo remover itens repetidos ao ordenar?",
        answer: "Sim. Ative a opção \"Remover duplicados\" — a comparação respeita a opção de ignorar maiúsculas/minúsculas que você escolheu.",
      },
      {
        question: "Linhas em branco atrapalham a ordenação?",
        answer: "Por padrão, linhas vazias são ignoradas. Você pode desativar essa opção se quiser mantê-las no resultado.",
      },
      {
        question: "Meus dados ficam armazenados?",
        answer: "Não. A ordenação acontece inteiramente no seu navegador; nada é enviado ou salvo em nenhum servidor.",
      },
    ],
  },

  "contador-caracteres": {
    contentSections: [
      {
        title: "Para que serve o contador de caracteres?",
        body: "Ajuda a conferir se um texto respeita um limite de caracteres — por exemplo, de uma rede social, um formulário ou um campo de banco de dados — mostrando a contagem em tempo real enquanto você digita ou cola o texto.",
      },
      {
        title: "O que é contado?",
        body: "A ferramenta mostra caracteres com e sem espaços, quantidade de palavras, linhas, parágrafos e dígitos numéricos. Emojis e caracteres acentuados são contados corretamente, um por um.",
      },
    ],
    faq: [
      {
        question: "A contagem é atualizada automaticamente?",
        answer: "Sim, em tempo real, a cada tecla digitada ou texto colado — não é preciso clicar em nenhum botão.",
      },
      {
        question: "Emojis contam como um caractere só?",
        answer: "Sim. A contagem usa iteração por ponto de código Unicode, então um emoji conta como um caractere, mesmo quando ele ocupa mais de uma posição internamente.",
      },
      {
        question: "Existe um limite de tamanho de texto?",
        answer: "Sim, um limite de segurança bem generoso (200.000 caracteres), só para evitar travamentos com textos gigantes colados por engano.",
      },
    ],
  },

  "contador-ocorrencia-palavra": {
    contentSections: [
      {
        title: "Como contar quantas vezes uma palavra aparece em um texto?",
        body: "Cole o texto, digite a palavra ou expressão que deseja buscar, e o total de ocorrências aparece automaticamente, junto com a linha e a coluna de cada uma delas.",
      },
      {
        title: "Opções de busca",
        body: "Ative \"Diferenciar maiúsculas/minúsculas\" para uma busca sensível a caixa (ex.: \"Sol\" diferente de \"sol\"). Ative \"Apenas palavra inteira\" para não contar a palavra quando ela aparece dentro de outra (ex.: buscar \"sol\" sem contar \"solto\").",
      },
    ],
    faq: [
      {
        question: "Posso buscar uma expressão com mais de uma palavra?",
        answer: "Sim. A busca aceita qualquer trecho de texto, não apenas uma palavra isolada.",
      },
      {
        question: "O que significa a posição \"linha, coluna\"?",
        answer: "A linha é a posição do texto (contando a partir da primeira linha como 1) e a coluna é a posição do primeiro caractere da ocorrência dentro dessa linha.",
      },
      {
        question: "O texto que eu colo fica salvo em algum lugar?",
        answer: "Não. Toda a busca acontece localmente, no seu navegador.",
      },
    ],
  },

  legibilidade: {
    contentSections: [
      {
        title: "O que é legibilidade de um texto?",
        body: "Legibilidade é a facilidade com que alguém lê e entende um texto. Frases curtas, palavras do dia a dia e uma ideia por frase deixam a leitura mais rápida — o que importa em posts, legendas, e-mails, materiais de aula e textos profissionais. Esta ferramenta mede isso com fórmulas conhecidas e mostra exatamente onde o texto pode melhorar.",
      },
      {
        title: "Como a análise é feita?",
        body: "Tudo é calculado no seu navegador, sem inteligência artificial: o texto é dividido em frases (respeitando abreviações como Sr., Dr. e etc.) e palavras, as sílabas são estimadas por regras do português, e as palavras pouco frequentes são comparadas com uma lista de palavras comuns. Links, e-mails, hashtags, números e nomes próprios não são marcados como palavras difíceis.",
      },
      {
        title: "Quais índices são calculados?",
        body: "Flesch adaptado ao português (226 − 1,04 × palavras por frase − 72 × sílabas por palavra), Gulpease, Flesch-Kincaid, Gunning Fog, ARI e Coleman-Liau. Alguns foram criados para o inglês ou o italiano, por isso são ótimos para comparar versões do mesmo texto, mas não devem ser lidos como uma série escolar exata.",
      },
      {
        title: "Como é calculada a nota de 0 a 100?",
        body: "A nota Alilu não é uma média simples de índices com escalas diferentes. Cada índice é convertido para uma escala de facilidade de 0 a 100: o Flesch pesa 40%, o Gulpease 30% e a média dos índices de anos de estudo (Flesch-Kincaid, ARI e Coleman-Liau) 30%. Faixas: 0–29 muito difícil, 30–49 difícil, 50–69 moderado, 70–84 fácil e 85–100 muito fácil.",
      },
      {
        title: "O que significam os destaques?",
        body: "Palavras sublinhadas em azul são pouco frequentes ou potencialmente difíceis (toque para ver uma troca sugerida, como \"utilizar\" → \"usar\"). Frases em amarelo têm de 26 a 35 palavras e frases em vermelho claro passam de 35 — boas candidatas a serem divididas.",
      },
    ],
    faq: [
      {
        question: "O texto que eu colo é salvo ou enviado para algum servidor?",
        answer: "A análise de legibilidade acontece no navegador. Se você escolher Melhorar com IA, o texto será enviado ao servidor Alilu e ao provedor de IA para gerar a reescrita; esse recurso exige conta. Evite enviar dados sensíveis e confira a Política de Privacidade.",
      },
      {
        question: "Qual o tamanho máximo do texto?",
        answer: "Até 20.000 caracteres por análise. Também é possível abrir um arquivo .txt.",
      },
      {
        question: "A contagem de sílabas é exata?",
        answer: "É uma estimativa baseada em regras do português (ditongos, hiatos, \"qu\" e \"gu\", \"ão\" e \"ões\"). Pode errar em algumas palavras, mas é precisa o suficiente para as médias usadas nos índices.",
      },
      {
        question: "Como funciona o \"Melhorar com IA\"?",
        answer: "Depois da análise, quem está logado pode pedir uma versão mais simples, mais direta, emocional ou persuasiva, um gancho de 3 segundos ou uma adaptação para Instagram, Reels ou legenda, escolhendo o público (de criança de 10 anos a técnico). A IA é orientada a não inventar fatos e a manter nomes, números e links, e o Alilu mede a nova versão com as mesmas fórmulas para mostrar o antes e o depois. Se a nova versão não ficar mais simples, a ferramenta avisa.",
      },
      {
        question: "Uma nota baixa significa que o texto está errado?",
        answer: "Não. Textos técnicos ou jurídicos costumam ter nota baixa por natureza. A nota mostra o esforço de leitura; use as sugestões quando o objetivo for alcançar o maior número de pessoas.",
      },
    ],
  },

  "texto-para-html": {
    contentSections: [
      {
        title: "Como converter um texto para HTML?",
        body: "Cole o texto original, escolha se cada linha deve virar uma quebra (<br>) ou se cada parágrafo (separado por linha em branco) deve virar um bloco <p>, e o HTML correspondente aparece pronto para copiar.",
      },
      {
        title: "Por que os caracteres especiais são escapados?",
        body: "Antes de qualquer conversão, os cinco caracteres especiais do HTML (&, <, >, \", ') são escapados para suas entidades correspondentes (como &amp;, &lt;, &gt;). Isso evita que um texto com esses símbolos gere HTML quebrado ou, em um cenário de uso indevido, código executável — é a mesma proteção usada contra ataques de XSS.",
      },
      {
        title: "O HTML gerado é executado nesta página?",
        body: "Não. O resultado é mostrado sempre como texto simples, dentro de uma caixa de texto somente leitura, para você copiar e colar onde precisar — esta página nunca interpreta ou executa o HTML que ela mesma gera.",
      },
    ],
    faq: [
      {
        question: "Essa ferramenta é segura contra XSS?",
        answer:
          "Sim. Todo o texto é escapado antes de virar HTML, e o resultado nunca é renderizado como HTML de verdade nesta página — só exibido como texto para você copiar.",
      },
      {
        question: "O que é a opção \"Preservar espaços extras\"?",
        answer:
          "Ela converte sequências de espaços repetidos em &nbsp;, para que o espaçamento visual do texto original não se perca quando o HTML for exibido em uma página (navegadores colapsam espaços repetidos por padrão).",
      },
    ],
  },

  "cortar-textos": {
    contentSections: [
      {
        title: "Como cortar um texto em um limite específico?",
        body: "Cole o texto, escolha se o limite é em caracteres, palavras ou linhas, defina o número desejado e o resultado cortado aparece automaticamente.",
      },
      {
        title: "Opções de corte",
        body: "\"Adicionar '…' ao final\" acrescenta reticências quando o texto é efetivamente cortado. \"Evitar cortar palavra ao meio\" (disponível no corte por caracteres) recua o corte até o último espaço, para não interromper uma palavra na metade.",
      },
    ],
    faq: [
      {
        question: "Se o texto já for menor que o limite, o que acontece?",
        answer: "Nada é cortado — o texto original é mostrado como resultado, sem reticências.",
      },
      {
        question: "Existe um limite máximo para o valor do corte?",
        answer: "Sim, um limite de segurança de 100.000, para evitar valores absurdos que travariam o navegador sem necessidade.",
      },
    ],
  },

  "dividir-string": {
    contentSections: [
      {
        title: "Como dividir um texto em uma lista de itens?",
        body: "Cole o texto e escolha o delimitador: vírgula, ponto e vírgula, espaço, quebra de linha ou um delimitador personalizado (qualquer texto que você definir). Cada trecho separado pelo delimitador vira um item da lista.",
      },
      {
        title: "Opções de limpeza",
        body: "\"Remover espaços das pontas de cada item\" tira espaços em branco no início/fim de cada pedaço. \"Remover itens vazios\" descarta pedaços em branco resultantes de delimitadores repetidos (ex.: duas vírgulas seguidas).",
      },
    ],
    faq: [
      {
        question: "Posso usar mais de um caractere como delimitador?",
        answer: "Sim, no modo \"Delimitador personalizado\" você pode digitar qualquer texto, com um ou mais caracteres.",
      },
      {
        question: "Consigo copiar todos os itens de uma vez?",
        answer: "Sim. O botão \"Copiar lista\" copia todos os itens, um por linha, para a área de transferência.",
      },
    ],
  },

  "informacoes-caractere": {
    contentSections: [
      {
        title: "O que esta ferramenta mostra sobre um caractere?",
        body: "Ao digitar um caractere, você vê seu code point Unicode (em decimal e hexadecimal), a HTML Entity correspondente (em decimal e hexadecimal, quando aplicável) e a sequência de bytes em UTF-8 — tudo calculado a partir de funções padrão do próprio JavaScript.",
      },
      {
        title: "Para que serve saber isso?",
        body: "É útil para desenvolvedores depurando problemas de codificação de texto, para escrever uma entidade HTML específica, ou simplesmente para entender como um caractere (inclusive emojis) é representado internamente.",
      },
    ],
    faq: [
      {
        question: "Funciona com emojis?",
        answer: "Sim. Emojis e outros caracteres fora do conjunto básico do Unicode são tratados corretamente, um caractere completo por vez.",
      },
      {
        question: "Se eu digitar várias letras, o que acontece?",
        answer: "Apenas o primeiro caractere digitado é analisado — a ferramenta é pensada para um único caractere por vez.",
      },
    ],
  },

  "inverter-texto": {
    contentSections: [
      {
        title: "Como inverter um texto?",
        body: "Cole o texto e escolha o modo de inversão: por caracteres (o texto inteiro de trás para frente), pela ordem das palavras (mantendo cada palavra intacta) ou pela ordem das linhas (últimas linhas primeiro).",
      },
      {
        title: "Funciona com acentos e emojis?",
        body: "Sim. A inversão de caracteres usa iteração por ponto de código Unicode, então acentos, emojis e outros caracteres compostos são preservados corretamente, sem ficarem quebrados ou corrompidos.",
      },
    ],
    faq: [
      {
        question: "Qual a diferença entre inverter por caracteres e por palavras?",
        answer:
          "Por caracteres, o texto inteiro é lido de trás para frente (ex.: \"Olá\" vira \"álO\"). Por palavras, a ordem das palavras é invertida, mas cada palavra continua escrita normalmente (ex.: \"bom dia\" vira \"dia bom\").",
      },
      {
        question: "E a inversão por linhas?",
        answer: "A última linha do texto passa a ser a primeira, e assim por diante — o conteúdo de cada linha não é alterado.",
      },
    ],
  },

  "maiusculas-minusculas": {
    contentSections: [
      {
        title: "Quais conversões esta ferramenta faz?",
        body: "Ao digitar um texto, você vê ao mesmo tempo as variações TUDO MAIÚSCULO, tudo minúsculo, Primeira letra maiúscula (só a primeira letra do texto todo), Primeira letra de cada frase (após ponto final, exclamação ou interrogação) e Title Case (Cada Palavra Iniciando Com Maiúscula).",
      },
      {
        title: "A acentuação é preservada?",
        body: "Sim. As conversões usam os métodos nativos do JavaScript para maiúsculas/minúsculas, que tratam corretamente letras acentuadas do português (á, é, ç, õ, e assim por diante).",
      },
    ],
    faq: [
      {
        question: "Preciso escolher qual conversão usar antes de digitar?",
        answer: "Não. Todas as variações são calculadas e exibidas ao mesmo tempo, assim que você digita algo — cada uma com seu próprio botão de copiar.",
      },
      {
        question: "O que é Title Case?",
        answer: "É o estilo em que a primeira letra de cada palavra fica maiúscula — comum em títulos de artigos e capas de livros em inglês, e também usado em português para nomes próprios e títulos.",
      },
    ],
  },

  "numero-por-extenso": {
    contentSections: [
      {
        title: "Como converter um número para texto por extenso?",
        body: "Escolha o modo \"Número\" para converter um valor inteiro (ex.: 123 → \"cento e vinte e três\") ou o modo \"Valor em reais\" para converter um valor monetário (ex.: 123,45 → \"cento e vinte e três reais e quarenta e cinco centavos\"), com reais e centavos tratados separadamente.",
      },
      {
        title: "Existe um limite de valor?",
        body: "Sim. Para garantir um resultado sempre correto (sem erros de arredondamento de ponto flutuante ou nomes de escala não definidos), o conversor aceita valores até 999.999.999.999.999 — um limite bem acima de qualquer uso prático.",
      },
    ],
    faq: [
      {
        question: "Esta ferramenta é a mesma usada no Gerador de Recibo?",
        answer: "Sim. O modo \"Valor em reais\" reaproveita exatamente o mesmo conversor por extenso já usado pelo Gerador de Recibo deste site.",
      },
      {
        question: "No modo \"Número\", valores com casas decimais funcionam?",
        answer: "A parte decimal é ignorada nesse modo — para converter centavos junto com reais, use o modo \"Valor em reais\".",
      },
    ],
  },

  "remover-acentos": {
    contentSections: [
      {
        title: "Como remover acentos de um texto?",
        body: "Cole o texto e o resultado sem acentuação aparece automaticamente — por exemplo, \"São José\" se torna \"Sao Jose\". A caixa original das letras (maiúscula/minúscula) é preservada.",
      },
      {
        title: "Como funciona tecnicamente?",
        body: "A remoção usa normalização Unicode (forma NFD), que separa cada letra acentuada em sua letra-base mais a marca de acento, e então remove apenas as marcas — sem afetar o restante do texto.",
      },
    ],
    faq: [
      {
        question: "Isso funciona para todos os acentos do português?",
        answer: "Sim, incluindo til (ã, õ), cedilha (ç), acento agudo, grave e circunflexo.",
      },
      {
        question: "Pontuação e números são afetados?",
        answer: "Não. Apenas as marcas diacríticas das letras são removidas — o resto do texto permanece exatamente como foi digitado.",
      },
    ],
  },

  "remover-quebras-linha": {
    contentSections: [
      {
        title: "Como remover ou trocar quebras de linha?",
        body: "Cole o texto e escolha o que colocar no lugar de cada quebra de linha: nada (remoção simples), um espaço, uma vírgula, ou um texto personalizado. A ferramenta reconhece os três formatos de quebra de linha existentes (\\n, \\r\\n e \\r).",
      },
      {
        title: "Por que existe a opção \"Evitar espaços duplos\"?",
        body: "Quando várias quebras de linha seguidas são substituídas por espaço ou vírgula, é comum sobrar espaço duplicado no resultado. Essa opção reduz espaços repetidos a um só, deixando o texto final mais limpo.",
      },
    ],
    faq: [
      {
        question: "Funciona com texto colado do Windows, Mac ou Linux?",
        answer: "Sim. Os três estilos de quebra de linha usados por esses sistemas (\\r\\n, \\n e \\r) são reconhecidos e tratados da mesma forma.",
      },
      {
        question: "Posso usar um texto personalizado no lugar da quebra de linha?",
        answer: "Sim, escolha \"Texto personalizado\" e digite o que quiser colocar no lugar de cada quebra (por exemplo, \" | \").",
      },
    ],
  },

  "meu-ip": {
    contentSections: [
      {
        title: "O que é o meu IP?",
        body: "É o endereço que identifica sua conexão na internet no momento desta consulta. Esta ferramenta detecta o IP a partir dos headers da própria requisição que seu navegador já envia ao acessar esta página — sem usar nenhum serviço externo de geolocalização ou de análise de tráfego.",
      },
      {
        title: "IPv4 ou IPv6?",
        body: "Quando possível, a ferramenta indica se o endereço detectado é IPv4 (o formato mais tradicional, como 200.10.20.30) ou IPv6 (um formato mais novo e mais longo). A versão exibida depende de como a sua conexão chega até o servidor.",
      },
    ],
    faq: [
      {
        question: "Meu IP fica armazenado por esta ferramenta?",
        answer: "Não. O endereço é calculado a cada consulta e exibido só para você, nesta página — nada é salvo em banco de dados, log ou serviço de analytics.",
      },
      {
        question: "Por que às vezes o IP aparece como não identificado?",
        answer: "Isso acontece quando a conexão não passa por um proxy/CDN que define o header de IP do cliente (é o caso, por exemplo, de alguns ambientes de desenvolvimento local) — em produção, a infraestrutura padrão da hospedagem normalmente informa esse header.",
      },
    ],
  },

  "meu-navegador": {
    contentSections: [
      {
        title: "Como esta ferramenta identifica meu navegador?",
        body: "A identificação usa o header User-Agent que o seu próprio navegador já envia a cada página que você visita, junto com o helper nativo de interpretação de User-Agent do Next.js — sem nenhuma técnica de fingerprinting invasivo (como leitura de canvas, fontes instaladas ou plugins).",
      },
      {
        title: "A versão exibida é sempre exata?",
        body: "Não necessariamente. Navegadores modernos (como o Chrome, por política de privacidade chamada User-Agent Reduction) podem reduzir ou \"congelar\" as informações de versão enviadas no User-Agent, então o número exibido pode ser aproximado.",
      },
    ],
    faq: [
      {
        question: "Essa ferramenta rastreia meu comportamento de navegação?",
        answer: "Não. Ela apenas interpreta o User-Agent da requisição atual, exibe o resultado para você e não armazena nem envia esses dados a nenhum serviço de terceiros.",
      },
      {
        question: "Por que meus cookies aparecem como desabilitados mesmo estando ativados?",
        answer: "Essa informação é lida diretamente do seu navegador (navigator.cookieEnabled) no momento em que a página carrega — configurações específicas de privacidade do navegador podem influenciar esse valor.",
      },
    ],
  },

  "meu-sistema-operacional": {
    contentSections: [
      {
        title: "Como esta ferramenta identifica meu sistema operacional?",
        body: "A identificação vem do mesmo header User-Agent enviado pelo seu navegador, interpretado pelo helper nativo do Next.js — reconhecendo famílias como Windows, macOS, Linux, Android e iOS. Nenhuma coleta adicional de hardware é feita.",
      },
      {
        title: "Por que a versão às vezes não aparece?",
        body: "Vários navegadores atuais, por padrão de privacidade, omitem ou simplificam a versão exata do sistema operacional no User-Agent. Quando isso acontece, a ferramenta mostra \"Não identificada\" em vez de arriscar um palpite incorreto.",
      },
    ],
    faq: [
      {
        question: "Essa ferramenta coleta informações do meu hardware?",
        answer: "Não. Apenas o que o próprio navegador já declara no header User-Agent é utilizado — nenhuma técnica adicional de fingerprinting é aplicada.",
      },
      {
        question: "Funciona em celulares?",
        answer: "Sim. A ferramenta reconhece sistemas móveis como Android e iOS, além do tipo de dispositivo (celular, tablet, etc.), quando essa informação está disponível no User-Agent.",
      },
    ],
  },

  "comprimir-pdf": {
    contentSections: [
      {
        title: "Como a compactação funciona?",
        body: "A ferramenta renderiza as páginas e cria um novo PDF com imagens JPG ajustadas ao nível escolhido. Ao terminar, ela mostra o tamanho original e o tamanho obtido para que você decida qual arquivo manter.",
      },
      {
        title: "O que muda no arquivo?",
        body: "Como o PDF é recriado visualmente, ele pode ficar menor principalmente quando veio de scanner. Texto pesquisável, campos preenchíveis e assinaturas digitais não são preservados, por isso vale guardar o original quando esses recursos forem importantes.",
      },
    ],
    faq: [
      { question: "Todo PDF fica menor?", answer: "Não. PDFs que já foram otimizados podem ficar do mesmo tamanho ou maiores. A comparação exibida após a conversão mostra o resultado real." },
      { question: "Meu arquivo é enviado para algum servidor?", answer: "Não. A renderização e a criação do novo PDF acontecem no navegador do seu dispositivo." },
    ],
  },

  "pdf-para-word": {
    contentSections: [
      {
        title: "Como o PDF vira Word?",
        body: "O conversor lê a camada de texto selecionável do PDF e cria um arquivo DOCX com parágrafos editáveis. Cada página do PDF é separada no documento gerado para facilitar a revisão.",
      },
      {
        title: "Quando revisar o documento gerado?",
        body: "A conversão de PDFs com múltiplas colunas, tabelas sem bordas ou tipografia complexa pode exigir ajuste no Word. Arquivos digitalizados como imagem não contêm texto selecionável e precisam de OCR, que esta ferramenta não executa.",
      },
    ],
    faq: [
      { question: "O Word fica editável?", answer: "Sim, o texto extraído é colocado em parágrafos editáveis no arquivo DOCX." },
      { question: "As imagens do PDF são transferidas?", answer: "O foco desta conversão é a camada de texto. Imagens e diagramação devem ser revisadas ou inseridas novamente quando necessário." },
    ],
  },

  "pdf-para-powerpoint": {
    contentSections: [
      {
        title: "Um slide para cada página",
        body: "A ferramenta renderiza cada página do PDF como JPG e monta uma apresentação PPTX com um slide visual por página. Assim, a aparência do documento é mantida para apresentação.",
      },
      {
        title: "Conteúdo visual, não elementos editáveis",
        body: "O texto, gráficos e imagens de uma página permanecem juntos na imagem do slide. Para editar itens individualmente, recrie-os no PowerPoint depois de baixar o arquivo.",
      },
    ],
    faq: [
      { question: "O arquivo abre no PowerPoint?", answer: "Sim. O download é uma apresentação PPTX compatível com aplicativos que aceitam esse formato." },
      { question: "Posso converter PDF digitalizado?", answer: "Sim. Como a conversão é visual, páginas digitalizadas também podem virar slides." },
    ],
  },

  "pdf-para-excel": {
    contentSections: [
      {
        title: "Como são detectadas as colunas?",
        body: "O conversor usa a posição do texto selecionável em cada linha do PDF para inferir células e criar uma aba XLSX por página. Isso funciona melhor em tabelas e relatórios estruturados.",
      },
      {
        title: "Revise a planilha antes de usar",
        body: "PDF não guarda uma tabela da mesma forma que o Excel. Colunas próximas, células mescladas, textos em duas colunas e tabelas sem borda podem precisar de revisão manual depois da conversão.",
      },
    ],
    faq: [
      { question: "O XLSX possui uma aba por página?", answer: "Sim. Cada página processada do PDF gera uma aba na planilha baixada." },
      { question: "Funciona com documentos escaneados?", answer: "Não para extrair células. PDF digitalizado sem texto selecionável precisa de OCR, que não é aplicado por esta ferramenta." },
    ],
  },

  "word-para-pdf": {
    contentSections: [
      {
        title: "Converter DOCX localmente",
        body: "O arquivo Word DOCX é lido no navegador, convertido em HTML sem conteúdo externo e renderizado como PDF. Você pode escolher orientação e margens antes de gerar o download.",
      },
      {
        title: "Limites de fidelidade",
        body: "A ferramenta preserva a estrutura de textos e tabelas que consegue interpretar, mas não executa o Microsoft Word. Cabeçalhos, fontes instaladas, caixas de texto, comentários e paginação sofisticada podem mudar no resultado.",
      },
    ],
    faq: [
      { question: "Aceita arquivos DOC antigos?", answer: "Não. Esta versão aceita DOCX, o formato moderno baseado em XML." },
      { question: "Meu DOCX sai do dispositivo?", answer: "Não. A leitura e a criação do PDF são feitas localmente no navegador." },
    ],
  },

  "powerpoint-para-pdf": {
    contentSections: [
      {
        title: "Converter slides para PDF",
        body: "O conversor lê o texto e as imagens PNG ou JPG compatíveis dentro do arquivo PPTX e monta páginas de PDF para cada slide. Arquivos menores e apresentações com estrutura simples costumam ter resultado mais previsível.",
      },
      {
        title: "O que não é reproduzido",
        body: "Animações, transições, vídeos, gráficos avançados, fontes particulares e o posicionamento exato dos objetos dependem do aplicativo PowerPoint e não são executados no navegador.",
      },
    ],
    faq: [
      { question: "Existe uma página por slide?", answer: "Sim. Slides com muito texto podem continuar em páginas adicionais para evitar corte de conteúdo." },
      { question: "Aceita PPT antigo?", answer: "Não. A ferramenta aceita PPTX, o formato moderno de apresentações." },
    ],
  },

  "excel-para-pdf": {
    contentSections: [
      {
        title: "Como a planilha aparece no PDF?",
        body: "As células preenchidas de cada aba XLSX são organizadas em tabelas de leitura horizontal. Quando há muitas colunas, elas são distribuídas em grupos para evitar texto pequeno demais.",
      },
      {
        title: "Fórmulas e recursos do Excel",
        body: "A conversão usa o valor salvo na planilha para cada fórmula; ela não recalcula fórmulas, macros, filtros ou gráficos. Revise o arquivo no Excel antes de converter quando os valores dependerem de atualização.",
      },
    ],
    faq: [
      { question: "Todas as abas são incluídas?", answer: "Sim. A ferramenta lê as abas disponíveis no arquivo XLSX e cria as tabelas correspondentes no PDF." },
      { question: "Estilos do Excel são mantidos?", answer: "O PDF prioriza a legibilidade dos valores. Cores, gráficos, macros e configurações de impressão não são reproduzidos integralmente." },
    ],
  },

  "editar-pdf": {
    contentSections: [
      {
        title: "Adicionar texto ou cobertura visual",
        body: "Escolha a página e as posições em porcentagem para adicionar textos ou retângulos coloridos. A lista de alterações permite remover itens antes de gerar o PDF e mostrar uma prévia local.",
      },
      {
        title: "Cobertura não é redação permanente",
        body: "Um retângulo apenas cobre visualmente o conteúdo quando o PDF é aberto. Ele não remove o texto original do arquivo, portanto não deve ser usado como método de anonimização ou ocultação irreversível de dados sensíveis.",
      },
    ],
    faq: [
      { question: "Posso editar o texto original do PDF?", answer: "Esta ferramenta adiciona conteúdo por cima do PDF. Ela não reescreve diretamente os elementos originais." },
      { question: "Há uma prévia antes do download?", answer: "Sim. Depois de gerar o PDF editado, a página mostra uma prévia do resultado no próprio navegador." },
    ],
  },

  "assinar-pdf": {
    contentSections: [
      {
        title: "Três formas de criar a assinatura visual",
        body: "Digite o nome, desenhe com mouse, caneta ou dedo, ou use uma imagem PNG ou JPG. Em seguida, escolha página, posição e largura antes de gerar a prévia do PDF.",
      },
      {
        title: "Assinatura visual e assinatura digital",
        body: "A assinatura inserida é uma marca visual no arquivo. Ela não contém certificado, carimbo de tempo, validação de identidade ou valor jurídico automático de uma assinatura digital certificada.",
      },
    ],
    faq: [
      { question: "Posso assinar com o celular?", answer: "Sim. A área de desenho aceita toque e caneta em dispositivos compatíveis, além do mouse no computador." },
      { question: "Minha assinatura é enviada para algum lugar?", answer: "Não. O desenho, a imagem e o PDF ficam no navegador durante o processamento local." },
    ],
  },

  "html-para-pdf": {
    contentSections: [
      {
        title: "Cole HTML local para gerar o PDF",
        body: "Digite ou cole o código HTML, escolha orientação e margens e gere uma prévia visual antes de baixar. A ferramenta não recebe URL e não tenta abrir páginas da internet.",
      },
      {
        title: "Conteúdo seguro para renderizar",
        body: "Scripts, formulários, links, estilos externos e imagens remotas são removidos antes da renderização. Títulos, parágrafos, listas, tabelas e imagens locais em data URL podem compor o PDF.",
      },
    ],
    faq: [
      { question: "Posso converter uma URL?", answer: "Não. Para proteger a privacidade e evitar acesso indevido a endereços internos, esta ferramenta aceita somente HTML colado localmente." },
      { question: "O JavaScript do HTML é executado?", answer: "Não. Scripts são removidos antes da renderização do PDF." },
    ],
  },

  "desbloquear-pdf": {
    contentSections: [
      {
        title: "Desbloqueie somente arquivos autorizados",
        body: "Selecione o PDF, informe a senha que você recebeu do proprietário e baixe uma cópia sem a proteção compatível. A ferramenta não faz força bruta, tentativa em massa ou recuperação de senha.",
      },
      {
        title: "Compatibilidade de criptografia",
        body: "A remoção local aceita proteções AES-256 e RC4 compatíveis. PDFs com outros mecanismos, como certas variantes AES-128, permanecem protegidos e exibem uma mensagem clara de incompatibilidade.",
      },
    ],
    faq: [
      { question: "A ferramenta descobre a senha?", answer: "Não. Você precisa informar a senha autorizada para desbloquear o arquivo." },
      { question: "A senha fica salva?", answer: "Não. A senha é usada somente durante a operação local no navegador." },
    ],
  },

  "proteger-pdf": {
    contentSections: [
      {
        title: "Proteção AES-256 no navegador",
        body: "Informe uma senha de abertura e a ferramenta gera uma nova cópia do PDF com criptografia AES-256. O arquivo resultante solicita essa senha em leitores de PDF modernos.",
      },
      {
        title: "Permissões de cópia e impressão",
        body: "Você pode informar uma senha de proprietário diferente para configurar permissões de impressão e cópia. Essas permissões dependem de o leitor de PDF respeitar as regras do arquivo e não substituem controle de acesso a documentos sensíveis.",
      },
    ],
    faq: [
      { question: "O PDF fica inacessível sem senha?", answer: "Sim, quando a senha de abertura é definida, leitores compatíveis pedem essa senha para abrir o novo arquivo." },
      { question: "O site guarda a senha?", answer: "Não. A criptografia acontece localmente no navegador e nenhuma senha é enviada ou armazenada pelo Alilu Utilitários." },
    ],
  },

  // CONVERSOR BASE64 — textos em components/tools/base64/base64-content.ts
  ...base64ToolContent,
};
