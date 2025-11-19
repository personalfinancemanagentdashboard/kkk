import { useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, FileSpreadsheet, Loader2, CheckCircle2, XCircle, Download } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ImportResult {
  imported: number;
  skipped: number;
  errors: Array<{ row: number; message: string }>;
}

export default function ImportDialog() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [step, setStep] = useState<"upload" | "preview" | "mapping" | "result">("upload");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const parseCSV = (text: string): any[] => {
    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length === 0) return [];
    
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const rows = lines.slice(1, 6).map(line => {
      const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
      const row: any = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      return row;
    });
    
    return [{ _headers: headers }, ...rows];
  };

  const parseXLSX = async (file: File): Promise<any[]> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = (window as any).XLSX?.read(data, { type: 'array' });
          
          if (workbook) {
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = (window as any).XLSX?.utils.sheet_to_json(firstSheet, { header: 1 });
            
            if (jsonData && jsonData.length > 0) {
              const headers = jsonData[0];
              const rows = jsonData.slice(1, 6).map((row: any[]) => {
                const obj: any = {};
                headers.forEach((header: string, index: number) => {
                  obj[header] = row[index] || '';
                });
                return obj;
              });
              resolve([{ _headers: headers }, ...rows]);
            }
          }
          resolve([]);
        } catch {
          resolve([]);
        }
      };
      reader.readAsArrayBuffer(file);
    });
  };

  const handleFileSelect = async (selectedFile: File) => {
    if (!selectedFile.name.match(/\.(csv|xlsx)$/i)) {
      toast({
        title: "Invalid file",
        description: "Please upload a CSV or XLSX file",
        variant: "destructive",
      });
      return;
    }

    setFile(selectedFile);
    
    try {
      let preview: any[] = [];
      
      if (selectedFile.name.endsWith('.csv')) {
        const text = await selectedFile.text();
        preview = parseCSV(text);
      } else {
        preview = await parseXLSX(selectedFile);
      }
      
      setPreviewData(preview);
      setStep("preview");
      
      toast({
        title: "File loaded",
        description: `Preview of ${selectedFile.name}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to parse file",
        variant: "destructive",
      });
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const importMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("No file selected");

      const formData = new FormData();
      formData.append('file', file);
      formData.append('columnMapping', JSON.stringify(columnMapping));

      const response = await fetch('/api/imports/transactions', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Import failed');
      }

      return await response.json();
    },
    onSuccess: (data: ImportResult) => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      setImportResult(data);
      setStep("result");
      
      toast({
        title: "Import complete",
        description: `Successfully imported ${data.imported} transactions`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Import failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleImport = () => {
    setStep("mapping");
  };

  const handleConfirmImport = () => {
    importMutation.mutate();
  };

  const handleClose = () => {
    setOpen(false);
    setTimeout(() => {
      setStep("upload");
      setFile(null);
      setPreviewData([]);
      setColumnMapping({});
      setImportResult(null);
    }, 300);
  };

  const headers = previewData[0]?._headers || [];
  const previewRows = previewData.slice(1);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" data-testid="button-import">
          <Upload className="w-4 h-4 mr-2" />
          Import
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Import Transactions</DialogTitle>
          <DialogDescription>
            Upload CSV or XLSX file to import your transactions
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4">
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
              }`}
              data-testid="dropzone-import"
            >
              <FileSpreadsheet className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
              <p className="text-lg font-semibold mb-2">Drop your file here</p>
              <p className="text-sm text-muted-foreground mb-4">or</p>
              <Button
                variant="outline"
                onClick={() => document.getElementById('file-upload')?.click()}
                data-testid="button-browse-file"
              >
                Browse Files
              </Button>
              <input
                id="file-upload"
                type="file"
                accept=".csv,.xlsx"
                className="hidden"
                onChange={(e) => {
                  const selectedFile = e.target.files?.[0];
                  if (selectedFile) handleFileSelect(selectedFile);
                }}
                data-testid="input-file-upload"
              />
              <p className="text-xs text-muted-foreground mt-4">
                Supported formats: CSV, XLSX
              </p>
            </div>
          </div>
        )}

        {step === "preview" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Preview: {file?.name}</h3>
                <p className="text-sm text-muted-foreground">First 5 rows</p>
              </div>
              <Button onClick={handleImport} data-testid="button-continue-import">
                Continue
              </Button>
            </div>

            <ScrollArea className="h-[400px]">
              <div className="border rounded-lg overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      {headers.map((header: string, idx: number) => (
                        <th key={idx} className="px-4 py-2 text-left font-semibold">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row: any, rowIdx: number) => (
                      <tr key={rowIdx} className="border-t">
                        {headers.map((header: string, colIdx: number) => (
                          <td key={colIdx} className="px-4 py-2">
                            {row[header]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ScrollArea>
          </div>
        )}

        {step === "mapping" && (
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">Map Columns</h3>
              <p className="text-sm text-muted-foreground">
                Match your file columns to transaction fields
              </p>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Date Column</Label>
                  <Select
                    value={columnMapping.date || ""}
                    onValueChange={(value) => setColumnMapping({ ...columnMapping, date: value })}
                  >
                    <SelectTrigger data-testid="select-date-column">
                      <SelectValue placeholder="Select column" />
                    </SelectTrigger>
                    <SelectContent>
                      {headers.map((header: string) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Description Column</Label>
                  <Select
                    value={columnMapping.description || ""}
                    onValueChange={(value) => setColumnMapping({ ...columnMapping, description: value })}
                  >
                    <SelectTrigger data-testid="select-description-column">
                      <SelectValue placeholder="Select column" />
                    </SelectTrigger>
                    <SelectContent>
                      {headers.map((header: string) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Amount Column</Label>
                  <Select
                    value={columnMapping.amount || ""}
                    onValueChange={(value) => setColumnMapping({ ...columnMapping, amount: value })}
                  >
                    <SelectTrigger data-testid="select-amount-column">
                      <SelectValue placeholder="Select column" />
                    </SelectTrigger>
                    <SelectContent>
                      {headers.map((header: string) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Category Column (Optional)</Label>
                  <Select
                    value={columnMapping.category || ""}
                    onValueChange={(value) => setColumnMapping({ ...columnMapping, category: value })}
                  >
                    <SelectTrigger data-testid="select-category-column">
                      <SelectValue placeholder="Select column (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {headers.map((header: string) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button
                variant="outline"
                onClick={() => setStep("preview")}
                data-testid="button-back"
              >
                Back
              </Button>
              <Button
                onClick={handleConfirmImport}
                disabled={importMutation.isPending}
                data-testid="button-import-confirm"
              >
                {importMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Importing...
                  </>
                ) : (
                  "Import Transactions"
                )}
              </Button>
            </div>
          </div>
        )}

        {step === "result" && importResult && (
          <div className="space-y-4">
            <Card className="p-6">
              <div className="text-center">
                <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-500" />
                <h3 className="text-2xl font-bold mb-2">Import Complete</h3>
                <div className="grid grid-cols-2 gap-4 mt-6">
                  <div>
                    <div className="text-3xl font-bold text-green-600">{importResult.imported}</div>
                    <div className="text-sm text-muted-foreground">Imported</div>
                  </div>
                  <div>
                    <div className="text-3xl font-bold text-orange-600">{importResult.skipped}</div>
                    <div className="text-sm text-muted-foreground">Skipped</div>
                  </div>
                </div>
              </div>
            </Card>

            {importResult.errors.length > 0 && (
              <Card className="p-4">
                <h4 className="font-semibold mb-2 flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-destructive" />
                  Errors ({importResult.errors.length})
                </h4>
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {importResult.errors.slice(0, 10).map((error, idx) => (
                      <div key={idx} className="text-sm text-muted-foreground">
                        Row {error.row}: {error.message}
                      </div>
                    ))}
                    {importResult.errors.length > 10 && (
                      <div className="text-sm text-muted-foreground italic">
                        ... and {importResult.errors.length - 10} more errors
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </Card>
            )}

            <div className="flex justify-end">
              <Button onClick={handleClose} data-testid="button-close-import">
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
