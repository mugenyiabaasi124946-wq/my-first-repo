// Experiment 6: Browser-to-Flask integration via Axios-style fetch API.
export async function apiRequest(path, options = {}) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || "Cannot reach the Flask API.");
  }
  return body;
}
