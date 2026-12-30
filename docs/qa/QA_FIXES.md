# Correções

Nenhuma regra liga uma palavra a um filme específico. Todas tratam a forma como o Reel apresenta o título.

| Arquivo | O que mudou | Erros |
| --- | --- | --- |
| `src/core/identify/screen.ts` (novo) | Lê o vídeo quadro a quadro: separa cenário, legenda, destaque, listas numeradas, contagens e nomes que ficam na tela | E01 a E09, E19 a E21, E25 a E27, E30 |
| `src/core/identify/clues.ts` | Obra apresentada, comparação, elogio, recomendação falada, patrocinador, assunto que não é cinema, listas faladas por plataforma, hashtags em minúsculas | E10, E15 a E18, E23, E24, E28, E29, E31, E33, E34 |
| `src/core/identify/identify.ts` | Mais consultas para listas, novas tentativas de busca, descarte de palpites fracos, decisão entre um título e lista | E05, E12, E13, E21, E32, E33 |
| `src/core/identify/score.ts` | Números equivalentes, continuações diferentes, título original, nome misto | E08, E11 a E13 |
| `src/core/share/extract-titles.ts` | Hashtag como nome da obra, ano futuro, aspas simples, plataforma entre parênteses | E14, E22, E35 |
| `MediaText.swift` (as duas cópias) | Duas passadas pelo vídeo: até 40 quadros espalhados do começo ao fim, com uma marca entre eles. Antes eram os 12 primeiros | E04 |
| `MediaText.kt` | Até 40 quadros em intervalos regulares, com a mesma marca | E04 |

Os limites de confiança não mudaram: 0,86 para salvar sozinho e folga de 0,08.

## Correções da missão de precisão

| Arquivo | O que mudou | Erros |
| --- | --- | --- |
| `src/core/identify/identify.ts` | Para salvar sozinho, a nota alta não basta: o nome precisa ser confirmado por outra evidência ou estar claro na legenda | E38, E39, E48, E49 |
| `src/core/identify/identify.ts` | Prefere o nome inteiro ao pedaço, usa o elenco e percebe obras rivais na legenda | E37, E41, E44, E46, E51 |
| `src/core/identify/identify.ts` e `score.ts` | Procura e compara continuações com número romano | E47 |
| `src/core/identify/clues.ts` | Novas frases de lista, anúncio e apresentação; mantém a grafia lida ao lado da corrigida | E36, E40, E42, E43, E50 |
| `src/core/identify/phonetic.ts` | Compara nomes pelo som, só para sugerir | E45 |

O limite de 0,86 e a folga de 0,08 continuam iguais.

## Correções do teste no iPhone (`2026.12.30-a`)

| Arquivo | O que mudou | Erros |
| --- | --- | --- |
| `src/core/identify/screen.ts` | Ignora o nome do canal e as fileiras do streaming, lê cartazes empilhados e aceita "4%" como "4." | E52, E54, E57, E58 |
| `src/core/identify/clues.ts` | Novas formas da fala, tópicos em minúsculas, subtítulo de comparação, palavra escrita que apoia o som | E53, E54, E55, E56, E62 |
| `src/core/identify/identify.ts` | Nome exato, história contada, lista completa e artigo colado. A opção que perde a certeza também perde o primeiro lugar | E53, E57, E59 a E61 |
| `src/core/identify/popular.ts` (novo) | Junta os lançamentos aos títulos conhecidos. A lista é renovada toda semana | E55 |
| `src/core/identify/lab.ts` | O teste da IA usa a busca por som, como o app | |

Os limites continuam os mesmos.
