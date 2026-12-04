"use client";

import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageTransition } from "@/components/animations/PageTransition";
import { formatDate } from "@/lib/utils";
import {
  MessageSquare,
  Send,
  ShieldCheck,
  MapPin,
  Lock,
  Loader2,
  CheckCheck,
  Check,
  ExternalLink,
} from "lucide-react";

interface PeerUser {
  id: string;
  name: string;
  avatarUrl: string | null;
  role: string;
  verificationStatus: string;
  city: string | null;
}

interface ThreadListing {
  id: string;
  title: string;
  images: string[];
  pricePerDay: number;
}

interface ThreadSummary {
  peer: PeerUser;
  lastMessage: {
    id: string;
    content: string;
    senderId: string;
    createdAt: string;
    isRead: boolean;
  } | null;
  unreadCount: number;
  listing: ThreadListing | null;
}

interface LiveMessage {
  id: string;
  senderId: string;
  receiverId: string;
  listingId?: string | null;
  bookingId?: string | null;
  content: string;
  isRead: boolean;
  createdAt: string;
  sender?: PeerUser;
  receiver?: PeerUser;
  listing?: ThreadListing | null;
}

function MessagesPageContent() {
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();

  const initialPeerId = searchParams.get("to") || "";
  const contextListingId = searchParams.get("listingId") || "";
  const contextBookingId = searchParams.get("bookingId") || "";

  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [activePeerId, setActivePeerId] = useState<string>(initialPeerId);
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const fetchInbox = useCallback(
    async (selectedPeerId?: string, silent = false) => {
      if (!user?.id) return;
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams();
        const targetPeer = selectedPeerId ?? activePeerId;
        if (targetPeer) params.set("peerId", targetPeer);
        if (contextListingId && targetPeer === initialPeerId) {
          params.set("listingId", contextListingId);
        }

        const url = `/api/messages${params.toString() ? `?${params.toString()}` : ""}`;
        const res = await fetch(url, { credentials: "include" });
        if (!res.ok) return;

        const data = await res.json();
        const nextThreads: ThreadSummary[] = Array.isArray(data?.threads)
          ? data.threads
          : [];
        setThreads(nextThreads);

        const resolvedPeer = targetPeer || nextThreads[0]?.peer.id || "";
        if (resolvedPeer && resolvedPeer !== activePeerId) {
          setActivePeerId(resolvedPeer);
        }

        const allMsgs: LiveMessage[] = Array.isArray(data?.messages)
          ? data.messages
          : [];
        setMessages(
          resolvedPeer
            ? allMsgs.filter(
                (m) => m.senderId === resolvedPeer || m.receiverId === resolvedPeer
              )
            : allMsgs
        );
      } catch {
        // Ignore transient polling error
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [user?.id, activePeerId, contextListingId, initialPeerId]
  );

  // Initial load & when activePeerId changes
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (user?.id) {
        void fetchInbox(activePeerId || initialPeerId, false);
      } else if (!authLoading) {
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id, authLoading, activePeerId, initialPeerId, fetchInbox]);

  // Mark incoming messages as read when opening a thread
  useEffect(() => {
    if (!user?.id || !activePeerId) return;
    const activeThread = threads.find((t) => t.peer.id === activePeerId);
    if (!activeThread || activeThread.unreadCount === 0) return;

    fetch("/api/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ peerId: activePeerId }),
    })
      .then((res) => {
        if (res.ok) {
          setThreads((prev) =>
            prev.map((t) =>
              t.peer.id === activePeerId ? { ...t, unreadCount: 0 } : t
            )
          );
        }
      })
      .catch(() => {});
  }, [user?.id, activePeerId, threads]);

  // Live 5-second polling while tab is visible
  useEffect(() => {
    if (!user?.id) return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchInbox(activePeerId, true);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [user?.id, activePeerId, fetchInbox]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activePeerId]);

  const activeThread = threads.find((t) => t.peer.id === activePeerId) || null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = replyText.trim();
    if (!text || !activePeerId || !user?.id || sending) return;

    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          receiverId: activePeerId,
          listingId:
            activeThread?.listing?.id ||
            (activePeerId === initialPeerId ? contextListingId : undefined) ||
            undefined,
          bookingId:
            activePeerId === initialPeerId && contextBookingId
              ? contextBookingId
              : undefined,
          content: text,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.message) {
        toast({
          title: "Message Failed",
          description: data?.error || "Could not send message. Please try again.",
          variant: "error",
        });
        return;
      }

      setReplyText("");
      setMessages((prev) => [...prev, data.message]);
      await fetchInbox(activePeerId, true);
    } catch {
      toast({
        title: "Network Error",
        description: "Could not deliver message. Please try again.",
        variant: "error",
      });
    } finally {
      setSending(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold font-display text-foreground">
          Sign in to Open Your Messages
        </h1>
        <p className="text-sm text-muted-foreground">
          Coordinate equipment handovers, pickup timing, and return checklists directly
          with verified owners and renters.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/login?next=/messages">
            <Button className="font-bold px-6">Sign In</Button>
          </Link>
          <Link href="/register">
            <Button variant="outline" className="px-6">
              Create Account
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
              Live Database Inbox
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
              Messages &amp; Pickup Chat
            </h1>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            Auto-syncing every 5s
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 bg-card rounded-2xl border border-border overflow-hidden shadow-xs min-h-[560px]">
          {/* Threads Sidebar */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-border bg-muted/30 flex flex-col">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground font-bold">
                Conversations ({threads.length})
              </span>
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />}
            </div>

            {threads.length === 0 && !loading ? (
              <div className="p-8 text-center space-y-3 my-auto">
                <MessageSquare className="w-8 h-8 text-muted-foreground mx-auto opacity-60" />
                <p className="text-sm font-semibold text-foreground">
                  No conversations yet
                </p>
                <p className="text-xs text-muted-foreground">
                  Open any equipment listing and click &ldquo;Message Owner&rdquo; to
                  start a live thread.
                </p>
                <Link href="/browse" className="inline-block pt-1">
                  <Button size="sm" variant="outline">
                    Browse Equipment
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border overflow-y-auto max-h-[500px]">
                {threads.map((t) => {
                  const isActive = t.peer.id === activePeerId;
                  return (
                    <button
                      key={t.peer.id}
                      type="button"
                      onClick={() => setActivePeerId(t.peer.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        isActive ? "bg-primary/8" : "hover:bg-muted/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-sm text-foreground truncate">
                          {t.peer.name}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {t.unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-mono font-bold">
                              {t.unreadCount}
                            </span>
                          )}
                          {t.peer.verificationStatus === "VERIFIED" && (
                            <Badge variant="success" className="text-[10px]">
                              KYC
                            </Badge>
                          )}
                        </div>
                      </div>
                      {t.listing && (
                        <p className="text-xs text-primary font-medium truncate">
                          {t.listing.title}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {t.lastMessage
                          ? `${t.lastMessage.senderId === user?.id ? "You: " : ""}${
                              t.lastMessage.content
                            }`
                          : `${t.peer.role === "OWNER" ? "Owner" : "Renter"}${
                              t.peer.city ? ` • ${t.peer.city}` : ""
                            }`}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Conversation Pane */}
          <PageTransition
            transitionKey={activePeerId || "empty"}
            className="md:col-span-8 flex flex-col justify-between"
          >
            {activeThread ? (
              <>
                <div className="p-4 border-b border-border flex items-center justify-between gap-3 bg-card">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display font-bold text-base text-foreground truncate">
                        {activeThread.peer.name}
                      </h2>
                      {activeThread.peer.verificationStatus === "VERIFIED" && (
                        <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-primary shrink-0" />
                      Keep all payments &amp; handover logs inside Rento for escrow
                      protection
                    </p>
                  </div>
                  {activeThread.listing ? (
                    <Link
                      href={`/listing/${activeThread.listing.id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-primary hover:underline shrink-0"
                    >
                      View Gear
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  ) : (
                    <Badge variant="outline" className="font-mono text-[10px] shrink-0">
                      ESCROW THREAD
                    </Badge>
                  )}
                </div>

                <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[400px] min-h-[340px] bg-background/50">
                  {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-12 text-muted-foreground">
                      <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
                      <p className="text-sm font-medium text-foreground">
                        Start the conversation with {activeThread.peer.name}
                      </p>
                      <p className="text-xs mt-1">
                        Ask about availability, included accessories, or pickup times.
                      </p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMine = m.senderId === user?.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${
                            isMine ? "items-end" : "items-start"
                          }`}
                        >
                          <div
                            className={`max-w-md rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                              isMine
                                ? "bg-primary text-primary-foreground"
                                : "bg-card border border-border text-foreground"
                            }`}
                          >
                            <p className="font-bold mb-1 text-[11px] opacity-80">
                              {isMine
                                ? "You"
                                : m.sender?.name || activeThread.peer.name}
                            </p>
                            <p className="whitespace-pre-wrap break-words">
                              {m.content}
                            </p>
                          </div>
                          <span className="text-[10px] text-muted-foreground font-mono mt-1 inline-flex items-center gap-1">
                            {formatDate(m.createdAt)}
                            {isMine &&
                              (m.isRead ? (
                                <CheckCheck className="w-3 h-3 text-primary" />
                              ) : (
                                <Check className="w-3 h-3" />
                              ))}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="p-4 border-t border-border bg-card flex items-center gap-2"
                >
                  <Input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Write a message to ${activeThread.peer.name}...`}
                    disabled={sending}
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="gap-1.5"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    Send
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-muted-foreground">
                <MessageSquare className="w-10 h-10 mb-3 opacity-40" />
                <p className="text-sm font-semibold text-foreground">
                  Select a conversation
                </p>
                <p className="text-xs mt-1 max-w-sm">
                  Choose a thread from the left or message any equipment owner from a
                  listing page.
                </p>
              </div>
            )}
          </PageTransition>
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading messages...
        </div>
      }
    >
      <MessagesPageContent />
    </Suspense>
  );
}
