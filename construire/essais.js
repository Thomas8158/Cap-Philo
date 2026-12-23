// Essais dans un vrai navigateur : node construire/essais.js   (demande Playwright et Chromium)
// Ouvre toutes les pages en trois largeurs, puis rejoue les gestes d'un élève. Les fichiers sont ouverts depuis le dossier, sans serveur.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RACINE = path.resolve(__dirname, '..'), url = p => `file://${RACINE}/${p}`;
const seul = process.argv[2]; // node construire/essais.js recherche : un seul groupe
const erreurs = []; let faits = 0; // « node construire/essais.js croiser » : un seul groupe
const verifier = (nom, ok, detail = '') => { faits++; if (!ok) erreurs.push(`${nom} ${detail}`); console.log(ok ? '  ok  ' : 'ÉCHEC ', nom, ok ? '' : detail); };

const pages = fs.readdirSync(RACINE, { recursive: true }).filter(f => f.endsWith('.html') && !f.startsWith('construire') && !f.startsWith('.git')).sort();
const TAILLES = { telephone: [360, 740], tablette: [820, 1100], ordinateur: [1440, 900] };

async function onglet(nav, taille, options = {}) {
  const [width, height] = TAILLES[taille];
  const contexte = await nav.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: taille === 'telephone', ...options });
  const p = await contexte.newPage();
  p.soucis = [];
  p.on('pageerror', e => p.soucis.push(e.message));
  p.on('console', m => m.type() === 'error' && p.soucis.push(m.text()));
  p.aller = async (adresse) => { await p.goto('about:blank'); await p.goto(url(adresse)); };
  return p;
}

