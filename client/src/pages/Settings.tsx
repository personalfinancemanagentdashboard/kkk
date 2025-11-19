import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Settings as SettingsIcon, Plus, X, Loader2, Save } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

interface UserPreferences {
  theme: string;
  customCategories: string[];
}

export default function Settings() {
  const [theme, setTheme] = useState<string>("system");
  const [categories, setCategories] = useState<string[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const { toast } = useToast();

  const { data: preferences, isLoading } = useQuery<UserPreferences>({
    queryKey: ["/api/user/preferences"],
  });

  useEffect(() => {
    if (preferences) {
      setTheme(preferences.theme);
      setCategories(preferences.customCategories || []);
    }
  }, [preferences]);

  const updatePreferencesMutation = useMutation({
    mutationFn: async (data: UserPreferences) => {
      const response = await fetch('/api/user/preferences', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update preferences');
      }

      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/preferences"] });
      toast({
        title: "Settings saved",
        description: "Your preferences have been updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to save settings",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAddCategory = () => {
    const trimmed = newCategory.trim();
    if (trimmed && !categories.includes(trimmed)) {
      setCategories([...categories, trimmed]);
      setNewCategory("");
    }
  };

  const handleRemoveCategory = (category: string) => {
    setCategories(categories.filter(c => c !== category));
  };

  const handleSave = () => {
    updatePreferencesMutation.mutate({
      theme,
      customCategories: categories,
    });
  };

  const hasChanges = () => {
    if (!preferences) return false;
    return (
      theme !== preferences.theme ||
      JSON.stringify(categories.sort()) !== JSON.stringify(preferences.customCategories.sort())
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold">Settings</h1>
          <p className="text-muted-foreground mt-1">Customize your experience</p>
        </div>
        <Button
          onClick={handleSave}
          disabled={!hasChanges() || updatePreferencesMutation.isPending}
          data-testid="button-save-settings"
        >
          {updatePreferencesMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Save Changes
            </>
          )}
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">
          <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin" />
          Loading settings...
        </div>
      ) : (
        <div className="space-y-6">
          <Card className="p-6">
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold mb-2 flex items-center gap-2">
                  <SettingsIcon className="w-5 h-5" />
                  Appearance
                </h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Customize how the application looks
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="theme">Theme</Label>
                <Select value={theme} onValueChange={setTheme}>
                  <SelectTrigger id="theme" data-testid="select-theme">
                    <SelectValue placeholder="Select theme" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Choose your preferred color scheme
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold mb-2">Custom Categories</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Manage your transaction categories
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    placeholder="Add new category..."
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddCategory()}
                    data-testid="input-new-category"
                  />
                  <Button
                    onClick={handleAddCategory}
                    disabled={!newCategory.trim()}
                    data-testid="button-add-category"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2 min-h-[100px] p-4 border rounded-lg">
                  {categories.length === 0 ? (
                    <div className="w-full text-center text-sm text-muted-foreground py-8">
                      No custom categories yet. Add one above to get started.
                    </div>
                  ) : (
                    categories.map((category) => (
                      <Badge
                        key={category}
                        variant="secondary"
                        className="px-3 py-2 text-sm flex items-center gap-2"
                        data-testid={`badge-category-${category}`}
                      >
                        {category}
                        <button
                          onClick={() => handleRemoveCategory(category)}
                          className="hover:text-destructive"
                          data-testid={`button-remove-category-${category}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))
                  )}
                </div>

                <p className="text-xs text-muted-foreground">
                  These categories will be available when adding or editing transactions
                </p>
              </div>
            </div>
          </Card>

          {hasChanges() && (
            <Card className="p-4 bg-primary/5 border-primary/20">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  You have unsaved changes
                </p>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={updatePreferencesMutation.isPending}
                  data-testid="button-save-changes-bottom"
                >
                  Save Changes
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
