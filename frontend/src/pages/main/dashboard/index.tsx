import { useLahan, useDevices, useLatestReadings } from "@/hooks/use-dashboard";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BoltIcon, LeafIcon, LinkIcon, WaterDropIcon } from "@/icons";
import { Link } from "react-router";
import { useState, useMemo } from "react";

export default function DashboardPage() {
  const { data: lahanList = [], isLoading: lahanLoading } = useLahan();
  const [selectedLahan, setSelectedLahan] = useState<string | null>(null);

  // Set first lahan as default when loaded
  const lahanId = useMemo(() => {
    if (lahanList.length > 0 && !selectedLahan) {
      return lahanList[0].id;
    }
    return selectedLahan || lahanList[0]?.id;
  }, [lahanList, selectedLahan]);

  const { data: devices = [] } = useDevices(lahanId);

  // Get sensor for latest reading
  const sensor = useMemo(() => {
    return devices.find((d) => d.tipe === "sensor");
  }, [devices]);

  const { data: latestReading } = useLatestReadings(sensor?.id);

  // Count online devices
  const onlineCount = useMemo(() => {
    return devices.filter((d) => d.statusTerakhir?.online).length;
  }, [devices]);

  // Get latest moisture and pump status
  const moisture = latestReading?.moisturePct ?? null;
  const pumpState = latestReading?.pumpState ?? null;

  const stats = [
    {
      label: "Kelembapan tanah",
      value: moisture !== null ? `${moisture}%` : "—",
      hint: moisture !== null ? "Data terbaru" : "Menunggu data sensor",
      icon: LeafIcon,
      color: "text-green-600 dark:text-green-400",
    },
    {
      label: "Status pompa",
      value: pumpState ? pumpState : "—",
      hint: pumpState === "ON" ? "Pompa aktif" : pumpState === "OFF" ? "Pompa mati" : "—",
      icon: BoltIcon,
      color: pumpState === "ON" ? "text-orange-600 dark:text-orange-400" : "text-gray-600 dark:text-gray-400",
    },
    {
      label: "Perangkat online",
      value: `${onlineCount} / ${devices.length}`,
      hint: onlineCount > 0 ? "Terhubung" : "Tidak ada perangkat online",
      icon: LinkIcon,
      color: onlineCount > 0 ? "text-blue-600 dark:text-blue-400" : "text-red-600 dark:text-red-400",
    },
  ];

  if (lahanLoading) {
    return (
      <div>
        <PageMeta
          title="Dashboard | GREENFLOW"
          description="Ringkasan kondisi lahan, status pompa, dan aktivitas penyiraman GREENFLOW."
        />
        <PageBreadcrumb pageTitle="Dashboard" />
        <div className="flex items-center justify-center py-12">
          <p className="text-gray-500">Memuat data...</p>
        </div>
      </div>
    );
  }

  const currentLahan = lahanList.find((l) => l.id === lahanId);

  return (
    <div className="space-y-6">
      <PageMeta
        title="Dashboard | GREENFLOW"
        description="Ringkasan kondisi lahan, status pompa, dan aktivitas penyiraman GREENFLOW."
      />
      <PageBreadcrumb pageTitle="Dashboard" />

      {/* Lahan selector */}
      {lahanList.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Pilih Lahan</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {lahanList.map((lahan) => (
                <Button
                  key={lahan.id}
                  variant={lahanId === lahan.id ? "default" : "ghost"}
                  size="sm"
                  nativeButton
                  onClick={() => setSelectedLahan(lahan.id)}
                >
                  {lahan.nama}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card key={stat.label}>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {stat.label}
                  </p>
                  <CardTitle className="mt-2 mb-0 text-3xl font-semibold">
                    {stat.value}
                  </CardTitle>
                </div>
                <span
                  className={`flex size-10 items-center justify-center rounded-lg bg-opacity-15 ${stat.color.replace(
                    "text-",
                    "bg-"
                  )} ${stat.color}`}
                >
                  <Icon className="size-5" />
                </span>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {stat.hint}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Current lahan info */}
      {currentLahan && (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <Badge
                  variant="light"
                  color={currentLahan.status === "aktif" ? "success" : "warning"}
                  size="sm"
                >
                  {currentLahan.status === "aktif" ? "Aktif" : "Nonaktif"}
                </Badge>
                <CardTitle className="text-title-sm mt-2">
                  {currentLahan.nama}
                </CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {currentLahan.lokasi}
            </p>
            <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
              <div>
                <p className="text-gray-500 dark:text-gray-400">Luas</p>
                <p className="font-medium">
                  {currentLahan.luasM2 ? `${currentLahan.luasM2} m²` : "—"}
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Ambang Kering</p>
                <p className="font-medium">{currentLahan.parameter.ambangKering}%</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Ambang Cukup</p>
                <p className="font-medium">{currentLahan.parameter.ambangCukup}%</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">
                  Interval Pembacaan
                </p>
                <p className="font-medium">
                  {Math.round(currentLahan.parameter.intervalSec / 60)} menit
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Devices grid */}
      {devices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-title-sm">Perangkat ({devices.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {devices.map((device) => (
                <div
                  key={device.id}
                  className="flex items-center justify-between rounded-lg border border-gray-200 p-4 dark:border-gray-700"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{device.nama}</p>
                      <Badge variant="light" color="gray" size="sm">
                        {device.tipe}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {device.id}
                    </p>

                    {/* Show sensor data if pengendali */}
                    {device.tipe === "pengendali" &&
                      device.statusTerakhir?.moisturePct !== undefined && (
                        <div className="mt-2 flex gap-4 text-xs">
                          <span>
                            💧 {device.statusTerakhir.moisturePct}% kelembapan
                          </span>
                        </div>
                      )}
                  </div>
                  <div className="flex items-center gap-2">
                    {device.statusTerakhir?.online !== undefined && (
                      <Badge
                        variant="light"
                        color={device.statusTerakhir.online ? "success" : "error"}
                        size="sm"
                      >
                        {device.statusTerakhir.online ? "Online" : "Offline"}
                      </Badge>
                    )}
                    {device.status === "aktif" && (
                      <Badge variant="light" color="success" size="sm">
                        Aktif
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-title-sm">
              <WaterDropIcon className="size-5" />
              Riwayat Penyiraman
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Lihat semua event penyiraman otomatis dan manual untuk lahan ini.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              nativeButton={false}
              render={<Link to="/penyiraman" />}
            >
              Buka Riwayat
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-title-sm">
              <BoltIcon className="size-5" />
              Kontrol Manual
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Kontrol pompa secara manual untuk keperluan khusus.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              nativeButton={false}
              render={<Link to="/kontrol-penyiraman" />}
            >
              Buka Kontrol
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Info box */}
      <Card className="border-l-4 border-l-green-500">
        <CardHeader>
          <CardTitle className="text-title-sm">
            💚 Sistem Irigasi Otomatis GREENFLOW
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            Dashboard menampilkan status real-time kelembapan tanah, kontrol pompa
            otomatis berdasarkan logika fuzzy Sugeno, dan riwayat lengkap penyiraman.
            Sistem akan secara otomatis menyiram lahan ketika sensor mendeteksi tanah
            mulai kering sesuai threshold yang telah dikonfigurasi.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
