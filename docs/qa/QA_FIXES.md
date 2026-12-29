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
