# Regressão

## Testes automáticos

`npm test`: 164 testes, todos passaram. Rodam também no GitHub a cada envio.

- `tests/screen.test.ts` tem um teste por erro, de E01 a E35, e um para textos sem separação de quadros.
- `tests/native-names.test.ts` confere que iPhone e Android marcam os quadros com o sinal que o app espera.
- Os testes E23 a E35 foram rodados também no código anterior a cada correção: **12 dos 13 falham lá** e passam agora. O E32 passa nos dois; ele só protege o comportamento.
- `npm run calibrate`: no limite usado, 0 salvos errados nos textos de um título só.

São testes unitários e de integração com TMDB simulado e textos curtos escritos para eles.

## Reels reais

Os 109 Reels foram medidos de novo na versão final. Eles não rodam no GitHub: vídeos e textos dos Reels não foram publicados no repositório.

| Conjunto | Antes | Final |
| --- | --- | --- |
| Regressão, um título (6): salvo sozinho | 4 | 4 |
| Regressão, listas (51 títulos): encontrados | 22 | 27 |
| Regressão: marcados indevidamente | 1 | 1 |
| Todos (109): salvou título errado | 2 | 0 |

O que piorou no caminho: em "Dfk_5l5vVqt", uma montagem com 6 filmes, a versão antiga mostrava 1 e a nova não mostra nenhum. "Key & Peele" aparecia entre as opções e deixou de aparecer.
