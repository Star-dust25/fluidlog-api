const { app, BrowserWindow } = require("electron");
const path = require("path");
const http = require("http");
const fs = require("fs");

function createServer(distPath, port) {
  return http
    .createServer((req, res) => {
      let filePath = path.join(
        distPath,
        req.url === "/" ? "index.html" : req.url,
      );
      if (!fs.existsSync(filePath)) {
        filePath = path.join(distPath, "index.html");
      }
      const ext = path.extname(filePath);
      const mimeTypes = {
        ".html": "text/html",
        ".js": "application/javascript",
        ".css": "text/css",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".svg": "image/svg+xml",
        ".json": "application/json",
      };
      res.writeHead(200, { "Content-Type": mimeTypes[ext] || "text/plain" });
      fs.createReadStream(filePath).pipe(res);
    })
    .listen(port);
}

function createWindow() {
  const distPath = path.join(__dirname, "dist");
  const server = createServer(distPath, 62471);

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: path.join(__dirname, "assets/images/icon.png"),
    title: "FluidLog",
  });

  win.loadURL("http://localhost:62471");
  win.setMenuBarVisibility(false);
  win.on("closed", () => server.close());
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
