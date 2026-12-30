FROM node:20-alpine

WORKDIR /app

COPY server.js ./
COPY index.html ./
COPY styles.css ./
COPY showcase.js ./
COPY landscape-panorama.jpg ./
COPY assets/ ./assets/

ENV PORT=80
EXPOSE 80

CMD ["node", "server.js"]
