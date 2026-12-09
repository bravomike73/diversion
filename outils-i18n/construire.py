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
  [/\bOrdres du tour (\d+) envoyés/g, 'Turn $1 orders sent'],
  [/\bOrdres du tour (\d+) renvoyés/g, 'Turn $1 orders returned'],
  [/\bil y a (\d+) h\b/g, '$1 h ago'],
  [/\b(\d+) h de route\)/g, '$1 h on the road)'],
];
'''
open(sys.argv[1], 'w', encoding='utf-8').write(out)
print(len(L))
