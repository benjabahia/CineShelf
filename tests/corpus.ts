import type { SourceKind } from '../src/core/identify/clues';

/**
 * Textos escritos para o projeto, no estilo de legendas, falas e telas de Reels, com a resposta certa.
 * auto: deve entrar sozinho. list: vários títulos. review: precisa perguntar. none: nada a sugerir.
 * `ids` são os títulos esperados (o primeiro, em auto e review).
 */
export interface Case {
  name: string;
  text: string;
  kind?: SourceKind;
  /** Outra fonte do mesmo Reel. */
  also?: { kind: SourceKind; text: string };
  want: 'auto' | 'list' | 'review' | 'none';
  ids?: number[];
}

export const CORPUS: Case[] = [
  { name: 'rótulo', text: 'Filme: A Origem', want: 'auto', ids: [27205] },
  { name: 'título original com rótulo', text: 'Movie: Inception', want: 'auto', ids: [27205] },
  { name: 'nome e ano', text: 'Interestelar (2014) mudou a minha vida', want: 'auto', ids: [157336] },
  { name: 'frase corrida', text: 'Quem ainda não assistiu Interestelar precisa assistir.', want: 'auto', ids: [157336] },
  { name: 'série em frase', text: 'Minha série favorita é Breaking Bad.', want: 'auto', ids: [1396] },
  { name: 'erro de grafia', text: 'Você precisa assistir Interestellar hoje', want: 'auto', ids: [157336] },
  { name: 'erro de grafia maior', text: 'Filme: Interstelar', want: 'auto', ids: [157336] },
  { name: 'título alternativo', text: 'Filme: El Origen', want: 'auto', ids: [27205] },
  { name: 'fala sem maiúsculas', kind: 'speech', text: 'gente vocês precisam assistir tudo em todo o lugar ao mesmo tempo é lindo', want: 'auto', ids: [545611] },
  { name: 'fala com cinema', kind: 'speech', text: 'Hoje eu vou falar do filme Clube da Luta. Ninguém fala sobre ele.', want: 'auto', ids: [550] },
  { name: 'temporada e episódio', text: 'Dark temporada 2 episódio 5, que série!', want: 'review', ids: [70523] },
  { name: 'personagem famoso', text: 'Walter White é o melhor personagem da história das séries', want: 'auto', ids: [1396] },
  { name: 'ano separa refilmagens', text: 'Duna (2021) no IMAX', want: 'auto', ids: [438631] },
  { name: 'refilmagem sem ano', text: 'Filme: Duna', want: 'review', ids: [438631] },
  { name: 'refilmagem com elenco', text: 'Filme: Duna, com Timothée Chalamet e Zendaya', want: 'auto', ids: [438631] },
  { name: 'continuação', text: 'Filme: Duna: Parte Dois #duna', want: 'auto', ids: [693134] },
  { name: 'ator e enredo', kind: 'speech', text: 'Esse filme do Leonardo DiCaprio em que ele entra nos sonhos das pessoas é incrível.', want: 'auto', ids: [27205] },
  { name: 'enredo de série', kind: 'speech', text: 'Aquela série em que um professor começa a fabricar metanfetamina.', want: 'auto', ids: [1396] },
  { name: 'enredo comum a vários', text: 'Um filme em que um astronauta precisa salvar a humanidade e viajar pelo espaço.', want: 'review' },
  { name: 'só o diretor', text: 'Um dos melhores filmes do Christopher Nolan.', want: 'none' },
  { name: 'só o ator', text: 'Leonardo DiCaprio está simplesmente incrível nesse filme.', want: 'none' },
  { name: 'lista numerada', text: '3 filmes que explodem a mente:\n1. A Origem (2010)\n2. Amnésia (2000)\n3. A Chegada (2016)', want: 'list', ids: [27205, 77, 329865] },
  { name: 'lista de cinco', text: 'Top 5 ficção científica\n1 - Interestelar\n2 - A Chegada\n3 - Matrix\n4 - Blade Runner 2049\n5 - Perdido em Marte', want: 'list', ids: [157336, 329865, 603, 335984, 286217] },
  { name: 'comparação não conta', text: 'Filme: A Chegada. Se você gostou de Interestelar, vai amar.', want: 'auto', ids: [329865] },
  { name: 'mesmo diretor', text: 'Filme: Amnésia, do mesmo diretor de A Origem.', want: 'auto', ids: [77] },
  { name: 'só comparação', text: 'Esse vídeo lembra Matrix demais kkk', want: 'review', ids: [603] },
  { name: 'citação casual', text: 'Meu gato se chama Coringa e adora dormir', want: 'review' },
  { name: 'sem cinema', text: 'Receita de bolo de cenoura: 3 ovos, 2 xícaras de farinha e muito amor!', want: 'none' },
  { name: 'viagem', text: 'Domingo em Florianópolis com a família. Que lugar lindo!', want: 'none' },
  { name: 'hashtags genéricas', text: 'Siga para mais dicas! #filmes #series #netflix #fyp', want: 'none' },
  { name: 'emoji', text: 'Que final! 🤯\n🎬 Ilha do Medo\n#filmes', want: 'auto', ids: [11324] },
  { name: 'print com legenda', kind: 'ocr', text: '21:47\nReels\ncinefilo.br\nSeguir\nFilme: Ilha do Medo (2010)\n12,4 mil\nCurtir\nAdicione um comentário...', want: 'auto', ids: [11324] },
  { name: 'print só com nome na tela', kind: 'ocr', text: '21:47\nPARASITA\nmeu.perfil\n8.231', want: 'review', ids: [496243] },
  { name: 'tela e fala concordam', kind: 'ocr', text: 'PARASITA', also: { kind: 'speech', text: 'Esse filme é uma aula. Parasita ganhou o Oscar.' }, want: 'auto', ids: [496243] },
  { name: 'print de conversa', kind: 'ocr', text: '09:12\nMaria\nBom dia! Chegou bem?\nCheguei sim\nMensagem', want: 'none' },
];

