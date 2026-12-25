-- Artigo "Apresentações fora do ar": cita os planos à venda (o MAX saiu do site).
UPDATE public.help_articles
   SET content_md = replace(content_md, 'Plano PRO ou MAX ativo', 'Plano EDU, PRO ou Enterprise ativo')
 WHERE slug = 'apresentacoes-fora-do-ar';
