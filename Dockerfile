FROM nginx:alpine

# Copy only the production website files into Nginx's web root
COPY index.html /usr/share/nginx/html/index.html
COPY styles.css /usr/share/nginx/html/styles.css
COPY showcase.js /usr/share/nginx/html/showcase.js
COPY landscape-panorama.jpg /usr/share/nginx/html/landscape-panorama.jpg
COPY assets/ /usr/share/nginx/html/assets/

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
