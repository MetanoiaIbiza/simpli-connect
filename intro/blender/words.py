"""Schrift aus Modulen: jede Zelle ist ein echtes Fach, 1 Einheit = 38 cm, 2 Einheiten = 80er-Format."""
U = .38
# je Buchstabe: Breite in Einheiten und Reihen von oben nach unten, Fach = (von, bis)
SIMPLI = [
 ('S', 4, [[(0,2),(2,4)], [(0,2)], [(0,2),(2,4)], [(2,4)], [(0,2),(2,4)]]),
 ('I', 2, [[(0,2)]]*5),
 ('M', 8, [[(0,2),(6,8)], [(0,2),(2,3),(3,5),(5,6),(6,8)], [(0,2),(3,5),(6,8)], [(0,2),(6,8)], [(0,2),(6,8)]]),
 ('P', 5, [[(0,2),(2,3),(3,5)], [(0,2),(3,5)], [(0,2),(2,3),(3,5)], [(0,2)], [(0,2)]]),
 ('L', 4, [[(0,2)], [(0,2)], [(0,2)], [(0,2)], [(0,2),(2,4)]]),
 ('I', 2, [[], [(0,2)], [(0,2)], [(0,2)], [(0,2)]]),            # oberstes Fach fehlt: der Held
]
CONNECT = [
 ('C', 3, [[(0,1),(1,3)], [(0,1)], [(0,1)], [(0,1)], [(0,1),(1,3)]]),
 ('O', 4, [[(0,1),(1,3),(3,4)], [(0,1),(3,4)], [(0,1),(3,4)], [(0,1),(3,4)], [(0,1),(1,3),(3,4)]]),
 ('N', 4, [[(0,1),(3,4)], [(0,1),(1,2),(3,4)], [(0,1),(2,3),(3,4)], [(0,1),(3,4)], [(0,1),(3,4)]]),
 ('N', 4, [[(0,1),(3,4)], [(0,1),(1,2),(3,4)], [(0,1),(2,3),(3,4)], [(0,1),(3,4)], [(0,1),(3,4)]]),
 ('E', 3, [[(0,1),(1,3)], [(0,1)], [(0,1),(1,3)], [(0,1)], [(0,1),(1,3)]]),
 ('C', 3, [[(0,1),(1,3)], [(0,1)], [(0,1)], [(0,1)], [(0,1),(1,3)]]),
 ('T', 3, [[(0,1),(1,2),(2,3)], [(1,2)], [(1,2)], [(1,2)], [(1,2)]]),
]
def place(word, gap=1):
    """[(Buchstabe, Startspalte, {(Reihe von unten, a, b)})] und Gesamtbreite"""
    out, x = [], 0
    for ch, w, rows in word:
        n = len(rows); out.append((ch, x, [(n-1-i, x+a, x+b) for i, r in enumerate(rows) for a, b in r])); x += w+gap
    return out, x-gap
if __name__ == '__main__':
    for w in (SIMPLI, CONNECT):
        L, n = place(w); g = [[' ']*n for _ in range(5)]
        for _, _, cs in L:
            for r, a, b in cs:
                for u in range(a, b): g[4-r][u] = '█'
        print(n); print('\n'.join(''.join(c*2 for c in r) for r in g)); print()
