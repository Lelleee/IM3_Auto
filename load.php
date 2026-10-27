<?php

require_once __DIR__ . '/config.php';

$data = include __DIR__ . '/transform.php';

global $pdo;

try {
    $pdo = new PDO($dsn, $username, $password, $options);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {

    echo $e->getMessage();

}

$sql = "INSERT INTO crashes (`year`, season, road_type, accident_type, severity, accidents) VALUES (:YEAR, :SEASON, :ROADTYPE, :ACCIDENTTYPE, :SEVERITY, :ACCIDENTS) ON DUPLICATE KEY UPDATE accidents = VALUES(accidents);";
$statement = $pdo->prepare($sql);

foreach ($result as $row) {
    $statement->execute([
        ':YEAR' => $row['year'],
        ':SEASON' => $row['season'],
        ':ROADTYPE' => $row['roadType'],
        ':ACCIDENTTYPE' => $row['accidentType'],
        ':SEVERITY' => $row['severity'],
        ':ACCIDENTS' => $row['accidents']
    ]);
}