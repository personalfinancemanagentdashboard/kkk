import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2, Check, X } from "lucide-react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import type { Transaction } from "@shared/schema";

interface CategorySuggestion {
  transaction_id: string;
  current_category: string;
  suggested_category: string;
  title: string;
}

export default function AutoCategorizeDialog() {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<CategorySuggestion[]>([]);
  const [acceptedIds, setAcceptedIds] = useState<Set<string>>(new Set());
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(new Set());

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: transactions = [] } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const generateSuggestionsMutation = useMutation({
    mutationFn: async () => {
      const transactionIds = transactions
        .filter(t => t.category === "Other" || !t.category)
        .slice(0, 10)
        .map(t => t.id);

      if (transactionIds.length === 0) {
        throw new Error("No transactions need categorization");
      }

      const response = await fetch('/api/ai/categorize/batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ transaction_ids: transactionIds }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to generate suggestions');
      }

      return await response.json();
    },
    onSuccess: (data: { suggestions: CategorySuggestion[] }) => {
      setSuggestions(data.suggestions);
      toast({
        title: "Suggestions ready",
        description: `Generated ${data.suggestions.length} categorization suggestions`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to generate suggestions",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ transactionId, category }: { transactionId: string; category: string }) => {
      const response = await fetch(`/api/transactions/${transactionId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ category }),
      });

      if (!response.ok) {
        throw new Error('Failed to update category');
      }

      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
    },
  });

  const handleAccept = async (suggestion: CategorySuggestion) => {
    setAcceptedIds(prev => new Set([...prev, suggestion.transaction_id]));
    await updateCategoryMutation.mutateAsync({
      transactionId: suggestion.transaction_id,
      category: suggestion.suggested_category,
    });
  };

  const handleReject = (transactionId: string) => {
    setRejectedIds(prev => new Set([...prev, transactionId]));
  };

  const handleAcceptAll = async () => {
    const pendingSuggestions = suggestions.filter(
      s => !acceptedIds.has(s.transaction_id) && !rejectedIds.has(s.transaction_id)
    );

    for (const suggestion of pendingSuggestions) {
      await handleAccept(suggestion);
    }

    toast({
      title: "Categories updated",
      description: `Updated ${pendingSuggestions.length} transactions`,
    });

    setTimeout(() => {
      setOpen(false);
      handleClose();
    }, 1000);
  };

  const handleClose = () => {
    setSuggestions([]);
    setAcceptedIds(new Set());
    setRejectedIds(new Set());
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      handleClose();
    }
  };

  const pendingSuggestions = suggestions.filter(
    s => !acceptedIds.has(s.transaction_id) && !rejectedIds.has(s.transaction_id)
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" data-testid="button-auto-categorize">
          <Sparkles className="w-4 h-4 mr-2" />
          Auto-Categorize
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>AI Categorization Suggestions</DialogTitle>
          <DialogDescription>
            Review and apply AI-suggested categories for your transactions
          </DialogDescription>
        </DialogHeader>

        {suggestions.length === 0 ? (
          <div className="py-12 text-center space-y-4">
            <Sparkles className="w-16 h-16 mx-auto text-primary" />
            <div>
              <h3 className="text-lg font-semibold mb-2">Generate Smart Suggestions</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Let AI analyze your transactions and suggest appropriate categories
              </p>
              <Button
                onClick={() => generateSuggestionsMutation.mutate()}
                disabled={generateSuggestionsMutation.isPending}
                data-testid="button-generate-suggestions"
              >
                {generateSuggestionsMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Generate Suggestions
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                {acceptedIds.size} accepted, {rejectedIds.size} rejected, {pendingSuggestions.length} pending
              </div>
              {pendingSuggestions.length > 0 && (
                <Button
                  size="sm"
                  onClick={handleAcceptAll}
                  disabled={updateCategoryMutation.isPending}
                  data-testid="button-accept-all"
                >
                  Accept All
                </Button>
              )}
            </div>

            <ScrollArea className="h-[500px] pr-4">
              <div className="space-y-3">
                {suggestions.map((suggestion) => {
                  const isAccepted = acceptedIds.has(suggestion.transaction_id);
                  const isRejected = rejectedIds.has(suggestion.transaction_id);
                  const isPending = !isAccepted && !isRejected;

                  return (
                    <Card
                      key={suggestion.transaction_id}
                      className={`p-4 ${
                        isAccepted ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900' :
                        isRejected ? 'bg-muted/50 opacity-60' : ''
                      }`}
                      data-testid={`suggestion-${suggestion.transaction_id}`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium mb-1 truncate">{suggestion.title}</div>
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <Badge variant="outline" className="no-default-active-elevate">
                              {suggestion.current_category}
                            </Badge>
                            <span className="text-muted-foreground">→</span>
                            <Badge className="bg-primary/10 text-primary no-default-active-elevate">
                              {suggestion.suggested_category}
                            </Badge>
                          </div>
                        </div>

                        {isPending && (
                          <div className="flex gap-2">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-950/20"
                              onClick={() => handleAccept(suggestion)}
                              disabled={updateCategoryMutation.isPending}
                              data-testid={`button-accept-${suggestion.transaction_id}`}
                            >
                              <Check className="w-4 h-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:text-destructive/90 hover:bg-destructive/10"
                              onClick={() => handleReject(suggestion.transaction_id)}
                              data-testid={`button-reject-${suggestion.transaction_id}`}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        )}

                        {isAccepted && (
                          <Badge className="bg-green-600 text-white no-default-active-elevate">
                            <Check className="w-3 h-3 mr-1" />
                            Applied
                          </Badge>
                        )}

                        {isRejected && (
                          <Badge variant="outline" className="no-default-active-elevate">
                            Skipped
                          </Badge>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </ScrollArea>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => handleOpenChange(false)}
                data-testid="button-close-categorize"
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
