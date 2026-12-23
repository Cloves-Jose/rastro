import { forwardRef, memo } from "react";

// Os jeitos de escrever um componente que mudam a fiber: função, memo e forwardRef.
export function Loja() {
    const total = 10;
    return (
        <main>
            <Painel total={total} />
            <Linha nome="Café" />
            <Campo rotulo="Cupom" />
        </main>
    );
}

function Painel({ total }: { total: number }) {
    return (
        <section>
            <Preco valor={total} />
        </section>
    );
}

function Preco({ valor }: { valor: number }) {
    return <p className="preco">{valor}</p>;
}

const Linha = memo(function Linha({ nome }: { nome: string }) {
    return <span className="linha">{nome}</span>;
});

const Campo = forwardRef<HTMLInputElement, { rotulo: string }>(function Campo({ rotulo }, ref) {
    return <label className="campo">{rotulo}<input ref={ref} /></label>;
});
