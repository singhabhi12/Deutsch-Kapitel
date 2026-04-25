const apiBase =
  import.meta.env.VITE_API_BASE ||
  (window.location.port === "5173" ? "http://localhost:4000/api" : "/api");

export async function apiGet(path) {
  return request(path);
}

export async function apiPut(path, body) {
  return request(path, { method: "PUT", body });
}

export async function apiPost(path, body) {
  return request(path, { method: "POST", body });
}

async function request(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json"
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error?.message || "Request failed");
  }

  return payload;
}
