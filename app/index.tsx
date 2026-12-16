import { useAuth } from "@/context/AuthContext";
import { Redirect } from "expo-router";

export default function Index() {
  const { isAuthenticated, isLoading, user,userType } = useAuth();

  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect href="/welcome" />;
  if (!userType) return null;

  return <Redirect href={userType === "store" ? "/store" : "/customer/tabs"} />;
}