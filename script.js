// Menü, Bandfotos, Musik und Formular. Die Tinte steckt in hero.js.
// Grundprinzip überall gleich: auf ein Ereignis warten (Klick), Zustand merken, CSS-Klasse umschalten.
// Wie etwas aussieht und sich bewegt, steht immer in styles.css.

const $ = (id) => document.getElementById(id);


/* ---------- Menü am Handy ---------- */

function menue(offen) {
  $('kopf').classList.toggle('offen', offen);
  $('burger').setAttribute('aria-expanded', offen);
  $('burger').setAttribute('aria-label', offen ? 'Menü schließen' : 'Menü öffnen');
}
$('burger').addEventListener('click', () => menue(!$('kopf').classList.contains('offen')));
$('menue').addEventListener('click', (e) => { if (e.target.closest('a')) menue(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menue(false); });


/* ---------- Band: angetippter Balken geht auf ---------- */

const balken = [...$('band-balken').children], texte = [...$('band-texte').children];
balken.forEach((knopf, nr) => knopf.addEventListener('click', () => {
  balken.forEach((b, i) => b.setAttribute('aria-pressed', i === nr));
  texte.forEach((t, i) => t.classList.toggle('aktiv', i === nr));
}));


/* ---------- Musik ----------
   Alle Play-Knöpfe steuern denselben Spotify-Player. Er wird erst beim ersten Klick geladen,
   vorher fließen keine Daten zu Spotify. Der Player meldet zurück, ob wirklich etwas läuft. */

const songs = [...document.querySelectorAll('.song')];
let aktuell = 0;        // Nummer des gewählten Songs
let laeuft = false;
let player = null;      // Fernbedienung für Spotify, sobald geladen
let gestartet = false;  // hat Spotify für diesen Song schon Ton gemeldet?
let wecker = 0;

function zeige() {
  songs.forEach((song, i) => {
    const an = laeuft && i === aktuell, knopf = song.querySelector('.song-play');
    song.classList.toggle('gewaehlt', i === aktuell);
    song.classList.toggle('an', an);
    knopf.classList.toggle('laeuft', an);
    knopf.setAttribute('aria-label', (an ? 'Pause: ' : 'Abspielen: ') + song.dataset.titel);
  });
  const titel = songs[aktuell].dataset.titel;
  document.body.classList.toggle('spielt', laeuft);
  $('hero-play').setAttribute('aria-label', laeuft ? 'Pause' : titel + ' abspielen');
  $('hero-status').textContent = laeuft ? 'Läuft gerade:' : 'Jetzt reinhören:';
  $('hero-titel').textContent = titel;
  hero.musik(laeuft);
}

function stelle(an) {
  laeuft = an;
  clearTimeout(wecker);
  zeige();
}

// Startet Spotify nicht von selbst, geht die Anzeige zurück. Der Player bleibt sichtbar und lässt sich direkt antippen.
function warteAufTon() {
  gestartet = false;
  clearTimeout(wecker);
  wecker = setTimeout(() => { if (!gestartet) stelle(false); }, 8000);
}

function ladePlayer() {
  $('player').hidden = false;
  document.body.classList.add('player-offen');
  const platz = document.createElement('div');
  $('player').append(platz);

  window.onSpotifyIframeApiReady = (api) => {
    const adresse = songs[aktuell].dataset.spotify;
    api.createController(platz, { uri: adresse, width: '100%', height: 80 }, (p) => {
      player = p;
      p.addListener('ready', () => {
        if (songs[aktuell].dataset.spotify !== adresse) p.loadUri(songs[aktuell].dataset.spotify);
        if (laeuft) p.play();
      });
      p.addListener('playback_update', (e) => {
        const pause = e.data.isPaused;
        if (!pause && !e.data.isBuffering) gestartet = true;
        if (!pause && !laeuft && !e.data.isBuffering) stelle(true);   // direkt im Player gestartet
        if (pause && gestartet && laeuft) stelle(false);              // dort pausiert oder Song zu Ende
      });
    });
  };
  const skript = document.createElement('script');
  skript.src = 'https://open.spotify.com/embed/iframe-api/v1';
  skript.async = true;
  skript.onerror = () => { $('player').hidden = true; document.body.classList.remove('player-offen'); skript.remove(); $('player').replaceChildren(); geladen = false; stelle(false); };
  document.head.append(skript);
}

let geladen = false;
function druecke(nr) {
  if (laeuft && nr === aktuell) {
    if (player) player.pause();
    stelle(false);
    return;
  }
  const neu = nr !== aktuell;
  aktuell = nr;
  // am Handy den Song in die Mitte des Karussells holen
  const reihe = songs[nr].parentElement;
  reihe.scrollTo({ left: songs[nr].offsetLeft - reihe.offsetLeft - (reihe.clientWidth - songs[nr].clientWidth) / 2, behavior: 'smooth' });
  stelle(true);
  warteAufTon();
  if (!geladen) { geladen = true; ladePlayer(); }
  else if (player) {
    if (neu) player.loadUri(songs[nr].dataset.spotify);
    neu ? player.play() : player.resume();
  }
}
songs.forEach((song, nr) => song.querySelector('.song-play').addEventListener('click', () => druecke(nr)));
$('hero-play').addEventListener('click', () => druecke(aktuell));


/* ---------- Formular ----------
   fetch schickt die Nachricht im Hintergrund an Netlify, die Seite muss nicht neu laden. */

$('formular').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target, knopf = form.querySelector('button');
  knopf.disabled = true;
  $('antwort').textContent = '';
  try {
    const antwort = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)) });
    if (!antwort.ok) throw new Error(antwort.status);
    form.reset();
    $('antwort').textContent = 'Danke, deine Nachricht ist angekommen.';
  } catch {
    $('antwort').textContent = 'Das hat leider nicht geklappt. Versuch es bitte später noch einmal.';
  }
  knopf.disabled = false;
});
