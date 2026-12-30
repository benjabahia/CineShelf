# Andamento do teste com Reels reais

Operação de 29/12/2026. Resultado por Reel em [QA_RESULTS_PRIMEIRA_RODADA.csv](QA_RESULTS_PRIMEIRA_RODADA.csv) (abre no Excel) e [QA_RESULTS.json](QA_RESULTS.json). Conclusões em [QA_FINAL_REPORT.md](QA_FINAL_REPORT.md).

## Conjuntos

| Conjunto | Reels | De onde | Para que serviu |
| --- | --- | --- | --- |
| Desenvolvimento | 54 | @ailtonjvnior | Achar erros e corrigir |
| Validação 1 | 26 | @ailtonjvnior, separados antes de começar | Medir com o código congelado. Depois, suas falhas também viraram correções |
| Regressão | 14 | Outros perfis, de um teste anterior | Garantir que nada piorou |
| Inéditos | 15 | Seis perfis, Reels nunca usados | Medir com o código congelado, em dois lotes (8 e 7). Depois, viraram correções |
| **Total** | **109** | | 108 com vídeo; 1 só com legenda e capa |

Outras 26 publicações foram abertas e **não contam**: eram fotos ou o Instagram não entregou o vídeo.

## Ordem dos lotes

1. Abertura dos 80 Reels do @ailtonjvnior, sem login, um por vez e com pausa.
2. Resposta certa definida a partir dos quadros, da legenda e da fala, **antes** de rodar o app.
3. Medição da versão antiga nos 80 Reels.
4. Correções no conjunto de desenvolvimento, medindo tudo a cada rodada.
5. Validação 1 com o código congelado: resultado bem abaixo do desenvolvimento.
6. Correções a partir das falhas da validação 1.
7. Primeiro lote inédito, com o código congelado. Correções E30 e E31.
8. Segundo lote inédito, com o código congelado. Correções E34 e E35 e a busca de "Parte 3".
9. Medição final dos quatro conjuntos, testes automáticos, calibração e empacotamento.