/** Segundo grupo, escrito depois das regras e medido antes de qualquer ajuste. */
export const HOLDOUT: Case[] = [
  { name: 'v: gente', text: 'Ontem vi a Matilda no parque, que saudade!', want: 'none' },
  { name: 'v: nome da série', text: 'NOME DA SÉRIE: Stranger Things\nPlataforma: Netflix', want: 'auto', ids: [66732] },
  { name: 'v: aspas', text: 'O final de “Parasita” explicado em 60 segundos', want: 'auto', ids: [496243] },
  { name: 'v: só hashtag', text: 'que cena absurda #interestelar #filmes #nolan', want: 'review', ids: [157336] },
  { name: 'v: ator e tema', kind: 'speech', text: 'Sabe aquele filme com o Matt Damon em que ele fica preso em Marte?', want: 'auto', ids: [286217] },
  { name: 'v: ator e profissão', kind: 'speech', text: 'O DiCaprio faz um corretor da bolsa em Wall Street, filme do Martin Scorsese.', want: 'auto', ids: [106646] },
  { name: 'v: navio', text: 'O filme do Leonardo DiCaprio no navio que afunda', want: 'auto', ids: [597] },
  { name: 'v: inglês', text: 'You need to watch Shutter Island tonight. The ending of this movie is insane', want: 'auto', ids: [11324] },
  { name: 'v: lista com traço', text: 'Filmes para bugar a cabeça\n- Matrix\n- A Origem\n- Ilha do Medo', want: 'list', ids: [603, 27205, 11324] },
  { name: 'v: lista falada', kind: 'speech', text: 'Três filmes imperdíveis. Primeiro, A Chegada. Segundo, Blade Runner 2049. Terceiro, Ilha do Medo.', want: 'list', ids: [329865, 335984, 11324] },
  { name: 'v: fã de', text: 'Para fãs de Dark: assista Stranger Things, a melhor série da Netflix', want: 'auto', ids: [66732] },
  { name: 'v: fala corrida', kind: 'speech', text: 'cara eu assisti a viagem de chihiro ontem e chorei', want: 'auto', ids: [129] },
  { name: 'v: grafia e acento', text: 'Filme: A Viajem de Chihiro', want: 'auto', ids: [129] },
  { name: 'v: academia', text: 'Treino de pernas completo! Marca aquele amigo que foge do agachamento', want: 'none' },
  { name: 'v: loja', text: 'Promoção: camiseta Matrix preta por R$ 49,90. Link na bio', want: 'review' },
  { name: 'v: política', text: 'O presidente falou ontem em Brasília sobre a reforma tributária', want: 'none' },
  { name: 'v: tema solto', text: 'Hoje fui ao hospital fazer exame, a professora da minha filha também estava lá', want: 'none' },
  { name: 'v: personagem de filme', text: 'As regras de Tyler Durden para a vida', want: 'auto', ids: [550] },
  { name: 'v: print de streaming', kind: 'ocr', text: '20:15\nNetflix\nStranger Things\n2016 16 4 temporadas\nAssistir\nBaixar', want: 'review', ids: [66732] },
  { name: 'v: legenda do vídeo', kind: 'ocr', text: 'você precisa ver esse filme\nO LOBO DE WALL STREET (2013)', want: 'auto', ids: [106646] },
];

/** Saída literal do Whisper base para falas geradas em português, com os erros que ele cometeu. */
export const TRANSCRIPTS: Case[] = [
  { name: 'w: nome de ator errado', kind: 'speech', text: 'Esse filme do Leonardo de Caprio em que ele entra nos sonhos das pessoas é incrível.', want: 'auto', ids: [27205] },
  { name: 'w: palavra partida', kind: 'speech', text: 'Sabe aquela série em que um professor começa a fabricar Metan-Fetamina? É a melhor série da história.', want: 'auto', ids: [1396] },
  { name: 'w: lista com erro', kind: 'speech', text: 'três filmes imperdíveis para o fim de semana. Primeiro, a chegada. Segundo, "Plube da Luta". Terceiro, ilha do medo.', want: 'list', ids: [329865, 550, 11324] },
  { name: 'w: título perdido na fala', kind: 'speech', text: 'O nome do filme é "Ele é do medo", com Leonardo DiCaprio.', want: 'none' },
];
