<?php
/**
 * UNLOAD: Tabelle crashes als JSON für script.js ausgeben.
 *
 *     etl/unload.php?crashes=true
 */

require_once __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');

if (($_GET['crashes'] ?? '') !== 'true') {
    http_response_code(400);
    exit(json_encode(['error' => 'Parameter crashes=true fehlt.']));
}

try {
    $pdo = new PDO($dsn, $username, $password, $options);
    $statement = $pdo->query(
        'SELECT `year`, season, road_type, accident_type, severity, accidents FROM crashes'
    );
    $data = $statement->fetchAll();
} catch (PDOException $e) {
    error_log('unload.php: ' . $e->getMessage());   // Details nur ins Server-Log
    http_response_code(500);
    exit(json_encode(['error' => 'Daten konnten nicht geladen werden.']));
}

echo json_encode($data, JSON_UNESCAPED_UNICODE);
