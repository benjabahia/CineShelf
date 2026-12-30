# Plano para melhorar a identificação

Escrito em 29/12/2026 e executado na mesma noite. As seções 1 a 7 são o plano original, com os números daquele momento.

## Situação depois da execução

| Ideia | Situação |
| --- | --- |
| 1. TMDB real e diagnóstico | Diagnóstico pronto. [Medição com o TMDB real](qa/QA_TMDB_REAL.md) feita em 30/12/2026: 55% em primeiro, e quase todos os erros são do app |
| 2. IA do iPhone | Pronta para comparar em **Ajustes → Teste da IA do iPhone**. Rodou em 4 Reels no iPhone: [promissora em listas](qa/QA_IA_COMPARISON.md), ainda sem prova. Não participa de nenhuma decisão |
| 3. Transcrição | Som entrou, só para sugerir. Modelo maior e português fixo foram medidos e não entraram. A da Apple depende do iPhone |
| 4. Salvar com segurança | Entrou: salvar sozinho agora exige confirmação |
| 5. Aprender com o uso | Entrou: cada correção registra o tipo de erro no aparelho |

| Medida, em 96 Reels nunca vistos | Resultado | Meta |
| --- | --- | --- |
| Certo em primeiro, um título (64) | 56% | 90% |
| Certo quando salva sozinho | 18 de 25 (72%) | 98% |
| Salva o certo sozinho, um título | 28% | |

**As metas não foram atingidas.** O caminho mais promissor continua sendo a IA do iPhone, porque a maioria dos erros está nos Reels em que o nome só aparece no vídeo. Detalhes no [relatório final](qa/QA_FINAL_REPORT.md).

## Resumo

- O app funciona só com o link do Reel, mas ainda erra muito em Reels que nunca viu: salvou o título certo sozinho em **5 de 19 (26%)**.
- Nesses 19, o título certo ficou em primeiro lugar em 11 (58%). Salvar com menos exigência, portanto, não basta: o app precisa **entender melhor o Reel**.
- A principal aposta é usar a **IA que já vem no iPhone**, grátis e sem enviar dados. O TMDB continua conferindo tudo.
- Antes disso, é preciso medir com o TMDB real. O teste atual usou um catálogo improvisado.

**Decisão tomada em 29/12/2026:** a IA do iPhone foi aceita, desde que rode só no aparelho.

## 1. Situação atual

### O que o app faz

O CineShelf guarda filmes e séries recomendados em Reels do Instagram. A pessoa compartilha o link, e o app procura o título nesta ordem:

1. **Legenda** do Reel.
2. **Tela**: texto de até 40 quadros do vídeo.
3. **Áudio**: até 3 minutos de fala, transcritos no aparelho.
4. **TMDB**: confere se o título existe e traz pôster, ano e detalhes.

Com confiança de 0,86 ou mais, e folga sobre a segunda opção, ele salva sozinho. Abaixo disso, mostra opções. Os detalhes estão em [IDENTIFICACAO.md](IDENTIFICACAO.md).

### O que já funciona

- A versão 4 foi instalada no iPhone pelo Wi-Fi, sem depender do cabo.
- Os 164 testes automáticos passam.
- 35 tipos de erro vistos em Reels reais foram corrigidos, cada um com um teste.

### O que ainda não sabemos

- **A taxa de acerto no iPhone.** Os 109 Reels foram testados no computador, com outro leitor de tela e sem o TMDB real.
- **Se a leitura de 40 quadros funciona bem no iPhone**, principalmente em listas do tipo "top 10".

## 2. Onde o app erra

### Reels nunca vistos

São 19 Reels sobre um único título, medidos antes de qualquer correção feita por causa deles:

| Resultado | Reels | Parte |
| --- | --- | --- |
| Salvou o certo sozinho | 5 | 26% |
| Pôs o certo em primeiro, mas pediu confirmação | 6 | 32% |
| Mostrou o certo, mas não em primeiro | 3 | 16% |
| Não encontrou | 4 | 21% |
| Salvou o título errado | 1 | 5% |

**O que isso mostra:** mesmo salvando sempre a primeira opção, o app chegaria a 58%. Os outros 42% dependem de entender melhor o Reel ou de encontrar o título no catálogo.

Depois das correções, os mesmos 19 passaram a ter 12 salvos certos, 4 em primeiro lugar e 3 não encontrados. Esse número é **otimista**, porque as regras foram ajustadas olhando para eles.

