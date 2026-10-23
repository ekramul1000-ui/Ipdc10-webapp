import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { ScanLine, Camera, CameraOff } from 'lucide-react';
import { toast } from 'sonner';

// Reads a QR/barcode encoding a registration id and calls onCode(value).
export default function AttendanceScanner({ open, onClose, onCode }) {
  const [manual, setManual] = useState('');
  const [scanning, setScanning] = useState(false);
  const [supported, setSupported] = useState(true);
  const videoRef = useRef(null);
  const rafRef = useRef(null);
  const runningRef = useRef(false);

  useEffect(() => {
    setSupported(typeof window !== 'undefined' && 'BarcodeDetector' in window);
  }, []);

  useEffect(() => {
    if (!open) { stopCamera(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const stopCamera = () => {
    runningRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    const stream = videoRef.current?.srcObject;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  };

  const startCamera = async () => {
    if (!('BarcodeDetector' in window)) { toast.error('Barcode scanning is not supported on this device'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);
      runningRef.current = true;
      const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_39', 'code_128', 'ean_13', 'upc_a'] });
      const tick = async () => {
        if (!runningRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes && codes.length) {
            handleCode(codes[0].rawValue);
            return;
          }
        } catch { /* ignore frame errors */ }
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      toast.error('Camera access denied');
    }
  };

  const handleCode = (value) => {
    stopCamera();
    onCode(value);
  };

  const submitManual = () => {
    if (!manual.trim()) return;
    handleCode(manual.trim());
    setManual('');
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) stopCamera(); onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Scan to Check In</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Scan a participant's name tag QR code, or enter the code manually.</p>
        <div className="rounded-lg bg-black/95 p-2">
          <video ref={videoRef} className="mx-auto h-48 w-full rounded object-contain" playsInline muted />
        </div>
        {!supported && <p className="text-xs text-amber-600">Camera scanning isn't supported in this browser — use manual entry below.</p>}
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Manual code</label>
          <div className="flex gap-2">
            <Input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Enter code" onKeyDown={(e) => e.key === 'Enter' && submitManual()} />
            <Button onClick={submitManual}>Check In</Button>
          </div>
        </div>
        <DialogFooter className="sm:justify-between">
          {scanning
            ? <Button variant="outline" onClick={stopCamera} className="gap-2"><CameraOff size={15} /> Stop</Button>
            : <Button onClick={startCamera} disabled={!supported} className="gap-2"><Camera size={15} /> Start Camera</Button>}
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}