import nodemailer from "nodemailer";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";

import { env } from "../../config/env.js";
import {
  parseEmailConfiguration,
} from "../../config/email.js";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailTransport {
  send(message: EmailMessage): Promise<void>;
}

export const emailConfig = parseEmailConfiguration(
  process.env,
  env.isProduction,
);

export function createMemoryEmailTransport() {
  const messages: EmailMessage[] = [];

  return {
    messages,

    async send(message: EmailMessage): Promise<void> {
      messages.push({ ...message });
    },

    clear(): void {
      messages.length = 0;
    },
  };
}

export function createPreviewEmailTransport(
  directory: string,
): EmailTransport {
  const outputDirectory = resolve(directory);

  return {
    async send(message): Promise<void> {
      await mkdir(outputDirectory, {
        recursive: true,
        mode: 0o700,
      });

      await writeFile(
        join(outputDirectory, `${randomUUID()}.json`),
        JSON.stringify(message, null, 2),
        {
          encoding: "utf8",
          flag: "wx",
          mode: 0o600,
        },
      );
    },
  };
}

function createSmtpEmailTransport(): EmailTransport {
  const smtp = emailConfig.smtp;

  if (!smtp) {
    throw new Error("SMTP configuration unavailable.");
  }

  const transporter = nodemailer.createTransport({
    ...smtp,
    requireTLS: !smtp.secure,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    tls: {
      minVersion: "TLSv1.2",
      rejectUnauthorized: true,
    },
  });

  return {
    async send(message): Promise<void> {
      await transporter.sendMail({
        from: emailConfig.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        disableFileAccess: true,
        disableUrlAccess: true,
      });
    },
  };
}

export const memoryEmailTransport =
  createMemoryEmailTransport();

export const emailTransport: EmailTransport =
  emailConfig.mode === "memory"
    ? memoryEmailTransport
    : emailConfig.mode === "smtp"
      ? createSmtpEmailTransport()
      : createPreviewEmailTransport(
          resolve(process.cwd(), "storage", "email-preview"),
        );