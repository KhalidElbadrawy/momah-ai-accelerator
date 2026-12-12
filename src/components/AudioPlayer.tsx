// A small narration player: play or pause, a progress bar and the time. The script is shown
// beside it by the caller, so nothing is available by sound alone.
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.tsx';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function AudioPlayer({ src, label, dark = false }: { src: string; label: string; dark?: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setPlaying(false); setT(0); setFailed(false); }, [src]);
  const toggle = () => {
    const a = ref.current; if (!a) return;
    if (a.paused) a.play().catch(() => setFailed(true)); else a.pause();
  };
  return (
    <div className={dark ? 'player dark' : 'player'}>
      <audio ref={ref} src={src} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setT(0); }}
        onTimeUpdate={e => setT(e.currentTarget.currentTime)} onLoadedMetadata={e => setDur(e.currentTarget.duration)} onError={() => setFailed(true)} />
      <button type="button" className="player-btn" onClick={toggle} aria-label={playing ? `Pause: ${label}` : `Play: ${label}`} disabled={failed}>
        <Icon name={playing ? 'pause' : 'volume'} />
      </button>
      <div className="player-main">
        <span className="player-label">{failed ? 'The recording could not be played' : label}</span>
        <div className="player-bar" role="progressbar" aria-label="Playback position" aria-valuemin={0} aria-valuemax={Math.round(dur) || 1} aria-valuenow={Math.round(t)}>
          <i style={{ transform: `scaleX(${dur ? Math.min(1, t / dur) : 0})` }} />
        </div>
      </div>
      <span className="player-time">{clock(t)} / {dur ? clock(dur) : '0:00'}</span>
      {playing && <span className="player-eq" aria-hidden="true"><i /><i /><i /><i /></span>}
    </div>
  );
}
