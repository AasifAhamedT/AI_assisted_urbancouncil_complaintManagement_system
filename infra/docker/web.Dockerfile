FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --workspace @sucms/web --include-workspace-root
COPY apps/web apps/web
# The browser calls /api on the same origin through nginx.
RUN npm run build --workspace @sucms/web

FROM nginx:stable-alpine AS runtime
RUN apk upgrade --no-cache
COPY infra/docker/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
