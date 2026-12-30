# Teste com as pistas lidas pelo iPhone

Feito em 30/12/2026. O dono do projeto compartilhou os Reels no iPhone, conferiu os títulos e exportou a comparação. As pistas exportadas ficam só no computador, fora do Git.

## Conclusão

**As correções resolveram todos os erros de primeiro lugar deste grupo, mas isso não prova o mesmo acerto em Reels novos.** As regras foram corrigidas depois de ver estes Reels. Para saber o acerto real, é preciso medir com outros.

| 17 Reels diferentes | Regras `2026.12.29-d` | Regras `2026.12.30-a` |
| --- | --- | --- |
| Certo em primeiro (10 de um título) | 7 | 10 |
| Salvou sozinho o certo | 5 | 9 |
| Salvou errado | 1 | 0 |
| Títulos achados nas 6 listas (33) | 28 | 32 |
| Títulos marcados por engano | 5 | 2 |

O grupo tem 13 Reels do lote novo e 4 do primeiro teste. São 10 de um título, 6 listas e 1 que não apresenta título nenhum. O título de lista que ainda falta é "O Alfaiate do Panamá". Dois dos 15 Reels enviados não vieram na exportação: [DOyUGgFEcOx](https://www.instagram.com/reel/DOyUGgFEcOx/) e [DhEOgBLSoMU](https://www.instagram.com/reel/DhEOgBLSoMU/). O motivo não foi verificado.

## Os outros Reels não pioraram

Medidos com o TMDB real e a tela lida pelo Windows.

| Medida | Antes | Depois |
| --- | --- | --- |
| 109 antigos: certo em primeiro (49) | 42 | 42 |
| 109 antigos: salvou sozinho o certo | 36 | 36 |
| 109 antigos: salvou errado | 1 | 1 |
| 109 antigos: achados em listas (146) | 113 | 115 |
| 102 dos dois grupos seguintes: certo em primeiro (64) | 35 | 38 |
| 102: salvou sozinho o certo | 27 | 29 |
| 102: salvou errado | 5 | 4 |
| 102: achados em listas (88) | 54 | 60 |

Dois Reels pioraram: em um, "A Bola Preta" passou a vir marcada junto do título certo; no outro, "Vai que Cola: O Filme" saiu das opções. Nenhum passou a salvar errado.

## Defeito encontrado no próprio teste

O teste da IA não usava a busca por som, que o app usa. A tabela acima já compara as duas versões com ela ligada.

## Como repetir

`npx tsx scripts/qa/device.mts <gabarito.json> <comparacao.json>`. O arquivo exportado e o gabarito devem ficar em `qa-local/`.
