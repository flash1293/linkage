
const http = require('http');

const routes = ['/', '/users', '/products'];

function generateLoad() {
  const route = routes[Math.floor(Math.random() * routes.length)];
  http.get(`http://nodejsapp:3000${route}`, (res) => {
    let data = '';
    res.on('data', (chunk) => {
      data += chunk;
    });
    res.on('end', () => {
      // console.log(`Response from ${route}: ${data}`);
    });
  }).on('error', (err) => {
    console.error(`Error fetching ${route}: ${err.message}`);
  });
}

setInterval(generateLoad, 1000);
