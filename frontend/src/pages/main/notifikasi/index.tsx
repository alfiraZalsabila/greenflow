import { useState } from "react";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type NotificationType = "kering_soil" | "pump_failure" | "sensor_error" | "manual_trigger" | "system_alert";
type NotificationSeverity = "info" | "warning" | "error";

interface Notifikasi {
  id: string;
  tipe: NotificationType;
  lahanId: string;
  perangkatId?: string;
  pesan: string;
  severity: NotificationSeverity;
  baca: boolean;
  dibuatPada: string;
}

export default function NotifikasiPage() {
  const [severityFilter, setSeverityFilter] = useState<NotificationSeverity | "all">("all");
  const queryClient = useQueryClient();

  // Fetch notifications with auto-refresh
  const { data: notifikasi = [] } = useSuspenseQuery({
    queryKey: ["notifikasi"],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append("limit", "50");
      const result = await api.get<{ notifikasi: Notifikasi[] }>(`/notifikasi?${params}`);
      return result.notifikasi || [];
    },
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  // Mutations
  const markAsReadMutation = useMutation({
    mutationFn: async (notifId: string) => {
      return api.put(`/notifikasi/${notifId}/baca`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifikasi"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (notifId: string) => {
      return api.delete(`/notifikasi/${notifId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifikasi"] });
    },
  });

  // Filter notifications
  const filtered = notifikasi.filter((n) => {
    if (severityFilter !== "all" && n.severity !== severityFilter) return false;
    return true;
  });

  // Count unread
  const unreadCount = notifikasi.filter((n) => !n.baca).length;

  const getSeverityBadge = (severity: NotificationSeverity) => {
    switch (severity) {
      case "info":
        return <Badge color="primary" size="sm">Info</Badge>;
      case "warning":
        return <Badge color="warning" size="sm">Peringatan</Badge>;
      case "error":
        return <Badge color="error" size="sm">Error</Badge>;
    }
  };

  const getTypeLabel = (tipe: NotificationType) => {
    switch (tipe) {
      case "kering_soil":
        return "Tanah Kering";
      case "pump_failure":
        return "Pompa Gagal";
      case "sensor_error":
        return "Error Sensor";
      case "manual_trigger":
        return "Trigger Manual";
      case "system_alert":
        return "Alert Sistem";
      default:
        return tipe;
    }
  };

  const getTypeIcon = (tipe: NotificationType) => {
    switch (tipe) {
      case "kering_soil":
        return "🌵";
      case "pump_failure":
        return "💧";
      case "sensor_error":
        return "📡";
      case "manual_trigger":
        return "👤";
      case "system_alert":
        return "⚙️";
      default:
        return "📢";
    }
  };

  return (
    <>
      <PageMeta title="Notifikasi" description="Lihat alert dan notifikasi sistem" />
      <PageBreadcrumb pageTitle="Notifikasi" />

      <div className="space-y-6">
        {/* Header with stats */}
        <Card className="p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h3 className="text-lg font-semibold">Notifikasi</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                Total: {notifikasi.length} | Belum dibaca: {unreadCount}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  // Mark all as read
                  notifikasi
                    .filter((n) => !n.baca)
                    .forEach((n) => markAsReadMutation.mutate(n.id));
                }}
                disabled={unreadCount === 0 || markAsReadMutation.isPending}
              >
                Tandai Semua Dibaca
              </Button>
            </div>
          </div>
        </Card>

        {/* Filters */}
        <Card className="p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-1">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Filter Severity
              </label>
              <div className="flex gap-2">
                {(["all", "info", "warning", "error"] as const).map((sev) => (
                  <button
                    key={sev}
                    onClick={() => setSeverityFilter(sev)}
                    className={`rounded px-3 py-2 text-sm font-medium transition-colors ${
                      severityFilter === sev
                        ? "bg-blue-500 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                    }`}
                  >
                    {sev === "all" ? "Semua" : sev === "info" ? "Info" : sev === "warning" ? "Peringatan" : "Error"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Notifications Table */}
        <Card className="p-0">
          <div className="flex flex-col gap-4 p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Daftar Notifikasi Sistem ({filtered.length})
            </h3>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 px-5 py-12 text-center">
              <div className="text-4xl">📭</div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Tidak ada notifikasi</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-y border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-white/3">
                    {["Tipe", "Pesan", "Severity", "Waktu", "Status", "Aksi"].map((label) => (
                      <th
                        key={label}
                        className="px-5 py-3 text-start text-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filtered.map((notif) => (
                    <tr
                      key={notif.id}
                      className={`hover:bg-gray-50/60 dark:hover:bg-white/2 ${
                        notif.baca ? "" : "bg-blue-50/50 dark:bg-blue-900/10"
                      }`}
                    >
                      <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white/90 whitespace-nowrap">
                        <span className="mr-2">{getTypeIcon(notif.tipe)}</span>
                        {getTypeLabel(notif.tipe)}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-300">
                        <p className="max-w-md">{notif.pesan}</p>
                        {notif.perangkatId && (
                          <p className="mt-0.5 text-xs text-gray-400 dark:text-gray-500">
                            Perangkat: {notif.perangkatId}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        {getSeverityBadge(notif.severity)}
                      </td>
                      <td className="px-5 py-4 text-sm whitespace-nowrap text-gray-600 dark:text-gray-300">
                        {new Date(notif.dibuatPada).toLocaleString("id-ID")}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        {notif.baca ? (
                          <Badge color="gray" size="sm">
                            Dibaca
                          </Badge>
                        ) : (
                          <Badge color="success" size="sm">
                            Baru
                          </Badge>
                        )}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          {!notif.baca && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => markAsReadMutation.mutate(notif.id)}
                              disabled={markAsReadMutation.isPending}
                            >
                              Baca
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-500/10"
                            onClick={() => deleteMutation.mutate(notif.id)}
                            disabled={deleteMutation.isPending}
                          >
                            Hapus
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-5 py-3 text-xs text-gray-500 sm:px-6 dark:border-gray-800 dark:text-gray-400">
            <span>{filtered.length} notifikasi ditampilkan</span>
            <span>Pembaruan otomatis aktif setiap 30 detik.</span>
          </div>
        </Card>
      </div>
    </>
  );
}
