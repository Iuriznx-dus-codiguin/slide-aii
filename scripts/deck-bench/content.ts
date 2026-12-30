// Conteúdo de teste (o que a IA do v1 devolve hoje). Números marcados como exemplo.
export type Len = "curto" | "longo";
type S = Record<string, unknown>;
export interface TypeDeck {
  type: string;
  title: string;
  domain: string;
  palette: { bg: string; text: string; accent: string; accent2: string };
  slides: (l: Len) => S[];
}
const X = "dados de exemplo";
const F = (l: Len, a: string, b: string) => (l === "curto" ? a : b);
const it = (l: Len, label: string, a: string, b: string, value?: number) => ({
  label,
  detail: F(l, a, b),
  ...(value !== undefined ? { value } : {}),
});

const BASE_DECKS: TypeDeck[] = [
  {
    type: "Escolar",
    title: "Fotossíntese",
    domain: "science",
    palette: { bg: "#0C1F14", text: "#F1FAF3", accent: "#4CAF50", accent2: "#F4C542" },
    slides: (l) => [
      {
        subtitle: F(
          l,
          "Como a planta faz o próprio alimento",
          "Como as plantas transformam luz, água e gás carbônico em alimento e devolvem oxigênio para o ar que respiramos",
        ),
        image_query: "leaf",
      },
      {
        slide_type: "content",
        headline: F(l, "O que é", "O que acontece quando a folha recebe luz"),
        subtitle: F(l, "Luz vira alimento", "Um processo químico silencioso que sustenta quase toda a vida do planeta"),
        body_text: F(
          l,
          "A planta usa luz, água e gás carbônico para produzir açúcar.",
          "A fotossíntese acontece principalmente nas folhas, dentro de estruturas chamadas cloroplastos. Ali, um pigmento verde chamado clorofila captura a energia da luz do Sol. Com essa energia, a planta junta a água que veio das raízes com o gás carbônico que entrou pelos estômatos e forma glicose, um açúcar que serve de alimento. O oxigênio sobra no processo e sai para o ar.",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "As etapas", "Do raio de sol ao açúcar em quatro etapas"),
        visual: {
          command: "PROCESS_FLOW",
          items: [
            it(l, "Luz", "A clorofila capta a luz", "A clorofila dos cloroplastos capta a energia da luz do Sol durante o dia", 1),
            it(l, "Água", "Sobe pelas raízes", "Sai do solo, entra pelas raízes e sobe pelos vasos até chegar às folhas"),
            it(l, "Gás carbônico", "Entra pelos estômatos", "Entra pelos estômatos, poros pequenos na parte de baixo da folha"),
            it(l, "Glicose", "Alimento da planta", "Vira energia, amido e celulose, usados para crescer e guardar reserva"),
          ],
        },
      },
      {
        slide_type: "image_text",
        headline: F(l, "Dentro da folha", "O que existe dentro de uma folha comum"),
        subtitle: F(l, "Uma fábrica verde", "Cada folha funciona como uma pequena fábrica movida a luz do Sol"),
        image_query: "leaf macro",
        bullets:
          l === "curto"
            ? ["Cloroplastos", "Estômatos", "Nervuras"]
            : [
                "Cloroplastos guardam a clorofila, que dá a cor verde e captura a luz",
                "Estômatos abrem e fecham para trocar gases com o ar",
                "Nervuras levam água para as células e distribuem o açúcar pronto",
                "A cutícula é uma camada de cera que evita a perda de água",
              ],
      },
      {
        slide_type: "content",
        headline: F(l, "Ciclo do carbono", "O carbono circula entre plantas, animais e ar"),
        visual: {
          command: "CYCLE",
          subject: "Carbono",
          items: [
            it(l, "Ar", "Gás carbônico livre", "O gás carbônico fica disponível na atmosfera"),
            it(l, "Planta", "Vira açúcar", "A fotossíntese transforma o gás em açúcar e tecido vegetal"),
            it(l, "Animal", "Come a planta", "Os animais se alimentam das plantas e usam esse carbono"),
            it(l, "Respiração", "Volta ao ar", "A respiração devolve gás carbônico e o ciclo recomeça"),
          ],
        },
      },
      {
        slide_type: "data_chart",
        headline: F(l, "Cores da luz", "A folha aproveita melhor o azul e o vermelho"),
        chart: {
          type: "bar",
          title: "Luz absorvida por cor",
          labels: F(l, "Azul|Verde|Vermelho", "Luz violeta e azul|Luz verde|Luz amarela|Luz laranja|Luz vermelha").split("|"),
          values: l === "curto" ? [90, 15, 80] : [90, 15, 35, 55, 80],
          unit: "%",
          source: X,
        },
        bullets:
          l === "curto"
            ? ["O verde é refletido"]
            : [
                "O verde é quase todo refletido, e por isso enxergamos a folha dessa cor",
                "Azul e vermelho são as cores que mais alimentam a fotossíntese",
                "Estufas usam lâmpadas roxas por causa dessa diferença",
              ],
      },
      {
        slide_type: "content",
        headline: F(l, "Ar que respiramos", "De onde vem o oxigênio do ar"),
        stat_value: "21%",
        stat_label: F(
          l,
          "do ar é oxigênio",
          "do ar seco da atmosfera é oxigênio, produzido ao longo de bilhões de anos por algas, bactérias e plantas",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "Não confunda", "Fotossíntese e respiração não são a mesma coisa"),
        visual: {
          command: "SIDE_BY_SIDE",
          items: [
            it(l, "Fotossíntese", "Produz açúcar com luz", "Precisa de luz, consome gás carbônico e água, produz glicose e libera oxigênio"),
            it(
              l,
              "Respiração",
              "Gasta açúcar o tempo todo",
              "Acontece dia e noite, consome glicose e oxigênio e libera energia, água e gás carbônico",
            ),
          ],
        },
      },
      {
        slide_type: "bullet_points",
        headline: F(l, "Revisão", "Perguntas para revisar com a turma"),
        bullets:
          l === "curto"
            ? ["Onde acontece?", "O que entra?", "O que sai?", "Por que é verde?"]
            : [
                "Em que parte da célula vegetal a fotossíntese acontece?",
                "Quais são as três coisas de que a planta precisa para começar o processo?",
                "O que a planta faz com a glicose que produz durante o dia?",
                "Por que uma planta no escuro por muito tempo acaba morrendo?",
                "Qual é a relação entre a fotossíntese e o ar que respiramos?",
              ],
      },
      {
        slide_type: "conclusion",
        headline: F(l, "Sem luz, sem vida", "Sem fotossíntese, quase não existiria vida na Terra"),
        body_text: F(
          l,
          "Quase todo alimento começa numa folha.",
          "Quase todo alimento do planeta começa numa folha iluminada. Quando comemos uma fruta, um pão ou um pedaço de carne, usamos energia que um dia foi luz do Sol, capturada por uma planta.",
        ),
        image_query: "forest light",
      },
    ],
  },
  {
    type: "Acadêmico",
    title: "Hábitos de Leitura no Ensino Superior",
    domain: "education",
    palette: { bg: "#F7F5EF", text: "#1D2B28", accent: "#0E6B5C", accent2: "#B4622D" },
    slides: (l) => [
      {
        subtitle: F(
          l,
          "Estudo exploratório com estudantes",
          "Um estudo exploratório sobre tempo, formato e motivação de leitura entre estudantes de graduação",
        ),
        image_query: "library",
      },
      {
        slide_type: "content",
        headline: F(l, "Problema", "Por que estudar o hábito de leitura"),
        subtitle: F(l, "Lê-se pouco além do obrigatório", "A leitura obrigatória cresce ao longo do curso, mas a leitura escolhida diminui"),
        body_text: F(
          l,
          "Investigamos o que leva o estudante a ler além do obrigatório.",
          "O estudo parte de uma pergunta simples: o que faz um estudante de graduação ler além do que a disciplina exige? A literatura aponta tempo disponível, formato do texto e vínculo com o tema como fatores centrais, mas poucos trabalhos comparam cursos diferentes na mesma instituição. Esta pesquisa busca descrever esses fatores e discutir seus limites.",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "Método", "Como a pesquisa foi conduzida, etapa por etapa"),
        visual: {
          command: "PROCESS_FLOW",
          items: [
            it(l, "Revisão", "Artigos da área", "Levantamento de artigos sobre leitura e desempenho no ensino superior"),
            it(l, "Questionário", "Perguntas fechadas", "Perguntas fechadas aplicadas a estudantes de quatro cursos de graduação"),
            it(l, "Entrevista", "Grupo reduzido", "Conversa semiestruturada com um grupo menor de participantes voluntários"),
            it(l, "Análise", "Comparação", "Comparação das respostas por curso, período e turno de estudo"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "Abordagens", "Duas abordagens que se complementam no estudo"),
        visual: {
          command: "SIDE_BY_SIDE",
          items: [
            it(l, "Quantitativa", "Mede frequência", "Mede frequência e duração da leitura e permite comparar grupos de estudantes"),
            it(l, "Qualitativa", "Explica motivos", "Explica motivos, barreiras e significados que os números sozinhos não mostram"),
          ],
        },
      },
      {
        slide_type: "data_chart",
        headline: F(l, "Horas por semana", "Tempo de leitura semanal por período do curso"),
        chart: {
          type: "bar",
          title: "Horas de leitura por semana",
          labels: F(l, "1º ano|2º ano|3º ano", "Primeiro ano|Segundo ano|Terceiro ano|Quarto ano").split("|"),
          values: l === "curto" ? [6, 5, 4] : [6, 5, 4, 3],
          unit: "h",
          source: X,
        },
        bullets:
          l === "curto"
            ? ["Cai com o curso"]
            : [
                "O tempo de leitura por escolha diminui a cada período do curso",
                "A leitura obrigatória segue estável e ocupa o tempo restante",
                "A diferença entre turnos não foi conclusiva nesta amostra",
              ],
      },
      {
        slide_type: "data_chart",
        headline: F(l, "Formato", "O formato digital cresce entre os participantes"),
        chart: {
          type: "line",
          title: "Leitura em formato digital",
          labels: ["2019", "2020", "2021", "2022", "2023"],
          values: [38, 52, 61, 63, 66],
          unit: "%",
          source: X,
        },
        bullets:
          l === "curto"
            ? ["Digital cresce"]
            : [
                "O avanço mais forte ocorreu durante o ensino remoto",
                "Quem lê em tela relata sessões mais curtas e mais frequentes",
                "O livro impresso segue preferido para textos longos",
              ],
      },
      {
        slide_type: "quote",
        headline: F(l, "Referência", "A referência que orienta a leitura dos dados"),
        quote_text: "A leitura do mundo precede a leitura da palavra.",
        quote_author: "Paulo Freire, A importância do ato de ler, 1981",
      },
      {
        slide_type: "content",
        headline: F(l, "Fatores", "Fatores que influenciam o hábito de leitura"),
        visual: {
          command: "CONCEPTUAL_MODEL",
          subject: F(l, "Leitura", "Hábito de leitura"),
          items: [
            it(l, "Tempo", "Rotina e trabalho", "Rotina de trabalho e deslocamento reduz as horas livres"),
            it(l, "Acesso", "Acervo e preço", "Acervo da biblioteca, preço e disponibilidade digital"),
            it(l, "Interesse", "Vínculo com o tema", "Vínculo pessoal com o assunto e autonomia de escolha"),
            it(l, "Mediação", "Professor e grupo", "Indicação de professores e troca entre colegas"),
          ],
        },
      },
      {
        slide_type: "bullet_points",
        headline: F(l, "Limites", "Limites do estudo e cuidados na interpretação"),
        bullets:
          l === "curto"
            ? ["Amostra pequena", "Uma instituição", "Autodeclaração", "Sem causalidade"]
            : [
                "A amostra é pequena e não representa todos os cursos da instituição",
                "Os dados vêm de autodeclaração, sujeita a erro de memória",
                "A pesquisa é transversal e não acompanha os mesmos estudantes ao longo do tempo",
                "Correlação entre leitura e desempenho não prova relação de causa",
                "Os resultados devem ser lidos como ponto de partida para novos estudos",
              ],
      },
      {
        slide_type: "conclusion",
        headline: F(l, "Conclusão", "O que a pesquisa permite concluir até aqui"),
        body_text: F(
          l,
          "Tempo e vínculo pesam mais que o formato.",
          "Tempo disponível e vínculo com o tema aparecem com mais força do que o formato do texto. A mediação de professores e colegas também conta. Um acompanhamento por quatro semestres é o próximo passo para entender o que muda ao longo do curso.",
        ),
      },
    ],
  },
  {
    type: "Científico",
    title: "Efeito da Luz no Crescimento do Feijão",
    domain: "science",
    palette: { bg: "#0B1220", text: "#EAF2FF", accent: "#38BDF8", accent2: "#A3E635" },
    slides: (l) => [
      {
        subtitle: F(l, "Experimento de 15 dias", "Experimento controlado de quinze dias com três regimes de iluminação artificial"),
        image_query: "lab",
      },
      {
        slide_type: "content",
        headline: F(l, "Hipótese", "A hipótese que orienta o experimento"),
        subtitle: F(l, "Mais luz, mais altura", "Mais horas de luz por dia resultam em brotos mais altos ao fim do período"),
        body_text: F(
          l,
          "Esperamos brotos mais altos com 12 h de luz por dia.",
          "Partimos da hipótese de que brotos expostos a doze horas de luz por dia crescem mais do que os expostos a seis horas. A temperatura, o volume de água e o tipo de solo foram mantidos iguais entre os grupos, de modo que a duração da luz fosse a única variável manipulada. O grupo sem luz direta serviu como controle da comparação.",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "Protocolo", "Protocolo aplicado aos três grupos do experimento"),
        visual: {
          command: "STEP_BY_STEP",
          items: [
            it(l, "Semear", "10 sementes por grupo", "Dez sementes por grupo, na mesma profundidade e com o mesmo solo"),
            it(l, "Separar", "Três regimes de luz", "Grupos com zero, seis e doze horas de luz artificial por dia"),
            it(l, "Regar", "50 mL por dia", "Cinquenta mililitros de água por dia, sempre no mesmo horário"),
            it(l, "Medir", "A cada 3 dias", "Altura medida em centímetros a cada três dias, da base ao ápice"),
          ],
        },
      },
      {
        slide_type: "image_text",
        headline: F(l, "Montagem", "Montagem dos vasos e da iluminação"),
        subtitle: F(l, "Vasos iguais", "Vasos idênticos, com distância fixa entre a lâmpada e a planta"),
        image_query: "seedling",
        bullets:
          l === "curto"
            ? ["Mesma lâmpada", "Mesma distância", "Mesma água"]
            : [
                "A mesma lâmpada foi usada em todos os grupos, com temporizador",
                "A distância entre a lâmpada e a planta ficou fixa em trinta centímetros",
                "A posição dos vasos foi trocada a cada medição para evitar viés",
              ],
      },
      {
        slide_type: "data_chart",
        headline: F(l, "Altura média", "Altura média dos brotos ao longo de quinze dias"),
        chart: {
          type: "line",
          title: "Altura média (grupo de 12 h)",
          labels: ["Dia 3", "Dia 6", "Dia 9", "Dia 12", "Dia 15"],
          values: [2, 5, 9, 14, 18],
          unit: "cm",
          source: X,
        },
        bullets:
          l === "curto"
            ? ["Crescimento contínuo"]
            : [
                "O crescimento acelera entre o sexto e o décimo segundo dia",
                "A curva começa a perder ritmo a partir do décimo segundo dia",
                "A variação entre plantas do mesmo grupo foi pequena",
              ],
      },
      {
        slide_type: "data_chart",
        headline: F(l, "Por regime", "Comparação da altura final entre os regimes"),
        chart: { type: "bar", title: "Altura no 15º dia", labels: ["Sem luz", "6 h", "12 h"], values: [7, 13, 18], unit: "cm", source: X },
        bullets:
          l === "curto"
            ? ["12 h cresceu mais"]
            : [
                "O grupo de doze horas superou os demais na última medição",
                "Sem luz, os brotos ficaram mais finos e pálidos",
                "A diferença entre seis e doze horas é menor do que entre zero e seis",
              ],
      },
      {
        slide_type: "content",
        headline: F(l, "Diferença", "Diferença entre os grupos extremos"),
        stat_value: "11 cm",
        stat_label: F(
          l,
          "a mais com 12 h de luz (exemplo)",
          "a mais de altura média no grupo com doze horas de luz em relação ao grupo sem luz direta (dados de exemplo)",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "Broto", "O que mudou no broto entre o início e o fim"),
        visual: {
          command: "BEFORE_AFTER",
          items: [
            it(l, "Dia 3", "2 cm, sem folhas", "Dois centímetros de altura, sem folhas abertas e com caule claro"),
            it(l, "Dia 15", "18 cm, quatro folhas", "Dezoito centímetros, quatro folhas abertas e caule firme e verde"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "Força da evidência", "Quanto este tipo de estudo permite afirmar"),
        visual: {
          command: "PYRAMID",
          items: [
            it(l, "Revisões", "Reúnem estudos", "Reúnem e comparam muitos estudos sobre a mesma pergunta"),
            it(l, "Experimentos", "Este trabalho", "Controlam variáveis e comparam grupos, como neste trabalho"),
            it(l, "Observações", "Descrevem casos", "Descrevem casos sem controlar as variáveis envolvidas"),
          ],
        },
      },
      {
        slide_type: "conclusion",
        headline: F(l, "Conclusão", "O resultado apoia a hipótese, com limites claros"),
        body_text: F(
          l,
          "Mais luz, brotos mais altos. Falta repetir.",
          "O resultado apoia a hipótese: brotos com doze horas de luz ficaram mais altos. O teste usou um único tipo de solo e uma amostra pequena, por isso precisa ser repetido com mais plantas e outras espécies antes de qualquer generalização.",
        ),
      },
    ],
  },
  {
    type: "Corporativo",
    title: "Resultados do 3º Trimestre",
    domain: "business",
    palette: { bg: "#FFFFFF", text: "#14213D", accent: "#1E5BD7", accent2: "#F59E0B" },
    slides: (l) => [
      {
        subtitle: F(
          l,
          "Receita, clientes e próximos passos",
          "Receita, retenção de clientes, eficiência da operação e prioridades para o próximo trimestre",
        ),
        image_query: "office",
      },
      {
        slide_type: "content",
        headline: F(l, "Receita", "Receita do trimestre acima do planejado"),
        stat_value: "R$ 4,2 mi",
        stat_label: F(
          l,
          "no trimestre (exemplo)",
          "de receita líquida no trimestre, com crescimento em todas as regiões atendidas pela empresa (dados de exemplo)",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "Retenção", "Clientes que renovaram o contrato"),
        stat_value: "92%",
        stat_label: F(
          l,
          "de renovação (exemplo)",
          "dos contratos com vencimento no período foram renovados, o maior índice dos últimos dois anos (dados de exemplo)",
        ),
      },
      {
        slide_type: "data_chart",
        headline: F(l, "Mês a mês", "Receita avançou em cinco dos seis meses"),
        chart: {
          type: "area",
          title: "Receita por mês",
          labels: ["Abr", "Mai", "Jun", "Jul", "Ago", "Set"],
          values: [410, 432, 428, 465, 498, 540],
          unit: "mil",
          source: X,
        },
        bullets:
          l === "curto"
            ? ["Setembro foi recorde"]
            : [
                "Setembro foi o melhor mês do ano até agora",
                "Junho teve queda pequena por causa de contratos adiados",
                "Renovações responderam pela maior parte do avanço",
              ],
      },
      {
        slide_type: "content",
        headline: F(l, "Roadmap", "Roadmap das entregas até o fim do próximo ano"),
        visual: {
          command: "TIMELINE",
          items: [
            it(l, "T4", "Novo portal", "Portal do cliente com segunda via, chamados e relatórios"),
            it(l, "T1", "Integração fiscal", "Integração fiscal automática para todas as filiais"),
            it(l, "T2", "Expansão Sul", "Abertura da operação na região Sul com equipe própria"),
            it(l, "T3", "Autosserviço", "Contratação e troca de plano sem contato com vendedor"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "Caminhos", "Dois caminhos para o próximo trimestre"),
        visual: {
          command: "SIDE_BY_SIDE",
          items: [
            it(l, "Manter o ritmo", "Sem contratar", "Mantém a equipe atual, prioriza renovação e protege a margem da operação"),
            it(l, "Acelerar", "Seis contratações", "Contrata seis pessoas, abre duas praças e aceita margem menor por dois trimestres"),
          ],
        },
      },
      {
        slide_type: "image_text",
        headline: F(l, "Equipe", "A equipe que sustentou o resultado"),
        subtitle: F(l, "Operação e atendimento", "Operação, atendimento e produto trabalharam com a mesma meta"),
        image_query: "team",
        bullets:
          l === "curto"
            ? ["Operação", "Atendimento", "Produto"]
            : [
                "Operação reduziu o prazo médio de entrega em dois dias",
                "Atendimento passou a responder no mesmo dia em todos os canais",
                "Produto entregou as três melhorias mais pedidas pelos clientes",
              ],
      },
      {
        slide_type: "content",
        headline: F(l, "Funil comercial", "Do primeiro contato ao contrato assinado"),
        visual: {
          command: "FUNNEL",
          items: [
            it(l, "Contatos", "Campanhas e indicações", "Campanhas, eventos e indicações de clientes atuais", 1200),
            it(l, "Reuniões", "Diagnóstico", "Reunião de diagnóstico com a área que decide", 340),
            it(l, "Propostas", "Escopo e preço", "Proposta com escopo, prazo e condição comercial", 120),
            it(l, "Contratos", "Assinados", "Contratos assinados dentro do trimestre", 46),
          ],
        },
      },
      {
        slide_type: "bullet_points",
        headline: F(l, "Riscos", "Riscos acompanhados pela diretoria"),
        bullets:
          l === "curto"
            ? ["Câmbio", "Prazo", "Turnover", "Fornecedor"]
            : [
                "Câmbio pressiona o custo dos equipamentos importados no próximo semestre",
                "Prazo do novo portal depende de um fornecedor externo de tecnologia",
                "Rotatividade na equipe técnica ficou acima do limite que consideramos saudável",
                "Dois clientes concentram uma parte relevante da receita recorrente",
                "Mudança na regra fiscal exige revisão dos contratos em vigor",
              ],
      },
      {
        slide_type: "conclusion",
        headline: F(l, "Próximos passos", "Decisões que precisamos tomar nesta reunião"),
        body_text: F(
          l,
          "Aprovar o orçamento e definir o ritmo de contratação.",
          "Precisamos aprovar o orçamento do quarto trimestre, escolher entre manter o ritmo ou acelerar as contratações e definir quem responde pela entrega do novo portal. A proposta da diretoria é manter a margem até dezembro e rever a decisão com os números de janeiro.",
        ),
      },
    ],
  },
  {
    type: "Marketing",
    title: "Lançamento da Linha Verão",
    domain: "marketing",
    palette: { bg: "#2B0A3D", text: "#FFF2FB", accent: "#FF5DA2", accent2: "#FFD166" },
    slides: (l) => [
      {
        subtitle: F(
          l,
          "Plano de campanha em seis semanas",
          "Plano de campanha em seis semanas para apresentar a nova coleção a quem já compra e a quem ainda não conhece",
        ),
        image_query: "beach",
      },
      { slide_type: "image_text", headline: F(l, "O verão chegou", "O verão chegou antes para quem já é cliente"), image_query: "summer", video: true },
      {
        slide_type: "content",
        headline: F(l, "Jornada", "Da descoberta à recompra em quatro momentos"),
        visual: {
          command: "FUNNEL",
          items: [
            it(l, "Descobre", "Vídeo curto", "Vídeos curtos mostram a coleção em uso no dia a dia"),
            it(l, "Considera", "Prova social", "Clientes reais contam por que escolheram cada peça"),
            it(l, "Compra", "Oferta de estreia", "Oferta de estreia com frete grátis nos primeiros dias"),
            it(l, "Volta", "Clube", "Clube com acesso antecipado à próxima coleção"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "A mensagem", "Uma mensagem única em todos os canais"),
        body_text: F(
          l,
          "Leve, colorido e feito para durar.",
          "A campanha repete a mesma ideia em todos os pontos de contato: peças leves, coloridas e feitas para durar mais de um verão. A frase muda de tamanho conforme o canal, mas a promessa é sempre a mesma, para que a pessoa reconheça a marca antes mesmo de ler o nome.",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "Conteúdo", "O ciclo semanal de conteúdo da campanha"),
        visual: {
          command: "CYCLE",
          subject: "Campanha",
          items: [
            it(l, "Criar", "Roteiro e gravação", "Roteiro, gravação e edição concentrados em um dia"),
            it(l, "Publicar", "Três canais", "Publicação adaptada para três canais diferentes"),
            it(l, "Ouvir", "Comentários", "Leitura de comentários e dúvidas mais frequentes"),
            it(l, "Ajustar", "Próxima semana", "Ajuste de tema, formato e horário da próxima semana"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "Meta", "A meta que guia toda a campanha"),
        stat_value: "3x",
        stat_label: F(
          l,
          "mais recompra (meta)",
          "mais recompra entre clientes ativos até o fim da campanha, em comparação com o verão anterior (meta)",
        ),
        body_text: F(
          l,
          "Foco em quem já compra.",
          "O foco está em quem já comprou uma vez: custa menos trazer de volta do que conquistar um cliente novo.",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "Calendário", "Calendário das seis semanas de lançamento"),
        visual: {
          command: "TIMELINE",
          items: [
            it(l, "Semana 1", "Lista de espera", "Página de espera com cadastro e prévia da coleção"),
            it(l, "Semana 3", "Bastidores", "Bastidores da criação e entrevistas com a equipe"),
            it(l, "Semana 4", "Lançamento", "Abertura das vendas com oferta de estreia"),
            it(l, "Semana 6", "Balanço", "Leitura de resultados e convite para o clube"),
          ],
        },
      },
      {
        slide_type: "data_chart",
        headline: F(l, "Verba", "Como a verba se divide entre os canais"),
        chart: {
          type: "donut",
          title: "Divisão da verba",
          labels: ["Vídeo curto", "Criadores", "Busca", "E-mail"],
          values: [40, 30, 20, 10],
          unit: "%",
          source: X,
        },
        bullets:
          l === "curto"
            ? ["Vídeo lidera"]
            : [
                "Vídeo curto recebe a maior fatia por gerar descoberta",
                "Criadores entram com contratos menores e mais numerosos",
                "E-mail custa pouco e responde pela recompra",
              ],
      },
      {
        slide_type: "bullet_points",
        headline: F(l, "Regras da marca", "Regras para falar com a voz da marca"),
        bullets:
          l === "curto"
            ? ["Frase curta", "Cor forte", "Gente real", "Sem pressão"]
            : [
                "Frases curtas, na segunda pessoa, sem palavras difíceis",
                "Cores fortes ocupam ao menos metade de cada peça",
                "Pessoas reais aparecem usando o produto em situações comuns",
                "Nenhuma peça usa urgência falsa ou contagem regressiva inventada",
              ],
      },
      {
        slide_type: "conclusion",
        headline: F(l, "Vamos juntos", "Vamos colocar a campanha na rua"),
        body_text: F(
          l,
          "Aprovação até sexta.",
          "Com a aprovação até sexta-feira, a lista de espera entra no ar na segunda. Cada área já tem responsável e prazo definidos.",
        ),
        image_query: "sunset",
      },
    ],
  },
  {
    type: "Criativo",
    title: "Cidades Que Desenhei",
    domain: "general",
    palette: { bg: "#F4EDE4", text: "#211A1D", accent: "#C8401F", accent2: "#2E6F95" },
    slides: (l) => [
      {
        subtitle: F(l, "Cadernos, ruas e gente", "Um passeio pelos cadernos de desenho que preenchi em ruas, praças e estações"),
        image_query: "city",
      },
      { slide_type: "image_text", headline: F(l, "Tudo começa na rua", "Todo desenho começa parado numa esquina"), image_query: "street", video: true },
      {
        slide_type: "section_divider",
        headline: F(l, "Parte 1: olhar", "Parte 1: aprender a olhar antes de desenhar"),
        body_text: F(
          l,
          "Antes do traço, o silêncio.",
          "Antes do primeiro traço existe um tempo de silêncio, em que a mão espera o olho entender a cena.",
        ),
      },
      {
        slide_type: "image_text",
        headline: F(l, "Caderno de Ouro Preto", "O caderno que nasceu nas ladeiras de Ouro Preto"),
        subtitle: F(l, "Nanquim e aquarela", "Nanquim, aquarela e muita pausa para recuperar o fôlego"),
        image_query: "town",
        body_text: F(
          l,
          "Trinta páginas em quatro dias.",
          "Foram trinta páginas em quatro dias, quase todas feitas em pé. As ladeiras mudaram meu jeito de compor: a linha do horizonte sobe, desce e às vezes desaparece atrás de um telhado.",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "Meu processo", "Do rabisco à prancha final em quatro passos"),
        visual: {
          command: "STEP_BY_STEP",
          items: [
            it(l, "Observar", "Dez minutos", "Dez minutos olhando sem desenhar nada no papel"),
            it(l, "Rabiscar", "Cinco versões", "Cinco versões rápidas para achar o enquadramento"),
            it(l, "Escolher", "Uma ideia", "Uma única ideia por página, sem tentar contar tudo"),
            it(l, "Pintar", "Três cores", "Três cores no máximo, escolhidas no próprio lugar"),
          ],
        },
      },
      {
        slide_type: "quote",
        headline: F(l, "Lema", "Uma frase que levo no bolso"),
        quote_text: "Menos é mais.",
        quote_author: "Ludwig Mies van der Rohe",
      },
      {
        slide_type: "image_text",
        headline: F(l, "Estação da Luz", "Uma manhã inteira desenhando a Estação da Luz"),
        image_query: "station",
        bullets:
          l === "curto"
            ? ["Ferro", "Luz", "Pressa"]
            : [
                "A estrutura de ferro vira uma grade que organiza o desenho",
                "A luz entra em faixas e muda de lugar a cada vinte minutos",
                "As pessoas passam rápido e viram manchas de cor",
              ],
      },
      {
        slide_type: "content",
        headline: F(l, "Dois jeitos", "Desenhar de memória ou desenhar no lugar"),
        visual: {
          command: "SIDE_BY_SIDE",
          items: [
            it(l, "De memória", "Solta e imprecisa", "Mais solta e imprecisa, guarda a sensação e esquece os detalhes"),
            it(l, "No lugar", "Presa ao que se vê", "Mais lenta e atenta, registra luz, som e acaso daquele dia"),
          ],
        },
      },
      {
        slide_type: "bullet_points",
        headline: F(l, "Para começar", "O que levar na mochila para desenhar na rua"),
        bullets:
          l === "curto"
            ? ["Caderno pequeno", "Uma caneta", "Pano", "Tempo"]
            : [
                "Um caderno pequeno, que caiba na mão e não chame atenção",
                "Uma caneta só, para não perder tempo escolhendo material",
                "Um pano velho para limpar o pincel e a mesa do café",
                "Tempo sobrando, porque a pressa aparece no traço",
              ],
      },
      {
        slide_type: "conclusion",
        headline: F(l, "Desenhe a sua", "Agora é a sua vez de desenhar a cidade"),
        body_text: F(l, "Escolha uma esquina e fique.", "Escolha uma esquina perto de casa, fique vinte minutos e desenhe sem apagar nada."),
        image_query: "sketch",
      },
    ],
  },
  {
    type: "Pitch de negócios",
    title: "Rota Verde: Entregas de Bicicleta",
    domain: "business",
    palette: { bg: "#0B0F1A", text: "#F5F7FF", accent: "#6C5CE7", accent2: "#00D1B2" },
    slides: (l) => [
      {
        subtitle: F(
          l,
          "Entrega urbana rápida e sem emissão",
          "Entrega urbana no mesmo dia, feita de bicicleta, para lojas que hoje dependem de motoboy ou de carro",
        ),
        image_query: "bike",
      },
      {
        slide_type: "content",
        headline: F(l, "O problema", "Lojas de bairro perdem vendas pela entrega"),
        body_text: F(
          l,
          "A entrega custa caro e atrasa.",
          "Lojas de bairro perdem vendas porque a entrega custa caro, atrasa no trânsito e não oferece acompanhamento. O dono da loja acaba organizando tudo por mensagem, sem saber quando o pedido chega, e o cliente final desiste na segunda compra.",
        ),
      },
      {
        slide_type: "content",
        headline: F(l, "O que muda", "Como fica o dia da loja com a Rota Verde"),
        visual: {
          command: "BEFORE_AFTER",
          items: [
            it(l, "Hoje", "Mensagens e atraso", "Pedidos por mensagem, preço combinado na hora e atraso sem aviso"),
            it(l, "Com a Rota Verde", "Coleta em 20 min", "Coleta em vinte minutos, preço fixo por bairro e aviso para o cliente"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "A solução", "Uma rede de ciclistas ligada às lojas do bairro"),
        visual: {
          command: "CONCEPTUAL_MODEL",
          subject: "Rota Verde",
          items: [
            it(l, "Loja", "Pede em 1 toque", "Pede a coleta em um toque e acompanha pelo painel"),
            it(l, "Ciclista", "Renda por rota", "Recebe rotas curtas e pagamento semanal garantido"),
            it(l, "Cliente", "Acompanha", "Acompanha a entrega e avalia sem instalar aplicativo"),
            it(l, "Bairro", "Menos trânsito", "Menos carros parados e nenhuma emissão na entrega"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "Tração", "Tração dos três primeiros meses de operação"),
        stat_value: "1.840",
        stat_label: F(
          l,
          "entregas em 3 meses (exemplo)",
          "entregas concluídas em três meses, com quarenta e duas lojas ativas em dois bairros (dados de exemplo)",
        ),
      },
      {
        slide_type: "data_chart",
        headline: F(l, "Crescimento", "Entregas por mês desde o início do piloto"),
        chart: { type: "bar", title: "Entregas por mês", labels: ["Mês 1", "Mês 2", "Mês 3"], values: [380, 610, 850], unit: "", source: X },
        bullets:
          l === "curto"
            ? ["Mais que dobrou"]
            : [
                "O volume mais que dobrou entre o primeiro e o terceiro mês",
                "A maioria das lojas usa o serviço mais de três vezes por semana",
                "O cancelamento caiu depois do aviso automático ao cliente",
              ],
      },
      {
        slide_type: "content",
        headline: F(l, "Mercado", "Tamanho do mercado que podemos atender"),
        visual: {
          command: "PYRAMID",
          items: [
            it(l, "Alcançável", "2 bairros", "Lojas dos dois bairros em que já operamos hoje"),
            it(l, "Atendível", "Capital", "Lojas da capital com pedido médio compatível"),
            it(l, "Total", "Grandes cidades", "Lojas de bairro nas grandes cidades do país"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "Próximos passos", "O que faremos com o investimento, por trimestre"),
        visual: {
          command: "TIMELINE",
          items: [
            it(l, "T1", "Mais 3 bairros", "Abertura em três bairros vizinhos com a mesma equipe"),
            it(l, "T2", "Painel da loja", "Painel com histórico, relatórios e cobrança automática"),
            it(l, "T3", "200 lojas", "Duzentas lojas ativas e contratos com duas redes locais"),
            it(l, "T4", "Segunda cidade", "Início da operação na segunda cidade do estado"),
          ],
        },
      },
      {
        slide_type: "content",
        headline: F(l, "Time", "Quem constrói a Rota Verde"),
        bullets:
          l === "curto"
            ? ["Operação", "Tecnologia", "Comercial"]
            : [
                "Operação: dez anos em logística urbana e gestão de frota",
                "Tecnologia: aplicativos de rota e pagamento em produção",
                "Comercial: rede de contato com associações de lojistas",
              ],
      },
      {
        slide_type: "conclusion",
        headline: F(l, "O pedido", "Buscamos investimento para três novos bairros"),
        stat_value: "R$ 600 mil",
        stat_label: F(
          l,
          "para 12 meses (exemplo)",
          "para doze meses de operação: metade em ciclistas e bases, um terço em tecnologia e o restante em vendas (exemplo)",
        ),
      },
    ],
  },
];

/** Slides com os campos novos (cartões, indicadores, galeria, recado, partes), por tipo: [posição, slide]. */
const MORE: Record<string, (l: Len) => [number, S][]> = {
  Escolar: (l) => [
    [4, {
      slide_type: "content",
      headline: F(l, "Camadas da folha", "A folha é feita de camadas, uma sobre a outra"),
      visual: {
        command: "LAYERED_VIEW",
        items: [
          it(l, "Cutícula", "Capa de cera", "Película de cera que protege a folha e evita que a água evapore"),
          it(l, "Epiderme", "Pele da folha", "Camada fina e transparente que deixa a luz passar"),
          it(l, "Mesofilo", "Onde há cloroplastos", "Miolo verde, cheio de cloroplastos, onde a fotossíntese acontece"),
          it(l, "Estômatos", "Poros de entrada do ar", "Poros na parte de baixo, por onde os gases entram e saem"),
        ],
      },
      aside: F(l, "Folha não é uma coisa só.", "A cor verde vem do mesofilo, e não da pele da folha, que é transparente."),
    }],
    [8, {
      slide_type: "content",
      headline: F(l, "Palavras novas", "Três palavras novas para guardar"),
      cards: [
        { label: "Clorofila", detail: F(l, "O verde que captura luz", "Pigmento verde que captura a luz, como um painel solar em miniatura"), icon: "Leaf" },
        { label: "Estômato", detail: F(l, "A porta de entrada do ar", "Poro que abre e fecha, como uma janelinha na parte de baixo da folha"), icon: "Wind" },
        { label: "Glicose", detail: F(l, "O açúcar da planta", "Açúcar que a planta fabrica e usa como combustível, como o pão no café da manhã"), icon: "Sprout" },
      ],
    }],
  ],
  Acadêmico: (l) => [
    [2, { slide_type: "content", headline: F(l, "O que faz um estudante ler além do que a prova exige?", "O que faz um estudante de graduação ler além do que a disciplina exige?") }],
    [6, {
      slide_type: "content",
      headline: F(l, "Impresso e digital", "O livro impresso e o digital comparados pelos participantes"),
      visual: {
        command: "FEATURE_COMPARISON",
        items: [
          ["Concentração", "Maior, sem avisos", "Cai com notificações"], ["Custo", "Mais caro", "Muitas opções gratuitas"], ["Acesso", "Depende da biblioteca", "Imediato, no celular"],
        ].flatMap(([label, a, b]) => [{ label, group: "Impresso", detail: F(l, a, `${a}, segundo as entrevistas`) }, { label, group: "Digital", detail: F(l, b, `${b}, segundo as entrevistas`) }]),
      },
      aside: F(l, "Amostra pequena.", "A comparação vem das entrevistas, com grupo reduzido, e não permite generalizar para todos os cursos."),
    }],
  ],
  Científico: (l) => [
    [3, {
      slide_type: "content",
      headline: F(l, "Amostra", "O experimento em números"),
      metrics: [{ value: "24", label: F(l, "vasos", "vasos idênticos, com a mesma terra") }, { value: "3", label: F(l, "regimes de luz", "regimes de luz, com oito vasos em cada um") }, { value: "21 dias", label: F(l, "de observação", "de observação, com medida a cada dois dias") }],
      source: X,
    }],
    [7, {
      slide_type: "content",
      headline: F(l, "Massa seca", "Quanto cada grupo acumulou de massa seca"),
      visual: { command: "SCALE_COMPARISON", items: [["Luz plena", 4.2], ["Meia sombra", 2.6], ["Escuro", 0.9]].map(([label, value], i) => ({ label, value, unit: "g", detail: F(l, "por planta", ["média de oito plantas expostas ao sol da manhã", "média de oito plantas sob tela de sombreamento", "média de oito plantas dentro do armário"][i]) })) },
      source: X,
      aside: F(l, "Pesagem após secagem.", "As plantas foram pesadas depois de 48 horas de secagem, para descontar a água."),
    }],
  ],
  Corporativo: (l) => [
    [3, {
      slide_type: "content",
      headline: F(l, "O trimestre em números", "Quatro indicadores resumem o trimestre da empresa"),
      metrics: [
        { value: "R$ 4,8 mi", label: F(l, "receita", "receita líquida do trimestre") }, { value: "+12%", label: F(l, "sobre o 2º tri", "de crescimento sobre o trimestre anterior") },
        { value: "91%", label: F(l, "retenção", "dos contratos renovados no período") }, { value: "38", label: F(l, "clientes novos", "clientes novos, em sete estados") },
      ],
      source: X,
    }],
    [8, {
      slide_type: "content",
      headline: F(l, "Quem faz o quê", "Quem conduz cada etapa da virada do trimestre"),
      visual: {
        command: "WORKFLOW",
        items: [["Fechar metas", "Diretoria"], ["Priorizar projetos", "Produto"], ["Alocar equipe", "Pessoas"], ["Entregar piloto", "Produto"], ["Medir resultado", "Diretoria"]]
          .map(([label, group], i) => ({ label, group, detail: F(l, ["até dia 10", "até dia 15", "até dia 20", "no 2º mês", "no fim do tri"][i], ["Metas por área fechadas até o dia 10", "Lista única de projetos, por impacto e esforço", "Pessoas e orçamento definidos por projeto", "Primeira versão em uso com três clientes", "Comparação com a meta e decisão de escala"][i]) })),
      },
    }],
  ],
  Marketing: (l) => [
    [2, { slide_type: "content", headline: F(l, "Leve como o verão pede", "Roupa leve para quem vive o verão na rua"), subtitle: F(l, "", "Uma promessa só, em todos os canais") }],
    [5, {
      slide_type: "image_text",
      headline: F(l, "Três looks", "Três looks que contam a coleção"),
      gallery: [{ image_query: "beach", caption: F(l, "Praia", "Praia: linho e cores claras") }, { image_query: "city", caption: F(l, "Cidade", "Cidade: camisa solta e tênis") }, { image_query: "night", caption: F(l, "Noite", "Noite: vestido leve e sandália") }],
    }],
  ],
  Criativo: (l) => [
    [5, {
      slide_type: "image_text",
      headline: F(l, "Três cidades", "Três cidades que voltaram comigo no caderno"),
      gallery: [{ image_query: "old town", caption: "Ouro Preto" }, { image_query: "skyline", caption: "São Paulo" }, { image_query: "harbor", caption: "Paraty" }],
    }],
    [8, { slide_type: "section_divider", headline: F(l, "Parte 2: mão", "Parte 2: da rua para a mesa de desenho"), body_text: F(l, "Do esboço à cor.", "Como o esboço de cinco minutos vira uma imagem terminada em casa.") }],
  ],
  "Pitch de negócios": (l) => [
    [1, { slide_type: "content", headline: F(l, "Entrega de bicicleta, no mesmo dia, sem emissão", "Entregamos compras do bairro de bicicleta, no mesmo dia e sem emissão") }],
    [6, {
      slide_type: "content",
      headline: F(l, "O piloto", "O que o piloto mostrou em três meses"),
      metrics: [{ value: "1.240", label: F(l, "entregas", "entregas feitas no piloto") }, { value: "38 min", label: F(l, "tempo médio", "da loja até a porta do cliente") }, { value: "4,8", label: F(l, "nota média", "nota média dada pelos clientes") }],
      source: X,
    }],
    [8, {
      slide_type: "content",
      headline: F(l, "Por que nós", "O que muda diante de quem entrega de moto"),
      visual: {
        command: "FEATURE_COMPARISON",
        items: [["Custo por entrega", "Menor", "Combustível e manutenção"], ["Emissão", "Zero", "Alta no trânsito"], ["Raio", "Até 5 km", "Cidade toda"]]
          .flatMap(([label, a, b]) => [{ label, group: "Moto", detail: b }, { label, group: "Rota Verde", detail: a }]),
      },
    }],
  ],
};

export const TYPE_DECKS: TypeDeck[] = BASE_DECKS.map((d) => ({
  ...d,
  slides: (l) => {
    const out = d.slides(l);
    // De trás para a frente: a posição se refere ao deck original.
    for (const [at, slide] of [...(MORE[d.type]?.(l) ?? [])].reverse()) out.splice(at, 0, slide);
    return out;
  },
}));
