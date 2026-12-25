import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as app from "../lib/cakto";
import * as fn from "../../supabase/functions/_shared/plans.ts";

const PAID = Object.keys(app.PLAN_PRICE_CENTS) as app.PaidPlan[];

// Os e-mails (edge functions) usam uma cópia dos planos: preço, créditos e
// link de checkout precisam ser os mesmos que o app mostra e cobra.
describe("planos: app × edge functions", () => {
  it("links de checkout, rótulos, preços e créditos são iguais", () => {
    for (const p of Object.keys(fn.CHECKOUT_URLS) as fn.PaidPlan[]) {
      expect(fn.CHECKOUT_URLS[p], p).toBe(app.CHECKOUT_URLS[p]);
      expect(fn.PLAN_PRICE_CENTS[p], p).toBe(app.PLAN_PRICE_CENTS[p]);
      expect(fn.PLAN_PRICES[p], p).toBe(app.PLAN_PRICES[p]);
      expect(fn.PLAN_LABELS[p], p).toBe(app.PLAN_LABELS[p]);
    }
    expect(fn.PLAN_MONTHLY_CREDITS).toEqual(app.PLAN_MONTHLY_CREDITS);
    expect(fn.SINGLE_PURCHASE_CREDITS).toBe(app.SINGLE_PURCHASE_CREDITS);
    expect(fn.MIN_DECK_CREDITS).toBe(app.MIN_DECK_CREDITS);
  });

  it("o custo da geração cobrado no servidor é o mesmo exibido na tela", () => {
    expect(fn.CREDITS_PER_SLIDE).toBe(app.CREDITS_PER_SLIDE);
    expect(fn.DEPTH_CREDITS).toEqual(app.DEPTH_CREDITS);
    expect(fn.SPEECHES_CREDITS).toBe(app.SPEECHES_CREDITS);
    for (const slides of [0, 3, 5, 8, 10, 12.4, 20, 25]) {
      for (const depth of ["short", "balanced", "long", "desconhecida"]) {
        for (const speeches of [false, true]) {
          expect(fn.computeCreditsCost({ slidesCount: slides, textDepth: depth, includeSpeeches: speeches }), `${slides}/${depth}/${speeches}`)
            .toBe(app.estimateCreditsCost(slides, depth, speeches));
        }
      }
    }
  });

  it("a cota mensal do banco (plan_monthly_credits, migração mais recente) é a do código", () => {
    // A renovação preguiçosa e can_user_generate usam a função SQL; o webhook
    // e a tela usam as constantes. Os dois lados precisam bater.
    const dir = "drizzle/migrations";
    const latest = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()
      .map((f) => readFileSync(`${dir}/${f}`, "utf8"))
      .filter((sql) => /FUNCTION public\.plan_monthly_credits/.test(sql))
      .pop();
    expect(latest, "nenhuma migração em drizzle/ define plan_monthly_credits").toBeTruthy();
    const edu = latest!.match(/'edu_mensal','edu_trimestral','edu_anual'\) THEN (\d+)/)?.[1];
    const pro = latest!.match(/'mensal','trimestral','anual'\) THEN (\d+)/)?.[1];
    expect(Number(edu)).toBe(app.PLAN_MONTHLY_CREDITS.edu_mensal);
    expect(Number(pro)).toBe(app.PLAN_MONTHLY_CREDITS.mensal);
    const link = latest!.match(/'max_mensal','max_trimestral','max_anual'\) THEN (\d+)\s+ELSE/)?.[1];
    expect(Number(link)).toBe(app.PLAN_MONTHLY_CREDITS.max_mensal);
    const single = latest!.match(/FUNCTION public\.single_purchase_credits\(\)[\s\S]*?SELECT (\d+)/)?.[1];
    expect(Number(single)).toBe(app.SINGLE_PURCHASE_CREDITS);
  });
});

