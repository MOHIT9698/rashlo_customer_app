
import { useAuth } from '@/context/AuthContext';
import { Redirect } from 'expo-router';

export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();

  // Wait until SecureStore session restoration is complete.
  if (isLoading) {
    return null;
  }

  // Decide the first screen based on the saved login session.
  return (
    <Redirect href={isAuthenticated ? '/tabs' : '/welcome'} />
  );
}
