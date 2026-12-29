# Relatório final do teste com Reels reais

## A. Resumo

- Início: 29/12/2026, 12h04. Fim das medições: 13h18 (horário de Brasília).
- 109 Reels avaliados, de oito perfis ou mais; 80 são do @ailtonjvnior.
- 35 tipos de erro registrados, cada um com correção e teste automático.
- **A meta de 90% não foi atingida em Reels inéditos.** O app melhorou muito nos Reels usados para corrigi-lo, e pouco nos que ele nunca tinha visto.

## B. Resultados

### O número que mais importa: Reels nunca vistos

Medidos com o código congelado, antes de qualquer correção por causa deles. Só Reels sobre um título:

| Medição | Salvou sozinho o certo | Certo em primeiro lugar | Salvou errado (todos os Reels) |
| --- | --- | --- | --- |
| Validação 1 (11 Reels) | 2 (18%) | 6 (55%) | 1 |
| Inéditos (8 Reels) | 3 (38%) | 5 (62%) | 1 |
| **Soma (19 Reels)** | **5 (26%)** | **11 (58%)** | **2** |
| Versão antiga, nos mesmos 19 | 3 (16%) | 5 (26%) | 1 |

São poucos Reels, então a margem de erro é grande. Os dois erros de salvamento foram corrigidos depois.

### Versão final, em todos os conjuntos

**Estes números são otimistas**: as falhas de todos os conjuntos já serviram para ajustar o código.

| Conjunto | Salvou sozinho o certo | Certo em primeiro | Salvou errado | Títulos de listas encontrados | Outros títulos encontrados | Sem título: não sugeriu nada |
| --- | --- | --- | --- | --- | --- | --- |
| Desenvolvimento (54) | 21/24 | 23/24 | 0 | 54/61 | 21/53 | 10/12 |
| Validação 1 (26) | 8/11 | 9/11 | 0 | 27/29 | 18/42 | 3/5 |
| Regressão (14) | 4/6 | 5/6 | 0 | 27/51 | | |
| Inéditos (15) | 4/8 | 7/8 | 0 | 5/5 | 0/3 | 1/5 |
| **Total (109)** | **37/49 (76%)** | **44/49 (90%)** | **0** | **113/146 (77%)** | **39/98 (40%)** | **14/22 (64%)** |
| Versão antiga | 11/49 (22%) | 17/49 (35%) | 2 | 55/146 (38%) | 29/98 (30%) | 7/22 (32%) |

"Outros títulos" são montagens, jogos de adivinhar e notícias. Quatro títulos ainda aparecem marcados por engano em listas, que pedem confirmação. Uma montagem com 12 filmes salva só um, que está certo.

Com os quadros do Android (intervalos regulares), nos 80 Reels do @ailtonjvnior: 27/35 salvos certos, contra 29/35 no iPhone, e 74/90 títulos de listas, contra 81/90.

## C. Erros

Lista completa, com causas e o que continua sem solução, em [QA_ERRORS.md](QA_ERRORS.md).

## D. Alterações

Em [QA_FIXES.md](QA_FIXES.md). A principal: o app agora lê até 40 quadros do vídeo inteiro, em vez dos 12 primeiros, e entende o papel de cada texto na tela.

## E. Testes finais

| O quê | Tipo | Resultado |
| --- | --- | --- |
| `npm test` | Unitário e integração, TMDB simulado | 164 de 164 |
| `npx tsc --noEmit` | Tipos | Sem erros |
| `npm run calibrate` | Textos escritos para teste | 0 salvos errados no limite usado |
| Empacotamento do app para iPhone | Montagem do JavaScript | Concluído |
| 109 Reels reais | **Integração no computador**: fila e SQLite do app, com legenda, quadros e áudio reais | Tabela acima. Link original preservado nos 109, sem duplicidade |
| Compartilhar pelo Instagram no iPhone | Teste real | **Não feito nesta versão.** Exige instalar o novo `.ipa` |

### O que muda entre este teste e o iPhone

- A tela foi lida com o OCR do Windows, não com o Vision da Apple.
- No lugar do TMDB foi usado um catálogo de 52 mil títulos do Wikidata, porque não há chave no computador. Títulos brasileiros que faltavam foram completados à mão, o que favorece o resultado. Nos Reels de regressão, sete títulos continuam faltando e contam como não encontrados.
- A busca por elenco, tema e sinopse não pôde ser testada com esse catálogo.
- A resposta certa foi definida por quem fez o teste, a partir de quadros, legenda e fala, sem conferir cada nome no TMDB.
- O áudio usou o mesmo modelo de voz do app.
- O Instagram foi acessado sem login e com pausas. O site do TMDB foi aberto uma vez no começo; como ele não permite robôs, não voltou a ser usado.

## F. GitHub

O código e estes relatórios vão no mesmo envio à branch `main`. Vídeos, áudios e transcrições dos Reels não foram publicados. 

- Commit principal: `6ae479e`, enviado à `main` e conferido no repositório remoto. Os testes do GitHub passaram.
- [Compilação do iPhone](https://github.com/benjabahia/CineShelf/actions/runs/52562140455): `.ipa` gerado. O teste no simulador falhou na primeira vez porque o GitHub não conseguiu uma máquina; repetido, passou.
- [Compilação do Android](https://github.com/benjabahia/CineShelf/actions/runs/52562146007): APK gerado. Não foi aberto em nenhum aparelho.
- No simulador, o app abre na tela inicial, e o link de compartilhamento chama o CineShelf. O teste para no aviso "Abrir com CineShelf?" do iOS: a identificação não foi exercitada ali.

## G. Pendências

1. Instalar o novo `.ipa` e testar no iPhone, com o TMDB real, seguindo o roteiro em [TESTES.md](../TESTES.md).
2. Medir com um lote novo de 30 Reels ou mais, sem corrigir nada antes. É a única forma de saber a taxa real.
3. Nomes que só são falados, quando a transcrição erra ("no esferato").
4. Montagens rápidas com muitos pôsteres.

## H. Desligamento

O comando `shutdown /s /t 60` é iniciado como último passo, depois de confirmado o envio deste relatório. Como o arquivo é salvo antes, ele não comprova que o computador desligou.
