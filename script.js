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
   Ein Song mit data-mp3 läuft über das <audio> des Browsers. Alle anderen laufen über Spotify.
   Spotify wird erst beim ersten Klick geladen, vorher fließen keine Daten dorthin. */

const songs = [...document.querySelectorAll('.song')];
let aktuell = 0;        // Nummer des gewählten Songs
let laeuft = false;
const ton = new Audio();

// Überträgt den Zustand auf alle Knöpfe und auf die Tinte
function stelle(an) {
  laeuft = an;
  songs.forEach((song, i) => {
    const hier = an && i === aktuell, knopf = song.querySelector('.song-play');
    song.classList.toggle('gewaehlt', i === aktuell);
    song.classList.toggle('an', hier);
    knopf.classList.toggle('laeuft', hier);
    knopf.setAttribute('aria-label', (hier ? 'Pause: ' : 'Abspielen: ') + song.dataset.titel);
  });
  const titel = songs[aktuell].dataset.titel;
  document.body.classList.toggle('spielt', an);
  $('hero-play').setAttribute('aria-label', an ? 'Pause' : titel + ' abspielen');
  $('hero-status').textContent = an ? 'Läuft gerade:' : 'Jetzt reinhören:';
  $('hero-titel').textContent = titel;
  hero.musik(an);
}

function druecke(nr) {
  const neu = nr !== aktuell, mp3 = songs[nr].dataset.mp3;
  if (laeuft && !neu) {
    ton.pause();
    spotify.pause();
    stelle(false);
    return;
  }
  aktuell = nr;
  stelle(true);
  // am Handy den Song in die Mitte des Karussells holen
  const reihe = songs[nr].parentElement;
  reihe.scrollTo({ left: songs[nr].offsetLeft - reihe.offsetLeft - (reihe.clientWidth - songs[nr].clientWidth) / 2, behavior: 'smooth' });

  if (mp3) {
    spotify.schliesse();
    if (!ton.src.endsWith(mp3)) ton.src = mp3;
    ton.play().catch(() => stelle(false));
  } else {
    ton.pause();
    spotify.spiele(songs[nr]);
  }
}
ton.addEventListener('ended', () => stelle(false));
songs.forEach((song, nr) => song.querySelector('.song-play').addEventListener('click', () => druecke(nr)));
$('hero-play').addEventListener('click', () => druecke(aktuell));


/* ---------- Spotify-Kasten ----------
   Sichtbar wird er erst, wenn Spotify sich meldet. Meldet es sich nicht, steht dort stattdessen ein Link. */

const spotify = {
  api: null,         // Spotifys Programm, nach dem Laden
  player: null,      // Fernbedienung für den geöffneten Kasten
  bereit: false,
  toene: false,      // hat der Song schon Ton gegeben?
  wecker: 0,

  spiele(song) {
    this.toene = false;
    clearTimeout(this.wecker);
    if (this.player && this.bereit) {
      if (this.adresse === song.dataset.spotify) this.player.resume();
      else { this.adresse = song.dataset.spotify; this.player.loadUri(this.adresse); this.player.play(); }
      // Kommt kein Ton, geht die Anzeige zurück. Im Kasten lässt sich der Song dann direkt antippen
      this.wecker = setTimeout(() => { if (!this.toene) stelle(false); }, 8000);
      return;
    }
    this.schliesse();
    this.adresse = song.dataset.spotify;
    $('player').className = 'player laedt';
    $('player').hidden = false;
    this.wecker = setTimeout(() => this.stoerung(song), 8000);
    if (this.api) { this.oeffne(); return; }
    window.onSpotifyIframeApiReady = (api) => { this.api = api; if (!$('player').hidden) this.oeffne(); };
    if (this.skript) return;
    this.skript = document.createElement('script');
    this.skript.src = 'https://open.spotify.com/embed/iframe-api/v1';
    this.skript.onerror = () => { this.skript.remove(); this.skript = null; this.stoerung(songs[aktuell]); };
    document.head.append(this.skript);
  },

  oeffne() {
    const platz = document.createElement('div');
    $('player-platz').replaceChildren(platz);
    this.api.createController(platz, { uri: this.adresse, width: '100%', height: 80 }, (p) => {
      this.player = p;
      p.addListener('ready', () => {
        if (this.player !== p || this.bereit) return;
        this.bereit = true;
        $('player').className = 'player';
        document.body.classList.add('player-offen');
        clearTimeout(this.wecker);
        if (!laeuft) return;
        p.play();
        this.wecker = setTimeout(() => { if (!this.toene) stelle(false); }, 8000);
      });
      p.addListener('playback_update', (e) => {
        if (this.player !== p || e.data.isBuffering) return;
        if (!e.data.isPaused) { this.toene = true; if (!laeuft) stelle(true); }
        else if (this.toene && laeuft) stelle(false);   // im Kasten pausiert oder Song zu Ende
      });
    });
  },

  stoerung(song) {
    if ($('player').hidden) return;
    this.leere();
    const link = document.createElement('a');
    link.href = song.querySelector('a').href; link.target = '_blank'; link.rel = 'noopener';
    link.textContent = song.dataset.titel + ' auf Spotify öffnen';
    $('player-meldung').replaceChildren('Der Player lädt gerade nicht. ', link);
    $('player').className = 'player gestoert';
    document.body.classList.add('player-offen');
    stelle(false);
  },

  pause() { clearTimeout(this.wecker); if (this.player && this.bereit) this.player.pause(); else this.schliesse(); },

  leere() {
    clearTimeout(this.wecker);
    const p = this.player;
    this.player = null; this.bereit = false; this.toene = false;
    if (p) p.destroy();
    $('player-platz').replaceChildren();
  },

  schliesse() {
    this.leere();
    $('player').hidden = true;
    document.body.classList.remove('player-offen');
  },
};
$('player-zu').addEventListener('click', () => {
  const warSpotify = !songs[aktuell].dataset.mp3;
  spotify.schliesse();
  if (warSpotify) stelle(false);
});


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
