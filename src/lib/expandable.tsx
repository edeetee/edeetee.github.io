import { ReactNode } from "react"

export const Expandable = ({ expanded, children, horizontal = false }: { expanded: boolean, children: ReactNode, horizontal?: boolean | null }) => {
    const t = expanded ? '1fr' : '0fr';

    return <div style={{
        display: 'grid',
        // Layout snaps once instead of animating the full (very tall) content
        // subtree through grid-template-rows every frame.
        gridTemplateRows: horizontal ? 'initial' : t,
        gridTemplateColumns: !horizontal ? 'initial' : t,
    }}>
        <div style={{ overflow: 'hidden', minHeight: 0 }}>
            <div style={{
                opacity: expanded ? 1 : 0,
                transform: expanded ? 'translateY(0px)' : 'translateY(12px)',
                transition: 'opacity .35s ease, transform .35s ease',
                visibility: expanded ? 'visible' : 'hidden',
                pointerEvents: expanded ? 'auto' : 'none',
            }}>{children}</div>
        </div>
    </div>
}
