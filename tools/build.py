#!/usr/bin/env python3
"""Monta o Matriz Mucambo a partir de content/ + app/.

Uso:  python3 tools/build.py

Gera em dist/:
  index.html          página completa (GitHub Pages / arquivo avulso, com viewport)
  artifact.html       fragmento para publicar como artefato do Claude
  version.json        identificador da versão (o app compara para avisar de atualização)
  .nojekyll
"""
import hashlib, json, os, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, 'content')
APP = os.path.join(ROOT, 'app')
DIST = os.path.join(ROOT, 'dist')


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def load_content():
    ordem = json.load(open(os.path.join(CONTENT, '_ordem.json'), encoding='utf-8'))['ordem']
    return [json.load(open(os.path.join(CONTENT, i + '.json'), encoding='utf-8')) for i in ordem]


def validate(D):
    errs, nt, nq, dist = [], 0, 0, [0, 0, 0, 0]
    ids = set()
    for d in D:
        if d['id'] in ids:
            errs.append('id duplicado ' + d['id'])
        ids.add(d['id'])
        for i, t in enumerate(d['topicos']):
            nt += 1
            w = '%s#%d' % (d['id'], i)
            if not t.get('t'): errs.append(w + ' sem titulo')
            if len(t.get('r', [])) < 3: errs.append(w + ' regras<3')
            if len(t.get('p', [])) < 2: errs.append(w + ' pegadinhas<2')
            if len(t.get('q', [])) != 5: errs.append(w + ' questoes!=5')
            if 'q2' in t and len(t['q2']) != 5: errs.append(w + ' q2!=5')
            for j, q in enumerate(t.get('q', []) + t.get('q2', [])):
                nq += 1
                x = '%s q%d' % (w, j)
                if not q.get('q') or not q.get('e'): errs.append(x + ' vazio')
                a = q.get('a', [])
                if len(a) != 4: errs.append(x + ' opcoes!=4')
                elif len(set(a)) != 4: errs.append(x + ' opcoes repetidas')
                c = q.get('c')
                if isinstance(c, int) and 0 <= c < 4: dist[c] += 1
                else: errs.append(x + ' c invalido')
    return errs, nt, nq, dist


def main():
    D = load_content()
    errs, nt, nq, dist = validate(D)
    print('disciplinas:', ', '.join('%s:%d' % (d['id'], len(d['topicos'])) for d in D))
    print('topicos:', nt, '| questoes:', nq, '| gabarito A/B/C/D:', dist)
    if errs:
        print('ERROS:'); [print(' -', e) for e in errs]; sys.exit(1)

    data = json.dumps(D, ensure_ascii=False, separators=(',', ':'))
    tpl = read(os.path.join(APP, 'index.html'))
    css = read(os.path.join(APP, 'styles.css'))
    js = read(os.path.join(APP, 'app.js'))

    h = hashlib.sha1()
    for part in (data, tpl, css, js):
        h.update(part.encode('utf-8'))
    bid = h.hexdigest()[:8]
    tz = datetime.timezone(datetime.timedelta(hours=-3))
    at = datetime.datetime.now(tz).strftime('%d/%m/%Y %H:%M')
    build = {'id': bid, 'at': at}

    inject = '<script>window.__D=' + data.replace('<', '\\u003c') + ';window.__BUILD=' + json.dumps(build) + ';</script>'
    frag = tpl.replace('/*STYLES*/', css).replace('/*SCRIPT*/', js).replace('<!--DATA-->', inject)

    wrap = ('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
            '<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}'
            'body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>')
    full = wrap + frag + '</body></html>'

    os.makedirs(DIST, exist_ok=True)
    open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8').write(full)
    open(os.path.join(DIST, 'artifact.html'), 'w', encoding='utf-8').write(frag)
    open(os.path.join(DIST, 'version.json'), 'w', encoding='utf-8').write(json.dumps(build))
    open(os.path.join(DIST, '.nojekyll'), 'w').write('')
    open(os.path.join(DIST, 'data.json'), 'w', encoding='utf-8').write(data)
    print('ok build', bid, at, '| index.html', len(full) // 1024, 'KB')


if __name__ == '__main__':
    main()
