# IA do iPhone comparada às regras

## Situação

**A IA não entra no app.** Em 30/12/2026 ela rodou no iPhone em 17 Reels diferentes e não acertou mais que as regras em primeiro lugar.

| Medida | Só regras | Com a IA |
| --- | --- | --- |
| No teste do iPhone, com as regras antigas: certo em primeiro (10 de um título) | 7 | 7 |
| Salvou errado | 1 | 0 |
| Com as regras corrigidas: certo em primeiro | 10 | 9 |
| Salvou sozinho o certo | 9 | 8 |
| Títulos achados nas listas (33) | 32 | 31 |

- As linhas com as regras corrigidas usam a resposta que a IA já tinha dado, sem rodá-la de novo.
- Com as regras antigas, a IA evitou um salvamento errado e achou um título de lista a mais. As regras novas já fazem as duas coisas.
- Com as regras novas, ela atrapalha: põe "Os Vingadores", de 1961, na frente de "Vingadores: Doutor Destino".
- As regras foram corrigidas vendo estes Reels, o que as favorece. Vale repetir a comparação com Reels novos.

A tela de teste continua no app, e a IA continua sem participar de nenhuma decisão.

## O que já foi feito e verificado

| Parte | Verificação |
| --- | --- |
| Código nativo que chama o modelo da Apple | Compila no Xcode, no GitHub |
| Aparelho sem Apple Intelligence | O app continua só com as regras. Conferido no Mac do GitHub e em testes automáticos |
| Pedido enviado à IA e leitura da resposta | Testes automáticos, com respostas simuladas |
| Título que não está no Reel ou não existe no TMDB | É recusado. Testes automáticos |
| Título deduzido só pelo enredo | Nunca passa do limite de salvar. Testes automáticos |
| Texto longo demais para o modelo | Tenta de novo com metade. Testes automáticos |
| Qualidade das respostas em português | Vista em 17 Reels no iPhone |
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
