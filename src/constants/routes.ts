import { UserType } from "./formData";

export const PUBLIC_AREAS = ["welcome", "auth"];

// First URL segment each role is allowed to be in
export const ROLE_AREAS: Record<UserType, string[]> = {
  customer: ["tabs", "add-item", "order", "profile", "checkout","rashan-kit","search"],
  store: ["store"],
};

export const HOME_ROUTE: Record<UserType, "/tabs" | "/store"> = {
  customer: "/tabs",
  store: "/store",
};