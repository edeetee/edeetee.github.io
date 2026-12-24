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
    const wantPlaying = useRef(false)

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

        wantPlaying.current = shouldPlay;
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

        // Safari/iOS may reject a play() while the previous attempt is still
        // settling, so only start from an actually-paused element.
        if (!video.paused) {
            setIsPlaying(true);
            return;
        }

        let playPromise: Promise<void> | undefined;
        try {
            playPromise = video.play();
        } catch {
            playPromise = undefined;
        }

        if (playPromise) {
            playPromise
                .then(() => {
                    if (wantPlaying.current && videoRef.current && !videoRef.current.paused) {
                        setIsPlaying(true);
                    }
                })
                .catch(() => {
                    if (!wantPlaying.current || !videoRef.current) return;
                    // Browsers only allow unmuted autoplay after a gesture; fall
                    // back to muted playback, which is always allowed.
                    const retryVideo = videoRef.current;
                    retryVideo.muted = true;
                    setShowMutedIcon(true);
                    const mutedPromise = retryVideo.play();
                    if (mutedPromise) {
                        mutedPromise
                            .then(() => {
                                if (wantPlaying.current && videoRef.current && !videoRef.current.paused) {
                                    setIsPlaying(true);
                                }
                            })
                            .catch(() => {
                                if (wantPlaying.current) setIsPlaying(false);
                            });
                    }
                });
        } else if (wantPlaying.current) {
            setIsPlaying(true);
        }
    }

    useEffect(() => {
        const video = videoRef.current;
        if (video == null) return;
        video.volume = 0.5;

        // Keep the play icon in sync with reality (autoplay can be interrupted
        // by the browser, scrolling, or decode limits).
        const onPlay = () => setIsPlaying(true);
        const onPause = () => setIsPlaying(false);
        const onError = () => {
            wantPlaying.current = false;
            setIsPlaying(false);
        };
        video.addEventListener('play', onPlay);
        video.addEventListener('pause', onPause);
        video.addEventListener('error', onError);
        return () => {
            video.removeEventListener('play', onPlay);
            video.removeEventListener('pause', onPause);
            video.removeEventListener('error', onError);
        };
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

    function onVideoClick(e: React.MouseEvent<HTMLDivElement>) {
        e.preventDefault();
        const video = videoRef.current;

        if (video && !video.paused) {
            if (unmutable && video.muted) {
                video.muted = false;
                setShowMutedIcon(false);
                return;
            }
            setPlaying(false);
            return;
        }

        // Video is paused (or not loaded yet): a real click is a user gesture,
        // so unmute it and try playback immediately. This also retries videos
        // whose autoplay was interrupted by the browser.
        if (unmutable && video) {
            video.muted = false;
            setShowMutedIcon(false);
        }
        setPlaying(true);
    }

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
            onClick={onVideoClick}
        >
            {unmutable && <span role='button' aria-label='toggle audio' onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const video = videoRef.current;
                if (video) {
                    const nextMuted = !video.muted;
                    video.muted = nextMuted;
                    setShowMutedIcon(nextMuted);
                } else {
                    setShowMutedIcon(!showMutedIcon);
                }
            }} className="material-symbols-outlined" style={{ position: 'absolute', color: 'white', fontSize: 32, zIndex: 1 }}>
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

            <video muted loop playsInline preload="metadata" ref={videoRef} src={src} style={{ width: '100%', height: '100%' }} {...props} > </video>

            {onExitFullscreen == null && <ReactModal isOpen={fullscreen} onRequestClose={() => setFullscreen(false)} style={{
                overlay: { backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 1000 },
            }}>
                <Video onExitFullscreen={() => setFullscreen(false)} src={src} style={{ objectFit: 'inherit', margin: 0 }} muted={muted} />
            </ReactModal>}

        </div>
    </MediaContainer>
}
