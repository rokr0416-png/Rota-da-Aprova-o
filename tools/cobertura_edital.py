#!/usr/bin/env python3
"""Confere quais itens do Anexo III (Conhecimentos Específicos) têm tópico no app e lista tópicos sem item correspondente.

Uso: python3 tools/cobertura_edital.py

A lista de itens foi lida do edital 002/2026 por resumo, não literalmente. Confira os itens marcados com
'verificar' no PDF do edital antes de mudar o conteúdo. O script só lê; não altera nada.
"""
import json, os, sys

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'content')

# item do edital -> lista de (disciplina, índice do tópico)
ITENS = [
    ('Estado, Governo e Administração Pública', [('adm', 0)]),
    ('Direito Administrativo: conceito, fontes e princípios', [('adm', 0), ('adm', 1)]),
    ('Ato administrativo: conceito, requisitos, atributos, classificação e espécies', [('adm', 3)]),
    ('Invalidação, anulação e revogação', [('adm', 4)]),
    ('Prescrição', [('adm', 4)]),
    ('CF/88 arts. 1º a 4º', [('const', 7)]),
    ('CF/88 arts. 5º a 11', [('const', 0), ('const', 1), ('const', 2), ('const', 8)]),
    ('CF/88 arts. 18 a 31', [('const', 3), ('const', 10), ('const', 11)]),
    ('CF/88 arts. 37 a 41', [('const', 4), ('const', 12)]),
    ('CF/88 art. 144', [('const', 6)]),
    ('Código Penal arts. 121 a 183', [('penal', i) for i in (0, 1, 2, 3, 4, 7, 8, 9, 10)]),
    ('Código Penal arts. 312 a 337-A', [('penal', 5), ('penal', 6), ('penal', 11)]),
    ('Lei 13.022/2014 (Guardas Municipais)', [('gcm', i) for i in range(5)]),
    ('Lei 10.826/2003 (armas de fogo)', [('extra', 0), ('extra', 24), ('extra', 25), ('extra', 26), ('extra', 27)]),
    ('Lei 13.869/2019 arts. 1º a 9º (abuso de autoridade)', [('extra', 1), ('extra', 42)]),
    ('ECA arts. 1º a 18, 60 a 69, 74 a 85 e 98 a 114', [('extra', i) for i in (2, 3, 28, 29, 30, 31, 32, 33, 34, 35)]),
    ('Lei 11.343/2006 e Lei 13.840/2019 (drogas)', [('extra', 4)] + [('extra', i) for i in range(9, 15)]),
    ('Lei 10.741/2003 (Estatuto do Idoso)', [('extra', 6)] + [('extra', i) for i in range(15, 20)]),
    ('Lei 12.288/2010 (Igualdade Racial)', [('extra', 7), ('extra', 41)]),
    ('Lei 13.146/2015 (Pessoa com Deficiência)', [('extra', 8), ('extra', 36), ('extra', 37), ('extra', 38)]),
    ('Lei 6.683/1979 (Lei da Anistia)', [('dh', 0), ('dh', 8)]),
    ('Lei 9.474/1997 (refugiados)', [('dh', 0), ('dh', 9)]),
    ('Decretos 591/1992 e 592/1992', [('dh', 1), ('dh', 3)]),
    ('Lei 12.986/2014 (CNDH)', [('dh', 0), ('dh', 8)]),
    ('Declarações: direitos da criança e povos indígenas', [('dh', 7)]),
    ('CEDAW', [('dh', 5)]),
    ('Convenção contra o Crime Organizado Transnacional', [('dh', 6)]),
    ('Convenção de Belém do Pará', [('dh', 5)]),
    ('Convenção Americana de Direitos Humanos', [('dh', 4)]),
    ('Declaração Universal dos Direitos Humanos', [('dh', 2)]),
    ('Lei 11.340/2006 (Maria da Penha)', [('extra', 5)] + [('extra', i) for i in range(20, 24)]),
    ('Lei 7.716/1989 (preconceito de raça ou cor)', [('extra', 7), ('extra', 39), ('extra', 40)]),
    ('Lei 12.852/2013 (Estatuto da Juventude)', [('dh', 0), ('dh', 10)]),
]

# tópicos do app cujo artigo/lei não aparece nos itens acima segundo o resumo lido: conferir no PDF
VERIFICAR = {
    ('const', 2): 'inclui nacionalidade e direitos políticos (arts. 12 a 17); o resumo lido do edital diz "arts. 5º ao 11"',
    ('const', 8): 'inclui eleições (arts. 15 e 16)',
    ('const', 9): 'nacionalidade e símbolos (arts. 12 e 13)',
}

def main():
    ordem = json.load(open(os.path.join(RAIZ, '_ordem.json'), encoding='utf-8'))['ordem']
    disc = {d: json.load(open(os.path.join(RAIZ, d + '.json'), encoding='utf-8')) for d in ordem}
    usados, erros = set(), 0
    print('Itens do edital -> tópicos do app\n')
    for item, refs in ITENS:
        ok = []
        for d, i in refs:
            try:
                ok.append('%s-%d' % (d, i)); disc[d]['topicos'][i]; usados.add((d, i))
            except (KeyError, IndexError):
                print('  ERRO: %s referencia %s-%d, que não existe' % (item, d, i)); erros += 1
        print('  %-70s %s' % (item[:70], ', '.join(ok) if ok else 'SEM TÓPICO'))
    print('\nTópicos sem item mapeado acima (podem pertencer a "Noções de Direito Administrativo e Constitucional", de Conhecimentos Gerais, que o resumo lido não detalhava):')
    sem = 0
    for d in ('adm', 'const', 'gcm', 'penal', 'extra', 'dh'):
        for i, t in enumerate(disc[d]['topicos']):
            if (d, i) not in usados:
                sem += 1; print('  %s-%d  %s' % (d, i, t['t']))
    if not sem:
        print('  nenhum')
    print('\nPara verificar no PDF do edital:')
    for (d, i), msg in VERIFICAR.items():
        print('  %s-%d  %s: %s' % (d, i, disc[d]['topicos'][i]['t'], msg))
    print('\nDisciplinas de Conhecimentos Gerais (port, info, mat) não são conferidas aqui: o resumo do edital lido não trazia esses itens.')
    return 1 if erros else 0

if __name__ == '__main__':
    sys.exit(main())
