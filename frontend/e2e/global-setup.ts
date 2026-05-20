export default async function globalSetup() {
  const healthUrl = "http://127.0.0.1:8000/api/health";
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(healthUrl);
      if (response.ok) {
        return;
      }
    } catch {
      // API still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Backend API did not become ready on port 8000");
}
