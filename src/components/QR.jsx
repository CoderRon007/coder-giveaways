import { useEffect, useState } from "react";
import QRCode from "qrcode";

// Always dark-on-white so phones scan it reliably in either theme.
export default function QR({ value, size = 200, className = "" }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#090B0B", light: "#FFFFFF" } }).then((s) => live && setSvg(s));
    return () => {
      live = false;
    };
  }, [value]);
  return <div className={`qr ${className}`} style={{ width: size, height: size }} role="img" aria-label={`QR code for ${value}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
