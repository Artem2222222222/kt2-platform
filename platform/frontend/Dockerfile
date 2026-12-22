# Сборка SPA для стенда (И2).
#
# Многоэтапный образ: тяжёлые зависимости остаются в builder, в результат
# попадает только собранная статика.
#
# Тонкость с томом: сервис `frontend` в docker-compose.prod.yml монтирует
# общий том `frontend_data` в /app/dist, а nginx монтирует его же в /app/frontend
# и раздаёт оттуда. Точка монтирования перекрывает содержимое образа, поэтому
# сборка лежит в /opt/dist — сервис копирует её в том при запуске.

FROM node:24-slim AS base
WORKDIR /app
ENV CI=true
COPY package.json package-lock.json ./

FROM base AS deps
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run build

FROM node:24-slim AS prod
WORKDIR /app
COPY --from=build /app/dist /opt/dist
CMD ["sh", "-c", "cp -r /opt/dist/. /app/dist/"]
