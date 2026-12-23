import { forwardRef, useId } from "react";

interface CouponFieldProps {
    readonly label: string;
}

// forwardRef lets the summary focus the field when a coupon is rejected.
export const CouponField = forwardRef<HTMLInputElement, CouponFieldProps>(function CouponField({ label }, ref) {
    const id = useId();
    return (
        <p className="coupon">
            <label htmlFor={id}>{label}</label>
            <input id={id} ref={ref} placeholder="WELCOME10" />
        </p>
    );
});
