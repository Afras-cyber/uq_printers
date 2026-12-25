import "server-only";
import { cookies } from "next/headers";
import { isProduction } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { createOrderToken, ORDER_ACCESS_TTL_SECONDS, verifyOrderToken } from "@/lib/order-token";

export function orderCookieName(code: string) {
  return `up_order_${code}`;
}

// Call only from a Server Function or Route Handler (cookies cannot be set while rendering).
export async function setOrderAccessCookie(code: string) {
  const cookieStore = await cookies();
  cookieStore.set(
    orderCookieName(code),
    createOrderToken(code, getServerEnv().ORDER_COOKIE_SECRET),
    {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      path: "/",
      maxAge: ORDER_ACCESS_TTL_SECONDS,
    },
  );
}

export async function hasOrderAccess(code: string) {
  const token = (await cookies()).get(orderCookieName(code))?.value;
  return token ? verifyOrderToken(code, token, getServerEnv().ORDER_COOKIE_SECRET) : false;
}
