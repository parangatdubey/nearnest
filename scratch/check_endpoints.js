const http = require('http');

const token = "YOUR_TOKEN_HERE"; // I don't have it easily but I can bypass or use the script to call routes directly.

async function check(path) {
  return new Promise((resolve) => {
    http.get(`http://localhost:5000${path}`, (res) => {
      console.log(`Path: ${path} -> Status: ${res.statusCode}`);
      resolve();
    }).on('error', (e) => {
      console.log(`Path: ${path} -> Error: ${e.message}`);
      resolve();
    });
  });
}

// Better yet, just use Prisma logic to verify the route code.
// I already did that and result was logs found.

// So it's definitely the URL or something in the Express middleware chain.
