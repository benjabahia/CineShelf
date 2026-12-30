# IA do iPhone comparada às regras

## Situação

**A IA funciona no iPhone, mas ainda não há Reels suficientes para decidir.** O primeiro teste em aparelho real foi em 30/12/2026, com 4 Reels diferentes: 2 listas de 5 filmes e 2 de um título.

| Medida | Só regras | Com a IA |
| --- | --- | --- |
| Certo em primeiro | 4 de 4 | 4 de 4 |
| Títulos certos encontrados | 9 de 12 | 10 de 12 |
| Salvou errado | 0 | 0 |

- A IA **leu** 11 dos 12 nomes. A conferência do app recusou 2 nomes certos e ligou outro ao filme errado de mesmo nome.
- Em um Reel em inglês, ela respondeu um nome que não existe. A conferência recusou.
- Levou de 2 a 12 segundos por Reel. Memória e bateria não foram medidas.
- Um dos 4 Reels já fazia parte dos 109 usados para ajustar as regras, o que favorece as regras.
- As respostas certas são as que a pessoa confirmou no app, completadas pela leitura das duas listas.

A IA **continua sem participar de nenhuma decisão**. O próximo passo é repetir o teste com uns 15 Reels variados.

O teste também mostrou dois erros de leitura que só acontecem no iPhone, ainda não corrigidos: "4." lido como "4%" esconde o item da lista, e "Netflix" lido como "Nettix" impede separar a plataforma do nome.

## O que já foi feito e verificado

| Parte | Verificação |
| --- | --- |
| Código nativo que chama o modelo da Apple | Compila no Xcode, no GitHub |
| Aparelho sem Apple Intelligence | O app continua só com as regras. Conferido no Mac do GitHub e em testes automáticos |
| Pedido enviado à IA e leitura da resposta | Testes automáticos, com respostas simuladas |
| Título que não está no Reel ou não existe no TMDB | É recusado. Testes automáticos |
| Título deduzido só pelo enredo | Nunca passa do limite de salvar. Testes automáticos |
| Texto longo demais para o modelo | Tenta de novo com metade. Testes automáticos |
| Qualidade das respostas em português | Vista em 4 Reels no iPhone |
| Tempo | De 2 a 12 segundos, em 4 Reels no iPhone |
| Memória e bateria | **Não verificadas** |

## Como fazer o teste no iPhone

1. Instale o `.ipa` novo ([INSTALACAO.md](../INSTALACAO.md)).
2. No iPhone, abra **Ajustes → Apple Intelligence e Siri** e ligue o Apple Intelligence. Espere o download do modelo.
3. No CineShelf, confira se há Reels em **Recebidos**. O teste usa até 20 deles.
4. Abra **Ajustes → Teste da IA do iPhone** e toque em **Comparar … Reels com a IA**. Deixe a tela aberta.
5. Se quiser, toque também em **Comparar também a transcrição da Apple**.
6. No fim, toque em **Exportar comparação** para guardar o resultado.

O teste não muda a estante e não envia nada sozinho.

## O que decide a integração

A IA só entra nas decisões se, nos mesmos Reels:

1. acertar mais títulos em primeiro lugar que as regras;
2. não causar nenhum salvamento errado a mais;
3. responder sem travar a tela.

Como 20 Reels são poucos, a primeira integração deve servir só para sugerir.
