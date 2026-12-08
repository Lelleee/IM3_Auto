<?php
/**
 * EXTRACT: BFS-Datensatz px-x-1106010100_102 (JSON-stat) laden und prüfen.
 *
 * Gibt das dekodierte JSON zurück:  $data = require __DIR__ . '/extract.php';
 * Wirft eine Exception, wenn die Datei fehlt oder anders aufgebaut ist als erwartet.
 * So entstehen nie still falsche Zahlen, wenn das BFS die Datei ändert.
 */

const BFS_DATEI = __DIR__ . '/px-x-1106010100_102_20260928-141843.json';

// Reihenfolge der Dimensionen, auf die transform.php mit seinen Schleifen baut
const ERWARTETE_DIMENSIONEN = ['Unfallschwere', 'Unfalltyp', 'Unfallmonat', 'Wochentag', 'Strassenart', 'Jahr'];

$json = @file_get_contents(BFS_DATEI);
if ($json === false) {
    throw new RuntimeException('BFS-Datei nicht gefunden: ' . basename(BFS_DATEI));
}

$data = json_decode($json, true);
if (!is_array($data) || !isset($data['dataset']['dimension'], $data['dataset']['value'])) {
    throw new RuntimeException('BFS-Datei ist kein gültiges JSON-stat: ' . json_last_error_msg());
}

$dimension = $data['dataset']['dimension'];
$ids   = $dimension['id']   ?? [];
$sizes = $dimension['size'] ?? [];

// 1. Reihenfolge der Dimensionen
if ($ids !== ERWARTETE_DIMENSIONEN) {
    throw new RuntimeException(
        'Unerwartete Reihenfolge der Dimensionen: ' . implode(', ', $ids)
        . ' (erwartet: ' . implode(', ', ERWARTETE_DIMENSIONEN) . ')'
    );
}

// 2. Grösse jeder Dimension = Anzahl ihrer Kategorien
foreach ($ids as $i => $id) {
    $anzahlLabels = count($dimension[$id]['category']['label'] ?? []);
    if (($sizes[$i] ?? null) !== $anzahlLabels) {
        throw new RuntimeException("Dimension $id: size {$sizes[$i]}, aber $anzahlLabels Kategorien.");
    }
}

// 3. Anzahl Werte = Produkt aller Grössen
$erwartet = array_product($sizes);
$anzahlWerte = count($data['dataset']['value']);
if ($anzahlWerte !== $erwartet) {
    throw new RuntimeException("Es sind $anzahlWerte Werte, erwartet wären $erwartet.");
}

return $data;
