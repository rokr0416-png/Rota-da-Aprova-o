#!/usr/bin/env python3
"""Acrescenta o segundo conjunto de questões (q2) e corrige textos, a partir de um arquivo de lote.

Uso: python3 tools/novas_questoes.py lote.json

Lote: {"disciplina": "extra",
       "corrigir": [[indice_do_topico, "trecho atual", "trecho novo"]],
       "q2": {"indice_do_topico": [[enunciado, correta, [3 erradas], explicação, [3 motivos]]]}}

A posição da alternativa correta é escolhida aqui, para manter o gabarito equilibrado.
"""
import glob, hashlib, json, os, sys

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'content')


def gabarito():
    n = [0, 0, 0, 0]
    for f in glob.glob(os.path.join(RAIZ, '*.json')):
        if os.path.basename(f).startswith('_'):
            continue
        for t in json.load(open(f, encoding='utf-8'))['topicos']:
            for q in t['q'] + t.get('q2', []) + t.get('q3', []):
                n[q['c']] += 1
    return n


def trocar(obj, antes, depois, achou):
    if isinstance(obj, str):
        achou[0] += obj.count(antes)
        return obj.replace(antes, depois)
    if isinstance(obj, list):
        return [trocar(x, antes, depois, achou) for x in obj]
    if isinstance(obj, dict):
        return {k: trocar(v, antes, depois, achou) for k, v in obj.items()}
    return obj


def main():
    lote = json.load(open(sys.argv[1], encoding='utf-8'))
    caminho = os.path.join(RAIZ, lote['disciplina'] + '.json')
    original = open(caminho, encoding='utf-8').read()
    d = json.loads(original)

    for i, antes, depois in lote.get('corrigir', []):
        achou = [0]
        d['topicos'][i] = trocar(d['topicos'][i], antes, depois, achou)
        if not achou[0]:
            sys.exit('correção não encontrada no tópico %d: %s' % (i, antes))

    n = gabarito()
    for i, questoes in lote.get('q2', {}).items():
        t = d['topicos'][int(i)]
        if 'q2' in t or len(questoes) != 5:
            sys.exit('tópico %s: já tem q2 ou o lote não traz 5 questões' % i)
        usadas = {q['q'] for q in t['q']}
        t['q2'] = []
        for enunciado, certa, erradas, explica, motivos in questoes:
            if enunciado in usadas or len(erradas) != 3 or len(motivos) != 3:
                sys.exit('questão repetida ou incompleta: ' + enunciado)
            usadas.add(enunciado)
            # a menos usada; o desempate vem do enunciado, para não formar sequência previsível
            h = hashlib.sha1(enunciado.encode()).digest()
            c = min(range(4), key=lambda k: (n[k], h[k]))
            n[c] += 1
            a = list(erradas)
            a.insert(c, certa)
            e = explica + '\nPor que as outras erram:\n' + '\n'.join('• ' + m for m in motivos)
            t['q2'].append({'q': enunciado, 'a': a, 'c': c, 'e': e})

    indent = 1 if original.startswith('{\n ') else None
    texto = json.dumps(d, ensure_ascii=False, indent=indent, separators=None if indent else (',', ':'))
    open(caminho, 'w', encoding='utf-8').write(texto + ('\n' if original.endswith('\n') else ''))
    print('ok', lote['disciplina'], 'correções:', len(lote.get('corrigir', [])), 'tópicos com q2 novo:', len(lote.get('q2', {})))


if __name__ == '__main__':
    main()
