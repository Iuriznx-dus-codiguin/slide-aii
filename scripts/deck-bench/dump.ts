// Imprime os decks da bancada em JSON. compare-legacy.ts roda este arquivo
// dentro da cópia antiga do projeto, para montar decks com o compositor de lá.
import { buildDecks } from "./decks.ts";

process.stdout.write(JSON.stringify(buildDecks({
  models: ["antigo"], lens: ["curto", "longo"], images: [true, false], modes: [true],
  themes: (process.argv[2] ?? "auto,elegante-escuro,minimalista-branco").split(","),
})));
