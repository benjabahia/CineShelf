# Relatório final da missão de precisão

Noite de 29/12/2026, na branch `feat/precisao`. A `main` não foi alterada. O relatório da rodada da tarde está em [QA_FINAL_REPORT_PRIMEIRA_RODADA.md](QA_FINAL_REPORT_PRIMEIRA_RODADA.md).

> **Atualização de 30/12/2026:** a versão foi instalada no iPhone, a [IA rodou em 4 Reels](QA_IA_COMPARISON.md) e a medição foi [repetida com o TMDB real](QA_TMDB_REAL.md). Depois, [15 Reels foram testados no iPhone](QA_IPHONE.md), e os erros vistos foram corrigidos na versão `2026.12.30-a`. O texto abaixo é o da noite de 29/12.

## A. Resumo

- **As metas não foram atingidas.** Em Reels nunca vistos, o título certo ficou em primeiro em 36 de 64 (56%). A meta é 90%.
- **Não há prova de que as regras novas acertem mais** que as antigas em Reels nunca vistos. A diferença medida é pequena.
- **A IA do iPhone está pronta para teste, mas sem resultado.** Ela só roda em um iPhone com Apple Intelligence.
- O app ganhou o diagnóstico exportável, o registro de erros e a tela que compara a IA com as regras.
- Os 203 testes automáticos passam. **Nada foi testado em um iPhone físico.**

## B. Resultado em Reels nunca vistos

Dois grupos, com a resposta certa anotada antes de rodar o app. Cada grupo foi medido uma vez com a versão pronta naquele momento. As regras antigas passaram pelos mesmos Reels.

| Reels de um título | Regras antigas | Regras novas |
| --- | --- | --- |
| Grupo 1 (40): certo em primeiro | 16 (40%) | 19 (48%) |
| Grupo 1: salvou sozinho o certo | 6 (15%) | 7 (18%) |
| Grupo 2 (24): certo em primeiro | 17 (71%) | 17 (71%) |
| Grupo 2: salvou sozinho o certo | 12 (50%) | 11 (46%) |
| **Soma (64): certo em primeiro** | **33 (52%)** | **36 (56%)** |
| **Soma: salvou sozinho o certo** | **18 (28%)** | **18 (28%)** |

| Todos os tipos de Reel | Regras antigas | Regras novas |
| --- | --- | --- |
| Grupo 1: salvou errado | 6 de 12 salvos | 6 de 13 salvos |
| Grupo 2: salvou errado | 1 de 13 salvos | 1 de 12 salvos |
| Grupo 1: títulos marcados por engano | 3 | 4 |
| Grupo 2: títulos marcados por engano | 4 | 0 |
| Grupo 1: títulos achados em listas e montagens | 40 de 87 | 44 de 87 |
| Grupo 2: títulos achados em listas e montagens | 14 de 32 | 15 de 32 |

**Como ler:** com 64 Reels, a margem de erro é de uns 12 pontos para mais ou para menos. A diferença de 4 pontos em primeiro lugar pode ser acaso.

### Outras medidas, com as regras novas

| Medida | Grupo 1 (61) | Grupo 2 (35) | Meta |
| --- | --- | --- | --- |
| Acerto quando salva sozinho | 54% | 92% | 98% |
| Certo entre as opções, um título | 65% | 75% | |
| Salva sozinho, qualquer Reel | 21% | 34% | |
| Pede confirmação | 49% | 46% | |
| Não acha nada | 30% | 20% | |
| Sugere algo em Reel sem título | 3 de 9 | 2 de 6 | |

O grupo 1 tem 67 Reels; 6 foram marcados como inconclusivos antes da medição e não contam.

### Onde o app acerta

Certo em primeiro lugar, nos dois grupos somados, conforme a última evidência que o app precisou ler:

| Última evidência | Certo em primeiro |
| --- | --- |
| Legenda | 20 de 22 (91%) |
| Tela | 5 de 10 (50%) |
| Fala | 11 de 32 (34%) |

Quando a legenda basta, o app já chega à meta. **O problema está nos Reels em que o nome só aparece no vídeo**, e é ali que a IA pode ajudar.

## C. Resultado nos Reels já conhecidos

Números **otimistas**: esses Reels orientaram as correções. Servem para ver que nada piorou.

| Conjunto | Medida | Antes | Versão final |
| --- | --- | --- | --- |
| 109 antigos | Certo em primeiro | 37 de 49 | 41 de 49 |
| 109 antigos | Salvou sozinho o certo | 29 de 49 | 33 de 49 |
| 109 antigos | Salvou errado | 4 | 0 |
| Grupo 1, depois de corrigir | Salvou sozinho o certo | 7 de 40 | 11 de 40 |
| Grupo 1, depois de corrigir | Salvou errado | 6 | 0 |
| Grupo 2, depois de corrigir | Salvou sozinho o certo | 11 de 24 | 12 de 24 |

