# FTC Skills

Site do torneio online FTC Skills: as equipes enviam o link do YouTube da melhor partida solo, os admins revisam e os vídeos aprovados entram no leaderboard (Brasil, Global e Mensal).

Ele é um **site estático** (HTML/CSS/JS, sem build) usando o **Supabase** como back-end (login, banco e regras de segurança). As duas partes são gratuitas.

## Páginas

| Página | O que faz |
|---|---|
| `index.html` | Leaderboard: abas Brasil, Global e Mensal, com um vídeo por equipe |
| `enviar.html` | Envio do link do YouTube, com limite de 3 por semana e checklist das regras |
| `equipe.html` | Login, cadastro da equipe e status dos envios (com o comentário do admin) |
| `regras.html` | Regulamento |
| `admin.html` | Fila de revisão: aprovar, reprovar ou ajustar a pontuação |

## Regras garantidas pelo servidor (`supabase/schema.sql`)

- No máximo 3 envios por equipe por semana, de segunda 00:00 a domingo 23:59 em Brasília. Envios reprovados também contam.
- Envios são bloqueados depois de 11/03/2027 23:59 (Brasília).
- Envios só entram pela função `submit_video`. Ela exige login e equipe cadastrada, confere se o número informado é o mesmo do cadastro e se todas as declarações e a autorização de uso do vídeo foram marcadas.
- Nome, e-mail e telefone do responsável ficam na tabela `submission_private`, que só a própria equipe e os admins conseguem ler. Mesmo com o vídeo público, esses dados não aparecem.
- A equipe não consegue aprovar o próprio vídeo nem mudar a pontuação. Só um admin consegue.
- O público só vê envios aprovados. Cada equipe vê os próprios envios, e os admins veem todos.
- No ranking vale a melhor pontuação aprovada. Se houver empate, fica na frente quem enviou primeiro.

---

## Como colocar no ar (cerca de 15 minutos)

### 1. Supabase (banco e login)
1. Crie uma conta em https://supabase.com e clique em **New project**. Escolha a região **South America (São Paulo)**.
2. Abra **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Abra **Project Settings → API** e copie a **Project URL** e a chave **anon public**.
4. Cole as duas em `js/config.js` (`SUPABASE_URL` e `SUPABASE_ANON_KEY`). A chave anon pode ficar pública, porque a segurança vem das regras do banco.

### 2. Hospedagem (Netlify, sem instalar nada)
1. Acesse https://app.netlify.com/drop e arraste a pasta `ftc-skills` inteira.
2. O site ganha um endereço do tipo `https://nome-aleatorio.netlify.app`. Dá para renomear em *Site configuration*.

> Também funciona na Vercel, no Cloudflare Pages ou no GitHub Pages. Qualquer hospedagem de site estático serve.

### 3. Configurar o login para o endereço do site
No Supabase, em **Authentication → URL Configuration**:
- **Site URL:** `https://seu-site.netlify.app/equipe.html`
- **Redirect URLs:** adicione `https://seu-site.netlify.app/**`

Sem isso, os links de confirmação de e-mail e de "esqueci a senha" apontam para o endereço errado.

### 4. Virar admin
1. Crie sua conta pelo site (em Entrar → Criar conta) e confirme o e-mail.
2. No **SQL Editor** do Supabase, rode:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'seu-email@exemplo.com';
   ```
3. Recarregue o site. O link **Admin** aparece no menu.

### 5. Domínio próprio (depois)
No Netlify, vá em **Domain management → Add a domain** e siga as instruções de DNS. Depois atualize a Site URL e as Redirect URLs no Supabase (passo 3) com o novo domínio.

### E-mails de confirmação
O Supabase gratuito manda poucos e-mails por hora, o suficiente para testar. Para o lançamento, configure um SMTP próprio (por exemplo Resend ou Brevo, ambos com plano grátis) em **Authentication → Emails → SMTP Settings**. Você também pode desligar a confirmação de e-mail em **Authentication → Providers → Email**.

---

## Ajustes comuns

- **Prêmios (texto mensal, meses com prêmio, valores do Top 3), data de início, Instagram:** `js/config.js`
- **Prazo final ou limite semanal:** mude em `js/config.js` **e** em `supabase/schema.sql` (funções `ftc_deadline` e `ftc_weekly_limit`), depois rode o SQL de novo.
- **Regulamento:** `regras.html`
- **Depois de mudar um arquivo `.js` ou `.css`:** aumente o número `?v=` nos links das páginas `.html` (por exemplo, de `?v=2` para `?v=3`). Sem isso, quem já visitou o site pode continuar vendo a versão antiga por até 10 minutos.

## Testar localmente

```bash
cd ftc-skills && python3 -m http.server 8765
```
Depois abra http://localhost:8765. Sem o Supabase configurado, o site abre em **modo demonstração**, com dados fictícios.
