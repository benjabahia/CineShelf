<img src="assets/images/icon.png" width="88" alt="Ícone do CineShelf">

# CineShelf

Uma biblioteca pessoal e gratuita de filmes e séries, alimentada pelo compartilhamento nativo do celular.

**Viu um Reel → Compartilhar → CineShelf → está na estante.**

- **Compartilhamento nativo**: Share Extension em Swift no iPhone, Sharesheet no Android.
- **Identificação no aparelho**: lê texto, prints e vídeos, ouve o áudio e confere no TMDB. Na dúvida, pergunta.
- **Estante**: pôsteres em português, sinopse, duração, temporadas, elenco, nota e o link do Reel.
- **Onde assistir** no Brasil, com dados do JustWatch via TMDB.
- **Para você**: recomendações calculadas no próprio aparelho.
- **Juntos**: bibliotecas compartilhadas por convite. O que você assistiu e suas notas continuam só seus.
- **Funciona sem internet** para tudo o que já está na estante.

## O que esperar da identificação automática

O Instagram costuma enviar **só o link** do Reel, sem legenda nem vídeo, e o CineShelf não acessa o Instagram para buscá-los: os termos da Meta proíbem extrair dados dos Reels. Um link sozinho não basta para saber o título. Na prática:

| O que chegou | O que acontece |
| --- | --- |
| **Print do Reel** com o título na tela ou na legenda | Lê a imagem e adiciona sozinho |
| **Vídeo** ou gravação de tela | Lê a tela e, se preciso, transcreve o áudio |
| Texto com o título claro | Adiciona sozinho e oferece "Não é este" |
| Dúvida ou vários títulos | Mostra opções para confirmar |
| Só o link | Guarda o Reel e pede um print, a legenda ou o nome |
| Sem internet | Espera na fila e continua depois |

O caminho mais rápido é tirar um print do Reel e compartilhar o print. Detalhes e limites em [docs/IDENTIFICACAO.md](docs/IDENTIFICACAO.md).

## Começar

Precisa de [Node.js](https://nodejs.org) 24 ou mais novo.

```powershell
npm install
npm run mock        # terminal 1: TMDB de mentira, sem chave
npm run web:mock    # terminal 2: abre a interface no navegador
```

A versão web serve só para desenvolvimento. Para usar no celular, siga [docs/INSTALACAO.md](docs/INSTALACAO.md).

Você vai precisar de uma chave gratuita do [TMDB](https://www.themoviedb.org/settings/api), digitada no app em **Ajustes**. As bibliotecas compartilhadas são opcionais e usam um projeto gratuito do Supabase: [docs/SUPABASE.md](docs/SUPABASE.md).

## Documentação

- [Instalação no iPhone e no Android](docs/INSTALACAO.md)
- [Biblioteca compartilhada (Supabase)](docs/SUPABASE.md)
- [Como funciona a identificação](docs/IDENTIFICACAO.md)
- [Arquitetura e decisões](docs/ARQUITETURA.md)
- [APIs usadas, limites e atribuição](docs/APIS.md)
- [Testes: o que foi verificado e o que falta](docs/TESTES.md)

## Comandos

| Comando | Para quê |
| --- | --- |
| `npm test` | Testes automáticos, sem internet |
| `npm run typecheck` | Verificação de tipos |
| `npm run test:tmdb` | Integração com o TMDB real (usa `.env.local`) |
| `npm run test:supabase` | Duas contas em um Supabase real |
| `npm run calibrate` | Mede a identificação e os limites de confiança |
| `npm run bench:speech -- modelo.bin pasta` | Compara modelos do Whisper em arquivos WAV |
| `npm start` | Servidor de desenvolvimento |

## Licença e créditos

Código sob licença [MIT](LICENSE).

<img src="assets/images/tmdb.svg" width="160" alt="TMDB">

Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB. Dados de streaming fornecidos pelo JustWatch. CineShelf não tem vínculo com Instagram, Meta ou qualquer serviço de streaming.
