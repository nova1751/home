import { createReadStream, existsSync, statSync } from "node:fs";
import http from "node:http";
import { extname, join, resolve, sep } from "node:path";

const rootDir = resolve(process.cwd(), ".output/public");
const host = "127.0.0.1";
const port = Number(process.env.PORT || 4331);

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

function resolveFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split("?")[0] || "/");
  const relPath = cleanPath === "/" ? "index.html" : cleanPath.replace(/^\/+/, "");
  const target = resolve(rootDir, relPath);
  if (target !== rootDir && !target.startsWith(`${rootDir}${sep}`)) {
    return null;
  }
  if (existsSync(target)) {
    const stat = statSync(target);
    if (stat.isFile()) return target;
    if (stat.isDirectory()) {
      const indexFile = join(target, "index.html");
      if (existsSync(indexFile) && statSync(indexFile).isFile()) return indexFile;
    }
  }
  return null;
}

const server = http.createServer((req, res) => {
  let filePath;
  try {
    filePath = resolveFile(req.url || "/");
  } catch {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }

  if (filePath) {
    res.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath).toLowerCase()] || "application/octet-stream",
    });
    createReadStream(filePath).pipe(res);
    return;
  }

  const notFoundPage = join(rootDir, "404.html");
  if (existsSync(notFoundPage) && statSync(notFoundPage).isFile()) {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    createReadStream(notFoundPage).pipe(res);
    return;
  }
  res.writeHead(404);
  res.end("Not found");
});

server.listen(port, host, () => {
  console.log(`Serving .output/public at http://${host}:${port}`);
});
