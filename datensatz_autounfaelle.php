<?php

header('Content-Type: application/json; charset=utf-8');


// Welcher Unfalltyp soll übernommen werden?
// null = alle Unfalltypen (nötig, damit pro Strassenart der häufigste Typ ermittelt werden kann)
// z. B. "Fussgängerunfall" = nur diesen Typ
$nurUnfalltyp = null;


// Saison: Die Monate werden zu zwei Saisons zusammengefasst
// Sommer = April bis September, Winter = Oktober bis März
$sommerMonate = [4, 5, 6, 7, 8, 9];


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

// Monatsnummern (1 = Januar ... 12 = Dezember) in der Reihenfolge der Dimension
$monatNummern = array_map(
    "intval",
    array_keys($dimension["Unfallmonat"]["category"]["index"])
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


// Die Schleifen gehen in derselben Reihenfolge durch wie die Dimensionen im JSON.
// Die zwölf Monate werden zu zwei Saisons zusammengefasst (Winter / Sommer),
// der Wochentag wird nur durchlaufen, damit $index stimmt, und aufsummiert.
// Sonst wären es über 100'000 Zeilen statt wenige Tausend.

for ($schwere = 0; $schwere < $anzahlUnfallschwere; $schwere++) {

    for ($typ = 0; $typ < $anzahlUnfalltypen; $typ++) {

        for ($monat = 0; $monat < $anzahlMonate; $monat++) {

            // Zu welcher Saison gehört dieser Monat?
            // April bis September = Sommer, Oktober bis März = Winter
            $saison = in_array($monatNummern[$monat], $sommerMonate) ? "Sommer" : "Winter";

            for ($wochentag = 0; $wochentag < $anzahlWochentage; $wochentag++) {

                for ($strasse = 0; $strasse < $anzahlStrassenarten; $strasse++) {

                    for ($jahr = 0; $jahr < $anzahlJahre; $jahr++) {

                        $anzahl = $values[$index] ?? 0;


                        // Nur Zellen mit Unfällen, und nur den gewünschten Unfalltyp
                        if (
                            $anzahl > 0
                            && ($nurUnfalltyp === null || $unfalltypLabels[$typ] == $nurUnfalltyp)
                        ) {

                            // Eine Zeile pro Jahr, Saison, Strassenart, Unfalltyp und Unfallschwere
                            $key = $jahr . "-" . $saison . "-" . $strasse . "-" . $typ . "-" . $schwere;

                            if (!isset($accidents[$key])) {

                                $accidents[$key] = [
                                    "year" => $jahrLabels[$jahr],
                                    "season" => $saison,
                                    "roadType" => $strassenartLabels[$strasse],
                                    "accidentType" => $unfalltypLabels[$typ],
                                    "severity" => $unfallschwereLabels[$schwere],
                                    "count" => 0
                                ];
                            }

                            $accidents[$key]["count"] += $anzahl;
                        }


                        $index++;
                    }
                }
            }
        }
    }
}


$returnArray["accidents"] = array_values($accidents);


// JSON ausgeben
echo json_encode(
    $returnArray,
    JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE
);
