import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Send, Loader2, Bot, User } from "lucide-react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("http://localhost:3001/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: userMessage.content }),
      });

      if (!response.ok) throw new Error("Failed to communicate with host API");

      const data = await response.json();

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.reply || "No response.",
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error: any) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `Error: ${error.message}`,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="dark flex h-screen bg-background text-foreground antialiased selection:bg-primary/30">
      <div className="mx-auto flex w-full max-w-4xl flex-col border-x border-border/50 bg-background/50 backdrop-blur-xl">
        {/* Header */}
        <header className="flex h-16 items-center px-6 border-b border-border/50 bg-card/30">
          <Bot className="w-6 h-6 mr-3 text-primary" />
          <h1 className="text-lg font-medium tracking-tight">MCP Web UI</h1>
        </header>

        {/* Chat Area */}
        <ScrollArea className="flex-1 p-6">
          <div className="space-y-8 pb-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center mt-32 text-muted-foreground animate-in fade-in duration-700">
                <Bot className="w-16 h-16 mb-6 opacity-20" />
                <p className="text-lg font-light tracking-wide text-center max-w-sm">
                  Welcome to MCP UI. Start typing to interact with Local Ollama & MCP Server.
                </p>
              </div>
            )}
            
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-4 animate-in slide-in-from-bottom-2 fade-in duration-300 ${
                  msg.role === "assistant" ? "flex-row" : "flex-row-reverse"
                }`}
              >
                <Avatar className="w-10 h-10 shrink-0 border border-border/50 shadow-sm">
                  {msg.role === "assistant" ? (
                    <AvatarFallback className="bg-primary/10 text-primary backdrop-blur-sm">
                      <Bot size={20}/>
                    </AvatarFallback>
                  ) : (
                    <AvatarFallback className="bg-secondary/50 text-secondary-foreground backdrop-blur-sm">
                      <User size={20}/>
                    </AvatarFallback>
                  )}
                </Avatar>
                
                <div
                  className={`rounded-2xl px-5 py-3.5 max-w-[85%] whitespace-pre-wrap text-[15px] leading-relaxed shadow-sm ${
                    msg.role === "assistant"
                      ? "bg-secondary/50 text-secondary-foreground rounded-tl-sm border border-border/30"
                      : "bg-primary text-primary-foreground rounded-tr-sm shadow-md"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            
            {isLoading && (
              <div className="flex gap-4 flex-row animate-in fade-in duration-300">
                <Avatar className="w-10 h-10 shrink-0 border border-border/50 shadow-sm">
                  <AvatarFallback className="bg-primary/10 text-primary backdrop-blur-sm">
                    <Bot size={20}/>
                  </AvatarFallback>
                </Avatar>
                <div className="rounded-2xl rounded-tl-sm px-5 py-3.5 bg-secondary/50 border border-border/30 text-secondary-foreground flex items-center shadow-sm">
                  <Loader2 className="w-4 h-4 animate-spin mr-3 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Thinking...</span>
                </div>
              </div>
            )}
            <div ref={scrollRef} className="h-px w-full" />
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="p-5 border-t border-border/50 bg-card/30 backdrop-blur-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-3 max-w-3xl mx-auto"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
              className="flex-1 rounded-full h-12 px-6 border-border/50 bg-background/50 shadow-sm focus-visible:ring-1 focus-visible:ring-primary/50 text-[15px]"
              disabled={isLoading}
            />
            <Button
              type="submit"
              size="icon"
              disabled={isLoading || !input.trim()}
              className="rounded-full w-12 h-12 shadow-sm transition-transform active:scale-95"
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 ml-0.5" />}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
