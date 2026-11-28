"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageTransition } from "@/components/animations/PageTransition";
import { mockMessages } from "@/lib/mock-data";
import { formatDate } from "@/lib/utils";
import type { MessageItem } from "@/lib/types";
import { MessageSquare, Send, ShieldCheck, MapPin } from "lucide-react";

export default function MessagesPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<MessageItem[]>(mockMessages);
  const [replyText, setReplyText] = useState("");
  const [activePartner, setActivePartner] = useState("Arjun Sharma");

  useEffect(() => {
    fetch("/api/messages", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.messages) && data.messages.length > 0) {
          setMessages(data.messages);
        }
      })
      .catch(() => {});
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    const newMsg: MessageItem = {
      id: `msg-${Date.now()}`,
      senderId: user?.id || "user-3",
      senderName: user?.name || "Sneha Gupta",
      receiverId: "user-1",
      receiverName: activePartner,
      listingId: "listing-1",
      listingTitle: "Sony Alpha A7 III Mirrorless Camera",
      content: replyText.trim(),
      body: replyText.trim(),
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, newMsg]);
    setReplyText("");

    try {
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          receiverId: "user-1",
          listingId: "listing-1",
          body: newMsg.body,
        }),
      });
    } catch {
      // Fallback
    }
  };

  const contacts = [
    {
      name: "Arjun Sharma",
      role: "Verified Owner • Patiala",
      item: "Sony Alpha A7 III Mirrorless Camera",
    },
    {
      name: "Priya Kaur",
      role: "Verified Owner • Chandigarh",
      item: "DJI Mavic Air 2 Drone",
    },
  ];

  return (
    <div className="min-h-screen bg-background py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
            Direct Handover Coordination
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
            Messages &amp; Pickup Chat
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 bg-card rounded-2xl border border-border overflow-hidden shadow-xs min-h-[540px]">
          {/* Threads Sidebar */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-border bg-muted/30">
            <div className="p-4 border-b border-border">
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground font-bold">
                Active Conversations ({contacts.length})
              </span>
            </div>
            <div className="divide-y divide-border">
              {contacts.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setActivePartner(c.name)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    activePartner === c.name ? "bg-primary/8" : "hover:bg-muted/60"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-sm text-foreground">
                      {c.name}
                    </span>
                    <Badge variant="success" className="text-[10px]">
                      KYC
                    </Badge>
                  </div>
                  <p className="text-xs text-primary font-medium truncate">
                    {c.item}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {c.role}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Active Conversation Pane */}
          <PageTransition
            transitionKey={activePartner}
            className="md:col-span-8 flex flex-col justify-between"
          >
            <div className="p-4 border-b border-border flex items-center justify-between bg-card">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display font-bold text-base text-foreground">
                    {activePartner}
                  </h2>
                  <ShieldCheck className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-primary" /> Keep all payments &amp;
                  handover logs inside Rento for escrow protection
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-[10px]">
                ESCROW THREAD
              </Badge>
            </div>

            <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px] bg-background/50">
              {messages.map((m) => {
                const isMine =
                  m.senderName === (user?.name || "Sneha Gupta") ||
                  m.senderId === user?.id;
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
                        {m.senderName || m.sender?.name || (m.senderId === "user-1" ? "Arjun Mehta" : "Rahul Singh")}
                      </p>
                      <p>{m.body || m.content}</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground font-mono mt-1">
                      {formatDate(m.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleSend}
              className="p-4 border-t border-border bg-card flex items-center gap-2"
            >
              <Input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Write a message to ${activePartner}...`}
                className="flex-1"
              />
              <Button type="submit" className="gap-1.5">
                <Send className="w-4 h-4" />
                Send
              </Button>
            </form>
          </PageTransition>
        </div>
      </div>
    </div>
  );
}