### Causas principais

| Causa | Exemplo |
| --- | --- |
| Cada jeito de falar exige uma regra nova | "Já te falo o nome", "ele se chama…" |
| O app confunde o recomendado com o citado | Salvou "Corra!", citado só por causa do diretor |
| A transcrição erra nomes | "Nosferatu" virou "no esferato" |
| O nome do filme não aparece em lugar nenhum | Só o enredo e os personagens são contados |
| Muitos pôsteres pequenos e rápidos | Montagens: 39 de 98 títulos encontrados |

## 3. Ideias, em ordem de execução

| Ordem | Ideia | Impacto esperado | Esforço | Custo |
| --- | --- | --- | --- | --- |
| 1 | Medir com o TMDB real e dados do iPhone | Médio; torna as outras medições confiáveis | Baixo | Grátis |
| 2 | IA do próprio iPhone | **Alto** | Alto | Grátis |
| 3 | Transcrição melhor | Médio | Médio | Grátis |
| 4 | Salvar sozinho com mais segurança | Médio | Baixo | Grátis |
| 5 | Aprender com o uso | Cresce com o tempo | Médio | Grátis |

O impacto é uma estimativa. Só a medição de cada etapa confirma.

### Ideia 1: medir com o TMDB real e dados do iPhone

**Problema:** o teste usou 52 mil títulos do Wikidata. Faltavam nomes, e alguns foram completados à mão. Não dá para separar erro do app de falha do catálogo.

**O que fazer:**
- Usar uma chave gratuita do TMDB no computador, no arquivo `.env.local`, que o Git ignora. Quem coloca a chave é o dono da conta.
- Criar no app um botão **Exportar diagnóstico**, com a legenda, o texto da tela, a transcrição e as opções encontradas em cada Reel. A pessoa decide quando exportar.
- Repetir a medição antes de mudar qualquer regra.

**Cuidado:** a chave não pode ir para o GitHub, e o diagnóstico também não, porque contém textos dos Reels. O repositório é público.

### Ideia 2: usar a IA do próprio iPhone

**Problema:** as regras fixas só entendem as frases previstas.

**O que fazer:** entregar legenda, tela e fala ao modelo da Apple (*Foundation Models*) e pedir uma resposta organizada:
- qual título está sendo recomendado;
- quais são só citados ou comparados;
- se é uma lista;
- ano, atores e enredo, quando o nome não aparece.

Exemplo:

> **Reel:** "Se você gostou de Corra!, precisa ver esse. O nome é Nós."
>
> **Resposta esperada:** recomendado: *Nós*. Só citado: *Corra!*

**Como evitar nomes inventados:**
1. O título precisa existir no TMDB.
2. Ele precisa aparecer na legenda, na tela ou na fala, mesmo com grafia parecida.
3. Se a IA só deduziu o título pelo enredo, o app mostra como opção e nunca salva sozinho.
4. As regras atuais continuam valendo e servem de reserva quando a IA não estiver disponível.

**O que já foi confirmado:** a Apple lista português entre os idiomas e inclui os modelos a partir do iPhone 16, além do iPhone 15 Pro e 15 Pro Max.

**Limitações:**
- O Apple Intelligence precisa estar ligado e pode ocupar até 8 GB no iPhone, ou até 14 GB nos modelos Pro mais novos.
- O modelo aceita pouco texto por vez, então será preciso resumir as pistas.
- Exige código nativo e compilação no GitHub, que levou de 15 a 30 minutos nas últimas vezes.
- Não roda no Windows. O teste de verdade será no iPhone.
- Não existe no Android nem em iPhones mais antigos, que continuariam só com as regras.

**Primeiro passo:** um protótipo pequeno, com os textos de uns 20 Reels já conhecidos. Se não superar as regras atuais, a ideia para aí.

### Ideia 3: melhorar a transcrição

**Problema:** se o nome é só falado e sai errado, o resto do app não tem como acertar.

**O que testar, uma mudança por vez:**
- **Modelo de voz maior:** o *small* tem 190 MB, contra 60 MB do atual. Acertou mais nos testes, mas levou cerca de quatro vezes o tempo. Poderia rodar só quando o modelo atual não resolver.
- **Comparação pelo som:** aproximar "no esferato" de "Nosferatu" e procurar no TMDB.
- **Idioma:** hoje a detecção é automática. Vale testar o português fixo, com cuidado para não piorar nomes em inglês.
- **Transcrição da Apple:** comparar com a atual. O suporte ao português do Brasil ainda precisa ser confirmado no aparelho.

