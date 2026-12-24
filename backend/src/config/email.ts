import { z } from "zod";

const smtpSchema = z.object({
  SMTP_HOST: z.string().trim().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535),
  SMTP_USER: z.string().min(1),
  SMTP_PASSWORD: z.string().min(1),
  EMAIL_FROM: z.email(),
});

export function parseEmailConfiguration(
  input: NodeJS.ProcessEnv,
  production: boolean,
) {
  const mode = input.NODE_ENV === "test"
    ? "memory"
    : production
      ? "smtp"
      : "preview";

  const origin = input.APP_PUBLIC_ORIGIN
    ?? (production ? "" : "http://localhost:5173");

  let parsedOrigin: URL;

  try {
    parsedOrigin = new URL(origin);
  } catch {
    throw new Error("Invalid APP_PUBLIC_ORIGIN.");
  }

  if (
    parsedOrigin.origin !== origin ||
    !["http:", "https:"].includes(parsedOrigin.protocol) ||
    (production && parsedOrigin.protocol !== "https:")
  ) {
    throw new Error("Invalid APP_PUBLIC_ORIGIN.");
  }

  const smtp = production
    ? smtpSchema.safeParse(input)
    : undefined;

  if (smtp && !smtp.success) {
    throw new Error("Invalid production email configuration.");
  }

  return Object.freeze({
    mode,
    publicOrigin: origin,
    from: smtp?.success
      ? smtp.data.EMAIL_FROM
      : "foodloop@example.test",
    smtp: smtp?.success
      ? Object.freeze({
          host: smtp.data.SMTP_HOST,
          port: smtp.data.SMTP_PORT,
          secure: smtp.data.SMTP_PORT === 465,
          requireTLS: smtp.data.SMTP_PORT !== 465,
          auth: {
            user: smtp.data.SMTP_USER,
            pass: smtp.data.SMTP_PASSWORD,
          },
        })
      : undefined,
  });
}