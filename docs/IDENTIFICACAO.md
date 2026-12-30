# Identificação de filmes e séries

Regras determinísticas, sem serviço pago. A IA do iPhone existe só em uma [tela de teste](#ia-do-iphone-em-teste) e não participa das decisões. O TMDB é a única fonte de dados sobre títulos.

## De onde vêm as pistas

O Instagram costuma entregar **só o endereço** do Reel. Com ele, o app abre a página de incorporação (`/reel/<código>/embed/captioned/`), a mesma que outros sites exibem, e segue nesta ordem até ter certeza:

1. **Legenda** do Reel.
2. **Tela**: baixa o vídeo e lê o texto de até 40 quadros espalhados do começo ao fim. Sem vídeo liberado, lê a capa.
3. **Áudio**: transcreve até 3 minutos. Na primeira vez, baixa o modelo de voz (60 MB). Um título que só apareceu na tela não encerra a busca: o áudio sempre confere, porque pode ser um filme citado antes da recomendação.

Limites que o app respeita:

- Só Reels públicos que você compartilhou, um por vez.
- Sem senha, sem cookies e sem contornar bloqueio. Se o Instagram pedir login, o app para e avisa.
- O vídeo fica no aparelho só durante a análise.
- As regras da Meta não permitem essa leitura automática. O recurso é para uso pessoal, pode quebrar quando a página mudar e pode ser bloqueado.

Print, vídeo, gravação de tela e texto colado continuam aceitos e passam pelas mesmas etapas.

Um Reel já conhecido é reconhecido só pelo link.

## Etapas

```
partilha ─► SQLite (o link é gravado antes de tudo)
             └► fila ─► Reel conhecido? ─► legenda ─► vídeo ─► tela ─► áudio ─► TMDB ─► decisão
```

Cada etapa só roda se a anterior não bastou, e a tela e o histórico mostram apenas as que rodaram.

| Arquivo em `src/core/identify` | Função |
| --- | --- |
| `clues.ts` | Extrai pistas: títulos citados, ano, temporada, pessoas, temas, comparações |
| `lexicon.ts` | Vocabulário: temas em português → palavras-chave do TMDB, personagens, siglas |
| `screen.ts` | Lê a tela quadro a quadro: destaque, listas numeradas, cenário e fala escrita |
| `score.ts` | Pontuação e limites |
| `identify.ts` | Consulta o TMDB e decide |
| `learning.ts` | Uso das correções |
| `mistakes.ts` | Tipo de cada erro corrigido, e se ele voltou |
| `phonetic.ts` | Nomes que soam parecido na fala |
| `trace.ts` | Registro de cada etapa, para o diagnóstico. Guarda a versão das regras |
| `ai.ts`, `lab.ts` | Leitura pela IA do iPhone e comparação com as regras |
| `queue.ts` | Fila persistente, tentativas, recuperação |
| `transcript.ts` | Opções do Whisper e limpeza da transcrição |
| `../share/reel-page.ts` | Leitura da página pública do Reel |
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

### Nota alta não basta para salvar

Para salvar sozinho, o título também precisa de uma confirmação: o Reel apresentar a obra pelo nome, o nome aparecer em duas fontes, alguém do elenco ser citado ou o nome estar claro na legenda. Sem isso, o app pergunta.

O app também pergunta quando:

- o nome foi lido só uma vez na tela, sem destaque;
- o assunto não é cinema, ou a legenda é publicidade e não cita a obra;
- a legenda fala de uma continuação e o achado é o primeiro filme;
- o nome é uma palavra só, ouvida na fala, que pode ser de uma pessoa;
- outra obra tem o nome inteiro na legenda.

Quando o nome completo está no Reel, ele vence o pedaço: "O Gângster, o Policial e o Diabo" ganha de "O Gângster".

Se a legenda cita alguém do elenco e um filme dessa pessoa aparece no Reel, isso vale como confirmação.

Nomes que apenas **soam** parecido na fala ("no esferato", "Nosferatu") viram sugestão e nunca são salvos sozinhos.

Um título citado só como comparação ("melhor que Matrix") aparece à parte, desmarcado. Isso vale também quando a frase quebra em duas linhas na tela, ou quando o mesmo filme é lido com grafias diferentes.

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

## Teste com Reels reais

Em 29/12/2026, 109 Reels públicos passaram pela fila do app no computador, com legenda, quadros e áudio reais.

| Reels sobre um título | Salvou sozinho o certo | Certo em primeiro | Salvou errado |
| --- | --- | --- | --- |
| Nunca vistos, código congelado (19) | 26% | 58% | 2 |
| Todos, versão final (49) | 76% | 90% | 0 |

A segunda linha é otimista: esses Reels serviram para ajustar as regras. O teste usou o OCR do Windows e um catálogo do Wikidata no lugar do TMDB. Detalhes, ressalvas e resultado de cada Reel em [qa/QA_FINAL_REPORT.md](qa/QA_FINAL_REPORT.md).

Limites conhecidos: nomes só falados que a transcrição escreve errado, e montagens rápidas com muitos pôsteres.

## IA do iPhone, em teste

O app sabe pedir ao modelo da Apple que leia o Reel, tudo no aparelho. Por enquanto isso só acontece em **Ajustes → Teste da IA do iPhone**, que compara a resposta com a das regras sem mudar a estante.

A IA não pode inventar: o título precisa estar no Reel e existir no TMDB. O que ela deduz só pelo enredo nunca chega ao limite de salvar. Situação e roteiro em [qa/QA_IA_COMPARISON.md](qa/QA_IA_COMPARISON.md).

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
- Cada correção guarda o título errado, o certo, as evidências, o tipo do erro, o perfil do Reel e a versão das regras. A tela mostra quais tipos se repetem e quais voltaram.
- Nenhuma regra muda sozinha por causa disso.

## Privacidade

Áudio, imagem e transcrição não saem do aparelho, a menos que a pessoa toque em **Exportar diagnóstico** e confirme. O Instagram recebe um pedido anônimo da página e do vídeo do Reel. O TMDB recebe apenas os termos pesquisados. O vídeo baixado pelo app é apagado ao fim da análise. A cópia do vídeo ou print é apagada quando o Reel é resolvido.
