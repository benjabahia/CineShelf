# Medição com o TMDB real

Feita em 30/12/2026, no computador, com os mesmos 211 Reels. O app não foi mudado: regras `2026.12.29-d`. A tela ainda foi lida pelo Windows, não pelo iPhone.

## Conclusão

**Quase todos os erros são do app, não do catálogo.** Dos 36 Reels de um título em que o certo não ficou em primeiro:

| Causa | Reels |
| --- | --- |
| O título existe no TMDB, e o app não chegou a ele ou o deixou atrás | 34 |
| O título não existe no TMDB | 1 |
| O app acertou, e a anotação tinha o ano errado ("The Chosen") | 1 |

## Reels dos dois grupos que eram inéditos (64 de um título)

| Medida | Catálogo local | TMDB real | TMDB real, regras antigas |
| --- | --- | --- | --- |
| Certo em primeiro | 38 (59%) | 35 (55%) | 33 (52%) |
| Certo entre as opções | 44 (69%) | 43 (67%) | 43 (67%) |
| Salvou sozinho o certo | 23 (36%) | 27 (42%) | 26 (41%) |
| Acerto ao salvar, qualquer Reel | 23 de 24 (96%) | 28 de 33 (85%) | 27 de 33 (82%) |

**Estes números são um pouco otimistas para as regras atuais**, que foram corrigidas depois de ver esses Reels. As regras antigas não foram.

Dois dos cinco "salvou errado" são erros da anotação: "The Chosen" e a série do Kansas City Chiefs. A tabela não foi mudada por causa disso. Sem eles, o acerto ao salvar seria de 30 em 33 (91%), ainda abaixo da meta de 98%.

## Os 109 Reels antigos (49 de um título)

| Medida | Catálogo local | TMDB real | TMDB real, regras antigas |
| --- | --- | --- | --- |
| Certo em primeiro | 41 (84%) | 42 (86%) | 39 (80%) |
| Salvou sozinho o certo | 33 (67%) | 36 (73%) | 35 (71%) |
| Salvou errado, qualquer Reel | 0 | 1 | 4 |

## O que mudou em relação ao catálogo local

- **Salva mais sozinho.** O TMDB real traz sinopse e elenco, que ajudam a confirmar o título.
- **Também erra mais ao salvar.** As mesmas confirmações às vezes reforçam o título errado.
- **Há mais títulos com o mesmo nome**, e a ordem entre eles fica mais difícil.

## Erros do app encontrados

O primeiro foi corrigido na versão `2026.12.30-a`. Os outros continuam. Os números novos estão em [QA_IPHONE.md](QA_IPHONE.md).

| Erro | Efeito medido |
| --- | --- |
| Quando o app perde a confiança em uma opção, ela continua em primeiro, à frente de outra com mais certeza | 2 Reels: "A Maldição do Espelho" e "O Auto da Compadecida 2". Nenhum outro Reel de um título mudaria |
| O nome só aparece em uma hashtag colada, como #MaxtonHall | 1 Reel com o TMDB real |
| Uma pessoa da legenda ou da fala leva a um filme dela que não é o assunto | "Vingadores: Doutor Destino" e "Paul" salvos errado |
| Descrição sem nome: "DiCaprio entra nos sonhos" sugere "A Origem" só em terceiro | Teste `npm run test:tmdb` falha. A versão anterior à missão falha igual |

O resultado de cada Reel está em [QA_RESULTS.csv](QA_RESULTS.csv), nas rodadas que começam com `tmdb-`.
