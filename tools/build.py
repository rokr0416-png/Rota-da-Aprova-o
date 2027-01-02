#!/usr/bin/env python3
"""Monta o Matriz Mucambo a partir de content/ + app/.

Uso:  python3 tools/build.py

Gera em dist/:
  site/               tudo o que vai para o Firebase Hosting: index.html, version.json, sw.js,
                      manifest.webmanifest, icons/, .nojekyll
  artifact.html       fragmento para publicar como artefato do Claude
"""
import hashlib, json, os, shutil, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, 'content')
APP = os.path.join(ROOT, 'app')
DIST = os.environ.get('ROTA_DIST') or os.path.join(ROOT, 'dist')


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def read_app():
    """A interface é um só escopo, dividida por assunto em app/js/ e montada na ordem do número do arquivo."""
    d = os.path.join(APP, 'js')
    return '(function(){\n' + ''.join(read(os.path.join(d, n)) for n in sorted(os.listdir(d)) if n.endswith('.js')) + '})();\n'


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
            for extra in ('q2', 'q3'):
                if extra in t and len(t[extra]) != 5: errs.append(w + ' ' + extra + '!=5')
            for j, q in enumerate(t.get('q', []) + t.get('q2', []) + t.get('q3', [])):
                nq += 1
                x = '%s q%d' % (w, j)
                if not q.get('q') or not q.get('e'): errs.append(x + ' vazio')
                a = q.get('a', [])
                if len(a) != 4: errs.append(x + ' opcoes!=4')
                elif len(set(a)) != 4: errs.append(x + ' opcoes repetidas')
                c = q.get('c')
                if isinstance(c, int) and 0 <= c < 4: dist[c] += 1
                else: errs.append(x + ' c invalido')
    for d in D:
        for i, t in enumerate(d['topicos']):
            for b in t.get('nc', []):
                if not b.get('t') or not b.get('k') or len(b.get('i', [])) < 2 or any(len(x) != 3 or not all(x) for x in b['i']):
                    errs.append('%s#%d bloco "nao confunda" incompleto' % (d['id'], i))
        if any(len(g) != 2 or not all(g) for g in d.get('g', [])):
            errs.append(d['id'] + ' glossario invalido')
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
    js = '\n'.join([read(os.path.join(APP, n)) for n in ('core.js', 'store.js', 'nuvem.js')] + [read_app()])

    # firebaseConfig do projeto; null = login Google desligado. ROTA_NUVEM troca o arquivo (testes).
    nuvem = json.loads(read(os.environ.get('ROTA_NUVEM') or os.path.join(APP, 'nuvem.json')))
    vendor = ['firebase-app-compat.js', 'firebase-auth-compat.js'] if nuvem else []
    sdk = [read(os.path.join(ROOT, 'node_modules', 'firebase', n)) for n in vendor]

    h = hashlib.sha1()
    for part in [data, tpl, css, js, read(os.path.join(APP, 'sw.js')), json.dumps(nuvem)] + sdk:
        h.update(part.encode('utf-8'))
    bid = h.hexdigest()[:8]
    tz = datetime.timezone(datetime.timedelta(hours=-3))
    at = datetime.datetime.now(tz).strftime('%d/%m/%Y %H:%M')
    build = {'id': bid, 'at': at}

    inject = '<script>window.__D=' + data.replace('<', '\\u003c') + ';window.__BUILD=' + json.dumps(build) + ';window.__NUVEM=' + json.dumps(nuvem).replace('<', '\\u003c') + ';</script>'
    frag = tpl.replace('/*STYLES*/', css).replace('/*SCRIPT*/', js).replace('<!--DATA-->', inject)

    head_extra = ('<link rel="manifest" href="manifest.webmanifest"><link rel="icon" type="image/png" href="icons/icon-192.png">'
                  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><meta name="theme-color" content="#0d1a38">'
                  '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">'
                  '<meta name="apple-mobile-web-app-title" content="Rota da Aprovação">')
    wrap = ('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' + head_extra +
            '<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}'
            'body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>')
    page = frag.replace('<title>Matriz Mucambo</title>', '<title>Rota da Aprovação</title>', 1)
    full = wrap + page + '</body></html>'

    manifest = {
        'name': 'Rota da Aprovação', 'short_name': 'Rota', 'lang': 'pt-BR',
        'description': 'Plataforma de estudo para o concurso da GCM de Mucambo/CE.',
        'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'portrait',
        'background_color': '#0d1a38', 'theme_color': '#0d1a38',
        'icons': [
            {'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any'},
            {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any'},
            {'src': 'icons/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
        ],
    }
    sw = read(os.path.join(APP, 'sw.js')).replace('/*BUILD*/', bid)
    sw = sw.replace('/*VENDOR*/', ''.join(", 'vendor/%s'" % n for n in vendor))

    # dist/site = exatamente o que vai para o Firebase Hosting
    site = os.path.join(DIST, 'site')
    if os.path.isdir(site):
        shutil.rmtree(site)
    os.makedirs(os.path.join(site, 'icons'))
    open(os.path.join(site, 'index.html'), 'w', encoding='utf-8').write(full)
    open(os.path.join(site, 'version.json'), 'w', encoding='utf-8').write(json.dumps(build))
    open(os.path.join(site, 'manifest.webmanifest'), 'w', encoding='utf-8').write(json.dumps(manifest, ensure_ascii=False, indent=1))
    open(os.path.join(site, 'sw.js'), 'w', encoding='utf-8').write(sw)
    open(os.path.join(site, '.nojekyll'), 'w').write('')
    for f in os.listdir(os.path.join(APP, 'icons')):
        shutil.copy(os.path.join(APP, 'icons', f), os.path.join(site, 'icons', f))

    if vendor:
        os.makedirs(os.path.join(site, 'vendor'))
        for n, code in zip(vendor, sdk):
            open(os.path.join(site, 'vendor', n), 'w', encoding='utf-8').write(code)

    os.makedirs(DIST, exist_ok=True)
    open(os.path.join(DIST, 'artifact.html'), 'w', encoding='utf-8').write(frag)
    open(os.path.join(DIST, 'data.json'), 'w', encoding='utf-8').write(data)
    print('ok build', bid, at, '| site/index.html', len(full) // 1024, 'KB')


if __name__ == '__main__':
    main()
