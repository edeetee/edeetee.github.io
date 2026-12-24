import { CSSProperties, DetailedHTMLProps, VideoHTMLAttributes, useEffect, useRef, useState } from 'react'
import { MediaContainer } from './MediaContainer';
import ReactModal from 'react-modal';

export interface VideoPlaybackState {
    currentTime: number;
    muted: boolean;
    playing: boolean;
}

interface VideoProps {
    style?: CSSProperties,
    src: string,
    muted?: boolean,
    onExitFullscreen?: () => void,
    /** used when opening the fullscreen copy so it continues the same playback */
    initialTime?: number,
    initialMuted?: boolean,
    initialPlaying?: boolean,
    autoPlayInView?: boolean,
    onPlaybackStateChange?: (state: VideoPlaybackState) => void,
}

export const Video = ({
    style,
    src,
    muted,
    onExitFullscreen,
    initialTime,
    initialMuted,
    initialPlaying,
    autoPlayInView = true,
    onPlaybackStateChange,
    ...props
}: VideoProps & DetailedHTMLProps<VideoHTMLAttributes<HTMLVideoElement>, HTMLVideoElement>) => {

    const containerRef = useRef<HTMLDivElement>(null)
    const videoRef = useRef<HTMLVideoElement>(null)
    const wantPlaying = useRef(false)

    const unmutable = !muted ?? false;

    const [showMutedIcon, setShowMutedIcon] = useState(initialMuted !== undefined ? initialMuted : unmutable);
    const [isPlaying, setIsPlaying] = useState(false);

    const [fullscreen, setFullscreen] = useState(false);
    const [nativeFullscreen, setNativeFullscreen] = useState(false);
    const frozenAfterFullscreenRef = useRef(false);
    const lastProgressRef = useRef(0);
    const modalOpenRef = useRef(false);
    const modalStartRef = useRef<VideoPlaybackState | null>(null);
    const modalPlaybackRef = useRef<VideoPlaybackState | null>(null);

    function reportPlaybackState() {
        const video = videoRef.current;
        if (!video) return;
        onPlaybackStateChange?.({
            currentTime: video.currentTime,
            muted: video.muted,
            playing: !video.paused,
        });
    }

    function setPlaying(shouldPlay: boolean) {
        const video = videoRef.current;

        // While the fullscreen modal is open, keep the underlying inline
        // player paused even if its IntersectionObserver fires.
        if (onExitFullscreen == null && modalOpenRef.current && shouldPlay) {
            wantPlaying.current = false;
            if (video != null) video.pause();
            setIsPlaying(false);
            return;
        }

        wantPlaying.current = shouldPlay;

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

        if (initialMuted !== undefined) {
            video.muted = initialMuted;
            setShowMutedIcon(initialMuted);
        }

        if (initialTime !== undefined && initialTime > 0) {
            const seek = () => {
                try {
                    video.currentTime = initialTime;
                } catch {
                    // metadata may not be ready yet; the loadedmetadata listener retries
                }
            };
            seek();
            if (video.readyState < 1) {
                video.addEventListener('loadedmetadata', seek, { once: true });
            }
        }

        // Keep the play icon in sync with reality (autoplay can be interrupted
        // by the browser, scrolling, or decode limits).
        const onProgress = () => { lastProgressRef.current = performance.now(); };
        const onPlay = () => { onProgress(); setIsPlaying(true); reportPlaybackState(); };
        const onPause = () => { setIsPlaying(false); reportPlaybackState(); };
        const onError = () => {
            wantPlaying.current = false;
            setIsPlaying(false);
            reportPlaybackState();
        };
        const onTimeUpdate = () => { onProgress(); reportPlaybackState(); };
        video.addEventListener('play', onPlay);
        video.addEventListener('pause', onPause);
        video.addEventListener('error', onError);
        video.addEventListener('timeupdate', onTimeUpdate);

        const onFullscreenChange = () => {
            setNativeFullscreen(document.fullscreenElement === containerRef.current);
        };
        document.addEventListener('fullscreenchange', onFullscreenChange);
        const onWebkitEndFullscreen = () => {
            setNativeFullscreen(false);
            // iOS can leave the inline element reporting paused=false while its
            // frames are frozen after native fullscreen. Pause + play re-seats
            // playback; the frozen flag also lets the first tap recover even
            // if this resume attempt is rejected.
            frozenAfterFullscreenRef.current = true;
            const startedAt = video.currentTime;
            window.setTimeout(() => {
                const current = videoRef.current;
                if (!current) return;
                if (!current.paused && Math.abs(current.currentTime - startedAt) > 0.05) {
                    frozenAfterFullscreenRef.current = false;
                }
            }, 500);

            if (video.paused) {
                setIsPlaying(false);
                return;
            }
            video.pause();
            const playPromise = video.play();
            if (playPromise) {
                playPromise
                    .then(() => {
                        setIsPlaying(!video.paused);
                        lastProgressRef.current = performance.now();
                    })
                    .catch(() => {
                        video.muted = true;
                        setShowMutedIcon(true);
                        const retry = video.play();
                        if (retry) {
                            retry
                                .then(() => {
                                    setIsPlaying(!video.paused);
                                    lastProgressRef.current = performance.now();
                                })
                                .catch(() => setIsPlaying(false));
                        } else {
                            setIsPlaying(false);
                        }
                    });
            } else {
                setIsPlaying(!video.paused);
            }
        };
        const onWebkitBeginFullscreen = () => {
            frozenAfterFullscreenRef.current = false;
            setNativeFullscreen(true);
        };
        video.addEventListener('webkitendfullscreen', onWebkitEndFullscreen);
        video.addEventListener('webkitbeginfullscreen', onWebkitBeginFullscreen);

        if (initialPlaying) {
            if (initialTime !== undefined && initialTime > 0 && video.readyState < 1) {
                const start = () => {
                    try {
                        video.currentTime = initialTime;
                    } catch {
                        // ignore
                    }
                    setPlaying(true);
                };
                video.addEventListener('loadedmetadata', start, { once: true });
            } else {
                setPlaying(true);
            }
        }

        return () => {
            video.removeEventListener('play', onPlay);
            video.removeEventListener('pause', onPause);
            video.removeEventListener('error', onError);
            video.removeEventListener('timeupdate', onTimeUpdate);
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            video.removeEventListener('webkitendfullscreen', onWebkitEndFullscreen);
            video.removeEventListener('webkitbeginfullscreen', onWebkitBeginFullscreen);
        }
    }, []);

    // Autoplay while the video is in view and pause when it scrolls away.
    useEffect(() => {
        if (!autoPlayInView) return;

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

        // iOS can report paused=false after leaving native fullscreen while the
        // inline element is actually frozen. A stale progress timestamp means
        // the first tap should restart playback instead of toggling pause.
        const looksFrozen = !!video && !video.paused && (
            frozenAfterFullscreenRef.current
            || performance.now() - lastProgressRef.current > 500
        );
        if (video && looksFrozen) {
            frozenAfterFullscreenRef.current = false;
            video.pause();
            if (unmutable && video.muted) {
                video.muted = false;
                setShowMutedIcon(false);
            }
            setPlaying(true);
            return;
        }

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

    function toggleFullscreen() {
        const container = containerRef.current;
        const video = videoRef.current;
        if (!container || !video) return;

        if (document.fullscreenElement === container) {
            if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => undefined);
            }
            return;
        }

        const webkitVideo = video as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
            || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

        // iPhone/iPad: native video fullscreen uses the exact same element, so
        // there is no second load and playback continues seamlessly.
        if (isIOS && typeof webkitVideo.webkitEnterFullscreen === 'function') {
            webkitVideo.webkitEnterFullscreen();
            setNativeFullscreen(true);
            return;
        }

        if (typeof container.requestFullscreen === 'function') {
            container.requestFullscreen()
                .then(() => setNativeFullscreen(true))
                .catch(() => {
                    if (typeof webkitVideo.webkitEnterFullscreen === 'function') {
                        webkitVideo.webkitEnterFullscreen();
                        setNativeFullscreen(true);
                    } else {
                        openFullscreen();
                    }
                });
            return;
        }

        if (typeof webkitVideo.webkitEnterFullscreen === 'function') {
            webkitVideo.webkitEnterFullscreen();
            setNativeFullscreen(true);
            return;
        }

        // Fallback for browsers without a fullscreen API: the modal copy
        // resumes from the preserved timestamp.
        openFullscreen();
    }

    function openFullscreen() {
        const video = videoRef.current;
        const state: VideoPlaybackState = {
            currentTime: video ? video.currentTime : 0,
            muted: video ? video.muted : true,
            playing: video ? !video.paused : isPlaying,
        };
        modalStartRef.current = state;
        modalPlaybackRef.current = state;
        modalOpenRef.current = true;
        setFullscreen(true);
        setPlaying(false);
    }

    function closeFullscreen() {
        const last = modalPlaybackRef.current ?? modalStartRef.current;
        modalOpenRef.current = false;
        setFullscreen(false);

        const video = videoRef.current;
        if (video && last) {
            const restore = () => {
                try {
                    video.currentTime = last.currentTime;
                } catch {
                    // ignore seek failure if metadata is unavailable
                }
                if (last.playing) {
                    video.muted = last.muted;
                    setShowMutedIcon(last.muted);
                    setPlaying(true);
                } else {
                    setPlaying(false);
                    video.muted = last.muted;
                    setShowMutedIcon(last.muted);
                }
            };
            if (video.readyState >= 1) {
                restore();
            } else {
                video.addEventListener('loadedmetadata', restore, { once: true });
            }
        }
        modalPlaybackRef.current = null;
    }

    return <MediaContainer style={{ ...style }}
    >
        <div ref={containerRef} className="video-player" role='button' aria-label='video' style={{ cursor: 'pointer', position: 'relative', display: 'flex', width: '100%', height: '100%' }}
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
                    reportPlaybackState();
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
                if (onExitFullscreen != null) {
                    reportPlaybackState();
                    onExitFullscreen();
                    return;
                }
                toggleFullscreen();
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
                }}>{nativeFullscreen ? 'fullscreen_exit' : 'fullscreen'}</span>
            </div>

            <video muted loop playsInline preload="metadata" ref={videoRef} src={src} style={{ width: '100%', height: '100%' }} {...props} > </video>

            {onExitFullscreen == null && <ReactModal isOpen={fullscreen} onRequestClose={closeFullscreen} style={{
                overlay: { backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 1000 },
            }}>
                <Video
                    onExitFullscreen={closeFullscreen}
                    src={src}
                    style={{ objectFit: 'inherit', margin: 0 }}
                    muted={muted}
                    initialTime={modalStartRef.current?.currentTime ?? 0}
                    initialMuted={modalStartRef.current?.muted ?? true}
                    initialPlaying={modalStartRef.current?.playing ?? true}
                    autoPlayInView={false}
                    onPlaybackStateChange={(state) => { modalPlaybackRef.current = state; }}
                />
            </ReactModal>}

        </div>
    </MediaContainer>
}
