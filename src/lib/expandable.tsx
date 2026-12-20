import { ReactNode } from "react"

export const Expandable = ({ expanded, children, horizontal = false }: { expanded: boolean, children: ReactNode, horizontal?: boolean | null }) => {
    const t = expanded ? '1fr' : '0fr';

    return <div style={{
        display: 'grid',
        gridTemplateRows: horizontal ? 'initial' : t,
        gridTemplateColumns: !horizontal ? 'initial' : t,
        // only the grid tracks animate; this used to come from a global `* { transition: all }`
        transition: 'grid-template-rows .5s, grid-template-columns .5s',
    }}>
        <div style={{ overflow: 'hidden', }}>
            <div>{children}</div>
        </div>
    </div>
}
