
import { Separator } from './separator'
import React, { CSSProperties, DetailedHTMLProps, HTMLAttributes, useEffect, useRef, useState } from 'react'
import { Expandable } from './expandable'
import { PortfolioItem } from './PortfolioItem'
import { LazyMount } from './LazyMount'

export enum PortfolioTag {
    Creative,
    Assistive,
    Visuals
}

/**
 * 
 * @param year actual year
 * @param month 1-12
 * @param day 1-31
 * @returns Date
 */
export function date(year: number, month?: number, day?: number) {
    return new Date(year, (month ?? 1) - 1, day ?? 1)
}

export const centeredFlexStyle: CSSProperties = { display: 'flex', flexDirection: 'row', alignItems: 'start', flexWrap: 'wrap', justifyContent: 'space-around' }

const titleStyle: CSSProperties = {
    // borderLeft: "solid",
    // borderWidth: 8,
    // // borderColor: "rgba(.5,.5,.5,0.5)",
    // borderRadius: 0,
    margin: 0,
    position: 'relative',
};

export const RenderPortfolioItem: React.FC<{ item: PortfolioItem }> = ({ item }) => {
    const mediaRowRef = useRef<HTMLDivElement>(null);

    const media = item.images?.map((image, i) => <div key={i} style={{ width: '100%', height: '100%', justifySelf: 'end' }} >{image}</div>)
    const mediaCount = media?.length ?? 0;

    // No manual expander: use the roomier layout when the media fits within
    // two rows, otherwise use the compact square grid.
    const [expanded, setExpanded] = useState(mediaCount > 0 && mediaCount <= 4);

    useEffect(() => {
        if (mediaCount === 0) return;
        const row = mediaRowRef.current;
        if (!row) return;

        const update = () => {
            const width = row.clientWidth;
            if (!width) return;
            const itemOuterWidth = Math.max(128, width * 0.45) + 16; // 16 = left + right margin
            const perRow = Math.max(1, Math.floor(width / itemOuterWidth));
            const rows = Math.ceil(mediaCount / perRow);
            setExpanded(rows <= 2);
        };

        update();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', update);
            return () => window.removeEventListener('resize', update);
        }
        const observer = new ResizeObserver(update);
        observer.observe(row);
        return () => observer.disconnect();
    }, [mediaCount]);

    const yearStr = item.date.getFullYear().toString().substring(2);

    const header = <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
        <h1 style={titleStyle}>
            {item.title}
            <div style={{
                transform: 'translate(-1.5em, -.75em)',
                position: 'absolute',
                right: '-1.5em',
                top: '.5em',
                fontWeight: 'bold',
                fontStyle: 'italic',
                fontSize: 16,
                verticalAlign: 'center',
                width: 0,
                height: 0,
            }}>'{yearStr}</div>
        </h1>
    </div>;

    return <div style={{ position: 'relative', marginTop: '8vh' }}>
        {header}

        <div style={{ display: 'flex', flexDirection: 'column' }}>{item.content}</div>
        <div ref={mediaRowRef} style={{ display: 'flex', flexDirection: 'row', alignItems: 'start', flexWrap: 'wrap' }}>
            {media?.map((m, i) => <div key={i} style={{ width: expanded ? '45%' : '30%', minWidth: 128, aspectRatio: expanded ? 'initial' : '1', margin: 8 }}>
                <LazyMount fallback={expanded ? <div style={{ width: '100%', minHeight: 200 }} /> : null}>
                    {m}
                </LazyMount>
            </div>)}
        </div>
    </div>
}

export const RenderPortfolio = (items: PortfolioItem[]) => {
    return <div>
        {items.map((item, i) => <RenderPortfolioItem key={i} item={item} />)}
    </div>
}