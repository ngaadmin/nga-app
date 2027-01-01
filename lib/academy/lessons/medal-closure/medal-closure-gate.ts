/**
 * Lesson 7, 8, and 9 medal closures, and the test jump that opens them.
 * Preview and local development only. Production and nga-beta stay off.
 */
export function medalClosurePreviewEnabled(
  env?: Record<string, string | undefined>,
): boolean {
  // Read each name directly when no test env is passed. The browser bundle
  // only inlines NEXT_PUBLIC_ and NODE_ENV, not a copied process.env object.
  const vercelEnv = env ? env.VERCEL_ENV : process.env.VERCEL_ENV;
  const publicEnv = env ? env.NEXT_PUBLIC_VERCEL_ENV : process.env.NEXT_PUBLIC_VERCEL_ENV;
  const nodeEnv = env ? env.NODE_ENV : process.env.NODE_ENV;
  if (vercelEnv === "production" || publicEnv === "production") {
    return false;
  }
  const vercel = publicEnv ?? vercelEnv;
  if (vercel === "preview") return true;
  return nodeEnv === "development";
}

export function isMedalClosureLesson(lessonNumber: number | undefined): boolean {
  return lessonNumber === 7 || lessonNumber === 8 || lessonNumber === 9;
}

export const MEDAL_CLOSURE_ASSET_BASE =
  "/academy-medal-closure/l7r26-l8r22-l9";

export const MEDAL_CLOSURE_JUMP_PATH = "/test-medal-closure";
