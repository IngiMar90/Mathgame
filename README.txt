Stærðfræðiþjálfun PWA

Skrár:
- index.html
- styles.css
- app.js
- manifest.json
- sw.js
- icons/

Til að nota sem vefforrit:
1. Settu allar skrárnar á vefhýsingu sem styður static files.
2. Best er að nota GitHub Pages eða Netlify.
3. Opnaðu index.html í gegnum vefslóð (ekki bara tvísmella á skrána ef þú vilt fulla PWA virkni).
4. Í Chrome má síðan velja "Install app" eða nota takkann "Setja upp app" ef hann birtist.

GitHub Pages - mjög einfalt:
1. Búðu til GitHub account ef þú átt ekki.
2. Búðu til nýtt repository.
3. Hladdu inn öllum skránum úr þessari möppu.
4. Í repository: Settings > Pages.
5. Veldu að birta frá main branch / root.
6. Þá færðu link sem þú getur opnað á Chromebook.

Netlify - líka mjög einfalt:
1. Farðu á netlify.com og skráðu þig inn.
2. Dragðu math_pwa möppuna inn á Deploy síðu.
3. Þá færðu strax vefslóð.

Gögn:
- Forritið vistar gögn í vafra tækisins (localStorage).
- Hvert tæki heldur sínum gögnum.
- Ef þú vilt miðlæga gagnageymslu fyrir öll tæki, þarf síðar að tengja gagnagrunn.
