FROM node:24-alpine

WORKDIR /app

COPY package.json server.js ./
COPY src ./src
COPY public ./public

RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=3095
ENV DB_PATH=/app/data/farhan_maximo_v3.db

EXPOSE 3095

CMD ["node", "server.js"]
