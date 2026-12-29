import React from 'react';
import { ChatHubProvider } from '@/context/ChatHubContext';
import { ChatActivityProvider } from '@/features/group-chat/context/ChatActivityContext';
import { VoiceCallProvider } from '@/features/voice-calls/context/VoiceCallProvider';
import { MessageProvider } from '@/features/notifications/context/MessageContext';
import { SidebarProvider } from '@/context/SidebarContext';
import { GlobalSearch } from '@/features/global-search/components/GlobalSearch';
import { RequireAuth } from '../routes/routeGuards';
import ResponsiveLayout from './ResponsiveLayout';
import ChatMessageToasts from '@/features/group-chat/components/messages/ChatMessageToasts';
import { AvailabilityPreferenceProvider } from '@/features/group-chat/hooks/useAvailabilityPreference';

// Workspace-only subscriptions, call managers and search are loaded after authentication.
// Preserve their provider order and lifetime across ordinary route navigation.
export default function AuthenticatedWorkspace() {
  return (
    <ChatHubProvider>
      <AvailabilityPreferenceProvider>
        <ChatActivityProvider>
          <VoiceCallProvider>
            <MessageProvider>
              <RequireAuth>
                <SidebarProvider>
                  <GlobalSearch />
                  <ChatMessageToasts />
                  <div className="flex h-screen modern-scroll">
                    <ResponsiveLayout />
                  </div>
                </SidebarProvider>
              </RequireAuth>
            </MessageProvider>
          </VoiceCallProvider>
        </ChatActivityProvider>
      </AvailabilityPreferenceProvider>
    </ChatHubProvider>
  );
}
