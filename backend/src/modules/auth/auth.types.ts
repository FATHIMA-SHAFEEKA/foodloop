export interface AuthenticatedUser {
  id: string;
  email: string;
  role: "DONOR" | "RECEIVER";
}

export interface CreatedSession {
  id: string;
  token: string;
  expiresAt: Date;
}

export interface AuthenticatedSession {
  sessionId: string;
  user: AuthenticatedUser;
}