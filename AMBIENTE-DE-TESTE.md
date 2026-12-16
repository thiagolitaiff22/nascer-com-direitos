# Ambiente de teste (telas fictícias)

Toda mudança passa primeiro pelo site de teste e só depois vai para o site oficial.

## Os dois ambientes

| | Produção | Teste |
|---|---|---|
| Endereço | www.nascercomdireitos.com.br (GitHub Pages) | https://nascer-com-direitos-teste-git-teste-rl-advogados.vercel.app (Vercel, projeto `nascer-com-direitos-teste`) |
| Branch | `main` | `teste` |
| Dados | banco real (Supabase) | **inventados**, guardados só no navegador |
| Sistema, gestor e aplicativo de campo | sim | sim |

Quem decide o ambiente é o `config.js`, pelo endereço do site: nos endereços oficiais usa o banco real;
em qualquer outro (site de teste, computador) carrega o `ficticio.js` e o endereço do banco real nem é usado.

## Como testar uma mudança

1. A mudança vai para a branch `teste` (ou um PR para a `teste`).
2. A Vercel publica sozinha o site de teste em 1 a 2 minutos (só a branch `teste` gera site; as outras são ignoradas).
3. Abra o site de teste no computador (sistema) e no celular (`/campo.html`, o aplicativo). Um selo laranja
   **TESTE · dados fictícios** fica na lateral esquerda; tocando nele aparecem os logins de teste.
4. Faça o caminho da mudança e procure erros.
5. Deu certo: PR da `teste` para a `main`. Ao dar merge, o site oficial atualiza.

## Logins de teste (qualquer senha)

- **Sistema** (index.html), em "Entrar com e-mail": `gestor`, `closer`, `operacional`, `judicial`, `posvenda`, `supervisao`.
  O gestor também entra com o CPF `390.533.447-05`.
- **Aplicativo** (campo.html): supervisor CPF `529.982.247-25`, consultora CPF `111.444.777-35`, gestor CPF `390.533.447-05`.

## O que o modo fictício faz e não faz

- Criar, editar e apagar funciona e fica guardado no navegador: o que é cadastrado no aplicativo aparece no sistema.
  O botão **Zerar dados** (no selo) volta aos dados iniciais.
- Nada vai para o banco real, o Google Drive, o WhatsApp, o ZapSign ou o tribunal: essas respostas são imitações.
- **Não testa** as regras do banco (permissões/RLS), as funções do Supabase nem os scripts do Google.
  Mudança em SQL (`supabase/NN_*.sql`) continua precisando de cuidado à parte antes de rodar na produção.
- Função nova do banco chamada pelo site precisa de uma imitação em `ficticio.js` (lista `RPC`); sem ela a tela recebe vazio
  e o console avisa `[modo fictício] função sem imitação`.
