<?php

// Ausgabe von datensatz_autounfaelle.php zwischenspeichern
ob_start();

// datensatz_autounfaelle.php ausführen
include __DIR__ . "/datensatz_autounfaelle.php";

// JSON-Ausgabe holen
$json = ob_get_clean();

// JSON in PHP-Array umwandeln
$data = json_decode($json, true);

// Array für transformierte Daten
$result = [];

// Die extrahierten Unfälle holen
$accidents = $data["accidents"];


// Durch alle Unfälle gehen
foreach ($accidents as $accident) {

    $year = $accident["year"];
    $season = $accident["season"];
    $roadType = $accident["roadType"];
    $accidentType = $accident["accidentType"];
    $severity = $accident["severity"];
    $count = $accident["count"];


    // Eindeutiger Schlüssel für diese Kombination
    $key =
        $year . "-" .
        $season . "-" .
        $roadType . "-" .
        $accidentType . "-" .
        $severity;


    // Falls diese Kombination noch nicht existiert,
    // neuen Datensatz anlegen
    if (!isset($result[$key])) {

        $result[$key] = [
            "year" => $year,
            "season" => $season,
            "roadType" => $roadType,
            "accidentType" => $accidentType,
            "severity" => $severity,
            "accidents" => 0
        ];
    }


    // Anzahl Unfälle addieren
    $result[$key]["accidents"] += $count;
}


// Normales Array daraus machen
$result = array_values($result);


// JSON ausgeben
header("Content-Type: application/json; charset=utf-8");

echo json_encode(
    $result,
    JSON_UNESCAPED_UNICODE
);
