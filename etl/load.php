<?php
/**
 * LOAD: Transformierte Zeilen in die Tabelle crashes schreiben.
 *
 * Aufruf:
 *   Kommandozeile / Cronjob:  php etl/load.php
 *   Browser:                  etl/load.php?token=...   (Token aus config.php)
 */

require_once __DIR__ . '/config.php';

$istCli = PHP_SAPI === 'cli';

// --- Zugriffsschutz ---------------------------------------------------------
if (!$istCli) {
    header('Content-Type: text/plain; charset=utf-8');
    $token = $_GET['token'] ?? '';
    if (empty($etlToken) || !is_string($token) || !hash_equals($etlToken, $token)) {
        http_response_code(403);
        exit('Zugriff verweigert.');
    }
}

// --- Extract + Transform ----------------------------------------------------
try {
    $rows = require __DIR__ . '/transform.php';
} catch (Throwable $e) {
    error_log('load.php (transform): ' . $e->getMessage());
    http_response_code(500);
    exit($istCli ? 'Fehler beim Transformieren: ' . $e->getMessage() . PHP_EOL : 'Daten konnten nicht verarbeitet werden.');
}

// --- Load -------------------------------------------------------------------
$sql = 'INSERT INTO crashes (`year`, season, road_type, accident_type, severity, accidents)
        VALUES (:year, :season, :road_type, :accident_type, :severity, :accidents)
        ON DUPLICATE KEY UPDATE accidents = VALUES(accidents)';

try {
    $pdo = new PDO($dsn, $username, $password, $options);
    $statement = $pdo->prepare($sql);

    // Alles oder nichts: bricht es mittendrin ab, bleibt die alte Tabelle stehen
    $pdo->beginTransaction();
    foreach ($rows as $row) {
        $statement->execute([
            ':year'          => $row['year'],
            ':season'        => $row['season'],
            ':road_type'     => $row['roadType'],
            ':accident_type' => $row['accidentType'],
            ':severity'      => $row['severity'],
            ':accidents'     => $row['accidents'],
        ]);
    }
    $pdo->commit();
} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('load.php (db): ' . $e->getMessage());
    http_response_code(500);
    exit($istCli ? 'Datenbankfehler: ' . $e->getMessage() . PHP_EOL : 'Datenbankfehler beim Laden.');
}

echo count($rows) . ' Zeilen geladen.' . PHP_EOL;
