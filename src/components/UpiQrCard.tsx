"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

type UpiQrCardProps = {
  upiId: string;
  payeeName: string;
  amount?: number;
  note?: string;
  customQrUrl?: string | null;
};

export function buildUpiUri({
  upiId,
  payeeName,
  amount,
  note,
}: {
  upiId: string;
  payeeName: string;
  amount?: number;
  note?: string;
}) {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim() || "UNWRITTEN BATTLE",
    cu: "INR",
  });
  if (amount && amount > 0) {
    params.set("am", String(amount));
  }
  if (note) {
    params.set("tn", note.slice(0, 60));
  }
  return `upi://pay?${params.toString()}`;
}

export function UpiQrCard({
  upiId,
  payeeName,
  amount,
  note,
  customQrUrl,
}: UpiQrCardProps) {
  const [generatedQr, setGeneratedQr] = useState<string>("");
  const [showCustom, setShowCustom] = useState(false);

  const cleanUpi = upiId.trim();
  const upiUri = cleanUpi
    ? buildUpiUri({ upiId: cleanUpi, payeeName, amount, note })
    : "";

  useEffect(() => {
    let active = true;
    if (!upiUri) return;

    QRCode.toDataURL(upiUri, {
      width: 260,
      margin: 2,
      color: {
        dark: "#090914",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setGeneratedQr(url);
      })
      .catch(() => {
        if (active) setGeneratedQr("");
      });

    return () => {
      active = false;
    };
  }, [upiUri]);

  const activeQr =
    customQrUrl && (showCustom || !cleanUpi)
      ? customQrUrl
      : cleanUpi
        ? generatedQr
        : customQrUrl || "";

  if (!activeQr) return null;

  return (
    <div className="flex flex-col items-center gap-3 bg-[#090914] border border-amber-400/30 rounded-2xl p-5">
      <div className="bg-white p-2.5 rounded-2xl shadow-lg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeQr}
          alt="UPI Payment QR Code"
          className="w-48 h-48 object-contain"
        />
      </div>

      <div className="text-center space-y-1">
        <p className="text-xs font-bold text-white">
          Scan with GPay, PhonePe, Paytm or any UPI App
        </p>
        {amount && amount > 0 ? (
          <p className="text-xs text-amber-300 font-semibold">
            Amount: ₹{amount} • {payeeName || "UNWRITTEN BATTLE"}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <a
          href={activeQr}
          download={`unwritten-battle-upi-qr-${amount || "pay"}.png`}
          className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition"
        >
          Save QR Image
        </a>

        {customQrUrl && cleanUpi && (
          <button
            type="button"
            onClick={() => setShowCustom((v) => !v)}
            className="px-3.5 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/35 text-xs font-bold text-purple-200 transition"
          >
            {showCustom ? "Switch to Amount-Locked QR" : "Show Uploaded QR"}
          </button>
        )}
      </div>
    </div>
  );
}
