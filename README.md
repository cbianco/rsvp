# RSVP

Progetto personale sulla lettura di una parola alla volta, con un punto di fissazione stabile e una lettera evidenziata facoltativa.

**Domanda di partenza**  
A quale ritmo riesco a leggere un testo, comprenderne i dettagli e ricordarne le idee principali il giorno dopo?

## Stato del progetto

RSVP Reader 0.3 runs as an unpacked Chrome extension on Il Post articles. It uses native JavaScript and browser APIs. No package install or build step is required.

1. Open `chrome://extensions` in desktop Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select the [extension directory](extension/).
3. Open an [article on Il Post](https://www.ilpost.it/2026/12/26/banane-sport-ciclismo-tennis-corsa/).
4. Click **RSVP Reader** in the extensions menu, then press **Space**.

If you already loaded the same directory, click **Reload** on the extension card and refresh the article tab.

The interface starts in Italian. Open the settings icon and choose **English** in the language menu to switch. Chrome remembers your choice in this profile.

Press **F** for [Focus mode](docs/reader.md#read-in-focus-mode). During playback, only the word appears. Turn on **Guides** to add two small marks above and below the fixation point.

After reading, you can [check comprehension and recall](docs/reader.md#check-comprehension-and-recall) or copy the session results. See [verification](docs/verification.md) for the test pyramid.

## Materiali

- [Dossier scientifico](docs/ricerca/Lettura_RSVP.pdf) · 12 pagine, con bibliografia commentata e collegamenti agli studi.
- [Bibliografia](docs/ricerca/Bibliografia_RSVP.ris) · 42 riferimenti importabili in Zotero, Mendeley o EndNote.
- [Prima prova proposta](docs/prima-prova.md) · confronto fra testo su pagina e lettura RSVP.

## Ipotesi per un prototipo

- Mostrare il testo su pagina oppure una parola per volta.
- Consentire pausa, ripresa e ritorno alla frase precedente.
- Separare il colore della lettera dalla posizione della parola.
- Registrare il tempo trascorso e calcolare il ritmo effettivo, incluse le pause.
- Confrontare velocità, comprensione immediata e ricordo differito.

Le velocità 250, 300, 375, 500 e 750 parole al minuto provengono dal post di partenza. Sono impostazioni da esplorare, senza valore di soglie individuali.
