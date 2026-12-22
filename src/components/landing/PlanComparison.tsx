import { Check } from "lucide-react";
import { Reveal } from "@/components/landing/Reveal";
import { cn } from "@/lib/utils";
import { PLAN_MONTHLY_CREDITS, SINGLE_PURCHASE_CREDITS, SPEECHES_CREDITS, estimatedDecks } from "@/lib/cakto";
import { FAIR_USE_HOURLY_GENERATIONS } from "@/lib/fairUse";
import { HOSTING_GRACE_DAYS, SINGLE_HOSTING_MONTHS } from "@/lib/hosting";

const fmt = (n: number) => n.toLocaleString("pt-BR");
const PRO = PLAN_MONTHLY_CREDITS.mensal;
const MAX = PLAN_MONTHLY_CREDITS.max_mensal;

const PLANS = ["Pagamento único", "PRO", "MAX"] as const;

type Row = { label: string; note?: string; values: [string, string, string] | true };

// O que muda entre os planos vem primeiro; o que é igual fica junto, marcado
// nos três. Volumes e prazos saem das mesmas constantes da cobrança.
const DIFFERENT: Row[] = [
  { label: "Créditos", values: [`${fmt(SINGLE_PURCHASE_CREDITS)} por compra`, `${fmt(PRO)} por mês`, `até ${fmt(MAX)} por mês (uso justo)`] },
  { label: "Rendimento estimado", note: "10 slides com falas", values: [`≈ ${estimatedDecks(SINGLE_PURCHASE_CREDITS)} no total`, `≈ ${estimatedDecks(PRO)} por mês`, `≈ ${estimatedDecks(MAX)} por mês`] },
  { label: "Créditos que sobram", values: ["Ficam na conta", "Não acumulam", "Não acumulam"] },
  { label: "Apresentações no ar", values: [`${SINGLE_HOSTING_MONTHS} meses, renovados a cada compra`, "Enquanto o plano estiver ativo", "Enquanto o plano estiver ativo"] },
  { label: "Renovação", values: ["Não tem", "Mensal, trimestral ou anual", "Mensal, trimestral ou anual"] },
];
const SAME: Row[] = [
  { label: "Editor completo", values: true },
  { label: "Assistente de IA no editor", note: "10 pedidos por apresentação", values: true },
  { label: "Gráficos, diagramas e imagens", values: true },
  { label: "Falas para até 8 apresentadores", note: `+${SPEECHES_CREDITS} créditos`, values: true },
  { label: "Exportar em PowerPoint, PDF e PNG", values: true },
  { label: "Link público e portfólio", values: true },
  { label: "Suporte por chat e e-mail", values: true },
];

/**
 * Comparativo dos planos. No celular cada linha vira um bloco: o critério em
 * cima e os três planos lado a lado (as roles mantêm a tabela para leitores
 * de tela, já que o CSS muda o display).
 */
export const PlanComparison = () => (
  <section aria-labelledby="comparativo" className="bg-secondary pb-16 pt-14 sm:pb-20 lg:pb-28 lg:pt-20">
    <div className="container mx-auto px-5 sm:px-6">
      <Reveal>
        <h2 id="comparativo" className="font-display text-2xl font-extrabold sm:text-3xl">Compare os planos</h2>
      </Reveal>
      <Reveal className="mt-6 rounded-3xl bg-card px-4 pb-2 sm:px-8 lg:mt-8">
        <table role="table" className="w-full border-collapse max-md:block">
          <thead role="rowgroup" className="max-md:sticky max-md:top-14 max-md:z-10 max-md:block max-md:bg-card">
            <tr role="row" className="max-md:grid max-md:grid-cols-3 max-md:gap-2">
              <th role="columnheader" scope="col" className="w-[31%] py-6 text-left align-bottom max-md:sr-only">
                <span className="sr-only">Critério</span>
              </th>
              {PLANS.map((p) => (
                <th key={p} role="columnheader" scope="col" className={cn("w-[23%] px-4 py-6 text-left align-bottom font-display text-lg font-bold max-md:flex max-md:w-auto max-md:items-end max-md:px-2 max-md:pb-3 max-md:pt-4 max-md:text-[15px] max-md:leading-tight", p === "PRO" && "text-[hsl(var(--primary-deep))]")}>
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          {[DIFFERENT, SAME].map((rows, g) => (
            <tbody key={g} role="rowgroup" className={rows === SAME ? "max-md:hidden" : "max-md:block"}>
              {rows.map((row) => (
                <tr key={row.label} role="row" className="border-t border-border max-md:grid max-md:grid-cols-3 max-md:gap-x-2 max-md:py-3.5">
                  <th role="rowheader" scope="row" className="py-4 pr-4 text-left align-top text-[15px] font-semibold max-md:col-span-3 max-md:px-2 max-md:py-0">
                    {row.label}
                    {row.note && <span className="font-normal text-muted-foreground"> ({row.note})</span>}
                  </th>
                  {PLANS.map((p, i) => (
                    <td key={p} role="cell" className={cn("px-4 py-4 align-top text-[15px] leading-snug text-foreground/80 max-md:mt-2 max-md:rounded-lg max-md:px-2 max-md:py-1.5", p === "PRO" && "bg-primary/[0.06] font-medium text-foreground")}>
                      {row.values === true
                        ? <><Check className="h-5 w-5 text-primary" strokeWidth={3} aria-hidden /><span className="sr-only">Incluído</span></>
                        : row.values[i]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        {/* No celular, três colunas de "sim" só alongam a página: vira uma lista. */}
        <div className="border-t border-border px-2 py-5 md:hidden">
          <p className="text-[15px] font-semibold">Incluído em todos</p>
          <ul className="mt-3 space-y-2.5 text-[15px] text-foreground/80">
            {SAME.map((row) => (
              <li key={row.label} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" strokeWidth={3} aria-hidden />
                <span>{row.label}{row.note && <span className="text-muted-foreground"> ({row.note})</span>}</span>
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
      <p className="mt-5 max-w-4xl text-sm leading-relaxed text-muted-foreground">
        Em qualquer opção, o limite é de {FAIR_USE_HOURLY_GENERATIONS} criações por hora. Quando o prazo no ar termina, a apresentação pode ser
        restaurada por {HOSTING_GRACE_DAYS} dias.
      </p>
    </div>
  </section>
);
