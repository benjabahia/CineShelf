# Erros encontrados

Cada código tem um teste com o mesmo nome em `tests/screen.test.ts` e a correção em [QA_FIXES.md](QA_FIXES.md).

| Código | O que acontecia | Causa | Exemplo |
| --- | --- | --- | --- |
| E01 | Capas de outros vídeos viravam sugestão | A grade do perfil era lida como texto do Reel | |
| E02 | Placas e quadros na parede viravam título | O cenário fixo não era separado do conteúdo | |
| E03 | Pôster visto de relance tinha peso demais | Todo texto em destaque valia o mesmo | |
| E04 | Listas numeradas saíam incompletas ou trocadas | Só os 12 primeiros quadros eram lidos, sem ordem | |
| E05 | Lista com um nome lido salvava só esse nome | O total anunciado era ignorado | |
| E06 | Listas em duas colunas misturavam nomes | Número e nome chegavam em linhas separadas | |
| E07 | Nome destacado se perdia na fala escrita | Quebra em duas linhas e falta de noção de destaque | |
| E08 | Obra errada entre as de mesmo nome | O título original mostrado embaixo era ignorado | |
| E09 | Título com a plataforma embaixo não contava | O padrão não era reconhecido | |
| E10 | Obra citada vencia a apresentada | "Ele se chama X" valia o mesmo que uma citação | |
| E11 | Continuação errada era salva | "Rocky" e "Rocky 2" pareciam iguais | |
| E12 | "Parte 3" não achava "Parte Três" | Número escrito de outro jeito | [Dhd1qiiMfrW](https://www.instagram.com/reel/Dhd1qiiMfrW/) |
| E13 | "Vingadores: Doomsday" não era achado | Metade em português, metade no original | [Dg--nW1vscd](https://www.instagram.com/reel/Dg--nW1vscd/) |
| E14 | "#BladeRunner2099" não virava título | 2099 era tratado como ano | [DgbDnWtMiwC](https://www.instagram.com/reel/DgbDnWtMiwC/) |
| E15 | Recomendação falada no fim se perdia | "Assista a…" não era reconhecido | [DekgJmOsNcY](https://www.instagram.com/reel/DekgJmOsNcY/) |
| E16 | Reel de um filme tratado como lista | "Estou montando um top 10" era lido como anúncio | |
| E17 | Receita e viagem viravam filme | Lugar e marca soltos na conversa | |
| E18 | Tipo errado, filme ou série | "Dicas de filmes e séries" contava como tipo | |
| E19 | Nome que entra no meio do vídeo se perdia | Era confundido com cenário | |
| E20 | Contagem regressiva saía incompleta | "9º)" era lido como "90)" | |
| E21 | Item da lista quebrado em duas linhas | Cada linha virava um nome | |
| E22 | Hashtag de lançamento ignorada | O padrão não era reconhecido | |
| E23 | **Salvou "Corra!"**, citado só pelo diretor | "O diretor de X" não era comparação | |
| E24 | Elogio tratado como comparação | "Tão certeira quanto X" | [De4ML9hMkvM](https://www.instagram.com/reel/De4ML9hMkvM/) |
| E25 | Nome revelado no fim se perdia | "Já te falo o nome" não era usado | [DfQRqf4MrSo](https://www.instagram.com/reel/DfQRqf4MrSo/) |
| E26 | Nome entre aspas em duas linhas | As aspas eram lidas linha a linha | [Dc1x-FKhMIW](https://www.instagram.com/reel/Dc1x-FKhMIW/) |
| E27 | Pôster com números virava lista | Bastavam números soltos | |
| E28 | "#tudopodeservisto" não era separada | Sem maiúsculas, não havia onde cortar | [Dg3YWgaMWe1](https://www.instagram.com/reel/Dg3YWgaMWe1/) |
| E29 | Patrocinador virava título | A marca também é nome de filme | |
| E30 | **Salvou "Laura"**, personagem de uma história | Legenda animada, uma palavra em maiúsculas por vez | [Dhb0SCfR6qP](https://www.instagram.com/reel/Dhb0SCfR6qP/) |
| E31 | "X na Netflix, Y na Apple TV" não era lista | Lista falada sem número | [DhOd1ERBlVv](https://www.instagram.com/reel/DhOd1ERBlVv/) |
| E32 | Palpites sem relação eram mostrados | Bastava uma palavra em comum | |
| E33 | Lista anunciada na legenda salvava um só | "Esse filme" pesava mais que o anúncio | [DhLD_kmvqRD](https://www.instagram.com/reel/DhLD_kmvqRD/) |
| E34 | Filme do mesmo diretor vinha marcado | A hashtag repetia o nome fora da comparação | [DhTKVe6ijn_](https://www.instagram.com/reel/DhTKVe6ijn_/) |
| E35 | Título em 'aspas simples' ignorado | Só as aspas duplas eram lidas | [DhbT97tBao6](https://www.instagram.com/reel/DhbT97tBao6/) |

## Erros que continuam

| Reel | O que acontece |
| --- | --- |
| [Df0U1nPsJ7i](https://www.instagram.com/reel/Df0U1nPsJ7i/) | "Nosferatu" só é falado, e a transcrição escreve "no esferato" |
| [Dcb9IEePhz4](https://www.instagram.com/reel/Dcb9IEePhz4/) | "Key & Peele" não é encontrado |
| [DhRAuWmMcb_](https://www.instagram.com/reel/DhRAuWmMcb_/) | O nome do filme não é dito nem escrito; só o enredo e os personagens |
| [DhWc2JjxdUu](https://www.instagram.com/reel/DhWc2JjxdUu/) | "Feliz Natal", a saudação, aparece marcada como filme na lista. Não é salva sozinha |
| [DgqYSp_v6zs](https://www.instagram.com/reel/DgqYSp_v6zs/) | Uma série aparece marcada sem ser assunto do vídeo |
| [DgBQR4KMGwB](https://www.instagram.com/reel/DgBQR4KMGwB/) | Montagem com 12 filmes; salva só 1, que está certo |
| Montagens rápidas e jogos de adivinhar | Muitos pôsteres pequenos, sem nome legível: 39 de 98 títulos |
