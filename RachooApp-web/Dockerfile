# 1) build do front
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Por padrão o front chama a API no mesmo domínio, em /api (proxy do Nginx)
ARG API_URL=/api
ENV API_URL=$API_URL
RUN npm run build

# 2) arquivos estáticos servidos pelo Nginx
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
