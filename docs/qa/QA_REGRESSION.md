# Regressão

## Teste no iPhone

`npm test`: 214 testes, todos passaram na versão `2026.12.30-a`.

- E52 a E62 têm testes em `tests/screen.test.ts`. No código anterior, **10 dos 11 falham**. O que passa (E60) só protege o comportamento.
- A comparação nos 211 Reels antigos está em [QA_IPHONE.md](QA_IPHONE.md).

## Missão de precisão

`npm test`: 203 testes, todos passaram na versão `2026.12.29-d`.

- E36 a E51 têm testes em `tests/evidence.test.ts`.
- Os testes foram rodados também no código anterior a cada correção. De E36 a E45, **10 de 11 falham lá**. De E46 a E51, **6 de 7 falham lá**. Os dois que passam só protegem o comportamento.
- A continuação com número romano (E47) foi conferida à parte: sem a regra, o teste falha.

| 109 Reels antigos | Antes | Versão final |
| --- | --- | --- |
| Certo em primeiro (49 de um título) | 37 | 41 |
| Salvou sozinho o certo | 29 | 33 |
| Salvou errado | 4 | 0 |
| Títulos achados em listas e montagens (242) | 133 | 139 |

Os números "antes" são menores que os da rodada anterior porque a medição foi refeita com outro catálogo local. As duas rodadas não devem ser comparadas entre si.

## Rodada anterior

### Testes automáticos

`npm test`: 164 testes, todos passaram. Rodam também no GitHub a cada envio.

- `tests/screen.test.ts` tem um teste por erro, de E01 a E35, e um para textos sem separação de quadros.
- `tests/native-names.test.ts` confere que iPhone e Android marcam os quadros com o sinal que o app espera.
- Os testes E23 a E35 foram rodados também no código anterior a cada correção: **12 dos 13 falham lá** e passam agora. O E32 passa nos dois; ele só protege o comportamento.
- `npm run calibrate`: no limite usado, 0 salvos errados nos textos de um título só.

São testes unitários e de integração com TMDB simulado e textos curtos escritos para eles.

### Reels reais

Os 109 Reels foram medidos de novo na versão final. Eles não rodam no GitHub: vídeos e textos dos Reels não foram publicados no repositório.

| Conjunto | Antes | Final |
| --- | --- | --- |
| Regressão, um título (6): salvo sozinho | 4 | 4 |
| Regressão, listas (51 títulos): encontrados | 22 | 27 |
| Regressão: marcados indevidamente | 1 | 1 |
| Todos (109): salvou título errado | 2 | 0 |

O que piorou no caminho: em "Dfk_5l5vVqt", uma montagem com 6 filmes, a versão antiga mostrava 1 e a nova não mostra nenhum. "Key & Peele" aparecia entre as opções e deixou de aparecer.
