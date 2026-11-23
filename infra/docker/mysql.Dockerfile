FROM mysql:8.0
# Official entrypoint applies these lexically only for a fresh data volume.
COPY database/migrations/*.sql /docker-entrypoint-initdb.d/
COPY infra/docker/999_application_grants.sql /docker-entrypoint-initdb.d/
