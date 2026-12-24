"""Die sieben Originalfarben. Die Werte stehen als Materialfarben in den CAD-Dateien des Herstellers (hier als sRGB)."""
import random
FARBEN = dict(weiss='#f0ede2', schwarzgrau='#3e3e3c', blau='#00baf6', gelb='#f5df00', gruen='#009e23', orange='#f86b00', rot='#eb2b18')
BUNT = ['blau', 'rot', 'gelb', 'gruen', 'orange', 'weiss']            # je Modul ohne Schwarzgrau: einzelne dunkle Felder reißen Löcher in den Buchstaben
JE_BUCHSTABE = ['rot', 'orange', 'gelb', 'blau', 'schwarzgrau', 'gruen']      # jede der sieben Shopfarben einmal: das letzte I ist der grüne Turm, CONNECT ist weiß
def simpli_farben(letters, je='modul', seed=4, held=True):
    """{(Buchstabe, (Reihe, a, b)): Farbe}; Nachbarn bekommen nie dieselbe Farbe, alle Farben kommen etwa gleich oft vor. Das letzte I endet oben im gelben Helden."""
    if je == 'buchstabe': return {(i, c): JE_BUCHSTABE[i % 6] for i, (_, _, cs) in enumerate(letters) for c in cs}
    rnd = random.Random(seed); F = {(5, (4, letters[5][1], letters[5][1]+2)): 'gelb'} if held else {}; n = dict.fromkeys(BUNT, 0)
    near = lambda p, q: (p[0] == q[0] and p[1] <= q[2]+1 and q[1] <= p[2]+1) or (abs(p[0]-q[0]) == 1 and p[1] < q[2] and q[1] < p[2])
    for i, (_, _, cs) in enumerate(letters):
        for c in sorted(cs):
            taken = {f for (_, q), f in F.items() if near(c, q)}; free = [f for f in BUNT if f not in taken] or BUNT
            f = min(free, key=lambda f: n[f]*(1.6 if f == 'weiss' else 1)+rnd.random()*1.5); F[(i, c)] = f; n[f] += 1
    return F
