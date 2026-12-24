// Perguntas frequentes da home. O JSON-LD (FAQPage) da home é gerado a partir
// desta lista (src/pages/Index.tsx) e sai no HTML pré-renderizado, então
// página e dados estruturados nunca divergem; os números vêm das constantes
// de cobrança.
import {
  CREDITS_PER_SLIDE, DEPTH_CREDITS, PLAN_MONTHLY_CREDITS, PLAN_PRICES, SINGLE_PURCHASE_CREDITS, SPEECHES_CREDITS,
  estimatedDecks,
} from "@/lib/cakto";

const fmt = (n: number) => n.toLocaleString("pt-BR");
const EDU = PLAN_MONTHLY_CREDITS.edu_mensal;
const PRO = PLAN_MONTHLY_CREDITS.mensal;

export interface Faq { q: string; a: string }

export const FAQ_GROUPS: { title: string; /** Nome curto, no seletor do celular. */ short: string; items: Faq[] }[] = [
  {
    title: "Como funciona",
    short: "Uso",
    items: [
      {
        q: "O que é o SlideAI?",
        a: "O SlideAI é uma plataforma brasileira que cria apresentações com inteligência artificial. Você descreve o tema em português, inglês ou espanhol e recebe, em cerca de um minuto, de 5 a 20 slides com roteiro, layout, imagens e gráficos, prontos para editar, apresentar por link ou exportar em PowerPoint e PDF.",
      },
      {
        q: "Como a IA gera as apresentações?",
        a: "Você descreve o tema e algumas preferências (número de slides, tipo, idioma, profundidade do texto). A IA estrutura a narrativa, escreve cada slide, escolhe imagens e cria gráficos quando o conteúdo tem dados. Revise sempre o resultado: textos gerados por IA podem conter imprecisões.",
      },
      {
        q: "Serve para TCC, seminário e trabalho escolar?",
        a: "Sim. Escolha o tipo Acadêmico ou Escolar e descreva o que o professor ou a banca pediu. Em grupo, as falas dividem o texto entre até 8 apresentadores. A IA ajuda a montar e organizar: confira dados e referências, use o seu próprio trabalho como base e siga as regras da sua instituição sobre uso de IA.",
      },
      {
        q: "Consigo apresentar em sala sem internet?",
        a: "Sim, baixando antes. O arquivo em PowerPoint (.pptx) ou PDF abre no computador da sala sem conexão. O link público e a apresentação pelo navegador precisam de internet.",
      },
      {
        q: "Posso editar as apresentações depois?",
        a: "Sim. O editor permite mudar textos, imagens, layout, elementos visuais, animações e a ordem dos slides, além de adicionar ou remover slides. Você também pode pedir ajustes em linguagem natural ao assistente de edição.",
      },
      {
        q: "Em quais formatos posso exportar?",
        a: "PowerPoint (.pptx), PDF, imagem PNG do slide exibido e link público para apresentar em qualquer dispositivo. Com as falas dos apresentadores ativadas, o roteiro também sai em PDF, Word (.docx) ou texto.",
      },
    ],
  },
  {
    title: "Planos e pagamento",
    short: "Pagamento",
    items: [
      {
        q: "Existe plano gratuito?",
        a: `Não. Criar a conta é grátis, e você configura a apresentação e vê o custo em créditos antes de pagar. Para gerar é preciso ter créditos: assine a partir de ${PLAN_PRICES.edu_mensal} ou compre ${SINGLE_PURCHASE_CREDITS} créditos avulsos por ${PLAN_PRICES.single}, sem assinatura.`,
      },
      {
        q: "Qual é a diferença entre EDU, PRO e Enterprise?",
        a: `Os recursos são os mesmos; muda o volume. O EDU dá ${fmt(EDU)} créditos por mês (cerca de ${estimatedDecks(EDU)} apresentações de 10 slides com falas) e atende estudantes e professores. O PRO dá ${fmt(PRO)} (cerca de ${estimatedDecks(PRO)}), para quem produz aulas e apresentações toda semana. O Enterprise é para escolas, instituições e equipes, com volume, preço e condições definidos em contrato.`,
      },
      {
        q: "Como funcionam os créditos?",
        a: `Cada apresentação custa ${CREDITS_PER_SLIDE} créditos por slide, mais a profundidade do texto (curto ${DEPTH_CREDITS.short}, equilibrado ${DEPTH_CREDITS.balanced}, longo ${DEPTH_CREDITS.long}) e ${SPEECHES_CREDITS} se você ativar as falas dos apresentadores. O custo aparece antes de gerar, e se a geração falhar por um problema nosso os créditos voltam automaticamente.`,
      },
      {
        q: "Como é feito o pagamento?",
        a: "No checkout da Cakto, que abre em uma nova aba. Os meios disponíveis, como cartão de crédito e Pix, aparecem na própria tela de pagamento. Os dados do cartão não passam pelo SlideAI.",
      },
      {
        q: "Posso cancelar a assinatura quando quiser?",
        a: "Sim, sem multa. Os planos EDU e PRO podem ser cancelados a qualquer momento: a renovação para e você mantém o acesso até o fim do período já pago. Depois disso, suas apresentações saem do ar e podem ser restauradas por 30 dias, reativando um plano ou comprando créditos.",
      },
      {
        q: "Por quanto tempo minhas apresentações ficam no ar?",
        a: "Com um plano ativo, todas ficam no ar enquanto o plano durar. Com créditos avulsos, cada apresentação fica no ar por 3 meses depois de gerada, e cada nova compra renova o prazo de todas. Se o plano terminar, for reembolsado ou a renovação não for paga, elas saem do ar (links e portfólio deixam de abrir) e podem ser restauradas por 30 dias; depois disso, são excluídas de vez.",
      },
      {
        q: "E se eu me arrepender da compra?",
        a: "Você tem 7 dias corridos, contados da compra, para desistir e receber o reembolso integral, como prevê o Código de Defesa do Consumidor. Basta falar com o suporte; os créditos daquela compra são cancelados.",
      },
      {
        q: "Posso trocar de plano?",
        a: "Sim. O upgrade vale assim que o pagamento é confirmado, com a cota completa do novo plano. Ao mudar para um plano menor, o atual segue até o fim do período já pago e o novo começa em seguida, sem perder dias. Cada plano é uma assinatura separada: cancele a renovação da anterior para não ser cobrado pelas duas.",
      },
      {
        q: "Como contratar para a minha escola ou empresa?",
        a: "Clique em Fale conosco, no plano Enterprise, e conte quantas pessoas vão usar e o que elas precisam. O atendimento corporativo recebe o pedido e responde com uma proposta de volume, preço e prazo.",
      },
    ],
  },
  {
    title: "Conteúdo e privacidade",
    short: "Privacidade",
    items: [
      {
        q: "De quem é o conteúdo das apresentações?",
        a: "O conteúdo que você envia continua seu, e você pode usar livremente o que gerar, inclusive comercialmente, respeitando os Termos de Uso e os direitos de terceiros. Suas apresentações são privadas até você decidir publicá-las.",
      },
      {
        q: "Meus dados estão protegidos?",
        a: "Sim. Tratamos os dados conforme a LGPD, não vendemos dados pessoais e não usamos suas apresentações para treinar modelos de IA. Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento. Veja a Política de Privacidade.",
      },
    ],
  },
];

/** Lista corrida, na ordem da página: é a fonte do JSON-LD. */
export const LANDING_FAQS: Faq[] = FAQ_GROUPS.flatMap((g) => g.items);
