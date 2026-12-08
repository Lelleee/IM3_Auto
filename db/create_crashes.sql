-- Tabelle für die zusammengefassten BFS-Unfalldaten (px-x-1106010100_102)
-- Eine Zeile pro Jahr, Saison, Strassenart, Unfalltyp und Unfallschwere.
--
-- Der UNIQUE KEY ist nötig, damit ON DUPLICATE KEY UPDATE in etl/load.php
-- bestehende Zeilen aktualisiert, statt sie doppelt einzufügen.

CREATE TABLE IF NOT EXISTS crashes (
    id            INT UNSIGNED      NOT NULL AUTO_INCREMENT,
    `year`        SMALLINT UNSIGNED NOT NULL,           -- 1992 … 2025
    season        VARCHAR(6)        NOT NULL,           -- 'Sommer' (Apr–Sep) oder 'Winter' (Okt–Mär)
    road_type     VARCHAR(40)       NOT NULL,           -- z. B. 'Autobahn', 'Nebenstrasse'
    accident_type VARCHAR(60)       NOT NULL,           -- z. B. 'Auffahrunfall'
    severity      VARCHAR(40)       NOT NULL,           -- z. B. 'Unfall mit Leichtverletzten'
    accidents     INT UNSIGNED      NOT NULL DEFAULT 0, -- Anzahl Unfälle mit Personenschaden
    PRIMARY KEY (id),
    UNIQUE KEY uq_crashes_kombination (`year`, season, road_type, accident_type, severity)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;


-- Falls die Tabelle schon existiert und der Schlüssel fehlt:
--   1. Prüfen:   SHOW INDEX FROM crashes;
--   2. Doppelte Zeilen suchen (müssen vorher weg, sonst schlägt Schritt 3 fehl):
--        SELECT `year`, season, road_type, accident_type, severity, COUNT(*) AS n
--        FROM crashes GROUP BY 1, 2, 3, 4, 5 HAVING n > 1;
--      Am einfachsten:  TRUNCATE TABLE crashes;  und danach load.php neu laufen lassen.
--   3. Schlüssel ergänzen:
--        ALTER TABLE crashes
--          ADD UNIQUE KEY uq_crashes_kombination (`year`, season, road_type, accident_type, severity);
