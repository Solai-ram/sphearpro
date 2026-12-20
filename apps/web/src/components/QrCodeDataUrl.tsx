import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCodeDataUrl({
  value,
  size = 192,
  alt = 'Authenticator QR code',
}: {
  value: string;
  size?: number;
  alt?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, { width: size, margin: 2 })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc(null);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        className="rounded-xl border border-slate-700 bg-white/90 flex items-center justify-center text-xs text-slate-500"
        style={{ width: size, height: size }}
      >
        Generating QR…
      </div>
    );
  }

  return (
    <img
      src={src}
      width={size}
      height={size}
      alt={alt}
      className="rounded-xl border border-slate-700 bg-white p-1.5"
    />
  );
}

