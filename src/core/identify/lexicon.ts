import type { MediaType } from '../types';

/** Tema citado em português (ou inglês) e as palavras-chave equivalentes no TMDB, que só existem em inglês. */
export interface Concept {
  id: string;
  /** Formas normalizadas, sem acento; "*" no fim aceita terminações. */
  words: string[];
  keywords: string[];
}

const c = (id: string, words: string, keywords: string): Concept => ({
  id,
  words: words.split('|'),
  keywords: keywords.split('|'),
});

export const CONCEPTS: Concept[] = [
  c('sonho', 'sonho|sonhos|dream|dreams', 'dream|dreams|subconscious'),
  c('metanfetamina', 'metanfetamina|methamphetamine|meth|cristal azul', 'methamphetamine|crystal meth|drug dealer'),
  c('professor', 'professor|professora|teacher', 'teacher|high school teacher|chemistry teacher'),
  c('astronauta', 'astronauta*|astronaut*', 'astronaut'),
  c('espaço', 'espaco|espacial|galaxia|outer space', 'space|outer space|space travel'),
  c('salvar-mundo', 'salvar a humanidade|salvar o mundo|fim do mundo|save humanity|save the world', 'saving the world|end of the world|apocalypse'),
  c('marte', 'planeta marte|em marte|on mars', 'mars|planet mars'),
  c('viagem-tempo', 'viagem no tempo|viaja no tempo|viajar no tempo|volta no tempo|voltar no tempo|time travel', 'time travel'),
  c('loop', 'loop temporal|mesmo dia|time loop', 'time loop'),
  c('multiverso', 'multiverso|multiverse|universos paralelos|universo paralelo', 'multiverse|parallel universe|parallel world'),
  c('simulação', 'simulacao|realidade virtual|simulated reality', 'simulated reality|virtual reality'),
  c('memória', 'perdeu a memoria|perda de memoria|sem memoria|amnesia|memory loss', 'amnesia|memory loss|memory'),
  c('assassino-serial', 'serial killer|assassino em serie|assassinos em serie', 'serial killer'),
  c('assassino-aluguel', 'assassino de aluguel|matador de aluguel|hitman', 'hitman|assassin'),
  c('máfia', 'mafia|mafioso*|gangster*', 'mafia|gangster|organized crime'),
  c('assalto', 'assalto*|roubo a banco|assaltante*|heist', 'heist|bank robbery|robbery'),
  c('prisão', 'prisao|presidio|cadeia|prison', 'prison|prison escape'),
  c('sequestro', 'sequestro|sequestrad*|kidnapping', 'kidnapping'),
  c('detetive', 'detetive*|detective*|investigador*', 'detective|investigation'),
  c('zumbi', 'zumbi*|zombie*', 'zombie|zombie apocalypse'),
  c('vampiro', 'vampir*|vampire*', 'vampire'),
  c('fantasma', 'fantasma*|ghost|ghosts', 'ghost|haunting'),
  c('casa-assombrada', 'casa assombrada|haunted house', 'haunted house'),
  c('exorcismo', 'exorcismo|possuida|possessao|exorcism', 'exorcism|demonic possession'),
  c('bruxa', 'bruxa*|feiticeir*|witch*', 'witch|witchcraft|magic'),
  c('dragão', 'dragao|dragoes|dragon|dragons', 'dragon'),
  c('dinossauro', 'dinossauro*|dinosaur*', 'dinosaur'),
  c('alienígena', 'alienigena*|extraterrestre*|aliens|alien invasion', 'alien|alien invasion|extraterrestrial'),
  c('robô', 'robo|robos|androide*|robot*', 'robot|android'),
  c('ia', 'inteligencia artificial|artificial intelligence', 'artificial intelligence (a.i.)|artificial intelligence'),
  c('super-herói', 'super heroi|super herois|superhero*', 'superhero'),
  c('palhaço', 'palhaco*|clown*', 'clown|killer clown'),
  c('tubarão', 'tubarao|tubaroes|shark*', 'shark|shark attack'),
  c('guerra', 'segunda guerra|segunda guerra mundial|world war ii', 'world war ii'),
  c('nazista', 'nazista*|holocausto|campo de concentracao|nazi*', 'nazi|holocaust (shoah)|concentration camp'),
  c('náufrago', 'naufrago*|ilha deserta|desert island', 'deserted island|castaway|stranded'),
  c('naufrágio', 'naufragio|navio que afunda|navio afund*|sinking ship', 'shipwreck|sinking ship'),
  c('avião', 'queda de aviao|acidente de aviao|aviao cai|plane crash', 'plane crash|airplane crash'),
  c('xadrez', 'xadrez|chess', 'chess'),
  c('boxe', 'boxe|boxeador*|pugilista|boxing|boxer', 'boxing|boxer'),
  c('futebol', 'futebol|soccer', 'football (soccer)|soccer'),
  c('corrida', 'corrida de carro*|piloto de corrida|formula 1', 'car race|race car driver|formula one (f1)'),
  c('bateria', 'baterista|bateria de jazz|drummer', 'drummer|drums'),
  c('matemático', 'matematico|matematica|mathematician', 'mathematician|mathematics'),
  c('médico', 'medico*|hospital|cirurgia*', 'doctor|hospital|surgeon'),
  c('advogado', 'advogad*|tribunal|lawyer', 'lawyer|courtroom'),
  c('jornalista', 'jornalista*|journalist', 'journalist|journalism'),
  c('wall-street', 'wall street|bolsa de valores|corretor da bolsa|stockbroker', 'wall street|stockbroker|stock market'),
  c('chef', 'cozinheir*|chef de cozinha|restaurante', 'chef|restaurant|cooking'),
  c('clone', 'clone|clones|clonagem', 'clone|cloning'),
  c('cadeirante', 'tetraplegic*|cadeira de rodas|quadriplegic', 'quadriplegic|wheelchair'),
  c('autismo', 'autismo|autista|autism', 'autism'),
  c('gêmeos', 'irmaos gemeos|irmas gemeas|gemeos|twins', 'twins|twin brother'),
  c('órfão', 'orfao|orfa|orfaos|orphan', 'orphan'),
  c('luto', 'luto|morte da filha|morte do filho|perdeu a filha|perdeu o filho', 'grief|loss of child|loss of loved one'),
  c('vingança', 'vinganca|se vingar|revenge', 'revenge'),
  c('sobrevivência', 'sobrevivencia|sobreviver|survival', 'survival'),
  c('jogo-mortal', 'jogo mortal|jogos mortais|death game', 'death game|deadly game'),
  c('fome', 'elevador de comida|prisao vertical', 'vertical prison|hunger'),
  c('viúvo', 'viuvo|viuva|widow', 'widow|widower'),
  c('dupla-identidade', 'dupla personalidade|multiplas personalidades|split personality', 'split personality|multiple personality|dissociative identity disorder'),
  c('stalker', 'stalker|perseguidor obcecado', 'stalker|obsession'),
  c('culto', 'seita|culto|cult', 'cult'),
  c('canibal', 'canibal|canibalismo|cannibal', 'cannibal|cannibalism'),
  c('bomba', 'bomba atomica|atomic bomb', 'atomic bomb|manhattan project'),
];

