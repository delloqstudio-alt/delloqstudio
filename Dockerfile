FROM nginx:alpine

# Copy only the production website files into Nginx's web root
COPY index.html /usr/share/nginx/html/index.html
COPY styles.css /usr/share/nginx/html/styles.css
COPY showcase.js /usr/share/nginx/html/showcase.js
COPY assets/process-studio.jpg /usr/share/nginx/html/assets/process-studio.jpg
COPY assets/landscape-panorama.jpg /usr/share/nginx/html/assets/landscape-panorama.jpg

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
