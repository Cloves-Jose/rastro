import { formatar } from "@/formatar";

export function Total({ total }: { total: number }) {
    return <p>{formatar(total)}</p>;
}
