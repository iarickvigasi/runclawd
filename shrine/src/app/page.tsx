import { AppShell } from '@/components/layout/app-shell';

export default function Home() {
  return (
    <AppShell>
      <div className="chat-placeholder">
        <div className="chat-placeholder-content">
          <h2 className="chat-placeholder-title">Welcome to your Shrine</h2>
          <p className="chat-placeholder-text">
            Your Shikigami spirit awaits. Start a conversation to begin.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
