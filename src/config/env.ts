// Set EXPO_PUBLIC_API_URL to point the app at another backend, e.g.
//   EXPO_PUBLIC_API_URL=http://localhost:8000/api/v1 npx expo start --web --port 3002
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://192.168.1.8:8000/api/v1';
