import { formatarPreco } from "./preco";

export function Preco() {
    return <p className="preco">{formatarPreco(10)}</p>;
}
