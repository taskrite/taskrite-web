import React from 'react';
import { useI18n } from '@/context/LanguageContext';

/** A view attaches/detaches only. The application manager exclusively owns track lifetime. */
export function CallMedia({
  stream,
  label,
  local = false,
  interrupted = false,
}: {
  stream: MediaStream | null;
  label: string;
  local?: boolean;
  interrupted?: boolean;
}) {
  const ref = React.useRef<HTMLVideoElement>(null);
  const { locale } = useI18n();
  const [playing, setPlaying] = React.useState(false);
  React.useEffect(() => {
    const video = ref.current;
    setPlaying(false);
    if (!video) return;
    video.srcObject = stream;
    if (stream) void video.play().catch(() => {});
    return () => {
      video.srcObject = null;
    }; // Never stop shared tracks on route/UI unmount.
  }, [stream]);
  return (
    <div className={`tr-call-media ${local ? 'is-local' : ''} ${interrupted ? 'is-interrupted' : ''}`}>
      <video
        ref={ref}
        autoPlay
        playsInline
        muted
        aria-label={label}
        onPlaying={() => setPlaying(Boolean(ref.current?.videoWidth))}
        onWaiting={() => setPlaying(false)}
        onError={() => setPlaying(false)}
      />
      {(!playing || interrupted) && (
        <span className="tr-call-media-wait" role="status">
          {interrupted
            ? locale === 'tr'
              ? 'Görüntü bağlantısı yeniden kuruluyor…'
              : 'Video reconnecting…'
            : locale === 'tr'
              ? 'Görüntü bekleniyor…'
              : 'Waiting for video…'}
        </span>
      )}
    </div>
  );
}
