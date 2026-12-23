export function Vitrine() {
    return <section className="vitrine"><Etiqueta texto="Oferta" /></section>;
}

function Etiqueta({ texto }: { texto: string }) {
    return <b>{texto}</b>;
}
