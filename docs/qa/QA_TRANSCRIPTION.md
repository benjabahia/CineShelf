# Testes de transcrição

Feitos em 29/12/2026, no computador, com os áudios reais dos 109 Reels. Os tempos servem para comparar os modelos entre si, **não para prever o iPhone**.

## Resumo

| Ideia | Decisão |
| --- | --- |
| Modelo maior (*small*, 190 MB) | Não entrou no app. Ganhou em 4 Reels de um título e perdeu em 2 |
| Português fixo | Não entrou. Continua a detecção automática |
| Comparação pelo som | Entrou, só para sugerir. Quase não mudou os números |
| Transcrição da Apple | Pronta para testar no iPhone. **Ainda sem resultado** |

## Modelo maior, só quando o atual não resolve

O *small* transcreveu de novo os 80 Reels sem conclusão. As regras eram as mesmas nos dois lados (`2026.12.29-b`).

| Medida | base (60 MB) | small nos inconclusivos (190 MB) |
| --- | --- | --- |
| Salvou sozinho o certo | 33 de 49 | 35 de 49 |
| Certo em primeiro lugar | 41 de 49 | 42 de 49 |
| Salvou errado | 0 | 0 |
| Títulos de listas encontrados | 108 de 146 | 111 de 146 |
| Reels sem título em que não sugeriu nada | 10 de 22 | 7 de 22 |

- **Melhorou:** "Tudo Pode Ser Visto", "(Des)encontro Perfeito", "Complô Contra a América" e "Harry Potter".
- **Piorou:** "Nosferatu" sumiu das opções, e "War" deixou de ser salvo sozinho.
- **Tempo:** cerca de 2 vezes o do base na placa de vídeo. Em um teste anterior, no processador, a diferença foi de 4 vezes.

A diferença de dois Reels é pequena demais para afirmar que o modelo maior é melhor. Ele também triplica o download e demora mais, e o iPhone só dá cerca de 30 segundos com o app fora da tela. Vale testar de novo quando houver tempos medidos no aparelho.

## Idioma

Dos 109 Reels, 106 têm áudio. A detecção automática encontrou 97 em português e 9 em outra língua: 6 em inglês, 2 em alemão e 1 em russo.

- Nenhum dos 9 era fala em português. A detecção não atrapalhou nenhum Reel brasileiro.
- Com o português fixo, o texto mudou em 11 Reels. Nos estrangeiros, o modelo inventou e repetiu frases.
- As medidas finais ficaram **iguais** com os dois modos.

## Comparação pelo som

"no esferato" passou a sugerir "Nosferatu". A comparação usa uma lista local de títulos conhecidos e nunca salva sozinha.

- Efeito nos 109 Reels: 1 título a mais em uma montagem, nenhum salvamento errado.
- "Nosferatu" já era achado pelo elenco citado. O som é uma segunda forma de chegar lá.
- A primeira versão levava 0,46 s por Reel no computador. Foi refeita para 0,05 s, com respostas idênticas, para não travar o celular.

## Transcrição da Apple

O código está pronto e compila. A tela **Ajustes → Teste da IA do iPhone** compara essa transcrição com a atual.

No Mac do GitHub, o sistema diz que o português do Brasil é aceito, mas o pacote de voz não baixou. Por isso **não há nenhum resultado**. O teste depende de um iPhone.
