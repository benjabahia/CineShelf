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
| `/configuration` | Conferir a chave |

Os dados são renovados a cada 7 dias, ou a cada 24 horas quando a ficha é aberta. Se o TMDB responder "muitas requisições", o app espera e tenta uma vez mais.

## Streaming (JustWatch via TMDB)

O app mostra apenas o que o TMDB informa para o Brasil, com a data da consulta. Sem dados, diz que não há plataforma informada. Alguns serviços, como o Globoplay, podem ter cobertura parcial.

## Supabase (opcional)

- Preços: https://supabase.com/pricing
- Plano gratuito: 2 projetos ativos, 500 MB de banco e 50 mil usuários por mês. Não pede cartão e, ao atingir limites, restringe em vez de cobrar.
- **Projetos gratuitos são pausados após cerca de uma semana sem uso.** Os dados ficam guardados: abra o painel e toque em *Restore*. A estante pessoal não é afetada.

## Instagram

O CineShelf só recebe o que o sistema de compartilhamento entrega. Não há login, API nem raspagem.

Desde junho de 2026 a Meta oferece o [oEmbed sem token](https://developers.facebook.com/blog/post/2026/06/15/tokenless-access-to-meta-oembed-apis/), mas ele não é usado: as [regras](https://developers.facebook.com/docs/instagram-platform/oembed) só permitem exibir o post, e proíbem extrair dados dele, que é o que a identificação faria.

## Inteligência artificial

Nenhuma. A identificação usa expressões regulares e semelhança de texto.
