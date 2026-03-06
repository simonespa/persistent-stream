import express from 'express';
import { WebSocketServer } from 'ws';

const app = express();

// Start our WS server at 3001
const wsPort = 3001;
const wss = new WebSocketServer({ port: wsPort });

wss.on("connection", ws => {
  console.log('A new client connected!');

  ws.on("message", data => {
    console.log(`Message from client: ${data}`);

    // Modify the input and return the same.
    const  parsed  =  JSON.parse(data);
    ws.send(
      JSON.stringify({
        ...parsed.data,
        // Additional field set from the server using the from field.
        // We'll see how this is set in the next section.
        messageFromServer: `Hello tab id: ${parsed.data.from}`
      })
    );
  });

  ws.on("close", () => {
    console.log("Sad to see you go :(");
  });

  ws.on('error', console.error);
});

app.get('/', (req, res) => {
  res.sendFile('index.html', { root: 'src' });
});

app.get('/worker.js', (req, res) => {
  res.sendFile('worker.js', { root: 'src' });
});

app.get('/main.js', (req, res) => {
  res.sendFile('main.js', { root: 'src' });
});

// Start the server on port 3000
const serverPort = 3000;
const server = app.listen(serverPort, () => {
  console.log(`The server is running on http://localhost:${serverPort}`);
})
