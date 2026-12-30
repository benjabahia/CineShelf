<img src="assets/brand/acervo-logo.svg" width="240" alt="acervo: o seu repertório de filmes">

# Acervo

Uma biblioteca pessoal e gratuita de filmes e séries, alimentada pelo compartilhamento nativo do celular.

**Viu um Reel → Compartilhar → Acervo → está na estante.**

- **Compartilhamento nativo**: Share Extension em Swift no iPhone, Sharesheet no Android.
- **Identificação no aparelho**: lê texto, prints e vídeos, ouve o áudio e confere no TMDB. Na dúvida, pergunta.
- **Estante**: pôsteres em português, sinopse, duração, temporadas, elenco, nota e o link do Reel.
- **Onde assistir** no Brasil, com dados do JustWatch via TMDB.
- **Para você**: recomendações calculadas no próprio aparelho.
- **Juntos**: bibliotecas compartilhadas por convite. O que você assistiu e suas notas continuam só seus.
- **Funciona sem internet** para tudo o que já está na estante.

## O que esperar da identificação automática

Compartilhe o Reel: basta o link. O Acervo abre a página pública do Reel, lê a legenda e, se ela não bastar, baixa o vídeo, lê a tela e transcreve o áudio no próprio aparelho. O vídeo é apagado no fim.

| O que chegou | O que acontece |
| --- | --- |
| Reel sobre um título | Em geral, adiciona sozinho e oferece "Não é este" |
| Reel com vários títulos ("top 10") | Lista com os encontrados, para confirmar. Pode faltar algum |
| Reel cujo vídeo o Instagram não libera | Usa só a legenda e a capa |
| Reel privado ou apagado | Avisa e oferece a busca |
| Print, vídeo ou texto compartilhado | Analisa do mesmo jeito |
| Sem internet | Espera na fila e continua depois |

**Atenção:** ler Reels pelo link contraria as regras da Meta e pode parar de funcionar a qualquer momento. É um recurso para uso pessoal: não use senha, não publique em loja. Limites e resultados em [docs/IDENTIFICACAO.md](docs/IDENTIFICACAO.md).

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

## Nome

O app nasceu como CineShelf. O repositório, o identificador `com.cineshelf.app` e o endereço `cineshelf://` continuam com esse nome para não perder a estante de quem já instalou.

## Licença e créditos

Código sob licença [MIT](LICENSE).

<img src="assets/images/tmdb.svg" width="160" alt="TMDB">

Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB. Dados de streaming fornecidos pelo JustWatch. Acervo não tem vínculo com Instagram, Meta ou qualquer serviço de streaming.