describe("tabela de planos", () => {
  it("EDU tem 1.000 créditos por mês e o PRO, 2.000, em qualquer período", () => {
    for (const cycle of app.BILLING_CYCLES) {
      expect(app.PLAN_MONTHLY_CREDITS[app.planFor("edu", cycle)], cycle).toBe(1000);
      expect(app.PLAN_MONTHLY_CREDITS[app.planFor("pro", cycle)], cycle).toBe(2000);
    }
    expect(app.SINGLE_PURCHASE_CREDITS).toBe(500);
    // A apresentação mínima custa 50: é ela que sustenta o "até 20" e o "até 40".
    expect(app.MIN_DECK_CREDITS).toBe(50);
    expect([1000, 2000, 500, 99].map(app.maxDecks)).toEqual([20, 40, 10, 1]);
  });

  it("preços da tabela", () => {
    expect(app.PLAN_PRICES).toEqual({
      single: "R$ 14,90",
      edu_mensal: "R$ 19,90/mês",
      edu_trimestral: "R$ 49,90/trimestre",
      edu_anual: "R$ 157,90/ano",
      mensal: "R$ 34,90/mês",
      trimestral: "R$ 88,90/trimestre",
      anual: "R$ 276,90/ano",
    });
    expect((["edu_trimestral", "edu_anual", "trimestral", "anual"] as const).map(app.monthlyEquivalent)).toEqual(["16,63", "13,16", "29,63", "23,08"]);
  });

  it("descontos por período; quando EDU e PRO diferem, o selo comum diz \"até\"", () => {
    expect(app.cycleDiscountPct("edu_trimestral")).toBe(16);
    expect(app.cycleDiscountPct("trimestral")).toBe(15);
    expect(app.cycleDiscountLabel("trimestral")).toBe("até 16%");
    expect(app.cycleDiscountLabel("anual")).toBe("34%");
    expect(app.MAX_DISCOUNT_PCT).toBe(34);
    for (const plan of ["anual", "edu_anual"] as const) expect(app.cycleDiscountPct(plan), plan).toBe(34);
    expect(app.cycleDiscountPct("mensal")).toBe(0);
  });

  it("os checkouts do antigo MAX seguem ativos e ocultos: 8.500 créditos, com o nome Enterprise", () => {
    expect(app.ENTERPRISE_CHECKOUT_PLANS.map((p) => app.PLAN_LABELS[p])).toEqual(["Enterprise Mensal", "Enterprise Trimestral", "Enterprise Anual"]);
    for (const p of app.ENTERPRISE_CHECKOUT_PLANS) {
      expect(app.PLAN_MONTHLY_CREDITS[p], p).toBe(8500);
      expect(app.isEnterprisePlan(p) && app.isCheckoutSubscription(p) && !app.isContractPlan(p), p).toBe(true);
      expect(app.planRank(p), p).toBe(app.planRank("enterprise"));
      // Nada que o site lista ou vende.
      expect(PAID, p).not.toContain(p);
      expect(app.SUBSCRIPTION_PLANS, p).not.toContain(p);
      expect(app.CHECKOUT_URLS, p).not.toHaveProperty(p);
    }
    expect(app.isCheckoutSubscription("enterprise")).toBe(false);
  });

  it("nenhuma tela usa os links ocultos", () => {
    const files = (readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.startsWith("test"));
    for (const f of files) expect(readFileSync(`src/${f}`, "utf8"), f).not.toMatch(/ENTERPRISE_CHECKOUT_|8hk6vba|aubz6ai|57bwznr/);
  });

  it("o site não fala em MAX, e o Enterprise não tem preço nem checkout público", () => {
    expect(Object.values(app.PLAN_LABELS).join(" ")).not.toMatch(/\bMAX\b/);
    expect(app.PLAN_PRICES).not.toHaveProperty("enterprise");
    expect(app.CHECKOUT_URLS).not.toHaveProperty("enterprise");
    expect(app.ENTERPRISE_CONTACT_PATH).toBe("/suporte/corporativo");
  });

  it("plano sem link de checkout fica indisponível em vez de abrir outro", () => {
    expect(PAID.every((p) => app.checkoutUrlFor(p))).toBe(true); // todas as vendas abertas
    for (const plan of PAID) {
      const url = app.CHECKOUT_URLS[plan];
      if (url) expect(app.checkoutUrlFor(plan), plan).toMatch(/^https:\/\/pay\.cakto\.com\.br\//);
      else expect(app.checkoutUrlFor(plan), plan).toBeNull();
    }
    const used = PAID.map((p) => app.CHECKOUT_URLS[p]).filter(Boolean);
    expect(new Set(used).size).toBe(used.length);
  });
});
