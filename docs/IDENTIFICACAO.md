# Identificação de filmes e séries

Regras determinísticas, sem IA generativa e sem serviço pago. O TMDB é a única fonte de dados sobre títulos.

## De onde vêm as pistas

O Instagram costuma entregar **só o endereço** do Reel. Com ele não dá para saber o título: baixar o vídeo ou ler a legenda exigiria raspagem, que as regras da Meta proíbem. O app nunca tenta isso, nem pede login ou cookies. O que ele lê é o que você entrega:

| O que chega | O que o app faz |
| --- | --- |
| Texto junto com o link, ou legenda colada | Analisa na hora |
| **Print do Reel** compartilhado ou escolhido no app | Lê o texto da imagem no aparelho (OCR) |
| **Vídeo** ou gravação de tela | Lê o texto de alguns quadros; se não bastar, transcreve o áudio |
| Só o link | Guarda o link e pede um print, a legenda ou o nome |

Um Reel já conhecido é reconhecido só pelo link.

## Etapas

```
partilha ─► SQLite (o link é gravado antes de tudo)
             └► fila ─► Reel conhecido? ─► texto ─► OCR ─► áudio ─► TMDB ─► decisão
```

Cada etapa só roda se a anterior não bastou, e a tela e o histórico mostram apenas as que rodaram.

| Arquivo em `src/core/identify` | Função |
| --- | --- |
| `clues.ts` | Extrai pistas: títulos citados, ano, temporada, pessoas, temas, comparações |
| `lexicon.ts` | Vocabulário: temas em português → palavras-chave do TMDB, personagens, siglas |
| `score.ts` | Pontuação e limites |
| `identify.ts` | Consulta o TMDB e decide |
| `learning.ts` | Uso das correções |
| `queue.ts` | Fila persistente, tentativas, recuperação |
| `transcript.ts` | Opções do Whisper e limpeza da transcrição |
| `messages.ts` | Textos de estado e avisos |

### Contexto

Sem título explícito, o app combina ator ou direção, personagem e temas ("entra nos sonhos", "professor", "metanfetamina"). Procura no TMDB obras ligadas a essas pistas e confere cada uma com elenco, sinopse e palavras-chave. Temas fora do vocabulário de `lexicon.ts` não são reconhecidos.

## Decisão

| Confiança | Resultado |
| --- | --- |
| Alta: 0,86 ou mais, com folga de 0,08 sobre a segunda opção | Salva sozinho e avisa. "Não é este" desfaz |
| Média ou baixa: de 0,50 a 0,86 | Mostra opções com pôster, nome e ano |
| Abaixo de 0,50 | "Não identificado": guarda o link e oferece busca, print, legenda e nova tentativa |
| Vários títulos apresentados | Lista para marcar. Todos recebem o mesmo link |

Um título citado só como comparação ("melhor que Matrix") aparece à parte, desmarcado.

### Como os limites foram escolhidos

`npm run calibrate` mede acertos e erros em 59 textos de `tests/corpus.ts`, com um **TMDB simulado**. Para textos de um título só:

| Limite | Salvos certos | Salvos errados |
| --- | --- | --- |
| 0,76 a 0,80 | 34 | 2 |
| 0,84 | 34 | 0 |
| 0,88 | 29 | 0 |
| 0,92 | 15 | 0 |

0,86 fica logo acima do ponto em que os erros somem. Vinte dos textos foram escritos à parte e medidos antes de qualquer ajuste por causa deles: 19 acertos em 20. **Isso não é uma taxa de acerto com Reels reais**, que são mais variados e disputam com o catálogo inteiro do TMDB.

## Áudio

[whisper.cpp](https://github.com/ggml-org/whisper.cpp) por [whisper.rn](https://github.com/mybigday/whisper.rn), ambos MIT, rodando no aparelho. O modelo é opcional e baixado em **Ajustes → Ouvir os vídeos**: 60 MB do repositório oficial, com o SHA-256 conferido. São ouvidos no máximo 3 minutos de cada vídeo.

Comparação com `npm run bench:speech`, usando dez áudios gerados pelas vozes do Windows:

| Áudio | tiny (32 MB) | **base (60 MB)** | small (190 MB) |
| --- | --- | --- | --- |
| Título em português | Título certo, frase com erros | Certo | Certo |
| Com ruído | Perdeu o título | Certo | Certo |
| Com música | Título certo, frase com erros | Certo | Certo |
| Fala rápida | Certo | Perdeu "Ilha do Medo" | Certo |
| Lista de três | Certa | "Plube da Luta", ainda reconhecido | Certa |
| Inglês | Certo | Certo | Certo |
| Sem fala e silêncio | Vazio, como deve ser | Vazio, como deve ser | Vazio, como deve ser |
| Arquivo inválido | Recusado | Recusado | Recusado |

O base levou cerca do dobro do tempo do tiny, e o small, cerca de quatro vezes o do base. O small acertou mais, mas o iOS só dá uns 30 segundos fora da tela, então o base é o equilíbrio escolhido. Os tempos foram medidos em um PC ocupado: servem para comparar os modelos, não para prever o celular. Voz sintética é mais fácil que a de um Reel.

## Imagem

- **iPhone**: Vision, da Apple. Já vem no sistema.
- **Android**: ML Kit Text Recognition, com o modelo embutido no app. Gratuito e sem internet.

Horário, curtidas, "Seguir" e outros textos da tela do Instagram são descartados.

## Fila e segundo plano

- Uma partilha por vez. O estado fica no SQLite: se o app fechar no meio, a análise recomeça.
- Falhas são repetidas após 15 s, 1 min e 5 min, até 4 tentativas. Falta de internet ou de chave não gasta tentativas.
- **iPhone**: a extensão abre o app, e a análise roda nele. Ao sair do app, o iOS concede em geral cerca de 30 segundos; o que faltar continua na próxima abertura. Não existe processamento garantido com o app fechado, e ele não é prometido.
- **Android**: funciona do mesmo modo; o sistema pode encerrar o app.
- Os avisos são locais. Só aparecem se a análise terminar com o app fora da tela e a permissão tiver sido dada.

## Aprendizado com correções

- Uma correção vira **sugestão** em textos parecidos. Só duas correções iguais, vindas de Reels diferentes, permitem salvar sozinho.
- Ficam só neste aparelho. Não entram no backup nem nas bibliotecas compartilhadas.
- Podem ser vistas e apagadas em **Recebidos → Suas correções**.

## Privacidade

Áudio, imagem e transcrição não saem do aparelho. O TMDB recebe apenas os termos pesquisados. A cópia do vídeo ou print é apagada quando o Reel é resolvido.
