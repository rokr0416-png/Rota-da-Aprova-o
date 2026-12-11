# Matriz Mucambo

Plataforma de estudo para o concurso da GCM de Mucambo/CE (edital 002/2026): 123 tópicos do conteúdo programático, 925 questões comentadas, simulado, caderno de erros, revisão espaçada, plano de estudos e tema escuro.

É um app de página única, sem servidor: um só `index.html` gerado a partir dos arquivos abaixo.

## Estrutura

```
content/    um JSON por disciplina (adm, const, info, mat, gcm, extra, dh, penal, port)
            _ordem.json define a ordem em que são carregadas
app/        index.html (esqueleto), styles.css, app.js
tools/      build.py  (valida o conteúdo e monta dist/)
tests/      e2e.js    (testes de ponta a ponta com Playwright)
.github/    pages.yml (publica no GitHub Pages a cada push na main)
dist/       resultado do build (não vai para o git)
```

## Comandos

```
python3 tools/build.py        # valida e gera dist/index.html, dist/version.json, dist/artifact.html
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

## Progresso

Fora do Claude, o progresso fica salvo no navegador de cada aparelho (localStorage). Para levar de um aparelho a outro: **Dados > Baixar progresso** e, no outro, **Importar progresso**.

O GitHub Pages gratuito exige repositório público. Isso torna público todo o conteúdo (as questões e os textos).

## Publicação como artefato do Claude

`dist/artifact.html` é o mesmo app sem o invólucro HTML. Lá o progresso sincroniza pela conta do Claude.
