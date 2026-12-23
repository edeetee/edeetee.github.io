import { useCallback, useEffect, useRef, useState } from "react";
import styles from './index.module.css'

interface PageSelectorProps<K extends { label: string, url: string }> {
    options: K[],
    selected?: K | null,
    onSelected: (x: K) => void
}

const MAX_FONT_SIZE = 22.5;
const MIN_FONT_SIZE = 10;

export const PageSelector = <K extends { label: string, url: string }>({ options, selected, onSelected }: PageSelectorProps<K>) => {
    const rowRef = useRef<HTMLDivElement>(null);
    const [fontSize, setFontSize] = useState(MAX_FONT_SIZE);

    // Keep every label on one row: measure the row with a fixed reference
    // font-size and scale it down until the natural width fits the container.
    const fitRow = useCallback(() => {
        const row = rowRef.current;
        if (!row) return;
        const parent = row.parentElement;
        if (!parent) return;

        const parentStyle = window.getComputedStyle(parent);
        const available =
            parent.clientWidth -
            parseFloat(parentStyle.paddingLeft || "0") -
            parseFloat(parentStyle.paddingRight || "0");
        if (available <= 0) return;

        // Measure the children at a reference size. The row itself is a flex item
        // that shrinks to its parent, so measuring the row would just return the
        // available width instead of the natural width of the labels.
        const prevFontSize = row.style.fontSize;
        row.style.fontSize = "100px";
        const natural = Array.from(row.children).reduce(
            (total, child) => total + child.getBoundingClientRect().width,
            0
        );
        row.style.fontSize = prevFontSize;
        if (natural <= 0) return;

        const fitted = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, (100 * (available - 2)) / natural));
        setFontSize(Math.floor(fitted * 10) / 10);
    }, []);

    useEffect(() => {
        fitRow();

        const row = rowRef.current;
        const parent = row?.parentElement;
        if (!parent) return;

        const observer = new ResizeObserver(fitRow);
        observer.observe(parent);
        if (document.fonts?.ready) {
            document.fonts.ready.then(fitRow).catch(() => undefined);
        }
        return () => observer.disconnect();
    }, [fitRow, options.length, selected]);

    return <div className={styles.nav}>
        <div
            ref={rowRef}
            style={{
                display: 'flex',
                flexWrap: 'nowrap',
                justifyContent: 'center',
                alignItems: 'flex-start',
                width: '100%',
                maxWidth: '100%',
                fontSize,
                whiteSpace: 'nowrap',
            }}
        >
            {options.map((el, i) => {
                const isSelected = selected == el

                return <a key={i} onClick={() => onSelected(el)} className={`${styles.link} ${isSelected ? styles.selected : styles.selector}`}>
                    <h2 className={styles.item}>{el.label}</h2>
                </a>
            }

            )}
        </div>
    </div>
}
