# assemble i18n-en.js à partir des fichiers d*.txt (fr ⇒ en)
import glob, sys, os
L = []
for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'd*.txt'))):
    for l in open(f, encoding='utf-8'):
        l = l.rstrip('\n')
        if not l.strip(): continue
        assert '`' not in l and '${' not in l, l
        if not l.startswith('#'): assert ' ⇒ ' in l, (f, l)
        L.append(l)
body = '\n'.join(L).replace('\\', '\\\\')
out = '/* DIV.version : dictionnaire français → anglais (voir i18n.js). Une ligne par phrase ou fragment : « français ⇒ anglais ».\n   « =phrase ⇒ … » : phrase entière seulement. Fichier produit par i18n/construire.py. */\nwindow.I18N_EN = `\n' + body + '\n`;\n'
out += r'''// règles à motifs, appliquées avant les fragments (ordre des mots différent en anglais)
window.I18N_EN_REGLES = [
  [/\bOrdres du tour (\d+) envoyés à l'arbitre\./g, 'Turn $1 orders sent to the umpire.'],
  [/\bOrdres du tour (\d+) envoyés/g, 'Turn $1 orders sent'],
  [/\bOrdres du tour (\d+) renvoyés/g, 'Turn $1 orders returned'],
  [/ sous les tirs (CAESAR|2S19) ennemis/g, ' under enemy $1 fire'],
  [/ sous les tirs de mortier ennemis/g, ' under enemy mortar fire'],
  [/\bSous le feu : tirs (CAESAR|2S19) ennemis/g, 'Under fire: enemy $1 fire'],
  [/\bSous le feu : tirs de mortier ennemis/g, 'Under fire: enemy mortar fire'],
  [/\bSous le feu : contre-batterie ennemie/g, 'Under fire: enemy counter-battery fire'],
  [/\bArtillerie : tirs (CAESAR|2S19) sur /g, 'Artillery: $1 fire on '],
  [/ : tirs de mortier sur /g, ': mortar fire on '],
  [/\bMêlée : attaquée en (\d{4}) par /g, 'Close combat: attacked at $1 by '],
  [/\bMêlée : attaque /g, 'Close combat: we attack '],
  [/\bMêlée : rencontre /g, 'Close combat: meeting engagement with '],
  [/ \(avec /g, ' (with '],
  [/\bMouvement : reste en (\d{4}), au contact\./g, 'Move: holding at $1, in contact.'],
  [/, au camp vers /g, ', at the camp around '],
  [/\bde pertes\)/g, 'losses)'],
  [/\bAppui LRU de (.+?) \(\+2\) : /g, 'MLRS support from $1 (+2): '],
  [/\bil y a (\d+) h\b/g, '$1 h ago'],
  [/\b(\d+) h de route\)/g, '$1 h on the road)'],
  [/\bBSD à (\d+) %/g, 'DSB at $1 %'],
];
'''
open(sys.argv[1], 'w', encoding='utf-8').write(out)
print(len(L))
