import { clientIp, getQuotaSnapshot, leftHeaderValue, type AisleEnv, type InMemoryQuotaStore, defaultMemoryQuota } from "../lib/quota";

export async function handleQuota(
  request: Request,
  env: AisleEnv,
  memoryStore: InMemoryQuotaStore = defaultMemoryQuota,
): Promise<Response> {
  if (request.method !== "GET") {
    return Response.json({ error: "GET only" }, { status: 405 });
  }
  const ip = clientIp(request.headers);
  const snap = await getQuotaSnapshot(ip, env, memoryStore);
  return Response.json(snap, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      "x-aisle-left": leftHeaderValue(snap),
    },
  });
}

export const onRequestGet = async (context: { request: Request; env: AisleEnv }) => {
  return handleQuota(context.request, context.env);
};
