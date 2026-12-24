# Biblioteca compartilhada

Só **uma pessoa** faz esta configuração. Quem recebe o convite não precisa de nada além do app.

## 1. Criar o servidor

1. Crie uma conta e um projeto gratuito em https://supabase.com, na região São Paulo.
2. Abra **SQL Editor**, cole todo o conteúdo de [`supabase/migrations/0001_cineshelf.sql`](../supabase/migrations/0001_cineshelf.sql) e clique em **Run**. Execute uma única vez.
3. Em **Authentication → Sign In / Providers**:
   - ative **Allow anonymous sign-ins**, para entrar só com o nome;
   - se forem usar e-mail e senha, desative **Confirm email**. O envio de e-mails do plano gratuito é muito limitado.
4. Em **Project Settings → API Keys**, copie a chave **publicável** (`sb_publishable_…`). A URL do projeto está em **Data API**.

> Nunca use a chave secreta (`sb_secret_…` ou `service_role`): ela ignora as regras de acesso. O app a recusa quando começa com `sb_secret_`.

## 2. Configurar o app

**Ajustes → Servidor de sincronização**: preencha a URL e a chave publicável e toque em **Salvar servidor**.

## 3. Convidar

1. **Juntos → Começar**: escolha seu nome. Prefira **Criar com e-mail**, que permite recuperar a conta.
2. Crie a biblioteca e toque em **Gerar convite**.
3. Envie a mensagem inteira. Ela contém o código e o endereço do servidor.
4. A outra pessoa abre **Juntos → Tenho um convite** e toca em **Colar convite**.

O WhatsApp não torna links `cineshelf://` clicáveis, por isso o caminho é copiar e colar.

O convite vale 7 dias, para até 5 pessoas. Quem o tiver pode entrar, então envie só para quem você conhece.

## Papéis

| Papel | Ver | Adicionar e remover | Convidar e alterar papéis |
| --- | --- | --- | --- |
| Quem criou | ✓ | ✓ | ✓ |
| Pode editar | ✓ | ✓ | |
| Só ver | ✓ | | |

As regras são aplicadas pelo banco, não apenas pelo app.
