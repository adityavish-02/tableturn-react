import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

/**
 * Generates an inline SVG QR code pointing to the guest's live wait page (`/guest?code=...`).
 */
export default function GuestQr({ code, size = 112 }) {
  const [svgMarkup, setSvgMarkup] = useState('');
  const guestUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/guest?code=${encodeURIComponent(code)}`
      : `/guest?code=${encodeURIComponent(code)}`;

  useEffect(() => {
    let active = true;
    if (!code) return undefined;
    QRCode.toString(guestUrl, { type: 'svg', width: size, margin: 1 })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });
    return () => {
      active = false;
    };
  }, [code, guestUrl, size]);

  if (!code || !svgMarkup) return null;

  return (
    <div className="guest-qr" aria-label={`QR code for guest code ${code}`}>
      <div className="guest-qr-svg" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
      <span className="guest-qr-caption mono">Scan for live wait · {code}</span>
    </div>
  );
}
