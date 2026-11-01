import { useState } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { api, ApiError } from "@/api/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface WateringData {
  id: string;
  lahanId: string;
  perangkatId: string;
  pemicu: "otomatis" | "manual";
  dimintaOleh?: string | null;
  namaDimintaOleh?: string | null;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  moistureBeforePct: number;
  moistureAfterPct: number;
  status: "selesai" | "sedang_berjalan" | "gagal";
}

interface WateringsListResponse {
  waterings: WateringData[];
  total: number;
  limit: number;
  offset: number;
}

interface TriggerWateringRequest {
  lahanId: string;
  durationSec: number;
}

export default function KontrolPenyiramanPage() {
  const [lahanId, setLahanId] = useState("");
  const [durationSec, setDurationSec] = useState(60);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const { data: wateringsData, isLoading: wateringsLoading } = useSuspenseQuery({
    queryKey: ["waterings", lahanId, 5],
    queryFn: async () => {
      if (!lahanId) return { waterings: [], total: 0, limit: 5, offset: 0 };
      const result = await api.get<WateringsListResponse>(
        `/waterings?lahanId=${lahanId}&limit=5&offset=0`
      );
      return result;
    },
  });

  const triggerMutation = useMutation({
    mutationFn: async (request: TriggerWateringRequest) => {
      return api.post("/waterings/trigger", request);
    },
    onSuccess: () => {
      setShowConfirmDialog(false);
      setSuccessMessage("Penyiraman manual berhasil dipicu!");
      setErrorMessage("");
      setDurationSec(60);
      setTimeout(() => setSuccessMessage(""), 5000);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Terjadi kesalahan. Silakan coba lagi.");
      }
    },
  });

  const handleTriggerWatering = () => {
    if (!lahanId || durationSec <= 0 || durationSec > 3600) {
      setErrorMessage("Durasi harus antara 1 dan 3600 detik");
      return;
    }
    setShowConfirmDialog(true);
  };

  const confirmTrigger = () => {
    triggerMutation.mutate({
      lahanId,
      durationSec,
    });
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString("id-ID", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    } catch {
      return "-";
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "-";
    }
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "selesai":
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">Selesai</Badge>;
      case "sedang_berjalan":
        return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100">Berjalan</Badge>;
      case "gagal":
        return <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100">Gagal</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const recentWaterings = wateringsData?.waterings || [];

  return (
    <>
      <PageMeta title="Kontrol Penyiraman" description="Kontrol pompa penyiraman secara manual" />
      <PageBreadcrumb pageTitle="Kontrol Penyiraman" />

      {successMessage && (
        <Alert className="mb-6 border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-900/20 dark:text-green-300">
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert className="mb-6 border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-900/20 dark:text-red-300">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Control Panel */}
        <div className="lg:col-span-2">
          <Card className="p-6">
            <h3 className="mb-6 text-lg font-semibold text-gray-900 dark:text-white">
              Kontrol Pompa Manual
            </h3>

            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Pilih Lahan
                </label>
                <Select value={lahanId} onValueChange={(value) => value && setLahanId(value)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih lahan..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lahan-1">Lahan 1</SelectItem>
                    <SelectItem value="lahan-2">Lahan 2</SelectItem>
                    <SelectItem value="lahan-3">Lahan 3</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Durasi Penyiraman (detik)
                </label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min="1"
                    max="3600"
                    value={durationSec}
                    onChange={(e) => setDurationSec(Number(e.target.value))}
                    className="flex-1"
                    placeholder="60"
                  />
                  <span className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                    {formatDuration(durationSec)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  Masukkan durasi antara 1 dan 3600 detik (1 jam maksimal)
                </p>
              </div>

              {lahanId && (
                <div className="mt-6 flex gap-3">
                  <Button
                    onClick={handleTriggerWatering}
                    disabled={triggerMutation.isPending || !lahanId}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
                  >
                    {triggerMutation.isPending ? (
                      <>
                        <Spinner className="mr-2 h-4 w-4" />
                        Memproses...
                      </>
                    ) : (
                      "Mulai Penyiraman"
                    )}
                  </Button>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Status Panel */}
        <div>
          <Card className="p-6">
            <h3 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
              Status Lahan
            </h3>

            {!lahanId ? (
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Pilih lahan untuk melihat status
              </p>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/50">
                  <p className="text-xs text-gray-600 dark:text-gray-400">Lahan Dipilih</p>
                  <p className="mt-1 text-lg font-semibold text-gray-900 dark:text-white">
                    {lahanId}
                  </p>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/50">
                  <p className="text-xs text-gray-600 dark:text-gray-400">Pompa Status</p>
                  <p className="mt-1 flex items-center gap-2">
                    <span className="inline-block h-2 w-2 rounded-full bg-gray-400 dark:bg-gray-500"></span>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Menunggu Perintah
                    </span>
                  </p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Recent Waterings */}
      {lahanId && (
        <Card className="mt-6 p-6">
          <h3 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
            Penyiraman Terbaru
          </h3>

          {wateringsLoading ? (
            <div className="flex flex-col items-center justify-center gap-4 py-8">
              <Spinner />
              <p className="text-sm text-gray-600 dark:text-gray-400">Memuat data...</p>
            </div>
          ) : recentWaterings.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Belum ada data penyiraman untuk lahan ini
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableCell isHeader>Tanggal</TableCell>
                    <TableCell isHeader>Waktu</TableCell>
                    <TableCell isHeader>Durasi</TableCell>
                    <TableCell isHeader>Kelembapan</TableCell>
                    <TableCell isHeader>Status</TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentWaterings.map((watering) => (
                    <TableRow key={watering.id}>
                      <TableCell className="font-medium">
                        {formatDate(watering.startedAt)}
                      </TableCell>
                      <TableCell>{formatTime(watering.startedAt)}</TableCell>
                      <TableCell>{formatDuration(watering.durationSec)}</TableCell>
                      <TableCell>
                        <span className="text-sm">
                          {watering.moistureBeforePct}% → {watering.moistureAfterPct}%
                        </span>
                      </TableCell>
                      <TableCell>{getStatusBadge(watering.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      )}

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Penyiraman Manual</DialogTitle>
            <DialogDescription>
              Anda akan memicu penyiraman untuk lahan <strong>{lahanId}</strong> selama{" "}
              <strong>{formatDuration(durationSec)}</strong>. Lanjutkan?
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-3 pt-4">
            <Button
              variant="ghost"
              onClick={() => setShowConfirmDialog(false)}
            >
              Batal
            </Button>
            <Button
              onClick={confirmTrigger}
              disabled={triggerMutation.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
            >
              {triggerMutation.isPending ? (
                <>
                  <Spinner className="mr-2 h-4 w-4" />
                  Memproses...
                </>
              ) : (
                "Konfirmasi"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
