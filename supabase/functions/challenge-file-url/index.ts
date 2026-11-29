import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

function getObjectPath(fileUrl: string, projectUrl: string): string | null {
  const publicPathMarker = "/storage/v1/object/public/challenge-files/";

  try {
    const url = new URL(fileUrl);
    const projectOrigin = new URL(projectUrl).origin;
    if (url.origin !== projectOrigin || !url.pathname.includes(publicPathMarker)) {
      return null;
    }

    const encodedPath = url.pathname.slice(url.pathname.indexOf(publicPathMarker) + publicPathMarker.length);
    const objectPath = decodeURIComponent(encodedPath);
    if (!objectPath || objectPath.split("/").some((part) => part === "." || part === "..")) {
      return null;
    }
    return objectPath;
  } catch {
    const objectPath = fileUrl.trim();
    if (
      !objectPath ||
      objectPath.startsWith("/") ||
      objectPath.includes("://") ||
      objectPath.split("/").some((part) => part === "." || part === "..")
    ) {
      return null;
    }
    return objectPath;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const projectUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const token = authHeader.slice("Bearer ".length).trim();
  if (!projectUrl || !anonKey || !token) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const userClient = createClient(projectUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
  if (claimsError || typeof claimsData?.claims?.sub !== "string") {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid request" }, 400);
  }

  const challengeId = typeof body === "object" && body !== null && "challengeId" in body
    ? body.challengeId
    : null;
  if (!isUuid(challengeId)) {
    return jsonResponse({ error: "Invalid challenge" }, 400);
  }

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!serviceKey) {
    return jsonResponse({ error: "Unable to prepare the task file" }, 500);
  }

  const adminClient = createClient(projectUrl, serviceKey);
  const { data: challenge, error: challengeError } = await adminClient
    .from("challenges")
    .select("file_url, file_name, is_active")
    .eq("id", challengeId)
    .maybeSingle();

  if (challengeError || !challenge?.is_active || !challenge.file_url) {
    return jsonResponse({ error: "Task file unavailable" }, 404);
  }

  const objectPath = getObjectPath(challenge.file_url, projectUrl);
  if (!objectPath) {
    return jsonResponse({ error: "Task file unavailable" }, 404);
  }

  const { data: signedFile, error: signingError } = await adminClient.storage
    .from("challenge-files")
    .createSignedUrl(objectPath, 300, { download: challenge.file_name || true });

  if (signingError || !signedFile?.signedUrl) {
    return jsonResponse({ error: "Task file unavailable" }, 404);
  }

  return jsonResponse({ signedUrl: signedFile.signedUrl, expiresIn: 300 });
});