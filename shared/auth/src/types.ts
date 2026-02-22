export interface AuthUser {
  id: string; // Local UUID from users table
  clerkId: string; // Clerk user ID (vendor-specific but needed for lookups)
  email: string;
  name: string | null;
}

export interface AuthSession {
  userId: string; // Clerk user ID
  sessionId: string;
}
