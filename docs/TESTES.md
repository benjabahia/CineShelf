# Testes

Situação em 24/12/2026. Só está em "Verificado" o que foi executado de fato.

## Verificado

| O quê | Como |
| --- | --- |
| Estante: salvar, persistir, impedir duplicatas, histórico de links, backup, filtros e ordenação | `npm test`, com SQLite real |
| Leitura do texto compartilhado e identificação do título | `npm test`, com respostas simuladas do TMDB |
| Recomendações | `npm test`, com respostas simuladas do TMDB |
| Convites, sincronização, funções e regras de acesso | `npm test`, com o SQL do projeto em um Postgres embutido (PGlite) |
| Duas contas: entrar por convite, receber em tempo real, funções, remoção | `npm run test:supabase`, em um Supabase local completo |
| Telas e fluxos, em larguras de 320, 393, 430 e 820 px | Navegador, com o TMDB simulado (`npm run mock`) |
| Fluxo a dois pela interface: convite, título aparece para a outra pessoa, "assistido" continua individual | Dois navegadores e o Supabase local |
| TMDB real: identificação, detalhes de filme e série, recomendações e streaming no Brasil | `npm run test:tmdb`, com uma chave própria |
| Projeto do iPhone gerado com a extensão embutida, App Group e esquema `cineshelf://` | `npx expo prebuild -p ios` |
| APK de produção do Android compilado (arm64), com o alvo de compartilhamento no manifesto e assinatura válida | `gradlew assembleRelease` em Linux e inspeção do APK. **Não foi aberto em nenhum aparelho** |
| Sintaxe dos três arquivos Swift, e a montagem e leitura do Reel compartilhado | Compilador Swift 6.2 em Linux, com o acesso ao App Group substituído. As partes que usam UIKit não foram compiladas |

## Não verificado

Não havia Mac, iPhone nem celular Android no ambiente de desenvolvimento.

| O quê | Como verificar |
| --- | --- |
| Compilação do app e da extensão no Xcode | Actions → **iPhone (.ipa)** → Run workflow |
| Extensão recebendo um link no iOS | Roteiro do iPhone, abaixo |
| O que o Instagram realmente envia ao compartilhar um Reel | Roteiro do iPhone |
| App Group com Apple ID gratuito pelo Sideloadly | Roteiro do iPhone, passo 3. O caminho principal não depende dele: o link viaja na própria URL que abre o app |
| App rodando em um celular Android, inclusive receber um compartilhamento | Roteiro do Android |
| Supabase na nuvem | [SUPABASE.md](SUPABASE.md) e o roteiro a dois |
| Exportar e importar backup pela folha do sistema | Ajustes → Exportar, e depois Importar o arquivo |
| Workflows **iPhone (.ipa)** e **Android (.apk)** | Actions → Run workflow. O de **Testes** já rodou e passou |

## Roteiro do iPhone

Instale conforme [INSTALACAO.md](INSTALACAO.md) e salve a chave do TMDB em Ajustes.

1. **App fechado.** Feche o CineShelf no seletor de apps. No Instagram, abra um Reel → Compartilhar → Compartilhar em… → CineShelf. O app deve abrir com o Reel recebido.
2. **Só o link.** Se abrir a busca, o Instagram mandou só o link. Digite o título e toque no pôster. O título deve aparecer na estante com "Abrir Reel".
3. **Se o app não abrir sozinho**, a extensão avisa que o Reel ficou guardado. Abra o CineShelf: o Reel deve aparecer. Se não aparecer, o App Group não foi aceito nessa assinatura.
4. **App em segundo plano.** Repita com o CineShelf aberto por trás.
5. **Mesmo Reel de novo.** Deve reconhecer o título, sem duplicar.
6. **Texto com título.** No app Notas, escreva `Filme: Interestelar (2014)`, selecione e compartilhe com o CineShelf. Deve adicionar sozinho.
7. **Sem internet.** No modo avião, compartilhe um Reel. Ele deve ficar em "Reels esperando um título".
8. **Persistência.** Feche e abra o app. Tudo continua lá.

## Roteiro do Android

Os mesmos passos valem, com Compartilhar → Mais opções → CineShelf. Com o celular no `adb`, dá para simular o compartilhamento:

```powershell
adb shell "am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'https://www.instagram.com/reel/ABC123/' com.cineshelf.app"
```

## Roteiro a dois

1. Aparelho A: Juntos → Começar → crie a biblioteca → envie o convite.
2. Aparelho B: abra o link, ou Juntos → Tenho um convite.
3. A adiciona um título. Ele aparece em B em poucos segundos.
4. B marca como assistido e dá nota. Nada muda em A.
5. B entra no modo avião, adiciona um título e volta. Ele aparece em A.
