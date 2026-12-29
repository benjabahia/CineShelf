# Arquitetura

## Decisões

| Decisão | Motivo | Alternativas descartadas |
| --- | --- | --- |
| **Expo SDK 58 + React Native**, TypeScript | Um código para iOS e Android, com código nativo próprio onde importa. O projeto Xcode é gerado no Windows/Linux e compilado em um macOS gratuito do GitHub. | PWA: o iOS não permite que apareça na folha de compartilhamento. Flutter: exigiria a mesma extensão em Swift, sem ganho. Swift puro: sem Android e sem desenvolvimento no Windows. |
| **Share Extension própria** em `targets/share` | Bibliotecas prontas passam o conteúdo só pelo App Group. Ferramentas de sideload podem renomear esse grupo ao reassinar. | `expo-share-intent`, `expo-share-extension` |
| **SQLite local** como fonte da verdade | Funciona sem internet e sem conta. | Banco remoto como principal |
| **Supabase** só para compartilhar | SQL com regras de acesso por linha, tempo real e código aberto. O plano gratuito não pede cartão. | Firebase: regras fora do SQL e mais difícil de testar localmente |
| **Whisper, Vision e ML Kit no aparelho** | Gratuitos, funcionam sem internet e não enviam áudio nem imagem a ninguém. | APIs de transcrição e de IA: cobram por uso. Reconhecimento de fala da Apple: não existe no Android |
| **Só avisos locais** | Um Apple ID gratuito não assina push. `plugins/with-local-notifications.js` retira esse direito do projeto. | Push remoto: exige conta paga e servidor |
| **Recomendação no aparelho** | Sem custo e sem enviar seus gostos a ninguém. | APIs de IA |

## Caminho de um Reel

```
Instagram ─► folha de compartilhamento
              │
   iOS        ├─► ShareViewController.swift ─┬─► cineshelf://share?id&url&text&ocr ─► app
              │                              └─► App Group (cópia de segurança) ─► app, na próxima abertura
   Android    └─► ShareReceiverActivity.kt ────► cineshelf://share?id&text ─────► app
                                                        │
app.receiveShare ─► grava no SQLite ─► fila ─► página do Reel ─► TMDB ─► estante
                                                        │
                                      app/share.tsx acompanha e recebe decisões
```

- O link é gravado **antes** de qualquer consulta. Sem internet, ele espera na lista de pendentes.
- Imagem: a extensão do iPhone lê o texto ali mesmo, sem depender do App Group. Vídeo: segue pelo App Group; sem ele, a extensão lê 6 quadros e o áudio não é ouvido.
- `id` identifica a partilha: se ela chegar pelos dois caminhos do iOS, conta uma vez só.
- A Apple não documenta que Share Extensions possam abrir o app. A técnica usada é a mesma de bibliotecas conhecidas. Se um iOS futuro a bloquear, o Reel continua guardado no App Group e aparece ao abrir o app.

## Pastas

| Pasta | Conteúdo |
| --- | --- |
| `src/core` | Regras do app, sem React Native; testadas em Node |
| `src/services` | SQLite, sessão, backup |
| `src/state` | Estado da interface (`app.ts` coordena tudo) |
| `src/ui`, `src/app` | Componentes e telas (rotas do Expo Router) |
| `targets/share` | Share Extension do iOS |
| `src/core/identify` | Identificação, fila e aprendizado |
| `modules/cineshelf-share` | Caixa de entrada, OCR e extração de áudio, em Swift e Kotlin |
| `plugins` | Informa o App Group ao projeto Xcode e retira o direito de push |
| `supabase/migrations` | Tabelas e regras de acesso |
| `scripts` | TMDB de mentira, calibração e comparação de modelos de voz |

`ios/` e `android/` são gerados por `npx expo prebuild` e não vão para o Git.

## Identificação

Explicada em [IDENTIFICACAO.md](IDENTIFICACAO.md). `MediaText.swift` existe em dois lugares, porque a extensão e o app são alvos separados no Xcode; um teste garante que as cópias são iguais.

Tabelas da identificação: `links` (cada partilha, com fase, tentativas, erro e textos lidos), `link_titles` (um Reel pode ter vários títulos) e `corrections`. Bancos da versão anterior são migrados ao abrir o app.

## Recomendações

1. Cada título pesa conforme sua nota e favorito; notas 1 e 2 pesam contra.
2. Os candidatos vêm do TMDB: parecidos com os seus preferidos, mesma direção, atores e temas que se repetem, gêneros principais.
3. A pontuação soma afinidade de gêneros, origem do candidato e nota ajustada pelo número de votos.
4. Uma penalidade evita que um único título domine a lista. O motivo aparece em cada sugestão.

## Sincronização

- Cada alteração é salva localmente e marcada como pendente. Ao sincronizar, o app envia as pendentes e depois recebe as novas.
- Remoções são marcadas, não apagadas, para chegarem aos outros.
- Conflitos: vale a última gravação que chegou ao servidor.
- Assistido, favorito e nota **não existem no servidor**.
- Autor e horário são definidos pelo banco; o app não consegue falsificá-los.

## Limitações conhecidas

- Sua estante pessoal não vai para a nuvem. Use **Ajustes → Exportar** antes de trocar de aparelho.
- Assistido, favorito e nota valem para o título: são os mesmos na estante pessoal e nas compartilhadas do mesmo aparelho.
- Contas "só com o nome" se perdem se o app for apagado.
- O tempo real funciona com o app aberto. Fechado, ele sincroniza ao abrir. Não há push; os avisos são gerados no próprio aparelho.
- Transcrições, prints e correções não vão para o backup nem para as bibliotecas compartilhadas.