**Cuidado:** a comparação pelo som pode aproximar filmes errados. Sozinha, ela só deve gerar opções.

### Ideia 4: salvar sozinho com mais segurança

**Problema:** em 6 dos 19 Reels, o app acertou, mas ficou na dúvida.

**O que fazer:**
- Aumentar a confiança quando legenda, tela e fala apontam o mesmo título.
- Aumentar também quando ano, ator ou diretor citados batem com o TMDB.
- Diminuir quando existem várias obras com o mesmo nome e nada as diferencia.

**O que não fazer:** apenas baixar o limite de 0,86. No teste de calibração, limites de 0,76 a 0,80 já salvaram dois títulos errados.

### Ideia 5: aprender com o uso

**Problema:** corrigir com poucos Reels faz o app decorar aqueles casos.

**O que fazer:**
- Usar o **Não é este** e o diagnóstico exportado para achar os erros mais comuns.
- Transformar cada erro em um teste automático.
- Observar padrões por perfil, como um criador que sempre põe o título na primeira linha.

## 4. Metas

| Medida | Hoje, em Reels nunca vistos | Meta |
| --- | --- | --- |
| Título certo em primeiro lugar | 58% | 90% ou mais |
| Quando salva sozinho, está certo | 5 de 6; houve outro erro em um Reel sem título | 98% ou mais |
| Salva o certo sozinho | 26% | O máximo possível sem quebrar a meta anterior |

**90% é um objetivo, não uma promessa.** Alguns Reels nunca dizem nem mostram o nome do filme.

A segunda meta vem antes da terceira: pedir confirmação incomoda menos do que encher a estante de filmes errados.

## 5. Como medir sem se enganar

1. Separar uns 60 Reels nunca usados, de perfis variados.
2. Anotar a resposta certa **antes** de rodar o app.
3. Guardar esse grupo para o fim e não corrigir nada olhando para ele.
4. Durante o trabalho, usar os 109 Reels antigos para conferir se algo piorou.
5. Medir cada ideia separadamente e descartar a que não ajudar.

Com 30 Reels, um resultado de 90% teria margem de uns 11 pontos para mais ou para menos. Com 60, ela cai para uns 8. Para comprovar 98% ao salvar sozinho, será preciso juntar mais resultados com o uso.

## 6. Próximos passos

1. **Quem usa o app:** testar a versão 4 no iPhone com o [roteiro](TESTES.md#roteiro-do-iphone), começando por um título na legenda, um só falado e um "top 10".
2. **Quem usa o app:** decidir se aceita a IA do iPhone e, se aceitar, conferir se o Apple Intelligence está ligado.
3. **Quem usa o app:** criar a chave gratuita do TMDB para o computador e começar a separar os 60 Reels.
4. **Desenvolvimento:** repetir a medição com o TMDB real.
5. **Desenvolvimento:** fazer o protótipo da IA e comparar com as regras atuais.
6. **Desenvolvimento:** melhorar a transcrição e depois a confiança.
7. **Todos:** fazer a medição final com os 60 Reels guardados.

## 7. Regras que continuam valendo

- Nenhum serviço pago e nenhuma cobrança automática.
- Áudio, imagem e transcrição não saem do aparelho, a menos que a pessoa exporte o diagnóstico.
- Só Reels públicos compartilhados pela pessoa, sem senha, sem cookies e sem contornar bloqueios.
- Nenhuma chave ou senha no código ou no GitHub.
- Nada é dado como pronto sem ter sido testado.

## Fontes

- Resultados: [relatório final](qa/QA_FINAL_REPORT.md), [erros](qa/QA_ERRORS.md) e [resultado por Reel](qa/QA_RESULTS.csv).
- [Apple: aparelhos, idiomas e espaço do Apple Intelligence](https://support.apple.com/en-us/121115)
- [Apple: idiomas no Foundation Models](https://developer.apple.com/documentation/foundationmodels/supporting-languages-and-locales-with-foundation-models)
- [Apple: limite de texto do modelo](https://developer.apple.com/documentation/technotes/tn3193-managing-the-on-device-foundation-model-s-context-window)
- [TMDB: uso gratuito não comercial](https://developer.themoviedb.org/docs/faq)
