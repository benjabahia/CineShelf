# Linha de base

Medida em 29/12/2026, à noite, **antes de mudar qualquer regra** (algoritmo `2026.12.29-a`). Serve de ponto de partida para comparar as mudanças do [plano de precisão](../PLANO_PRECISAO.md).

## Com o que foi medido

| Parte | O que foi usado | Diferença para o iPhone |
| --- | --- | --- |
| Reels | Os 109 da primeira rodada, já usados para ajustar as regras | Resultado **otimista** |
| Regras, fila e banco | O mesmo código do app | Nenhuma |
| Texto da tela | Leitor de texto do Windows | O iPhone usa o Vision, da Apple |
| Fala | Whisper base, idioma automático | Mesmo modelo, outro processador |
| Catálogo | Cópia local, com nomes do Wikidata e da Wikipédia em português | **Não é o TMDB real** |

**O TMDB real não foi usado.** Falta a chave em `.env.local`, e só a pessoa dona da conta pode criá-la. A ferramenta já está pronta: com a chave no lugar, basta acrescentar `--tmdb` ao comando do fim da página.

O catálogo local tem cerca de 5.300 filmes e 860 séries com título brasileiro. Outros 44 nomes foram completados à mão, porque a resposta certa não estava lá. Isso favorece o app, e por isso a medição dos inéditos também foi feita sem esses nomes.

Estes números **não podem ser comparados com os da primeira rodada** (37 de 49 salvos certos): aquele catálogo era menor e tinha menos títulos disputando.

## Resultado

| Medida | Resultado |
| --- | --- |
| Certo em primeiro lugar, em Reels de um título | 37 de 49 (76%) |
| Certo entre as opções | 39 de 49 (80%) |
| Salvou sozinho o certo | 29 de 49 (59%) |
| Pediu confirmação, com o certo na lista | 10 de 49 (20%) |
| Não encontrou | 8 de 49 (16%) |
| **Salvou errado, em todos os Reels** | **4 de 109** |
| Acerto quando salva sozinho | 32 de 36 (89%) |
| Listas e montagens: títulos encontrados | 133 de 242 (55%) |
| Reels sem título em que sugeriu algo | 12 de 22 (55%) |

## Erro do app ou do catálogo?

- Dos 8 Reels de um título não encontrados, 1 tem o título fora do catálogo local. Os outros 7 são falhas do app.
- Nenhuma consulta falhou por serviço fora do ar, porque o catálogo é local.

## Os quatro salvamentos errados

| Reel | Salvou | O certo | Causa |
| --- | --- | --- | --- |
| [Dhd1qiiMfrW](https://www.instagram.com/reel/Dhd1qiiMfrW/) | Duna | Duna: Parte Três | A continuação só aparecia na tela |
| [De-O97eMvZQ](https://www.instagram.com/reel/De-O97eMvZQ/) | Return to Sender | (Des)encontro Perfeito | Leu outro filme no menu da Netflix |
| [DhBjwfoPvj-](https://www.instagram.com/reel/DhBjwfoPvj-/) | A Leste do Éden | Nenhum | Publicidade; a série só passava na TV |
| [DhbhL5tBuVB](https://www.instagram.com/reel/DhbhL5tBuVB/) | Pix | Nenhum | "Pix" também é nome de filme |

## Refazer

```powershell
npx tsx scripts/qa/evaluate.mts nome-da-rodada --detalhes
```
