import { PRODUCT_LOGO_SRC, PRODUCT_NAME } from '../lib/product';

type ProductLogoProps = {
  /** full = wordmark; mark = left icon crop for compact chrome */
  variant?: 'full' | 'mark';
  /** dark = sits on a dark surface (adds crisp light badge so dark wordmark stays legible) */
  surface?: 'light' | 'dark';
  className?: string;
};

export function ProductLogo({ variant = 'full', surface = 'light', className = '' }: ProductLogoProps) {
  const img =
    variant === 'mark' ? (
      <img
        src={PRODUCT_LOGO_SRC}
        alt={PRODUCT_NAME}
        className={`object-cover object-left ${surface === 'dark' ? 'h-7 w-7 rounded-md' : className}`}
        draggable={false}
      />
    ) : (
      <img
        src={PRODUCT_LOGO_SRC}
        alt={PRODUCT_NAME}
        className={`object-contain object-left ${surface === 'dark' ? 'h-7 w-auto max-w-[132px]' : className}`}
        draggable={false}
      />
    );

  if (surface === 'dark') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-xl bg-white/95 shadow-sm ring-1 ring-white/25 ${
          variant === 'mark' ? 'p-1' : 'px-2.5 py-1'
        } ${className}`}
      >
        {img}
      </span>
    );
  }

  return img;
}
