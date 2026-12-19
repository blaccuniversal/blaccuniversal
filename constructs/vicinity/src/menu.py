# Vicinity Lounge & Bar menu data -> HTML for /constructs/vicinity/index.html
# Prices are PLACEHOLDERS in thousands of naira (e.g. 45 = \u20a645,000) based on typical
# Bodija lounge pricing for these brands -- swap in Vicinity's real price list before launch.
import re, html, os
def N(p): return '\u20a6{:,}'.format(round(p*1000))
def e(s): return html.escape(s, quote=True)

WHISKY = [
 ('Johnnie Walker Red Label', 45), ("William Lawson's", 35), ('Royal Circle', 22),
 ('8PM', 18), ('Captain Jack', 16), ('American Honey', 20),
]
COGNAC = [
 ('Hennessy VS', 85), ('Martell VS', 80), ('Old Captain VSOP', 30),
]
TEQUILA = [
 ('Sierra Tequila Blanco', 35), ('Sierra Tequila Reposado', 38), ('Olmeca Silver', 32),
]
RUM = [
 ('Bacardi Carta Blanca', 30), ('Squadron Dark Rum', 18), ('Caf\u00e9 Rum', 16),
]
GIN = [
 ("Gordon's London Dry", 28), ("Gordon's Pink", 30),
]
WINE = [
 ('4th Street Sweet Red', 12), ('Baron de Valls', 10), ('Ivory Cream', 10),
 ('Asconi', 14), ('Campari', 22), ('Sparkling Wine', 25),
]
COCKTAILS = [
 ('Vicinity Sunset', 8, 'Tequila, orange, grenadine, a squeeze of lime \u2014 the house pour'),
 ('Blue Hour', 8, 'Gin, blue cura\u00e7ao, lemon, soda \u2014 named for the courtyard at dusk'),
 ('Bodija Mule', 7, 'Vodka, ginger beer, lime, bitters'),
 ('Pool Table Punch', 9, 'Dark rum, passionfruit, pineapple, a float of grenadine'),
]
BITES = [
 ('Peppered Chicken', 8, 'Grilled and tossed in pepper sauce with onions and bell peppers'),
 ('Beef Suya', 7, 'Skewered and grilled to order, suya spice on the side'),
 ('Small Chops Platter', 12, 'Spring rolls, puff-puff, samosa and peppered gizzard'),
 ('Pepper Snails', 15, 'Snails in a spicy pepper sauce'),
 ('Loaded Fries', 6, 'Fries with a peppered beef or chicken topping'),
]

def compact(title, items):
    li = ''.join('<li><b>%s</b><i></i><span>%s</span></li>' % (e(n), N(p)) for n, p in items)
    return '<div class="mgrp mgrp--c"><h3 class="mgrp__t"><button type="button" data-acc>%s<em>%d</em></button></h3><div class="mgrp__b"><div class="mgrp__i"><ul class="plain">%s</ul></div></div></div>' % (e(title), len(items), li)

def full(title, items, note=None):
    li = ''.join('<li><b>%s</b><i></i><span>%s</span><small>%s</small></li>' % (e(n), N(p), e(d)) for n, p, d in items)
    return '<div class="mgrp"><h3 class="mgrp__t"><button type="button" data-acc>%s<em>%d</em></button></h3><div class="mgrp__b"><div class="mgrp__i">%s<ul class="dishes">%s</ul></div></div></div>' % (e(title), len(items), ('<p class="mgrp__n">%s</p>' % e(note)) if note else '', li)

W = lambda x: x.replace('mgrp mgrp--c', 'mgrp mgrp--c mgrp--wide')
spirits = '<div class="mrow">' + W(compact('Whisky & Scotch', WHISKY)) + W(compact('Cognac & Brandy', COGNAC)) + W(compact('Tequila', TEQUILA)) + '</div>' + \
          '<div class="mrow">' + W(compact('Rum', RUM)) + W(compact('Gin', GIN)) + W(compact('Wine & Liqueurs', WINE)) + '</div>'
cocktails = full('Signature Cocktails', COCKTAILS, 'House mixes \u2014 ask the bar for something off-list.')
bites = full('Bar Bites', BITES, 'Kitchen closes an hour before last call.')

panel = spirits + cocktails + bites

p = os.path.join(os.path.dirname(__file__), '..', 'index.html')
h = open(p, encoding='utf-8').read()
h = re.sub(r'<div class="panel" data-panel="bar">.*?</div>\s*(?=<p class="note)', '<div class="panel" data-panel="bar">%s</div>\n    ' % panel, h, count=1, flags=re.S)
open(p, 'w', encoding='utf-8').write(h)
print('ok', h.count('mgrp__t'))
