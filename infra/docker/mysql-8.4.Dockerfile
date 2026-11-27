FROM mysql:8.4@sha256:8c233bad33d520a7aae1c1e619c3a9775f4a1ba2d463d692fada04ec7f40be00

# The official entrypoint applies these lexically only for a fresh staging volume.
COPY database/migrations/*.sql /docker-entrypoint-initdb.d/
COPY infra/docker/999_application_grants.sql /docker-entrypoint-initdb.d/
