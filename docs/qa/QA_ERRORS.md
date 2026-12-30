# Erros encontrados

Cada código tem um teste com o mesmo nome: E01 a E35 em `tests/screen.test.ts`, os demais em `tests/evidence.test.ts` e a correção em [QA_FIXES.md](QA_FIXES.md).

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

## Erros da missão de precisão (E36 a E51)

Os testes estão em `tests/evidence.test.ts`. E36 a E45 vieram dos 109 Reels antigos. E46 a E51 vieram do primeiro grupo inédito, **depois** de ele ser medido.

| Código | O que acontecia | Exemplo |
| --- | --- | --- |
| E36 | Um nome certo era trocado por outro parecido e mais famoso: "Zona de Interesse" virava "Pessoa de Interesse" | |
| E37 | Salvava "Duna" quando o Reel falava de "Duna: Parte Três" | |
| E38 | Um nome visto uma única vez na tela era salvo sozinho | [De-O97eMvZQ](https://www.instagram.com/reel/De-O97eMvZQ/) |
| E39 | Uma palavra fora do assunto, "Pix", era salva como filme | [DhbhL5tBuVB](https://www.instagram.com/reel/DhbhL5tBuVB/) |
| E40 | A legenda era um anúncio, e o título só aparecia no vídeo | [DhBjwfoPvj-](https://www.instagram.com/reel/DhBjwfoPvj-/) |
| E41 | O elenco na legenda não ajudava o nome visto na tela | [DhRAuWmMcb_](https://www.instagram.com/reel/DhRAuWmMcb_/) |
| E42 | Frases como "outra lista" e "primeiros episódios" confundiam a leitura | [DgDE64jsZ33](https://www.instagram.com/reel/DgDE64jsZ33/) |
| E43 | "Melhores e piores de 2026" não era visto como lista | [DfxDY_HMb77](https://www.instagram.com/reel/DfxDY_HMb77/) |
| E44 | Uma palavra curta e solta, "Me", virava título | [DdzGwRFBbvK](https://www.instagram.com/reel/DdzGwRFBbvK/) |
| E45 | "No esferato" não levava a "Nosferatu" | [Df0U1nPsJ7i](https://www.instagram.com/reel/Df0U1nPsJ7i/) |
| E46 | Um pedaço do nome ganhava do nome completo: "O Gângster" | [Dhd-j-AIVmb](https://www.instagram.com/reel/Dhd-j-AIVmb/) |
| E47 | O número da continuação era ignorado, inclusive em algarismo romano | [CptYAoOAnvh](https://www.instagram.com/reel/CptYAoOAnvh/) |
| E48 | O nome de uma pessoa, ouvido na fala, virava filme: "Paul" | [Dhi_lMSh1tD](https://www.instagram.com/reel/Dhi_lMSh1tD/) |
| E49 | O nome de outro filme, mostrado no vídeo, era salvo | [DOyUGgFEcOx](https://www.instagram.com/reel/DOyUGgFEcOx/) |
| E50 | "Menina de Ouro, um filme…" não era lido como apresentação | [Dhi8zLih_N3](https://www.instagram.com/reel/Dhi8zLih_N3/) |
| E51 | Duas obras parecidas na legenda, e a errada era salva | [DhOWQidT2GD](https://www.instagram.com/reel/DhOWQidT2GD/) |

## Erros vistos com as pistas do iPhone (E52 a E62)

Corrigidos na versão `2026.12.30-a`. Os testes estão em `tests/screen.test.ts`. O resultado está em [QA_IPHONE.md](QA_IPHONE.md).

| Código | O que acontecia | Exemplo |
| --- | --- | --- |
| E52 | O nome do canal, "@precisamosassistir", era lido como o convite "assistir…", e "PUMA" era salvo | [DdY7-S6A27o](https://www.instagram.com/reel/DdY7-S6A27o/) |
| E53 | "Ou o último paciente" na fala e "OÚLTIMO PACIENTE" na tela não levavam ao filme | [DhRVJQ0xozl](https://www.instagram.com/reel/DhRVJQ0xozl/) |
| E54 | Os cartazes e o "TOP 10" do catálogo de streaming ao fundo viravam sugestões e lista | [DhTluEgxsnT](https://www.instagram.com/reel/DhTluEgxsnT/) |
| E55 | Um lançamento ouvido errado não era reconhecido: a lista local só tinha títulos muito votados | [DhG1wdvy35Y](https://www.instagram.com/reel/DhG1wdvy35Y/) |
| E56 | "3. a revelação do plano do vilão", um tópico da conversa, virava filme | [DhG1wdvy35Y](https://www.instagram.com/reel/DhG1wdvy35Y/) |
| E57 | Cartazes com palavras empilhadas eram tratados como legenda animada e descartados | [DhWFv0gBNwG](https://www.instagram.com/reel/DhWFv0gBNwG/) |
| E58 | O iPhone lê "4." como "4%" e "Netflix" como "Nettix" | [DXz6DesPdXh](https://www.instagram.com/reel/DXz6DesPdXh/) e [DbjU29qOMRN](https://www.instagram.com/reel/DbjU29qOMRN/) |
| E59 | Entre dois filmes de mesmo nome, vencia o mais procurado, e não o da história contada | [DXz6DesPdXh](https://www.instagram.com/reel/DXz6DesPdXh/) |
| E60 | "Grey's Anatomy" ficava em dúvida com "Grey's Anatomy: B-Team" | [Da1Kn93t_AU](https://www.instagram.com/reel/Da1Kn93t_AU/) |
| E61 | Em uma lista completa, um nome só citado vinha marcado | [DhY0w4vhCku](https://www.instagram.com/reel/DhY0w4vhCku/) |
| E62 | "Do mesmo diretor de Seven, os sete crimes capitais": o subtítulo vinha marcado | [DhWFv0gBNwG](https://www.instagram.com/reel/DhWFv0gBNwG/) |

## O que ainda erra nos Reels inéditos

Nos dois grupos, 28 dos 64 Reels de um título não puseram o certo em primeiro na medição oficial. Em 21 deles o app precisou ir até a fala, em 5 parou na tela e em 2 parou na legenda. Os principais motivos:

| Motivo | Exemplo |
| --- | --- |
| O nome não é dito nem escrito; só a cena aparece | [DhgjVAVSV5_](https://www.instagram.com/reel/DhgjVAVSV5_/) |
| O nome está em uma hashtag ou frase que o app não aproveita | [DhghpsMl1zt](https://www.instagram.com/reel/DhghpsMl1zt/) |
| O nome aparece quebrado na tela | [Dhd2Am_T3Ti](https://www.instagram.com/reel/Dhd2Am_T3Ti/) |
| Existem duas obras com o mesmo nome | [DhiZyZIBNt2](https://www.instagram.com/reel/DhiZyZIBNt2/) |
| Falta no catálogo do teste | [Dhjh87gnSfT](https://www.instagram.com/reel/Dhjh87gnSfT/) |

A lista completa está em [QA_RESULTS.csv](QA_RESULTS.csv), na coluna `origem_do_erro`.
