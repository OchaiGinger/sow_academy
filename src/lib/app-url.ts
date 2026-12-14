export function getAppUrl() {
  const explicitUrl =
    process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL;

  if (explicitUrl) return explicitUrl.replace(/\/$/, "");

  const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (productionUrl) {
    return `https://${productionUrl.replace(/^https?:\/\//, "")}`;
  }

  const deploymentUrl = process.env.VERCEL_URL;
  if (deploymentUrl) {
    return `https://${deploymentUrl.replace(/^https?:\/\//, "")}`;
  }

  return "http://localhost:3000";
}
