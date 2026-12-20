import { CSSProperties, useState } from 'react'
import { MediaContainer } from './MediaContainer';
import ExportedImage from 'next-image-export-optimizer';
import { StaticImageData } from 'next/image';
import Modal from 'react-modal';

interface ImageProps {
    style?: CSSProperties,
    src: ImageModule,
    disableLink?: boolean,
    /** set on the first image(s) in view: skips lazy-loading so the browser fetches it immediately */
    priority?: boolean,
}

export const Image = ({ src, disableLink, priority }: ImageProps) => {
    const [modalIsOpen, setIsOpen] = useState(false);

    return <MediaContainer style={{ width: '100%', height: '100%' }}>
        {!disableLink ?
            <a onClick={() => setIsOpen(true)} style={{ width: '100%', height: '100%', cursor: 'zoom-in' }}>
                <BareImage src={src} priority={priority} />
            </a>
            : <BareImage src={src} priority={priority} />
        }
        <Modal isOpen={modalIsOpen}
            style={{
                overlay: { backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 1000 },
            }}
            contentElement={(p) => <div style={{ zIndex: 1000, display: 'flex', height: '100%', cursor: 'zoom-out' }} ><BareImage src={src} style={{ objectFit: 'contain' }} /></div>}
            onRequestClose={() => setIsOpen(false)}
            shouldCloseOnOverlayClick shouldCloseOnEsc>

        </Modal>
    </MediaContainer>
}

/**
 * The images sit in a column that is at most 1000px wide, so a phone only ever
 * needs about half of that. Passing a real `sizes` is what makes the generated
 * srcset useful: without it the browser assumes 100vw and picks a variant far
 * too large.
 */
const DEFAULT_SIZES = '(max-width: 700px) 92vw, (max-width: 1200px) 60vw, 760px';

/** `require()` of an image gives the module namespace, `import` gives the image */
type ImageModule = StaticImageData | { default: StaticImageData };

function unwrap(src: ImageModule): StaticImageData {
    return 'default' in src ? src.default : src;
}

export function BareImage({ src, style, priority = false, sizes = DEFAULT_SIZES }: {
    src: ImageModule,
    style?: CSSProperties,
    priority?: boolean,
    sizes?: string,
}) {
    return <ExportedImage alt='' src={unwrap(src)}
        style={{ objectFit: 'cover', width: '100%', height: '100%', ...style }}
        loading={priority ? undefined : 'lazy'}
        priority={priority}
        placeholder="empty"
        fill={false}
        // the optimized files only exist after `next build` + the optimizer step,
        // so `next dev` serves the original image instead of a 404
        unoptimized={process.env.NODE_ENV === 'development'}
        sizes={sizes} />;
}
