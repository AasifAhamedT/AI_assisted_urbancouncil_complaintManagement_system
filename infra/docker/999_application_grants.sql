-- Applies only to the isolated Docker database on first initialization.
-- The official image creates this account using MYSQL_PASSWORD from the private environment.
-- Normalize the image's auto-created grant (which escapes underscores) without
-- guessing its stored spelling. This changes permissions only, not records.
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'sucms_app'@'%';
-- Escape underscores so grants match these exact database names, not patterns.
GRANT SELECT, INSERT, UPDATE, DELETE ON `auth\_db`.* TO 'sucms_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `complaint\_db`.* TO 'sucms_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `department\_db`.* TO 'sucms_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `notification\_db`.* TO 'sucms_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `gis\_db`.* TO 'sucms_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `reporting\_db`.* TO 'sucms_app'@'%';
