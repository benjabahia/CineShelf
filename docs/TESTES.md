# Testes

Situação em 29/12/2026. Só está em "Verificado" o que foi executado de fato.

## Verificado

| O quê | Como |
| --- | --- |
| Estante: salvar, persistir, impedir duplicatas, histórico de links, backup, filtros e ordenação | `npm test`, com SQLite real |
| Identificação: 59 textos de legenda, print e fala, com título explícito, contexto, listas, comparações e ruído | `npm test` e `npm run calibrate`, com TMDB simulado |
| Leitura do Reel pelo link: legenda, vídeo, capa, Reel fechado, limite de acessos, vídeo apagado no fim | `npm test`, com páginas simuladas |
| Abrir Reels públicos reais sem login, transcrever e identificar | No computador, com 109 Reels. Resultados e ressalvas em [qa/QA_FINAL_REPORT.md](qa/QA_FINAL_REPORT.md) |
| Reel compartilhado só pelo link **dentro do iPhone**, com o TMDB real: título certo salvo sozinho | Um Reel, conferido por quem usa o app em 29/12/2026 |
| Os 35 tipos de erro vistos em Reels reais, um teste para cada | `npm test` |
| Fila: retomada, sem internet, sem chave, limite de tentativas, sem duplicar, notas preservadas, decisão da pessoa prevalece | `npm test`, com SQLite real e leitura de mídia simulada |
| Aprendizado com correções, e migração do banco e do backup da versão anterior | `npm test` |
| Transcrição com o mesmo modelo do app: português, inglês, ruído, música, fala rápida, sem fala, silêncio e arquivo inválido | `npm run bench:speech` no computador, com vozes sintéticas. Resultados em [IDENTIFICACAO.md](IDENTIFICACAO.md) |
| Telas de identificação, lista, correção, histórico e correções | Navegador, com o TMDB simulado |
| Recomendações | `npm test`, com respostas simuladas do TMDB |
| Convites, sincronização, funções e regras de acesso | `npm test`, com o SQL do projeto em um Postgres embutido (PGlite) |
| Duas contas: entrar por convite, receber em tempo real, funções, remoção | `npm run test:supabase`, em um Supabase local completo |
| Telas e fluxos, em larguras de 320, 393, 430 e 820 px | Navegador, com o TMDB simulado (`npm run mock`) |
| Fluxo a dois pela interface: convite, título aparece para a outra pessoa, "assistido" continua individual | Dois navegadores e o Supabase local |
| TMDB real: identificação, detalhes de filme e série, recomendações e streaming no Brasil | `npm run test:tmdb`, com uma chave própria |
| Projeto do iPhone gerado com a extensão embutida, App Group e esquema `cineshelf://` | `npx expo prebuild -p ios` |
| APK de produção do Android compilado (arm64) com Whisper e ML Kit, com o alvo de compartilhamento no manifesto e assinatura válida | `gradlew assembleRelease` em Linux e inspeção do APK. **Não foi aberto em nenhum aparelho** |
| Sintaxe dos seis arquivos Swift | `swiftc -parse` em Linux. Tipos e uso de UIKit, Vision e AVFoundation **não** foram compilados |
| Projeto do iPhone sem direito a push e com App Group nos dois alvos | `npx expo prebuild` e inspeção dos arquivos |

## Não verificado

Não havia Mac, iPhone nem celular Android no ambiente de desenvolvimento.

| O quê | Como verificar |
| --- | --- |
| Leitura do Reel pelo link no iPhone com **outros Reels** | Roteiro do iPhone, passo 2 |
| Leitura de 40 quadros do vídeo inteiro, dentro do iPhone e do Android | Compartilhar um "top 10" e conferir se a lista vem completa |
| Compilação do app e da extensão no Xcode | Actions → **iPhone (.ipa)** → Run workflow |
| Leitura de imagem (Vision e ML Kit) e extração de áudio de um vídeo | Roteiro do iPhone, passos 9 a 11. Só existem no aparelho |
| Whisper dentro do app: download, velocidade e bateria | Roteiro do iPhone, passo 11 |
| Avisos do sistema | Roteiro do iPhone, passo 12 |
| Identificação nova contra o TMDB real | `npm run test:tmdb`, com uma chave em `.env.local` |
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
2. **Só o link.** A tela deve passar por "Abrindo o Reel" e identificar sozinha, ou mostrar opções. Teste um Reel com o título na legenda e outro em que ele só é falado.
3. **Se o app não abrir sozinho**, a extensão avisa que o Reel ficou guardado. Abra o CineShelf: o Reel deve aparecer. Se não aparecer, o App Group não foi aceito nessa assinatura.
4. **App em segundo plano.** Repita com o CineShelf aberto por trás.
5. **Mesmo Reel de novo.** Deve reconhecer o título, sem duplicar.
6. **Texto com título.** No app Notas, escreva `Filme: Interestelar (2014)`, selecione e compartilhe com o CineShelf. Deve adicionar sozinho.
7. **Sem internet.** No modo avião, compartilhe um Reel. Ele deve ficar em "Aguardando processamento" e seguir ao voltar a conexão com o app aberto.
8. **Persistência.** Feche e abra o app. Tudo continua lá.
9. **Print.** Tire um print de um Reel com o nome do filme visível e compartilhe com o CineShelf. Deve adicionar sozinho ou mostrar opções.
10. **Print depois do link.** Compartilhe o Reel, toque em **Print ou vídeo** e escolha o print. O título salvo deve ter "Abrir Reel".
11. **Vídeo.** Baixe o modelo em Ajustes. Grave a tela com som em um Reel que diga o nome do filme e escolha o vídeo do mesmo modo. Anote quanto tempo leva.
12. **Aviso.** Durante a análise de um vídeo, vá para a tela de início. O aviso deve chegar em até 30 segundos; se não der tempo, a análise continua ao reabrir.
13. **Lista.** Print de um Reel com vários filmes. Deve abrir a lista para marcar.
14. **Correção.** Em um título identificado, toque em **Não é este** e escolha outro. Confira em **Recebidos → Suas correções**.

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
