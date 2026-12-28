# Instalação

## iPhone, sem Mac e sem pagar

A Apple só permite compilar apps de iPhone no macOS. Este projeto usa um Mac gratuito do GitHub Actions para compilar e o seu próprio Apple ID para assinar.

### Gerar o aplicativo

1. Publique o projeto em um repositório **público** no GitHub. Em repositórios privados, os minutos de macOS consomem a cota gratuita mais rápido.
2. No GitHub: **Actions → iPhone (.ipa) → Run workflow**.
3. Quando terminar, abra a execução, baixe **CineShelf-ipa** e extraia o `CineShelf.ipa`.

### Instalar pelo Windows

1. Instale o [Sideloadly](https://sideloadly.io). Ele pede as versões do **iTunes** e do **iCloud** baixadas do site da Apple, não as da Microsoft Store.
2. Conecte o iPhone por cabo e toque em **Confiar**.
3. Arraste o `CineShelf.ipa`, informe o Apple ID e clique em **Start**.
   - **Não marque a remoção de extensões (PlugIns)**: sem ela o CineShelf não aparece no Instagram.
   - Você pode usar um Apple ID secundário.
4. No iPhone: **Ajustes → Geral → VPN e Gerenciamento de Dispositivo** → confie no seu Apple ID.
5. No iPhone: **Ajustes → Privacidade e Segurança → Modo de Desenvolvedor** → ative e reinicie.
6. Abra o CineShelf e salve a chave do TMDB em **Ajustes**. Crie-a de graça em https://www.themoviedb.org/settings/api.
7. Opcional: em **Ajustes → Ouvir os vídeos**, toque em **Baixar modelo de voz** (60 MB, no Wi-Fi).
8. Ao receber o primeiro Reel, o app pede permissão para avisos. Ela é opcional: sem ela, os resultados aparecem dentro do app.

### Ativar no Instagram

1. Em um Reel, toque em **Compartilhar** e depois em **Compartilhar em…** (ou **Mais**), para abrir a folha do iOS.
2. Deslize a fileira de apps até o fim e toque em **Mais**.
3. Em **Editar**, adicione o **CineShelf** aos favoritos. É só na primeira vez.

### Usar no dia a dia

O Instagram costuma mandar só o link, e o app não consegue ver o vídeo a partir dele. Para a identificação ser automática:

1. Pause o Reel quando o nome do filme aparecer, ou abra a legenda.
2. Tire um print, toque na miniatura e em **Compartilhar → CineShelf**.

Para guardar também o endereço, compartilhe primeiro o Reel com o CineShelf e, na tela que abrir, toque em **Print ou vídeo** e escolha o print. Se o nome só é falado, faça uma gravação de tela com som e escolha o vídeo do mesmo jeito.

### Limites do Apple ID gratuito

- O app **expira em 7 dias**. Reinstale com o mesmo Apple ID **por cima**, sem apagar: os dados continuam. O Sideloadly tem renovação automática com o PC ligado.
- Até 3 apps instalados desse modo por aparelho, e até 10 identificadores a cada 7 dias. O CineShelf usa dois: app e extensão.
- Exporte um backup de vez em quando, em **Ajustes → Exportar**.

### Instalar no iPhone de outra pessoa

Repita a instalação conectando o iPhone dela, de preferência com o Apple ID dela. Com um único Apple ID gratuito, o limite é de 3 aparelhos.

### Comparação das formas de instalar

| Forma | Custo | Precisa de Mac | Validade | Aparelhos |
| --- | --- | --- | --- | --- |
| **Sideloadly** com Apple ID gratuito | Zero | Não | 7 dias, renovável | 3 por Apple ID |
| **Xcode** com Apple ID gratuito | Zero | Sim | 7 dias, renovável | 3 por Apple ID |
| **Ad Hoc** | US$ 99 por ano | Para assinar | 1 ano | 100 de cada tipo, cadastrados um a um |
| **TestFlight** | US$ 99 por ano | Para enviar | 90 dias por versão | Até 10 mil convidados |

### Quando algo não funciona

| Problema | O que fazer |
| --- | --- |
| "Desenvolvedor não confiável" | Passo 4 da instalação |
| O app fecha ao abrir, ou "não está mais disponível" | Os 7 dias acabaram. Instale de novo por cima, com o mesmo Apple ID |
| CineShelf não aparece ao compartilhar | Toque em **Mais** no fim da fileira. Se não estiver lá, a extensão foi removida ao instalar: refaça o passo 3 |
| O Sideloadly fala em App Group ou em permissões | Continue. Link e print não dependem do App Group; o vídeo compartilhado perde só a transcrição. Nesse caso, escolha o vídeo por **Print ou vídeo** |
| "Só o link" em todos os Reels | É o que o Instagram envia. Use um print |
| O áudio não é ouvido | Baixe o modelo de voz em **Ajustes** |
| Nenhum aviso | iPhone: **Ajustes → Notificações → CineShelf**. Com o app na tela, o resultado aparece nele, sem aviso |
| Fica em "Aguardando processamento" | Sem internet ou sem chave do TMDB. O motivo aparece em **Recebidos** |

**Registros.** Dentro do app, **Ajustes → Ver pendentes e histórico** mostra etapas, métodos e erros de cada Reel. Se o app fecha sozinho: **Ajustes do iPhone → Privacidade e Segurança → Análise e Melhorias → Dados de Análise**, arquivos que começam com `CineShelf`. Com um Mac, use o app **Console**. Se a compilação falhar no GitHub, baixe **log-xcodebuild** na página da execução.

### Caminhos pagos

O Apple Developer Program (US$ 99 por ano) acaba com a expiração de 7 dias e libera TestFlight, para convidar por link, e App Store. **Publicar o código no GitHub não coloca o app na App Store.** Uma versão para a loja passaria por revisão, e o uso comercial do TMDB exige licença própria.

## iPhone, com um Mac

Precisa do Xcode 27 e do CocoaPods 1.16.2 ou mais novo.

```bash
npm install
npx expo run:ios            # simulador
npx expo run:ios --device   # iPhone conectado
```

Para um aparelho, defina `APPLE_TEAM_ID` e um `CINESHELF_BUNDLE_ID` só seu antes, e refaça o projeto com `npx expo prebuild -p ios --clean`. A extensão já vem configurada.

No simulador não há Instagram: compartilhe uma página pelo Safari.

## Android

**Pelo GitHub:** **Actions → Android (.apk) → Run workflow**, baixe, extraia e abra o `.apk` no celular, permitindo a instalação dessa fonte.

**No Windows**, com o Android Studio (JDK 17 e SDK 37):

```powershell
npx expo run:android
```

APK de produção:

```powershell
npx expo prebuild -p android; cd android; .\gradlew assembleRelease
```

O APK é assinado com a chave de testes do modelo do Expo. Serve para uso pessoal. Para distribuir publicamente, crie a sua chave e guarde-a fora do Git.

Se o Gradle reclamar de caminhos longos ou arquivos em uso, copie o projeto para uma pasta curta fora do OneDrive, como `C:\dev\CineShelf`.

## Por que não o Expo Go

O Expo Go abre a interface, mas não contém a Share Extension. O compartilhamento só existe no app compilado.

## Configuração por arquivo (opcional)

Copie `.env.example` para `.env.local` para embutir chaves no build. Elas podem ser lidas por quem tiver o arquivo do app, então faça isso só em builds que não serão publicados.
