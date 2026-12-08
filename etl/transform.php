<?php
/**
 * TRANSFORM: Die BFS-Würfel werden zu Zeilen für die Tabelle crashes zusammengefasst.
 *
 *     $rows = require __DIR__ . '/transform.php';
 *
 * Eine Zeile pro Jahr, Saison, Strassenart, Unfalltyp und Unfallschwere.
 * Monate werden zu Saisons zusammengefasst (Sommer = April bis September,
 * Winter = Oktober bis März), Wochentage werden aufsummiert.
 * Aus über 340'000 Zellen werden so wenige Tausend Zeilen.
 */

$data = require __DIR__ . '/extract.php';

$sommerMonate = [4, 5, 6, 7, 8, 9];

$dimension = $data['dataset']['dimension'];
$values    = $data['dataset']['value'];

// Labels als normale Listen 0, 1, 2 ...
$labels = fn(string $dim) => array_values($dimension[$dim]['category']['label']);

$schwereLabels = $labels('Unfallschwere');
$typLabels     = $labels('Unfalltyp');
$strasseLabels = $labels('Strassenart');
$jahrLabels    = $labels('Jahr');
$anzahlWochentage = count($dimension['Wochentag']['category']['label']);

// Monatsnummern (1–12) in der Reihenfolge der Dimension → Saison
$saisonProMonat = array_map(
    fn($m) => in_array((int)$m, $sommerMonate, true) ? 'Sommer' : 'Winter',
    array_keys($dimension['Unfallmonat']['category']['index'])
);

$rows = [];
$index = 0;

// Gleiche Reihenfolge wie die Dimensionen im JSON (extract.php prüft sie).
// Die Grössen kommen aus der Datei selbst, nicht aus festen Zahlen.
foreach ($schwereLabels as $severity) {
    foreach ($typLabels as $accidentType) {
        foreach ($saisonProMonat as $season) {
            for ($wochentag = 0; $wochentag < $anzahlWochentage; $wochentag++) {
                foreach ($strasseLabels as $roadType) {
                    foreach ($jahrLabels as $year) {

                        $anzahl = (int)($values[$index++] ?? 0);
                        if ($anzahl <= 0) {
                            continue;
                        }

                        $key = "$year|$season|$roadType|$accidentType|$severity";
                        $rows[$key] ??= [
                            'year'         => (int)$year,
                            'season'       => $season,
                            'roadType'     => $roadType,
                            'accidentType' => $accidentType,
                            'severity'     => $severity,
                            'accidents'    => 0,
                        ];
                        $rows[$key]['accidents'] += $anzahl;
                    }
                }
            }
        }
    }
}

return array_values($rows);
