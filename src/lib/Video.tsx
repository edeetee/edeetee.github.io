import { CSSProperties, DetailedHTMLProps, VideoHTMLAttributes, useEffect, useRef, useState } from 'react'
import { MediaContainer } from './MediaContainer';
import ReactModal from 'react-modal';

interface VideoProps {
    style?: CSSProperties,
    src: string,
    muted?: boolean,
    onExitFullscreen?: () => void
}

export const Video = ({ style, src, muted, onExitFullscreen, ...props }: VideoProps & DetailedHTMLProps<VideoHTMLAttributes<HTMLVideoElement>, HTMLVideoElement>) => {

    const containerRef = useRef<HTMLDivElement>(null)
    const videoRef = useRef<HTMLVideoElement>(null)

    const unmutable = !muted ?? false;

    const [showMutedIcon, setShowMutedIcon] = useState(unmutable);
    const [isPlaying, setIsPlaying] = useState(false);

    const [fullscreen, setFullscreen] = useState(onExitFullscreen != undefined);

    const isBgVideo = onExitFullscreen == null && fullscreen;

    function setPlaying(shouldPlay: boolean) {
        if (isBgVideo && shouldPlay) {
            setPlaying(false)
            return;
        }
        const video = videoRef.current;

        if (!shouldPlay) {
            setShowMutedIcon(true)
            if (video != null) {
                video.muted = true;
                video.pause();
            }
            setIsPlaying(false);
            return;
        }

        if (video == null) {
            setIsPlaying(true);
            return;
        }

        const playPromise = video.play();
        if (playPromise) {
            playPromise
                .then(() => setIsPlaying(true))
                .catch(() => {
                    // Browsers only allow unmuted autoplay after a gesture; fall
                    // back to muted playback, which is always allowed.
                    video.muted = true;
                    const mutedPromise = video.play();
                    if (mutedPromise) {
                        mutedPromise
                            .then(() => setIsPlaying(true))
                            .catch(() => setIsPlaying(false));
                    }
                });
        } else {
            setIsPlaying(true);
        }
    }

    useEffect(() => {
        if (videoRef.current != null)
            videoRef.current.volume = 0.5;
    }, []);

    // Autoplay while the video is in view and pause when it scrolls away.
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        if (typeof IntersectionObserver === "undefined") {
            setPlaying(true);
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) {
                    setPlaying(true);
                } else {
                    setPlaying(false);
                }
            }
        }, { threshold: 0.3 });

        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    return <MediaContainer style={{ ...style }}
    >
        <div ref={containerRef} role='button' aria-label='video' style={{ cursor: 'pointer', position: 'relative', display: 'flex', width: '100%', height: '100%' }}
            onMouseOver={
                (e) => {
                    e.preventDefault()
                    if (!isPlaying) {
                        setPlaying(true)
                    }
                }
            }
            onClick={
                (e) => {
                    if (e.currentTarget) {
                        e.preventDefault()
                        if (unmutable && videoRef.current?.muted) {
                            videoRef.current.muted = false;
                            setShowMutedIcon(false)
                            if (isPlaying)
                                return;
                        }
                        setPlaying(!isPlaying)
                    }
                }
            }
        >
            {unmutable && <span role='button' aria-label='toggle audio' onClick={(e) => { e.preventDefault(); setShowMutedIcon(!showMutedIcon) }} className="material-symbols-outlined" style={{ position: 'absolute', color: 'white', fontSize: 32, zIndex: 1 }}>
                {showMutedIcon ? 'no_sound' : 'volume_up'}
            </span>}

            {!isPlaying && <span role='none' className="material-symbols-outlined" style={{
                fontSize: 64,
                position: 'absolute',
                color: 'white',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)'
            }}>
                play_circle
            </span>}

            <div onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setPlaying(false);
                return onExitFullscreen != null ? onExitFullscreen() : setFullscreen(true);
            }}>
                <span className="material-symbols-outlined" style={{
                    fontSize: 32,
                    position: 'absolute',
                    color: 'white',
                    bottom: '0',
                    right: '0',
                    zIndex: 1,
                    // cursor: 'zoom-in'
                    // transform: 'translate(-50%, -50%)'
                }}>fullscreen</span>
            </div>

            <video muted loop playsInline preload="none" ref={videoRef} src={src} style={{ width: '100%', height: '100%' }} {...props} > </video>

            {onExitFullscreen == null && <ReactModal isOpen={fullscreen} onRequestClose={() => setFullscreen(false)} style={{
                overlay: { backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 1000 },
            }}>
                <Video onExitFullscreen={() => setFullscreen(false)} src={src} style={{ objectFit: 'inherit', margin: 0 }} muted={muted} />
            </ReactModal>}

        </div>
    </MediaContainer>
}
