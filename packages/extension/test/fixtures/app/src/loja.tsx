import { forwardRef, memo } from "react";

// Os jeitos de escrever um componente que mudam a fiber: função, memo e forwardRef.
export function Loja() {
    const total = 10;
    return (
        <main>
            <Painel total={total} />
            <Linha nome="Café" />
            <Campo rotulo="Cupom" />
            <p>Aviso:</p><Nota texto="Frete grátis" />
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

function Nota({ texto }: { texto: string }) {
    return <em className="nota">{texto}</em>;
}

const Linha = memo(function Linha({ nome }: { nome: string }) {
    return <span className="linha">{nome}</span>;
});

const Campo = forwardRef<HTMLInputElement, { rotulo: string }>(function Campo({ rotulo }, ref) {
    return <label className="campo">{rotulo}<input ref={ref} /></label>;
});

// O mesmo componente criado em duas linhas: ao trocar, o React atualiza a fiber em vez de criar outra.
export function Troca({ segunda }: { segunda: boolean }) {
    return segunda
        ? <Selo texto="segunda" />
        : <Selo texto="primeira" />;
}

function Selo({ texto }: { texto: string }) {
    return <i className="selo">{texto}</i>;
}
