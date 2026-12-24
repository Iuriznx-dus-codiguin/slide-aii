// Limites técnicos citados nos Termos de Uso (Uso Justo) e na Central de
// Ajuda, iguais em todos os planos. Os valores espelham o que os servidores aplicam — ao
// mudar um limite numa edge function, atualize aqui e nos Termos.
/** generate-presentation: check_rate_limit(_max_per_hour: 12) por conta. */
export const FAIR_USE_HOURLY_GENERATIONS = 12;

/** chat-editor: MAX_CHAT_MESSAGES / MAX_COMPLEX_EDITS por apresentação. */
export const CHAT_EDIT_MESSAGES_PER_PRESENTATION = 10;
export const CHAT_COMPLEX_EDITS_PER_PRESENTATION = 3;

/** regenerate-speeches: MAX_SPEECH_REGENS por apresentação (só com falas pagas). */
export const SPEECH_REGENS_PER_PRESENTATION = 5;

/** fetch-image: imagens geradas por IA sob demanda, por hora e por conta. */
export const AI_IMAGES_PER_HOUR = 15;
