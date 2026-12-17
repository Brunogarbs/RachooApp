FROM node:22-slim

# OpenSSL é necessário para o Prisma
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY prisma ./prisma
RUN npx prisma generate

COPY src ./src

ENV NODE_ENV=production
ENV PORT=3333
EXPOSE 3333

USER node

# Aplica migrations pendentes antes de subir a API
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node src/server.js"]
