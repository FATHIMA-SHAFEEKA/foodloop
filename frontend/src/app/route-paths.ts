
export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  REGISTER: "/register",
  ACCESS_DENIED: "/access-denied",

  DONOR: {
    ROOT: "/donor",
    DASHBOARD: "/donor/dashboard",
    LISTINGS: "/donor/listings",
    CREATE_LISTING: "/donor/listings/create",
    CLAIMS: "/donor/claims",
  },

  RECEIVER: {
    ROOT: "/receiver",
    DASHBOARD: "/receiver/dashboard",
    BROWSE: "/receiver/browse",
    CLAIMS: "/receiver/claims",
  },

  PROFILE: "/profile",
  NOTIFICATIONS: "/notifications",
} as const;