## D. O que foi feito

| Etapa do plano | Situação |
| --- | --- |
| Diagnóstico exportável, só com confirmação | Feito, testado no computador |
| Linha de base antes das mudanças | [Feita](QA_BASELINE.md), sem o TMDB real |
| Leitura pela IA do iPhone | Código pronto e compilado. [Sem resultado](QA_IA_COMPARISON.md) |
| Modelo de voz maior | [Medido](QA_TRANSCRIPTION.md). Não entrou |
| Comparação pelo som | Entrou, só para sugerir |
| Idioma | Medido. Fica automático |
| Transcrição da Apple | Código pronto. Sem resultado |
| Confiança com confirmação obrigatória | Entrou. O limite de 0,86 não mudou |
| Registro dos erros corrigidos pela pessoa | Feito, testado no computador |
| Erros viram testes | 16 tipos novos, [E36 a E51](QA_ERRORS.md) |

A versão final das regras é a `2026.12.29-d`.

## E. Testes

| Teste | Resultado |
| --- | --- |
| `npm test` | 203 passaram, nenhum falhou |
| `npm run typecheck` | Sem erros |
| `npm run calibrate` | Nenhum salvo errado no limite usado |
| Fila e banco reais com 211 Reels, no computador | Feito |
| Compilação do iPhone e do Android | As duas passaram |
| Abertura no simulador do iPhone | Passou, sem exercitar a identificação |
| **iPhone físico** | **Não feito** |
| **TMDB real** | **Não feito. Falta a chave** |

Um dos envios da noite (`df6318c`) subiu com um teste falhando, por erro na ordem dos comandos. Foi corrigido no envio seguinte (`9d797e2`).

## F. Limitações

- O catálogo é uma cópia local, não o TMDB. Ele não tem sinopses nem palavras-chave.
- Alguns nomes brasileiros foram completados à mão no catálogo, inclusive de títulos dos grupos inéditos, sempre antes da medição. **Isso favorece o app.** Sem esses nomes, o certo em primeiro cai de 19 para 18 no grupo 1 e de 17 para 15 no grupo 2.
- O texto da tela foi lido pelo Windows, não pelo iPhone.
- As respostas certas foram anotadas por quem fez o teste, a partir da legenda, da tela e da fala, sem conferência de outra pessoa.
- No [DhgokBwpeS4](https://www.instagram.com/reel/DhgokBwpeS4/), a anotação errou: a legenda recomenda mesmo a série "The Kingdom", que o app salvou. O número oficial **não foi mudado** e conta como erro do app.
- O grupo 2 tem muitos perfis de plataformas e cinemas, com o nome na legenda. Por isso ele é mais fácil que o grupo 1.
- Cinco perfis aparecem nos dois grupos, com Reels diferentes. O perfil dos 109 antigos não foi guardado, então não dá para descartar repetição com eles.

## G. O que depende de você

1. **Chave do TMDB:** crie a chave gratuita e coloque em `C:\CineShelf\.env.local`, em uma linha `TMDB_TOKEN=sua-chave`. O Git ignora esse arquivo.
2. **Instalar a versão nova** no iPhone, pelo Wi-Fi, com o Sideloadly: `C:\CineShelf\artifacts\CineShelf-precisao-5.ipa`.
3. **Ligar o Apple Intelligence** e abrir **Ajustes → Teste da IA do iPhone** no CineShelf.
4. **Fazer o [roteiro de precisão](../TESTES.md#roteiro-de-precisão-no-iphone)**, de uns 40 minutos.

O passo 3 é o mais importante: ele decide se vale integrar a IA.

## H. Entrega

- **Branch:** `feat/precisao`, no repositório público. A `main` não foi alterada.
- **Código final do app:** commit `849d743`. Os envios seguintes só mudam documentos.
- **Relatórios:** commit `4087f7a`, conferido no GitHub. O envio seguinte só completa esta seção.
- **[Compilação do iPhone](https://github.com/benjabahia/CineShelf/actions/runs/52666573017):** `.ipa` gerado na segunda tentativa. Na primeira, o GitHub não conseguiu uma máquina. No computador, ele está em `artifacts/CineShelf-precisao-5.ipa`. Ainda não foi instalado.
- **Simulador do iPhone:** o app abre, e o link compartilhado chama o CineShelf. O teste para no aviso "Abrir com CineShelf?" e não exercita a identificação.
- **[Compilação do Android](https://github.com/benjabahia/CineShelf/actions/runs/52666592083):** APK gerado, em `artifacts/CineShelf-android-arm64-precisao.apk`. Não foi aberto em nenhum aparelho.
- **Conferência do envio:** nenhuma chave, transcrição, vídeo ou diagnóstico foi publicado.
- **Desligamento:** o comando `shutdown /s /t 60` é o último passo, depois deste envio. Este arquivo é salvo antes, então não comprova que o computador desligou.
