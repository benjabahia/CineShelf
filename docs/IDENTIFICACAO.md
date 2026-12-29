# Identificação de filmes e séries

Regras determinísticas, sem IA generativa e sem serviço pago. O TMDB é a única fonte de dados sobre títulos.

## De onde vêm as pistas

O Instagram costuma entregar **só o endereço** do Reel. Com ele, o app abre a página de incorporação (`/reel/<código>/embed/captioned/`), a mesma que outros sites exibem, e segue nesta ordem até ter certeza:

1. **Legenda** do Reel.
2. **Tela**: baixa o vídeo e lê o texto de até 12 quadros. Sem vídeo liberado, lê a capa.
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
| `score.ts` | Pontuação e limites |
| `identify.ts` | Consulta o TMDB e decide |
| `learning.ts` | Uso das correções |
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

Em 29/12/2026, no computador, 14 Reels públicos de três perfis brasileiros foram abertos só pelo link, sem login. Legenda real, vídeo real, áudio transcrito com o mesmo Whisper do app.

| Tipo | Resultado |
| --- | --- |
| Reel sobre um título (6) | 5 salvos sozinhos, só pela legenda; 1 apareceu para confirmar |
| Listas e coletâneas (8, com 51 títulos) | 21 encontrados, 16 já marcados, 1 marcado errado |

Como ler esses números:

- As regras foram **ajustadas com esses mesmos Reels**. Com outros, o resultado pode ser pior.
- No lugar do TMDB foi usado um catálogo de 52 mil títulos do Wikidata, com 15 completados à mão. Nomes brasileiros que faltam nele contam como não encontrados.
- A leitura da tela usou o OCR do Windows, não o Vision.
- Dos 20 Reels em vídeo abertos no dia, o Instagram liberou o vídeo de 18. Os outros 2 deram só legenda e capa.

Um 15º Reel, enviado depois por quem usa o app, mostrou um erro real: salvou "Um Contratempo", citado como comparação, no lugar de "Em Nome do Outro", dito só no fim. No iPhone apareceu um segundo erro: a fala diz "Em Nome do Outro", mas o TMDB cadastra "Em Nome de Outro", e a busca não achava. O catálogo substituto tinha o nome digitado à mão e escondia isso. Os dois foram corrigidos em 29/12/2026 e estão nos testes; os números acima não mudaram.

Limite conhecido: o código nativo lê os 12 **primeiros** quadros diferentes, o que em vídeos movimentados cobre só o começo. Com quadros espalhados pelo vídeo todo, no mesmo teste, seriam 26 já marcados no total, em vez de 22. A correção exige recompilar o app no Xcode.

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

Áudio, imagem e transcrição não saem do aparelho. O Instagram recebe um pedido anônimo da página e do vídeo do Reel. O TMDB recebe apenas os termos pesquisados. O vídeo baixado pelo app é apagado ao fim da análise. A cópia do vídeo ou print é apagada quando o Reel é resolvido.
