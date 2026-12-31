# Matriz Mucambo

Plataforma de estudo para o concurso da GCM de Mucambo/CE (edital 002/2026): 123 tópicos do conteúdo programático, 930 questões comentadas, simulado, caderno de erros, revisão espaçada, plano de estudos e tema escuro.

É um app de página única, sem servidor: um só `index.html` gerado a partir dos arquivos abaixo.

## Estrutura

```
content/    um JSON por disciplina (adm, const, info, mat, gcm, extra, dh, penal, port)
            _ordem.json define a ordem em que são carregadas
app/        index.html (esqueleto), styles.css, sw.js (funcionar sem internet), icons/
            core.js (eventos), store.js (IndexedDB), sync.js (GitHub), nuvem.js (Google)
            js/ (interface, por assunto; o build junta na ordem do número, num só escopo)
                Plano, Simulado, SyncRepo e SyncGoogle são módulos: o estado fica
                dentro deles e o resto do app só usa o que o `return` de cada um expõe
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

O progresso fica no **IndexedDB** do navegador. Cada ação é um evento num registro só de acréscimo (`app/core.js`, `app/store.js`); o estado da tela é calculado a partir dele. O progresso da versão anterior (localStorage) é migrado na primeira abertura e o original é preservado; ele não entra nas métricas novas.

Para estudar em vários aparelhos, use **Dados > Estudar em vários aparelhos**:

1. Crie um repositório **privado** com um README.
2. Crie uma chave **fine-grained** limitada a esse repositório, com **Contents: Read and write**.
3. Informe `usuario/repositorio` e a chave. A chave fica só na memória: é preciso colar de novo ao reabrir o app.

Cada aparelho publica arquivos imutáveis em `devices/<aparelho>/events/*.jsonl`. A branch é atualizada sem força; se outro aparelho gravou antes, a rodada é repetida.

Regras: revisões, respostas e erros dos aparelhos se somam; plano e marcações seguem a ordem lógica dos eventos; zerar, importar ou restaurar abre uma nova "época", e o que outro aparelho fez sem saber disso não volta.

**Sincronização antiga (Gist):** o app não grava mais nele. Há um botão para importar o que está lá.

**Recuperação:** baixe o arquivo em **Dados** (contém estado, eventos e legado). Ao importar, escolha juntar ou substituir. O app também guarda cópias antes de ações destrutivas.

**Limites:** uma chave acessível ao JavaScript da página ainda pode ser lida por código malicioso nela (XSS) enquanto a aba estiver conectada. Todos os sites em `usuario.github.io` compartilham a mesma origem e o mesmo armazenamento.

O GitHub Pages gratuito exige repositório público. Isso torna público o conteúdo (questões e textos), mas não o progresso, que fica no seu repositório privado.

## Sincronizar pela conta Google (Firebase)

Fica **desligado** enquanto `app/nuvem.json` for `null`. Para ligar, em console.firebase.google.com:

1. Crie um projeto no plano Spark.
2. Em **Authentication**, ative o provedor Google e autorize o domínio `rokr0416-png.github.io`.
3. Crie o **Firestore** em modo de produção (região `southamerica-east1`).
4. Em **Rules**, cole o conteúdo de `firestore.rules` e publique.
5. Adicione um app Web e copie o `firebaseConfig` para `app/nuvem.json`, como JSON (nomes entre aspas). A chave de API do Firebase identifica o projeto e não é segredo; quem protege os dados são as regras. Nunca coloque ali chave de conta de serviço.

Depois do login, o progresso sobe e desce sozinho em **Dados**. O login fica salvo no aparelho; em aparelho que não é seu, toque em Sair (o progresso local continua lá). Os eventos ficam em `users/<uid>/lotes`, em documentos que o app não altera nem apaga.

Testes, nos emuladores oficiais (precisa de Java 21): `npm run test:nuvem`. Eles não fazem parte do `npm test` nem da publicação, e não cobrem a janela de login do Google nem o projeto real.

**Limite:** todos os sites em `rokr0416-png.github.io` dividem a mesma origem, então também alcançam o login salvo.

## Plano de estudos fixo

Ao abrir o app pela primeira vez (ou ao reajustar), cada tópico que falta recebe um dia (`plan.asg` no estado). O plano **não muda sozinho**: o tópico fica no dia marcado até ser revisado. Se o dia passa, ele vira **atrasado**: aparece em vermelho em "Plano de hoje", no cronograma (⚠ dia não cumprido), com um número na aba Plano, no título da página e no ícone do app instalado. "Reajustar plano" redistribui o que falta a partir de hoje. Depois da data da prova o plano para.

## Instalar como app

Em `dist/site` vão também `manifest.webmanifest`, `sw.js` e `icons/`. No Chrome do Android aparece **Instalar app**; no iPhone, Compartilhar > **Adicionar à Tela de Início**. Depois do primeiro acesso o app abre sem internet. Para trocar o ícone, substitua os PNGs de `app/icons/` (ou ajuste `tools/make_icons.py`) e rode o build.

## Publicação como artefato do Claude

`dist/artifact.html` é o mesmo app sem o invólucro HTML. Lá o progresso sincroniza pela conta do Claude.