const GROUPES = {
  async pages(nav) {
    for (const taille of Object.keys(TAILLES)) {
      const mauvaises = [], reste = [...pages];
      await Promise.all(Array.from({ length: 3 }, async () => {
        const p = await onglet(nav, taille);
        for (let f; (f = reste.shift());) {
          p.soucis.length = 0;
          await p.goto(url(f));
          const deborde = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (deborde > 0) mauvaises.push(`${f} déborde de ${deborde} px`);
          if (p.soucis.length) mauvaises.push(`${f} : ${p.soucis[0]}`);
        }
        await p.context().close();
      }));
      verifier(`${pages.length} pages sur ${taille} : aucune erreur, rien ne déborde`, !mauvaises.length, mauvaises.slice(0, 5).join(' | '));
    }
  },

  async recherche(nav) {
    const p = await onglet(nav, 'ordinateur');
    const premier = async (q, type) => {
      await p.aller(`recherche.html?q=${encodeURIComponent(q)}`);
      await p.waitForFunction(() => /résultat|proches|Rien/.test(document.getElementById('etat-recherche').textContent) && !/arrive/.test(document.getElementById('etat-recherche').textContent));
      return p.evaluate(t => [...document.querySelectorAll(`.t-${t} > a`)].map(a => a.textContent), type);
    };
    for (const [q, type, attendu] of [
      ['Kant', 'auteur', 'Emmanuel Kant'], ['rouseau', 'auteur', 'Jean-Jacques Rousseau'], ['nietsche', 'auteur', 'Friedrich Nietzsche'], ['l’etat', 'notion', 'L’État'],
      ['robots', 'notion', 'La technique'], ['mort', 'notion', 'Le temps'], ['contrat social', 'oeuvre', 'Du contrat social'], ['libre arbitre', 'concept', 'Libre arbitre'],
      ['animal politique', 'citation', 'animal politique'], ['peut-on désobéir', 'chapitre', 'désobéir'], ['mensonge', 'plan', 'vérité'], ['problématique', 'methode', 'méthode de la dissertation'], ['paraphrase', 'methode', 'Paraphrase'], ['texte Bergson', 'methode', 'Henri Bergson'], ['peut-on être libre en travaillant', 'plan', 'Peut-on être libre en travaillant'], ['art et nature', 'croisement', 'La nature et l’art'], ['l’état doit-il nous rendre heureux', 'plan', 'L’État doit-il nous rendre heureux'], ['peut-on opposer le loisir au travail', 'plan', 'Peut-on opposer le loisir au travail'], ['flashcards travail', 'outil', 'Flashcards'], ['anneau de Gygès', 'passage', 'La justice']]) {
      const r = await premier(q, type);
      verifier(`« ${q} » trouve ${attendu}`, r.some(x => x.includes(attendu)), JSON.stringify(r.slice(0, 3)));
    }
    await premier('zzxqkw', 'notion');
    verifier('une recherche vaine le dit', /Rien pour/.test(await p.textContent('#etat-recherche')));
    await premier('<img src=x onerror=alert(1)>', 'notion');
    verifier('le texte tapé n’est jamais exécuté', !(await p.$('#resultats img, #etat-recherche img')));
    await premier('liberté', 'notion');
    const n = await p.locator('.puce').count();
    await p.locator('.puce', { hasText: 'Citations' }).click();
    verifier('le filtre ne garde qu’un type', n > 4 && await p.locator('.groupe-resultats').count() === 1 && /type=citation/.test(p.url()));
    await p.locator('.trouve > a').first().click(); await p.waitForURL(/html#p-/);
    verifier('un résultat mène à un passage visible', await p.evaluate(() => { const r = document.querySelector(':target').getBoundingClientRect(); return r.top >= 50 && r.top < innerHeight; }));
    await p.goBack(); await p.waitForSelector('.groupe-resultats');
    verifier('le retour garde la recherche', await p.inputValue('#recherche input') === 'liberté');

    await p.aller('index.html');
    await p.fill('#recherche input', 'spino'); await p.waitForSelector('#suggestions a');
    await p.keyboard.press('ArrowDown');
    verifier('suggestions de l’accueil au clavier', /Spinoza/.test(await p.evaluate(() => document.activeElement.textContent)));
    await p.keyboard.press('Escape');
    verifier('Échap ferme les suggestions', await p.isHidden('#suggestions'));
    await p.press('#recherche input', 'Enter'); await p.waitForURL(/recherche\.html\?q=spino/);
    verifier('Entrée ouvre tous les résultats', true);
    verifier('aucune erreur', !p.soucis.length, p.soucis[0]);
  },

  async lecture(nav) {
    let p = await onglet(nav, 'ordinateur');
    await p.aller('etat/cours.html');
    verifier('sept liens « chapitre suivant » et un vers la suite', await p.locator('.suite-chapitre .apres').count() === 8);
    await p.evaluate(() => document.getElementById('ch4').scrollIntoView());
    await p.waitForTimeout(150);
    verifier('le sommaire suit la lecture', /^4\./.test(await p.textContent('.sommaire [aria-current]')) && /Chapitre 4 sur 8/.test(await p.textContent('.sommaire .avancement')));
    verifier('les repères sont ceux du chapitre', /Chapitre 4/.test(await p.textContent('.reperes-ch h2')) && await p.locator('.reperes-ch details').count() >= 4);
    await p.waitForTimeout(4200);
    const garde = await p.evaluate(() => JSON.parse(localStorage.getItem('jeux:etat/lecture')));
    verifier('la place est retenue', garde?.cours?.ch === 'ch4' && /^p-/.test(garde.cours.ou), JSON.stringify(garde));
    await p.aller('etat/cours.html');
    verifier('la reprise est proposée', /chapitre 4/.test(await p.textContent('.reprise')));
    await p.evaluate(() => scrollTo(0, 700)); await p.waitForTimeout(4500);
    verifier('un coup d’œil au début ne fait pas perdre la place', await p.evaluate(() => JSON.parse(localStorage.getItem('jeux:etat/lecture')).cours.ch) === 'ch4');
    await p.click('.reprise .bouton'); await p.waitForTimeout(100);
    verifier('« Reprendre ici » ramène au passage', await p.evaluate(id => Math.abs(document.getElementById(id).getBoundingClientRect().top) < innerHeight, garde.cours.ou) && !(await p.$('.reprise')));
    await p.aller('index.html');
    verifier('l’accueil propose de reprendre', /L’État/.test(await p.textContent('#reprendre')) && await p.isVisible('#reprendre'));
    await p.selectOption('#notion-outils', 'temps');
    verifier('la carte et les outils suivent la notion', await p.textContent('#centre') === 'Le temps' && await p.evaluate(() => [...document.querySelectorAll('#outils a')].every(a => a.getAttribute('href').startsWith('temps/'))));
    await p.aller('liberte/fiche.html'); await p.click('.ouvre-notions'); await p.click('.menu-notions >> text=Le travail'); await p.waitForURL(/travail\/fiche\.html/);
    verifier('d’une fiche à l’autre par le menu', true);
    await p.aller('etat/cours.html');
    const test = await p.evaluate(() => document.querySelector('#ch5 .retenir details').id);
    await p.aller(`etat/cours.html#${test}`);
    verifier('un lien vers une question l’ouvre', await p.evaluate(id => document.getElementById(id).open, test));
    verifier('aucune erreur sur ordinateur', !p.soucis.length, p.soucis[0]);

    p = await onglet(nav, 'telephone');
    await p.aller('justice/cours.html');
    await p.tap('.ouvre-sommaire');
    verifier('téléphone : les huit chapitres sont dans le sommaire', await p.locator('.sommaire .sous:visible').count() >= 8);
    await p.tap('.sommaire a[href="#ch6"]'); await p.waitForTimeout(150);
    verifier('téléphone : le sommaire mène au chapitre et se referme', await p.isHidden('.sommaire') && /^6\./.test(await p.textContent('.fil .ou')));
    verifier('téléphone : le titre n’est pas caché par la barre', await p.evaluate(() => document.querySelector('#ch6 h3').getBoundingClientRect().top > document.querySelector('.fil').getBoundingClientRect().bottom - 1));
    await p.tap('.fil .ouvre-reperes');
    verifier('téléphone : les repères s’ouvrent', await p.isVisible('.reperes-ch'));
    verifier('aucune erreur sur téléphone', !p.soucis.length, p.soucis[0]);
  },

  async croiser(nav) {
    const p = await onglet(nav, 'ordinateur');
    await p.aller('croiser.html');
    verifier('la carte montre 17 notions et 93 liens', await p.locator('.noeud').count() === 17 && await p.locator('.trait').count() === 93 && await p.locator('#croisements li:visible').count() === 93);
    await p.click('.noeud[data-notion=liberte]'); await p.waitForTimeout(100);
    verifier('choisir une notion ne garde que ses croisements', await p.locator('#croisements li:visible').count() === 15 && /15 croisements avec la liberté/.test(await p.textContent('#titre-liste')));
    await p.click('.noeud[data-notion=liberte]'); await p.waitForTimeout(100);
    verifier('un second clic rend toute la carte', await p.locator('#croisements li:visible').count() === 93);
    await p.selectOption('#choix-notion', 'justice');
    verifier('la liste déroulante suit la carte', await p.getAttribute('.noeud[aria-current]', 'data-notion') === 'justice');
    await p.click('#croisements li:visible a >> nth=0'); await p.waitForURL(/croisements\/.*justice/);
    verifier('un croisement donne au moins trois plans complets', await p.evaluate(() => { const plans = [...document.querySelectorAll('.plan')]; return plans.length >= 3 && plans.every(x => x.querySelectorAll('.parties > li').length === 3 && x.querySelectorAll('.parties li li a').length >= 3 && /Réponse finale/.test(x.textContent)); }));
    await p.click('.usages a >> nth=0');
    verifier('un auteur mène au plan où il sert', await p.evaluate(() => document.querySelector(':target')?.matches('.plan')));
    await p.click('.lieux a >> nth=0'); await p.waitForURL(/cours\.html#p-/);
    verifier('d’un croisement au passage exact du cours', await p.evaluate(() => { const r = document.querySelector(':target').getBoundingClientRect(); return r.top >= 50 && r.top < innerHeight; }));
    await p.aller('travail/cours.html#ch4'); await p.waitForTimeout(150);
    verifier('les repères d’un chapitre mènent à ses croisements', await p.locator('.reperes-ch a[href*="croisements/liberte-travail"]').count() === 1);

    await p.aller('croiser-exercices.html');
    const D = await p.evaluate(() => window.CROISER);
    // Tous les exercices, menés jusqu'au bout en répondant juste.
    const juste = {
      reperer: async () => { const s = D.sujets.find(x => x[0] === p.q); for (const n of s[1]) await p.locator('.puce', { hasText: new RegExp(`^${D.notions[n]}$`) }).click(); await p.click('.suite .bouton'); },
      relier: async () => { const c = D.croisements.find(x => p.q === `${D.notions[x.a]} et ${D.notions[x.b][0].toLowerCase()}${D.notions[x.b].slice(1)}`); await p.locator('.jeton', { hasText: c.question }).click(); },
      problematiser: async () => { const vus = await p.locator('.jeton').allTextContents(), c = D.croisements.find(x => x.sujet === p.q && vus.includes(x.probleme)); await p.locator('.jeton', { hasText: c.probleme }).click(); },
      appeler: async () => { const vus = await p.locator('.puce').allTextContents(), combien = +(await p.locator('.aide', { hasText: 'Coche les' }).textContent()).match(/\d+/)[0], c = D.croisements.find(x => x.sujet === p.q && x.auteurs.length === combien && x.auteurs.every(a => vus.includes(a[0]))); for (const a of c.auteurs) await p.locator('.puce', { hasText: new RegExp(`^${a[0].replace('.', '\\.')}$`) }).click(); await p.click('.suite .bouton'); },
      batir: async () => {
        const pieces = await p.locator('.puzzle li .piece').allTextContents(), plan = D.croisements.flatMap(x => x.plans).find(x => x[0] === p.q && pieces.includes(x[2][0][0]))[2];
        for (let i = 0; i < 2; i++) for (let k = 0; k < 2 && (await p.locator('.puzzle li .piece').allTextContents())[i] !== plan[i][0]; k++) await p.locator('.puzzle li', { hasText: plan[i][0] }).locator('.fleche').first().click();
        await p.click('.suite .bouton');
        for (const x of plan) await p.locator('.reponses .jeton', { hasText: x[2] }).click();
      },
    };
    const mener = async (nom, gestes, total) => {
      for (let i = 0; i < total; i++) { p.q = await p.textContent('.question'); await gestes[i % gestes.length](); await p.locator('.suite .bouton').click(); }
      verifier(`exercice « ${nom} » : ${total} bonnes réponses sur ${total}`, await p.textContent('.score') === `${total} / ${total}`, await p.textContent('.score'));
    };
    for (const [nom, total] of [['reperer', 8], ['relier', 8], ['problematiser', 6], ['appeler', 5], ['batir', 3]]) { await p.aller(`croiser-exercices.html#${nom}`); await mener(nom, [juste[nom]], total); }
    await p.aller('croiser-exercices.html#liberte-travail'); await mener('liberté et travail', [juste.relier, juste.problematiser, juste.appeler, juste.batir], 4);
    verifier('les étapes réussies sont retenues', await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('jeux:liberte/croiser'))).filter(k => k.startsWith('travail/')).length) === 4);
    await p.click('text=Tous les exercices');
    verifier('et affichées dans la liste', /Tout est réussi/.test(await p.textContent('a[href="#liberte-travail"]')));
    await p.aller('croiser-exercices.html#problematiser');
    p.q = await p.textContent('.question');
    await p.locator('.jeton', { hasText: D.croisements.find(x => x.sujet === p.q).faux[0][0] }).click();
    verifier('une erreur est expliquée', (await p.locator('.raisons dt').count()) === 3 && !/object/.test(await p.textContent('.retour.faux')));
    verifier('aucune erreur', !p.soucis.length, p.soucis[0]);
  },

  async philosophes(nav) {
    const p = await onglet(nav, 'ordinateur');
    await p.aller('philosophes.html');
    const visibles = () => p.locator('#philosophes li:visible').count(), total = await visibles();
    verifier('la liste montre tous les auteurs', total === 99);
    await p.fill('#chercher', 'épicure');
    verifier('chercher un nom sans se soucier des accents', await visibles() >= 1 && /Épicure/.test(await p.textContent('#philosophes li:visible')));
    await p.fill('#chercher', 'théorie de la justice');
    verifier('chercher une œuvre mène à son auteur', await visibles() === 1 && /Rawls/.test(await p.textContent('#philosophes li:visible')));
    await p.fill('#chercher', 'zzz');
    verifier('une recherche vaine propose de tout afficher', await p.isVisible('#aucun'));
    await p.click('#effacer');
    verifier('tout afficher rend la liste entière', await visibles() === total);
    await p.selectOption('#par-notion', 'art'); await p.selectOption('#par-epoque', 'antique'); await p.check('#officiels');
    const noms = await p.locator('#philosophes li:visible strong').allTextContents();
    verifier('les filtres se combinent', noms.length === 2 && noms.join() === 'Aristote,Platon', noms.join());
    await p.click('#philosophes li:visible a >> nth=0');
    verifier('une carte ouvre la page de l’auteur', (await p.textContent('h1')) === 'Aristote');
    await p.goBack();
    verifier('le retour garde les filtres', await visibles() === 2);
    await p.aller('philosophes/kant.html');
    await p.click('.coup-d-oeil a >> nth=2');
    verifier('le tableau mène à la thèse de la notion', await p.evaluate(() => document.querySelector(':target')?.matches('.these-notion')));
    verifier('chaque thèse garde sa notion, son œuvre et sa fiche', await p.evaluate(() => [...document.querySelectorAll('.these-notion')].every(x => x.querySelector('h3') && x.querySelector('.these').textContent && x.querySelector('.suite-these a[href*="auteurs.html#"]') && [...x.querySelectorAll('dt')].some(d => /Œuvre|textes/.test(d.textContent)))));
    await p.click('.suite-these a >> nth=0');
    verifier('la fiche complète s’ouvre au bon auteur', await p.waitForSelector('#kant:target', { timeout: 5000 }).then(() => true, () => false));
    await p.click('#kant .vers-repertoire a');
    verifier('et la fiche ramène à la page de l’auteur', (await p.textContent('h1')) === 'Emmanuel Kant');
    await p.click('#dialogues h4 a >> nth=0');
    verifier('un dialogue mène à l’autre philosophe', /philosophes\/(?!kant)[a-z-]+\.html/.test(p.url()));
    verifier('aucune erreur', !p.soucis.length, p.soucis.join(' | '));
    await p.context().close();
  },
  async bac(nav) {
    const p = await onglet(nav, 'ordinateur');
    await p.aller('atelier-explication.html');
    const T = await p.evaluate(() => window.TEXTES_BAC);
    verifier('l’atelier d’explication propose un texte au moins par notion', T.length === 18 && new Set(T.map(x => x.notions[0])).size === 17 && await p.locator('.liste-textes li').count() === 18);
    const etape = async nom => { await p.locator('.etapes-atelier button', { hasText: nom }).click(); return p.textContent('#etape'); };
    const rates = [];
    for (const x of T) {
      await p.aller(`atelier-explication.html#${x.id}`);
      if (await p.locator('.volet-texte .extrait-texte p').count() !== 1) rates.push(`${x.id} : le découpage est montré d’avance`);
      for (const [nom, cle] of [['Le thème', 'theme'], ['Le problème', 'probleme'], ['La thèse', 'these'], ['Expliquer', 'expl']]) {
        await etape(nom); await p.locator('.reponses .jeton').filter({ hasText: x[cle][0][0] }).click();
        if (!await p.locator('.retour.juste').count() || await p.locator('.raisons dd').count() !== 2) rates.push(`${x.id} : ${nom}`);
      }
      await etape('Les mouvements');
      const coupures = x.phrases.flatMap(([k], i) => i && k !== x.phrases[i - 1][0] ? [i] : []);
      for (const i of coupures) await p.locator('.a-couper p > span').nth(i).click();
      await p.click('.panneau .suite .bouton:visible');
      if (!await p.locator('.retour.juste').count() || await p.locator('.panneau .mouvements-texte > li').count() !== x.mouvements.length) rates.push(`${x.id} : mouvements`);
      await etape('La correction');
      if (await p.locator('.panneau .exemple-redige').count() !== 2 || await p.locator('.volet-texte .extrait-texte p').count() !== x.mouvements.length) rates.push(`${x.id} : correction`);
    }
    verifier('les dix-sept textes se travaillent jusqu’au bout', !rates.length, rates.slice(0, 4).join(' | '));
    await etape('Rédiger');
    verifier('l’exemple rédigé attend que l’élève ait écrit', await p.locator('text=Comparer avec un exemple').isDisabled());
    await p.fill('.panneau textarea', 'Un texte assez long pour comparer. '.repeat(6)); await p.click('text=Comparer avec un exemple');
    verifier('puis il s’ouvre', await p.locator('.panneau .exemple-redige').count() === 1);
    await p.reload(); await etape('Rédiger');
    verifier('le texte écrit est gardé', /assez long/.test(await p.inputValue('.panneau textarea')));
    await p.aller('atelier-explication.html');
    verifier('la liste montre ce qui est fait', await p.locator('.liste-textes em').count() === 18);

    await p.aller('atelier-dissertation.html');
    await p.selectOption('#filtre-notion', 'devoir');
    const nombre = parseInt(await p.textContent('.page-exercices .aide'), 10);
    verifier('les sujets se filtrent par notion', nombre > 20 && nombre < 80, String(nombre));
    await p.aller('croisements/liberte-etat.html'); await p.click('.vers-atelier a >> nth=0');
    verifier('un plan du site mène à l’atelier, sur le même sujet', (await p.textContent('h1')).includes('L’État nous rend-il plus libres') && /Les mots/.test(await p.textContent('#etape')));
    await p.click('text=Relire cette étape');
    verifier('une étape vide n’est pas dite bonne', /Rien n’est encore écrit/.test(await p.textContent('.remarques')));
    const ecrire = (i, t) => p.locator('.panneau textarea').nth(i).fill(t);
    await ecrire(0, 'Libre : ne pas être empêché'); await etape('La contradiction'); await ecrire(0, 'Non, car il interdit'); await ecrire(1, 'Oui, car il protège du plus fort');
    await etape('La problématique'); await ecrire(0, 'L’État nous rend-il plus libres'); await p.click('text=Relire cette étape');
    verifier('une problématique qui recopie le sujet est signalée', /reprend presque/.test(await p.textContent('.remarques')) && /forme de question/.test(await p.textContent('.remarques')));
    await etape('Ma copie');
    verifier('le plan du site reste caché avant le plan de l’élève', await p.locator('.panneau a[href*="#sujet-"]').count() === 0);
    await etape('Le plan');
    await p.locator('.partie-atelier').nth(0).locator('textarea').first().fill('L’État limite d’abord ce que nous pouvons faire'); await p.locator('.partie-atelier').nth(1).locator('textarea').first().fill('Mais il nous délivre de la loi du plus fort');
    await p.locator('.partie-atelier select').first().selectOption('hobbes');
    verifier('choisir un auteur rappelle sa thèse', (await p.locator('.these-auteur').first().textContent()).length > 30);
    await etape('L’introduction'); await p.click('text=Partir de ce que j’ai déjà écrit');
    verifier('l’introduction repart de ce qui est écrit', /protège du plus fort[^]*Nous verrons d’abord/.test(await p.inputValue('.panneau textarea')));
    await p.reload(); await etape('Ma copie');
    verifier('le brouillon est gardé et réuni', /délivre de la loi/.test(await p.textContent('.mon-travail')) && /Thomas Hobbes/.test(await p.textContent('.mon-travail')));
    await p.click('.panneau a[href*="#sujet-"]');
    verifier('on compare alors avec le plan du même sujet', (await p.textContent('.plan:target h3')).includes('L’État nous rend-il plus libres'));
    await p.aller('atelier-dissertation.html');
    await p.fill('[name=sujet]', 'Peut-on <b>tout</b> dire ?'); await p.selectOption('[name=notion]', 'langage'); await p.selectOption('[name=notion2]', 'liberte'); await p.click('text=Commencer');
    await ecrire(0, 'Dire : affirmer'); await p.reload(); await etape('Les mots');
    verifier('un sujet à soi se retrouve, écrit tel quel', await p.textContent('h1') === 'Peut-on <b>tout</b> dire ?' && await p.inputValue('.panneau textarea') === 'Dire : affirmer');
    await p.aller('atelier-dissertation.html');
    verifier('les deux brouillons sont dans la liste', await p.locator('.mes-brouillons li').count() === 2);
    await p.click('.mes-brouillons a:has-text("tout")'); await etape('Ma copie'); await p.click('text=Effacer ce brouillon'); await p.click('text=Effacer pour de bon'); await p.waitForSelector('.mes-brouillons');
    verifier('un brouillon s’efface après confirmation', await p.locator('.mes-brouillons li').count() === 1);
    await p.aller('mon-espace.html#textes');
    verifier('« Mes textes » retrouve la dissertation', (await p.locator('.mes-textes h2').allTextContents()).filter(x => /L’État nous rend-il plus libres/.test(x)).length === 1);
    await p.aller('index.html'); await p.click('#bac .bouton');
    verifier('l’accueil mène à l’épreuve', /L’épreuve du bac/.test(await p.textContent('h1')));
    verifier('aucune erreur', !p.soucis.length, p.soucis.join(' | '));
    await p.context().close();
  },
  async notes(nav) {
    const p = await onglet(nav, 'ordinateur');
    await p.aller('etat/cours.html');
    // Une note prise avant l'arrivée des repères : attachée au chapitre et à une position.
    await p.evaluate(() => {
      const c = document.getElementById('ch3'), texte = 'Regardons l’État sans illusion', debut = c.textContent.indexOf(texte);
      localStorage.setItem('notes:etat/cours', JSON.stringify([{ id: 'ancienne', style: 'idee', ancre: 'ch3', debut, fin: debut + texte.length, texte, note: 'ma note', titre: 'x' }]));
    });
    await p.reload();
    verifier('une ancienne note retrouve sa place', await p.textContent('[data-an="ancienne"]') === 'Regardons l’État sans illusion');
    await p.evaluate(() => { const n = document.querySelector('#ch2 p'); n.scrollIntoView({ block: 'center' }); const r = document.createRange(); r.setStart(n.firstChild, 0); r.setEnd(n.firstChild, 24); getSelection().removeAllRanges(); getSelection().addRange(r); });
    await p.click('.barre-notes [data-style=citation]');
    const liste = await p.evaluate(() => JSON.parse(localStorage.getItem('notes:etat/cours')));
    verifier('un nouveau surlignage s’attache au repère du paragraphe', liste.length === 2 && /^p-/.test(liste.find(a => a.style === 'citation').ancre), JSON.stringify(liste));
    await p.reload();
    verifier('les deux sont encore là après rechargement', await p.locator('[data-an].an-debut').count() === 2);
    await p.click('text=À trous'); await p.waitForTimeout(100);
    verifier('le mode à trous marche toujours', await p.locator('.trou').count() > 50);
    verifier('aucune erreur', !p.soucis.length, p.soucis[0]);
    const q = await onglet(nav, 'ordinateur');
    await q.aller('etat/entrainement.html#flashcards'); await q.click('.carte-memo'); await q.click('.bouton.su');
    verifier('les flashcards marchent toujours', await q.evaluate(() => Object.values(JSON.parse(localStorage.getItem('jeux:etat/cartes'))).includes('su')) && !q.soucis.length, q.soucis[0]);
    await q.aller('compte.html');
    verifier('la page du compte mène à « Mon espace »', /une notion/.test(await q.textContent('#progres')) && !q.soucis.length, q.soucis[0]);
    await q.click('#progres .bouton');
    verifier('la carte acquise compte dans les progrès', /1 réponse réussie/.test(await q.textContent('.resume')));
  },

  async espace(nav) {
    const p = await onglet(nav, 'ordinateur', { acceptDownloads: true }), garde = (q = p) => q.evaluate(() => window.Compte.progres());
    await p.aller('mon-espace.html');
    verifier('un espace vide le dit et propose un cours', /Rien à montrer/.test(await p.textContent('.resume')) && await p.locator('.competences li').count() === 7 && !(await p.$('#lacunes')));

    // Les cartes comptées sont exactement celles des exercices.
    const ecarts = [];
    for (const n of ['etat', 'temps', 'religion', 'inconscient']) {
      const total = await p.evaluate(n => Object.keys(window.SUIVI.notions[n].cartes).length, n);
      await p.aller(`${n}/entrainement.html#flashcards`);
      const vrai = +(await p.textContent('.avancement')).match(/sur (\d+)/)[1];
      if (vrai !== total) ecarts.push(`${n} : ${total} comptées, ${vrai} dans les exercices`);
      await p.aller('mon-espace.html');
    }
    verifier('chaque flashcard est comptée une fois', !ecarts.length, ecarts.join(' | '));

    // Un vrai passage annoté dans un cours, puis des résultats dans chaque compétence.
    await p.aller('etat/cours.html');
    const annoter = async (ou, style) => {
      await p.evaluate(ou => { const n = document.querySelector(ou); n.scrollIntoView({ block: 'center' }); const r = document.createRange(); r.setStart(n.firstChild, 0); r.setEnd(n.firstChild, 24); getSelection().removeAllRanges(); getSelection().addRange(r); }, ou);
      await p.click(`.barre-notes [data-style=${style}]`);
    };
    await annoter('#ch5 p', 'probleme'); await annoter('#ch2 p', 'idee');
    verifier('les annotations sont rangées dans l’ordre du cours', (await garde()).etat.notes.cours.map(a => a.style).join() === 'idee,probleme');
    await p.aller('mon-espace.html');
    await p.evaluate(() => {
      const poser = (k, v) => localStorage.setItem(k, JSON.stringify(v));
      poser('jeux:etat/cartes', { q0: 'su', q1: 'revoir', d0: 'su', 'a-hobbes': 'revoir', 'c-platon': 'su' });
      poser('jeux:etat/records', { 'vrai-faux': [9, 10], plan: [5, 9] }); poser('jeux:liberte/croiser', { 'etat/lien': 'su', 'etat/probleme': 'revoir' });
      poser('jeux:temps/textes', { 'pascal/theme': 'su' }); poser('jeux:etat/lecture', { 'cours/ch1': 1, 'cours-allege/ch1': 1, 'cours/ch2': 1 });
      poser('jeux:etat/texte-introduction', 'L’État nous protège et nous commande.');
    });
    await p.reload();
    const mesures = await p.evaluate(() => [...document.querySelectorAll('.competences .mesure')].map(x => x.textContent.replace(/, sur.*/, '')));
    verifier('les sept compétences sont comptées à part', JSON.stringify(mesures) === JSON.stringify(['2 réussis, 1 à revoir', '1 réussi, 0 à revoir', '0 réussi, 1 à revoir', '1 réussi, 0 à revoir', '1 réussi, 1 à revoir', '0 réussi, 1 à revoir', '1 réussi, 0 à revoir']), JSON.stringify(mesures));
    verifier('un chapitre lu dans les deux versions compte une fois', /2 chapitres lus/.test(await p.textContent('.resume')));
    verifier('les lacunes sont listées avec leurs liens', await p.locator('#lacunes details').count() === 4 && await p.locator('#lacunes .a-refaire a:visible').count() === 2);
    await p.locator('#lacunes .a-refaire a:visible').last().click(); await p.waitForSelector('.carte-memo');
    verifier('« Refaire » ouvre les cartes à revoir', /Encore 2 cartes/.test(await p.textContent('.corps-jeu')));
    await p.click('.carte-memo'); await p.click('.bouton.su'); await p.goBack(); await p.waitForSelector('.competences');
    verifier('une bonne réponse enlève la lacune', /, 3 à revoir\./.test(await p.textContent('.resume')), await p.textContent('.resume'));
    await p.selectOption('.choix-notion select', 'verite');
    verifier('une notion jamais travaillée le dit', /encore rien travaillé/.test(await p.textContent('.resume')));
    await p.selectOption('.choix-notion select', 'etat');
    verifier('une notion se lit chapitre par chapitre', await p.locator('.chapitres-suivis li').count() === 8 && /^Lu/.test(await p.textContent('.chapitres-suivis li span')) && /2 passages annotés/.test(await p.textContent('.ecrits')));

    // Mes notes
    await p.click('.entete nav >> text=Notes'); await p.waitForSelector('.billet');
    verifier('toutes les notes sont réunies', await p.locator('.billet').count() === 2 && await p.textContent('h1') === 'Mes notes');
    await p.locator('.billet textarea').first().fill('À citer <b>en introduction</b>');
    await p.selectOption('.billet >> nth=0 >> select', 'exemple');
    let n = (await garde()).etat.notes.cours[0];
    verifier('la note et la couleur se corrigent d’ici', n.note === 'À citer <b>en introduction</b>' && n.style === 'exemple');
    await p.fill('.recherche-notes input[type=search]', 'INTRODUCTION');
    verifier('on retrouve une note par un mot', await p.locator('.billet').count() === 1 && await p.locator('.billet b').count() === 0);
    const [md] = await Promise.all([p.waitForEvent('download'), p.click('text=Markdown')]);
    const texte = fs.readFileSync(await md.path(), 'utf8');
    verifier('l’export suit les filtres', /Ma note : À citer/.test(texte) && (texte.match(/^> /gm) || []).length === 1 && /## L’État · Cours complet/.test(texte), texte);
    await p.click('.billet >> text=Effacer');
    verifier('une note s’efface', (await garde()).etat.notes.cours.length === 1);
    await p.click('.annonce >> text=Annuler');
    verifier('« Annuler » la remet à sa place', (await garde()).etat.notes.cours[0].note === 'À citer <b>en introduction</b>');
    await p.click('.billet >> text=Voir dans le cours'); await p.waitForURL(/etat\/cours\.html#an-/); await p.waitForTimeout(200);
    verifier('« Voir dans le cours » montre le passage, avec la nouvelle couleur', await p.evaluate(() => { const r = document.querySelector('.an-exemple').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }));

    // Ma sauvegarde
    await p.aller('mon-espace.html#sauvegarde');
    const avant = await garde();
    const [fichier] = await Promise.all([p.waitForEvent('download'), p.click('text=Enregistrer dans un fichier')]);
    const chemin = await fichier.path(), copie = JSON.parse(fs.readFileSync(chemin, 'utf8'));
    verifier('le fichier contient tout, sans adresse e-mail', JSON.stringify(copie.donnees) === JSON.stringify(avant) && Object.keys(copie).sort().join() === 'donnees,format,le,site' && /^bac-philo-sauvegarde-\d{4}-\d\d-\d\d\.json$/.test(fichier.suggestedFilename()));
    const q = await onglet(nav, 'telephone'), trier = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
    const donner = (contenu, page = q) => page.setInputFiles('#fichier', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(contenu) });
    const net = JSON.parse(JSON.stringify(avant)); Object.values(net).forEach(d => Object.values(d.notes).flat().forEach(a => { delete a.perdu; })); // « perdu » se recalcule dans le cours
    const semblables = async page => { const x = await garde(page); Object.values(x).forEach(d => Object.values(d.notes).flat().forEach(a => { delete a.perdu; })); return trier(x) === trier(net); };
    await q.aller('mon-espace.html#sauvegarde');
    await q.setInputFiles('#fichier', chemin); await q.click('text=Reprendre cette sauvegarde');
    verifier('sur un autre appareil, tout revient à l’identique', await semblables(q));
    await q.setInputFiles('#fichier', chemin); await q.click('text=Ajouter à ce qui est ici');
    verifier('reprendre deux fois ne double rien', await semblables(q));
    await q.evaluate(() => { const c = JSON.parse(localStorage.getItem('notes:etat/cours')); c[0].note = 'Autre idée'; localStorage.setItem('notes:etat/cours', JSON.stringify(c)); localStorage.setItem('jeux:art/texte-introduction', '"Écrit ici seulement"'); });
    await q.setInputFiles('#fichier', chemin); await q.click('text=Ajouter à ce qui est ici');
    let r = await garde(q);
    verifier('en ajoutant, les deux versions d’une note sont gardées', /Autre idée/.test(r.etat.notes.cours[0].note) && /À citer/.test(r.etat.notes.cours[0].note) && r.art.jeux['texte-introduction'] === 'Écrit ici seulement');
    await q.setInputFiles('#fichier', chemin); await q.click('text=Remplacer ce qui est ici');
    verifier('remplacer demande une confirmation', !!(await garde(q)).art);
    await q.click('text=Remplacer pour de bon');
    verifier('puis remplace tout', await semblables(q));
    await q.click('text=Revenir à ce qui était là avant');
    verifier('et peut s’annuler', trier(await garde(q)) === trier(r));
    for (const mauvais of ['pas du json', '[]', '{"donnees":[]}', '{"donnees":{}}', '{"format":9,"donnees":{"etat":{}}}']) {
      await donner(mauvais); await q.waitForSelector('.message.souci');
      if (trier(await garde(q)) !== trier(r)) erreurs.push(`un mauvais fichier a changé les données : ${mauvais}`);
      await q.aller('mon-espace.html#sauvegarde');
    }
    verifier('un mauvais fichier est refusé avec une explication', true);
    await donner(JSON.stringify({ donnees: { inconnue: {}, art: { notes: { cours: [{ id: '"><img src=x onerror=alert(1)>', style: 'idee', texte: 'x', debut: 0, fin: 1 }, { id: 'ok1', style: 'idee', texte: '<img src=x onerror=alert(1)>', debut: 0, fin: 1 }] }, jeux: { cartes: { q0: 'su', q1: '<script>' }, lecture: { cours: { ou: 'javascript:1', part: 1, le: 1 } } } } } }));
    verifier('ce qui est illisible est compté et laissé de côté', /4 éléments illisibles/.test(await q.textContent('.message')));
    await q.click('text=Ajouter à ce qui est ici'); await q.aller('mon-espace.html#notes');
    r = await garde(q);
    verifier('rien d’étranger n’entre', r.art.notes.cours.length === 1 && Object.keys(r.art.jeux.cartes).join() === 'q0' && !r.art.jeux.lecture && !(await q.$('main img')));
    await q.click('.entete nav >> text=Textes'); await q.waitForSelector('.mes-textes');
    verifier('téléphone : les textes sont là, rien ne déborde', await q.locator('.mes-textes li').count() === 2 && await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.aller('index.html'); await p.click('#espace >> text=Mes progrès');
    verifier('l’accueil mène à « Mon espace »', await p.textContent('h1') === 'Mes progrès');
    verifier('aucune erreur', !p.soucis.length && !q.soucis.length, [...p.soucis, ...q.soucis].join(' | '));
  },

  async memoriser(nav) {
    const p = await onglet(nav, 'ordinateur'), lireCle = (cle, q = p) => q.evaluate(c => JSON.parse(localStorage.getItem(c)), cle), avancer = jours => p.evaluate(jours => {
      for (const cle of Object.keys(localStorage)) if (cle.endsWith('/memoire')) { const x = JSON.parse(localStorage.getItem(cle)); Object.values(x).forEach(f => { f.d -= jours; f.v -= jours; }); localStorage.setItem(cle, JSON.stringify(x)); }
    }, jours);

    p.setDefaultTimeout(8000);
    // Le rythme : 1, 3, 7, 15, 35 jours, et tout repasse avant l'épreuve.
    await p.aller('reviser.html');
    verifier('sans notion choisie, la page le demande', /Choisis au moins une notion/.test(await p.textContent('.resume')) && !(await p.$('text=/^Réviser \\d/')));
    const rythme = await p.evaluate(() => {
      const M = window.Memoire, t = M.jour(), suite = [];
      for (let i = 0; i < 7; i++) {
        M.repondre('verite', 'q0', true); const x = JSON.parse(localStorage.getItem('jeux:verite/memoire')); suite.push(x.q0.d - t);
        M.repondre('verite', 'q0', true); if (JSON.parse(localStorage.getItem('jeux:verite/memoire')).q0.n !== i + 1) suite.push('compté deux fois le même jour');
        x.q0.d = t; localStorage.setItem('jeux:verite/memoire', JSON.stringify(x));
      }
      M.repondre('verite', 'q0', false); suite.push(JSON.parse(localStorage.getItem('jeux:verite/memoire')).q0.d - t); localStorage.clear();
      return { suite, reste: Date.UTC(2027, 5, 14) / 864e5 - t - 2 };
    });
    const attendu = [1, 3, 7, 15, 35, 80, 150].map(x => rythme.reste > 0 ? Math.max(1, Math.min(x, rythme.reste)) : x).concat(1);
    verifier('une carte sue revient de plus en plus tard, une carte ratée le lendemain', rythme.suite.join() === attendu.join(), rythme.suite.join());

    // Une séance entière sur deux notions, avec une carte ratée.
    await p.reload(); await p.click('[data-notion=etat]'); await p.click('[data-notion=temps]');
    await p.selectOption('.taille select', '10'); await p.click('text=Apprendre 10 nouvelles cartes'); await p.waitForSelector('.carte-memo');
    verifier('les réponses attendent que la carte soit retournée', !(await p.isVisible('.bouton.su')));
    const vues = [], repondre = async (page, su) => { vues.push(await page.textContent('.recto')); await page.keyboard.press('Enter'); await page.click(su ? '.bouton.su' : '.bouton.rate'); };
    await repondre(p, false);
    for (let i = 0; i < 10; i++) await repondre(p, true);
    verifier('une carte ratée revient dans la séance', vues.length === 11 && vues.slice(1).filter(x => x === vues[0]).length === 1 && new Set(vues).size === 10, JSON.stringify(vues));
    verifier('la séance finit sur un bilan', /10 cartes vues, dont 1 que tu ne savais pas encore/.test(await p.textContent('.resume')) && /10 cartes reviennent demain/.test(await p.textContent('.resume')) && await p.locator('.a-revoir dt').count() === 1, await p.textContent('.resume'));
    const etat1 = await lireCle('jeux:etat/memoire'), temps1 = await lireCle('jeux:temps/memoire');
    verifier('les deux notions alternent et leurs dates sont gardées', Object.keys(etat1).length === 5 && Object.keys(temps1).length === 5 && [...Object.values(etat1), ...Object.values(temps1)].filter(f => f.n === 0).length === 1);

    await avancer(1); await p.aller('index.html');
    verifier('l’accueil annonce les cartes du jour', await p.textContent('#cartes-du-jour') === '10 cartes à revoir aujourd’hui.');
    await p.aller('mon-espace.html');
    verifier('« Mon espace » aussi', /10 cartes à revoir aujourd’hui/.test(await p.textContent('#jeu')));
    await p.click('text=Réviser >> nth=-1'); await p.waitForURL(/reviser/);
    verifier('le lendemain, les cartes sont dues', /10 cartes à revoir aujourd’hui/.test(await p.textContent('.resume')));
    await p.click('text=/^Réviser \\d+ cartes/'); await p.waitForSelector('.carte-memo');
    await p.keyboard.press('Enter');
    verifier('chaque bouton dit quand la carte revient', /revient (demain|dans 3 jours)/.test(await p.textContent('.bouton.su')));
    await p.click('text=Arrêter ici');
    verifier('on peut s’arrêter sans rien perdre', /10 cartes à revoir/.test(await p.textContent('.resume')));

    // Les cartes classées avant l'arrivée des dates comptent.
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jeux:art/cartes', JSON.stringify({ q0: 'su', q1: 'revoir', disparue: 'su' })); });
    await p.reload();
    verifier('les anciennes cartes sont reprises', /2 cartes à revoir/.test(await p.textContent('.resume')) && await p.getAttribute('[data-notion=art]', 'aria-pressed') === 'true', await p.textContent('.resume'));

    // Le quiz mélangé, sur plusieurs notions.
    await p.click('.entete nav >> text=Quiz mélangé'); await p.waitForSelector('text=Commencer le quiz');
    await p.click('text=Toutes'); await p.click('text=Commencer le quiz'); await p.waitForSelector('.quiz .jeton');
    verifier('un quiz a toujours douze questions', await p.evaluate(() => { for (let i = 0; i < 400; i++) { const r = Array.from({ length: 12 }, (_, k) => ({ genre: k < 3 + i % 6 ? 'a' : k < 9 ? 'b' : 'c', notion: 'art', carte: `q${k}` })); if (window.Cartes.composer(r, 12).length !== 12) return false; } return true; }));
    const genres = new Set(), notions = new Set(); let justes = 0, expliquees = 0;
    for (let i = 0; i < 12; i++) {
      const [, notion, genre] = (await p.textContent('.avancement')).split(' · '); genres.add(genre); notions.add(notion);
      await p.click('.quiz .jeton >> nth=0');
      if (await p.locator('.retour.juste').count()) justes++;
      if ((await p.locator('.retour p').allTextContents()).some(x => x.length > 15) && await p.locator('.jeton.bonne').count() === 1) expliquees++;
      await p.click('.suite .bouton');
    }
    verifier('douze questions variées, sur quatre notions', genres.size >= 5 && notions.size === 4, [...genres, ...notions].join());
    verifier('chaque réponse est expliquée, et le score est juste', expliquees === 12 && await p.textContent('.score') === `${justes} / 12`, `${expliquees}, ${justes}`);

    // Toutes les questions possibles des 17 notions : une seule bonne réponse, une explication, un lien qui existe.
    const defauts = [];
    for (const n of ['art', 'bonheur', 'conscience', 'devoir', 'etat', 'inconscient', 'justice', 'langage', 'liberte', 'nature', 'raison', 'religion', 'science', 'technique', 'temps', 'travail', 'verite']) {
      await p.aller(`${n}/entrainement.html`);
      const r = await p.evaluate(() => {
        const N = window.NOTION, mauvais = [], qs = window.Cartes.questions(N), ids = window.Cartes.paquet(N).map(c => c.id);
        for (const q of qs) if (new Set(q.options).size !== q.options.length || q.options.some(o => !o) || q.options[q.juste] === undefined || !q.pourquoi.length || q.pourquoi.some(x => !x || /undefined/.test(x)) || (q.carte && !ids.includes(q.carte)) || /undefined/.test(q.question + q.consigne)) mauvais.push(`${q.genre} ${q.consigne} ${q.question}`);
        if (new Set(ids).size !== ids.length) mauvais.push('numéros en double');
        const mots = N.trous.flat().flatMap(([, t]) => t.match(/\[.+?\]/g) || []);
        if (N.trous.length !== 2 || N.trous.flat().length !== 8 || mots.length < 8) mauvais.push('texte à trous');
        if (N.copie.phrases.length !== 8 || N.copie.phrases.filter(x => x[1]).length !== 4) mauvais.push('copie à corriger');
        return { mauvais, liens: qs.map(q => q.lien[0]), genres: new Set(qs.map(q => q.genre)).size, total: qs.length };
      });
      if (r.mauvais.length || r.genres < 6 || r.total < 40) defauts.push(`${n} : ${r.genres} genres, ${r.total} questions, ${r.mauvais.slice(0, 3).join(' ; ')}`);
      for (const l of new Set(r.liens)) { const [f, a] = l.split('#'); if (f !== 'entrainement.html' && a && !fs.readFileSync(path.join(RACINE, n, f), 'utf8').includes(`id="${a}"`)) defauts.push(`${n}/${l}`); }
    }
    verifier('les questions des 17 notions tiennent debout', !defauts.length, defauts.join(' | '));

    // Les nouveaux exercices, au téléphone, rejoués jusqu'au bout.
    const q = await onglet(nav, 'telephone'), sansDebord = () => q.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    q.setDefaultTimeout(8000);
    await q.aller('justice/entrainement.html#trous');
    const reponses = await q.evaluate(() => window.NOTION.trous[0].flatMap(([, t]) => [...t.matchAll(/\[(.+?)\]/g)].map(m => m[1])));
    const placer = async mots => { for (const m of mots) await q.click(`.mots-a-placer .puce:not(:disabled):text-is("${m}")`); };
    await placer([reponses[1], reponses[0], ...reponses.slice(2)]); await q.click('text=Vérifier');
    verifier('texte à trous : les mots mal placés sont rendus', await q.locator('.case-trou.mauvaise').count() === 2 && await q.locator('.mots-a-placer .puce:not(:disabled)').count() === 2);
    await placer(reponses.slice(0, 2)); await q.click('text=Vérifier');
    verifier('texte à trous : la correction renvoie au cours', /Tout est à sa place/.test(await q.textContent('.retour.juste')) && await q.locator('.idees-trous a').count() === 4 && (await lireCle('jeux:justice/records', q)).trous.join() === `${reponses.length - 2},${reponses.length}` && await sansDebord());
    await q.click('text=Passer à la deuxième moitié');
    verifier('texte à trous : la deuxième moitié s’ouvre', await q.locator('.case-trou:not(:disabled)').count() >= 4);

    await q.aller('justice/entrainement.html#erreurs');
    for (const i of await q.evaluate(() => window.NOTION.copie.phrases.map((x, i) => x[1] ? i : -1).filter(i => i >= 0))) await q.locator('.phrase-copie').nth(i).click();
    await q.click('text=Vérifier');
    verifier('copie à corriger : quatre erreurs expliquées', await q.locator('.phrase-corrigee.juste .pourquoi').count() === 4 && (await lireCle('jeux:justice/records', q)).erreurs.join() === '4,4' && await sansDebord());

    await q.aller('justice/entrainement.html#progressif');
    const plan = await q.evaluate(() => { const x = window.NOTION.plans[0]; return [...x.parties.map(y => y.titre), x.reponse[0].toUpperCase() + x.reponse.slice(1)]; });
    await q.locator('.reponses .jeton').filter({ hasNotText: plan[0] }).first().click();
    verifier('plan progressif : une erreur est expliquée et ne bloque pas', /sa place dans ce plan|autre sujet/.test(await q.textContent('.retour.faux')));
    for (const t of plan) await q.locator('.reponses .jeton').filter({ hasText: t }).click();
    verifier('plan progressif : le plan entier se dévoile', await q.locator('.plan-monte > li').count() === 3 && /3 étapes sur 4/.test(await q.textContent('.retour.juste')) && (await lireCle('jeux:justice/records', q)).progressif.join() === '3,4' && await sansDebord());

    await q.aller('justice/entrainement.html#reconstruire');
    const idees = await q.evaluate(() => { const t = [...document.querySelectorAll('.titre-bac')].map(b => b.textContent); return [...document.querySelectorAll('.reserve .jeton')].map(j => t.indexOf(window.NOTION.chapitres.find(c => c.points.includes(j.textContent)).titre)); });
    for (const col of idees) { await q.click('.reserve .jeton >> nth=0'); await q.locator('.titre-bac').nth(col).click(); }
    await q.click('text=Vérifier');
    verifier('carte à reconstruire : la réponse de chaque branche s’affiche', await q.locator('.idees-trous dt').count() === 4 && (await lireCle('jeux:justice/records', q)).carte[0] === idees.length && await sansDebord());

    await q.aller('justice/entrainement.html#quiz');
    for (let i = 0; i < 10; i++) { await q.click('.quiz .jeton >> nth=0'); await q.click('.quiz .suite .bouton'); }
    verifier('quiz d’une notion : dix questions, un score gardé', (await lireCle('jeux:justice/records', q)).quiz[1] === 10 && await sansDebord());
    await q.aller('mon-espace.html');
    verifier('« Mon espace » compte les nouveaux exercices', /Copie à corriger|Texte à trous/.test(await q.textContent('#jeu')) && await sansDebord());

    // La sauvegarde garde les dates ; entre deux appareils, la dernière réponse compte.
    const fusion = await q.evaluate(() => {
      const jeu = memoire => ({ justice: { notes: {}, jeux: { memoire } } });
      localStorage.clear(); localStorage.setItem('jeux:justice/memoire', JSON.stringify({ q0: { n: 2, d: 110, v: 100 }, q1: { n: 0, d: 91, v: 90 } }));
      window.Compte.restaurer(jeu({ q0: { n: 0, d: 96, v: 95 }, q1: { n: 3, d: 107, v: 92 }, q2: { n: 1, d: 2, v: 1 } }));
      return JSON.parse(localStorage.getItem('jeux:justice/memoire'));
    });
    verifier('deux appareils : la dernière réponse compte', fusion.q0.n === 2 && fusion.q1.n === 3 && fusion.q2.n === 1, JSON.stringify(fusion));
    await q.aller('mon-espace.html#sauvegarde');
    await q.setInputFiles('#fichier', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ donnees: { art: { notes: {}, jeux: { memoire: { q0: { n: 1, d: 20000, v: 19999 }, q1: { n: 'x' } } } } } })) });
    await q.click('text=Ajouter à ce qui est ici');
    verifier('un fichier de sauvegarde rend les dates, sans rien d’abîmé', JSON.stringify(await lireCle('jeux:art/memoire', q)) === '{"q0":{"n":1,"d":20000,"v":19999}}');
    verifier('aucune erreur', !p.soucis.length && !q.soucis.length, [...p.soucis, ...q.soucis].join(' | '));
  },

  async design(nav) {
    // Le menu de l'accueil, replié sur téléphone.
    const q = await onglet(nav, 'telephone'); q.setDefaultTimeout(8000);
    await q.aller('index.html');
    verifier('téléphone : le menu de l’accueil est replié', await q.isHidden('.barre nav') && await q.evaluate(() => document.querySelector('.barre').offsetHeight < 80));
    await q.tap('.ouvre-menu');
    verifier('téléphone : il s’ouvre et montre tout', await q.locator('.barre nav a:visible').count() >= 12 && await q.getAttribute('.ouvre-menu', 'aria-expanded') === 'true');
    await q.keyboard.press('Escape');
    verifier('téléphone : Échap le referme et rend le bouton', await q.isHidden('.barre nav') && await q.evaluate(() => document.activeElement.className === 'ouvre-menu'));
    await q.tap('.ouvre-menu'); await q.tap(`.barre nav a[href="#outils"]`);
    verifier('téléphone : choisir une rubrique referme le menu', await q.isHidden('.barre nav') && /#outils/.test(q.url()));
    const sans = await onglet(nav, 'telephone', { javaScriptEnabled: false });
    await sans.goto(url('index.html'));
    verifier('sans JavaScript, le menu reste ouvert', await sans.locator('.barre nav a').first().isVisible());

    // L'en-tête d'une notion tient sur une ligne de liens à toutes les largeurs.
    const hauts = [];
    for (const l of [320, 360, 390, 430, 600, 701, 768, 820, 961, 1024, 1280]) {
      await q.setViewportSize({ width: l, height: 800 }); await q.aller('inconscient/entrainement.html');
      const r = await q.evaluate(() => { const y = [...document.querySelectorAll('.entete nav a')].map(a => a.getBoundingClientRect()); return { lignes: new Set(y.map(b => Math.round(b.top))).size, sort: Math.max(...y.map(b => b.right)) > innerWidth || document.documentElement.scrollWidth > innerWidth }; });
      if (r.lignes > 1 || r.sort) hauts.push(`${l} px : ${JSON.stringify(r)}`);
    }
    verifier('l’en-tête tient sur une ligne, de 320 à 1280 px', !hauts.length, hauts.join(' | '));

    // Les pages de méthode ont le même sommaire que les cours.
    await q.setViewportSize({ width: 360, height: 740 });
    await q.aller('dissertation.html');
    verifier('téléphone : le sommaire de la méthode est rangé', await q.isHidden('.sommaire'));
    await q.tap('.ouvre-sommaire');
    verifier('téléphone : il s’ouvre sous sa barre', await q.evaluate(() => Math.abs(document.querySelector('.sommaire').getBoundingClientRect().top - document.querySelector('.fil').getBoundingClientRect().bottom) < 2));
    await q.tap('.sommaire a >> nth=5'); await q.waitForTimeout(100);
    verifier('téléphone : il mène à l’étape et se referme', await q.isHidden('.sommaire') && await q.evaluate(() => { const y = document.querySelector(location.hash).getBoundingClientRect().top; return y >= document.querySelector('.fil').getBoundingClientRect().bottom - 60 && y < 300; }));
    await q.aller('etat/carte.html');
    verifier('téléphone : la notion est en tête de sa carte mentale', await q.evaluate(() => document.querySelector('.mentale h1').getBoundingClientRect().top < document.querySelector('.branche').getBoundingClientRect().top));

    // Au clavier, le premier lien mène au texte. Même largeur et même titre d'une page à l'autre.
    const p = await onglet(nav, 'ordinateur');
    await p.aller('etat/cours.html'); await p.keyboard.press('Tab');
    verifier('clavier : « Aller au contenu » vient en premier', await p.evaluate(() => document.activeElement.textContent === 'Aller au contenu' && document.activeElement.getBoundingClientRect().top >= 0));
    await p.keyboard.press('Enter');
    verifier('clavier : il mène au texte', await p.evaluate(() => document.activeElement.tagName === 'MAIN'));
    const bords = {};
    for (const f of ['philosophes.html', 'philosophes/kant.html', 'croisements/art-etat.html', 'reviser.html', 'mon-espace.html', 'atelier-dissertation.html', 'compte.html', 'recherche.html']) {
      await p.aller(f); bords[f] = await p.evaluate(() => { const h = [...document.querySelectorAll('h1')].find(x => x.offsetWidth); return `${Math.round(h.getBoundingClientRect().left)}, ${getComputedStyle(h).fontSize}`; });
    }
    verifier('mêmes marges et mêmes titres d’une page à l’autre', new Set(Object.values(bords)).size === 1, JSON.stringify(bords));
    await p.aller('philosophes/kant.html');
    verifier('chaque page a l’icône du site', await p.evaluate(() => /images\/icone\.svg$/.test(document.querySelector('link[rel=icon]').href)) && ['icone.svg', 'icone-180.png'].every(f => fs.existsSync(path.join(RACINE, 'images', f))));
    verifier('aucune erreur', !p.soucis.length && !q.soucis.length, [...p.soucis, ...q.soucis].join(' | '));
  },

  async visuelles(nav) {
    const notions = fs.readdirSync(RACINE).filter(n => fs.existsSync(path.join(RACINE, n, 'fiche.html')));
    const p = await onglet(nav, 'ordinateur'), q = await onglet(nav, 'telephone'), manque = [], bords = [];
    for (const n of notions) {
      const pdf = path.join(RACINE, 'fiches', `${n}.pdf`);
      if (!fs.existsSync(pdf) || (fs.readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page\b/g) || []).length !== 1) manque.push(`${n} : une page attendue`);
      await q.aller(`${n}/fiche.html`);
      await q.locator('.visuelle img').scrollIntoViewIfNeeded();
      const vu = await q.evaluate(async () => { const i = document.querySelector('.visuelle img'); await i.decode(); return i.naturalWidth === 900 && i.alt.length > 20 && document.querySelectorAll('.visuelle a').length === 2; });
      if (!vu) manque.push(`${n} : aperçu`);
      if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bords.push(n);
    }
    verifier('chaque notion a sa fiche visuelle, en PDF d’une page, et son aperçu', notions.length === 17 && !manque.length, manque.join(' | '));
    verifier('téléphone : rien ne dépasse', !bords.length, bords.join(', '));
    await p.aller('verite/fiche.html');
    verifier('le bouton ouvre le PDF de la notion', (await p.getAttribute('.visuelle .bouton', 'href')) === '../fiches/verite.pdf');
    await p.emulateMedia({ media: 'print' });
    verifier('elle ne s’ajoute pas à la fiche imprimée', await p.isHidden('.visuelle'));
    verifier('aucune erreur', !p.soucis.length && !q.soucis.length, [...p.soucis, ...q.soucis].join(' | '));
  },

  async oeuvre(nav) {
    let p = await onglet(nav, 'ordinateur');
    await p.aller('machiavel/cours.html');
    verifier('Le Prince : huit chapitres dans le sommaire, avec les repères du chapitre', await p.evaluate(() => { document.getElementById('ch3').scrollIntoView(); return document.querySelectorAll('.sommaire a[href^="#ch"]').length; }) === 8);
    await p.waitForTimeout(4400);
    verifier('les mots et les auteurs du chapitre sont là', /Chapitre 3/.test(await p.textContent('.reperes-ch h2')) && await p.locator('.reperes-ch details').count() === 3 && await p.locator('.reperes-ch a[href*="philosophes/"]').count() === 2);
    const place = await p.evaluate(() => JSON.parse(localStorage.getItem('jeux:etat/lecture')));
    verifier('la place est retenue à part de celle du cours sur l’État', place?.machiavel?.ch === 'ch3' && !place.cours, JSON.stringify(place));
    // Le questionnaire : chaque question, d'abord fausse, puis juste.
    const questions = await p.locator('.qcm').evaluateAll(l => l.map(q => [q.dataset.juste.split(' ').filter(Boolean), [...q.querySelectorAll('input')].map(i => i.value)]));
    let bon = 0;
    for (const [i, [justes, valeurs]] of questions.entries()) {
      const q = p.locator('.qcm').nth(i), faux = valeurs.find(v => !justes.includes(v)) ?? justes[0], valider = async v => { for (const x of v) await q.locator(`input[value=${x}]`).click(); await q.locator('.gestes .bouton').click(); return q.locator('.verdict').textContent(); };
      const rate = await valider([faux]), ouvert = await q.locator('details').evaluate(d => d.open);
      await q.locator(`input[value=${faux}]`).click();
      if (/à revoir/.test(rate) && ouvert && await valider(justes) === 'C’est juste.') bon++;
    }
    verifier('huit questions, dont une sans bonne réponse, se corrigent', questions.length === 8 && bon === 8 && questions.some(q => !q[0].length) && questions.some(q => q[0].length > 1), `${bon} sur ${questions.length}`);
    verifier('huit vidéos, en lien seulement quand la page est ouverte depuis un fichier', await p.locator('#videos li a[href^="https://www.youtube.com/watch"]').count() === 8 && await p.locator('.voir-ici').count() === 0);
    // Une note prise dans l'œuvre.
    await p.evaluate(() => { const n = document.querySelector('#ch7 p[id]'); n.scrollIntoView({ block: 'center' }); const r = document.createRange(); r.setStart(n.firstChild, 0); r.setEnd(n.firstChild, 20); getSelection().removeAllRanges(); getSelection().addRange(r); });
    await p.click('.barre-notes [data-style=idee]');
    await p.reload();
    verifier('un passage surligné est encore là après rechargement', await p.locator('[data-an].an-debut').count() === 1 && await p.evaluate(() => JSON.parse(localStorage.getItem('notes:etat/machiavel')).length === 1 && !localStorage.getItem('notes:etat/cours')));
    await p.click('text=À trous'); await p.waitForTimeout(100);
    verifier('le mode à trous marche', await p.locator('.trou').count() > 30);
    await p.aller('mon-espace.html#notes');
    const lien = p.locator('.billet a[href*="machiavel/cours.html"]').first();
    verifier('la note est dans « Mon espace », sous le nom de l’œuvre', await p.locator('.billet').count() === 1 && /Machiavel, Le Prince/.test(await p.evaluate(() => document.querySelector('main').textContent)));
    await lien.click(); await p.waitForURL(/machiavel\/cours\.html/);
    verifier('et ramène au passage', await p.locator('[data-an].an-debut').count() === 1);
    await p.aller('mon-espace.html#sauvegarde');
    const [copie] = await Promise.all([p.waitForEvent('download'), p.click('text=Enregistrer dans un fichier')]);
    const q = await onglet(nav, 'telephone');
    await q.aller('mon-espace.html#sauvegarde');
    await q.setInputFiles('#fichier', await copie.path()); await q.click('text=Reprendre cette sauvegarde');
    verifier('la sauvegarde rend les notes et la place de l’œuvre sur un autre appareil', await q.evaluate(() => JSON.parse(localStorage.getItem('notes:etat/machiavel') || '[]').length === 1 && !!JSON.parse(localStorage.getItem('jeux:etat/lecture')).machiavel));
    await q.context().close();
    await p.aller('index.html');
    verifier('l’accueil propose de reprendre l’œuvre', await p.locator('#reprendre a[href*="machiavel/cours.html"]').count() >= 1 && /Machiavel/.test(await p.textContent('#reprendre')), await p.textContent('#reprendre'));
    await p.click('#oeuvre a[href="machiavel/carte.html"]');
    verifier('la carte part de huit branches fermées', await p.locator('.branche.fermee').count() === 8 && await p.locator('.feuilles details:visible').count() === 0);
    await p.click('#tout');
    verifier('« Tout ouvrir » montre toutes les cases, sans rien couper', await p.locator('.feuilles details[open]:visible').count() === await p.locator('.feuilles details').count() && await p.locator('.liens path').count() === 8 + await p.locator('.feuilles details').count());
    const papier = (await p.pdf({ preferCSSPageSize: true })).toString('latin1');
    verifier('la carte s’imprime sur une seule feuille', (papier.match(/\/Type\s*\/Page\b/g) || []).length === 1);
    await p.locator('.feuilles .extrait').first().click(); await p.waitForURL(/cours\.html#/);
    verifier('une case mène au passage du cours', await p.evaluate(() => !!document.getElementById(location.hash.slice(1))));
    for (const [q, type] of [['Le Prince', 'etude'], ['virtù', 'concept'], ['lion renard', 'citation'], ['vérité effective', 'passage']]) {
      await p.aller(`recherche.html?q=${encodeURIComponent(q)}`);
      const trouve = await p.waitForSelector(`.t-${type} > a[href*="machiavel/"]`, { timeout: 8000 }).then(() => true, () => false);
      verifier(`« ${q} » trouve l’œuvre`, trouve);
    }
    verifier('aucune erreur sur ordinateur', !p.soucis.length, p.soucis.join(' | '));
    await p.context().close();

    // En ligne : une vidéo se regarde sur place, et rien n'est demandé à YouTube avant le clic.
    p = await onglet(nav, 'telephone');
    const demandes = [];
    await p.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.host === 'site.test') return route.fulfill({ path: path.join(RACINE, decodeURIComponent(u.pathname)) });
      demandes.push(u.href); return route.fulfill({ contentType: 'text/html', body: 'vidéo' });
    });
    await p.goto('http://site.test/machiavel/cours.html');
    verifier('rien n’est demandé à YouTube à l’ouverture', await p.locator('.voir-ici').count() === 8 && !demandes.some(x => /youtube/.test(x)), demandes.join());
    await p.locator('.voir-ici').first().tap(); await p.waitForSelector('.lecteur iframe');
    await p.waitForTimeout(200);
    verifier('« Regarder ici » ouvre le lecteur', demandes.filter(x => x.startsWith('https://www.youtube-nocookie.com/embed/')).length === 1);
    await p.locator('.voir-ici').first().tap();
    verifier('et se referme', await p.locator('.lecteur').count() === 0);
    verifier('au téléphone, les tableaux ne cachent rien sur le côté', await p.locator('.comparer').evaluateAll(l => l.every(x => [...x.querySelectorAll('td')].every(c => c.getBoundingClientRect().right <= innerWidth))));
    await p.context().close();
  },

  async reperes(nav) {
    const p = await onglet(nav, 'telephone');
    await p.aller('reperes.html');
    const R = await p.evaluate(() => window.REPERES);
    verifier('les 31 repères ont définitions, exemple, piège, auteur et exercice', R.length === 31 && await p.evaluate(() => [...document.querySelectorAll('.distinguer')].every(x => x.querySelectorAll('dt').length >= 2 && ['idee', 'exemple', 'piege', 'copie', 'auteur'].every(k => x.querySelector(`.r-${k}`)) && x.querySelector('.jeu-repere button'))));
    const jouer = async (r, juste) => {
      const lieu = p.locator(`#${r[0]} .jeu-repere`);
      await lieu.locator('.bouton').click();
      for (let i = 0; i < r[4].length; i++) {
        const phrase = await lieu.locator('.question-repere').textContent(), bon = r[4].find(x => x[0] === phrase)[1];
        await lieu.locator('.jeton').nth(juste ? bon : (bon + 1) % r[3].length).click();
        if (await lieu.locator('.retour.juste').count() !== (juste ? 1 : 0)) return 'mauvais verdict';
        await lieu.locator('.suite .bouton').click();
      }
      return lieu.locator('.etat-repere').textContent();
    };
    const rates = [];
    for (const r of R) { const e = await jouer(r, true); if (e !== 'Réussi') rates.push(`${r[0]} : ${e}`); }
    verifier('chaque exercice se fait jusqu’au bout', !rates.length, rates.join(' | '));
    verifier('une série ratée est à revoir', await jouer(R[0], false) === 'À revoir');
    await p.reload();
    verifier('le résultat est gardé', await p.locator('.etat-repere').count() === 31 && await p.locator('.etat-repere.revoir').count() === 1);
    await p.locator('#melange .bouton').click();
    const vus = new Set();
    for (let i = 0; i < 10; i++) { vus.add(await p.locator('#melange .question-repere').textContent()); await p.locator('#melange .jeton').first().click(); await p.locator('#melange .suite .bouton').click(); }
    verifier('dix phrases au hasard, puis un résultat avec les repères à relire', vus.size === 10 && /sur 10/.test(await p.textContent('#melange .retour')));
    await p.aller('mon-espace.html');
    const suivi = await p.evaluate(() => JSON.parse(localStorage.getItem('jeux:religion/reperes')));
    verifier('« Mon espace » compte les repères', suivi['croire-savoir'] === 'revoir' && /Repère : Croire/.test(await p.evaluate(() => document.querySelector('main').textContent)));
    await p.aller('recherche.html?q=l%C3%A9gitime');
    await p.waitForSelector('#resultats a[href*="reperes.html#legal-legitime"]', { timeout: 5000 }).then(() => verifier('la recherche trouve un repère', true), () => verifier('la recherche trouve un repère', false));
    await p.aller('devoir/cours.html');
    verifier('le cours renvoie aux repères utiles et à son texte', await p.locator('#lien-reperes a').count() >= 4 && await p.locator('#lien-epreuve a[href$="#kant-devoir"]').count() === 1);
    await p.aller('index.html');
    const copies = await p.locator('.copies-eleves a').evaluateAll((l) => l.map((a) => a.href.startsWith('https://www.lacaverneetlaplume.fr/20') && a.target === '_blank' && a.rel === 'noopener'));
    verifier('l’accueil mène aux copies d’élèves de La Caverne et la Plume, et à aucun autre site', copies.length > 20 && copies.every(Boolean) && await p.locator('#commentaires .copies-eleves a').count() > 0);
    await p.locator('.autres-copies summary').click();
    verifier('les autres dissertations se déplient', await p.locator('.autres-copies a').last().isVisible());
    verifier('aucune erreur', !p.soucis.length, p.soucis.join(' | '));
    await p.context().close();
  },
};

(async () => {
  const nav = await chromium.launch();
  // Quatre groupes à la fois : au-delà, un ordinateur lent n'a pas toujours fini d'écrire dans le navigateur quand l'essai recharge la page.
  const reste = Object.entries(GROUPES).filter(([n]) => !seul || n === seul);
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let g; (g = reste.shift());) {
      try { await g[1](nav); } catch (e) { verifier(`${g[0]} : essai interrompu`, false, e.message.split('\n').slice(0, 3).join(' ')); }
    }
  }));
  await nav.close();
  console.log(`\n${faits - erreurs.length} essais réussis sur ${faits}.`);
  process.exit(erreurs.length ? 1 : 0);
})();
