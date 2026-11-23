FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --workspace @sucms/web --include-workspace-root
COPY apps/web apps/web
ARG PUBLIC_ORIGIN=http://localhost:8080
# Client requests already include /api/v1; the base URL is the origin only.
ENV VITE_API_BASE_URL=${PUBLIC_ORIGIN}
RUN npm run build --workspace @sucms/web

FROM nginx:stable-alpine AS runtime
COPY infra/docker/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
