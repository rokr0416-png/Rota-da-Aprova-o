# Matriz Mucambo

Plataforma de estudo para o concurso da GCM de Mucambo/CE (edital 002/2026): 123 tópicos do conteúdo programático, 925 questões comentadas, simulado, caderno de erros, revisão espaçada, plano de estudos e tema escuro.

É um app de página única, sem servidor: um só `index.html` gerado a partir dos arquivos abaixo.

## Estrutura

```
content/    um JSON por disciplina (adm, const, info, mat, gcm, extra, dh, penal, port)
            _ordem.json define a ordem em que são carregadas
app/        index.html (esqueleto), styles.css, app.js, sw.js (funcionar sem internet), icons/
tools/      build.py  (valida o conteúdo e monta dist/), make_icons.py (gera os ícones)
tests/      e2e.js    (testes de ponta a ponta com Playwright)
.github/    pages.yml (publica no GitHub Pages a cada push na main)
dist/       resultado do build (não vai para o git)
```

## Comandos

```
python3 tools/build.py        # valida e gera dist/site/ (vai para o Pages) e dist/artifact.html
npm install && npx playwright install chromium   # só na primeira vez
node tests/e2e.js             # roda os testes
```

## Regras para mexer no conteúdo

- **Não reordene nem renomeie** tópicos e questões existentes. O progresso de cada pessoa é guardado por tópico/posição (`id da disciplina` + índice). Para acrescentar, coloque no fim da lista da disciplina.
- Cada tópico: `t` (título), `r` (regras, no mínimo 3), `p` (pegadinhas, no mínimo 2), `q` (5 questões), opcionalmente `q2` (mais 5).
- Cada questão: `q` (enunciado), `a` (4 alternativas diferentes), `c` (índice 0 a 3 da correta), `e` (explicação).
- O `build.py` recusa o build se alguma regra for violada e mostra a distribuição do gabarito (A/B/C/D). Procure manter equilibrado.

## Publicação (GitHub Pages)

1. Crie o repositório e envie estes arquivos para a branch `main`.
2. Em **Settings > Pages**, em *Build and deployment > Source*, escolha **GitHub Actions**.
3. A cada push na `main`, o `pages.yml` roda o build e publica. O endereço fica em `https://rokr0416-png.github.io/Rota-da-Aprova-o/`.

Quem já abriu o app recebe um aviso "Há uma versão nova do app" (compara `version.json`) e atualiza com um toque. A tela **Dados > Versão do app** tem o botão "Verificar atualização".

## Progresso e sincronização entre aparelhos

Sem sincronização, o progresso fica salvo no navegador de cada aparelho (localStorage).

Para estudar em vários aparelhos, use **Dados > Estudar em vários aparelhos**. O app guarda o progresso num **Gist secreto** da sua conta do GitHub (arquivo `progresso.json`, descrição "Rota da Aprovação — progresso"):

1. Crie uma chave clássica do GitHub só com a permissão `gist` (o app traz o link já preenchido) e escolha "No expiration".
2. Cole a chave em cada aparelho e toque em Conectar. A chave fica guardada só naquele aparelho e nunca entra no repositório nem no arquivo de progresso.
3. O progresso sobe 2,5 s depois de cada alteração e desce quando o app é aberto ou volta ao primeiro plano. Vale o dado mais recente.
4. Na primeira conexão, se o aparelho e a nuvem já tiverem progresso diferente, o app pergunta qual manter.

Zerar o progresso em um aparelho zera nos outros. **Baixar progresso** continua disponível como cópia de segurança.

O GitHub Pages gratuito exige repositório público. Isso torna público o conteúdo (questões e textos), mas não o progresso, que fica no Gist secreto.

## Plano de estudos fixo

Ao abrir o app pela primeira vez (ou ao reajustar), cada tópico que falta recebe um dia (`plan.asg` no estado). O plano **não muda sozinho**: o tópico fica no dia marcado até ser revisado. Se o dia passa, ele vira **atrasado**: aparece em vermelho em "Plano de hoje", no cronograma (⚠ dia não cumprido), com um número na aba Plano, no título da página e no ícone do app instalado. "Reajustar plano" redistribui o que falta a partir de hoje. Depois da data da prova o plano para.

## Instalar como app

Em `dist/site` vão também `manifest.webmanifest`, `sw.js` e `icons/`. No Chrome do Android aparece **Instalar app**; no iPhone, Compartilhar > **Adicionar à Tela de Início**. Depois do primeiro acesso o app abre sem internet. Para trocar o ícone, substitua os PNGs de `app/icons/` (ou ajuste `tools/make_icons.py`) e rode o build.

## Publicação como artefato do Claude

`dist/artifact.html` é o mesmo app sem o invólucro HTML. Lá o progresso sincroniza pela conta do Claude.
