import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { decodeMe, ME_HEADER, type Me } from "@/lib/me";

/** The signed-in user, as fetched by the middleware. Redirects to /signin if absent. */
export async function requireMe(): Promise<Me> {
  const me = decodeMe((await headers()).get(ME_HEADER));
  if (!me) redirect("/signin");
  return me;
}
