import { spawn } from "node:child_process";

const processes = [
  {
    name: "api",
    command: "node",
    args: ["server/index.js"],
    env: { PORT: "4000" }
  },
  {
    name: "web",
    command: "npx",
    args: ["vite", "--config", "client/vite.config.js", "--host", "127.0.0.1", "--port", "5173"]
  }
];

const children = processes.map(({ name, command, args, env }) => {
  const child = spawn(command, args, {
    stdio: "pipe",
    env: { ...process.env, ...env }
  });

  child.stdout.on("data", (data) => {
    process.stdout.write(`[${name}] ${data}`);
  });

  child.stderr.on("data", (data) => {
    process.stderr.write(`[${name}] ${data}`);
  });

  child.on("exit", (code) => {
    if (code !== 0 && !shuttingDown) {
      console.error(`[${name}] exited with code ${code}`);
      shutdown();
    }
  });

  return child;
});

let shuttingDown = false;

function shutdown() {
  shuttingDown = true;
  for (const child of children) {
    child.kill("SIGTERM");
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
