// Checks the Firebase login token and that the person is an owner or admin.
import { createRemoteJWKSet, jwtVerify } from "jose";
const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export async function isAdmin(request) {
  try {
    const project = process.env.FIREBASE_PROJECT_ID;
    const token = (request.headers.get("authorization") || "").replace("Bearer ", "");
    const { payload } = await jwtVerify(token, keys, { issuer: `https://securetoken.google.com/${project}`, audience: project });
    if (!payload.email_verified) return false;
    const owners = (process.env.ADMIN_EMAILS || "").split(",").map(s => s.trim()).filter(Boolean);
    if (owners.includes(payload.email)) return true;
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/admins/${encodeURIComponent(payload.email)}`, { headers: { authorization: `Bearer ${token}` } });
    return r.ok;
  } catch { return false; }
}
