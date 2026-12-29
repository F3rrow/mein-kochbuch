/* Übungen fürs Home-Gym.
   t: Körperpartie, m: Bewegungsmuster, g: Geräte (eines davon genügt), bank: Bank nötig,
   p / s: Muskeln, die voll bzw. halb zählen, w: Wiederholungsbereich, sek: statt dessen Haltezeit,
   seite: je Seite, stufe: 2 = erst mit Erfahrung, grund: Mehrgelenksübung */
const GERAETE = { kb: 'Kettlebell', kh: 'Kurzhanteln', lh: 'Langhantel', bank: 'Bank', rud: 'Rudergerät', kg: 'Ohne Gerät' };
const TEILE = { ganz: 'Ganzkörper', beine: 'Beine', brust: 'Brust', ruecken: 'Rücken', schultern: 'Schultern', arme: 'Arme', rumpf: 'Rumpf' };
const MUSKEL_TEIL = { quad: 'beine', ham: 'beine', po: 'beine', wade: 'beine', brust: 'brust', ruecken: 'ruecken', schulter: 'schultern', biz: 'arme', tri: 'arme', rumpf: 'rumpf' };
const U = (id, n, t, m, g, p, s, x, wie) => ({ id, n, t, m, g: g.split(' '), p: p.split(' '), s: s ? s.split(' ') : [], stufe: 1, ...x, wie });
const UEBUNGEN = [
  // Beine und Po
  U('goblet', 'Goblet Squat', 'beine', 'knie', 'kb kh', 'quad po', 'rumpf', { w: [8, 15], grund: 1 }, ['Gewicht mit beiden Händen dicht vor der Brust halten.', 'Zwischen die Knie absetzen, Fersen bleiben am Boden.', 'So tief gehen, wie der Rücken gerade bleibt, dann aufstehen.']),
  U('frontsquat', 'Frontkniebeuge', 'beine', 'knie', 'lh kb', 'quad po', 'rumpf', { w: [6, 10], grund: 1, stufe: 2 }, ['Gewicht auf den Schultern ablegen, Ellbogen hoch.', 'Aufrecht absenken, Knie zeigen in Richtung Zehen.', 'Kraftvoll nach oben, ohne vorn einzuknicken.']),
  U('kniebeuge', 'Kniebeuge', 'beine', 'knie', 'kg', 'quad po', '', { w: [12, 25], grund: 1 }, ['Füße schulterbreit, Arme nach vorn.', 'Drei Sekunden absenken, unten kurz halten.', 'Zu leicht? Noch langsamer absenken.']),
  U('rdl', 'Rumänisches Kreuzheben', 'beine', 'huefte', 'kb kh lh', 'ham po', 'rumpf', { w: [8, 12], grund: 1 }, ['Knie leicht gebeugt, Hüfte weit nach hinten schieben.', 'Gewicht nah an den Beinen führen, Rücken gerade.', 'Umkehren, sobald die Beinrückseite spannt.']),
  U('sumo', 'Sumo-Kreuzheben', 'beine', 'huefte', 'kb lh', 'po ham quad', 'rumpf', { w: [8, 12], grund: 1 }, ['Breiter Stand, Zehen nach außen, Gewicht zwischen den Füßen.', 'Rücken gerade, Bauch fest, dann den Boden wegdrücken.', 'Oben aufrecht stehen, nicht nach hinten lehnen.']),
  U('swing', 'Kettlebell Swing', 'beine', 'huefte', 'kb', 'po ham', 'rumpf ruecken', { w: [12, 20], grund: 1, stufe: 2 }, ['Die Kraft kommt aus der Hüfte, die Arme führen nur.', 'Kettlebell nah am Körper zwischen die Beine schwingen.', 'Explosiv aufrichten, Rücken durchgehend gerade.']),
  U('bridge', 'Beckenheben', 'beine', 'huefte', 'kb kh lh kg', 'po', 'ham', { w: [10, 20] }, ['Rückenlage, Füße nah am Po, Gewicht auf der Hüfte.', 'Becken heben, bis Knie, Hüfte und Schultern eine Linie bilden.', 'Oben zwei Sekunden halten.']),
  U('ausfall', 'Ausfallschritt rückwärts', 'beine', 'einbein', 'kb kh kg', 'quad po', 'ham', { w: [8, 12], seite: 1, grund: 1 }, ['Großer Schritt nach hinten, Oberkörper aufrecht.', 'Das hintere Knie bis knapp über den Boden senken.', 'Über die vordere Ferse zurückdrücken.']),
  U('bulgarian', 'Bulgarian Split Squat', 'beine', 'einbein', 'kb kh', 'quad po', 'ham', { w: [8, 12], seite: 1, grund: 1, stufe: 2 }, ['Hinterer Fuß auf Bank oder stabilem Stuhl.', 'Senkrecht absenken, das vordere Bein trägt.', 'Erst ohne Gewicht das Gleichgewicht finden.']),
  U('einbeinrdl', 'Einbeiniges Kreuzheben', 'beine', 'einbein', 'kb kh', 'ham po', 'rumpf', { w: [8, 12], seite: 1, grund: 1, stufe: 2 }, ['Gewicht in der Hand gegenüber dem Standbein.', 'Hüfte gerade halten, freies Bein nach hinten strecken.', 'Langsam bewegen, notfalls mit einer Hand abstützen.']),
  U('waden', 'Wadenheben', 'beine', 'waden', 'kb kh kg', 'wade', '', { w: [12, 20] }, ['Fußballen auf eine Stufe, Fersen tief absenken.', 'Ganz nach oben drücken und kurz halten.', 'Mit einer Hand festhalten.']),
  // Brust
  U('floorpress', 'Floor Press', 'brust', 'druck', 'kh kb lh', 'brust', 'tri schulter', { w: [8, 12], grund: 1 }, ['Rückenlage am Boden, Knie gebeugt.', 'Oberarme etwa 45 Grad vom Körper, sanft bis zum Boden senken.', 'Gewicht über der Brust strecken.']),
  U('bankdruecken', 'Bankdrücken', 'brust', 'druck', 'kh lh', 'brust', 'tri schulter', { w: [6, 12], grund: 1, bank: 1 }, ['Schulterblätter zusammenziehen, Füße fest am Boden.', 'Kontrolliert bis zur Brust senken.', 'Mit der Langhantel nie allein bis zum Versagen.']),
  U('liegestuetz', 'Liegestütz', 'brust', 'druck', 'kg', 'brust', 'tri schulter rumpf', { w: [6, 20], grund: 1 }, ['Körper bildet eine gerade Linie, Bauch fest.', 'Brust bis knapp über den Boden senken.', 'Leichter: Hände erhöht auf Bank oder Tisch.']),
  U('defizit', 'Tiefer Liegestütz auf Griffen', 'brust', 'druck', 'kh', 'brust', 'tri schulter rumpf', { w: [6, 15], grund: 1, stufe: 2 }, ['Hände auf zwei stabil liegende Kurzhanteln stellen.', 'Tiefer absenken als am Boden, die Brust wird gedehnt.', 'Nur mit eckigen Hanteln, runde rollen weg.']),
  U('fliegende', 'Fliegende am Boden', 'brust', 'fly', 'kh', 'brust', 'schulter', { w: [10, 15] }, ['Arme fast gestreckt über der Brust.', 'Im weiten Bogen öffnen, bis die Oberarme den Boden berühren.', 'Leichtes Gewicht, langsam arbeiten.']),
  U('squeeze', 'Squeeze Press', 'brust', 'fly', 'kh kb', 'brust', 'tri', { w: [10, 15] }, ['Gewichte über der Brust fest aneinanderpressen.', 'Den Druck beim Senken und Heben halten.', 'Mit einer Kettlebell: seitlich mit beiden Händen pressen.']),
  // Rücken
  U('rudern1', 'Einarmiges Rudern', 'ruecken', 'zug', 'kb kh', 'ruecken', 'biz schulter', { w: [8, 12], seite: 1, grund: 1 }, ['Freie Hand auf Bank oder Oberschenkel abstützen.', 'Ellbogen Richtung Hüfte ziehen, nicht zur Schulter.', 'Unten ganz strecken, Rücken bleibt gerade.']),
  U('rudern2', 'Vorgebeugtes Rudern', 'ruecken', 'zug', 'lh kh kb', 'ruecken', 'biz schulter rumpf', { w: [8, 12], grund: 1 }, ['Hüfte nach hinten, Oberkörper weit vorgebeugt, Rücken gerade.', 'Gewicht zum Bauchnabel ziehen.', 'Kein Schwung aus dem Rücken.']),
  U('gorilla', 'Gorilla Row', 'ruecken', 'zug', 'kb', 'ruecken', 'biz rumpf', { w: [6, 10], seite: 1, grund: 1, stufe: 2 }, ['Zwei Kettlebells zwischen den Füßen, tief in die Hüfte.', 'Eine ziehen, die andere in den Boden drücken.', 'Oberkörper dreht sich nicht mit.']),
  U('pullover', 'Überzug', 'ruecken', 'lat', 'kh kb', 'ruecken', 'brust tri', { w: [10, 15] }, ['Rückenlage, Gewicht mit beiden Händen über der Brust.', 'Mit fast gestreckten Armen hinter den Kopf senken.', 'Der untere Rücken bleibt am Boden.']),
  U('renegade', 'Renegade Row', 'ruecken', 'zug', 'kh', 'ruecken rumpf', 'biz', { w: [6, 10], seite: 1, grund: 1, stufe: 2 }, ['Liegestützposition auf zwei eckigen Hanteln, Füße breit.', 'Abwechselnd eine Hantel zur Hüfte ziehen.', 'Das Becken bleibt ruhig.']),
  U('engel', 'Umgekehrter Schneeengel', 'ruecken', 'lat', 'kg', 'ruecken', 'schulter', { w: [10, 15] }, ['Bauchlage, Brust leicht anheben, Blick zum Boden.', 'Gestreckte Arme von der Hüfte bis über den Kopf führen.', 'Langsam und ohne Schwung.']),
  U('strecker', 'Rückenstrecker am Boden', 'ruecken', 'zug', 'kg', 'ruecken', 'po', { w: [10, 15] }, ['Bauchlage, Hände an die Schläfen.', 'Brust eine Handbreit anheben und zwei Sekunden halten.', 'Nacken lang lassen.']),
  // Schultern
  U('press1', 'Einarmiges Überkopfdrücken', 'schultern', 'ueber', 'kb kh', 'schulter', 'tri rumpf', { w: [6, 12], seite: 1, grund: 1 }, ['Gewicht auf Schulterhöhe, Po und Bauch fest.', 'Senkrecht nach oben drücken, bis der Arm gestreckt ist.', 'Nicht ins Hohlkreuz gehen.']),
  U('press2', 'Überkopfdrücken', 'schultern', 'ueber', 'lh kh', 'schulter', 'tri rumpf', { w: [6, 10], grund: 1 }, ['Hüftbreit stehen, Rippen unten halten.', 'Gewicht dicht am Gesicht vorbei nach oben.', 'Kontrolliert bis auf Schulterhöhe senken.']),
  U('pike', 'Pike-Liegestütz', 'schultern', 'ueber', 'kg', 'schulter', 'tri', { w: [5, 12], grund: 1 }, ['Hüfte hoch, der Körper bildet ein umgedrehtes V.', 'Kopf schräg vor die Hände senken.', 'Leichter: Knie beugen oder Hände erhöhen.']),
  U('seitheben', 'Seitheben', 'schultern', 'seit', 'kh', 'schulter', '', { w: [12, 20] }, ['Ellbogen leicht gebeugt.', 'Seitlich bis auf Schulterhöhe heben.', 'Langsam senken, ohne Schwung.']),
  U('halo', 'Halo', 'schultern', 'seit', 'kb', 'schulter', 'rumpf', { w: [6, 10], seite: 1 }, ['Kettlebell an den Hörnern fassen, Boden zeigt nach oben.', 'Langsam eng um den Kopf führen.', 'Rumpf bleibt still, leichtes Gewicht wählen.']),
  U('reversefly', 'Reverse Fly', 'schultern', 'hinten', 'kh', 'schulter', 'ruecken', { w: [12, 20] }, ['Weit vorbeugen, Rücken gerade.', 'Arme im Bogen zur Seite öffnen.', 'Leichtes Gewicht, Nacken locker.']),
  // Arme
  U('curl', 'Bizepscurl', 'arme', 'biz', 'kh lh kb', 'biz', '', { w: [8, 15] }, ['Ellbogen bleiben am Körper.', 'Bis zur Schulter beugen, langsam ganz strecken.', 'Kein Schwung aus der Hüfte.']),
  U('hammer', 'Hammercurl', 'arme', 'biz', 'kh', 'biz', '', { w: [8, 15] }, ['Daumen zeigen nach oben.', 'Ellbogen bleiben am Körper.', 'Drei Sekunden absenken.']),
  U('handtuch', 'Handtuchcurl gegen das Bein', 'arme', 'biz', 'kg', 'biz', '', { w: [8, 12], seite: 1 }, ['Handtuch unter den Oberschenkel legen und beide Enden greifen.', 'Mit den Armen ziehen, das Bein drückt dagegen.', 'Jede Wiederholung etwa vier Sekunden.']),
  U('ueberkopftri', 'Trizepsstrecken über Kopf', 'arme', 'tri', 'kh kb', 'tri', '', { w: [10, 15] }, ['Gewicht mit beiden Händen über den Kopf.', 'Nur die Ellbogen beugen, tief hinter den Kopf senken.', 'Rippen unten halten, kein Hohlkreuz.']),
  U('stirn', 'Stirndrücken', 'arme', 'tri', 'kh lh', 'tri', '', { w: [8, 12] }, ['Rückenlage, Arme senkrecht über den Schultern.', 'Ellbogen beugen und neben den Kopf senken.', 'Die Oberarme bleiben ruhig.']),
  U('enge', 'Enger Liegestütz', 'arme', 'tri', 'kg', 'tri', 'brust schulter', { w: [6, 15], grund: 1 }, ['Hände schulterbreit unter der Brust.', 'Ellbogen nah am Körper führen.', 'Leichter: Knie ablegen.']),
  // Rumpf
  U('plank', 'Unterarmstütz', 'rumpf', 'stab', 'kg', 'rumpf', 'schulter', { sek: [20, 45] }, ['Ellbogen unter den Schultern.', 'Po und Bauch anspannen, ruhig atmen.', 'Aufhören, sobald das Becken durchhängt.']),
  U('seitstuetz', 'Seitstütz', 'rumpf', 'stab', 'kg', 'rumpf', '', { sek: [15, 40], seite: 1 }, ['Ellbogen unter der Schulter.', 'Hüfte hoch, der Körper bildet eine Linie.', 'Leichter: untere Knie ablegen.']),
  U('deadbug', 'Dead Bug', 'rumpf', 'anti', 'kg', 'rumpf', '', { w: [6, 12], seite: 1 }, ['Rückenlage, Arme nach oben, Knie über der Hüfte.', 'Gegenüberliegenden Arm und Fuß langsam absenken.', 'Der untere Rücken bleibt am Boden.']),
  U('birddog', 'Bird Dog', 'rumpf', 'anti', 'kg', 'rumpf', 'po', { w: [6, 12], seite: 1 }, ['Vierfüßlerstand, Rücken gerade.', 'Gegenüberliegenden Arm und Bein strecken.', 'Zwei Sekunden halten, Hüfte bleibt ruhig.']),
  U('koffer', 'Koffertragen', 'rumpf', 'trag', 'kb kh', 'rumpf', 'schulter', { sek: [30, 45], seite: 1 }, ['Schweres Gewicht in eine Hand, aufrecht gehen.', 'Nicht zur Seite neigen, kleine Schritte.', 'Wenig Platz? Auf der Stelle marschieren.']),
  U('getup', 'Turkish Get-up', 'rumpf', 'trag', 'kb', 'rumpf schulter', 'po', { w: [1, 3], seite: 1, stufe: 2, dauer: 90 }, ['Aus der Rückenlage aufstehen, das Gewicht bleibt über der Schulter.', 'Blick auf die Kettlebell, jede Position kurz halten.', 'Zuerst mit einem Schuh auf der Faust üben.']),
  U('hollow', 'Hollow Hold', 'rumpf', 'stab', 'kg', 'rumpf', '', { sek: [15, 40], stufe: 2 }, ['Rückenlage, unterer Rücken fest am Boden.', 'Schultern und gestreckte Beine leicht anheben.', 'Leichter: Knie anziehen.']),
];
if (typeof module !== 'undefined') module.exports = { GERAETE, TEILE, MUSKEL_TEIL, UEBUNGEN };
