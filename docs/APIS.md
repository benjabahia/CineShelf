# APIs e serviços

Nenhum deles cobra pelo uso deste projeto. Condições conferidas em dezembro de 2026; confirme antes de distribuir.

## TMDB

- Documentação: https://developer.themoviedb.org/
- Gratuita para uso não comercial, com atribuição. O logotipo e o aviso obrigatório estão em **Ajustes** e no README.
- Aceita o Token de Leitura (v4) ou a chave de API (v3).

| Endpoint | Uso |
| --- | --- |
| `/search/multi` | Busca e identificação |
| `/movie/{id}`, `/tv/{id}` com `credits,keywords,images,watch/providers` | Tudo da ficha em uma chamada |
| `/movie/{id}/recommendations`, `/tv/{id}/recommendations`, `/discover/*` | Recomendações |
| `/search/person`, `/person/{id}/combined_credits`, `/search/keyword` | Identificar pelo contexto |
| `/configuration` | Conferir a chave |

Os dados são renovados a cada 7 dias, ou a cada 24 horas quando a ficha é aberta. Se o TMDB responder "muitas requisições", o app espera e tenta uma vez mais.

## Streaming (JustWatch via TMDB)

O app mostra apenas o que o TMDB informa para o Brasil, com a data da consulta. Sem dados, diz que não há plataforma informada. Alguns serviços, como o Globoplay, podem ter cobertura parcial.

## Whisper (opcional)

O modelo de voz é baixado uma vez, no primeiro Reel que precisar do áudio ou por Ajustes, de https://huggingface.co/ggerganov/whisper.cpp, sem conta. Depois disso a transcrição não usa a internet. Licença MIT.

## Leitura de imagem

Vision, no iPhone, e [ML Kit](https://developers.google.com/ml-kit/vision/text-recognition/v2), no Android. Gratuitos e no aparelho. O ML Kit pode enviar ao Google [métricas de uso](https://developers.google.com/ml-kit/android-data-disclosure), sem as imagens.

## Supabase (opcional)

- Preços: https://supabase.com/pricing
- Plano gratuito: 2 projetos ativos, 500 MB de banco e 50 mil usuários por mês. Não pede cartão e, ao atingir limites, restringe em vez de cobrar.
- **Projetos gratuitos são pausados após cerca de uma semana sem uso.** Os dados ficam guardados: abra o painel e toque em *Restore*. A estante pessoal não é afetada.

## Instagram

O CineShelf lê a página pública de incorporação do Reel que você compartilhou. Não há API oficial, chave, login nem cookies.

**Isso contraria as regras da Meta sobre coleta automática.** Foi incluído para uso pessoal, por decisão de quem usa o app; não publique o app em lojas com esse recurso. Se a página mudar ou o acesso for bloqueado, a identificação pelo link para, e print, vídeo e texto continuam funcionando.

Desde junho de 2026 a Meta oferece o [oEmbed sem token](https://developers.facebook.com/blog/post/2026/06/15/tokenless-access-to-meta-oembed-apis/), mas ele não é usado: as [regras](https://developers.facebook.com/docs/instagram-platform/oembed) só permitem exibir o post, e proíbem extrair dados dele, que é o que a identificação faria.

## Inteligência artificial

Nenhuma IA generativa e nenhum serviço de IA na nuvem. A transcrição e a leitura de imagem usam modelos que rodam no aparelho; a escolha do título segue regras fixas.
