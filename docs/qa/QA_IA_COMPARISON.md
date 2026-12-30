# IA do iPhone comparada às regras

## Situação

**A comparação ainda não tem resultado.** O modelo da Apple não roda no Windows, e o Mac do GitHub respondeu "aparelho não compatível". Só um iPhone com Apple Intelligence pode responder se a IA ajuda.

Por isso, a IA **não participa de nenhuma decisão do app**. O plano manda integrá-la só se superar as regras.

## O que já foi feito e verificado

| Parte | Verificação |
| --- | --- |
| Código nativo que chama o modelo da Apple | Compila no Xcode, no GitHub |
| Aparelho sem Apple Intelligence | O app continua só com as regras. Conferido no Mac do GitHub e em testes automáticos |
| Pedido enviado à IA e leitura da resposta | Testes automáticos, com respostas simuladas |
| Título que não está no Reel ou não existe no TMDB | É recusado. Testes automáticos |
| Título deduzido só pelo enredo | Nunca passa do limite de salvar. Testes automáticos |
| Texto longo demais para o modelo | Tenta de novo com metade. Testes automáticos |
| Qualidade das respostas em português | **Não verificada** |
| Tempo, memória e bateria | **Não verificados** |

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
