// Marcação mínima dos textos das páginas de conteúdo: [rótulo](/caminho) e
// **negrito**. O componente que a desenha fica em src/components/content/RichText.tsx.

/** Links [rótulo](/caminho) e negrito **texto**, nesta ordem de grupos. */
export const RICH_TOKEN = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;

/** Texto puro (para JSON-LD e meta tags): tira a marcação e mantém o rótulo dos links. */
export const plainText = (text: string): string =>
  text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1");
