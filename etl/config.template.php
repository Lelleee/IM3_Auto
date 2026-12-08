<?php
/**
 * Vorlage für die Zugangsdaten (ohne echte Werte).
 *
 *     cp etl/config.template.php etl/config.php
 *
 * config.php steht in .gitignore und kommt nie auf GitHub.
 * Auf den Server wird sie per FTP geladen.
 */

// --- Datenbank (Werte aus dem Hostpoint Control Panel) ----------------------
$host     = 'KONTO.mysql.db.internal';
$dbname   = 'KONTO_DATENBANK';
$username = 'KONTO_BENUTZER';
$password = 'PASSWORT';

$dsn = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

// --- Schutz für load.php ----------------------------------------------------
// load.php läuft im Browser nur mit ?token=... (lange Zufallszeichenfolge).
// Erzeugen zum Beispiel mit:  php -r "echo bin2hex(random_bytes(24));"
// Leer lassen = load.php läuft nur über die Kommandozeile oder einen Cronjob.
$etlToken = '';
