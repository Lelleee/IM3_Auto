<?php

require_once __DIR__ . '/config.php';

global $pdo;

try {
    $pdo = new PDO($dsn, $username, $password, $options);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {

    echo $e->getMessage();

}

// Unload Autounfaelle

if (isset($_GET['crashes']) && $_GET['crashes'] === "true") {

    $sql = 'SELECT `year`, season, road_type, accident_type, severity, accidents FROM `crashes` WHERE 1 = 1';

}


if (isset($sql)) {
    $statement = $pdo->prepare($sql);
    $statement->execute();

    $data = $statement->fetchAll();

    echo json_encode($data);
}