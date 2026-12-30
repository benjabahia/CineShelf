# Testes

Situação em 29/12/2026. Só está em "Verificado" o que foi executado de fato.

## Verificado

| O quê | Como |
| --- | --- |
| Estante: salvar, persistir, impedir duplicatas, histórico de links, backup, filtros e ordenação | `npm test`, com SQLite real |
| Identificação: 59 textos de legenda, print e fala, com título explícito, contexto, listas, comparações e ruído | `npm test` e `npm run calibrate`, com TMDB simulado |
| Leitura do Reel pelo link: legenda, vídeo, capa, Reel fechado, limite de acessos, vídeo apagado no fim | `npm test`, com páginas simuladas |
| Abrir Reels públicos reais sem login, transcrever e identificar | No computador, com 211 Reels. Resultados e ressalvas em [qa/QA_FINAL_REPORT.md](qa/QA_FINAL_REPORT.md) |
| Reel compartilhado só pelo link **dentro do iPhone**, com o TMDB real: título certo salvo sozinho | Um Reel, conferido por quem usa o app em 29/12/2026 |
| Os 51 tipos de erro vistos em Reels reais, com teste para cada um | `npm test` |
| Exportar diagnóstico, só com confirmação da pessoa | `npm test`. O botão ainda não foi tocado em um aparelho |
| Leitura pela IA do iPhone: pedido, resposta, títulos inventados, texto longo e aparelho sem IA | `npm test`, com respostas simuladas. O código nativo compila no Xcode |
| Tipo de erro registrado a cada correção, e erro que volta | `npm test` |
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
| App e extensão compilados no Xcode, e app aberto no simulador do iPhone | Workflow **iPhone (.ipa)**, em 29/12/2026. O **Android (.apk)** também compilou |

## Não verificado

Não havia Mac, iPhone nem celular Android no ambiente de desenvolvimento.

| O quê | Como verificar |
| --- | --- |
| Leitura do Reel pelo link no iPhone com **outros Reels** | Roteiro do iPhone, passo 2, e o [roteiro de precisão](#roteiro-de-precisão-no-iphone) |
| Apple Intelligence: se está disponível, se responde em português, tempo e memória | Roteiro de precisão, parte 3 |
| Transcrição da Apple em português do Brasil | Roteiro de precisão, parte 3 |
| Botão **Exportar diagnóstico** no aparelho | Roteiro de precisão, parte 2 |
| Leitura de 40 quadros do vídeo inteiro, dentro do iPhone e do Android | Compartilhar um "top 10" e conferir se a lista vem completa |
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

## Roteiro de precisão no iPhone

Leva uns 40 minutos. Use a versão nova do app e o Wi-Fi. **Antes de começar**, faça um backup em **Ajustes → Exportar**.

### Parte 1: dez Reels diferentes

Compartilhe um Reel de cada tipo e anote o que apareceu.

| # | Tipo de Reel | Esperado | Resultado |
| --- | --- | --- | --- |
| 1 | Título escrito na legenda | Salva sozinho | |
| 2 | Título só falado | Salva ou mostra entre as opções | |
| 3 | Título só na tela | Mostra opção. Salva só se o vídeo apresentar o nome | |
| 4 | Lista do tipo "top 10" | Abre a lista para marcar | |
| 5 | Cita outro filme como comparação | O filme citado aparece desmarcado | |
| 6 | Montagem com vários filmes | Mostra opções, sem salvar um filme errado | |
| 7 | Nome em inglês falado por brasileiro | Mostra entre as opções | |
| 8 | Só o enredo, sem o nome | Mostra opções ou diz que não achou | |
| 9 | Continuação, como "Parte 2" | Não salva o primeiro filme | |
| 10 | Não é sobre filme | Não salva nada | |

### Parte 2: exportar o diagnóstico

1. Em um Reel com resultado errado, abra a tela do resultado e toque em **Exportar diagnóstico**.
2. Leia o aviso e confirme.
3. Guarde o arquivo onde quiser. Ele contém os textos do Reel, então não publique.
4. No computador, coloque o arquivo em `qa-local/diagnosticos` e rode:

```powershell
npm run qa:diagnosticos
```

### Parte 3: Apple Intelligence

1. No iPhone, abra **Ajustes → Apple Intelligence e Siri** e ligue. O modelo pode levar um tempo para baixar.
2. No CineShelf, abra **Ajustes → Teste da IA do iPhone**. A tela diz se a IA está disponível.
3. Toque em **Comparar … Reels com a IA** e espere.
4. Repita com o **modo avião ligado**. A leitura da IA deve funcionar sem internet, mas a conferência no TMDB precisa dela.
5. Toque em **Exportar comparação** e guarde o arquivo.
6. Desligue o Apple Intelligence e compartilhe um Reel. O app deve funcionar como antes.

### Parte 4: nada pode ter quebrado

- [ ] A tela não travou durante uma análise. Role a estante enquanto ela roda.
- [ ] Os filmes que já estavam na estante continuam lá.
- [ ] Favoritos, notas e assistidos não mudaram.
- [ ] Compartilhar o mesmo Reel duas vezes não cria título repetido.
- [ ] O pôster e o ano vieram do TMDB.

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
