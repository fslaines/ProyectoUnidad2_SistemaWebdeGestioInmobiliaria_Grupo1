FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npx tsc

FROM node:20-alpine
ENV NODE_ENV=production
ENV NODE_OPTIONS=--max-old-space-size=128
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
RUN mkdir -p /app/data/pdfs && chown -R node:node /app/data
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
