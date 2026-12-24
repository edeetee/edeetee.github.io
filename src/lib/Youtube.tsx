"use client";

import { CSSProperties, useState } from "react"
import { MediaContainer } from "./MediaContainer"

interface YoutubeParams {
    style?: CSSProperties,
    embedId: string
}

export const Youtube = ({ embedId, style }: YoutubeParams) => {
    const [loaded, setLoaded] = useState(false);

    return <MediaContainer style={{
        position: "relative",
        aspectRatio: '16/9',
        ...style
    }}>
        {loaded ? (
            <iframe
                style={{
                    height: "100%",
                    width: "100%",
                    border: 0,
                }}
                src={`https://www.youtube.com/embed/${embedId}?autoplay=1`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title="Embedded youtube"
            />
        ) : (
            <button
                type="button"
                aria-label="Play video"
                onClick={() => setLoaded(true)}
                style={{
                    display: 'block',
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    padding: 0,
                    border: 0,
                    background: '#000',
                    cursor: 'pointer',
                }}
            >
                <img
                    src={`https://i.ytimg.com/vi/${embedId}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <span
                    aria-hidden="true"
                    style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: 64,
                        height: 64,
                        borderRadius: '50%',
                        background: 'rgba(0, 0, 0, 0.65)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <svg viewBox="0 0 24 24" width="32" height="32" fill="white">
                        <path d="M8 5v14l11-7z" />
                    </svg>
                </span>
            </button>
        )}
    </MediaContainer>
}
