'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Check } from 'lucide-react';
import { useAuthStore } from '@/store/auth-store';
import { cn } from '@/lib/utils';
import { ConnectPlatformModal } from './connect-platform-modal';
import { type Platform } from '@/lib/utils/platform-routes';

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  );
}

interface PlatformItemProps {
  id: 'google' | 'apple';
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  identifier: string | null;
  isConnected: boolean;
  isActive: boolean;
  href: string;
  onConnect: () => void;
}

function PlatformItem({
  id,
  name,
  icon: Icon,
  identifier,
  isConnected,
  isActive,
  href,
  onConnect,
}: PlatformItemProps) {
  if (!isConnected) {
    return (
      <button
        onClick={onConnect}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border-2 border-dashed border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50 transition-colors text-left"
      >
        <div className="flex-shrink-0 w-8 h-8 rounded-md bg-muted flex items-center justify-center">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{name}</p>
          <p className="text-xs text-muted-foreground">Not connected</p>
        </div>
        <Plus className="h-4 w-4 text-muted-foreground" />
      </button>
    );
  }

  return (
    <Link
      href={href}
      className={cn(
        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border-2 transition-colors text-left',
        isActive
          ? 'border-primary bg-primary/5'
          : 'border-transparent hover:bg-muted/50'
      )}
    >
      <div
        className={cn(
          'flex-shrink-0 w-8 h-8 rounded-md flex items-center justify-center',
          isActive ? 'bg-primary text-primary-foreground' : 'bg-muted'
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{name}</p>
        <p className="text-xs text-muted-foreground truncate font-mono">
          {identifier}
        </p>
      </div>
      {isActive && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
    </Link>
  );
}

interface PlatformSelectorProps {
  currentPlatform: Platform | null;
}

export function PlatformSelector({ currentPlatform }: PlatformSelectorProps) {
  const isAppleAuthenticated = useAuthStore(
    (state) => state.isAppleAuthenticated
  );
  const bundleId = useAuthStore((state) => state.bundleId);

  const [connectModalOpen, setConnectModalOpen] = useState(false);

  const handleConnect = () => {
    setConnectModalOpen(true);
  };

  return (
    <>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-1">
          Platform
        </p>

        <div className="space-y-1.5">
          <PlatformItem
            id="apple"
            name="App Store"
            icon={AppleIcon}
            identifier={bundleId}
            isConnected={isAppleAuthenticated}
            isActive={true}
            href="/dashboard/apple"
            onConnect={handleConnect}
          />
        </div>
      </div>

      <ConnectPlatformModal
        open={connectModalOpen}
        onOpenChange={setConnectModalOpen}
        platform="apple"
      />
    </>
  );
}