interface Known {
  alias: string;
  title: string;
  mediaType: MediaType;
  /** Personagem ou sigla. */
  kind: 'personagem' | 'sigla';
}
const k = (kind: Known['kind'], mediaType: MediaType, title: string, aliases: string): Known[] =>
  aliases.split('|').map((alias) => ({ alias, title, mediaType, kind }));

/**
 * Só nomes que apontam para uma única obra. O TMDB não tem busca por personagem;
 * o título ainda é confirmado lá.
 */
export const KNOWN: Known[] = [
  ...k('sigla', 'tv', 'Game of Thrones', 'got'),
  ...k('sigla', 'tv', 'The Last of Us', 'tlou'),
  ...k('sigla', 'tv', 'How I Met Your Mother', 'himym'),
  ...k('sigla', 'tv', 'Brooklyn Nine-Nine', 'b99'),
  ...k('sigla', 'tv', 'The Walking Dead', 'twd'),
  ...k('sigla', 'tv', 'The Vampire Diaries', 'tvd'),
  ...k('sigla', 'tv', 'La Casa de Papel', 'lcdp'),
  ...k('personagem', 'tv', 'Breaking Bad', 'walter white|heisenberg|jesse pinkman'),
  ...k('personagem', 'tv', 'Game of Thrones', 'jon snow|daenerys targaryen|tyrion lannister|cersei lannister'),
  ...k('personagem', 'tv', 'Peaky Blinders', 'thomas shelby|tommy shelby'),
  ...k('personagem', 'tv', 'The Office', 'michael scott|dwight schrute'),
  ...k('personagem', 'tv', 'Friends', 'chandler bing|joey tribbiani|rachel green'),
  ...k('personagem', 'tv', 'The Boys', 'billy butcher|homelander'),
  ...k('personagem', 'tv', 'Stranger Things', 'dustin henderson|steve harrington'),
  ...k('personagem', 'tv', 'Suits', 'harvey specter|mike ross'),
  ...k('personagem', 'tv', 'Round 6', 'seong gi hun'),
  ...k('personagem', 'movie', 'Clube da Luta', 'tyler durden'),
  ...k('personagem', 'movie', 'Forrest Gump', 'forrest gump'),
  ...k('personagem', 'movie', 'Psicopata Americano', 'patrick bateman'),
  ...k('personagem', 'movie', 'O Lobo de Wall Street', 'jordan belfort'),
  ...k('personagem', 'movie', 'O Silêncio dos Inocentes', 'clarice starling'),
];

export const COMMON = new Set(
  (
    'o a os as um uma uns umas de do da dos das e em no na nos nas por para pra com sem que quem qual quais quando onde ' +
    'como porque se mas ou ja nao sim eu tu ele ela eles elas voce voces nos meu minha meus minhas seu sua seus suas esse ' +
    'essa esses essas este esta isso isto aquele aquela aquilo ser foi era sao estao estava ainda tambem muito muita mais ' +
    'menos melhor melhores pior piores todo toda todos todas tudo nada so ate depois antes hoje ontem amanha agora aqui ' +
    'filme filmes serie series episodio temporada cena cenas trailer ator atriz diretor diretora personagem historia ' +
    'final assista assistam assistir assistiu veja vejam ver olha gente galera pessoal salva salve segue siga curte comenta ' +
    'comente compartilha marca marque link bio parte cinema netflix prime video disney hbo max apple globoplay paramount ' +
    'instagram reels reel tiktok brasil dica dicas recomendo recomendacao indicacao lista top favorita favorito incrivel ' +
    'perfeito perfeita obra prima amor vida bom boa dia noite bem vindo ate logo the an and of in on is it this that my ' +
    'your best movie movies film show watch what who why how when if you i we they he she not so just with for to from'
  ).split(' '),
);

export const FILLER = new Set(
  (
    'sobre entre quando porque alguma alguns algum mesmo mesma nunca sempre coisa coisas pessoa pessoas mundo grande ' +
    'filme filmes serie series assistir precisa comeca comecar entra incrivel simplesmente favorita favorito melhor melhores ' +
    'aquele aquela aquilo ainda depois antes muito muita gente fazer faz voces voce historia cinema viver partir'
  ).split(' '),
);
