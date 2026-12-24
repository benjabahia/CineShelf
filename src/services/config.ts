/** Valores embutidos no build. O que for salvo em Ajustes tem prioridade. */
export const BUILD_CONFIG = {
  tmdbToken: process.env.EXPO_PUBLIC_TMDB_TOKEN || null,
  tmdbBaseUrl: process.env.EXPO_PUBLIC_TMDB_BASE_URL || undefined,
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || null,
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_KEY || null,
};
