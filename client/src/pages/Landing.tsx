import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Brain, TrendingUp, Target, Bell, MessageSquare, Mic, Loader2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";

export default function Landing() {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const handleDemoLogin = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/demo-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

      const data = await response.json();

      if (response.ok && data.success) {
        await queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        toast({
          title: "Welcome!",
          description: "Successfully logged in as demo user",
        });
        setLocation('/');
      } else {
        throw new Error(data.message || 'Failed to login');
      }
    } catch (error) {
      console.error('Demo login error:', error);
      toast({
        title: "Login Failed",
        description: error instanceof Error ? error.message : "Failed to create demo session. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold mb-4">SmartFinance.AI</h1>
          <p className="text-xl text-muted-foreground mb-8">
            Your AI-powered personal finance companion
          </p>
          <Button
            size="lg"
            onClick={handleDemoLogin}
            disabled={isLoading}
            data-testid="button-login"
            className="text-lg px-8"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Logging in...
              </>
            ) : (
              "Get Started"
            )}
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-12">
          <Card className="p-6 hover-elevate">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Brain className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">AI Insights</h3>
            <p className="text-muted-foreground">
              Get personalized financial advice powered by advanced AI
            </p>
          </Card>

          <Card className="p-6 hover-elevate">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <TrendingUp className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Track Spending</h3>
            <p className="text-muted-foreground">
              Monitor your transactions and spending patterns effortlessly
            </p>
          </Card>

          <Card className="p-6 hover-elevate">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Target className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Set Goals</h3>
            <p className="text-muted-foreground">
              Create and track savings goals with intelligent progress monitoring
            </p>
          </Card>

          <Card className="p-6 hover-elevate">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Bell className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Bill Reminders</h3>
            <p className="text-muted-foreground">
              Never miss a payment with smart bill tracking and reminders
            </p>
          </Card>

          <Card className="p-6 hover-elevate">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <MessageSquare className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">AI Chat Assistant</h3>
            <p className="text-muted-foreground">
              Chat with your AI financial advisor anytime for instant help
            </p>
          </Card>

          <Card className="p-6 hover-elevate">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Mic className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Voice Control</h3>
            <p className="text-muted-foreground">
              Manage your finances hands-free with voice commands
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
