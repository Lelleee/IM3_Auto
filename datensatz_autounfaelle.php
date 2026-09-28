<?php

header('Content-Type: application/json; charset=utf-8');


// JSON-Datei laden
$response = file_get_contents(
    __DIR__ . "/px-x-1106010100_102_20260928-141843.json"
);

$data = json_decode($response, true);


// Rückgabe-Array
$returnArray = [];

$returnArray["title"] = $data["dataset"]["label"];


// Dimensionen
$dimension = $data["dataset"]["dimension"];


// array_values() macht aus den speziellen Keys
// wieder normale 0,1,2,3... Indizes

$unfallschwereLabels = array_values(
    $dimension["Unfallschwere"]["category"]["label"]
);

$unfalltypLabels = array_values(
    $dimension["Unfalltyp"]["category"]["label"]
);

$monatLabels = array_values(
    $dimension["Unfallmonat"]["category"]["label"]
);

$wochentagLabels = array_values(
    $dimension["Wochentag"]["category"]["label"]
);

$strassenartLabels = array_values(
    $dimension["Strassenart"]["category"]["label"]
);

$jahrLabels = array_values(
    $dimension["Jahr"]["category"]["label"]
);


// Werte
$values = $data["dataset"]["value"];


// Hier speichern wir die Datensätze
$accidents = [];


// Dimension-Grössen
$anzahlUnfallschwere = 3;
$anzahlUnfalltypen = 8;
$anzahlMonate = 12;
$anzahlWochentage = 7;
$anzahlStrassenarten = 5;
$anzahlJahre = 34;


// Index im value-Array
$index = 0;


for ($schwere = 0; $schwere < $anzahlUnfallschwere; $schwere++) {

    for ($typ = 0; $typ < $anzahlUnfalltypen; $typ++) {

        for ($monat = 0; $monat < $anzahlMonate; $monat++) {

            for ($wochentag = 0; $wochentag < $anzahlWochentage; $wochentag++) {

                for ($strasse = 0; $strasse < $anzahlStrassenarten; $strasse++) {

                    for ($jahr = 0; $jahr < $anzahlJahre; $jahr++) {

                        $anzahl = $values[$index];


                        // Nur Fussgängerunfälle übernehmen
                        if (
                            $unfalltypLabels[$typ] == "Fussgängerunfall"
                            && $anzahl > 0
                        ) {

                            $datensatz = [];

                            $datensatz["year"] =
                                $jahrLabels[$jahr];

                            $datensatz["month"] =
                                $monatLabels[$monat];

                            $datensatz["weekday"] =
                                $wochentagLabels[$wochentag];

                            $datensatz["roadType"] =
                                $strassenartLabels[$strasse];

                            $datensatz["accidentType"] =
                                $unfalltypLabels[$typ];

                            $datensatz["severity"] =
                                $unfallschwereLabels[$schwere];

                            $datensatz["count"] =
                                $anzahl;


                            $accidents[] = $datensatz;
                        }


                        $index++;
                    }
                }
            }
        }
    }
}


$returnArray["accidents"] = $accidents;


// JSON ausgeben
echo json_encode(
    $returnArray,
    JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE
);