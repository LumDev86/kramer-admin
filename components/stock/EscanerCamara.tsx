'use client';

import { useEffect, useRef, useState } from 'react';
import Modal from '@/components/ui/Modal';

interface Detector { detect: (fuente: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type DetectorCtor = new (opciones: { formats: string[] }) => Detector;

const getDetector = () => (globalThis as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;

// lo trae Chrome en Android; donde no está (iPhone, la PC) se usa el lector o el buscador
export const hayEscaner = () => !!getDetector() && !!navigator.mediaDevices?.getUserMedia;

export default function EscanerCamara({ onCodigo, onClose }: { onCodigo: (codigo: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const alLeer = useRef(onCodigo);
  useEffect(() => { alLeer.current = onCodigo; }, [onCodigo]);

  useEffect(() => {
    let activo = true;
    let timer: ReturnType<typeof setTimeout>;
    let camara: MediaStream | null = null;
    const apagar = () => camara?.getTracks().forEach((t) => t.stop());

    (async () => {
      try {
        const Detector = getDetector();
        if (!Detector) throw new Error('sin detector');
        camara = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!activo || !video.current) return apagar();
        video.current.srcObject = camara;
        await video.current.play();
        const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
        const mirar = async () => {
          if (!activo || !video.current) return;
          // un cuadro que no se pudo leer no corta: se prueba con el siguiente
          const codigos = await detector.detect(video.current).catch(() => []);
          if (!activo) return;
          if (codigos[0]?.rawValue) {
            activo = false;
            alLeer.current(codigos[0].rawValue);
            return;
          }
          timer = setTimeout(mirar, 200);
        };
        mirar();
      } catch {
        apagar();
        if (activo) setError('No se pudo usar la cámara. Revisá que el navegador tenga permiso, o buscá el producto por nombre.');
      }
    })();

    return () => { activo = false; clearTimeout(timer); apagar(); };
  }, []);

  return (
    <Modal size="sm" title="Escanear código" subtitle="Apuntá al código de barras del producto" onClose={onClose}>
      {error ? (
        <p role="alert" className="text-sm font-bold text-kr-orange-dark">{error}</p>
      ) : (
        <video ref={video} muted playsInline className="aspect-[4/3] w-full rounded-xl bg-kr-navy object-cover" />
      )}
    </Modal>
  );
}
