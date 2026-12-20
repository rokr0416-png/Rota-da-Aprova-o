#!/usr/bin/env python3
"""Gera os ícones do app em app/icons/ (escudo amarelo com marca de aprovado sobre azul-marinho)."""
import os, cairocffi as cairo

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'app', 'icons')
NAVY, YEL = (0x0d / 255, 0x1a / 255, 0x38 / 255), (1.0, 0xc7 / 255, 0x2c / 255)


def draw(size, rounded):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size)
    c = cairo.Context(s)
    c.scale(size / 512.0, size / 512.0)
    c.set_source_rgb(*NAVY)
    if rounded:  # ícone "any": cantos arredondados, fundo transparente fora
        r = 112
        c.new_sub_path()
        for cx, cy, a in ((512 - r, r, -90), (512 - r, 512 - r, 0), (r, 512 - r, 90), (r, r, 180)):
            c.arc(cx, cy, r, a * 3.14159265 / 180, (a + 90) * 3.14159265 / 180)
        c.close_path()
        c.fill()
    else:        # ícone "maskable" e Apple: fundo cheio
        c.paint()
    # escudo (ampliado 1,2x; continua dentro da zona segura do maskable)
    c.translate(256, 257); c.scale(1.2, 1.2); c.translate(-256, -257)
    c.move_to(256, 104)
    c.line_to(376, 146)
    c.line_to(376, 250)
    c.curve_to(376, 332, 322, 384, 256, 410)
    c.curve_to(190, 384, 136, 332, 136, 250)
    c.line_to(136, 146)
    c.close_path()
    c.set_source_rgb(*YEL)
    c.fill()
    # marca de aprovado
    c.set_source_rgb(*NAVY)
    c.set_line_width(30)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.move_to(194, 262); c.line_to(240, 308); c.line_to(322, 206)
    c.stroke()
    return s


os.makedirs(OUT, exist_ok=True)
for name, size, rounded in (('icon-512.png', 512, True), ('icon-192.png', 192, True),
                            ('icon-maskable-512.png', 512, False), ('apple-touch-icon.png', 180, False)):
    draw(size, rounded).write_to_png(os.path.join(OUT, name))
    print('ok', name)
