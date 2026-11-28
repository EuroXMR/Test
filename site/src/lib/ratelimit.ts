// The visitor's IP, as Cloudflare reports it. Limits themselves live in budget.ts.
export const clientIp = (req: Request) =>
  req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
