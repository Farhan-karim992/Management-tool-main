FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY server.js ./
COPY src ./src
COPY public ./public

RUN mkdir -p /app/data/uploads

ENV NODE_ENV=production
ENV PORT=3095
ENV DB_PATH=/app/data/farhan_eam_v3.db

EXPOSE 3095

CMD ["node", "server.js"]
