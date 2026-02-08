'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';

export default function DashboardPage() {
  const router = useRouter();
  const isGoogleAuthenticated = useAuthStore((state) => state.isGoogleAuthenticated);
  const isAppleAuthenticated = useAuthStore((state) => state.isAppleAuthenticated);

  useEffect(() => {
    // Auto-redirect to Apple dashboard
    if (isAppleAuthenticated) {
      router.replace('/dashboard/apple');
    } else if (isGoogleAuthenticated) {
      // Fallback if they somehow authenticated with Google
      router.replace('/dashboard/google');
    } else {
      router.replace('/');
    }
  }, [isGoogleAuthenticated, isAppleAuthenticated, router]);

  return null;
}
