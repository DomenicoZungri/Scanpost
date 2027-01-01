# Scanpost

Web app in italiano per trasformare codici alfanumerici stampati in Code 128 generico. Nessuna affiliazione o certificazione Poste Italiane. Verificare sempre le cifre, i requisiti del servizio e la lettura da display sul palmare prima dell’uso. Non sostituisce un’etichetta postale ufficiale.

## Avvio

Con Node.js 22 o 24 eseguire `npm ci`, `npm test` e `npm run build`. Servire dist tramite HTTPS o per sviluppo locale con `python3 -m http.server 8080 --directory dist`. Il server deve servire eng.traineddata.gz come file gzip senza decompressione automatica. Dopo l’installazione del service worker le risorse sono disponibili anche offline finché il browser mantiene la cache.

## Utilizzo e privacy

Centrare la colonna dei codici (uno per riga) e premere Acquisisci. In alternativa caricare una foto già ritagliata o digitare il numero. Il riconoscimento è locale e fallibile. Spazi e trattini vengono ignorati, gli zeri iniziali restano. La lettura automatica cerca almeno sei cifre per identificativo. Verificare anche il conteggio e le lettere. Inserire manualmente i codici mancanti, uno per riga. Toccare un codice per ingrandirlo e usare le frecce per passare al successivo. Correggere il testo prima di mostrare il codice. Nuova scansione cancella il risultato e riavvia la fotocamera.

Nessun database o storico. Il fotogramma viene elaborato in memoria, il canvas azzerato e il worker OCR terminato. La cache contiene solo risorse statiche. Le foto scelte dalla galleria restano nella posizione originale. L'app non controlla il comportamento del sistema operativo o le sue copie temporanee. Usare solo su dispositivi autorizzati.

OCR con Tesseract.js e dati inglesi Tesseract, generazione con JsBarcode, test di decodifica con ZXing. Icone Lucide e carattere Inter.
