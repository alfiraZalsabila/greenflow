import { PlaceholderPage } from "@/components/shared/placeholder-page";

export default function KalibrasiPage() {
  return (
    <PlaceholderPage
      title="Kalibrasi Sensor"
      description="Simpan nilai ADC tanah kering dan tanah basah untuk setiap sensor. Nilai kalibrasi dikirim ke ESP32 untuk konversi ke persen."
      reference="FR-56"
    />
  );
}
